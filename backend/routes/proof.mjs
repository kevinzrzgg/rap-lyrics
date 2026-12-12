// GET /api/conversion-proof — live proof only, never a typed count.
// usage.results_7d counts result_shown events in the last 7 days.
// testimonials lists only output_showcase events whose props.consent is true.
// Both are empty until real use happens; the page renders that honestly.

import { ensureDb } from "../db.mjs";

const WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export async function handleProof(request, env) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return Response.json({ error: "method_not_allowed" }, { status: 405, headers: { allow: "GET, HEAD" } });
  }
  const since = new Date(Date.now() - WINDOW_MS).toISOString();
  let results = 0;
  const testimonials = [];
  if (env.DB) {
    try {
      await ensureDb(env);
      const row = await env.DB.prepare(
        "SELECT COUNT(*) AS n FROM shipsite_events WHERE name = 'result_shown' AND ts >= ?"
      ).bind(since).first();
      results = Number(row?.n ?? 0);
    } catch {
      results = 0;
    }
    try {
      const listed = await env.DB.prepare(
        "SELECT props FROM shipsite_events WHERE name = 'output_showcase' ORDER BY id DESC LIMIT 20"
      ).all();
      for (const record of listed.results ?? []) {
        let props = {};
        try {
          props = JSON.parse(record.props || "{}");
        } catch {
          props = {};
        }
        if (props && props.consent === true && typeof props.text === "string" && props.text.trim()) {
          testimonials.push({
            text: props.text.trim().slice(0, 280),
            name: typeof props.name === "string" ? props.name.slice(0, 60) : "",
          });
        }
      }
    } catch {
      /* no consented reviews yet */
    }
  }
  const body = {
    usage: { results_7d: results, window: "7d" },
    testimonials,
    showcase: [],
  };
  if (request.method === "HEAD") {
    return new Response(null, { status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  }
  return Response.json(body, { headers: { "cache-control": "no-store" } });
}
