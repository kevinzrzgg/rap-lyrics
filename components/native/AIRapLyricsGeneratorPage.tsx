import type { PageContent, SiteConfig, Route } from "@/lib/content";
import { Section, Cards, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/RichText";
import VerseGenerator from "./VerseGenerator";

// /ai-rap-lyrics-generator/ — the same on-device verse engine as the home
// page under the "ai rap lyrics generator" search need, with this page's own
// approved copy around it.
export default function AIRapLyricsGeneratorPage({
  content,
  config,
  route,
}: {
  content: PageContent;
  config: SiteConfig;
  route?: Route;
}) {
  const primaryCta = content.ctas.find((c) => c.primary) ?? content.ctas[0];
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main">
        <Section id="ai-generator-hero" level={1} title={content.h1} lead={content.heroText}>
          {primaryCta ? (
            <div className="cta-row">
              <a className="btn btn-primary" href="#try-it">
                {primaryCta.label}
              </a>
            </div>
          ) : null}
        </Section>
        <Section id="try-it">
          <div className="tool-frame" id="ai-rap-generator" data-tool="rap-verse-generator">
            <VerseGenerator />
          </div>
        </Section>
        {content.sections.map((section) =>
          section.items ? (
            <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
              {section.id === "how-to-use" ? (
                <ol className="steps flow-steps">
                  {section.items.map((item) => (
                    <li key={item.title}>
                      <strong>{item.title}</strong> <RichText text={item.body} />
                    </li>
                  ))}
                </ol>
              ) : (
                <Cards>
                  {section.items.map((item) => (
                    <article key={item.title} className="sheet">
                      <h3>{item.title}</h3>
                      <p>
                        <RichText text={item.body} />
                      </p>
                    </article>
                  ))}
                </Cards>
              )}
            </Section>
          ) : (
            <Section key={section.id} id={section.id} title={section.title}>
              <RichText text={section.body ?? ""} />
            </Section>
          ),
        )}
        <Closing
          id="ai-generator-start"
          title={primaryCta?.label ?? "Generate rap lyrics"}
          line="Type a topic, pick a style and mood, and edit the verse into your own bars — free, on your device."
          action={
            <a className="btn btn-primary" href="#try-it">
              {primaryCta?.label ?? "Generate rap lyrics"}
            </a>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
