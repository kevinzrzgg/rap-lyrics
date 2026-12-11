-- Shipsite reads shipsite_events.occurred_at. Keep ts for the site's own queries.
ALTER TABLE shipsite_events ADD COLUMN occurred_at TEXT;
UPDATE shipsite_events SET occurred_at = ts WHERE occurred_at IS NULL AND ts IS NOT NULL AND ts != '';
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred ON shipsite_events (name, occurred_at);
