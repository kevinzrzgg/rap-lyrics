"use client";

import { useMemo, useRef, useState } from "react";
import { countSyllables, cleanText, generateVerse, type StyleId, type MoodId, type VerseResult } from "@/lib/verse-engine";
import { writeLyrics, WriterError, writerGpu } from "@/lib/on-device-writer";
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

// The full-song take runs the same stages; the last one names what it writes.
const STAGES_SONG = [
  "Picking a rhyme family from your topic",
  "Counting syllables, fitting the pocket",
  "Writing the verses, the hook and the bridge",
];

// The three worked examples the first screen offers: each is a real input set
// the tool writes a verse from (the credit line marks them as its own writing).
const EXAMPLES: { topic: string; style: StyleId; mood: MoodId; clean: boolean }[] = [
  { topic: "Working nights to buy a microphone", style: "boom-bap", mood: "hungry", clean: true },
  { topic: "Rain on the last train home", style: "trap", mood: "reflective", clean: false },
  { topic: "First rap battle at the lunch table", style: "battle-rap", mood: "confident", clean: true },
];

type PrevVerse = { title: string; hook: string[]; bars: string[] };

export default function VerseGenerator({ t, variant = "verse" }: { t: UiStrings; variant?: "verse" | "song" }) {
  // "song" turns the same engine into the full-song take: hook, two verses
  // and a bridge, all from the one topic line.
  const song = variant === "song";
  const stages = song ? STAGES_SONG : STAGES;
  const [topic, setTopic] = useState("Working nights to buy a microphone");
  const [style, setStyle] = useState<StyleId>("boom-bap");
  const [mood, setMood] = useState<MoodId>("hungry");
  const [clean, setClean] = useState(true);
  const [state, setState] = useState<"empty" | "working" | "result" | "error" | "prompt">("empty");
  const [pct, setPct] = useState(0);
  const [stage, setStage] = useState(0);
  // The working state in two parts: the model download (first run only) and
  // the write, whose bars stream in line by line.
  const [phase, setPhase] = useState<"load" | "write">("load");
  const [eta, setEta] = useState(0);
  const [live, setLive] = useState("");
  const [hint, setHint] = useState("");
  const [verse, setVerse] = useState<VerseResult | null>(null);
  const [barsText, setBarsText] = useState("");
  const [editing, setEditing] = useState(false);
  const [exportError, setExportError] = useState("");
  const [copied, setCopied] = useState(false);
  const [copiedLine, setCopiedLine] = useState<number | null>(null);
  const [prev, setPrev] = useState<PrevVerse | null>(null);
  const [note, setNote] = useState("");
  // Per-line editing: a click on a bar opens that one line for rewriting.
  const [lineEdit, setLineEdit] = useState<number | null>(null);
  const [lineDraft, setLineDraft] = useState("");
  // The inputs fold into an expandable summary once a verse is on screen: on a
  // phone the finished bars lead the page, on a desktop they stay open.
  const [inputsOpen, setInputsOpen] = useState(true);
  // Where verse 1 ends and verse 2 ends inside barsText — the song layout's
  // part boundaries (null on the single-verse variant).
  const [parts, setParts] = useState<{ v1End: number; v2End: number } | null>(null);
  const lineTimer = useRef<number | null>(null);
  const [patternNote, setPatternNote] = useState(false);

  const hasTopic = topic.trim().length > 0;
  const ready = hasTopic && state !== "working";
  const chipIndex = pct >= 75 ? 3 : pct >= 50 ? 2 : pct >= 25 ? 1 : 0;

  // One run at a time: a stop or a newer run bumps the id, and the old
  // promise's later events are dropped.
  const runId = useRef(0);
  const loadMark = useRef({ pct: 0, at: 0 });

  async function run(changeNote?: string) {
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
    setPhase("load");
    setLive("");
    setEta(0);
    loadMark.current = { pct: 0, at: Date.now() };
    const id = ++runId.current;
    const cancelled = () => runId.current !== id;
    // Without WebGPU there is nothing to download: the site's own pattern
    // writer makes the verse at once and the result says so.
    const gpu = await writerGpu();
    if (cancelled()) return;
    if (gpu !== "hardware") return patternVerse(base, changeNote, cancelled);
    try {
      const sheetOut = await writeLyrics(
        { topic: base.slice(0, 200), note: changeNote, style, mood, clean, song },
        (ev) => {
          if (cancelled()) return;
          if (ev.type === "load") {
            setPhase("load");
            setPct(Math.min(99, ev.pct));
            const now = Date.now();
            if (ev.pct > 0 && now - loadMark.current.at > 1500) {
              setEta(Math.round(((now - loadMark.current.at) * (100 - ev.pct)) / ev.pct / 1000));
            }
          } else if (ev.type === "stage") {
            setStage(ev.index);
          } else {
            setPhase("write");
            setLive((l) => l + ev.text);
            setPct(Math.min(99, Math.round((ev.length / (song ? 1700 : 1100)) * 100)));
          }
        },
        cancelled,
      );
      if (cancelled()) return;
      // A result on screen is kept as the previous version when a new one
      // takes its place (parity: the last take is never lost).
      if (verse) setPrev({ title: verse.title, hook: verse.hook, bars: barsText.split("\n") });
      const v: VerseResult = {
        title: sheetOut.title,
        hook: sheetOut.hook,
        bars: sheetOut.bars.map((text) => ({
          text,
          syllables: countSyllables(text),
          rhyme: (text.trim().split(/\s+/).pop() ?? "").slice(-2).toLowerCase(),
        })),
        readout: { syllablesPerBar: "about 10 syllables a bar", pocket: "laid in the pocket" },
        style,
        mood,
        clean,
        topic: base,
      };
      setParts(sheetOut.parts);
      setPatternNote(false);
      setExportError("");
      setEditing(false);
      setVerse(v);
      setBarsText(sheetOut.bars.join("\n"));
      setLineEdit(null);
      setPct(100);
      setState("result");
      setInputsOpen(!window.matchMedia("(max-width: 899px)").matches);
      setNote("");
    } catch (e) {
      if (cancelled()) return;
      const code = e instanceof WriterError ? e.code : "generate";
      if (code === "stopped") return;
      setState("error");
      setHint(t.vgErrRetry);
    }
  }

  // The writer could not run here (no WebGPU, or its download failed): the
  // built-in pattern writer answers with a verse in the chosen style instead
  // of an error, and the note beside the result says which writer made it.
  function patternVerse(base: string, changeNote: string | undefined, cancelled: () => boolean) {
    if (changeNote) setHint(t.vgNoteOffline);
    const v = generateVerse(base, style, mood, clean);
    if (cancelled()) return;
    if (verse) setPrev({ title: verse.title, hook: verse.hook, bars: barsText.split("\n") });
    setParts(null);
    setPatternNote(true);
    setExportError("");
    setEditing(false);
    setVerse(v);
    setBarsText(v.bars.map((b) => b.text).join("\n"));
    setLineEdit(null);
    setPct(100);
    setState("result");
    setInputsOpen(!window.matchMedia("(max-width: 899px)").matches);
    setNote("");
  }

  function stop() {
    runId.current += 1;
    setPct(0);
    setStage(0);
    setLive("");
    setState(verse ? "result" : "empty");
  }

  function newVersion() {
    void run();
  }

  function submitChange(e: React.FormEvent) {
    e.preventDefault();
    const n = note.trim();
    if (!n) return;
    void run(n);
  }

  function onTopic(v: string) {
    setTopic(v);
    if (state === "prompt") {
      setHint("");
      setState(v.trim() ? "empty" : "prompt");
    }
  }

  function loadExample(ex: (typeof EXAMPLES)[number]) {
    setTopic(ex.topic);
    setStyle(ex.style);
    setMood(ex.mood);
    setClean(ex.clean);
    setHint("");
    if (state === "prompt") setState("empty");
    document.getElementById("topic")?.focus();
  }

  const liveLines = useMemo(
    () => live.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/^(title|hook|verse|bridge|\[|\*|```)/i.test(l)).slice(-20),
    [live],
  );
  const sheet = useMemo(() => {
    if (!verse) return null;
    const rows = barsText
      .split("\n")
      .map((text, idx) => ({ text, idx }))
      .filter((r) => r.text.trim());
    const lines = rows.map((r) => r.text);
    const idx = rows.map((r) => r.idx);
    const counts = lines.map(countSyllables);
    const avg = lines.length ? (counts.reduce((x,y) => x + y, 0) / lines.length).toFixed(1) : "";
    // Song part boundaries in kept-row coordinates: how many kept rows sit
    // before each raw barsText line index.
    const at = (n: number) => rows.filter((r) => r.idx < n).length;
    const bounds = parts ? { v1End: at(parts.v1End), v2End: at(parts.v2End) } : null;
    return { lines, idx, counts, avg, bounds, cleanNote: cleanText(barsText).changed };
  }, [verse, barsText, parts]);

  // The takeaway text: the single verse as before; the song carries its part
  // labels so the structure survives the paste.
  function exportText(): string {
    if (!verse) return "";
    if (song && sheet?.bounds) {
      const { v1End, v2End } = sheet.bounds;
      const seg = (a: number, b: number) => sheet.lines.slice(a, b).join("\n");
      return [
        verse.title,
        "Hook:",
        ...verse.hook,
        "",
        "[Verse 1]",
        seg(0, v1End),
        "",
        "[Verse 2]",
        seg(v1End, v2End),
        "",
        "[Bridge]",
        seg(v2End, sheet.lines.length),
      ].join("\n");
    }
    return [verse.title, "Hook:", ...verse.hook, "Verse:", barsText].join("\n");
  }

  async function copy() {
    if (!verse) return;
    const text = exportText();
    setExportError("");
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try {
        if (!document.execCommand("copy")) throw new Error();
      } catch {
        setExportError(t.vgCopyFailed);
        return;
      } finally { ta.remove(); }
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  }

  // One bar on its own. Same clipboard fallback as copy(): the async API
  // first, a hidden textarea under it; the line shows its copied state only
  // after the text is actually away.
  async function copyLine(i: number, line: string) {
    let ok = false;
    try {
      await navigator.clipboard.writeText(line);
      ok = true;
    } catch {
      const ta = document.createElement("textarea");
      ta.value = line;
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand("copy");
      } finally { ta.remove(); }
    }
    if (!ok) {
      setExportError(t.vgCopyFailed);
      return;
    }
    setCopiedLine(i);
    if (lineTimer.current) window.clearTimeout(lineTimer.current);
    lineTimer.current = window.setTimeout(() => setCopiedLine(null), 1400);
  }

  function commitLine(i: number) {
    if (lineEdit !== i) return;
    const draft = lineDraft.trim();
    setLineEdit(null);
    setLineDraft("");
    if (!draft || !sheet) return;
    const at = sheet.idx[i];
    if (at === undefined) return;
    const rows = barsText.split("\n");
    rows[at] = draft;
    setBarsText(rows.join("\n"));
  }

  function download() {
    if (!verse) return;
    const text = exportText();
    setExportError("");
    try {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.setAttribute("data-shipsite-export", "txt");
    a.href = URL.createObjectURL(blob);
    a.download = (verse.title || "verse").toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch { setExportError(t.vgDownloadFailed); }
  }

  // One stretch of bars as the clickable list (tap to edit a bar, copy one,
  // read the syllable tick). from/to are indices into the sheet's kept lines,
  // so the song's parts share it.
  const renderBars = (from: number, to: number) => (
    <ol className="bars">
      {(sheet?.lines ?? []).map((l, i) => {
        if (i < from || i >= to) return null;
        // The rhyme ender closes every bar — mark it in the
        // family colour (parity: rhyme marks inline).
        const words = l.split(/\s+/);
        const ender = words.pop() ?? "";
        return (
          <li key={i} style={{ animationDelay: `${Math.min(i, 23) * 70}ms` }}>
            {lineEdit === i ? (
              <input
                type="text"
                className="bar-edit-input"
                aria-label={t.vgBarEditAria}
                autoFocus
                value={lineDraft}
                onChange={(e) => setLineDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitLine(i);
                  if (e.key === "Escape") {
                    setLineEdit(null);
                    setLineDraft("");
                  }
                }}
                onBlur={() => commitLine(i)}
              />
            ) : (
              <button
                type="button"
                className="bar-text"
                onClick={() => {
                  setLineEdit(i);
                  setLineDraft(l);
                }}
              >
                {words.length > 0 ? <>{words.join(" ")} </> : null}
                <span className="rhyme">{ender}</span>
              </button>
            )}
            <span className="tick">{sheet?.counts[i]}</span>
            <button
              type="button"
              className={copiedLine === i ? "bar-copy copied" : "bar-copy"}
              aria-label={t.vgBarCopyAria}
              onClick={() => copyLine(i, l)}
            >
              {copiedLine === i ? t.vgBarCopied : t.vgCopy}
            </button>
          </li>
        );
      })}
    </ol>
  );

  const editToggle = (
    <button type="button" className="link-quiet" onClick={() => setEditing(!editing)}>
      {editing ? t.vgDoneEditing : t.vgEditToggle}
    </button>
  );
  const cleanNoteNode = sheet?.cleanNote ? (
    <span className="clean-note">
      {t.vgCleanNote}{" "}
      <button className="link-quiet" type="button" onClick={() => setBarsText(cleanText(barsText).text)}>
        {t.vgReplace}
      </button>
    </span>
  ) : null;

  const fieldsNode = (
    <>
      <label htmlFor="topic">{t.vgTopicLabel}</label>
      <textarea
        id="topic"
        name="topic"
        data-tool-input="topic"
        rows={2}
        value={topic}
        aria-invalid={state === "prompt" ? true : undefined}
        placeholder={t.vgTopicPlaceholder}
        onInput={(e) => onTopic((e.target as HTMLTextAreaElement).value)}
      />
      <details className="vg-options">
        <summary>More options</summary>
        <p className="vg-example-line">
          {EXAMPLES.map((ex, i) => (
            <button
              key={ex.topic}
              type="button"
              className="vg-example-chip"
              data-shipsite-example
              data-shipsite-example-credit={t.vgExampleCredit}
              aria-label={`${t.vgExample}: ${ex.topic}`}
              onClick={() => loadExample(ex)}
            >
              {[t.vgEx1, t.vgEx2, t.vgEx3][i]}
            </button>
          ))}
          <span className="vg-example-credit">{t.vgExampleCredit}</span>
        </p>
      </details>
      <p className={state === "error" || state === "prompt" ? "hint hint-error" : "hint"} id="hint" role={hint ? "status" : undefined}>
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
        <div className="pick pick-check">
          <label htmlFor="clean">
            <input
              id="clean"
              name="clean"
              data-tool-input="clean"
              type="checkbox"
              checked={clean}
              onChange={(e) => setClean(e.target.checked)}
            />
            <span>{t.vgCleanLabel}</span>
          </label>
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
        onClick={() => (state === "working" ? stop() : run())}
      >
        {state === "working" ? t.vgStop : state === "result" ? t.vgNewVersion : hasTopic ? t.vgReady : t.vgNotReady}
      </button>
    </>
  );

  return (
    <div className="vg" data-tool="write-bars" data-capability="write-bars" data-operation="generate" data-state={state === "prompt" ? "error" : state} data-error={state === "prompt" ? "empty-topic" : state === "error" ? (hint === t.vgLoadFail ? "model-load" : "generation") : undefined}>
      <div className="vg-grid">
        {state === "result" ? (
          <details
            className="vg-fold"
            open={inputsOpen}
            onToggle={(e) => setInputsOpen((e.target as HTMLDetailsElement).open)}
          >
            <summary>
              <span className="vg-fold-topic">{topic}</span>
              <span className="vg-fold-word">{inputsOpen ? t.vgFoldHide : t.vgFoldEdit}</span>
            </summary>
            <div className="vg-fields">{fieldsNode}</div>
          </details>
        ) : (
          <div className="vg-fields">{fieldsNode}</div>
        )}

        {(state === "working" || state === "prompt" || state === "error") && (
          <div className="vg-result" data-tool-output="write-bars" aria-live="polite">
            {state === "working" ? (
              <div className="vg-progress">
                <span role="status" className="vg-progress-stage">
                  {phase === "load"
                    ? `${t.vgDownloading} ${pct}%${eta > 1 ? ` · ${t.vgLoadEta.replace("{sec}", String(eta))}` : ""}`
                    : `${t.vgWorking}: ${stages[stage]}`}
                </span>
                <span className="vg-progress-pct">{phase === "load" ? t.vgLoadStep : `${pct}%`}</span>
                <div className="vg-chips">
                  {[t.vgChipReady, t.vgChipHook, t.vgChipVerse, t.vgChipReview].map((label, i) => (
                    <span
                      key={label}
                      className={i < chipIndex ? "vg-chip done" : i === chipIndex ? "vg-chip now" : "vg-chip"}
                      aria-current={i === chipIndex ? "step" : undefined}
                    >
                      {label}
                    </span>
                  ))}
                </div>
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
                {phase === "write" ? (
                  <ol className="bars vg-live-bars" aria-label={t.vgWritingLive}>
                    {liveLines.map((l, i) => (
                      <li key={i}>{l}</li>
                    ))}
                  </ol>
                ) : null}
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
                ) : state === "error" ? (
                  <>
                    <p className="vg-error-line" role="status">{hint || t.vgErrRetry}</p>
                    <button type="button" className="vg-fix-link" onClick={() => void run()}>
                      {t.vgErrRetryGo}
                    </button>
                  </>
                ) : (
                  <p className="vg-waiting-line">{t.vgWaitingLine}</p>
                )}
              </div>
            )}
          </div>
        )}

        {state !== "working" && verse && sheet && (
          <div className="vg-result vg-result-live" data-tool-output="write-bars" data-state="result-ready">
            <div className="sheet-head">
              <span className="sheet-title">{verse.title}</span>
              <span className="readout">
                {patternNote && <em className="pattern-note">{t.vgPatternNote}</em>}
                {sheet.avg && verse.readout.syllablesPerBar.replace(/^[0-9.]+/, sheet.avg) + ", "}{verse.readout.pocket}
              </span>
            </div>
            <div className="sheet-actions">
              <button type="button" className="btn-outline" onClick={copy} aria-label={t.vgCopyAria} data-shipsite-export="copy">
                {copied ? t.vgCopied : t.vgCopy}
              </button>
              <button type="button" className="btn-outline" onClick={download} aria-label={t.vgDownloadAria}>
                {t.vgDownload}
              </button>
            </div>
            {exportError && <p role="alert">{exportError}</p>}
            <div className="sheet-section">
              <span className="sheet-kind">{t.vgHookLabel}</span>
              <ul className="hook-lines">
                {verse.hook.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            </div>
            {editing ? (
              <div className="sheet-section">
                <span className="sheet-kind">{song && sheet.bounds ? "Full song" : t.vgVerseLabel}</span>
                <textarea
                  aria-label={t.vgEditAria}
                  className="bars-editor"
                  value={barsText}
                  onChange={(e) => setBarsText(e.target.value)}
                  rows={song ? 18 : 10}
                />
                {editToggle}
                {cleanNoteNode}
              </div>
            ) : song && sheet.bounds ? (
              <>
                <p className="hint vg-edit-hint">{t.vgEditHint}</p>
                <div className="sheet-section">
                  <span className="sheet-kind">Verse 1</span>
                  {renderBars(0, sheet.bounds.v1End)}
                </div>
                <div className="sheet-section">
                  <span className="sheet-kind">Verse 2</span>
                  {renderBars(sheet.bounds.v1End, sheet.bounds.v2End)}
                </div>
                <div className="sheet-section">
                  <span className="sheet-kind">Bridge</span>
                  {renderBars(sheet.bounds.v2End, sheet.lines.length)}
                  {editToggle}
                  {cleanNoteNode}
                </div>
              </>
            ) : (
              <div className="sheet-section">
                <span className="sheet-kind">{t.vgVerseLabel}</span>
                <p className="hint vg-edit-hint">{t.vgEditHint}</p>
                {renderBars(0, sheet.lines.length)}
                {editToggle}
                {cleanNoteNode}
              </div>
            )}
            <p>{t.vgDetail}</p>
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
