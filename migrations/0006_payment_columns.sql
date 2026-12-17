-- The payment provider is Waffo; the Stripe-era column and table names are
-- renamed so no trace of the replaced provider remains (P28).
ALTER TABLE users RENAME COLUMN stripe_customer_id TO payment_customer_id;
ALTER TABLE stripe_events RENAME TO pay_events;
