// Rap Lyrics Worker API. Imported by worker.mjs; every route the plan's
// backend contract declares is served here. Free-first site: the generator's
// free path runs in the visitor's browser, so these routes back the paid
// cloud path (sign-in, full-song generation, Stripe checkout), the contact
// form and the anonymous analytics counter.
import { handleContact } from "./routes/contact.mjs";
import { handleAuth } from "./routes/auth.mjs";
import { handlePay } from "./routes/pay.mjs";
import { handleGenerate } from "./routes/generate.mjs";
import { handleEvents } from "./routes/events.mjs";
import { handleProof } from "./routes/proof.mjs";
import { handleShare } from "./routes/share.mjs";

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra },
  });
}

export function errorJson(code, status = 400) {
  return json({ error: code }, status);
}

export async function handleApi(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/api";
  try {
    if (path === "/api/_site/contact") return await handleContact(request, env, ctx);
    if (path === "/api/_site/events") return await handleEvents(request, env, ctx);
    if (path === "/api/conversion-proof") return await handleProof(request, env, ctx);
    if (path === "/api/share") return await handleShare(request, env, ctx);
    if (path.startsWith("/api/auth/")) return await handleAuth(request, env, ctx, path);
    if (path.startsWith("/api/pay/")) return await handlePay(request, env, ctx, path);
    if (path === "/api/generate/full-song") return await handleGenerate(request, env, ctx, path);
    return errorJson("not_found", 404);
  } catch (err) {
    console.error(`api_error:${path}`, err);
    return errorJson("internal_error", 500);
  }
}
