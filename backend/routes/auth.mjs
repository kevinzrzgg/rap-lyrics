// Google sign-in routes. Free visitors never need an account (the generator
// runs on their device); sign-in exists for the paid cloud generation.
import { ensureDb } from "../db.mjs";

const GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO = "https://openidconnect.googleapis.com/v1/userinfo";

// Where a failed sign-in goes. A sign-in that started from a paid-plan
// checkout (the pricing page's buttons set rl_next=/api/pay/checkout?…)
// must come back to the pricing page with a friendly note — never home.
function signInFailedRedirect(request, url) {
  const nextCookie = request.headers.get("Cookie")?.match(/rl_next=([^;]+)/)?.[1];
  const fromCheckout = Boolean(nextCookie && decodeURIComponent(nextCookie).startsWith("/api/pay/"));
  return Response.redirect(`${url.origin}${fromCheckout ? "/pricing/?sign_in=failed" : "/?sign_in=failed"}`, 302);
}

export function googleReady(env) {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

export async function handleAuth(request, env, ctx, pathname) {
  const url = new URL(request.url);

  if (pathname === "/api/auth/config") {
    // The sign-in readiness contract: this exact body and nothing else.
    return new Response(JSON.stringify({ sign_in_ready: googleReady(env) }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  if (pathname === "/api/auth/google/start") {
    if (!googleReady(env)) {
      // No Google client configured yet: send a browser to a page of the
      // site that says so, never to a raw JSON error. Script callers still
      // get the 409 machine error.
      const accept = request.headers.get("Accept") ?? "";
      if (accept.includes("text/html")) {
        const nextRaw = url.searchParams.get("next") ?? url.searchParams.get("returnTo") ?? "";
        const nextStart = nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "";
        return Response.redirect(
          `${url.origin}${nextStart.startsWith("/api/pay/") ? "/pricing/?sign_in=failed" : "/?sign_in=unavailable"}`,
          302,
        );
      }
      return new Response(JSON.stringify({ error: "google_auth_not_configured" }), { status: 409, headers: { "Content-Type": "application/json; charset=utf-8" } });
    }
    // Where to send the visitor after sign-in (e.g. straight back to
    // checkout): only a same-origin path, stored in a short-lived cookie.
    // The Sign in control sends returnTo; checkout sends next. Both mean the
    // same thing: where the visitor resumes after Google answers.
    const next = url.searchParams.get("next") ?? url.searchParams.get("returnTo") ?? "";
    const nextSafe = next.startsWith("/") && !next.startsWith("//") ? next : "";
    const state = crypto.randomUUID();
    const redirectUri = `${url.origin}/api/auth/google/callback`;
    const authUrl = new URL(GOOGLE_AUTH);
    authUrl.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", "openid email profile");
    authUrl.searchParams.set("state", state);
    authUrl.searchParams.set("prompt", "select_account");
    const headers = new Headers({ Location: authUrl.toString(), "Cache-Control": "no-store" });
      // Thirty minutes: Google sign-in can take a slow reader far longer
      // than ten, and an expired rl_next cookie was the way a mid-checkout
      // sign-in sent the visitor home instead of back to their plan.
      headers.append("Set-Cookie", `rl_oauth_state=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=1800`);
    if (nextSafe) headers.append("Set-Cookie", `rl_next=${encodeURIComponent(nextSafe)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=1800`);
    return new Response(null, { status: 302, headers });
  }

  if (pathname === "/api/auth/google/callback") {
    // The browser lands here directly: any failure must be a redirect back to
    // the page, never a bare JSON error body.
    try {
      const code = url.searchParams.get("code");
      const state = url.searchParams.get("state");
      const stateCookie = request.headers.get("Cookie")?.match(/rl_oauth_state=([^;]+)/)?.[1];
      if (!code || !state || !stateCookie || state !== decodeURIComponent(stateCookie)) {
        return signInFailedRedirect(request, url);
      }
      // First DB use of the deployment: make sure the schema exists before the
      // user row is written.
      if (env.DB) await ensureDb(env);
      const tokenRes = await fetch(GOOGLE_TOKEN, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: `${url.origin}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });
    if (!tokenRes.ok) return signInFailedRedirect(request, url);
    const tokens = await tokenRes.json();
    const infoRes = await fetch(GOOGLE_USERINFO, { headers: { Authorization: `Bearer ${tokens.access_token}` } });
    if (!infoRes.ok) return signInFailedRedirect(request, url);
    const info = await infoRes.json();
    const sub = String(info.sub);
    await env.DB.prepare(
      `INSERT INTO users (google_sub, email, name) VALUES (?1, ?2, ?3)
       ON CONFLICT(google_sub) DO UPDATE SET email = excluded.email, name = excluded.name`
    ).bind(sub, String(info.email ?? ""), String(info.name ?? "")).run();
    const user = await env.DB.prepare(`SELECT id FROM users WHERE google_sub = ?1`).bind(sub).first();
    const { createSession, sessionCookie } = await import("../session.mjs");
    const sid = await createSession(env, user.id);
    const nextCookie = request.headers.get("Cookie")?.match(/rl_next=([^;]+)/)?.[1];
    let nextPath = "/?signed_in=1";
    if (nextCookie) {
      const decoded = decodeURIComponent(nextCookie);
      if (decoded.startsWith("/") && !decoded.startsWith("//")) nextPath = decoded;
    }
    const headers = new Headers({ Location: `${url.origin}${nextPath}`, "Cache-Control": "no-store" });
    headers.append("Set-Cookie", sessionCookie(sid));
    headers.append("Set-Cookie", `rl_oauth_state=; Path=/; HttpOnly; Max-Age=0`);
    headers.append("Set-Cookie", `rl_next=; Path=/; HttpOnly; Max-Age=0`);
      return new Response(null, { status: 302, headers });
    } catch {
      // Never hand the visitor a raw error body: send them back to where the
      // sign-in began (pricing page for a paused checkout) with a flag the
      // page can read.
      return signInFailedRedirect(request, url);
    }
  }

  if (pathname === "/api/auth/me") {
    const { getUserFromSession } = await import("../session.mjs");
    const user = await getUserFromSession(env, request);
    if (!user) return new Response(JSON.stringify({ user: null }), { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
    return new Response(JSON.stringify({ user: { id: user.id, email: user.email, name: user.name, tier: user.tier } }), { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
  }

  if (pathname === "/api/auth/logout") {
    const { SESSION_COOKIE, getCookie } = await import("../session.mjs");
    const sid = getCookie(request, SESSION_COOKIE);
    if (sid && env.DB) await env.DB.prepare(`DELETE FROM sessions WHERE id = ?1`).bind(sid).run();
    const headers = new Headers({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    headers.append("Set-Cookie", `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
  }

  return null;
}
