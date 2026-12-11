// POST /api/_site/events — anonymous, cookie-free event storage. The client
// (lib/events.ts) posts one JSON event per call: { name, path, ts, props,
// environment }.
// Rows carry no identifier of any kind, so no consent is needed (parity P5).
export async function handleEvents(request, env, ctx) {
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
  let event;
  try {
    event = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "bad_json" }), {
      status: 400,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }
  const name = typeof event?.name === "string" ? event.name.slice(0, 64) : "";
  if (!name) {
    return new Response(JSON.stringify({ error: "bad_event" }), {
      status: 400,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }
  // Purchase events carry money data and are written only by the Worker's own
  // webhook path, with evs_ ids. A browser client that claims one is refused
  // (owner-accounts.md, Analytics).
  if (["purchase", "checkout_started", "checkout_completed", "refund"].includes(name)) {
    return new Response(JSON.stringify({ error: "reserved_event" }), {
      status: 400,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }
  if (env.DB) {
    const props = JSON.stringify({
      ...(event.props && typeof event.props === "object" ? event.props : {}),
      ...(event.environment === "production" || event.environment === "preview"
        ? { environment: event.environment }
        : {}),
    });
    const path = typeof event.path === "string" ? event.path.slice(0, 256) : "";
    const ts = typeof event.ts === "string" ? event.ts.slice(0, 64) : "";
    const insert = () =>
      env.DB.prepare(
        "INSERT INTO shipsite_events (name, path, ts, props) VALUES (?, ?, ?, ?)"
      )
        .bind(name, path, ts, props)
        .run();
    try {
      await insert();
    } catch (err) {
      const missing = /no such table/i.test(String(err?.cause?.message || err?.message || err));
      if (!missing) {
        console.error("event_store_failed", err);
        return new Response(JSON.stringify({ error: "event_store_failed" }), {
          status: 500,
          headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
        });
      }
      try {
        await env.DB.prepare(
          "CREATE TABLE IF NOT EXISTS shipsite_events (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, path TEXT NOT NULL DEFAULT '', ts TEXT NOT NULL, props TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT (datetime('now')))"
        ).run();
        await env.DB.prepare(
          "CREATE INDEX IF NOT EXISTS idx_shipsite_events_name ON shipsite_events (name)"
        ).run();
        await insert();
      } catch (again) {
        console.error("event_store_failed", again);
        return new Response(JSON.stringify({ error: "event_store_failed" }), {
          status: 500,
          headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
        });
      }
    }
  }
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}
