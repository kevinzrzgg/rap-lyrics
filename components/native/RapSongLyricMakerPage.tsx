import type { PageContent, SiteConfig, Route } from "@/lib/content";
import { Section, Points, Closing, Faq } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/RichText";

/**
 * Guide page in the /rap-lyrics-generator/ family: the approved content
 * (content/rap-song-lyric-maker.json) rendered with the site's shared
 * section components, hero text once in main prose, the closing hand-off
 * once at the end under its stable id.
 */
export default function RapSongLyricMakerPage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main">
        <Section id="guide" level={1} title={content.h1} lead={content.heroText} className="doc-head" />
        <article className="doc-body">
          {content.sections.map((section) => (
            <Section key={section.id} id={section.id} title={section.title} className="doc-section">
              <RichText text={section.body} />
              {section.items?.length ? (
                <Points items={section.items.map((i) => ({ key: i.title, title: i.title, text: i.body }))} />
              ) : null}
            </Section>
          ))}
          {content.faq?.length ? (
            <Section id="faq" title="Questions about the song maker">
              <Faq items={content.faq.map((f) => ({ key: f.question, question: f.question, answer: f.answer }))} />
            </Section>
          ) : null}
        </article>
        <Closing
          id="start"
          title="Build your first song"
          line="Open the generator with your one idea, keep the opening verse and its hook, and chain every verse after it."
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
