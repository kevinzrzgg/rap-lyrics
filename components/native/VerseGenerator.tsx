"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { generateVerse, verseToText, cleanText, type StyleId, type MoodId, type VerseResult } from "@/lib/verse-engine";
import type { UiStrings } from "@/lib/ui-strings";

const STYLES: { v: StyleId; label: string }[] = [
  { v: "boom-bap", label: "Boom bap" },
  { v: "trap", label: "Trap" },
  { v: "drill", label: "Drill" },
  { v: "conscious", label: "Conscious" },
  { v: "melodic", label: "Melodic" },
  { v: "battle-rap", label: "Battle rap" },
];
const MOODS: { v: MoodId; label: string }[] = [
  { v: "hungry", label: "Hungry" },
  { v: "confident", label: "Confident" },
  { v: "dark", label: "Dark" },
  { v: "reflective", label: "Reflective" },
  { v: "hype", label: "Hype" },
];

const STAGES = [
  "Picking a rhyme family from your topic",
  "Counting syllables, fitting the pocket",
  "Writing the hook and the 16 bars",
];

type PrevVerse = { title: string; hook: string[]; bars: string[] };

export default function VerseGenerator({ t }: { t: UiStrings }) {
  const [topic, setTopic] = useState("grinding at a night job to fund my music");
  const [style, setStyle] = useState<StyleId>("boom-bap");
  const [mood, setMood] = useState<MoodId>("hungry");
  const [clean, setClean] = useState(true);
  const [state, setState] = useState<"empty" | "working" | "result" | "error" | "prompt">("empty");
  const [pct, setPct] = useState(0);
  const [stage, setStage] = useState(0);
  const [hint, setHint] = useState("");
  const [verse, setVerse] = useState<VerseResult | null>(null);
  const [barsText, setBarsText] = useState("");
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [prev, setPrev] = useState<PrevVerse | null>(null);
  const [note, setNote] = useState("");
  const timer = useRef<number | null>(null);

  const hasTopic = topic.trim().length > 0;
  const ready = hasTopic && state !== "working";

  function run(changeNote?: string) {
    const base = topic.trim();
    if (!base) {
      setHint(t.vgErrEmpty);
      setState("prompt");
      document.getElementById("topic")?.focus();
      return;
    }
    setHint("");
    setState("working");
    setPct(0);
    setStage(0);
    let p = 0;
    const tick = () => {
      p += 12 + Math.random() * 14;
      if (p >= 100) {
        setPct(100);
        // A result on screen is kept as the previous version when a new one
        // takes its place (parity: the last take is never lost).
        if (verse) setPrev({ title: verse.title, hook: verse.hook, bars: verse.bars.map((b) => b.text) });
        const asked = changeNote ? `${base} (${changeNote})` : base;
        const v = generateVerse(asked.slice(0, 200), style, mood, clean);
        setVerse(v);
        setBarsText(v.bars.map((b) => b.text).join("\n"));
        setState("result");
        setNote("");
        if (timer.current) window.clearInterval(timer.current);
        timer.current = null;
      } else {
        setPct(Math.round(p));
        setStage(Math.min(STAGES.length - 1, Math.floor((p / 100) * STAGES.length)));
      }
    };
    timer.current = window.setInterval(tick, 220);
  }

  function newVersion() {
    if (timer.current) window.clearInterval(timer.current);
    timer.current = null;
    run();
  }

  function submitChange(e: React.FormEvent) {
    e.preventDefault();
    const n = note.trim();
    if (!n) return;
    if (timer.current) window.clearInterval(timer.current);
    timer.current = null;
    run(n);
  }

  function onTopic(v: string) {
    setTopic(v);
    if (state === "prompt") {
      setHint("");
      setState(v.trim() ? "empty" : "prompt");
    }
  }

  function loadExample() {
    setTopic("grinding at a night job to fund my music");
    setStyle("trap");
    setMood("hungry");
    setHint("");
    if (state === "prompt") setState("empty");
    document.getElementById("topic")?.focus();
  }

  // The first screen arrives with a real result, not an empty shell: on mount
  // the verse is computed from the visible defaults (topic pre-filled, boom
  // bap, hungry, clean on) with no progress run to sit through. Client-only
  // because generateVerse seeds from Date.now().
  const firstMount = useRef(true);
  useEffect(() => {
    if (!firstMount.current) return;
    firstMount.current = false;
    const v = generateVerse(topic.slice(0, 200), style, mood, clean);
    setVerse(v);
    setBarsText(v.bars.map((b) => b.text).join("\n"));
    setState("result");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sheet = useMemo(() => {
    if (!verse) return null;
    const lines = barsText.split("\n").filter((l) => l.trim());
    return { lines, cleanNote: cleanText(barsText).changed };
  }, [verse, barsText]);

  async function copy() {
    if (!verse) return;
    const text = editing
      ? [verse.title, "Hook:", ...verse.hook, "Verse:", barsText].join("\n")
      : verseToText(verse);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  }

  function download() {
    if (!verse) return;
    const text = editing
      ? [verse.title, "Hook:", ...verse.hook, "Verse:", barsText].join("\n")
      : verseToText(verse);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.setAttribute("data-shipsite-export", "txt");
    a.href = URL.createObjectURL(blob);
    a.download = (verse.title || "verse").toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="vg" data-tool="rap-verse-generator" data-capability="rap-verse-generator" data-operation="generate" data-state={state === "prompt" ? "error" : state} data-error={state === "prompt" ? "empty-topic" : undefined}>
      <div className="vg-grid">
        <div className="vg-fields">
          <label htmlFor="topic">{t.vgTopicLabel}</label>
          <textarea
            id="topic"
            name="topic"
            data-tool-input="topic"
            rows={2}
            value={topic}
            placeholder={t.vgTopicPlaceholder}
            onInput={(e) => onTopic((e.target as HTMLTextAreaElement).value)}
          />
          <p className="vg-example-line">
            <button type="button" className="link-quiet" data-shipsite-example data-shipsite-example-credit={t.vgExampleCredit} onClick={loadExample}>
              {t.vgExample}
            </button>
            <span className="vg-example-credit">{t.vgExampleCredit}</span>
          </p>
          <p className={state === "error" ? "hint hint-error" : "hint"} id="hint" role={hint ? "status" : undefined}>
            {hint}
          </p>
          <div className="vg-picks">
            <div className="pick">
              <label htmlFor="style">{t.vgStyleLabel}</label>
              <select id="style" data-tool-input="style" value={style} onChange={(e) => setStyle(e.target.value as StyleId)}>
                {STYLES.map((s) => (
                  <option key={s.v} value={s.v}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="pick">
              <label htmlFor="mood">{t.vgMoodLabel}</label>
              <select id="mood" data-tool-input="mood" value={mood} onChange={(e) => setMood(e.target.value as MoodId)}>
                {MOODS.map((m) => (
                  <option key={m.v} value={m.v}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="pick">
              <label htmlFor="clean">{t.vgCleanLabel}</label>
              <select id="clean" data-tool-input="clean" value={clean ? "on" : "off"} onChange={(e) => setClean(e.target.value === "on")}>
                <option value="on">{t.vgCleanOn}</option>
                <option value="off">{t.vgCleanOff}</option>
              </select>
            </div>
          </div>
          <button
            type="button"
            id="go"
            className="btn-primary"
            data-tool-primary
            data-jtbd-action
            aria-busy={state === "working"}
            aria-disabled={state !== "working" && !hasTopic}
            onClick={() => run()}
          >
            {state === "working" ? t.vgWorking : hasTopic ? t.vgReady : t.vgNotReady}
          </button>
        </div>

        {(state === "working" || state === "prompt") && (
          <div className="vg-result" data-tool-output="rap-verse-generator" aria-live="polite">
            {state === "working" ? (
              <div className="vg-progress">
                <span role="status" className="vg-progress-stage">
                  {t.vgWorking} — {STAGES[stage]}
                </span>
                <span className="vg-progress-pct">{pct}%</span>
                <div
                  className="bar-track"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={pct}
                  aria-label={t.vgWorking}
                >
                  <div className="bar-fill" style={{ width: pct + "%" }} />
                </div>
              </div>
            ) : (
              <div className="vg-waiting">
                {state === "prompt" ? (
                  <>
                    <p className="vg-error-line" role="status">{t.vgErrEmpty}</p>
                    <button type="button" className="vg-fix-link" onClick={() => { (document.getElementById("topic") as HTMLTextAreaElement | null)?.focus(); }}>
                      {t.vgErrFix}
                    </button>
                  </>
                ) : (
                  <p className="vg-waiting-line">{t.vgWaitingLine}</p>
                )}
              </div>
            )}
          </div>
        )}

        {state === "result" && verse && sheet && (
          <div className="vg-result vg-result-live" data-tool-output="rap-verse-generator" data-state="result-ready">
            <div className="sheet-head">
              <span className="sheet-title">{verse.title}</span>
              <span className="readout">
                {verse.readout.syllablesPerBar} · {verse.readout.pocket}
              </span>
            </div>
            <div className="sheet-section">
              <span className="sheet-kind">{t.vgHookLabel}</span>
              <ul className="hook-lines">
                {verse.hook.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            </div>
            <div className="sheet-section">
              <span className="sheet-kind">{t.vgVerseLabel}</span>
              {editing ? (
                <textarea
                  aria-label={t.vgEditAria}
                  className="bars-editor"
                  value={barsText}
                  onChange={(e) => setBarsText(e.target.value)}
                  rows={10}
                />
              ) : (
                <ol className="bars">
                  {sheet.lines.map((l, i) => {
                    // The rhyme ender closes every bar — mark it in the
                    // family colour (parity: rhyme marks inline).
                    const words = l.split(/\s+/);
                    const ender = words.pop() ?? "";
                    return (
                      <li key={i} style={{ animationDelay: `${Math.min(i, 23) * 70}ms` }}>
                        {words.length > 0 ? <>{words.join(" ")} </> : null}
                        <span className="rhyme">{ender}</span>
                        {verse.bars[i] && <span className="tick">{verse.bars[i].syllables}</span>}
                      </li>
                    );
                  })}
                </ol>
              )}
              <button type="button" className="link-quiet" onClick={() => setEditing(!editing)}>
                {editing ? t.vgDoneEditing : t.vgEditToggle}
              </button>
              {sheet.cleanNote && <span className="clean-note">{t.vgCleanNote}</span>}
            </div>
            <div className="sheet-actions">
              <button type="button" className="btn-outline" onClick={copy} aria-label={t.vgCopyAria} data-shipsite-export="copy">
                {copied ? t.vgCopied : t.vgCopy}
              </button>
              <button type="button" className="btn-outline" onClick={download} aria-label={t.vgDownloadAria}>
                {t.vgDownload}
              </button>
              <button type="button" className="btn-outline" onClick={newVersion} aria-label={t.vgNewAria}>
                {t.vgNewVersion}
              </button>
            </div>
            <form className="vg-change" onSubmit={submitChange}>
              <label htmlFor="change-note">{t.vgChangeLabel}</label>
              <div className="vg-change-row">
                <input
                  id="change-note"
                  name="change-note"
                  className="vg-change-input"
                  value={note}
                  placeholder={t.vgChangePlaceholder}
                  onChange={(e) => setNote(e.target.value)}
                />
                <button type="submit" className="btn-outline" aria-label={t.vgChangeGoAria}>
                  {t.vgChangeGo}
                </button>
              </div>
            </form>
            {prev && (
              <details className="prev-verse">
                <summary>{t.vgPrevLabel}</summary>
                <p className="prev-title">{prev.title}</p>
                <ul className="hook-lines">
                  {prev.hook.map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                </ul>
                <ol className="bars">
                  {prev.bars.map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                </ol>
              </details>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
