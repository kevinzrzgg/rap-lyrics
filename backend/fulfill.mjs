// Shared payment fulfilment for an ALREADY VERIFIED provider event. Called by
// the site's /api/pay/webhook after its own signature check and by the
// platform relay (/api/pay/relay) after its check. It checks the order, buyer,
// plan, price and currency against the saved checkout before it grants.
import { ensureDb } from "./db.mjs";
import { INTRO_OFFER_ID, isPaidTier, tierCents } from "./prices.mjs";

const toCents = (v) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null);

async function effectDone(env, key) {
  const row = await env.DB.prepare(`SELECT id FROM pay_effects WHERE id = ?1`).bind(key).first();
  return Boolean(row);
}
async function beginEffect(env, key) {
  if (await effectDone(env, key)) return false;
  await env.DB.prepare(`INSERT OR IGNORE INTO pay_effects (id) VALUES (?1)`).bind(key).run();
  const row = await env.DB.prepare(`SELECT id FROM pay_effects WHERE id = ?1`).bind(key).first();
  return Boolean(row);
}
async function endEffect(env, key) {
  await env.DB.prepare(`DELETE FROM pay_effects WHERE id = ?1`).bind(key).run();
}
async function record(env, type, payload) {
  const id = payload.event_id ? `${type}:${payload.event_id}` : `${type}:${payload.order_id || payload.refund_id || ""}:${Date.now()}`;
  await env.DB.prepare(`INSERT OR IGNORE INTO pay_events (id,type,payload) VALUES (?1,?2,?3)`)
    .bind(id, type, JSON.stringify(payload)).run();
}

/** Grant a paid tier. Returns {ok, deduped?, unknown_user?}. */
export async function applyPurchase(env, { provider, orderId, eventId, userId, tier, customerId, amountMinor, currency, livemode }) {
  const key = `${provider}:purchase:${orderId}`;
  if (await effectDone(env, key)) return { ok: true, deduped: true };
  if (!(await beginEffect(env, key))) return { ok: true, deduped: true };
  try {
    await ensureDb(env);
    const changed = await env.DB.prepare(
      `UPDATE users SET tier = ?2, payment_customer_id = COALESCE(?3, payment_customer_id) WHERE id = ?1`
    ).bind(String(userId), tier, customerId ?? null).run();
    if (!changed.meta || changed.meta.changes !== 1) {
      await endEffect(env, key);
      return { ok: false, unknown_user: true };
    }
    await record(env, "purchase", {
      event_id: eventId, provider, order_id: orderId, plan_id: tier,
      amount_usd: Number((amountMinor / 100).toFixed(2)), currency, livemode,
    });
    return { ok: true };
  } catch (e) {
    await endEffect(env, key).catch(() => {});
    throw e;
  }
}

/** Revoke a paid tier after a refund or a cancelled subscription. */
export async function applyRefund(env, { provider, orderId, refundId, eventId, userId, tier, amountMinor, currency, livemode, kind = "refund" }) {
  const key = `${provider}:${kind}:${refundId || orderId}`;
  if (await effectDone(env, key)) return { ok: true, deduped: true };
  if (!(await beginEffect(env, key))) return { ok: true, deduped: true };
  try {
    await ensureDb(env);
    if (userId && tier) {
      await env.DB.prepare(`UPDATE users SET tier = 'free' WHERE id = ?1 AND tier = ?2`).bind(String(userId), tier).run();
    }
    await record(env, kind, {
      event_id: eventId, provider, order_id: orderId ?? null, refund_id: refundId ?? null, plan_id: tier ?? null,
      amount_usd: amountMinor == null ? null : Number((amountMinor / 100).toFixed(2)), currency, livemode,
    });
    return { ok: true };
  } catch (e) {
    await endEffect(env, key).catch(() => {});
    throw e;
  }
}

function metaOf(obj) {
  const m = obj && obj.metadata;
  try { return typeof m === "string" ? JSON.parse(m) : (m || {}); } catch { return {}; }
}

async function savedOrder(env, orderId, sessionId) {
  if (!env.DB) return null;
  try {
    const row = await env.DB.prepare(`SELECT payload FROM pay_events WHERE id = ?1 OR json_extract(payload,'$.sessionId') = ?2`)
      .bind(`checkout:${orderId}`, sessionId || "").first();
    return row ? JSON.parse(row.payload) : null;
  } catch { return null; }
}

export function isStripeEvent(event) {
  return Boolean(event && typeof event === "object" && typeof event.id === "string" && typeof event.type === "string" && event.data && event.data.object);
}

/**
 * Fulfil a verified Stripe event. Returns a truthy receipt only after the DB
 * writes commit; returns false when the event conflicts with this project's
 * saved order, price or currency.
 */
export async function fulfillStripeEvent(event, env) {
  if (!isStripeEvent(event)) return false;
  const eventId = String(event.id);
  const type = String(event.type);
  const obj = event.data.object || {};
  const meta = metaOf(obj);
  if (meta.shipsite_project_id && env.SHIPSITE_PROJECT_ID && meta.shipsite_project_id !== env.SHIPSITE_PROJECT_ID) return false;
  const livemode = Boolean(event.livemode ?? obj.livemode);
  if (env.SHIPSITE_ENVIRONMENT && livemode !== (env.SHIPSITE_ENVIRONMENT === "production")) return { received: true, ignored: "mode" };

  if (type === "checkout.session.completed" || type === "checkout.session.async_payment_succeeded") {
    const idKey = `stripe:event:${eventId}`;
    if (await effectDone(env, idKey)) return { received: true, deduped: true };
    if (obj.payment_status && obj.payment_status !== "paid") return { received: true, pending: true };
    const tier = meta.shipsite_tier_id;
    if (!isPaidTier(tier)) return false;
    const orderId = meta.order_id || obj.id;
    const saved = await savedOrder(env, orderId, obj.id);
    const userId = (saved && saved.userId) || (obj.client_reference_id ? String(obj.client_reference_id) : null);
    const offerId = meta.ships_offer_id || meta.shipsite_offer_id || (saved && saved.offerId);
    const expected = (saved && toCents(saved.cents)) ?? (offerId === INTRO_OFFER_ID && tier === "pro" ? 499 : tierCents(tier));
    const amount = toCents(obj.amount_total);
    const currency = String(obj.currency || "").toUpperCase();
    if (amount == null || amount !== expected || currency !== "USD") return false;
    if (saved && saved.tier && saved.tier !== tier) return false;
    if (!userId) return false;
    const result = await applyPurchase(env, {
      provider: "stripe", orderId, eventId, userId, tier, currency, amountMinor: amount, livemode,
      customerId: typeof obj.customer === "string" ? obj.customer : (obj.customer && obj.customer.id) || null,
    });
    if (!result.ok) return false;
    await env.DB.prepare(`INSERT OR IGNORE INTO pay_effects (id) VALUES (?1)`).bind(idKey).run().catch(() => {});
    return { received: true };
  }

  if (type === "charge.refunded" || type === "refund.created" || type === "customer.subscription.deleted") {
    if (type === "charge.refunded" && obj.amount != null && obj.amount_refunded != null && obj.amount_refunded < obj.amount) {
      return { received: true, ignored: "partial_refund" };
    }
    const orderId = meta.order_id || null;
    const saved = orderId ? await savedOrder(env, orderId, null) : null;
    const userId = (saved && saved.userId) || null;
    const tier = meta.shipsite_tier_id || (saved && saved.tier) || null;
    const amountMinor = obj.amount_refunded != null ? toCents(obj.amount_refunded) : obj.amount != null ? toCents(obj.amount) : null;
    const result = await applyRefund(env, {
      provider: "stripe", orderId, refundId: obj.id || eventId, eventId, userId, tier, amountMinor,
      currency: String(obj.currency || "").toUpperCase(), livemode,
      kind: type === "customer.subscription.deleted" ? "subscription_deleted" : "refund",
    });
    return result.ok ? { received: true } : false;
  }

  // Unrelated notifications: acknowledge without side effects.
  return { received: true, ignored: "type" };
}
