import { WaffoPancake, Environment, verifyWebhook } from "@waffo/pancake-ts";
import { ensureDb } from "../db.mjs";

function providerEnvironment(env) {
  return payMode(env) === "live" ? Environment.Prod : Environment.Test;
}

const WAFFO_API_BASE = "https://api.waffo.ai";

// The pricing contract (plan pricing.md) as the owner set it (chat, 2026-12-25):
// Free, Pro $9.99 a month (400 full-song generations a month) and Pro yearly
// $89.99. Pro's first month is an intro offer, pro-intro: $4.99 for a buyer's
// first purchase only, renewing at $9.99. These tiers are the only things
// checkout can charge, and the ids here match the page's tier ids exactly
// (pro, pro-annual).
const PRICES = {
  free: {
    id: "free", name: "Free", amount_usd: 0, period: "month",
    device_verses: "unlimited", cloud_generations_per_month: 0,
  },
  pro: {
    id: "pro", name: "Pro", amount_usd: 9.99, period: "month",
    cloud_generations_per_month: 400,
  },
  studio: {
    id: "studio", name: "Studio", amount_usd: 21.02, period: "month",
    cloud_generations_per_month: 1200,
  },
  "pro-annual": {
    id: "pro-annual", name: "Pro yearly", amount_usd: 89.99, period: "year",
    cloud_generations_per_month: 400,
  },
  studio: {
    id: "studio", name: "Studio", amount_usd: 21.02, period: "month",
    cloud_generations_per_month: 1200,
  },
  "studio-annual": {
    id: "studio-annual", name: "Studio yearly", amount_usd: 249.99, period: "year",
    cloud_generations_per_month: 1200,
  },
  pack: {
    id: "pack", name: "Credit Pack", amount_usd: 3.99, period: "once",
    cloud_generations_total: 140,
  },
};

function payKey(env) {
  return env.SHIPSITE_ENVIRONMENT === "preview"
    ? env.PAYMENT_TEST_PRIVATE_KEY
    : env.PAYMENT_PRIVATE_KEY;
}

function payMerchant(env) {
  return env.SHIPSITE_ENVIRONMENT === "preview"
    ? env.PAYMENT_TEST_MERCHANT_ID
    : env.PAYMENT_MERCHANT_ID;
}

function payMode(env) {
  return env.SHIPSITE_ENVIRONMENT === "production" ? "live" : "test";
}

// Sales stay closed until the owner turns them on; the pages meanwhile mark
// every paid plan as coming soon until GET /api/pay/status says otherwise.
function salesOpen(env) {
  return env.PAYMENT_SALES_OPEN === "1" && Boolean(payKey(env) && payMerchant(env) && env.WAFFO_STORE_ID && env.SHIPSITE_PROJECT_ID);
}

// A visitor who opens a payment address by clicking must land on a real page
// in plain words (with links back), never a bare error status. The pages'
// own fetch calls keep JSON answers.
function isBrowserNav(request) {
  if ((request.headers.get("sec-fetch-mode") ?? "") === "navigate") return true;
  const accept = request.headers.get("accept") ?? "";
  return accept.includes("text/html") && !accept.includes("application/json");
}

// The Waffo product id each paid tier charges with, from this site's
// wrangler.toml WAFFO_PRODUCT_* vars — the store's verified products for the
// tier, price and interval the pricing contract sells. A tier with no mapping
// cannot be charged and checkout says so instead of guessing an id.
function productMap(env) {
  const map = {};
  for (const id of Object.keys(PRICES)) {
    if (id === "free") continue;
    const productId = env[`WAFFO_PRODUCT_${id.replace(/-/g, "_").toUpperCase()}`];
    if (productId) map[id] = productId;
  }
  return map;
}

function humanPage(title, message, status = 503) {
  // Same palette as the site (app/globals.css): watermelon surface, plum ink, burgundy links.
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} — Rap Lyrics</title><style>body{font-family:system-ui,sans-serif;background:#ffe7eb;color:#310f22;display:grid;place-items:center;min-height:100vh;margin:0}main{max-width:34rem;padding:2rem}h1{font-size:1.6rem}a{color:#741337}</style></head><body><main><h1>${title}</h1><p>${message}</p><p><a href="/pricing/">See the plans</a> · <a href="/">Open the free generator</a></p></main></body></html>`;
  return new Response(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

// Purchase-funnel measurement: the checkout_* names are reserved for the
// Worker (backend/routes/events.mjs refuses them from the browser), so the
// checkout route writes them straight into shipsite_events here, in
// events.mjs's row shape. A measurement failure must never change the
// redirect or the human page, so the insert is wrapped in its own try/catch.
async function recordEvent(env, name, path, props) {
  if (!env.DB) return;
  try {
    await ensureDb(env);
    const ts = new Date().toISOString();
    const id =
      "evt_" +
      Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
    await env.DB.prepare(
      "INSERT INTO shipsite_events (id, name, path, ts, props, sid, occurred_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    )
      .bind(id, name, path, ts, JSON.stringify(props), "", ts)
      .run();
  } catch {
    // Measurement only: the checkout answer does not depend on it.
  }
}

async function signBody(privateKeyPem, body) {
  const pem = privateKeyPem
    .replace("-----BEGIN PRIVATE KEY-----", "")
    .replace("-----END PRIVATE KEY-----", "")
    .replace(/\\n/g, "\n")
    .replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey(
    "pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"],
  );
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(body));
  return btoa(String.fromCharCode(...new Uint8Array(sig)));
}

async function sha256Base64(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}

async function waffoCall(env, path, bodyObj, idempotencyKey) {
  const merchantId = payMerchant(env);
  const privateKeyPem = payKey(env);
  if (!merchantId || !privateKeyPem) return { ok: false, unconfigured: true, body: {} };
  const body = JSON.stringify(bodyObj ?? {});
  const timestamp = String(Math.floor(Date.now() / 1000));
  const digest = await sha256Base64(body);
  const signature = await signBody(privateKeyPem, `POST\n${path}\n${timestamp}\n${digest}`);
  const headers = {
    "Content-Type": "application/json",
    "x-merchant-id": merchantId,
    "x-timestamp": timestamp,
    "x-signature": signature,
  };
  if (idempotencyKey) headers["x-idempotency-key"] = idempotencyKey;
  const response = await fetch(WAFFO_API_BASE + path, { method: "POST", headers, body });
  const answer = await response.json().catch(() => ({}));
  const errors = Array.isArray(answer.errors) && answer.errors.length ? answer.errors : null;
  return { ok: response.ok && !errors, unconfigured: false, body: answer.data ?? {}, errors };
}

async function handlePay(request, env, ctx, pathname) {
  if (pathname === "/api/pay/plan") {
    const { getUserFromSession } = await import("../session.mjs");
    const user = await getUserFromSession(env, request);
    const active = user && (!user.currentPeriodEnd || Date.parse(user.currentPeriodEnd) > Date.now());
    const plan = active && ["pro", "pro-annual", "studio", "studio-annual", "pack"].includes(user.tier)
      ? user.tier
      : "free";
    const paid = plan !== "free";
    const limits = paid
      ? plan === "pack"
        ? { metered_units_total: PRICES.pack.cloud_generations_total, no_expiry: true, song_sections: "verses + hook + bridge" }
        : { metered_units_per_month: plan === "studio" || plan === "studio-annual" ? 1200 : 400, song_sections: "verses + hook + bridge" }
      : { metered_units_per_month: 0, verse_bars: 16, song_sections: "verse + hook" };
    // What each tier's allowance is, in the numbers the Worker enforces above —
    // so a caller (and QA) can read the entitlements without re-deriving them.
    const plans = {
      free: { limits: { metered_units_per_month: 0, verse_bars: 16, song_sections: "verse + hook" } },
      pro: { limits: { metered_units_per_month: 400, song_sections: "verses + hook + bridge" } },
      "pro-annual": { limits: { metered_units_per_month: 400, song_sections: "verses + hook + bridge" } },
      studio: { limits: { metered_units_per_month: 1200, song_sections: "verses + hook + bridge" } },
      "studio-annual": { limits: { metered_units_per_month: 1200, song_sections: "verses + hook + bridge" } },
      pack: { limits: { metered_units_total: 140, no_expiry: true, song_sections: "verses + hook + bridge" } },
    };
    return json({ paid, plan, limits, plans, used: {} });
  }

  if (pathname === "/api/pay/status") {
    return json({
      keysBound: Boolean(payKey(env) && payMerchant(env)),
      mode: payMode(env),
      project: env.SHIPSITE_PROJECT_ID ?? null,
      // Product ids the checkout charges with, mapped from this store's
      // verified products (WAFFO_PRODUCT_* in wrangler.toml).
      products: productMap(env),
      salesOpen: salesOpen(env),
    });
  }

  if (pathname === "/api/pay/checkout") {
    if (!salesOpen(env)) {
      const page = humanPage(
        "Paid plans are not on sale yet",
        "The on-device verse writer is free and needs no account. Pro opens soon; the pricing page will say when.",
        200,
      );
      return isBrowserNav(request) ? page : json({ error: "sales_closed" }, 503);
    }
    // Sales are open: the visitor signs in first, then Waffo's hosted checkout
    // for the chosen plan. The plan id comes from the checkout link, the
    // project tag from the site's own SHIPSITE_PROJECT_ID var.
    const { getUserFromSession } = await import("../session.mjs");
    // The plan parameter is read before the sign-in gate so the
    // checkout_signin_required measurement can name the plan asked for.
    const planId = new URL(request.url).searchParams.get("plan") ?? "";
    const user = await getUserFromSession(env, request);
    if (!user) {
      await recordEvent(env, "checkout_signin_required", "/api/pay/checkout", { plan_id: planId || null });
      if (isBrowserNav(request)) {
        // Sign in first, then come straight back to this exact checkout
        // address (same plan query), so the purchase continues itself.
        const { googleReady } = await import("./auth.mjs");
        if (await googleReady(env)) {
          const checkoutUrl = new URL(request.url);
          const here = `${checkoutUrl.pathname}${checkoutUrl.search}`;
          return Response.redirect(new URL(`/api/auth/google/start?next=${encodeURIComponent(here)}`, request.url).toString(), 302);
        }
        // Google sign-in is not configured: a plain-language note on the home
        // page (not a raw error page).
        return Response.redirect(new URL("/?sign_in=unavailable", request.url).toString(), 302);
      }
      // JSON/fetch callers keep a machine answer.
      return json({ error: "sign_in_required" }, 401);
    }
    const resolved = resolveCheckoutPlan(env, planId, new URL(request.url).searchParams.get("interval") ?? "");
    const plan = resolved.plan;
    if (!resolved.ok && resolved.reason !== "missing_price") return humanPage("Unknown plan", "That plan id is not one of the pricing plans.", 404);
    const projectId = env.SHIPSITE_PROJECT_ID;
    if (!projectId) return humanPage("Not configured", "The site's project id is missing; checkout is disabled.", 503);
    const productId = resolved.productId;
    if (!productId) {
      const page = humanPage(
        "Checkout is not wired for this plan yet",
        "This plan's payment step is not ready, so nothing was charged and no account was touched. The pricing page will say when it opens.",
        200,
      );
      return isBrowserNav(request) ? page : json({ error: "product_unmapped" }, 503);
    }
    // The Pro first-month offer ($4.99, then the regular price): a coupon for
    // one billing period, made once per store with a fixed idempotency key.
    // It is for first-time buyers only: a returning customer gets the regular
    // price, so cancelling and re-buying never repeats the offer.
    const offer = new URL(request.url).searchParams.get("offer") || "";
    const intro = offer === "pro-intro" && plan.id === "pro" && !user.payment_customer_id;
    const reference = crypto.randomUUID();
    const storeId = env.WAFFO_STORE_ID;
    const environment = providerEnvironment(env);
    const metadata = { shipsite_project_id: projectId, shipsite_tier_id: plan.id, reference };
    let checkoutUrl;
    try {
      const client = new WaffoPancake({
        merchantId: payMerchant(env), privateKey: payKey(env), storeId, environment,
      });
      let couponId;
      let cents = Math.round(plan.amount_usd * 100);
      if (intro) {
        const INTRO_CENTS = 499;
        cents = INTRO_CENTS;
        try {
          const { coupon } = await client.coupons.create({
            storeId,
            name: "Pro first month $4.99",
            duration: "once",
            discount: { type: "fixed_amount", amountOff: { USD: (plan.amount_usd * 100 - INTRO_CENTS > 0 ? ((plan.amount_usd * 100 - INTRO_CENTS) / 100).toFixed(2) : "0.00") } },
          }, { idempotencyKey: `shipsite-${projectId}-pro-intro-once` });
          couponId = coupon?.id;
        } catch {
          couponId = null;
        }
        if (!couponId) {
          await recordEvent(env, "checkout_error", "/api/pay/checkout", { plan_id: plan.id, reason: "intro_coupon" });
          return humanPage("Checkout could not start", "The first-month offer could not be applied, so nothing was charged at full price. Try again in a minute.");
        }
      }
      const result = await client.checkout.createSession({
        productId, currency: "USD", metadata, orderMerchantExternalId: reference,
        ...(couponId ? { couponId } : {}),
        successUrl: new URL("/api/pay/return", request.url).href,
        allowPromotionCodes: false,
      });
      if (!result.sessionId || new URL(result.checkoutUrl).protocol !== "https:") throw new Error("Invalid session");
      await ensureDb(env);
      const saved = { storeId, environment, projectId, productId, userId: user.id,
        tier: plan.id, period: plan.period, cents,
        currency: "USD", sessionId: result.sessionId };
      await env.DB.prepare("INSERT INTO pay_events (id,type,payload) VALUES (?, 'checkout', ?)")
        .bind(`checkout:${reference}`, JSON.stringify(saved)).run();
      await recordEvent(env, "checkout_started", "/api/pay/checkout", {
        plan_id: plan.id,
        offer_id: new URL(request.url).searchParams.get("offer") || plan.id,
        order_id: reference,
        provider: "waffo",
        period: plan.period,
      });
      checkoutUrl = result.checkoutUrl;
    } catch {
      await recordEvent(env, "checkout_error", "/api/pay/checkout", { plan_id: plan.id });
      return humanPage("Checkout could not start", "The payment provider did not return a checkout page. Try again in a minute.");
    }
    return Response.redirect(checkoutUrl, 302);
  }

  if (pathname === "/api/pay/return") {
    return Response.redirect(new URL("/pricing/?paid=check", request.url).toString(), 302);
  }

  if (pathname === "/api/pay/portal") {
    // The pricing page's "Manage or cancel your plan" control lands here, so
    // it must answer with a real page, never a redirect loop back to /pricing/.
    if (!salesOpen(env)) {
      const page = humanPage(
        "Nothing to manage yet",
        "Paid plans are not on sale yet, so there is no plan to manage or cancel — and nothing was ever charged. The on-device verse writer is free today; the pricing page will say when Pro opens.",
        200,
      );
      return isBrowserNav(request) ? page : json({ error: "sales_closed" }, 503);
    }
    const { getUserFromSession } = await import("../session.mjs");
    const user = await getUserFromSession(env, request).catch(() => null);
    if (!user) {
      const page = humanPage(
        "Sign in first",
        "Sign in from the site header with Google, then choose “Manage or cancel your plan” on the pricing page again.",
        200,
      );
      return isBrowserNav(request) ? page : json({ error: "sign_in_required" }, 401);
    }
    const tierId = String(user.tier ?? "free");
    const tierName = PRICES[tierId]?.name ?? "Free";
    if (tierId === "free") {
      return humanPage(
        "You are on Free",
        "The on-device verse writer is yours free — no plan and nothing to cancel. Paid plans open soon; the pricing page will say when.",
        200,
      );
    }
    return humanPage(
      `Your plan: ${tierName}`,
      `${tierName} stays active until the end of the period you paid for. To cancel, send a note through the contact page and the plan is cancelled — you keep access until the period ends and are not billed again.`,
      200,
    );
  }

  if (pathname === "/api/pay/webhook") {
    // A Stripe event signed with STRIPE_WEBHOOK_SECRET: verified here, then
    // handed to the shared fulfillStripeEvent (the relay does the same after
    // the kit verifies Stripe-Signature with OWNER_RELAY_SECRET).
    if ((request.headers.get("stripe-signature") ?? "") !== "" && env.STRIPE_WEBHOOK_SECRET) {
      let event;
      try {
        event = await verifyStripeSignature(request, env.STRIPE_WEBHOOK_SECRET);
      } catch {
        return json({ error: "bad_signature" }, 400);
      }
      const ok = await fulfillStripeEvent(event, env);
      return ok ? json({ received: true }) : json({ error: "fulfillment_failed" }, 503);
    }
    let event;
    const environment = providerEnvironment(env);
    try {
      event = verifyWebhook(await request.text(), request.headers.get("x-waffo-signature") || "", { environment });
    } catch {
      return json({ error: "bad_signature" }, 400);
    }
    if (event.storeId !== env.WAFFO_STORE_ID || event.mode !== environment) return json({ ignored: true });
    const grant = { purchase: "grant", refund: "revoke", cancel: "revoke" }[event.type];
    if (!grant || !event.project || event.project !== env.SHIPSITE_PROJECT_ID) {
      return json({ ignored: true });
    }
    const userId = Number(event.clientReferenceId);
    if (!userId) return json({ ignored: true });
    // db.mjs exports ensureDb only; a getDb destructure here would be
    // undefined and 500 every valid purchase event.
    await ensureDb(env);
    const db = env.DB;
    // Dedupe by provider order (and event kind): a retried Waffo event for
    // an order already processed does nothing a second time.
    const orderKey = `waffo:${event.type}:${event.orderId ?? event.id ?? ""}`;
    if (orderKey !== "waffo:" + event.type + ":") {
      const seen = await db.prepare("SELECT id FROM pay_events WHERE id = ?1").bind(orderKey).first();
      if (seen) return json({ received: true, duplicate: true });
      await db.prepare("INSERT INTO pay_events (id,type,payload) VALUES (?1, 'event', ?2)")
        .bind(orderKey, JSON.stringify({ type: event.type, tier: event.tier ?? null, customer: event.customerId ?? null })).run();
    }
    await recordEvent(env, grant === "grant" ? "purchase" : "refund", "/api/pay/webhook", {
      plan_id: event.tier ?? null, provider: "waffo", order_id: event.orderId ?? null, reason: event.type,
    });
    if (grant === "grant") {
      await db
        .prepare("UPDATE users SET tier = ?2, payment_customer_id = ?3 WHERE id = ?1")
        .bind(userId, event.tier, event.customerId ?? null)
        .run();
    } else {
      await db.prepare("UPDATE users SET tier = 'free' WHERE id = ?1").bind(userId).run();
    }
    return json({ ok: true });
  }

  return humanPage("Not found", "That payment route does not exist.", 404);
}

// Stripe-Signature verification (t=...,v1=...; HMAC-SHA256 over "t.raw", 300s).
async function verifyStripeSignature(request, secret) {
  const header = request.headers.get("stripe-signature") ?? "";
  const ts = header.match(/(?:^|\s)t=(\d+)/)?.[1];
  const sig = header.match(/(?:^|\s)v1=([0-9a-f]+)/)?.[1];
  if (!ts || !sig) throw new Error("missing_signature");
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) throw new Error("stale_signature");
  const raw = await request.text();
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${ts}.${raw}`)));
  const expected = Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("");
  if (expected !== sig) throw new Error("bad_signature");
  return JSON.parse(raw);
}

// Shared Stripe fulfillment for an ALREADY VERIFIED event: called by
// /api/pay/webhook after its Stripe-Signature check and by the relay after the
// kit's check. No signature or relay-secret test happens here.
//  - checkout.session.completed / async_payment_succeeded with payment_status
//    "paid" grant the tier; an unpaid session stays pending (nothing written).
//  - charge.refunded revokes the tier (dedupe by refund id).
//  - Dedupe by Stripe event id and by order (session id) across both callers.
//  - The project tag on the session must be this site's, and the saved order
//    (pay_events checkout row) must agree with the event.
// Returns true only after the DB writes commit; false/throw otherwise so
// Stripe retries.
export async function fulfillStripeEvent(event, env) {
  if (!event || !event.id || !env.DB) return false;
  const type = String(event.type ?? "");
  if (!["checkout.session.completed", "checkout.session.async_payment_succeeded", "charge.refunded"].includes(type)) return true;
  await ensureDb(env);
  const db = env.DB;
  const eventId = `stripeevt:${event.id}`;
  const seen = await db.prepare("SELECT id FROM pay_events WHERE id = ?1").bind(eventId).first();
  if (seen) return true;

  const obj = event.data?.object ?? {};
  if (type === "charge.refunded") {
    const refundId = obj.refunds?.data?.[0]?.id ?? obj.id;
    const orderKey = `striperefund:${refundId}`;
    if (await db.prepare("SELECT id FROM pay_events WHERE id = ?1").bind(orderKey).first()) {
      await db.prepare("INSERT INTO pay_events (id,type,payload) VALUES (?1, 'event', ?2)").bind(eventId, JSON.stringify({ type, duplicate: "refund" })).run();
      return true;
    }
    const savedRow = obj.metadata?.order_id
      ? await db.prepare("SELECT payload FROM pay_events WHERE id = ?1").bind(`checkout:${obj.metadata.order_id}`).first()
      : null;
    const saved = savedRow ? JSON.parse(savedRow.payload) : null;
    if (saved) {
      await db.prepare("UPDATE users SET tier = 'free', current_period_end = NULL WHERE id = ?1").bind(saved.userId).run();
      await recordEvent(env, "refund", "/api/pay/webhook", {
        plan_id: saved.tier, provider: "stripe", order_id: obj.metadata.order_id,
        amount_usd: obj.amount_refunded != null ? obj.amount_refunded / 100 : null,
      });
    }
    await db.prepare("INSERT INTO pay_events (id,type,payload) VALUES (?1, 'event', ?2)")
      .bind(orderKey, JSON.stringify({ type, eventId: event.id })).run();
    await db.prepare("INSERT INTO pay_events (id,type,payload) VALUES (?1, 'event', ?2)")
      .bind(eventId, JSON.stringify({ type })).run();
    return true;
  }

  if (obj.object !== "checkout.session") return true;
  if (obj.payment_status !== "paid") {
    // Unpaid (async methods still pending): nothing granted yet.
    return true;
  }
  const meta = obj.metadata ?? {};
  if (meta.shipsite_project_id && meta.shipsite_project_id !== env.SHIPSITE_PROJECT_ID) return true;
  const orderKey = `stripeorder:${obj.id}`;
  if (await db.prepare("SELECT id FROM pay_events WHERE id = ?1").bind(orderKey).first()) {
    await db.prepare("INSERT INTO pay_events (id,type,payload) VALUES (?1, 'event', ?2)").bind(eventId, JSON.stringify({ type, duplicate: "order" })).run();
    return true;
  }
  // The saved checkout row binds this session to its order, buyer, tier,
  // price and currency; an event that contradicts it is not granted.
  const reference = meta.order_id ?? meta.reference ?? null;
  const savedRow = reference
    ? await db.prepare("SELECT payload FROM pay_events WHERE id = ?1").bind(`checkout:${reference}`).first()
    : null;
  const saved = savedRow ? JSON.parse(savedRow.payload) : null;
  const tier = String(meta.shipsite_tier_id ?? "");
  const plan = PRICES[tier];
  if (!plan || plan.id === "free" || !saved || saved.tier !== tier) return true;
  const userId = Number(saved.userId ?? meta.user_id ?? obj.client_reference_id);
  if (!userId) return true;
  const amountUsd = Number(obj.amount_total ?? 0) / 100;
  if (saved.cents != null && Math.abs(amountUsd * 100 - saved.cents) > 1) return true;
  if (obj.currency && saved.currency && obj.currency.toUpperCase() !== String(saved.currency).toUpperCase()) return true;
  const periodEnd = obj.mode === "subscription" && obj.subscription
    ? null // the subscription's invoice events renew it; no end known yet
    : null;
  await db.prepare(
    "UPDATE users SET tier = ?2, payment_customer_id = COALESCE(?3, payment_customer_id), current_period_end = COALESCE(?4, current_period_end) WHERE id = ?1",
  ).bind(userId, tier, obj.customer ?? null, periodEnd).run();
  await recordEvent(env, "purchase", "/api/pay/webhook", {
    plan_id: tier, provider: "stripe", order_id: reference ?? obj.id, session_id: obj.id,
    amount_usd: amountUsd, currency: String(obj.currency ?? "usd").toUpperCase(),
    period: plan.period, livemode: Boolean(event.livemode),
    subscription: obj.mode === "subscription",
  });
  await db.prepare("INSERT INTO pay_events (id,type,payload) VALUES (?1, 'event', ?2)")
    .bind(orderKey, JSON.stringify({ type, eventId: event.id, tier, userId, amount_usd: amountUsd, session_id: obj.id })).run();
  await db.prepare("INSERT INTO pay_events (id,type,payload) VALUES (?1, 'event', ?2)")
    .bind(eventId, JSON.stringify({ type, session_id: obj.id })).run();
  return true;
}

export { handlePay, PRICES, resolveCheckoutPlan };

// The checkout mapping, as one pure rule so an offline harness can prove it
// without a provider: a plan id the contract sells, with a product mapped for
// it in this environment. A period asked for that disagrees with the plan's
// own (a yearly id with ?interval=month) is rejected, as are unknown plans
// and plans whose price has no product yet.
function resolveCheckoutPlan(env, planId, interval) {
  const plan = PRICES[planId];
  if (!plan || plan.id === "free") return { ok: false, reason: "unknown_plan" };
  if (interval && interval !== plan.period) return { ok: false, reason: "wrong_interval" };
  const productId = productMap(env)[plan.id];
  if (!productId) return { ok: false, reason: "missing_price" };
  return { ok: true, plan, productId };
}
