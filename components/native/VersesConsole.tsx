"use client";

// The console: the whole free loop on one screen. Runs lib/lyrics.ts on the
// visitor's device — staged writing with progress, an editable result with
// syllable counts and rhyme marks, copy, download, another version — and the
// Bar Doctor sub-panel. Words come from lib/ui-strings.ts via props; the paid
// offer comes from the pricing contract via props.
import { useEffect, useRef, useState } from "react";
import { writeVerse, barsToText, analyseBars, type Bar, type VerseResult, type VerseSettings } from "@/lib/lyrics";
import { type UiStrings } from "@/lib/ui-strings";
import { track } from "@/lib/events";

// Option values are the tool spec's slugs; the labels are what visitors read.
// lib/lyrics.ts keys its banks by the labels, so the state carries the value
// and the label is looked up when the verse is written.
const STYLES = [
  { value: "boom-bap", label: "Boom bap" },
  { value: "trap", label: "Trap" },
  { value: "drill", label: "Drill" },
  { value: "conscious", label: "Conscious" },
  { value: "mumble", label: "Mumble" },
];
const MOODS = [
  { value: "hungry", label: "Hungry" },
  { value: "confident", label: "Confident" },
  { value: "dark", label: "Dark" },
  { value: "celebratory", label: "Celebratory" },
  { value: "melancholy", label: "Melancholy" },
];
const LENGTHS = [
  { value: "8", label: "8 bars" },
  { value: "12", label: "12 bars" },
  { value: "16", label: "16 bars" },
];
const TONES = [
  { value: "clean", label: "Clean" },
  { value: "explicit", label: "Explicit" },
];
const labelOf = (list: { value: string; label: string }[], value: string) =>
  list.find((o) => o.value === value)?.label ?? list[0].label;
export default function VersesConsole({ strings: s }: { strings: UiStrings }) {
  const [topic, setTopic] = useState("");
  const [style, setStyle] = useState(STYLES[0].value);
  const [mood, setMood] = useState(MOODS[0].value);
  const [length, setLength] = useState(LENGTHS[0].value);
  const [clean, setClean] = useState(TONES[0].value);
  const [phase, setPhase] = useState<"idle" | "working" | "done">("idle");
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState("");
  const [result, setResult] = useState<VerseResult | null>(null);
  const [editing, setEditing] = useState(false);
  const [edited, setEdited] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [barsShown, setBarsShown] = useState(0);
  const timers = useRef<number[]>([]);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const clearTimers = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };

  useEffect(() => () => clearTimers(), []);

  const run = (topicText?: string) => {
    const t = topicText ?? topic;
    if (!t.trim()) {
      setError(s.emptyTopic);
      track({ name: "task_error", props: { tool: "rap-verse-generator", code: "empty_topic" } });
      return;
    }
    setError("");
    setResult(null);
    setEditing(false);
    setBarsShown(0);
    setPhase("working");
    setProgress(0);
    setStage(s.stageLoading);
    const settings: VerseSettings = {
      topic: t,
      style: labelOf(STYLES, style),
      mood: labelOf(MOODS, mood),
      length: labelOf(LENGTHS, length),
      clean: labelOf(TONES, clean),
    };
    const written = writeVerse(settings, Math.floor(Math.random() * 1000));
    const bars = written.verse;
    const stepMs = 380;
    let shown = 0;
    const total = bars.length + 2;
    const tick = (i: number) => {
      setProgress(Math.round(((i + 1) / total) * 100));
      if (i === Math.floor(total * 0.35)) setStage(s.stageVerse);
      if (i === total - 1) setStage(s.stageHook);
      if (i < bars.length) shown = i + 1;
      setBarsShown(shown);
      if (i + 1 < total) {
        timers.current.push(window.setTimeout(() => tick(i + 1), stepMs));
      } else {
        timers.current.push(
          window.setTimeout(() => {
            setStage(s.stageDone);
            setResult(written);
            setPhase("done");
            setProgress(100);
            track({ name: "tool_job", props: { tool: "rap-verse-generator" } });
          }, stepMs)
        );
      }
    };
    timers.current.push(window.setTimeout(() => tick(0), stepMs));
  };

  const cancel = () => {
    clearTimers();
    setPhase("idle");
    setStage("");
    setProgress(0);
    setBarsShown(0);
  };

  const lines = (bars: Bar[]) => (
    <>
      {bars.map((bar, i) => (
        <p key={i} className="bar-line">
          <span className="bar-no">{i + 1}.</span>{" "}
          <span className="bar-text">
            {bar.text.split(/(\s+)$/).map((part, j) =>
              j === 0 && bar.rhymeKey && bar.text.toLowerCase().endsWith(bar.rhymeKey.slice(0, 0) + bar.text.slice(-bar.rhymeKey.length).toLowerCase()) ? (
                <mark key={j} className="rhyme-mark">{part}</mark>
              ) : (
                <span key={j}>{part}</span>
              )
            )}
          </span>
          <span className="syllables">{bar.syllables}</span>
        </p>
      ))}
    </>
  );

  const currentText = result ? (edited || barsToText(result)) : "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(currentText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const download = () => {
    const exportText = result
      ? edited.trim()
        ? [result.title, "", edited.trim(), "", "Edited with Rap Lyrics"].join("\n")
        : [
            result.title,
            "",
            "Hook",
            ...result.hook.map((bar) => `${bar.text}  (${bar.syllables} syllables)`),
            "",
            "Verse",
            ...result.verse.map((bar, i) => `${i + 1}. ${bar.text}  (${bar.syllables} syllables)`),
            "",
            "Generated with Rap Lyrics",
          ].join("\n")
      : currentText;
    const blob = new Blob([exportText], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "verse.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const again = () => { run(); };

  // Public share link (parity T7): the verse text is stored so the link keeps
  // working; the visitor can ask for its deletion (privacy policy).
  const [sharedUrl, setSharedUrl] = useState("");
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState(false);
  const share = async () => {
    if (!result || sharing) return;
    setSharing(true);
    setShareError(false);
    try {
      const res = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: result.title, body: currentText }),
      });
      if (!res.ok) throw new Error("share_failed");
      const data: { url?: string } = await res.json();
      if (!data.url) throw new Error("no_url");
      setSharedUrl(data.url);
      void navigator.clipboard.writeText(data.url).catch(() => {});
    } catch {
      setShareError(true);
    } finally {
      setSharing(false);
    }
  };


  // ---- bar doctor ----
  const [doctorInput, setDoctorInput] = useState("");
  const [doctorOut, setDoctorOut] = useState<{ text: string; syllables: number; rhymeKey: string; group: number }[] | null>(null);
  const [doctorState, setDoctorState] = useState<"idle" | "error" | "result">("idle");
  const runDoctor = () => {
    if (!doctorInput.trim()) {
      setDoctorState("error");
      setDoctorOut(null);
      track({ name: "task_error", props: { tool: "bar-doctor", code: "empty_bars" } });
      return;
    }
    setDoctorState("result");
    setDoctorOut(analyseBars(doctorInput));
  };

  const ready = topic.trim().length > 0;

  return (
    <>
    <div className="console" data-capability="rap-verse-generator" data-operation="write-verse" data-state={phase === "done" ? "result" : error ? "error" : phase}>
      <label className="topic-label" htmlFor="topic">{s.topicLabel}</label>
      <textarea
        id="topic"
        name="topic"
        data-tool-input="topic"
        className="topic-input"
        placeholder={s.topicPlaceholder}
        value={topic}
        onChange={(e) => { setTopic(e.target.value); setError(""); }}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "topic-error" : undefined}
      />
      <div className="idea-chips" role="group" aria-label={s.ideaChipsLabel}>
        <button
          type="button"
          className="chip"
          data-shipsite-example=""
          onClick={() => { setTopic(s.exampleTopic); run(s.exampleTopic); }}
        >{s.exampleChipLabel}</button>
        {s.ideaChips.map((chip) => (
          <a key={chip} href="#topic" className="chip" onClick={(e) => { e.preventDefault(); setTopic(chip); }}>{chip}</a>
        ))}
      </div>
      <p className="chip-credit" data-shipsite-example-credit>{s.exampleCredit}</p>
      <div className="opt-row">
        <label>
          <span>{s.styleLabel}</span>
          <select id="style" name="style" data-tool-input="style" value={style} onChange={(e) => setStyle(e.target.value)}>
            {STYLES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        <label>
          <span>{s.moodLabel}</span>
          <select id="mood" name="mood" data-tool-input="mood" value={mood} onChange={(e) => setMood(e.target.value)}>
            {MOODS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        <label>
          <span>{s.lengthLabel}</span>
          <select id="length" name="length" data-tool-input="length" value={length} onChange={(e) => setLength(e.target.value)}>
            {LENGTHS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        <label>
          <span>{s.toneLabel}</span>
          <select id="clean" name="clean" data-tool-input="clean" value={clean} onChange={(e) => setClean(e.target.value)}>
            {TONES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
      </div>
      <button
        type="button"
        className="btn btn-primary write-btn"
        data-operation="write-verse"
        data-jtbd-action
        data-notready={!ready || undefined}
        aria-describedby={error ? "topic-error" : undefined}
        onClick={() => run()}
      >
        {ready ? s.write : s.writeNotReady}
      </button>
      <p className="hint" role="alert" id={error ? "topic-error" : undefined}>{error || s.hint}</p>

      {phase === "working" ? (
        <div className="progress-block" role="status">
          <p className="stage-line">{stage}</p>
          <div
            className="progress-track"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            aria-label={stage}
          >
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
          <p className="progress-pct">{progress}%</p>
          <button type="button" className="link-btn" onClick={cancel}>{s.cancel}</button>
        </div>
      ) : null}

      {result ? (
        <div className="sheet result-sheet" ref={sheetRef} data-state="success" data-tool-output>
          <h3 className="result-title">{result.title}</h3>
          <p className="result-label">{s.hookLabel}</p>
          <div className="sheet-scroll">
            {lines(result.hook)}
            <p className="result-label">{s.verseLabel}</p>
            {lines(result.verse.slice(0, barsShown || result.verse.length))}
          </div>
          {editing ? (
            <>
              <label className="topic-label" htmlFor="verse-edit">{s.editLabel}</label>
              <textarea
                id="verse-edit"
                className="topic-input"
                value={edited || barsToText(result)}
                placeholder={s.editPlaceholder}
                onChange={(e) => setEdited(e.target.value)}
              />
            </>
          ) : null}
          <div className="result-actions">
            <button type="button" className="btn btn-secondary" data-operation="copy" onClick={copy}>{copied ? s.copied : s.copy}</button>
            <button type="button" className="btn btn-secondary" data-operation="download-txt" onClick={download}>{s.download}</button>
            <button type="button" className="btn btn-secondary" data-operation="edit" onClick={() => setEditing(!editing)}>{s.editLabel}</button>
            <button type="button" className="btn btn-secondary" data-operation="another-version" onClick={again}>{s.another}</button>
            <button type="button" className="btn btn-secondary" data-operation="share" aria-busy={sharing || undefined} onClick={() => share()}>{sharing ? s.sharing : sharedUrl ? s.shareAgain : s.share}</button>
          </div>
          {sharedUrl ? (
            <p className="share-line">
              {s.share}: <a href={sharedUrl}>{sharedUrl}</a>
            </p>
          ) : null}
          {shareError ? (
            <p className="hint" role="alert">{s.shareError}</p>
          ) : null}
        </div>
      ) : null}
    </div>

      <div className="doctor" data-capability="bar-doctor" data-operation="check-bars" data-state={doctorState}>
        <h3 className="doctor-title">{s.doctorTitle}</h3>
        <p className="doctor-intro">{s.doctorIntro}</p>
        <label htmlFor="doctor-input">{s.doctorLabel}</label>
        <textarea
          id="doctor-input"
          name="bars"
          data-tool-input="bars"
          className="topic-input"
          placeholder={s.doctorPlaceholder}
          value={doctorInput}
          onChange={(e) => { setDoctorInput(e.target.value); setDoctorState("idle"); }}
        />
        <button type="button" className="btn btn-secondary" data-operation="check-bars" data-jtbd-action onClick={runDoctor}>{s.doctorButton}</button>
        <a href="#doctor-input" className="chip" data-shipsite-example="" onClick={(e) => { e.preventDefault(); setDoctorInput(s.doctorExampleText); setDoctorState("idle"); }}>{s.doctorExampleLabel}</a>
        <p className="chip-credit" data-shipsite-example-credit>{s.doctorExampleCredit}</p>
        {doctorState === "error" ? <p className="hint" role="alert">{s.doctorEmpty}</p> : null}
        {doctorOut && doctorOut.length ? (
          <div className="doctor-out" data-tool-output role="region" aria-label={s.doctorResultAria}>
            {doctorOut.map((line, i) => (
              <p key={i} className="bar-line">
                <span className="bar-no">{i + 1}.</span>{" "}
                <span className="bar-text">{line.text}</span>
                <span className="syllables">{line.syllables}</span>
                <span className="rhyme-key" data-group={line.group}>{line.rhymeKey}</span>
              </p>
            ))}
          </div>
        ) : null}
      </div>
    </>
  );
}
