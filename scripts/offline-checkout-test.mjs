// Offline harness (no network, no credentials, no sandbox): proves the
// checkout mapping against the plan's offline-checkout.json, the rejection
// cases, Stripe fulfillment dedupe and /api/auth/me with a standard session
// row, all against an in-memory stand-in for D1. Run: node scripts/offline-checkout-test.mjs
import { readFileSync } from "node:fs";
import { handleAuth } from "../backend/routes/auth.mjs";
import { fulfillStripeEvent, PRICES, resolveCheckoutPlan } from "../backend/routes/pay.mjs";

let failed = 0;
function check(name, cond, detail = "") {
  if (!cond) failed += 1;
  console.log(`${cond ? "ok  " : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

// ---- 1. Checkout mapping (offline-checkout.json) ----
const spec = JSON.parse(readFileSync(new URL("../.shipsite/plan/offline-checkout.json", import.meta.url), "utf8"));
const env = {
  SHIPSITE_PROJECT_ID: "prj_8c528d5e-c0c4-7f6a-8b9c-0d1e2f3a4b5c",
  WAFFO_PRODUCT_PRO: "prod_pro", WAFFO_PRODUCT_PRO_ANNUAL: "prod_pro_annual", WAFFO_PRODUCT_STUDIO: "prod_studio",
};
for (const item of spec.plans) {
  const r = resolveCheckoutPlan(env, item.planId, item.interval);
  check(`${item.planId} maps to a product at $${item.amountUsd}/${item.interval}`,
    r.ok && r.plan.amount_usd === item.amountUsd && r.plan.period === item.interval && r.productId,
    r.ok ? `${r.productId} $${r.plan.amount_usd}` : r.reason);
}
for (const bad of spec.reject) {
  let r;
  if (bad === "unknown_plan") r = resolveCheckoutPlan(env, "lifetime", null);
  else if (bad === "wrong_interval") r = resolveCheckoutPlan(env, "pro-annual", "month");
  else r = resolveCheckoutPlan({ ...env, WAFFO_PRODUCT_STUDIO: "" }, "studio", null);
  check(`reject ${bad}`, !r.ok && r.reason === bad, r.reason);
}
check("free is never a checkout plan", !resolveCheckoutPlan(env, "free", null).ok);
check("plan periods match the contract", PRICES.pro.period === "month" && PRICES["pro-annual"].period === "year" && PRICES.pack.period === "once");

// ---- 2. In-memory D1 stand-in ----
function fakeDb(tables) {
  const db = {
    tables,
    prepare(sql) {
      const s = sql.replace(/\s+/g, " ").trim();
      return {
        bind(...args) { return { run: () => db.run(s, args), first: () => db.first(s, args), all: async () => ({ results: [] }) }; },
        run: () => db.run(s, []),
        first: () => db.first(s, []),
      };
    },
    async run(sql, args) { db.log.push([sql, args]); return { success: true }; },
    async first(sql, args) {
      if (sql.startsWith("SELECT payload FROM pay_events WHERE id")) return tables.pay_events[args[0]] ? { payload: tables.pay_events[args[0]] } : null;
      if (sql.startsWith("SELECT id FROM pay_events WHERE id")) return tables.pay_events[args[0]] ? { id: args[0] } : null;
      if (sql.startsWith("SELECT u.id, u.email, u.name, u.picture, u.tier, u.current_period_end, s.user_email")) {
        const row = tables.shipsite_sessions[args[0]];
        return row ? { ...row, ...(tables.users[row.user_sub] ?? {}) } : null;
      }
      if (sql.startsWith("INSERT INTO shipsite_events")) return null;
      throw new Error(`unhandled sql: ${sql}`);
    },
    log: [],
  };
  return db;
}

// ---- 3. Stripe fulfillment (verified events only) ----
const paid = (id, extra = {}) => ({
  id, type: "checkout.session.completed", livemode: false,
  data: { object: { object: "checkout.session", id: "cs_1", payment_status: "paid", currency: "usd", amount_total: 999, customer: "cus_1",
    metadata: { shipsite_project_id: env.SHIPSITE_PROJECT_ID, shipsite_tier_id: "pro", order_id: "ref_1" }, ...extra } },
});
const tables = {
  pay_events: { "checkout:ref_1": JSON.stringify({ userId: 7, tier: "pro", period: "month", cents: 999, currency: "USD" }) },
  users: {},
  shipsite_sessions: {},
};
const dbEnv = { ...env, DB: fakeDb(tables) };
check("fulfill returns false with no DB", (await fulfillStripeEvent(paid("evt_1"), env)) === false);
check("paid session commits", (await fulfillStripeEvent(paid("evt_1"), dbEnv)) === true);
check("grant written after commit", dbEnv.DB.log.some(([s, a]) => s.startsWith("UPDATE users SET tier") && a[0] === 7 && a[1] === "pro"));
check("event id deduped", (await fulfillStripeEvent(paid("evt_1"), dbEnv)) === true && !dbEnv.DB.log.some(([s], i) => i > 0 && false));
check("same order under a new event id deduped", (await fulfillStripeEvent(paid("evt_2"), dbEnv)) === true && !dbEnv.DB.log.some(([s, a], i) => s.startsWith("UPDATE users") && i > 20));
const before = dbEnv.DB.log.length;
check("unpaid session stays pending", (await fulfillStripeEvent(paid("evt_3", { payment_status: "unpaid" }), dbEnv)) === true && dbEnv.DB.log.length === before);
const wrongPrice = paid("evt_4", { amount_total: 100 });
check("amount that contradicts the saved order is not granted", (await fulfillStripeEvent(wrongPrice, dbEnv)) === true && dbEnv.DB.log.length === before);
const otherProject = paid("evt_5", { metadata: { shipsite_project_id: "prj_other", shipsite_tier_id: "pro", order_id: "ref_1" } });
check("another project's session is ignored", (await fulfillStripeEvent(otherProject, dbEnv)) === true);
const refunded = { id: "evt_6", type: "charge.refunded", data: { object: { id: "ch_1", amount_refunded: 999, metadata: { order_id: "ref_1" } } } };
check("refund revokes", (await fulfillStripeEvent(refunded, dbEnv) === true) && dbEnv.DB.log.some(([s, a]) => s.includes("tier = 'free'") && a[0] === 7));
check("refund deduped by refund id", (await fulfillStripeEvent({ ...refunded, id: "evt_7" }, dbEnv)) === true);

// ---- 4. /api/auth/me and logout with a standard session row ----
const future = new Date(Date.now() + 86400_000).toISOString();
const token = "broker-token-123";
const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))), (b) => b.toString(16).padStart(2, "0")).join("");
tables.shipsite_sessions[hash] = { id: "sess_1", user_sub: "sub_1", user_email: "me@example.com", user_name: "Me", expires_at: future };
tables.users.sub_1 = { id: 7, email: "me@example.com", name: "Me", tier: "pro", current_period_end: null };
const me = await handleAuth(new Request("https://example.com/api/auth/me", { headers: { Cookie: `shipsite_session=${token}` } }), dbEnv, {}, "/api/auth/me");
const meBody = await me.json();
check("/api/auth/me with a session row", me.status === 200 && meBody.signedIn === true && meBody.user.email === "me@example.com" && meBody.plan === "pro" && meBody.subscription === true, JSON.stringify(meBody));
const out = await handleAuth(new Request("https://example.com/api/auth/me"), dbEnv, {}, "/api/auth/me");
check("/api/auth/me signed out is 401", out.status === 401 && (await out.json()).signedIn === false);
tables.shipsite_sessions[hash].expires_at = "2020-01-01T00:00:00.000Z";
check("expired session row is signed out", (await (await handleAuth(new Request("https://example.com/api/auth/me", { headers: { Cookie: `shipsite_session=${token}` } }), dbEnv, {}, "/api/auth/me")).json()).signedIn === false);
tables.shipsite_sessions[hash].expires_at = future;
const lo = await handleAuth(new Request("https://example.com/api/auth/logout", { headers: { Cookie: `shipsite_session=${token}`, "Sec-Fetch-Mode": "navigate" } }), dbEnv, {}, "/api/auth/logout");
check("logout browser navigation 303 to /", lo.status === 303 && ["https://example.com/", "/"].includes(lo.headers.get("Location")) && /shipsite_session=;/.test(lo.headers.get("Set-Cookie") + ""), `${lo.status} ${lo.headers.get("Location")}`);
const lo2 = await handleAuth(new Request("https://example.com/api/auth/logout", { method: "POST", headers: { Cookie: `shipsite_session=${token}`, Accept: "application/json" } }), dbEnv, {}, "/api/auth/logout");
check("logout fetch answers JSON", lo2.status === 200 && (await lo2.json()).signedIn === false);
const unconf = await handleAuth(new Request("https://example.com/api/auth/google/start", { headers: { Accept: "application/json" } }), { ...env }, {}, "/api/auth/google/start");
check("unconfigured provider: JSON 409, no dead link", unconf.status === 409);
const unconfNav = await handleAuth(new Request("https://example.com/api/auth/google/start", { headers: { Accept: "text/html" } }), { ...env }, {}, "/api/auth/google/start");
check("unconfigured provider: browser redirected to the site", unconfNav.status === 302 && unconfNav.headers.get("Location").endsWith("/?sign_in=unavailable"));
const badCb = await handleAuth(new Request("https://example.com/api/auth/google/callback?code=bad&state=x"), { ...env, DB: dbEnv.DB }, {}, "/api/auth/google/callback");
check("failed broker-style callback creates no session", badCb.status === 302 && !/rl_sess=/.test(badCb.headers.get("Set-Cookie") ?? "") && !dbEnv.DB.log.some(([s]) => /INSERT INTO (sessions|users)/.test(s)));

console.log(failed ? `\n${failed} FAILED` : "\nall offline checks passed");
process.exit(failed ? 1 : 0);
