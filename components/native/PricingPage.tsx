import type { PageContent, SiteConfig, Route } from "@/lib/content";
import { Section, Cards, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/RichText";
import PayCta from "@/components/site/PayCta";

const tierCtas: Record<string, { label: string }> = {
  Pro: { label: "Start Pro — $9.99/month" },
  "Pro yearly": { label: "Start Pro yearly" },
};

function bigPrice(body: string) {
  const m = body.match(/\$[\d.]+/);
  return m ? m[0] : null;
}

export default function PricingPage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  const primaryCta = content.ctas.find((c) => c.primary) ?? content.ctas[0];
  const tierSections = content.sections.filter((s): s is typeof s & { items: NonNullable<typeof s.items> } => !!s.items);
  const otherSections = content.sections.filter((s) => !s.items);
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main">
        <Section id="plans" level={1} title={content.h1} lead={content.heroText}>
          {primaryCta ? (
            <div className="cta-row">
              <PayCta className="btn btn-primary" label={primaryCta.label} />
            </div>
          ) : null}
        </Section>
        {tierSections.map((section) => (
          <Section key={section.id} id={section.id} title={section.title} lead={section.body} band>
            <Cards>
              {(section.items ?? []).map((item) => (
                <article
                  key={item.title}
                  className={item.title.includes("Recommended") ? "sheet plan-card plan-featured" : "sheet plan-card"}
                >
                  <h3>{item.title}</h3>
                  {bigPrice(item.body) ? <p className="plan-price">{bigPrice(item.body)}</p> : null}
                  <RichText text={item.body} />
                  {item.title === "Free" ? (
                    <a className="btn btn-primary plan-cta" href="/">
                      Open the generator
                    </a>
                  ) : tierCtas[item.title] ? (
                    <PayCta
                      className="btn btn-primary plan-cta"
                      label={tierCtas[item.title].label}
                    />
                  ) : null}
                </article>
              ))}
            </Cards>
          </Section>
        ))}
        {otherSections.map((section) => (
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
            {section.steps ? (
              <ol className="steps flow-steps">
                {section.steps.map((s) => (
                  <li key={s.title}>
                    <strong>{s.title}</strong> {s.body}
                  </li>
                ))}
              </ol>
            ) : null}
          </Section>
        ))}
        {content.faq?.length ? (
          <Section id="faq" title="Pricing questions">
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
          id="start-free"
          title="Start on the free generator"
          line="Every plan rides on the same verse engine — try it first, upgrade only when the cloud lane matters."
          action={
            <a className="btn btn-primary" href="/">
              Open the generator
            </a>
          }
        />
        <Section id="related" title="Keep practicing">
          <RichText text="Writing verses is one half of it — the [freestyle rap generator](/freestyle-rap-generator/) turns any topic into short practice bars to riff over between writing sessions." />
        </Section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
