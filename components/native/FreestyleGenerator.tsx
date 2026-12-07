"use client";

// Freestyle practice tool: the site's own verse engine (lib/verse-engine) given
// this page's job — a short, loopable set of bars instead of a full verse.
// Same control family and states as the home tool; nothing new behind it.

import { useCallback, useEffect, useRef, useState } from "react";

import { generateVerse, type MoodId, type StyleId } from "../../lib/verse-engine";

// Same option lists as the home tool (components/native/VerseGenerator.tsx).
const STYLE_OPTIONS: { value: StyleId; label: string }[] = [
  { value: "boom-bap", label: "Boom bap" },
  { value: "trap", label: "Trap" },
  { value: "drill", label: "Drill" },
  { value: "conscious", label: "Conscious" },
  { value: "melodic", label: "Melodic" },
  { value: "battle", label: "Battle rap" },
];
const MOOD_OPTIONS: { value: MoodId; label: string }[] = [
  { value: "hungry", label: "Hungry" },
  { value: "confident", label: "Confident" },
  { value: "dark", label: "Dark" },
  { value: "reflective", label: "Reflective" },
  { value: "hype", label: "Hype" },
];

const BAR_COUNT = 8;

const STAGES = ["Locking a rhyme pocket", "Finding the topic's rhyme family", "Writing your bars"];

const UI = {
  topicLabel: "Topic",
  topicPlaceholder: "A topic or a word — your day, your block, anything",
  topicHint: "One word or one line is enough.",
  styleLabel: "Style",
  moodLabel: "Mood",
  cleanLabel: "Clean mode",
  go: "Generate freestyle bars",
  working: "Writing bars",
  editLabel: "Edit the bars, one bar per line",
  edit: "Edit bars",
  doneEditing: "Done editing",
  copy: "Copy set",
  copied: "Copied",
  newSet: "New set",
  errEmpty: "Type a topic first — one word is enough.",
  cleanNote: "Some explicit words were replaced — read before you record.",
  syllable: "syllables",
};

export default function FreestyleGenerator() {
  const [topic, setTopic] = useState("");
  const [style, setStyle] = useState<StyleId>("boom-bap");
  const [mood, setMood] = useState<MoodId>("hungry");
  const [clean, setClean] = useState(true);
  const [state, setState] = useState<"idle" | "working" | "error" | "done">("idle");
  const [stage, setStage] = useState(0);
  const [pct, setPct] = useState(0);
  const [error, setError] = useState("");
  const [bars, setBars] = useState<string[]>([]);
  const [syllables, setSyllables] = useState<number[]>([]);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => () => { if (timer.current) window.clearInterval(timer.current); }, []);

  const write = useCallback(() => {
    const verse = generateVerse(topic, style, mood, clean);
    const next = verse.bars.slice(0, BAR_COUNT);
    setBars(next.map((bar) => bar.text));
    setSyllables(next.map((bar) => bar.syllables));
    setState("done");
  }, [topic, style, mood, clean]);

  const generate = useCallback(() => {
    if (!topic.trim()) {
      setError(UI.errEmpty);
      setState("error");
      return;
    }
    setError("");
    setState("working");
    setStage(0);
    setPct(0);
    const started = Date.now();
    if (timer.current) window.clearInterval(timer.current);
    timer.current = window.setInterval(() => {
      const elapsed = Date.now() - started;
      const p = Math.min(96, Math.round((elapsed / 1400) * 100));
      setPct(p);
      setStage(Math.min(STAGES.length - 1, Math.floor((p / 100) * STAGES.length)));
    }, 120);
    window.setTimeout(() => {
      if (timer.current) window.clearInterval(timer.current);
      setPct(100);
      write();
    }, 1400);
  }, [topic, write]);

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(bars.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard refused — the bars stay on screen to select
    }
  }, [bars]);

  const editValue = bars.join("\n");
  const readout = syllables.length
    ? `${Math.round(syllables.reduce((a, b) => a + b, 0) / syllables.length)} ${UI.syllable}/bar`
    : "";

  return (
    <div className="vg" data-tool="freestyle-rap-generator" data-capability="freestyle-rap-generator" data-operation="generate" data-state={state}>
      <div className="vg-grid">
        <div className="vg-fields">
          <label htmlFor="fs-topic">{UI.topicLabel}</label>
          <textarea
            id="fs-topic"
            name="topic"
            rows={2}
            placeholder={UI.topicPlaceholder}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            data-tool-input="topic"
          />
          <p className={state === "error" ? "hint hint-error" : "hint"} id="fs-hint" role={error ? "status" : undefined}>
            {error || UI.topicHint}
          </p>
          <div className="vg-picks">
            <div className="pick">
              <label htmlFor="fs-style">{UI.styleLabel}</label>
              <select id="fs-style" data-tool-input="style" value={style} onChange={(e) => setStyle(e.target.value as StyleId)}>
                {STYLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
            <div className="pick">
              <label htmlFor="fs-mood">{UI.moodLabel}</label>
              <select id="fs-mood" data-tool-input="mood" value={mood} onChange={(e) => setMood(e.target.value as MoodId)}>
                {MOOD_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
            <div className="pick">
              <label htmlFor="fs-clean">{UI.cleanLabel}</label>
              <select id="fs-clean" data-tool-input="clean" value={clean ? "on" : "off"} onChange={(e) => setClean(e.target.value === "on")}>
                <option value="on">On</option>
                <option value="off">Off</option>
              </select>
            </div>
          </div>
          <button
            type="button"
            id="fs-go"
            className="btn-primary"
            data-tool-primary
            onClick={generate}
            disabled={state === "working"}
            aria-busy={state === "working"}
          >
            {state === "working" ? UI.working : UI.go}
          </button>
        </div>
        <div className="vg-result" data-tool-output="freestyle-rap-generator" aria-live="polite">
          {state === "working" ? (
            <div className="vg-progress">
              <span role="status" className="vg-progress-stage">
                {UI.working} — {STAGES[stage]}
              </span>
              <span className="vg-progress-pct">{pct}%</span>
              <div
                className="bar-track"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
                aria-label={UI.working}
              >
                <div className="bar-fill" style={{ width: pct + "%" }} />
              </div>
            </div>
          ) : state === "error" ? (
            <div className="vg-waiting">
              <p className="vg-error-line" role="status">{error}</p>
              <button
                type="button"
                className="vg-fix-link"
                onClick={() => { (document.getElementById("fs-topic") as HTMLTextAreaElement | null)?.focus(); }}
              >
                Add a topic
              </button>
            </div>
          ) : state === "done" ? (
            <div className="vg-result-live" data-tool-output="freestyle-rap-generator" data-state="result-ready">
              <div className="sheet-head">
                <span className="sheet-title">{BAR_COUNT} bars · {topic.trim()}</span>
                <span className="readout">{readout}</span>
              </div>
              <div className="sheet-section">
                {editing ? (
                  <textarea
                    aria-label={UI.editLabel}
                    className="bars-editor"
                    value={editValue}
                    onChange={(e) => setBars(e.target.value.split("\n"))}
                    rows={BAR_COUNT}
                  />
                ) : (
                  <ol className="bars">
                    {bars.map((bar, index) => (
                      <li key={index}>
                        <span>{bar}</span>
                        {syllables[index] ? <span className="tick">{syllables[index]}</span> : null}
                      </li>
                    ))}
                  </ol>
                )}
                <button type="button" className="link-quiet" onClick={() => setEditing(!editing)}>
                  {editing ? UI.doneEditing : UI.edit}
                </button>
                {!clean ? <span className="clean-note">{UI.cleanNote}</span> : null}
              </div>
              <div className="sheet-actions">
                <button type="button" className="btn-outline" onClick={copy} aria-label="Copy the bar set">
                  {copied ? UI.copied : UI.copy}
                </button>
                <button type="button" className="btn-outline" onClick={generate} aria-label="Write a new set of bars">
                  {UI.newSet}
                </button>
              </div>
            </div>
          ) : (
            <div className="vg-waiting" data-state="waiting">
              <p className="vg-waiting-line">
                {BAR_COUNT} short bars land here — pick a topic and press {UI.go}.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
