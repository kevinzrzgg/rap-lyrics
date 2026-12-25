import type { Route, SiteConfig } from "../../lib/site-config";
import type { ReactNode } from "react";

import type { PageContent } from "../../lib/content";
import { Section, Closing, Faq } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/RichText";

// The freestyle rap generator guide: the eight approved sections in order,
// the tool framing on top (the generator itself lives on the home page).
// Each reading section gets a figure drawn in code beside its prose — the
// bar map, the topic pairs, the verse→hook diagram, the group-read table and
// the does/doesn't table — so every screen has something the text points at.

function figureFor(sectionId: string): ReactNode {
  switch (sectionId) {
    case "answer":
      return (
        <div className="rap-flow" role="region" aria-label="The three steps from topic to saved lyrics">
          <div className="rap-flow-box">
            <strong>1 · Type it in</strong>
            Topic, style, mood
          </div>
          <div className="rap-flow-box">
            <strong>2 · Generate lyrics</strong>
            Verse and hook, on your device
          </div>
          <div className="rap-flow-box rap-flow-box--hook">
            <strong>3 · Edit bars</strong>
            Then copy or download the text file
          </div>
        </div>
      );
    case "example":
      return (
        <div className="rap-figure">
          <div className="ss-scroll">
            <table className="rap-table">
              <caption>The verse&rsquo;s four moves</caption>
              <thead>
                <tr>
                  <th scope="col">Bars</th>
                  <th scope="col">Move</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>01–04</td>
                  <td>Set the scene</td>
                </tr>
                <tr>
                  <td>05–08</td>
                  <td>Let something happen</td>
                </tr>
                <tr>
                  <td>09–12</td>
                  <td>Change the listener&rsquo;s picture</td>
                </tr>
                <tr>
                  <td>13–16</td>
                  <td>Bring it home</td>
                </tr>
                <tr>
                  <td>after 16</td>
                  <td>the hook comes back around</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      );
    case "topic":
      return (
        <div className="rap-figure">
          <div className="ss-scroll">
            <table className="rap-table">
              <caption>What each topic lets you picture</caption>
              <thead>
                <tr>
                  <th scope="col">Topic input</th>
                  <th scope="col">What it gives you</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>&ldquo;Success&rdquo;</td>
                  <td>Nothing to picture yet</td>
                </tr>
                <tr>
                  <td>&ldquo;Last train home&rdquo;</td>
                  <td>A clock on the story</td>
                </tr>
                <tr>
                  <td>&ldquo;First train home&rdquo;</td>
                  <td>Where was the night?</td>
                </tr>
                <tr>
                  <td>&ldquo;Closing the bakery before my first show&rdquo;</td>
                  <td>A place, a deadline and two sounds: a metal shutter and a crowd</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      );
    case "hook":
      return (
        <div className="rap-flow" role="region" aria-label="How the verse and the hook share the sixteen bars">
          <div className="rap-flow-box">
            <strong>Verse · bars 01–16</strong>
            New information each bar
          </div>
          <span className="rap-flow-link" aria-hidden="true">
            ↓ repeat after bar 16
          </span>
          <div className="rap-flow-box rap-flow-box--hook">
            <strong>Hook · the line they say with you</strong>
            &ldquo;Last train home, keep a light on low,&rdquo;
          </div>
        </div>
      );
    case "clean":
      return (
        <div className="rap-figure">
          <div className="ss-scroll">
            <table className="rap-table">
              <caption>Group read: four readers, four bars each</caption>
              <thead>
                <tr>
                  <th scope="col">Reader</th>
                  <th scope="col">Bars</th>
                  <th scope="col">Task</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>1</td>
                  <td>01–04</td>
                  <td>Swap one line for a detail from the trip, keeping the last sound</td>
                </tr>
                <tr>
                  <td>2</td>
                  <td>05–08</td>
                  <td>Same swap, next quarter</td>
                </tr>
                <tr>
                  <td>3</td>
                  <td>09–12</td>
                  <td>Same swap, next quarter</td>
                </tr>
                <tr>
                  <td>4</td>
                  <td>13–16</td>
                  <td>Same swap, last quarter</td>
                </tr>
                <tr>
                  <td>All</td>
                  <td>Hook</td>
                  <td>Check the edits together, then bring everyone in</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      );
    case "limits":
      return (
        <div className="rap-figure">
          <div className="ss-scroll">
            <table className="rap-table">
              <caption>What it does, and what it leaves to you</caption>
              <thead>
                <tr>
                  <th scope="col">It does</th>
                  <th scope="col">It doesn&rsquo;t</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Writes English lyrics from a topic</td>
                  <td>Make a backing track</td>
                </tr>
                <tr>
                  <td>Suggests a bar per line on screen</td>
                  <td>Listen to your voice</td>
                </tr>
                <tr>
                  <td>Edits bars, copies, downloads a text file</td>
                  <td>Record a performance</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      );
    default:
      return undefined;
  }
}

export default function FreestyleRapGeneratorPage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  const faqSection = content.sections.find((s) => s.id === "faq");
  const sections = content.sections.filter((s) => s.id !== "faq");
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main">
        <Section id="top" level={1} title={content.h1} lead={content.heroText} />
        <article>
          {sections.map((section) => (
            <Section key={section.id} id={section.id} title={section.title} aside={figureFor(section.id)}>
              <RichText text={section.body} />
            </Section>
          ))}
          {faqSection && content.faq?.length ? (
            <Section id="faq" title={faqSection.title}>
              <Faq
                items={content.faq.map((entry) => ({ question: entry.question, answer: <RichText text={entry.answer} /> }))}
              />
            </Section>
          ) : null}
        </article>
        <Closing
          id="use-it"
          title="Open the generator"
          line="The home page tool takes the same topic, style and mood this page walks through."
          action={
            <>
              <a className="btn btn-primary" href="/">
                Write your bars
              </a>
              <a className="link-quiet" href="/ai-rap-lyrics/">
                Want to see a full generated verse judged first? The AI rap lyrics guide marks a real 16-bar draft and rewrites its weak bars in place.
              </a>
              <a className="link-quiet" href="/ai-rap-lyrics-generator/">
                Rather write than drill? The AI rap lyrics generator turns one topic into a 16-bar verse with a hook, free on your device.
              </a>
              <a className="link-quiet" href="/rap-song-lyrics-generator/">
                Need a whole song? The rap song lyrics generator writes verses, hook and bridge from the same topic line.
              </a>
            </>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
