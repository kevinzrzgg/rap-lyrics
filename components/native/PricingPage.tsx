import type { PageContent, SiteConfig, Route } from "@/lib/content";
import { Section, Cards, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/RichText";
import PayCta from "@/components/site/PayCta";

function checkoutHref(cta: { href: string; action?: string; product?: string }) {
  return cta.action === "checkout" && cta.product ? `/api/pay/checkout?plan=${cta.product}` : cta.href;
}

const tierCtas: Record<string, { label: string; href: string; checkout?: boolean; product?: string }> = {
  Free: { label: "Open the generator", href: "/" },
  Pro: { label: "Start Pro — $9.99/month", href: "/api/pay/checkout?plan=pro", checkout: true, product: "pro" },
  "Pro yearly": { label: "Start Pro yearly", href: "/api/pay/checkout?plan=pro-annual", checkout: true, product: "pro-annual" },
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
              <PayCta
                className="btn btn-primary"
                label={primaryCta.label}
                href={checkoutHref(primaryCta)}
                product={primaryCta.action === "checkout" ? primaryCta.product : undefined}
              />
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
                  {tierCtas[item.title] ? (
                    tierCtas[item.title].checkout ? (
                      <PayCta
                        className="btn btn-primary plan-cta"
                        label={tierCtas[item.title].label}
                        href={tierCtas[item.title].href}
                        product={tierCtas[item.title].product}
                      />
                    ) : (
                      <a className="btn btn-primary plan-cta" href={tierCtas[item.title].href}>
                        {tierCtas[item.title].label}
                      </a>
                    )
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
      </main>
      <SiteFooter config={config} />
    </>
  );
}
