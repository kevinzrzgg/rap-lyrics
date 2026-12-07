// Payment routes, on the owner's Stripe account. Free-first launch: the pages
// carry no checkout control, so these routes answer honestly when no key or
// price is bound instead of pretending a store is open.

const PRICES = {
  free: { id: "free", name: "Free", amount_usd: 0, period: "month", cloud_generations_per_month: 0 },
  "pro-monthly": { id: "pro-monthly", name: "Pro monthly", amount_usd: 9.99, period: "month", cloud_generations_per_month: 400 },
  "pro-annual": { id: "pro-annual", name: "Pro annual", amount_usd: 89.99, period: "year", cloud_generations_per_month: 400 },
};

export function stripeKey(env) {
  const key = env.SHIPSITE_ENVIRONMENT === "preview" ? (env.PAYMENT_TEST_SECRET_KEY || env.PAYMENT_SECRET_KEY) : env.PAYMENT_SECRET_KEY;
  return key || null;
}

export function stripeMode(key) {
  if (!key) return "test";
  return key.startsWith("sk_live_") || key.startsWith("rk_live_") ? "live" : "test";
}

async function stripeCall(key, path, params) {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: params ? "POST" : "GET",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: params ? new URLSearchParams(params).toString() : undefined,
  });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok, body };
}

function humanPage(title, message) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} — Rap Lyrics</title><style>body{margin:0;font-family:system-ui,sans-serif;background:#f7c948;color:#241b04;display:grid;place-items:center;min-height:100vh}main{max-width:34rem;padding:2rem;text-align:center}h1{font-size:1.6rem}p{line-height:1.5}a{color:#241b04}</style></head><body><main><h1>${title}</h1><p>${message}</p><p><a href="/pricing/">Back to pricing</a></p></main></body></html>`, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}

function form(price, qty) {
  const p = {};
  if (price.startsWith("price_")) { p[`line_items[0][price]`] = price; }
  else {
    const tier = price === "annual" ? PRICES["pro-annual"] : PRICES["pro-monthly"];
    p[`line_items[0][price_data][currency]`] = "usd";
    p[`line_items[0][price_data][unit_amount]`] = String(Math.round(tier.amount_usd * 100));
    p[`line_items[0][price_data][recurring][interval]`] = tier.period;
    p[`line_items[0][price_data][product_data][name]`] = `Rap Lyrics ${tier.name}`;
    p[`line_items[0][price_data][product_data][metadata][shipsite_project_id]`] = "rap-lyrics";
    p[`line_items[0][price_data][product_data][metadata][shipsite_tier_id]`] = tier.id;
  }
  p[`line_items[0][quantity]`] = String(qty || 1);
  return p;
}

export async function handlePay(request, env, ctx, pathname) {
  const url = new URL(request.url);
  const jsonHeaders = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
  const key = stripeKey(env);

  if (pathname === "/api/pay/plan") {
    return new Response(JSON.stringify({
      plans: Object.values(PRICES),
      mode: stripeMode(key),
      keysBound: Boolean(key),
    }), { status: 200, headers: jsonHeaders });
  }

  if (pathname === "/api/pay/status") {
    return new Response(JSON.stringify({ keysBound: Boolean(key), mode: stripeMode(key) }), { status: 200, headers: jsonHeaders });
  }

  if (pathname === "/api/pay/checkout") {
    if (!key) return humanPage("Payments are not connected yet", "Paid plans are not on sale right now — the free generator needs no account and no payment. Check back soon.");
    const { getUserFromSession } = await import("../session.mjs");
    const user = await getUserFromSession(env, request);
    if (!user) {
      // A visitor following the buy link gets the sign-in flow, not raw JSON;
      // after Google they come straight back to this checkout.
      const wantsHtml = (request.headers.get("Accept") ?? "").includes("text/html");
      if (wantsHtml) {
        const nextPath = `/api/pay/checkout?plan=${encodeURIComponent(url.searchParams.get("plan") ?? "monthly")}`;
        return Response.redirect(`${url.origin}/api/auth/google/start?next=${encodeURIComponent(nextPath)}`, 302);
      }
      return new Response(JSON.stringify({ error: "auth_required" }), { status: 401, headers: jsonHeaders });
    }
    const tier = url.searchParams.get("plan") === "annual" || url.searchParams.get("plan") === "pro-annual" ? "annual" : "monthly";
    const priceId = tier === "annual" ? env.STRIPE_PRICE_PRO_ANNUAL : env.STRIPE_PRICE_PRO_MONTHLY;
    const params = {
      ...form(priceId || tier, 1),
      mode: "subscription",
      success_url: `${url.origin}/api/pay/return?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${url.origin}/pricing/`,
      client_reference_id: String(user.id),
      "metadata[shipsite_project_id]": "rap-lyrics",
      "metadata[shipsite_tier_id]": tier === "annual" ? "pro-annual" : "pro-monthly",
      "subscription_data[metadata][shipsite_project_id]": "rap-lyrics",
      "subscription_data[metadata][shipsite_tier_id]": tier === "annual" ? "pro-annual" : "pro-monthly",
    };
    const { ok, body } = await stripeCall(key, "checkout/sessions", params);
    if (!ok) {
      const wantsHtml = (request.headers.get("Accept") ?? "").includes("text/html");
      if (wantsHtml) return humanPage("Checkout could not start", "Something went wrong opening checkout. Please try again in a moment — the free generator keeps working without it.");
      return new Response(JSON.stringify({ error: "checkout_failed", detail: body?.error?.message ?? "" }), { status: 502, headers: jsonHeaders });
    }
    return new Response(JSON.stringify({ url: body.url }), { status: 200, headers: jsonHeaders });
  }

  if (pathname === "/api/pay/return") {
    const sessionId = url.searchParams.get("session_id");
    if (!key || !sessionId) return Response.redirect(`${url.origin}/pricing/?paid=unknown`, 302);
    const { ok, body } = await stripeCall(key, `checkout/sessions/${encodeURIComponent(sessionId)}`);
    const paid = ok && body.payment_status === "paid" && body.metadata?.["shipsite_project_id"] === "rap-lyrics";
    if (paid && body.client_reference_id && env.DB) {
      const tier = body.metadata?.["shipsite_tier_id"] ?? "pro-monthly";
      await env.DB.prepare(`UPDATE users SET tier = ?2, stripe_customer_id = ?3 WHERE id = ?1`)
        .bind(Number(body.client_reference_id), tier, body.customer ?? null).run();
    }
    return Response.redirect(`${url.origin}/pricing/?paid=${paid ? "1" : "0"}`, 302);
  }

  if (pathname === "/api/pay/portal") {
    if (!key) return humanPage("Payments are not connected yet", "Subscription management is not available right now. Check back soon.");
    const { getUserFromSession } = await import("../session.mjs");
    const user = await getUserFromSession(env, request);
    if (!user || !user.stripe_customer_id) {
      const wantsHtml = (request.headers.get("Accept") ?? "").includes("text/html");
      if (wantsHtml) return Response.redirect(`${url.origin}/pricing/?portal=none`, 302);
      return new Response(JSON.stringify({ error: "no_subscription" }), { status: 404, headers: jsonHeaders });
    }
    const { ok, body } = await stripeCall(key, "billing_portal/sessions", {
      customer: user.stripe_customer_id,
      return_url: `${url.origin}/pricing/`,
    });
    if (!ok) return new Response(JSON.stringify({ error: "portal_failed" }), { status: 502, headers: jsonHeaders });
    return new Response(JSON.stringify({ url: body.url }), { status: 200, headers: jsonHeaders });
  }

  if (pathname === "/api/pay/webhook") {
    const secret = env.PAYMENT_WEBHOOK_SECRET;
    const sigHeader = request.headers.get("stripe-signature") ?? "";
    const raw = await request.text();
    const parts = Object.fromEntries(sigHeader.split(",").map((p) => p.split("=")));
    let verified = false;
    if (secret && parts.t && parts.v1) {
      const keyBytes = new TextEncoder().encode(secret);
      const payload = new TextEncoder().encode(`${parts.t}.${raw}`);
      const digest = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
        .then((k) => crypto.subtle.sign("HMAC", k, payload));
      const expected = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
      verified = expected === parts.v1;
    }
    if (!verified) return new Response(JSON.stringify({ error: "bad_signature" }), { status: 400, headers: jsonHeaders });
    const event = JSON.parse(raw);
    const obj = event.data?.object ?? {};
    if (event.type === "checkout.session.completed" && env.DB && obj.client_reference_id) {
      const tier = obj.metadata?.["shipsite_tier_id"] ?? "pro-monthly";
      await env.DB.prepare(`UPDATE users SET tier = ?2, stripe_customer_id = ?3 WHERE id = ?1`)
        .bind(Number(obj.client_reference_id), tier, obj.customer ?? null).run();
    }
    if ((event.type === "customer.subscription.deleted" || event.type === "customer.subscription.updated") && env.DB && obj.customer) {
      const active = obj.status === "active" || obj.status === "trialing" || obj.status === "past_due";
      if (!active) {
        await env.DB.prepare(`UPDATE users SET tier = 'free' WHERE stripe_customer_id = ?1`).bind(obj.customer).run();
      }
    }
    return new Response(JSON.stringify({ received: true }), { status: 200, headers: jsonHeaders });
  }

  return null;
}
