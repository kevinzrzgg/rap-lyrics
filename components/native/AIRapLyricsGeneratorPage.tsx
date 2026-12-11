import type { PageContent, SiteConfig, Route } from "@/lib/content";
import { Section, Cards, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText, RichText } from "@/components/site/RichText";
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
            <Section key={section.id} id={section.id} title={section.title}>
              {section.body ? <p className="ss-lead lead"><InlineText text={section.body} /></p> : null}
              {section.id === "how-to-use" ? (
                <ol className="steps flow-steps">
                  {section.items.map((item) => (
                    <li key={item.title}>
                      <strong>{item.title}</strong> {renderCopy(item.body)}
                    </li>
                  ))}
                </ol>
              ) : (
                <Cards>
                  {section.items.map((item) => (
                    <article key={item.title} className="sheet">
                      <h3>{item.title}</h3>
                      <p>
                        {renderCopy(item.body)}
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

// Inline copy for card and step bodies: bold and links only, no wrapper
// element, so a <p> never sits inside another <p> (the HTML parser would
// close the outer one before hydration).
function renderCopy(value: string) {
  const chunks = String(value ?? "").split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return chunks.map((chunk, index) => {
    const bold = /^\*\*([^*]+)\*\*$/.exec(chunk);
    if (bold) return <strong key={index}>{bold[1]}</strong>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(chunk);
    if (!link) return chunk;
    const href = link[2];
    const external = href.startsWith("https://");
    return (
      <a key={index} href={href} data-prose-link="" {...(external ? { rel: "nofollow noopener", target: "_blank" } : {})}>
        {link[1]}
      </a>
    );
  });
}
