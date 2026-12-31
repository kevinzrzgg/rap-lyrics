// The pricing contract (plan pricing.md) as the owner set it (chat, 2026-12-25):
// Free, Pro $9.99 a month (400 full-song generations a month) and Pro yearly
// $89.99. Pro's first month is an intro offer, pro-intro: $4.99 for a buyer's
// first purchase only, renewing at $9.99. These tiers are the only things
// checkout can charge, and the ids here match the page's tier ids exactly
// (pro, pro-annual). Shared by checkout, the webhook and the Stripe relay
// fulfillment, so every path grants and checks the same contract.
export const PRICES = {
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
  "studio-annual": {
    id: "studio-annual", name: "Studio yearly", amount_usd: 249.99, period: "year",
    cloud_generations_per_month: 1200,
  },
  pack: {
    id: "pack", name: "Credit Pack", amount_usd: 3.99, period: "once",
    cloud_generations_total: 140,
  },
};

// Pro's first-month intro price in cents (owner decision, 2026-12-25).
export const PRO_INTRO_CENTS = 499;
export const INTRO_OFFER_ID = "pro-intro";

export const PAID_TIER_IDS = Object.keys(PRICES).filter((id) => id !== "free");
export const isPaidTier = (id) => typeof id === "string" && Object.prototype.hasOwnProperty.call(PRICES, id) && id !== "free";
export const tierCents = (id) => Math.round(PRICES[id].amount_usd * 100);
