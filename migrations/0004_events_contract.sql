-- Analytics contract: every row carries a session id and the time it happened.
-- id stays an integer primary key (proof queries order by id DESC).
ALTER TABLE shipsite_events ADD COLUMN sid TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_shipsite_events_sid ON shipsite_events (sid);
