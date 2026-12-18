// Payment routes on the owner's Waffo account (PAYMENT_PROVIDER=waffo).
// Free-first launch: the pages carry no checkout control and every paid entry
// answers honestly until sales open — the owner flips PAYMENT_SALES_OPEN to
// "1" and creates the store's products, and these routes start selling with no
// further code change. Stripe is fully gone: the only payment credentials read
// are Waffo's merchant id and private key (test pair on the preview).
//
// Every Waffo call is a signed request, exactly the scheme owner-accounts.md
// documents and the store command uses: headers content-type, x-merchant-id,
// x-timestamp (unix seconds) and x-signature = RSA-SHA256 (PKCS8 key) over the
// canonical string `POST\n{path}\n{timestamp}\n{base64(sha256(body))}`, posted
// to api.waffo.ai; the answer's payload sits under data, its errors under
// errors. The webhook is verified with the same canonical scheme.

const WAFFO_API_BASE = "https://api.waffo.ai";

// The pricing contract (plan pricing.md): Free $0 on device; Pro $9.99 a month
// with the first month at $2.00 for first-time buyers (owner's decision: exactly
// $2 — it renews at the regular $9.99/month); Pro yearly $89.99;
// Studio $19.99 a month at 1,100 generations (kept at or below 1,139 so the
// tier's gross margin stays at or above 50% at the contract's provider cost);
// Studio yearly $199.99; Credit Pack $4.99 once for 100 generations that never
// expire.
const PRICES = {
  free: {
    id: "free", name: "Free", amount_usd: 0, period: "month",
    device_verses: "unlimited", cloud_generations_per_month: 0,
  },
  pro: {
    id: "pro", name: "Pro monthly", amount_usd: 9.99, period: "month",
    intro_first_month_usd: 2.00, cloud_generations_per_month: 400,
  },
  "pro-annual": {
    id: "pro-annual", name: "Pro yearly", amount_usd: 89.99, period: "year",
    cloud_generations_per_month: 400,
  },
  studio: {
    id: "studio", name: "Studio monthly", amount_usd: 19.99, period: "month",
    cloud_generations_per_month: 1100,
  },
  "studio-annual": {
    id: "studio-annual", name: "Studio yearly", amount_usd: 199.99, period: "year",
    cloud_generations_per_month: 1100,
  },
  "credit-pack": {
    id: "credit-pack", name: "Credit Pack", amount_usd: 4.99, period: "once",
    cloud_credits: 100,
  },
};

function payKey(env) {
  return env.SHIPSITE_ENVIRONMENT === "preview"
    ? env.PAYMENT_TEST_PRIVATE_KEY || env.PAYMENT_PRIVATE_KEY
    : env.PAYMENT_PRIVATE_KEY;
}

function payMerchant(env) {
  return env.SHIPSITE_ENVIRONMENT === "preview"
    ? env.PAYMENT_TEST_MERCHANT_ID || env.PAYMENT_MERCHANT_ID
    : env.PAYMENT_MERCHANT_ID;
}

function payMode(env) {
  return env.SHIPSITE_ENVIRONMENT === "production" ? "live" : "test";
}

// Sales stay closed until the owner turns them on; the pages meanwhile mark
// every paid plan "Coming soon" and nothing links here.
function salesOpen(env) {
  return env.PAYMENT_SALES_OPEN === "1" && Boolean(payKey(env));
}

// The Waffo product id per tier, from the site's own WAFFO_PRODUCT_* vars
// (recorded in wrangler.toml per environment, created in this site's store
// with the store command). Checkout charges with these, never with the tier
// id itself, and /api/pay/status reports them so the catalog is checkable.
function products(env) {
  const ids = {};
  for (const tier of Object.keys(PRICES)) {
    if (tier === "free") continue;
    const value = env[`WAFFO_PRODUCT_${tier.toUpperCase().replace(/-/g, "_")}`];
    if (value) ids[tier] = value;
  }
  return ids;
}

function humanPage(title, message, status = 503) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} — Rap Lyrics</title><style>body{font-family:system-ui,sans-serif;background:#1c2a2e;color:#edf1f0;display:grid;place-items:center;min-height:100vh;margin:0}main{max-width:34rem;padding:2rem}h1{font-size:1.6rem}a{color:#f2c445}</style></head><body><main><h1>${title}</h1><p>${message}</p><p><a href="/pricing/">See the plans</a> · <a href="/">Open the free generator</a></p></main></body></html>`;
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
    return json({
      plans: Object.values(PRICES),
      mode: payMode(env),
      keysBound: Boolean(payKey(env)),
      salesOpen: salesOpen(env),
    });
  }

  if (pathname === "/api/pay/status") {
    return json({
      keysBound: Boolean(payKey(env)),
      mode: payMode(env),
      project: env.SHIPSITE_PROJECT_ID ?? null,
      // Product ids the checkout charges with, per tier (WAFFO_PRODUCT_*).
      products: products(env),
      salesOpen: salesOpen(env),
    });
  }

  if (pathname === "/api/pay/checkout") {
    if (!salesOpen(env)) {
      return humanPage(
        "Paid plans are not on sale yet",
        "The on-device verse writer is free and needs no account. Pro, Studio and the Credit Pack open soon — the pricing page will say when.",
        503,
      );
    }
    // Sales are open: the visitor signs in first, then Waffo's hosted checkout
    // for the chosen plan. The plan id comes from the checkout link, the
    // project tag from the site's own SHIPSITE_PROJECT_ID var.
    const { getUserFromSession } = await import("../session.mjs");
    const user = await getUserFromSession(env, request);
    if (!user) return Response.redirect(new URL("/pricing/?signin=required", request.url).toString(), 302);
    const planId = new URL(request.url).searchParams.get("plan") ?? "";
    const plan = PRICES[planId];
    if (!plan || plan.id === "free") return humanPage("Unknown plan", "That plan id is not one of the pricing plans.", 404);
    const projectId = env.SHIPSITE_PROJECT_ID;
    if (!projectId) return humanPage("Not configured", "The site's project id is missing; checkout is disabled.", 503);
    const productId = products(env)[plan.id];
    if (!productId) return humanPage("Checkout unavailable", "This plan is not open for sale yet. The pricing page shows what is on sale today.", 503);
    const created = await waffoCall(
      env,
      "/v1/actions/checkout/create-session",
      {
        storeId: env.WAFFO_STORE_ID,
        productId,
        amountUsd: plan.id === "pro" && plan.intro_first_month_usd ? plan.intro_first_month_usd : plan.amount_usd,
        period: plan.period,
        project: projectId,
        tier: plan.id,
        clientReferenceId: String(user.id),
        returnUrl: new URL("/api/pay/return", request.url).toString(),
      },
      crypto.randomUUID(),
    );
    const checkoutUrl = created.body?.url ?? created.body?.data?.url;
    if (!created.ok || !checkoutUrl) {
      return humanPage("Checkout could not start", "The payment provider did not return a checkout page. Try again in a minute.");
    }
    return Response.redirect(checkoutUrl, 302);
  }

  if (pathname === "/api/pay/return") {
    return Response.redirect(new URL("/pricing/?paid=check", request.url).toString(), 302);
  }

  if (pathname === "/api/pay/portal") {
    // The billing portal: a signed-in buyer lands on a page that names their
    // plan and the way to cancel it; anyone else is sent to sign-in (browser)
    // or asked to sign in (script). Never an error page.
    const { getUserFromSession, paidTier } = await import("../session.mjs");
    const user = await getUserFromSession(env, request);
    if (!user) {
      const wantsPage = (request.headers.get("Sec-Fetch-Mode") ?? "navigate") === "navigate";
      if (wantsPage) {
        return Response.redirect(new URL("/api/auth/google/start?returnTo=/api/pay/portal", request.url).toString(), 302);
      }
      return json({ error: "signin_required" }, 401);
    }
    const tier = paidTier(user);
    if (tier) {
      return humanPage(
        "Billing portal",
        "You are signed in. Your plan: " + tier + ". To cancel, use the contact form with the email you subscribed with — cancellation is honoured any time and your access runs to the end of the period you paid for. A billing error is put right with your receipt.",
        200,
      );
    }
    return humanPage(
      "Billing portal",
      "You are signed in, but no active paid plan is on this account. If you have paid and the plan is not showing, use the contact form with your receipt and it will be put right.",
      200,
    );
  }

  if (pathname === "/api/pay/webhook") {
    // Waffo's webhook, verified with the site's own Waffo key; it is
    // registered at go-live only, so until then nothing posts here.
    const raw = await request.text();
    if (!payKey(env)) return json({ error: "keys_not_bound" }, 503);
    // Waffo signs its webhook with the same canonical scheme as every call:
    // x-signature over `POST\n{path}\n{x-timestamp}\n{base64(sha256(raw))}`.
    const timestamp = request.headers.get("x-timestamp") ?? "";
    const provided = request.headers.get("x-signature") ?? "";
    const digest = await sha256Base64(raw);
    const expected = await signBody(payKey(env), `POST\n${pathname}\n${timestamp}\n${digest}`);
    if (!timestamp || !provided || provided !== expected) return json({ error: "bad_signature" }, 400);
    const event = JSON.parse(raw);
    const grant = { purchase: "grant", refund: "revoke", cancel: "revoke" }[event.type];
    if (!grant || !event.project || event.project !== env.SHIPSITE_PROJECT_ID) {
      return json({ ignored: true });
    }
    const userId = Number(event.clientReferenceId);
    if (!userId) return json({ ignored: true });
    const { getDb } = await import("../db.mjs");
    const db = getDb(env);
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

export { handlePay, PRICES };
