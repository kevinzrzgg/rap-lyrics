import type { PageContent, Route, SiteConfig } from "@/lib/content";
import { Section, Points, Cards } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/RichText";
import FreestyleGenerator from "./FreestyleGenerator";

// The freestyle practice page: the site's content-page family (same header,
// footer, sections and cards as /pricing/ and the home page) around the site's
// own verse engine given this page's short-bar output. Copy renders verbatim
// from content/freestyle-rap-generator.json.

export default function FreestylePage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  const cta = content.ctas[0];
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main">
        <Section id="generator" level={1} title={content.h1} lead={content.heroText} className="tool-hero">
          <div className="tool-frame" id="generator-tool">
            <FreestyleGenerator />
          </div>
        </Section>
        {content.sections.map((section) => {
          if (section.id === "how-it-works") {
            return (
              <Section key={section.id} id={section.id} title={section.title}>
                <RichText text={section.body} />
                {section.items ? (
                  <Points ordered items={section.items.map((item) => ({ key: item.title, title: item.title, text: item.body }))} />
                ) : null}
              </Section>
            );
          }
          if (section.id === "example-bars") {
            return (
              <Section key={section.id} id={section.id} title={section.title}>
                <RichText text={section.body} />
                {section.items ? (
                  <Cards>
                    {section.items.map((item) => (
                      <div className="sheet" key={item.title}>
                        <h3 className="sheet-title">{item.title}</h3>
                        <p className="bars-example">{item.body}</p>
                      </div>
                    ))}
                  </Cards>
                ) : null}
              </Section>
            );
          }
          if (section.id === "start") {
            return (
              <Section key={section.id} id={section.id} title={section.title} band>
                <RichText text={section.body} />
                {cta ? (
                  <div className="ss-closing-action">
                    <a className="btn-primary" href="#generator-tool">{cta.label}</a>
                  </div>
                ) : null}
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
          <Section id="faq" title="Freestyle questions">
            <dl className="faq">
              {content.faq.map((item) => (
                <div key={item.question} className="faq-item">
                  <dt>{item.question}</dt>
                  <dd>{item.answer}</dd>
                </div>
              ))}
            </dl>
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
