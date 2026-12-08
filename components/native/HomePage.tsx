import type { PageContent, SiteConfig, Route } from "@/lib/content";
import { Section, Cards, Points, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/RichText";
import VerseGenerator from "@/components/native/VerseGenerator";

/** A section lead that renders [text](href) links the way the page's body copy does, in the same lead paragraph. */
function LeadWithLinks({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
  return (
    <>
      {parts.map((part, i) => {
        const match = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
        if (!match) return part;
        return (
          <a key={i} href={match[2]}>
            {match[1]}
          </a>
        );
      })}
    </>
  );
}

export default function HomePage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  const generatorId = "generator";
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main">
        <Section id="hero" level={1} title={content.h1} lead={content.heroText} className="home-hero">
          <div className="tool-frame" id={generatorId} data-tool="rap-verse-generator">
            <VerseGenerator />
          </div>
        </Section>
        {content.sections.map((section) => {
          if (section.steps) {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body} band>
                <Points items={section.steps.map((s) => ({ key: s.title, title: s.title, text: s.body }))} ordered />
              </Section>
            );
          }
          if (section.items) {
            return (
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
            );
          }
          return (
            <Section key={section.id} id={section.id} title={section.title} lead={<LeadWithLinks text={section.body} />}>
              {section.table ? (
                <div className="table-wrap">
                  <table>
                    {section.table.caption ? <caption>{section.table.caption}</caption> : null}
                    <thead>
                      <tr>{section.table.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
                    </thead>
                    <tbody>
                      {section.table.rows.map((r, i) => (
                        <tr key={i}>{r.cells.map((c, j) => <td key={j}>{c}</td>)}</tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
              {section.image ? (
                <figure className="page-figure">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={section.image.src} alt={section.image.alt} loading="lazy" width={1200} height={800} />
                  <figcaption>
                    {section.image.caption}
                    {section.image.credit ? (
                      <>
                        {" "}
                        <a href={section.image.sourceUrl} rel="noopener">
                          {section.image.credit}
                        </a>
                      </>
                    ) : null}
                  </figcaption>
                </figure>
              ) : null}
            </Section>
          );
        })}
        {content.faq?.length ? (
          <Section id="faq" title="Questions people ask">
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
          id="write-now"
          title="Write a verse now"
          line="One line about your day is enough — the bars come back in seconds, and clean mode is already on."
          action={
            <a className="btn btn-primary" href={`#${generatorId}`}>
              Write a verse
            </a>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
