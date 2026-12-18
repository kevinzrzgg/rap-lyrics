// Shared session helpers for the Rap Lyrics Worker API.
//
// Session contract (owner-accounts.md, sign-in): a session is a row in
// shipsite_sessions (id, token_hash = the token's SHA-256 hex, user_sub,
// user_email, expires_at as an ISO time) and the browser holds the token in
// the shipsite_session cookie. QA signs a test buyer in by inserting such a
// row, so the Worker reads exactly this table and cookie; the site's own
// Google sign-in writes the same shape. A readable shipsite_session_hint
// cookie mirrors "a session is stored" (it carries nothing secret), so a
// signed-out visit never logs a 401 against /api/auth/me.

export const SESSION_COOKIE = "shipsite_session";
export const HINT_COOKIE = "shipsite_session_hint";
const SESSION_DAYS = 30;

export function getCookie(request, name) {
  const header = request.headers.get("Cookie") ?? "";
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

export function newId() {
  return crypto.randomUUID();
}

async function tokenHash(token) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Creates the session row and returns the token (what the cookie holds).
export async function createSession(env, userId, userSub, userEmail) {
  const token = newId();
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000).toISOString();
  await env.DB.prepare(
    `INSERT INTO shipsite_sessions (id, token_hash, user_sub, user_email, expires_at) VALUES (?1, ?2, ?3, ?4, ?5)`,
  ).bind(token, await tokenHash(token), userSub, userEmail ?? null, expires).run();
  return token;
}

export function sessionCookie(token, maxAgeSeconds = SESSION_DAYS * 86400) {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

export function hintCookie(maxAgeSeconds = SESSION_DAYS * 86400) {
  return `${HINT_COOKIE}=1; Path=/; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

export function clearSessionCookies() {
  return [
    `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
    `${HINT_COOKIE}=; Path=/; Secure; SameSite=Lax; Max-Age=0`,
  ];
}

function isExpired(iso) {
  const t = Date.parse(iso);
  return Number.isNaN(t) || t < Date.now();
}

// Reads the session the shipsite_session cookie carries and answers the user
// it belongs to (by google_sub; a QA-injected session gets its user created
// from the row's user_sub / user_email on first read).
export async function getUserFromSession(env, request) {
  if (!env.DB) return null;
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const session = await env.DB.prepare(
    `SELECT id, user_sub, user_email, expires_at FROM shipsite_sessions WHERE token_hash = ?1`,
  ).bind(await tokenHash(token)).first();
  if (!session) return null;
  if (isExpired(session.expires_at)) {
    await env.DB.prepare(`DELETE FROM shipsite_sessions WHERE id = ?1`).bind(session.id).run();
    return null;
  }
  let user = await env.DB.prepare(
    `SELECT id, google_sub, email, name, tier, payment_customer_id, current_period_end
     FROM users WHERE google_sub = ?1`,
  ).bind(session.user_sub).first();
  if (!user) {
    await env.DB.prepare(
      `INSERT INTO users (id, google_sub, email, name) VALUES (?1, ?2, ?3, ?4)`,
    ).bind(newId(), session.user_sub, session.user_email ?? session.user_sub, session.user_email).run();
    user = await env.DB.prepare(
      `SELECT id, google_sub, email, name, tier, payment_customer_id, current_period_end
       FROM users WHERE google_sub = ?1`,
    ).bind(session.user_sub).first();
  }
  if (!user) return null;
  return {
    id: user.id,
    sub: user.google_sub,
    email: user.email,
    name: user.name,
    tier: user.tier,
    paymentCustomerId: user.payment_customer_id,
    currentPeriodEnd: user.current_period_end,
  };
}

export function paidTier(user) {
  if (!user) return null;
  if (user.tier && user.tier !== "free" &&
      (!user.currentPeriodEnd || Date.parse(user.currentPeriodEnd) > Date.now())) {
    return user.tier;
  }
  return null;
}
