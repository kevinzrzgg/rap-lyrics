import type { PageContent, SiteConfig, Route } from "@/lib/content";
import { Section, Cards, Faq, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText, RichText } from "@/components/site/RichText";
import VerseGenerator from "@/components/native/VerseGenerator";
import { uiStringsFor } from "@/lib/ui-strings";

// The full-song page carries the same on-device writer as the home page (the
// plan's tool spec is write-bars, the same writing desk): the free path
// writes one verse with a hook — the verse, hook and bridge split below is
// what the paid cloud model writes, which is what the page's copy explains.
export default function RapSongLyricsGeneratorPage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  const toolId = "tool";
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main">
        <Section id="top" level={1} title={content.h1} className="home-hero">
          <div className="tool-frame" id={toolId} data-tool="rap-verse-generator">
            <VerseGenerator t={uiStringsFor(config.language)} />
          </div>
          <p className="home-intro">
            <InlineText text={content.heroText} />
          </p>
          {content.ctas?.length ? (
            <p className="tool-ctas">
              {content.ctas.map((cta) => (
                <a key={cta.label} href={cta.href} className="link-quiet">
                  {cta.label}
                </a>
              ))}
            </p>
          ) : null}
        </Section>
        {content.sections.map((section) => {
          const bodyHasLinks = Boolean(section.body && section.body.includes("]("));
          return (
            <Section
              key={section.id}
              id={section.id}
              title={section.title}
              lead={section.body && !bodyHasLinks ? section.body : undefined}
              band={section.id === "structure"}
            >
              {bodyHasLinks ? <RichText text={section.body ?? ""} /> : null}
              {section.items?.length ? (
                <Cards>
                  {section.items.map((item) => (
                    <article key={item.title} className="sheet style-card">
                      <h3>{item.title}</h3>
                      <RichText text={item.body} />
                    </article>
                  ))}
                </Cards>
              ) : null}
            </Section>
          );
        })}
        {content.faq?.length ? (
          <Section id="faq" title="Questions people ask">
            <Faq
              items={content.faq.map((entry) => ({
                question: entry.question,
                answer: <RichText text={entry.answer} />,
              }))}
            />
          </Section>
        ) : null}
        <Closing
          id="write-now"
          title="Write your verse now"
          line="One line about your day is enough. The verse and hook come back in seconds, on your own device."
          action={
            <a className="btn btn-primary" href={`#${toolId}`}>
              Generate rap lyrics
            </a>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
