import type { StyleId, MoodId } from "@/lib/verse-engine";

/**
 * The on-device writer: SmolLM2-360M-Instruct through @mlc-ai/web-llm. Nothing
 * is sent to a server; the model and its engine are downloaded from their
 * public hosts on the first run and cached in the browser (IndexedDB).
 */

export type WriterEvent =
  | { type: "load"; pct: number; text: string }
  | { type: "stage"; index: number }
  | { type: "token"; text: string; length: number };

export interface Sheet {
  engine: "model" | "pattern";
  title: string;
  hook: string[];
  bars: string[];
  parts: { v1End: number; v2End: number } | null;
}

export class WriterError extends Error {
  code: "load" | "generate" | "stopped";
  constructor(code: "load" | "generate" | "stopped", message: string) {
    super(message);
    this.code = code;
  }
}

const MODEL = "SmolLM2-360M-Instruct-q0f32-MLC";
const MODEL_F32 = "SmolLM2-360M-Instruct-q4f32_1-MLC";
const STYLE_LABEL: Record<StyleId, string> = {
  "boom-bap": "boom-bap",
  trap: "trap",
  drill: "drill",
  conscious: "conscious",
  melodic: "melodic",
  "battle-rap": "battle rap",
};
const MOOD_LABEL: Record<MoodId, string> = {
  hungry: "hungry",
  confident: "confident",
  dark: "dark",
  reflective: "reflective",
  hype: "hyped-up",
};

type Engine = import("@mlc-ai/web-llm").MLCEngineInterface;

let enginePromise: Promise<Engine> | null = null;

/**
 * What this browser can write with: no WebGPU, a software renderer (too slow
 * to compile the model: minutes instead of seconds) or a real GPU.
 */
export async function writerGpu(): Promise<"none" | "software" | "hardware"> {
  try {
    const gpu = (navigator as Navigator & { gpu?: GPU }).gpu;
    if (!gpu) return "none";
    const adapter = await gpu.requestAdapter();
    if (!adapter) return "none";
    const info = ("info" in adapter ? adapter.info : await (adapter as GPUAdapter & { requestAdapterInfo(): Promise<GPUAdapterInfo> }).requestAdapterInfo()) as (GPUAdapterInfo & { isFallbackAdapter?: boolean }) | undefined;
    const text = info ? `${info.vendor} ${info.architecture} ${info.description} ${info.device} ${(info as { subgroups?: string[] }).subgroups?.join(" ")}`.toLowerCase() : "";
    if (info?.isFallbackAdapter || /swiftshader|softpipe|llvmpipe|software|basic render|microsoft basic/.test(text)) return "software";
    return "hardware";
  } catch {
    return "none";
  }
}

function newWriterWorker(): Worker {
  return new Worker(new URL("./writer-worker.ts", import.meta.url), { type: "module" });
}

function loadEngine(onLoad: (pct: number, text: string) => void): Promise<Engine> {
  if (enginePromise) return enginePromise;
  enginePromise = (async () => {
    // The download or the GPU compile can stall on some devices: when no
    // progress comes for 60 s (5 min while the GPU compiles), give up instead of waiting for ever.
    let worker: Worker | null = null;
    let lastAt = Date.now();
    let lastPct = 0;
    let stallReject: ((e: WriterError) => void) | null = null;
    const mark = (pct: number, text: string) => { lastPct = pct; lastAt = Date.now(); onLoad(pct, text); };
    const watchdog = setInterval(() => {
      if (!stallReject || Date.now() - lastAt <= (lastPct >= 98 ? 180000 : 60000)) return;
      stallReject(new WriterError("load", "stalled"));
    }, 5000);
    const stall = new Promise<never>((_, reject) => { stallReject = reject; });
    const settled = (async (): Promise<Engine> => {
      const webllm = await import("@mlc-ai/web-llm");
      const onProgress = { initProgressCallback: (p: { progress: number; text: string }) => mark(Math.round(p.progress * 100), p.text) };
      try {
        worker = newWriterWorker();
        return await webllm.CreateWebWorkerMLCEngine(worker, MODEL, onProgress);
      } catch (e) {
        (worker as Worker | null)?.terminate();
        // shader-f16 missing on this GPU: take the f32 weights of the same model
        if (!(e instanceof Error) || !/f16|ShaderF16/i.test(e.message + (e as { name?: string }).name)) throw e;
        console.warn("[writer] f16 not supported, using q4f32:", e.message);
        worker = newWriterWorker();
        return await webllm.CreateWebWorkerMLCEngine(worker, MODEL_F32, onProgress);
      }
    })();
    try {
      return await Promise.race([settled, stall]);
    } catch (e) {
      enginePromise = null;
      (worker as Worker | null)?.terminate();
      if (e instanceof WriterError) throw e;
      console.error("[writer] load failed:", e);
      throw new WriterError("load", e instanceof Error ? e.message : String(e));
    } finally {
      clearInterval(watchdog);
    }
  })();
  return enginePromise;
}

const SECTION = /^\s*[\[(]?\s*(hook|chorus|verse(?:\s*\d)?|bridge|intro|outro|pre-?chorus)\s*[\])]?\s*[:\-]?\s*$/i;
const SECTION_INLINE = /^\s*[\[(]\s*(hook|chorus|verse(?:\s*\d)?|bridge|intro|outro)\s*[\])]?\s*[:\-]?\s*(.*)$/i;
const TITLE = /^\s*title\s*[:\-]\s*(.+)$/i;
const LABEL = /^\s*\**\s*(hook|verse(?:\s*\d)?|bridge)\s*\**\s*[:\-]\s*(.*)$/i;

export function parseSheet(text: string, fallbackTitle: string): Sheet {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let title = "";
  const hook: string[] = [];
  const bars: string[] = [];
  let current: "hook" | "verse" = "verse";
  const v1: string[] = [];
  const v2: string[] = [];
  const bridge: string[] = [];
  let verseNo = 0;
  const push = (line: string) => {
    if (current === "hook") hook.push(line);
    else if (verseNo >= 2) v2.push(line);
    else if (verseNo === -1) bridge.push(line);
    else v1.push(line);
  };
  for (const raw of lines) {
    if (TITLE.test(raw)) {
      if (title) break; // a second sheet started
      title = raw.replace(TITLE, "$1").replace(/\**/g, "").trim();
      continue;
    }
    if (/^```/.test(raw) || /^(sure|here|okay|ok)[,!.]/i.test(raw) && bars.length === 0 && hook.length === 0) continue;
    const m = raw.match(SECTION_INLINE);
    if (m && !m[2]) {
      const name = m[1].toLowerCase();
      if (name === "hook" || name === "chorus") current = "hook";
      else {
        current = "verse";
        if (name.startsWith("verse")) verseNo = /^verse\s*2/.test(name) ? 2 : /^verse\s*3/.test(name) ? 3 : 1;
        else verseNo = -1;
      }
      continue;
    }
    const lab = raw.match(LABEL);
    if (lab) {
      const name = lab[1].toLowerCase();
      if (name === "hook") current = "hook";
      else if (bars.length + hook.length > 0) {
        current = "verse";
        if (name.startsWith("verse")) verseNo = /^verse\s*2/.test(name) ? 2 : 1;
        else verseNo = -1;
      }
      if (lab[2]) push(lab[2].trim());
      continue;
    }
    if (!title && hook.length === 0 && bars.length === 0 && v1.length === 0 && !/^(hook|verse)/i.test(raw)) {
      title = raw.replace(/\**/g, "").trim().slice(0, 80);
      continue;
    }
    push(raw);
  }
  const all = [...v1, ...v2, ...bridge];
  const out: string[] = [];
  for (const l of all) if (l && !out.includes(l)) out.push(l);
  if (!hook.length && out.length > 4) {
    hook.push(out.shift() as string, out.shift() as string);
  }
  const v1End = Math.max(0, out.length - v2.length - bridge.length);
  return {
    engine: "model",
    title: (title || fallbackTitle).replace(/[.!?]+$/, "").slice(0, 80),
    hook: hook.slice(0, 4),
    bars: out.slice(0, 24),
    parts: v2.length || bridge.length ? { v1End, v2End: v1End + v2.length } : null,
  };
}

export async function writeLyrics(
  input: { topic: string; note?: string; style: StyleId; mood: MoodId; clean: boolean; song: boolean },
  onEvent: (ev: WriterEvent) => void,
  cancelled: () => boolean
): Promise<Sheet> {
  const engine = await loadEngine((pct, text) => onEvent({ type: "load", pct, text }));
  if (cancelled()) throw new WriterError("stopped", "stopped");
  onEvent({ type: "stage", index: 0 });
  const clean = input.clean ? " Keep it clean: no profanity, no slurs, no violence." : "";
  const shape = input.song
    ? "Write it as Title: <title>, then Hook: with 2 lines, then Verse 1: with 8 lines, then Verse 2: with 8 lines, then Bridge: with 4 lines. One bar on each line."
    : "Write it as Title: <title>, then Hook: with 2 lines, then Verse: with 16 lines. One bar on each line.";
  const ask = `Write an original ${MOOD_LABEL[input.mood]} ${STYLE_LABEL[input.style]} rap about: ${input.topic}. ${shape} End-rhyme the lines.${clean}${
    input.note ? ` Change from the last version: ${input.note}` : ""
  }`;
  onEvent({ type: "stage", index: 1 });
  try {
    const chunks = await engine.chat.completions.create({
      messages: [
        { role: "system", content: "You are a rap lyricist. You write raps in exactly the format asked, one bar per line, and nothing else." },
        { role: "user", content: ask },
      ],
      temperature: 0.85,
      top_p: 0.95,
      frequency_penalty: 0.4,
      presence_penalty: 0.3,
      max_tokens: input.song ? 420 : 330,
      stream: true,
    });
    let text = "";
    const seen = new Map<string, number>();
    for await (const chunk of chunks) {
      const delta = chunk.choices[0]?.delta?.content ?? "";
      if (!delta) continue;
      text += delta;
      onEvent({ type: "token", text: delta, length: text.length });
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 12);
      let repeat = false;
      for (const l of lines.slice(-3)) {
        const n = (seen.get(l) ?? 0) + 1;
        seen.set(l, n);
        if (n >= 3) repeat = true;
      }
      if (cancelled() || repeat || (text.match(/title\s*:/gi)?.length ?? 0) > 1) {
        void engine.interruptGenerate();
        break;
      }
    }
    if (cancelled()) throw new WriterError("stopped", "stopped");
    const sheet = parseSheet(text, input.topic);
    if (sheet.bars.length < 4) throw new WriterError("generate", text.slice(0, 200) || "empty");
    return sheet;
  } catch (e) {
    if (e instanceof WriterError) throw e;
    throw new WriterError("generate", e instanceof Error ? e.message : String(e));
  }
}
