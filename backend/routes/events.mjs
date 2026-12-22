// POST /api/_site/events — anonymous, cookie-free event storage. The client
// (lib/shipsite-events.ts) posts one JSON event per call: { name, path, props,
// sid }. Purchase and refund events are reserved for the webhook path.
import { ensureDb } from "../db.mjs";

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
  if (["trial_task", "purchase", "checkout_started", "checkout_completed", "refund"].includes(name)) {
    return new Response(JSON.stringify({ error: "reserved_event" }), {
      status: 400,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }
  if (env.DB) {
    try {
      await ensureDb(env);
      const path = typeof event.path === "string" ? event.path.split(/[?#]/)[0].slice(0, 256) : "";
      const occurred = typeof event.ts === "string" && event.ts ? event.ts.slice(0, 64) : new Date().toISOString();
      const sid = ""; // This site measures only aggregate events.
      // The contract's id: "evt_" + 16 lowercase hex from the Worker's own CSPRNG.
      const id =
        "evt_" +
        Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
      const props = JSON.stringify({
        ...Object.fromEntries(Object.entries(event.props ?? {}).filter(([key, value]) =>
          !/sid|attempt|checkout|order|session|reference|email|topic|lyrics/i.test(key) &&
          ["string", "boolean", "number"].includes(typeof value)
        )),
        ...(event.environment === "production" || event.environment === "preview"
          ? { environment: event.environment }
          : {}),
      });
      await env.DB.prepare(
        "INSERT INTO shipsite_events (id, name, path, ts, props, sid, occurred_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
      )
        .bind(id, name, path, occurred, props, sid, occurred)
        .run();
    } catch (err) {
      // A missing table or a rejected insert is not a recorded visit.
      console.error("event_store_failed", err);
      return new Response(JSON.stringify({ error: "event_store_failed" }), {
        status: 500,
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
      });
    }
  }
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}
