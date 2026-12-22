// One terminal generation task, recorded for Shipsite's trial accounting —
// success or failure, exactly once per task. Server-only: the browser never
// sends the trial_task name (the public events route refuses it), and this
// runs through ctx.waitUntil so it never delays the visitor's response or
// sits inside a billing path. Aggregate mode: no sid, no attempt id, no
// checkout reference in the props.
export async function recordTrialTask(env, ctx, task) {
  if (!env.DB || env.ANALYTICS_OFF === "1") return;
  const props = {
    ...(task.projectId ? { projectId: task.projectId } : {}),
    completedAt: task.completedAt || new Date().toISOString(),
    entitlement: task.entitlement || "free",
    costUsd: Number.isFinite(task.costUsd) ? Math.round(task.costUsd * 10000) / 10000 : 0,
    ok: task.ok === true,
    ...(task.error ? { error: String(task.error).slice(0, 64) } : {}),
    ...(Number.isFinite(task.freeAllowance)
      ? {
          freeAllowance: task.freeAllowance,
          ...(task.freeAllowanceFirstHit != null
            ? { freeAllowanceFirstHit: task.freeAllowanceFirstHit === true }
            : {}),
        }
      : {}),
    ...(env.SHIPSITE_EVENT_VERSION ? { site_version_id: env.SHIPSITE_EVENT_VERSION } : {}),
    serverRecorded: true,
  };
  const run = async () => {
    try {
      const bytes = new Uint8Array(8);
      crypto.getRandomValues(bytes);
      const id = "evt_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
      const now = new Date().toISOString();
      await env.DB.prepare(
        "INSERT INTO shipsite_events (id, name, path, ts, props, sid, occurred_at) VALUES (?, 'trial_task', '', ?, ?, '', ?)",
      ).bind(id, now, JSON.stringify(props), now).run();
    } catch {
      // Analytics must never break the visitor's task.
    }
  };
  if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(run());
  else await run();
}
