-- Pay orders: every checkout persists an opaque order before the redirect to
-- Waffo's hosted checkout, and the return route and the webhook grant from it
-- (atomic and idempotent, keyed by store, mode and order).
CREATE TABLE IF NOT EXISTS pay_orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  project TEXT NOT NULL,
  store_id TEXT NOT NULL,
  tier TEXT NOT NULL,
  period TEXT NOT NULL,
  amount_usd REAL NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  mode TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  waffo_order_id TEXT,
  customer_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_pay_orders_user ON pay_orders(user_id, tier, status);
CREATE INDEX IF NOT EXISTS idx_pay_orders_waffo ON pay_orders(waffo_order_id);
