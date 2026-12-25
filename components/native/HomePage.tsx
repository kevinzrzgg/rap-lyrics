import type { PageContent, SiteConfig, Route } from "@/lib/content";
import { Section, Cards, Points, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText, RichText } from "@/components/site/RichText";
import VerseGenerator from "@/components/native/VerseGenerator";
import { uiStringsFor } from "@/lib/ui-strings";

// The how-it-works photograph renders inside its own section (the release gate
// anchors every frozen section id to the element that holds it), at column
// width, one caption and its source link.
// Dimensions from public/images/vision-manifest.json (867 x 1300).

/**
 * / — the approved comp: one tool title above the writing desk and nothing
 * else; the verse sheet unfolds under the button. Below the tool the page
 * answers the visitor's questions in order (how it works, examples, limits,
 * the desk photograph, questions), and ends on the tool's own verb, a link
 * back to the tool.
 */
export default function HomePage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  // The frozen CTA "Write a verse" points at /#tool, so the desk carries #tool.
  const generatorId = "tool";
  const faqSection = content.sections.find((s) => s.id === "faq");
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main">
        <Section id="hero" level={1} title={content.h1} className="home-hero">
          <div className="tool-frame" id={generatorId} data-tool="rap-verse-generator">
            <VerseGenerator t={uiStringsFor(config.language)} />
          </div>
          <p className="home-intro"><InlineText text={content.heroText} /></p>
        </Section>
        {content.sections.map((section) => {
          if (section.id === "faq") return null; // the Q&A below carries this section's copy
          if (section.steps) {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body} band>
                <Points items={section.steps.map((s) => ({ key: s.title, title: s.title, text: s.body }))} ordered />
                {section.image ? (
                  <figure className="page-figure">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={section.image.src} alt={section.image.alt} loading="lazy" width={867} height={1300} />
                    <figcaption>
                      {section.image.caption ? `${section.image.caption} ` : ""}
                      <a href={section.image.sourceUrl} rel="noopener">
                        {section.image.credit}
                      </a>
                    </figcaption>
                  </figure>
                ) : null}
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
            <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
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
            </Section>
          );
        })}
        {content.faq?.length ? (
          <Section id="faq" title={faqSection?.title} lead={faqSection?.body}>
            <div className="ss-scroll">
              <table className="question-table" aria-labelledby="faq-title">
                <tbody>
                  {content.faq.map((f) => (
                    <tr key={f.question}>
                      <th scope="row">{f.question}</th>
                      <td><RichText text={f.answer} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        ) : null}
        <Closing
          id="write-now"
          title="Write a verse now"
          line="One line about your day is enough. The bars come back in seconds."
          action={
            <a className="btn btn-primary" href={`#${generatorId}`}>
              Generate rap lyrics
            </a>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
