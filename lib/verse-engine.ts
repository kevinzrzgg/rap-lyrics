// Rap Lyrics verse engine: runs entirely in the browser.
// Real generation for unseen input: the topic's own words drive the rhyme
// family, the hook anchor and the title; templates, word banks and a
// syllable counter do the rest. No network, no model.

export type StyleId = "boom-bap" | "trap" | "drill" | "conscious" | "melodic" | "battle-rap";
export type MoodId = "hungry" | "confident" | "dark" | "reflective" | "hype";

export interface VerseResult {
  title: string;
  hook: string[];
  bars: { text: string; syllables: number; rhyme: string }[];
  readout: { syllablesPerBar: string; pocket: string };
  style: StyleId;
  mood: MoodId;
  clean: boolean;
  topic: string;
}

const STOPWORDS = new Set(
  ("a an the and or but of in on at to for with from by my your his her its our their " +
    "i me you he she it we they is am are was were be been being do does did doing " +
    "have has had this that these those very really just so then than as if when while its").split(" ")
);

const PROFANITY_STEMS = [
  "fuck", "shit", "bitch", "asshole", "bastard", "damn",
  "piss", "dick", "cock", "cunt", "whore", "slut", "nigg",
];

export function cleanText(text: string): { text: string; changed: boolean } {
  let out = text;
  let changed = false;
  const replacements: Record<string, string> = {
    fuck: "mess", shit: "stuff", bitch: "hater", damn: "darn",
  };
  for (const stem of PROFANITY_STEMS) {
    const re = new RegExp(stem + "[a-z]*", "gi");
    if (re.test(out)) {
      out = out.replace(re, (m) => {
        changed = true;
        const r = replacements[stem.toLowerCase()] ?? "mess";
        return m[0] === m[0].toUpperCase() ? cap(r) : r;
      });
    }
  }
  return { text: out, changed };
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function topicWords(topic: string): string[] {
  return topic
    .toLowerCase()
    .replace(/[^a-z0-9' ]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

// Rhyme families: line-enders that all read naturally at the end of a bar.
const FAMILIES: { key: string; enders: string[] }[] = [
  { key: "-eep", enders: ["sleep", "deep", "keep", "creep", "cheap", "week", "sweep"] },
  { key: "-ight", enders: ["night", "tight", "fight", "right", "sight", "light", "height", "flight"] },
  { key: "-ide", enders: ["ride", "side", "pride", "wide", "tide", "glide", "guide"] },
  { key: "-ime", enders: ["time", "climb", "dime", "prime", "rhyme", "line"] },
  { key: "-ain", enders: ["rain", "train", "chain", "main", "lane", "gain", "plain"] },
  { key: "-ay", enders: ["day", "way", "play", "stay", "pay", "save"] },
  { key: "-ound", enders: ["ground", "sound", "found", "round", "crowd", "loud", "proud"] },
  { key: "-ack", enders: ["back", "track", "stack", "crack", "black", "pack"] },
  { key: "-old", enders: ["gold", "cold", "hold", "told", "fold", "bold"] },
];

function pickFamily(topic: string, rand: () => number) {
  const words = topicWords(topic);
  // Prefer a family whose sound the topic itself already rhymes into.
  for (const w of words) {
    for (const f of FAMILIES) {
      const key = f.key.slice(1);
      if (key === "-ay" ? /a[yie]$/i.test(w) : w.endsWith(key)) return f;
    }
  }
  return FAMILIES[Math.floor(rand() * FAMILIES.length)];
}

const NOUNS: Record<StyleId, string[]> = {
  "boom-bap": ["boom bap", "drum loop", "cardboard", "boombox", "vinyl"],
  trap: ["808", "hi-hats", "trap door", "ad-lib", "triplet"],
  drill: ["slide", "corner store", "block", "replay", "low-end"],
  conscious: ["headline", "morning bus", "rent check", "open mic", "streetlight"],
  melodic: ["autotune", "melody", "chorus swell", "late drive", "moonroof"],
  "battle-rap": ["punchline", "crowd", "callback", "countershot", "acapella"],
};

const HOOKS: Record<MoodId, (t: string) => string[]> = {
  hungry: (t) => [
    t + " — I'm hungry, I want the whole plate",
    "Been eating crumbs my whole life, now I don't wait",
    cap(t) + " is the only thing keeping me up",
    "Empty fridge, full pen, that's how I load up",
  ],
  confident: (t) => [
    t + ", and I move like I already won",
    "Walk in the room and the room goes quiet, son",
    cap(t) + " — say it once and it's done",
    "No back-up plan, the first plan is the one",
  ],
  dark: (t) => [
    t + ", and the streetlights don't blink",
    "Everything I love got a shadow in the drink",
    cap(t) + " sits with me at 3 a.m.",
    "Talk to the ceiling, the ceiling knows when",
  ],
  reflective: (t) => [
    t + ", been thinking on it late",
    "Counting what it cost and what it made",
    cap(t) + " — some things you don't speed past",
    "Write it down tonight so the feeling lasts",
  ],
  hype: (t) => [
    t + "! Jump with me, don't hold the wall",
    "Whole crowd lit, one take, no pause",
    cap(t) + " — turn it up, break the hall",
    "Sweat on the floor and we're still going raw",
  ],
};

const BAR_TEMPLATES: Record<StyleId, string[]> = {
  "boom-bap": [
    "Sunrise on the pavement, city still {R}",
    "Loop spinning steady while the record don't {R}",
    "Cardboard on the corner, moves crisp and {R}",
    "Every dollar earned is a promise that I {R}",
    "Boom bap in my walk, cadence sitting {R}",
    "Head down in the work but the pen don't {R}",
  ],
  trap: [
    "808 shaking glass, sub sitting {R}",
    "Hi-hats triple-talking, pockets never {R}",
    "Counted every cent, kept the math {R}",
    "Late nights turning quiet work to {R}",
    "Ad-libs on the hook, energy you can't {R}",
    "Trunk rattling slow through the lot at {R}",
  ],
  drill: [
    "Low-end crawling, whole block stays {R}",
    "Cold mornings posted where the replay don't {R}",
    "Slide through the verse, every syllable {R}",
    "Corner-store stories with the endings left {R}",
    "Ice on the beat, delivery colder, {R}",
    "Eyes on the exit, timing never {R}",
  ],
  conscious: [
    "Morning bus windows, headlines I can't {R}",
    "Rent check math at the kitchen table, {R}",
    "Streetlight lessons that the syllabus {R}",
    "Open mic truth with the safety off, {R}",
    "Saving every receipt of the pride I {R}",
    "Wrote my neighbourhood down so it can't {R}",
  ],
  melodic: [
    "Hummed it low till the beat carried it {R}",
    "Soft with the ache, still riding it {R}",
    "Every hook sings itself when the feeling {R}",
    "Turned a quiet night into a melody I {R}",
    "Sang the hard part pretty till it {R}",
    "Melody held what the words almost {R}",
  ],
  "battle-rap": [
    "Your best bar needs a map, mine reads {R}",
    "I eat topics like yours for a warm-up {R}",
    "Brought the counterattack before you {R}",
    "One round with me and your whole set {R}",
    "Punchlines heavy, every jab is {R}",
    "Crown stays where I left it, {R}",
  ],
};

const POCKETS: Record<StyleId, string> = {
  "boom-bap": "steady pocket",
  trap: "triplet-leaning pocket",
  drill: "sliding pocket",
  conscious: "even, conversational pocket",
  melodic: "off-beat swing, room between the phrases",
  "battle-rap": "on-beat punches, a stop before every jab",
};

const TITLE_SUFFIX = ["Grind", "Season", "Hours", "Tape", "Blueprint", "Call"];

function countSyllables(line: string): number {
  const words = line.toLowerCase().replace(/[^a-z' ]/g, " ").split(/\s+/).filter(Boolean);
  let n = 0;
  for (const w of words) {
    const groups = w
      .replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "")
      .match(/[aeiouy]{1,2}/g);
    n += Math.max(1, groups ? groups.length : 1);
  }
  return n;
}

function shortTopic(topic: string): string {
  const words = topicWords(topic).slice(0, 3);
  return words.length ? words.join(" ") : topic.trim().toLowerCase().slice(0, 24);
}

export function generateVerse(
  topic: string,
  style: StyleId,
  mood: MoodId,
  clean: boolean,
  seed?: number
): VerseResult {
  // Default seed is deterministic so the same topic, style and mood always
  // print the same verse (the homepage quotes one of those lines). Pass a
  // seed only when a later click should print a different take.
  let s =
    seed ??
    ((topic.length * 31 + style.length * 17 + mood.length * 13 + (clean ? 7 : 3)) || 1);
  const rand = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };

  let t = topic.trim().replace(/\s+/g, " ").toLowerCase().slice(0, 60);
  if (clean) t = cleanText(t).text;
  const anchor = shortTopic(t);
  const family = pickFamily(t, rand);
  const templates = BAR_TEMPLATES[style];
  const nouns = NOUNS[style];

  const bars: VerseResult["bars"] = [];
  const usedEnders: string[] = [];
  for (let i = 0; i < 16; i++) {
    const tpl = templates[(i + Math.floor(rand() * templates.length)) % templates.length];
    let ender = family.enders[Math.floor(rand() * family.enders.length)];
    if (usedEnders.slice(-2).includes(ender)) {
      ender = family.enders[(family.enders.indexOf(ender) + 3) % family.enders.length];
    }
    usedEnders.push(ender);
    let text = tpl.replace("{R}", ender);
    if (i % 5 === 2) {
      text = anchor + " — " + text;
    }
    if (i % 4 === 3) {
      // every fourth bar name-checks a detail from the topic's world
      const noun = nouns[Math.floor(rand() * nouns.length)];
      text = cap(noun) + " in the frame, " + text.charAt(0).toLowerCase() + text.slice(1);
    }
    if (clean) text = cleanText(text).text;
    bars.push({ text, syllables: countSyllables(text), rhyme: ender });
  }

  const hookLines = HOOKS[mood](anchor).map((l) => (clean ? cleanText(l).text : l));

  const tw = topicWords(t);
  const titleWords = tw.slice(0, 2).map(cap);
  const title =
    (titleWords.length ? titleWords.join(" ") : cap(anchor)) +
    " " +
    TITLE_SUFFIX[Math.floor(rand() * TITLE_SUFFIX.length)];

  const avg = bars.reduce((a, b) => a + b.syllables, 0) / bars.length;

  return {
    title,
    hook: hookLines,
    bars,
    readout: {
      syllablesPerBar: avg.toFixed(1) + " syllables/bar",
      pocket: POCKETS[style],
    },
    style,
    mood,
    clean,
    topic: t,
  };
}

export function verseToText(v: VerseResult): string {
  return [
    v.title,
    "",
    "Hook:",
    ...v.hook,
    "",
    "Verse:",
    ...v.bars.map((b, i) => i + 1 + ". " + b.text),
    "",
    "Read-out: " + v.readout.syllablesPerBar + " · " + v.readout.pocket,
  ].join("\n");
}
