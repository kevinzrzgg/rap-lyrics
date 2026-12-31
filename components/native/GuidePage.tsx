import type { PageContent, SiteConfig, Route } from "@/lib/content";
import { Section, Points, Closing, Faq } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/RichText";

/** A guide page: its sections from content/*.json, an FAQ and a hand-off to the generator. */
export default function GuidePage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  const start = content.sections.find((s) => s.id === "start");
  const sections = content.sections.filter((s) => s.id !== "start");
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main">
        <Section id="guide" level={1} title={content.h1} lead={content.heroText} className="doc-head" />
        <article className="doc-body">
          {sections.map((section) => (
            <Section key={section.id} id={section.id} title={section.title} className="doc-section">
              <RichText text={section.body} />
              {section.items?.length ? (
                <Points items={section.items.map((i) => ({ key: i.title, title: i.title, text: i.body }))} />
              ) : null}
            </Section>
          ))}
          {content.faq?.length ? (
            <Section id="faq" title="Questions about the generator">
              <Faq items={content.faq.map((f) => ({ key: f.question, question: f.question, answer: f.answer }))} />
            </Section>
          ) : null}
        </article>
        <Closing
          id="start"
          title={start?.title ?? "Try your own topic"}
          line={start?.body}
          action={
            <a className="btn btn-primary" href="/">
              Open the generator
            </a>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
