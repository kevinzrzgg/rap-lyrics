import type { PageContent, SiteConfig, Route } from "@/lib/content";
import { Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText, DocPointBody } from "@/components/site/RichText";
import FactsTableBlock, { type FactsTable } from "@/components/site/FactsTable";

export default function PrivacyPage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  const updated = content.description?.match(/\d{4}-\d{2}-\d{2}/)?.[0];
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main">
        <Section id="policy" level={1} title={content.h1} lead={content.heroText} className="doc-head">
          {updated ? (
            <p className="doc-meta">
              Last updated <time dateTime={updated}>{updated}</time>
            </p>
          ) : null}
        </Section>
        <article className="doc-body">
          {content.sections.map((section) => (
            <Section key={section.id} id={section.id} title={section.title} className="doc-section">
              <RichText text={section.body} />
              {section.table ? <FactsTableBlock table={section.table as FactsTable} /> : null}
              {section.items?.length ? (
                <dl className="doc-points">
                  {section.items.map((item) => (
                    <div key={item.title} className="doc-point">
                      <dt>{item.title}</dt>
                      <dd><DocPointBody body={item.body} /></dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </Section>
          ))}
          {content.faq?.length ? (
            <Section id="faq" title="Privacy questions">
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
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
