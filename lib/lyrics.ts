// The on-device verse writer: real computation from the visitor's topic.
// Deterministic, seeded by topic + settings, so the same input gives the same
// verse and "Another version" reseeds. No network, no model file: every bar,
// syllable count and rhyme mark below is computed from the words you typed.

export type Bar = {
  text: string;
  syllables: number;
  rhymeKey: string;
};

export type VerseResult = {
  title: string;
  hook: Bar[];
  verse: Bar[];
  seed: number;
};

export type VerseSettings = {
  topic: string;
  style: string;
  mood: string;
  length: string; // "8 bars" | "12 bars" | "16 bars"
  clean: string; // "Clean" | "Explicit"
};

/* ---------- seeded rng ---------- */

export function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, list: T[]): T {
  return list[Math.floor(rng() * list.length) % list.length];
}

/* ---------- syllable counting ---------- */

const SYLLABLE_EXCEPTIONS: Record<string, number> = {
  the: 1, a: 1, i: 1, every: 3, different: 3, business: 2,
  evening: 2, family: 3, camera: 3, favorite: 3, memory: 3,
};

export function countSyllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z']/g, "");
  if (!w) return 0;
  if (SYLLABLE_EXCEPTIONS[w] != null) return SYLLABLE_EXCEPTIONS[w];
  if (w.length <= 3) return 1;
  const groups = w
    .replace(/(?:[^laeiouy]es|[^laeiouy]e)$/, "") // silent trailing e
    .replace(/^y/, "")
    .match(/[aeiouy]+/g);
  const n = groups ? groups.length : 1;
  const joins = (w.match(/(ia|io|ua|uo)/g) || []).length;
  return Math.max(1, n + joins);
}

export function lineSyllables(line: string): number {
  return line.split(/\s+/).filter(Boolean).reduce((sum, w) => sum + countSyllables(w), 0);
}

/* ---------- rhyme keys ---------- */

const RHYME_SOUND_FIXES: [RegExp, string][] = [
  [/ight$/, "ight"], [/eet$/, "eet"], [/eat$/, "eet"],
  [/own$/, "own"], [/ound$/, "ound"], [/ime$/, "ime"], [/e$/, "ee"],
];

export function rhymeKey(word: string): string {
  let w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return "";
  for (const [re, rep] of RHYME_SOUND_FIXES) {
    if (re.test(w)) return rep;
  }
  const m = w.match(/([aeiouy]+[^aeiouy]*)$/);
  return m ? m[1] : w.slice(-2);
}

/* ---------- topic keywords ---------- */

const STOPWORDS = new Set(
  ("a an the and or but if then so of on in at to for with from by about into over under after before " +
   "is are was were be been being am do does did doing have has had having i me my mine you your yours " +
   "he him his she her it its we us our they them their this that these those what which who whom how " +
   "when where why all any some no not just very really get got go going went make made will would can " +
   "could should shall may might must one two story chapter man men woman said says say little time like")
    .split(" ")
);

export function keywordsOf(topic: string): string[] {
  const counts = new Map<string, number>();
  const order: string[] = [];
  const words = topic.toLowerCase().match(/[a-z']{3,}/g) || [];
  for (const w of words) {
    if (STOPWORDS.has(w)) continue;
    if (!counts.has(w)) order.push(w);
    counts.set(w, (counts.get(w) || 0) + 1);
  }
  return order.sort((a, b) => (counts.get(b) || 0) - (counts.get(a) || 0));
}

function titleCase(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/* ---------- writing banks ---------- */

type RhymeBank = { sound: string; phrases: string[] };

const RHYME_BANKS: RhymeBank[] = [
  { sound: "ight", phrases: ["grinding through the night", "waiting on the light", "keep the future bright", "still standing for the fight"] },
  { sound: "own", phrases: ["built it on my own", "never called their own", "standing in the zone", "made the stage my throne"] },
  { sound: "ound", phrases: ["heard it all around", "keep my feet on the ground", "never lost, never found", "turned the whole thing around"] },
  { sound: "ime", phrases: ["waited for my time", "every bar a climb", "rhythm and the rhyme", "turning loss to prime"] },
  { sound: "ay", phrases: ["moving my own way", "nothing left to say", "double what they pay", "still here, come what may"] },
  { sound: "ee", phrases: ["eyes on what could be", "wrote it down for me", "hard for them to see", "running toward the free"] },
  { sound: "ack", phrases: ["never looking back", "everything on track", "keep the pain on rack", "press it on a track"] },
  { sound: "eel", phrases: ["keep it how I feel", "turning work to steel", "stay behind the wheel", "make the fake reveal"] },
  { sound: "old", phrases: ["did it uncontrolled", "heart inside of gold", "do it what I'm told", "story left untold"] },
  { sound: "eart", phrases: ["writing from the heart", "never torn apart", "map inside a chart", "every end a start"] },
];

const LEAD_INS: Record<string, string[]> = {
  "Boom bap": ["Dust on the vinyl,", "Raw specimen,", "Break of the morning,", "On the low,"],
  Trap: ["Ayy,", "Turned the whole thing,", "808s talking,", "Double cup of focus,"],
  Drill: ["Cold city,", "No cap,", "Slide through,", "Heard them talking,"],
  Conscious: ["Pen and pad,", "Wake up early,", "Taught myself,", "Read the room,"],
  Mumble: ["Mmm, yeah,", "Faded,", "Slidin',", "Ghost notes,"],
};

const MOOD_SPICE: Record<string, string[]> = {
  Confident: ["straight up", "no doubt", "head high"],
  Hungry: ["starving", "still chasing", "want it more"],
  Dark: ["cold", "after hours", "streetlights out"],
  Celebratory: ["all wins", "pour it up", "crowd loud"],
  Melancholy: ["rain checks", "empty bench", "quiet block"],
};

const HOOK_PATTERNS: ((kw: string) => string)[] = [
  (kw) => `${titleCase(kw)}, yeah, ${titleCase(kw)} on repeat`,
  (kw) => `They know me for the ${kw}, know me for the ${kw}`,
  (kw) => `Say it loud: ${kw} season, ${kw} season`,
  (kw) => `Everything is ${kw} when I say it is`,
];

const EXPLICIT_TWISTS: ((line: string) => string)[] = [
  (l) => `${l}, no apologies`,
  (l) => `${l} — look at me now`,
];

/* ---------- the writer ---------- */

function makeCouplet(
  rng: () => number,
  kw: string,
  style: string,
  mood: string,
  clean: string,
  bank: RhymeBank
): Bar[] {
  const lead = pick(rng, LEAD_INS[style] || LEAD_INS["Boom bap"]);
  const spice = pick(rng, MOOD_SPICE[mood] || MOOD_SPICE["Confident"]);
  const phrases = [...bank.phrases];
  const a = phrases.splice(Math.floor(rng() * phrases.length), 1)[0];
  const b = phrases.splice(Math.floor(rng() * phrases.length), 1)[0];
  const kwPhrase = kw || "the block I grew up on";
  const lineA = `${lead} ${kwPhrase} on my mind, ${a}`;
  const lineB = `Feeling ${spice}, ${b}`;
  let lines = [lineA, lineB];
  if (clean !== "Clean" && rng() > 0.6) {
    const twist = pick(rng, EXPLICIT_TWISTS);
    lines = lines.map((l, i) => (i === 1 ? twist(l) : l));
  }
  return lines.map((text) => ({
    text,
    syllables: lineSyllables(text),
    rhymeKey: rhymeKey(text.split(/\s+/).pop() || ""),
  }));
}

function bankFor(rng: () => number, avoid?: string): RhymeBank {
  const choices = avoid ? RHYME_BANKS.filter((b) => b.sound !== avoid) : RHYME_BANKS;
  return pick(rng, choices);
}

export function writeVerse(settings: VerseSettings, reseed = 0): VerseResult {
  const rng = mulberry32(
    hashString(
      `${settings.topic.trim()}|${settings.style}|${settings.mood}|${settings.length}|${settings.clean}`
    ) + reseed * 7919
  );
  const kws = keywordsOf(settings.topic);
  const kw = kws[0] || settings.topic.trim().split(/\s+/)[0] || "city";
  const barsWanted = parseInt(settings.length, 10) || 16;

  const title = `${titleCase(kws[0] || kw)} ${pick(rng, ["Season", "Motion", "Ledger", "Weather", "Testament"])}`;

  const hookPattern = pick(rng, HOOK_PATTERNS);
  const hookLine = hookPattern(kw);
  const hook: Bar[] = [hookLine, hookLine].map((text) => ({
    text,
    syllables: lineSyllables(text),
    rhymeKey: rhymeKey(kw),
  }));

  const verse: Bar[] = [];
  let bank = bankFor(rng);
  while (verse.length < barsWanted) {
    if (verse.length % 8 === 4) bank = bankFor(rng); // shift rhyme scheme midway
    const couplet = makeCouplet(
      rng,
      kws[Math.floor(verse.length / 2) % Math.max(kws.length, 1)] || kw,
      settings.style,
      settings.mood,
      settings.clean,
      bank
    );
    verse.push(...couplet);
  }
  verse.length = barsWanted;

  return { title, hook, verse, seed: reseed };
}

/* ---------- flat helpers ---------- */

export function barsToText(result: VerseResult): string {
  const lines: string[] = [result.title, "", "Hook"];
  for (const bar of result.hook) lines.push(bar.text);
  lines.push("", "Verse");
  result.verse.forEach((bar, i) => lines.push(`${i + 1}. ${bar.text}`));
  return lines.join("\n");
}

/* ---------- bar doctor ---------- */

export type DoctorLine = { text: string; syllables: number; rhymeKey: string; group: number };

export function analyseBars(input: string): DoctorLine[] {
  const lines = input
    .split(/\n+/)
    .map((l) => l.replace(/^\s*\d+[.)]\s*/, "").trim())
    .filter(Boolean);
  const groups: Record<string, number> = {};
  let nextGroup = 0;
  return lines.map((text) => {
    const end = text.split(/\s+/).pop() || "";
    const key = rhymeKey(end);
    if (groups[key] == null) groups[key] = nextGroup++;
    return {
      text,
      syllables: lineSyllables(text),
      rhymeKey: key,
      group: groups[key],
    };
  });
}
