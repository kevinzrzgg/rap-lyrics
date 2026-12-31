// Shared session helpers for the Rap Lyrics Worker API.

export const SESSION_COOKIE = "rl_sess";
export const SESSION_HINT_COOKIE = "shipsite_session_hint";
const SESSION_DAYS = 30;
// brokerTokenHash reads the cookie's length; the cookie itself stays opaque.
export const BROKER_COOKIE = "shipsite_session";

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

export async function getUserFromSession(env, request) {
  const sid = getCookie(request, SESSION_COOKIE);
  if (!env.DB) return null;
  let row = null;
  if (sid) {
    row = await env.DB.prepare(
      `SELECT u.id, u.email, u.name, u.picture, u.tier, u.current_period_end, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?1`
    ).bind(sid).first();
  }
  if (!row) return getBrokerUser(env, request);
  if (row.expires_at < new Date().toISOString()) {
    await env.DB.prepare(`DELETE FROM sessions WHERE id = ?1`).bind(sid).run();
    return getBrokerUser(env, request);
  }
  return { id: row.id, email: row.email, name: row.name, picture: row.picture ?? null, tier: row.tier, currentPeriodEnd: row.current_period_end };
}

/** The broker's session cookie (shipsite_session), written by the auth kit. */
export function brokerToken(request) {
  return getCookie(request, "shipsite_session");
}

/** SHA-256 hex of the token: what shipsite_sessions.token_hash holds. */
export async function brokerTokenHash(token) {
  if (!token) return null;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

// Fallback for a session the auth kit wrote: an unexpired shipsite_sessions
// row joined to the site's users by Google sub. Used only when the kit's own
// handler is not mounted (no bridge pair bound), so existing rows stay valid.
async function getBrokerUser(env, request) {
  const token = brokerToken(request);
  const hash = await brokerTokenHash(token);
  if (!hash) return null;
  try {
    const row = await env.DB.prepare(
      `SELECT u.id, u.email, u.name, u.picture, u.tier, u.current_period_end, s.user_email, s.user_name, s.expires_at
       FROM shipsite_sessions s LEFT JOIN users u ON u.google_sub = s.user_sub
       WHERE s.token_hash = ?1`
    ).bind(hash).first();
    if (!row || !row.expires_at || Date.parse(row.expires_at) <= Date.now()) return null;
    return {
      id: row.id ?? null,
      email: row.email ?? row.user_email ?? "",
      name: row.name ?? row.user_name ?? "",
      picture: row.picture ?? null,
      tier: row.tier ?? "free",
      currentPeriodEnd: row.current_period_end ?? null,
    };
  } catch {
    // No shipsite_sessions table on this deployment yet: signed out.
    return null;
  }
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
