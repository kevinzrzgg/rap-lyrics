// Shared session helpers for the Rap Lyrics Worker API.

export const SESSION_COOKIE = "rl_sess";
export const SESSION_HINT_COOKIE = "shipsite_session_hint";
const SESSION_DAYS = 30;

export function getCookie(request, name) {
  const header = request.headers.get("Cookie") ?? "";
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

export function sessionCookie(id, maxAgeSeconds = SESSION_DAYS * 86400) {
  return `${SESSION_COOKIE}=${encodeURIComponent(id)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

/** A readable (not HttpOnly) marker that a session is stored: pages read it to know /api/auth/me is worth asking. */
export function sessionHintCookie(maxAgeSeconds = SESSION_DAYS * 86400) {
  return `${SESSION_HINT_COOKIE}=1; Path=/; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

export function newId() {
  return crypto.randomUUID();
}

export async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// A visitor is signed in through the site's own sessions table (rl_sess) or
// through shipsite_sessions, written by the platform's sign-in module
// (shipsite_session cookie; token_hash = SHA-256 hex of the token).
export async function getUserFromSession(env, request) {
  const sid = getCookie(request, SESSION_COOKIE);
  const token = getCookie(request, "shipsite_session");
  if (!env.DB || (!sid && !token)) return null;
  let row = null;
  if (sid) {
    row = await env.DB.prepare(
      `SELECT u.id, u.email, u.name, u.tier, u.current_period_end, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?1`
    ).bind(sid).first();
    if (row && row.expires_at < new Date().toISOString()) {
      await env.DB.prepare(`DELETE FROM sessions WHERE id = ?1`).bind(sid).run();
      row = null;
    }
  }
  if (!row && token) {
    const hash = await sha256Hex(token);
    try {
      row = await env.DB.prepare(
        `SELECT u.id, u.email, u.name, u.tier, u.current_period_end, s.expires_at
         FROM shipsite_sessions s JOIN users u ON u.google_sub = s.user_sub WHERE s.token_hash = ?1`
      ).bind(hash).first();
    } catch {
      row = null; // table not created yet on this deployment
    }
    if (row && row.expires_at < new Date().toISOString()) {
      await env.DB.prepare(`DELETE FROM shipsite_sessions WHERE token_hash = ?1`).bind(hash).run();
      row = null;
    }
  }
  if (!row) return null;
  if (row.expires_at < new Date().toISOString()) {
    await env.DB.prepare(`DELETE FROM sessions WHERE id = ?1`).bind(sid).run();
    return null;
  }
  return { id: row.id, email: row.email, name: row.name, tier: row.tier, currentPeriodEnd: row.current_period_end };
}

export async function createSession(env, userId) {
  const id = newId();
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000).toISOString();
  await env.DB.prepare(`INSERT INTO sessions (id, user_id, expires_at) VALUES (?1, ?2, ?3)`)
    .bind(id, userId, expires).run();
  return id;
}

export function paidTier(user) {
  if (!user) return null;
  if (user.tier === "pro" && (!user.currentPeriodEnd || user.currentPeriodEnd > new Date().toISOString())) return "pro";
  return null;
}
