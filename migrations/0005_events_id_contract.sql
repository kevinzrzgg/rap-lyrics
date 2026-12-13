-- shipsite_events.id to the analytics contract: TEXT PRIMARY KEY, "evt_" + 16
-- lowercase hex (owner-accounts.md, Analytics). Old integer row ids are carried
-- over as evt_<id padded to 16 hex>, so no recorded event is lost.
CREATE TABLE IF NOT EXISTS shipsite_events_contract (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL DEFAULT '',
  ts TEXT NOT NULL,
  props TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  occurred_at TEXT,
  sid TEXT NOT NULL DEFAULT ''
);

INSERT INTO shipsite_events_contract (id, name, path, ts, props, created_at, occurred_at, sid)
  -- occurred_at is a runtime column (ensureDb adds it); ts is its source, so
  -- carry ts into it rather than reading a column a database may not have.
  SELECT printf('evt_%016x', id), name, path, ts, props, created_at, ts, sid
  FROM shipsite_events;

DROP TABLE shipsite_events;
ALTER TABLE shipsite_events_contract RENAME TO shipsite_events;

CREATE INDEX IF NOT EXISTS idx_shipsite_events_name ON shipsite_events (name);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_sid ON shipsite_events (sid);
