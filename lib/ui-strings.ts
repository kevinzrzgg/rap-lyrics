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

/** Every string the site's code uses, in the primary language.
 * Keys are prefixed by the writer: vg — the verse generator tool. */
const primary = {
  vgTopicLabel: "Topic or a sentence",
  vgTopicPlaceholder: "grinding at a night job to fund my music",
  vgStyleLabel: "Style",
  vgMoodLabel: "Mood",
  vgCleanLabel: "Clean version (no profanity)",
  vgNotReady: "Add a topic",
  vgReady: "Generate lyrics",
  vgWorking: "Writing your bars",
  vgChipReady: "Ready",
  vgChipHook: "Hook",
  vgChipVerse: "Verse",
  vgChipReview: "Review",
  vgErrEmpty: "Add a topic first. One line is enough.",
  vgErrFix: "Add your topic and write the verse",
  vgCopyFailed: "Copy was blocked. Select your lyrics and copy them manually, or download the text.",
  vgDownloadFailed: "Couldn’t start the download. Try again or copy your lyrics.",
  vgReplace: "Use clean replacements",
  vgDetail: "Make it yours: swap in a specific place, object or time.",
  vgPatternNote: "Written by the built-in pattern writer. ",
  vgNoteOffline: "This browser is not running the lyric model, so the change note could not be applied. ",
  vgErrRetry: "Something interrupted the write. Your topic is still here.",
  vgErrRetryGo: "Try again",
  vgHookLabel: "Hook",
  vgVerseLabel: "Verse · 16 bars",
  vgEditAria: "Edit the verse bars, one bar per line",
  vgCopy: "Copy",
  vgCopied: "Copied",
  vgCopyAria: "Copy the verse",
  vgDownload: "Download .txt",
  vgDownloadAria: "Download the verse as a text file",
  vgNewVersion: "New version",
  vgNewAria: "Write a new version of the verse",
  vgEditToggle: "Edit bars",
  vgDoneEditing: "Done editing",
  vgExample: "Try an example",
  vgEx1: "Night shift",
  vgEx2: "Last train",
  vgEx3: "First battle",
  vgStop: "Stop",
  vgDownloading: "Downloading the writer to this browser",
  vgLoadEta: "about {sec} s left",
  vgLoadStep: "First run only, kept after",
  vgLoadFail: "The writer could not be downloaded. Check your connection and try again.",
  vgWritingLive: "Bars as they are written",
  vgFoldEdit: "Edit inputs",
  vgFoldHide: "Hide inputs",

  /* pr — the pricing page's own words. */
  prCtaPro: "Get Pro — $4.99 first month",
  prCtaStudio: "Get Studio — $21.02 a month",
  prCtaProYearly: "Get Pro yearly",
  prCtaStudioYearly: "Get Studio yearly — $249.99 a year",
  prCtaPack: "Get the Credit Pack — $3.99",
  prManage: "Manage or cancel your plan",
  prSoon: "The on-device verse is free today. Paid plans are billed by our payment provider, and you can cancel any time from \"Manage or cancel your plan\" above.",
  vgExampleCredit: "Examples written with this tool, free to use and adapt",
  vgWaitingLine: "Your title, hook and 16 bars land here, written on your own device.",
  vgCleanNote: "Some explicit words were replaced. Read before you record.",
  vgChangeLabel: "What should change?",
  vgChangePlaceholder: "e.g. more grit, name the corner store",
  vgChangeGo: "Rewrite it",
  vgChangeGoAria: "Rewrite the verse with this note",
  vgPrevLabel: "Previous version",
  vgBarCopyAria: "Copy this line",
  vgBarCopied: "Copied",
  vgBarEditAria: "Edit this line",
  vgEditHint: "Click any line to rewrite it on the spot, or copy it with ⧉.",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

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
  return { ...primary, ...own } as UiStrings;
}
