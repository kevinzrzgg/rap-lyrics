import type { PageContent, SiteConfig, Route } from "@/lib/content";
import { Section, Cards, Points, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText, RichText } from "@/components/site/RichText";
import VerseGenerator from "@/components/native/VerseGenerator";
import { uiStringsFor } from "@/lib/ui-strings";
import { generateVerse } from "@/lib/verse-engine";

const NIGHT_SHIFT_TOPIC = "grinding at a night job to fund my music";
const NIGHT_SHIFT_HOOK = generateVerse(NIGHT_SHIFT_TOPIC, "boom-bap", "hungry", true, 1).hook[0];

// The two figures the / comp draws beside their sections (site-config images
// manifest: route "/", sectionId how-it-works and limitations; dimensions
// measured from the shipped files).
const SECTION_FIGURES: Record<
  string,
  { src: string; alt: string; caption: string; credit: string; sourceUrl: string; width: number; height: number }
> = {
  "how-it-works": {
    src: "/images/cypher-session.jpg",
    alt: "A rapper performing into a microphone in a dark venue",
    caption: "",
    credit: "Zachary DeBottis via Pexels",
    sourceUrl: "https://www.pexels.com/photo/man-wearing-hoodie-while-performing-in-front-of-audience-3656773/",
    width: 867,
    height: 1300,
  },
  limitations: {
    src: "/images/hero-writer.png",
    alt: "A writer drafting bars in a notebook",
    caption: "Written on the machine you are using: your bars stay on your device.",
    credit: "cottonbro studio via Pexels",
    sourceUrl: "https://www.pexels.com/photo/person-writing-in-notebook-8626375/",
    width: 1880,
    height: 1253,
  },
};

function SectionFigure({ fig, eager }: { fig: (typeof SECTION_FIGURES)[string]; eager?: boolean }) {
  return (
    <figure className="page-figure">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={fig.src}
        alt={fig.alt}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        width={fig.width}
        height={fig.height}
      />
      <figcaption>
        {fig.caption ? `${fig.caption} ` : ""}
        <a href={fig.sourceUrl} rel="noopener">
          {fig.credit}
        </a>
      </figcaption>
    </figure>
  );
}

export default function HomePage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  const generatorId = "generator";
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
          const fig = SECTION_FIGURES[section.id];
          if (fig) {
            // The comp's split row: h2, lead and steps in the left column,
            // the section's photograph in the right one.
            return (
              <section key={section.id} id={section.id} className="ss-section ss-lines" aria-labelledby={`${section.id}-title`}>
                <div className="ss-container ss-cols">
                  <div>
                    <h2 id={`${section.id}-title`}>{section.title}</h2>
                    {section.body ? <p className="ss-lead lead"><InlineText text={section.body} /></p> : null}
                    {section.steps ? (
                      <Points items={section.steps.map((s) => ({ key: s.title, title: s.title, text: s.body }))} ordered />
                    ) : null}
                    {section.items ? (
                      <Points items={section.items.map((i) => ({ key: i.title, title: i.title, text: i.body }))} />
                    ) : null}
                  </div>
                  <SectionFigure fig={fig} eager={section.id === "how-it-works"} />
                </div>
              </section>
            );
          }
          if (section.id === "night-shift-prompt") {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body && !section.body.includes("](") ? section.body : undefined}>
                <p className="example-reuse">
                  <a href="#topic">{uiStringsFor(config.language).vgExample}</a>
                  {" "}loads this topic with Boom bap, Hungry and clean mode, then writes 16 bars and a hook.
                </p>
              </Section>
            );
          }
          if (section.id === "vague-to-scene") {
            const [vague, rewrite] = section.items ?? [];
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body && !section.body.includes("](") ? section.body : undefined}>
                <div className="ss-switcher rewrite-pair">
                  {vague ? (
                    <article className="ss-card">
                      <h3>{vague.title}</h3>
                      <RichText text={vague.body} />
                    </article>
                  ) : null}
                  {rewrite ? (
                    <article className="ss-card">
                      <h3>{rewrite.title}</h3>
                      <RichText text={rewrite.body} />
                    </article>
                  ) : null}
                </div>
              </Section>
            );
          }
          if (section.id === "hook-callback") {
            const hook = section.items?.[0];
            const answer = section.items?.[1];
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body && !section.body.includes("](") ? section.body : undefined}>
                {hook ? (
                  <blockquote className="hook-quote">
                    <p>{NIGHT_SHIFT_HOOK}</p>
                    <footer>{hook.title}</footer>
                  </blockquote>
                ) : null}
                {answer ? (
                  <p className="hook-answer">
                    <strong>{answer.title}. </strong>
                    <RichText text={answer.body} />
                  </p>
                ) : null}
              </Section>
            );
          }
          if (section.steps) {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body && !section.body.includes("](") ? section.body : undefined} band>
                <Points items={section.steps.map((s) => ({ key: s.title, title: s.title, text: s.body }))} ordered />
              </Section>
            );
          }
          if (section.items) {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body && !section.body.includes("](") ? section.body : undefined}>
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
            <Section key={section.id} id={section.id} title={section.title}>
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
              <p className="ss-lead lead"><InlineText text={section.body} /></p>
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
            <a className="btn btn-primary" href="#topic">
              Write a verse
            </a>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
