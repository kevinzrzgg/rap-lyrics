import type { PageContent, SiteConfig, Route } from "@/lib/content";
import { Section, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText, DocPointBody } from "@/components/site/RichText";
import FactsTableBlock, { type FactsTable } from "@/components/site/FactsTable";

export default function TermsPage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  const updated = content.description?.match(/\d{4}-\d{2}-\d{2}/)?.[0];
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main">
        <Section id="terms" level={1} title={content.h1} lead={content.heroText} className="doc-head">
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
                <ul className="doc-points">
                  {section.items.map((item) => (
                    <li key={item.title}>
                      <strong>{item.title}</strong> <DocPointBody body={item.body} />
                    </li>
                  ))}
                </ul>
              ) : null}
            </Section>
          ))}
        </article>
        <Closing
          id="use-it"
          title="Use the generator"
          line="The terms above govern the site; the generator itself takes one line and returns sixteen bars."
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
