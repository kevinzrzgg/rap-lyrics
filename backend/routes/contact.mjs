// POST /api/_site/contact — the contact form's store. Body: JSON
// { email, message }. Rate-limited to 20 messages per IP per hour; every
// stored message answers { ok: true, stored: true }.

export async function handleContact(request, env, _ctx) {
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), { status: 405, headers: { "Content-Type": "application/json; charset=utf-8", Allow: "POST" } });
  }
  if (!env.DB) return new Response(JSON.stringify({ error: "storage_unavailable" }), { status: 503, headers: { "Content-Type": "application/json; charset=utf-8" } });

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
  const recent = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM contact_messages WHERE ip = ?1 AND created_at > datetime('now', '-1 hour')`
  ).bind(ip).first();
  if (recent && recent.n >= 20) {
    return new Response(JSON.stringify({ error: "rate_limited", stored: false }), { status: 429, headers: { "Content-Type": "application/json; charset=utf-8" } });
  }

  await env.DB.prepare(`INSERT INTO contact_messages (email, message, ip) VALUES (?1, ?2, ?3)`)
    .bind(email, message.slice(0, 10000), ip).run();
  return new Response(JSON.stringify({ ok: true, stored: true }), {
    status: 200,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}
