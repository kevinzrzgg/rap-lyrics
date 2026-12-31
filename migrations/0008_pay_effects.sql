-- Idempotency keys for payment grants and revocations (shared by the Waffo
-- webhook, the Stripe relay and the Stripe webhook).
CREATE TABLE IF NOT EXISTS pay_effects (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
