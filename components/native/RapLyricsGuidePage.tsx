import type { PageContent, SiteConfig, Route } from "@/lib/content";
import { Section, Points, Closing, Faq } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/RichText";
import { absoluteSiteUrl } from "@/lib/site-config";
import { mergeJsonLdGraph } from "@/lib/json-ld-graph";

/**
 * The /rap-lyrics/ guide: the approved copy (content/rap-lyrics.json) rendered
 * with the site's shared section components in the GuidePage family — the
 * direct answer first, the hand-off to the home generator once at the close
 * (the same block on mobile and desktop), and one JSON-LD graph via
 * lib/json-ld-graph.ts whose Article and FAQPage state exactly what the page
 * renders. Steps and items both map onto the shared Points list; the copy owns
 * the words, this file only lays them out.
 */
export default function RapLyricsGuidePage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  const pageUrl = absoluteSiteUrl(route?.canonical || route?.path || "/rap-lyrics/");
  const questions = (content.faq ?? []).map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: { "@type": "Answer", text: item.answer },
  }));
  const jsonLd = mergeJsonLdGraph([
    {
      "@type": "Article",
      headline: content.h1,
      ...(content.description ? { description: content.description } : {}),
      ...(config.ogImage && config.ogImage.startsWith("/") ? { image: absoluteSiteUrl(config.ogImage) } : {}),
      url: pageUrl,
      mainEntityOfPage: { "@type": "WebPage", "@id": pageUrl },
      inLanguage: config.language || "en",
    },
    ...(questions.length ? [{ "@type": "FAQPage", mainEntity: questions }] : []),
  ]);
  return (
    <>
      {jsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      ) : null}
      <SiteHeader config={config} route={route} />
      <main id="main">
        <Section id="guide" level={1} title={content.h1} lead={content.heroText} className="doc-head" />
        <article className="doc-body">
          {content.sections.map((section) => (
            <Section key={section.id} id={section.id} title={section.title} className="doc-section">
              <RichText text={section.body} />
              {section.steps?.length ? (
                <Points items={section.steps.map((step) => ({ key: step.title, title: step.title, text: step.body }))} />
              ) : null}
              {section.items?.length ? (
                <Points items={section.items.map((item) => ({ key: item.title, title: item.title, text: item.body }))} />
              ) : null}
            </Section>
          ))}
          {content.faq?.length ? (
            <Section id="faq" title="Common questions">
              <Faq items={content.faq.map((f) => ({ key: f.question, question: f.question, answer: f.answer }))} />
            </Section>
          ) : null}
        </article>
        <Closing
          id="start"
          title="Try your own scene"
          line="Open the generator, type the scene you picked, and press Generate lyrics — the verse comes back editable, hook included."
          action={
            <span className="closing-actions">
              {content.ctas.map((cta) => (
                <a key={cta.label} className={cta.primary ? "btn btn-primary" : "btn btn-ghost"} href={cta.href}>
                  {cta.label}
                </a>
              ))}
            </span>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
