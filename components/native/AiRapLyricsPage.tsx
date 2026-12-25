import type { ReactNode } from "react";

import type { PageContent, Route, SiteConfig } from "../../lib/content";
import { Section, Cards, Faq } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/RichText";

// The AI rap lyrics guide: the six approved sections in order — the raw
// 16-bar verse, the marked critique cards, the before/after rewrite cards,
// the generator hand-off (its primary CTA sits right under the section whose
// copy says "the button below"), and the expectations — with the two FAQs.
// Words come straight from content/ai-rap-lyrics.json; nothing is reworded.

export default function AiRapLyricsPage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  const faqSection = content.sections.find((s) => s.id === "faq");
  const sections = content.sections.filter((s) => s.id !== "faq");
  const primaryCta = content.ctas.find((c) => c.primary) ?? content.ctas[0];
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main">
        <Section id="top" level={1} title={content.h1} lead={content.heroText} />
        <article>
          {sections.map((section) =>
            section.items?.length ? (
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
            ) : (
              <Section key={section.id} id={section.id} title={section.title}>
                <RichText text={section.body} />
                {section.id === "regenerate" && primaryCta ? (
                  <p className="ss-closing-action">
                    <a className="btn btn-primary" href={primaryCta.href}>
                      {primaryCta.label}
                    </a>
                    <a className="link-quiet" href="/ai-rap-lyrics-generator/">
                      Ready for your own bars instead of this worked example? The AI rap lyrics generator writes a 16-bar verse with a hook from your topic, free on your device.
                    </a>
                  </p>
                ) : null}
              </Section>
            ) as ReactNode
          )}
          {content.faq?.length ? (
            <Section id="faq" title={faqSection?.title ?? "Questions people ask"}>
              <Faq
                items={content.faq.map((entry) => ({ question: entry.question, answer: <RichText text={entry.answer} /> }))}
              />
            </Section>
          ) : null}
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
