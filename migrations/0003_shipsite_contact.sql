-- The owner's inbox reads shipsite_contact_messages (id "msg_" + 16 hex, path, payload JSON, created_at).
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT,
  payload TEXT,
  created_at TEXT
);
