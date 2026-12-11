import type { PageContent, SiteConfig, Route } from "@/lib/content";
import { Section, Cards, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText, RichText } from "@/components/site/RichText";
import VerseGenerator from "./VerseGenerator";

// /clean-rap-lyrics/ — the same on-device verse engine as the home page,
// preset for clean output, with this page's own approved copy around it.
export default function CleanRapLyricsPage({
  content,
  config,
  route,
}: {
  content: PageContent;
  config: SiteConfig;
  route?: Route;
}) {
  const primaryCta = content.ctas.find((c) => c.primary) ?? content.ctas[0];
  const listSections = content.sections.filter((s) => s.items);
  const plainSections = content.sections.filter((s) => !s.items);
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main">
        <Section id="clean-hero" level={1} title={content.h1} lead={content.heroText}>
          {primaryCta ? (
            <div className="cta-row">
              <a className="btn btn-primary" href="#try-it">
                {primaryCta.label}
              </a>
            </div>
          ) : null}
        </Section>
        {plainSections.map((section) =>
          section.id === "try-it" ? (
            <Section key={section.id} id={section.id} title={section.title}>
              <RichText text={section.body ?? ""} />
              <div className="tool-frame" id="clean-generator" data-tool="rap-verse-generator" data-clean-preset="on">
                <VerseGenerator />
              </div>
            </Section>
          ) : (
            <Section key={section.id} id={section.id} title={section.title}>
              <RichText text={section.body ?? ""} />
            </Section>
          ),
        )}
        {listSections.map((section) => (
          <Section key={section.id} id={section.id} title={section.title}>
            {section.body ? <p className="ss-lead lead"><InlineText text={section.body} /></p> : null}
            {section.id === "how-it-works" ? (
              <ol className="steps flow-steps">
                {(section.items ?? []).map((item) => (
                  <li key={item.title}>
                    <strong>{item.title}</strong> {item.body}
                  </li>
                ))}
              </ol>
            ) : (
              <Cards>
                {(section.items ?? []).map((item) => (
                  <article key={item.title} className="sheet">
                    <h3>{item.title}</h3>
                    <p>{renderCopy(item.body)}</p>
                  </article>
                ))}
              </Cards>
            )}
          </Section>
        ))}
        {content.faq?.length ? (
          <Section id="faq" title="Clean rap lyrics questions">
            <dl className="faq">
              {content.faq.map((f) => (
                <div key={f.question} className="faq-item">
                  <dt>{f.question}</dt>
                  <dd>
                    <RichText text={f.answer} />
                  </dd>
                </div>
              ))}
            </dl>
          </Section>
        ) : null}
        <Closing
          id="clean-start"
          title={primaryCta?.label ?? "Write clean bars"}
          line="Same engine, same device, clean mode already on."
          action={
            <a className="btn btn-primary" href="#try-it">
              {primaryCta?.label ?? "Write clean bars"}
            </a>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}


function renderCopy(value: string) {
  const text = String(value ?? "");
  const chunks = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return chunks.map((chunk, index) => {
    const bold = /^\*\*([^*]+)\*\*$/.exec(chunk);
    if (bold) return <strong key={index}>{bold[1]}</strong>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(chunk);
    if (!link) return chunk;
    const label = link[1];
    const href = link[2];
    if (href.startsWith("https://")) {
      return <a key={index} href={href} data-prose-link="" rel="nofollow noopener" target="_blank">{label}</a>;
    }
    return <a key={index} href={href} data-prose-link="">{label}</a>;
  });
}
