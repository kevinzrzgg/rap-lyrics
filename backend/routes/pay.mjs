import { WaffoPancake, Environment, verifyWebhook } from "@waffo/pancake-ts";
import { ensureDb } from "../db.mjs";
import { PRICES, isPaidTier } from "../prices.mjs";
import { applyPurchase, applyRefund, fulfillStripeEvent } from "../fulfill.mjs";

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
    const plan = PRICES[planId];
    if (!plan || plan.id === "free") return humanPage("Unknown plan", "That plan id is not one of the pricing plans.", 404);
    const projectId = env.SHIPSITE_PROJECT_ID;
    if (!projectId) return humanPage("Not configured", "The site's project id is missing; checkout is disabled.", 503);
    const productId = productMap(env)[plan.id];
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
    const metadata = { shipsite_project_id: projectId, shipsite_tier_id: plan.id, order_id: reference, shipsite_offer_id: intro ? "pro-intro" : undefined };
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
        tier: plan.id, period: plan.period, cents, order_id: reference, offerId: intro ? "pro-intro" : null,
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

  if (pathname === "/api/pay/webhook" && request.headers.get("stripe-signature")) {
    // Stripe event: verified here with STRIPE_WEBHOOK_SECRET, then handed to the
    // shared fulfilment (the same one the platform relay uses).
    const raw = await request.text();
    const secret = env.STRIPE_WEBHOOK_SECRET;
    if (!secret) return json({ error: "webhook_secret_missing" }, 503);
    const parts = Object.fromEntries((request.headers.get("stripe-signature") || "").split(",").map((p) => p.split("=").map((x) => x.trim())));
    if (!parts.t || !parts.v1) return json({ error: "bad_signature" }, 400);
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const mac = [...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${parts.t}.${raw}`)))].map((b) => b.toString(16).padStart(2, "0")).join("");
    if (mac !== parts.v1 || Math.abs(Date.now() / 1000 - Number(parts.t)) > 300) return json({ error: "bad_signature" }, 400);
    let stripeEvent;
    try { stripeEvent = JSON.parse(raw); } catch { return json({ error: "bad_payload" }, 400); }
    try {
      const outcome = await fulfillStripeEvent(stripeEvent, env);
      if (outcome === false) return json({ received: false }, 503);
      return json({ received: true });
    } catch (error) {
      console.error("stripe-webhook-fulfill", error?.message ?? error);
      return json({ received: false, error: "fulfillment_unconfirmed" }, 503);
    }
  }
  if (pathname === "/api/pay/webhook") {
    let event;
    const environment = providerEnvironment(env);
    try {
      event = verifyWebhook(await request.text(), request.headers.get("x-waffo-signature") || "", { environment });
    } catch {
      return json({ error: "bad_signature" }, 400);
    }
    if (event.storeId !== env.WAFFO_STORE_ID || event.mode !== environment) return json({ ignored: true });
    const kind = { purchase: "purchase", refund: "refund", cancel: "subscription_deleted" }[event.type];
    if (!kind || !event.project || event.project !== env.SHIPSITE_PROJECT_ID) return json({ ignored: true });
    if (event.livemode != null && env.SHIPSITE_ENVIRONMENT && Boolean(event.livemode) !== (env.SHIPSITE_ENVIRONMENT === "production")) return json({ ignored: true });
    const userId = Number(event.clientReferenceId);
    if (!userId) return json({ ignored: true });
    const orderId = event.orderId || event.orderReferenceId || event.id;
    const tier = event.tier;
    const common = { provider: "waffo", orderId, eventId: event.id || orderId, userId, tier, livemode: Boolean(event.livemode),
      amountMinor: typeof event.amount === "number" ? Math.round(event.amount * 100) : null, currency: event.currency || "USD" };
    if (kind === "purchase") {
      if (!isPaidTier(tier)) return json({ ignored: true });
      const row = await env.DB.prepare("SELECT payload FROM pay_events WHERE id = ?1").bind("checkout:" + orderId).first().catch(() => null);
      const order = row ? JSON.parse(row.payload) : null;
      if (order && (order.tier !== tier || (common.amountMinor != null && order.cents != null && common.amountMinor !== order.cents) || order.userId !== userId)) {
        await recordEvent(env, "webhook_mismatch", "/api/pay/webhook", { order_id: orderId, tier, amount_usd: common.amountMinor });
        return json({ error: "order_mismatch" }, 409);
      }
      const r = await applyPurchase(env, { ...common, customerId: event.customerId ?? null });
      if (!r.ok) return json({ error: r.unknown_user ? "unknown_user" : "grant_failed" }, 409);
      return json({ received: true });
    }
    const r = await applyRefund(env, { ...common, refundId: event.refundId || event.id || orderId, kind });
    return r.ok ? json({ received: true }) : json({ error: "revoke_failed" }, 409);
  }

  return humanPage("Not found", "That payment route does not exist.", 404);
}

export { handlePay, PRICES };
