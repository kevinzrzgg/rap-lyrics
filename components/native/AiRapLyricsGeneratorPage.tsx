import type { PageContent, SiteConfig, Route } from "@/lib/content";

import { Section, Cards, Closing, Faq } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/RichText";
import VerseGenerator from "@/components/native/VerseGenerator";
import { uiStringsFor } from "@/lib/ui-strings";

// The landing variant for "ai rap lyrics generator": it routes that exact
// search into the home generator (the same VerseGenerator, variant "verse")
// and renders the page's own copy around it. No new tool, no new look.
export default function AiRapLyricsGeneratorPage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  const generatorId = "generator";
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main">
        <Section id="top" level={1} title={content.h1} lead={content.heroText} />
        {content.sections.map((section) => {
          // The "tool" section is where the working generator sits, so the
          // copy's "just below" and "the input above" both hold.
          if (section.id === "tool") {
            return (
              <Section key={section.id} id={section.id} title={section.title}>
                <RichText text={section.body} />
                <div className="tool-frame" id={generatorId} data-tool="rap-verse-generator">
                  <VerseGenerator t={uiStringsFor(config.language)} />
                </div>
              </Section>
            );
          }
          if (section.items) {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
                <Cards>
                  {section.items.map((item) => (
                    <article key={item.title} className="sheet style-card">
                      <h3>{item.title}</h3>
                      <RichText text={item.body} />
                    </article>
                  ))}
                </Cards>
              </Section>
            );
          }
          return (
            <Section key={section.id} id={section.id} title={section.title}>
              <RichText text={section.body} />
            </Section>
          );
        })}
        {content.faq?.length ? (
          <Section id="faq" title="Questions people ask">
            <Faq
              items={content.faq.map((entry) => ({ question: entry.question, answer: <RichText text={entry.answer} /> }))}
            />
          </Section>
        ) : null}
        <Closing
          id="write-now"
          title="Write your verse now"
          action={
            <a className="btn btn-primary" href={`#${generatorId}`}>
              Generate lyrics
            </a>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
