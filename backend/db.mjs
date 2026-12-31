// Tables the Worker reads and writes. Remote databases are migrated with
// wrangler; a fresh local D1 (the build check) has none of them, so the first
// write creates the contract itself. CREATE TABLE IF NOT EXISTS is idempotent.
let ready = null;

export function ensureDb(env) {
  if (!env.DB) return Promise.resolve(false);
  if (!ready) {
    ready = (async () => {
      await env.DB.prepare(
        `CREATE TABLE IF NOT EXISTS shipsite_events (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          path TEXT NOT NULL DEFAULT '',
          ts TEXT NOT NULL,
          props TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          occurred_at TEXT,
          sid TEXT NOT NULL DEFAULT ''
        )`
      ).run();
      // A table created by an older migration is missing the contract columns.
      for (const sql of [
        "ALTER TABLE shipsite_events ADD COLUMN occurred_at TEXT",
        "ALTER TABLE shipsite_events ADD COLUMN sid TEXT NOT NULL DEFAULT ''",
      ]) {
        try {
          await env.DB.prepare(sql).run();
        } catch {
          /* column already present */
        }
      }
      await env.DB.prepare(
        "CREATE INDEX IF NOT EXISTS idx_shipsite_events_name ON shipsite_events (name)"
      ).run();
      await env.DB.prepare(
        "CREATE INDEX IF NOT EXISTS idx_shipsite_events_sid ON shipsite_events (sid)"
      ).run();
      // Accounts (Google sign-in) and their sessions. Same contract as the
      // migration: the first sign-in on a fresh database creates them.
      await env.DB.prepare(
        `CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          google_sub TEXT NOT NULL UNIQUE,
          email TEXT NOT NULL DEFAULT '',
          name TEXT NOT NULL DEFAULT '',
          tier TEXT NOT NULL DEFAULT 'free',
          payment_customer_id TEXT,
          current_period_end TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`
      ).run();
      await env.DB.prepare(
        `CREATE TABLE IF NOT EXISTS sessions (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id),
          expires_at TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`
      ).run();
      await env.DB.prepare(
        `CREATE TABLE IF NOT EXISTS pay_events (
          id TEXT PRIMARY KEY,
          type TEXT NOT NULL,
          payload TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`
      ).run();
      await env.DB.prepare(
        "CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id)"
      ).run();
      // Idempotency keys for the payment grants and revocations.
      await env.DB.prepare(
        `CREATE TABLE IF NOT EXISTS pay_effects (
          id TEXT PRIMARY KEY,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`
      ).run();
      // The contact form's store, same contract as the migration: created
      // here too, so a preview database that never ran the migration stores.
      await env.DB.prepare(
        `CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
          id TEXT PRIMARY KEY,
          path TEXT NOT NULL DEFAULT '/',
          payload TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`
      ).run();
      await env.DB.prepare(
        "CREATE INDEX IF NOT EXISTS idx_shipsite_contact_created ON shipsite_contact_messages (created_at)"
      ).run();
      return true;
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}
