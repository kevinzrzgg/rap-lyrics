// POST /api/share — publish a finished verse at a public, unguessable link
// (parity T7). The verse text is stored in D1 and served by worker.mjs as a
// small HTML page at /v/<slug>; anyone with the link reads it without
// signing in and without a cookie wall.
const MAX_TITLE = 200;
const MAX_BODY = 40000;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function handleShare(request, env, ctx) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (!env.DB) return json({ error: "storage_unavailable" }, 503);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "bad_json" }, 400);
  }
  const title = typeof body?.title === "string" ? body.title.trim().slice(0, MAX_TITLE) : "";
  const text = typeof body?.body === "string" ? body.body.slice(0, MAX_BODY) : "";
  if (!text.trim()) return json({ error: "empty_body" }, 400);
  const origin = new URL(request.url).origin;
  let slug = "";
  for (let attempt = 0; attempt < 5; attempt++) {
    slug = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
    try {
      await env.DB.prepare("INSERT INTO shares (slug, title, body) VALUES (?, ?, ?)")
        .bind(slug, title, text)
        .run();
      return json({ url: `${origin}/v/${slug}`, slug });
    } catch (err) {
      if (attempt === 4) {
        console.error("share_store_failed", err);
        return json({ error: "storage_failed" }, 500);
      }
    }
  }
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// /v/<slug>: the page a shared link opens. A stored verse rendered as a real
// page (never raw JSON), with a small "made with Rap Lyrics" link back to the
// generator. Unknown or broken slugs go home instead of erroring.
export async function handleSharePage(url, env) {
  const slug = decodeURIComponent(url.pathname.replace(/^\/v\//, "").replace(/\/+$/, ""));
  if (!slug || slug.includes("/")) return Response.redirect(`${url.origin}/`, 302);
  let row = null;
  try {
    row = await env.DB.prepare("SELECT title, body FROM shares WHERE slug = ?").bind(slug).first();
  } catch {
    return Response.redirect(`${url.origin}/`, 302);
  }
  if (!row) return Response.redirect(`${url.origin}/`, 302);
  const lines = String(row.body).split("\n").map((l) => `<p>${escapeHtml(l)}</p>`).join("\n");
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(row.title || "A shared verse")} — Rap Lyrics</title>
<style>body{margin:0;background:#141414;color:#f2f2f2;font-family:system-ui,sans-serif;line-height:1.6}main{max-width:640px;margin:0 auto;padding:48px 20px}h1{font-size:1.6rem;margin:0 0 20px;overflow-wrap:anywhere}p{margin:0 0 10px;overflow-wrap:anywhere}a.back{color:#f2f2f2}</style>
</head>
<body><main><h1>${escapeHtml(row.title || "A shared verse")}</h1>
${lines}
<p><a class="back" href="/">Made with Rap Lyrics</a></p></main></body></html>`;
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=300",
    },
  });
}
