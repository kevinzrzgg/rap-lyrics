import type { PageContent, SiteConfig, Route } from "@/lib/content";
import { Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/RichText";

type GuideTable = { caption?: string; columns: string[]; rows: { cells: string[] }[] };

/** A facts table from the content: first column reads as row labels, every other cell carries its column's name for the phone restack (same shape as /pricing/). */
function GuideTableBlock({ table }: { table: GuideTable }) {
  return (
    <div className="table-wrap">
      <table>
        {table.caption ? <caption>{table.caption}</caption> : null}
        <thead>
          <tr>{table.columns.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr>
        </thead>
        <tbody>
          {table.rows.map((r, i) => (
            <tr key={i}>
              {r.cells.map((c, j) =>
                j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j} data-label={table.columns[j] ?? ""}>{c}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Shared interior for the guide pages (/ai-lyric-music-video-generator-free/,
 * /ai-rap-lyrics-generator/, /freestyle-rap-generator/): a doc-style article
 * like /privacy/, plus facts tables, numbered step lists and a call to action
 * into the generator. Guide-only pages: they describe external free tools and
 * never claim this site renders video or music.
 */
export default function GuidePage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main">
        <Section id="guide" level={1} title={content.h1} lead={content.heroText} className="doc-head">
          {content.ctas?.length ? (
            <p className="guide-ctas">
              {content.ctas.map((cta) => (
                <a
                  key={cta.href}
                  className={cta.primary ? "btn btn-primary" : "btn"}
                  href={cta.href}
                >
                  {cta.label}
                </a>
              ))}
            </p>
          ) : null}
        </Section>
        <article className="doc-body">
          {content.sections.map((section) => (
            <Section key={section.id} id={section.id} title={section.title} className="doc-section">
              <RichText text={section.body} />
              {section.table ? <GuideTableBlock table={section.table} /> : null}
              {section.steps?.length ? (
                <ol className="doc-points doc-steps">
                  {section.steps.map((step) => (
                    <li key={step.title}>
                      <strong>{step.title}</strong>{" "}
                      <RichText text={step.body} />
                    </li>
                  ))}
                </ol>
              ) : null}
              {section.items?.length ? (
                <ul className="doc-points">
                  {section.items.map((item) => (
                    <li key={item.title}>
                      <strong>{item.title}</strong> {item.body}
                    </li>
                  ))}
                </ul>
              ) : null}
            </Section>
          ))}
          {content.faq?.length ? (
            <Section id="faq" title="Frequently asked questions">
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
