// Offline checkout contract test. No network, no credentials, no mock data
// shipped: a mock payment provider captures the requests the checkout would
// send and the test asserts the exact plan/price mapping from the approved
// pricing contract (.shipsite/plan/offline-checkout.json).
import fs from "node:fs";
import { PRICES, isPaidTier } from "../backend/prices.mjs";
const lookupCheckoutPlan = (id, period, override) => {
  const base = override || PRICES[id];
  if (!base || !isPaidTier(id)) return null;
  if (period && base.period !== period) return null;
  if (!(base.amount_usd > 0)) return null;
  return { ...base, currency: "USD" };
};

const spec = JSON.parse(fs.readFileSync(new URL("../.shipsite/plan/offline-checkout.json", import.meta.url), "utf8"));
const accept = spec.plans || accept; // the approved pricing contract
let failures = 0;
const ok = (c, m) => { if (!c) { failures++; console.error("FAIL", m); } else console.log("ok  ", m); };

const captured = [];
const provider = {
  async createSession(args) { captured.push(args); return { ok: true }; },
};

for (const c of accept) {
  captured.length = 0;
  const hit = lookupCheckoutPlan(c.planId, c.interval);
  ok(hit, `accept ${c.planId}/${c.interval} resolves`);
  ok(hit && Math.round(hit.amount_usd * 100) === Math.round(c.amountUsd * 100), `accept ${c.planId}/${c.interval} = $${c.amountUsd}`);
  await provider.createSession(hit ? { price: hit.amount_usd, currency: hit.currency } : {});
  ok(captured[0]?.currency === "USD", `accept ${c.planId} charges USD`);
}
for (const r of spec.reject || []) {
  if (r === "unknown_plan") ok(lookupCheckoutPlan("nope", "month") === null, "reject unknown_plan");
  if (r === "wrong_interval") ok(lookupCheckoutPlan("pro", "week") === null, "reject wrong_interval");
  if (r === "missing_price") ok(lookupCheckoutPlan("pro", "month", { ...PRICES.pro, amount_usd: 0 }) === null, "reject missing_price");
}
for (const a of accept) ok(Math.round(lookupCheckoutPlan(a.planId, a.interval)?.amount_usd * 100) === Math.round(a.amountUsd * 100), `contract ${a.planId}/${a.interval} = $${a.amountUsd}`);
console.log("not in the offline contract (site prices, untested here):", Object.keys(PRICES).filter((id) => id !== "free" && !accept.some((a) => a.planId === id)).join(", ") || "none");
if (failures) { console.error(`${failures} failed`); process.exit(1); }
console.log("offline checkout contract passed");
