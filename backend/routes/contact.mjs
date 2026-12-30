// POST /api/_site/contact — the contact form's store. Body: JSON
// { email, message }. Rate-limited to 20 messages per IP per hour; every
// stored message answers { ok: true, stored: true }.
import { ensureDb } from "../db.mjs";

const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8" };

export async function handleContact(request, env, _ctx) {
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), { status: 405, headers: { "Content-Type": "application/json; charset=utf-8", Allow: "POST" } });
  }
  if (!env.DB) return new Response(JSON.stringify({ error: "storage_unavailable" }), { status: 503, headers: { "Content-Type": "application/json; charset=utf-8" } });

  // The table exists on a fresh or unmigrated database before the first read.
  await ensureDb(env);

  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "invalid_json", stored: false }), { status: 400, headers: { "Content-Type": "application/json; charset=utf-8" } });
  }
  const email = String(body?.email ?? "").trim();
  const message = String(body?.message ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return new Response(JSON.stringify({ error: "invalid_email", stored: false }), { status: 400, headers: { "Content-Type": "application/json; charset=utf-8" } });
  }
  if (!message) {
    return new Response(JSON.stringify({ error: "empty_message", stored: false }), { status: 400, headers: { "Content-Type": "application/json; charset=utf-8" } });
  }
  if (message.length > 10000) {
    return new Response(JSON.stringify({ error: "message_too_long", stored: false }), { status: 400, headers: { "Content-Type": "application/json; charset=utf-8" } });
  }

  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  // A rate-limit read that fails never blocks storing the message.
  let recent = null;
  try {
    recent = await env.DB.prepare(
      `SELECT COUNT(*) AS n FROM shipsite_contact_messages WHERE created_at > ?1 AND payload LIKE ?2`
    ).bind(new Date(Date.now() - 3600 * 1000).toISOString(), `%"ip":${JSON.stringify(ip)}%`).first();
  } catch {
    recent = null;
  }
  if (recent && recent.n >= 20) {
    return new Response(JSON.stringify({ error: "rate_limited", stored: false }), { status: 429, headers: { "Content-Type": "application/json; charset=utf-8" } });
  }

  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const id = `msg_${[...bytes].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
  const path = String(body?.path ?? "/contact/").slice(0, 200);
  const name = String(body?.name ?? "").trim().slice(0, 200);
  const createdAt = new Date().toISOString();
  const payload = JSON.stringify({ name, email, message: message.slice(0, 10000), ip });
  try {
    await env.DB.prepare(
      `INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?1, ?2, ?3, ?4)`
    ).bind(id, path, payload, createdAt).run();
  } catch {
    return new Response(JSON.stringify({ error: "storage_unavailable", stored: false }), { status: 503, headers: JSON_HEADERS });
  }
  return new Response(JSON.stringify({ ok: true, stored: true }), {
    status: 200,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}
