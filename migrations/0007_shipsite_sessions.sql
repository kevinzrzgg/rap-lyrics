-- The platform session contract (owner-accounts.md, sign-in): a session is a
-- row in shipsite_sessions keyed by the SHA-256 hex of the token the
-- shipsite_session cookie carries. QA signs a test buyer in by inserting such
-- a row, so the Worker reads exactly this table and cookie. The site's own
-- Google sign-in writes the same shape (backend/session.mjs). Apply with
--   npx wrangler d1 migrations apply DB --env preview --remote
--   npx wrangler d1 migrations apply DB --env production --remote
CREATE TABLE IF NOT EXISTS shipsite_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT UNIQUE NOT NULL,
  user_sub TEXT NOT NULL,
  user_email TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
