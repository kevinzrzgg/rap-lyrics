// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.
// A new language is then a data change: add its entry below and its pages
// under /{code}/, and no component changes.

/** Every string the site's code uses, in the primary language. */
const primary = {
  // header / chrome
  navHome: "Rap Lyrics",
  navPricing: "Pricing",
  navContact: "Contact",
  navPrivacy: "Privacy",
  navTerms: "Terms",
  skipToContent: "Skip to content",
  footerQuestions: "Questions:",
  // rap verse console
  topicLabel: "What's the verse about?",
  topicPlaceholder: "comeback season",
  ideaChips: ["the block you grew up on", "Friday night lights", "busted skateboard"],
  ideaChipsLabel: "Tap an idea to fill the topic",
  exampleChipLabel: "Run the worked example",
  exampleTopic: "a poor couple who each give up their greatest treasure to buy the other a Christmas gift",
  exampleCredit: "Worked-example topic drawn from “The Gift of the Magi” by O. Henry, 1905 (public domain).",
  styleLabel: "Style",
  moodLabel: "Mood",
  lengthLabel: "Length",
  toneLabel: "Clean setting",
  write: "Write my verse",
  writeNotReady: "Tell us what your verse is about",
  hint: "Free, on your device, no sign-up. Your topic never leaves your browser.",
  stageLoading: "Reading your topic",
  stageVerse: "Writing bars",
  stageHook: "Writing the hook",
  stageDone: "Done",
  cancel: "Cancel",
  waitFree: "On your device (free)",
  waitPaid: "Pro in the cloud",
  hookLabel: "Hook",
  verseLabel: "Verse",
  editLabel: "Edit bars",
  editPlaceholder: "Edit your bars here",
  copy: "Copy",
  copied: "Copied",
  download: "Download .txt",
  another: "Another version",
  share: "Share link",
  sharing: "Sharing…",
  shareAgain: "Share link again",
  shareError: "Sharing failed — try again",
  emptyTopic: "Tell us what your verse is about",
  doctorTitle: "Bar Doctor",
  doctorIntro: "Paste your own bars to check syllable counts and rhyme sounds. Everything is analysed in your browser — nothing is sent anywhere.",
  doctorLabel: "Your bars, one line per bar",
  doctorPlaceholder: "I walk the block at night\nand write till the beat is right",
  doctorButton: "Check my bars",
  doctorExampleLabel: "Load a sample passage",
  doctorExampleText: "One dollar and eighty-seven cents. That was all. And sixty cents of it was in pennies. Pennies saved one and two at a time by bulldozing the grocer and the vegetable man and the butcher until one's cheeks burned with the silent imputation of parsimony that such close dealing implied. Three times Della counted it. One dollar and eighty-seven cents. And the next day would be Christmas. There was clearly nothing to do but flop down on the shabby little couch and howl.",
  doctorExampleCredit: "Sample passage from “The Gift of the Magi” by O. Henry, 1905 (public domain).",
  doctorEmpty: "Paste at least one line",
  doctorResultAria: "Bar analysis",
  proTitle: "Want the whole song in seconds?",
  proBullets: [
    "Full songs — verses, hook and bridge — written in the cloud in about 5 seconds",
    "400 generations a month",
    "No waiting: the cloud model does what your device estimates in ~40s",
  ],
  proTerms: "Pro $19/mo after your first month. Cancel anytime.",
} satisfies Record<string, string | readonly string[]>;

export type UiStrings = typeof primary;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own };
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
