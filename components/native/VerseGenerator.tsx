"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { track } from "@/lib/shipsite-events";
import { generateVerse, verseToText, cleanText, type StyleId, type MoodId, type VerseResult } from "@/lib/verse-engine";

const ui = {
  topicLabel: "Topic or a sentence",
  topicPlaceholder: "grinding at a night job to fund my music",
  styleLabel: "Style",
  moodLabel: "Mood",
  cleanLabel: "Clean mode",
  cleanOn: "On (filtered)",
  cleanOff: "Off",
  notReady: "Add a topic",
  ready: "Write a verse",
  working: "Writing your bars",
  errEmpty: "Add a topic first — one line is enough.",
  hookLabel: "Hook",
  verseLabel: "Verse",
  copy: "Copy",
  copied: "Copied",
  download: "Download .txt",
  newVersion: "New version",
  editToggle: "Edit bars",
  doneEditing: "Done editing",
  example: "Try an example",
  exampleCredit: "Our example line — free to use and adapt",
  limitNote: "Free writes 16 bars plus a hook. A full song with a bridge is Pro — coming soon.",
};

const STYLES: { v: StyleId; label: string }[] = [
  { v: "boom-bap", label: "Boom bap" },
  { v: "trap", label: "Trap" },
  { v: "drill", label: "Drill" },
  { v: "conscious", label: "Conscious" },
  { v: "melodic", label: "Melodic" },
  { v: "battle", label: "Battle rap" },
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

export default function VerseGenerator() {
  const [topic, setTopic] = useState("");
  const [style, setStyle] = useState<StyleId>("boom-bap");
  const [mood, setMood] = useState<MoodId>("confident");
  const [clean, setClean] = useState(true);
  const [state, setState] = useState<"empty" | "working" | "result" | "error" | "prompt">("empty");
  const [pct, setPct] = useState(0);
  const [stage, setStage] = useState(0);
  const [hint, setHint] = useState("");
  const [verse, setVerse] = useState<VerseResult | null>(null);
  const [barsText, setBarsText] = useState("");
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);
  const paywallShown = useRef(false);

  useEffect(() => {
    if (state !== "result" || !verse || paywallShown.current) return;
    paywallShown.current = true;
    track("paywall_shown", { reason: "free_16_bars_hook" });
  }, [state, verse]);

  const hasTopic = topic.trim().length > 0;
  const ready = hasTopic && state !== "working";

  function run() {
    if (!hasTopic) {
      setHint(ui.errEmpty);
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
        const t = topic.trim().slice(0, 200);
        const v = generateVerse(t, style, mood, clean);
        setVerse(v);
        setBarsText(v.bars.map((b) => b.text).join("\n"));
        setState("result");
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
    a.href = URL.createObjectURL(blob);
    a.download = (verse.title || "verse").toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="vg" data-tool="rap-verse-generator" data-capability="rap-verse-generator" data-operation="generate" data-state={state === "prompt" ? "result" : state}>
      <div className="vg-grid">
        <div className="vg-fields">
          <label htmlFor="topic">{ui.topicLabel}</label>
          <textarea
            id="topic"
            name="topic"
            data-tool-input="topic"
            rows={2}
            value={topic}
            placeholder={ui.topicPlaceholder}
            onInput={(e) => onTopic((e.target as HTMLTextAreaElement).value)}
          />
          <p className="vg-example-line">
            <button type="button" className="link-quiet" data-shipsite-example data-shipsite-example-credit={ui.exampleCredit} onClick={loadExample}>
              {ui.example}
            </button>
            <span className="vg-example-credit">{ui.exampleCredit}</span>
          </p>
          <p className={state === "error" ? "hint hint-error" : "hint"} id="hint" role={hint ? "status" : undefined}>
            {hint}
          </p>
          <div className="vg-picks">
            <div className="pick">
              <label htmlFor="style">{ui.styleLabel}</label>
              <select id="style" data-tool-input="style" value={style} onChange={(e) => setStyle(e.target.value as StyleId)}>
                {STYLES.map((s) => (
                  <option key={s.v} value={s.v}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="pick">
              <label htmlFor="mood">{ui.moodLabel}</label>
              <select id="mood" data-tool-input="mood" value={mood} onChange={(e) => setMood(e.target.value as MoodId)}>
                {MOODS.map((m) => (
                  <option key={m.v} value={m.v}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="pick">
              <label htmlFor="clean">{ui.cleanLabel}</label>
              <select id="clean" data-tool-input="clean" value={clean ? "on" : "off"} onChange={(e) => setClean(e.target.value === "on")}>
                <option value="on">{ui.cleanOn}</option>
                <option value="off">{ui.cleanOff}</option>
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
            onClick={run}
          >
            {state === "working" ? ui.working : hasTopic ? ui.ready : ui.notReady}
          </button>
        </div>

        {(state === "working" || state === "prompt") && (
          <div className="vg-result" data-tool-output="rap-verse-generator" aria-live="polite">
            {state === "working" ? (
              <div className="vg-progress">
                <span role="status" className="vg-progress-stage">
                  {ui.working} — {STAGES[stage]}
                </span>
                <span className="vg-progress-pct">{pct}%</span>
                <div
                  className="bar-track"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={pct}
                  aria-label={ui.working}
                >
                  <div className="bar-fill" style={{ width: pct + "%" }} />
                </div>
              </div>
            ) : (
              <div className="vg-waiting">
                {state === "prompt" ? (
                  <>
                    <p className="vg-error-line" role="status">{ui.errEmpty}</p>
                    <button type="button" className="vg-fix-link" onClick={() => { (document.getElementById("topic") as HTMLTextAreaElement | null)?.focus(); }}>
                      Add your topic and write the verse
                    </button>
                  </>
                ) : (
                  <p className="vg-waiting-line">
                    Your title, hook and 16 bars land here, written on your own device.
                  </p>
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
              <span className="sheet-kind">{ui.hookLabel}</span>
              <ul className="hook-lines">
                {verse.hook.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            </div>
            <div className="sheet-section">
              <span className="sheet-kind">
                {ui.verseLabel} · 16 bars
              </span>
              {editing ? (
                <textarea
                  aria-label="Edit the verse bars, one bar per line"
                  className="bars-editor"
                  value={barsText}
                  onChange={(e) => setBarsText(e.target.value)}
                  rows={10}
                />
              ) : (
                <ol className="bars">
                  {sheet.lines.map((l, i) => (
                    <li key={i}>
                      {l}
                      {verse.bars[i] && <span className="tick">{verse.bars[i].syllables}</span>}
                    </li>
                  ))}
                </ol>
              )}
              <button type="button" className="link-quiet" onClick={() => setEditing(!editing)}>
                {editing ? ui.doneEditing : ui.editToggle}
              </button>
              {sheet.cleanNote && (
                <span className="clean-note">Some explicit words were replaced — read before you record.</span>
              )}
            </div>
            <p className="limit-note" data-shipsite-paywall="free_16_bars_hook" data-shipsite-reason="free_16_bars_hook">
              {ui.limitNote}{" "}
              <a href="/pricing/">See Pro</a>
            </p>
            <div className="sheet-actions">
              <button type="button" className="btn-outline" onClick={copy} aria-label="Copy the verse">
                {copied ? ui.copied : ui.copy}
              </button>
              <button type="button" className="btn-outline" onClick={download} aria-label="Download the verse as a text file">
                {ui.download}
              </button>
              <button type="button" className="btn-outline" onClick={newVersion} aria-label="Write a new version of the verse">
                {ui.newVersion}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
