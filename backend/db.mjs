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
          id INTEGER PRIMARY KEY AUTOINCREMENT,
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
      return true;
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}
