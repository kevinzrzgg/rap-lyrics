// POST /api/generate/full-song — the Pro path: a signed-in Pro visitor gets a
// full multi-section song from the cloud model. The free path never calls
// this route (it runs on the visitor's device), so it answers honestly when
// the model key is not bound or the caller is not Pro.
import { getUserFromSession } from "../session.mjs";
import { recordTrialTask } from "../trial-task.mjs";

const jsonHeaders = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };

function cleanLyrics(text) {
  const banned = /\b(fuck|shit|bitch|nigg\w*|ass|damn|hell|motherfuck\w*|pussy|dick|cock)\b/gi;
  return text.replace(banned, (w) => w[0] + "*".repeat(Math.max(1, w.length - 1)));
}

export async function handleGenerate(request, env, ctx, pathname) {
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: jsonHeaders });
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const user = await getUserFromSession(env, request);
  if (!user) return json({ error: "auth_required" }, 401);
  if (user.tier === "free" || !user.tier) return json({ error: "pro_required" }, 403);

  const apiKey = env.LLM_API_KEY;
  if (!apiKey) return json({ error: "llm_api_missing" }, 503);

  let body;
  try { body = await request.json(); } catch { return json({ error: "bad_json" }, 400); }
  const topic = String(body.topic ?? "").trim();
  if (!topic) return json({ error: "topic_required" }, 400);
  if (topic.length > 2000) return json({ error: "topic_too_long" }, 400);
  const style = String(body.style ?? "boom bap");
  const mood = String(body.mood ?? "confident");
  const bars = [8, 12, 16].includes(Number(body.bars)) ? Number(body.bars) : 16;

  // One terminal trial record per task, success or failure, server-side facts only.
  const jobId = crypto.randomUUID();
  const settle = (okFlag, error) =>
    recordTrialTask(env, ctx, {
      jobId,
      projectId: env.SHIPSITE_PROJECT_ID,
      completedAt: new Date().toISOString(),
      entitlement: user.tier,
      costUsd: okFlag ? 0.008 : 0,
      ok: okFlag,
      error,
    });
  const clean = body.clean !== false;

  const prompt = [
    `Write a full ${bars}-bar rap song about: ${topic}.`,
    `Style: ${style}. Mood: ${mood}.`,
    "Structure it with a title, a Hook section and a Verse section (verse first for a 8-bar song, hook then verse otherwise). Number the bars.",
    clean ? "Keep the lyrics clean: no profanity or slurs." : "Explicit language is allowed.",
    'Reply as JSON: {"title": string, "sections": [{"name": "Hook"|"Verse", "lines": string[]}]} with only JSON.',
  ].join(" ");

  const base = (env.LLM_API_BASE || "https://generativelanguage.googleapis.com/v1beta/openai").replace(/\/+$/, "");
  const model = env.LLM_MODEL || "gemini-flash-latest";
  let res;
  try {
    res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        max_tokens: 1500,
      }),
    });
  } catch {
    await settle(false, "model_unreachable");
    return json({ error: "model_error", status: 0 }, 502);
  }
  if (!res.ok) {
    await settle(false, "model_error");
    return json({ error: "model_error", status: res.status }, 502);
  }
  const data = await res.json();
  let content = data?.choices?.[0]?.message?.content ?? "";
  content = content.replace(/^```(?:json)?|```$/g, "").trim();
  let parsed;
  try { parsed = JSON.parse(content); } catch { await settle(false, "model_output_unparsable"); return json({ error: "model_output_unparsable" }, 502); }
  const title = String(parsed.title ?? "Untitled").slice(0, 120);
  const sections = (Array.isArray(parsed.sections) ? parsed.sections : [])
    .map((s) => ({ name: String(s.name ?? "Verse").slice(0, 30), lines: (Array.isArray(s.lines) ? s.lines : []).map((l) => String(l)) }));
  if (!sections.length) { await settle(false, "model_output_empty"); return json({ error: "model_output_empty" }, 502); }

  if (env.DB) {
    await env.DB.prepare(
      `INSERT INTO generations (id, user_id, topic, bars, clean, status, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, 'ok', ?6)`,
    ).bind(crypto.randomUUID(), user.id, topic, bars, clean ? 1 : 0, new Date().toISOString()).run();
  }
  await settle(true);
  return json({ title, sections, clean, bars, generatedWith: "cloud" });
}
