import type { PageContent, SiteConfig, Route } from "@/lib/content";
import { Section, Faq, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/RichText";
import PayCta from "@/components/site/PayCta";
import PlanBillingViews from "@/components/site/PlanBillingViews";
import { uiStringsFor } from "@/lib/ui-strings";

type PlanItem = { title: string; body: string };

type PlanKind = "free" | "pro" | "studio" | "pack";

/** Which of the four kinds a card is, from the approved plan item's title. */
function planKind(title: string): PlanKind {
  const t = title.toLowerCase();
  if (t.startsWith("free")) return "free";
  if (t.startsWith("studio")) return "studio";
  if (t.includes("credit") || t.includes("pack")) return "pack";
  return "pro";
}

/**
 * /pricing/ — the contract's four plans side by side: Free on device, Pro and
 * Studio each with their own monthly/yearly view, and the one-time credit
 * pack. The large figure is what checkout charges for the view the visitor
 * picked (backend/routes/pay.mjs PRICES: pro $8 a month, pro-annual $80 a
 * year shown as its monthly equivalent, pack $3.99 once). Studio is
 * displayed, not sold: the pricing contract gives it no checkout, so its
 * control stays honestly disabled.
 */
export default function PricingPage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  const plansSection = content.sections.find((s) => s.id === "plans");
  const t = uiStringsFor(config.language);
  const billingLabels = { group: t.prPeriodGroup, month: t.prPeriodMonth, year: t.prPeriodYear };
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main">
        <Section id="plans" level={1} title={content.h1} lead={content.heroText}>
          {plansSection ? (
            <>
              <h2 className="plans-heading">{plansSection.title}</h2>
              <p className="plans-intro">{plansSection.body}</p>
              <div className="plans-grid">
                {(plansSection.items ?? []).map((raw) => {
                  const item = raw as PlanItem;
                  const kind = planKind(item.title);
                  if (kind === "free") {
                    return (
                      <article key={item.title} className="sheet plan-card plan-free">
                        <h3>{item.title}</h3>
                        <p className="plan-price">
                          <span className="plan-figure">$0</span>
                          <span className="plan-unit">unlimited</span>
                        </p>
                        <RichText text={item.body} />
                        <a className="btn btn-quiet plan-cta" href="/">
                          Open the generator
                        </a>
                      </article>
                    );
                  }
                  if (kind === "pro") {
                    return (
                      <article key={item.title} className="sheet plan-card plan-featured">
                        <h3>{item.title}</h3>
                        <PlanBillingViews
                          labels={billingLabels}
                          monthly={
                            <>
                              <p className="plan-price">
                                <span className="plan-figure">$8</span>
                                <span className="plan-unit">/month</span>
                              </p>
                              <p className="plan-terms">Billed monthly</p>
                              <PayCta plan="pro" label="Get Pro monthly" note={false} />
                            </>
                          }
                          yearly={
                            <>
                              <p className="plan-price">
                                <span className="plan-figure">$6.67</span>
                                <span className="plan-unit">/month</span>
                              </p>
                              <p className="plan-terms">Billed $80 yearly, save 17%</p>
                              <PayCta plan="pro-annual" label="Get Pro yearly" note={false} />
                            </>
                          }
                        />
                        <RichText text={item.body} />
                      </article>
                    );
                  }
                  if (kind === "studio") {
                    return (
                      <article key={item.title} className="sheet plan-card">
                        <h3>{item.title}</h3>
                        <PlanBillingViews
                          labels={billingLabels}
                          monthly={
                            <>
                              <p className="plan-terms">Billed monthly</p>
                              <button type="button" className="btn plan-cta plan-cta-soon" disabled>
                                Get Studio monthly
                              </button>
                            </>
                          }
                          yearly={
                            <>
                              <p className="plan-terms">Billed yearly</p>
                              <button type="button" className="btn plan-cta plan-cta-soon" disabled>
                                Get Studio yearly
                              </button>
                            </>
                          }
                        />
                        <RichText text={item.body} />
                      </article>
                    );
                  }
                  return (
                    <article key={item.title} className="sheet plan-card">
                      <h3>{item.title}</h3>
                      <p className="plan-price">
                        <span className="plan-figure">$3.99</span>
                        <span className="plan-unit">once</span>
                      </p>
                      <p className="plan-terms">140 cloud generations, never expire, no renewal</p>
                      <PayCta plan="pack" label="Buy the credit pack" note={false} />
                      <RichText text={item.body} />
                    </article>
                  );
                })}
              </div>
              <p className="plans-manage">
                <a className="link-quiet" href="/api/pay/portal" data-shipsite-billing-portal="true">
                  {t.prManage}
                </a>
              </p>
            </>
          ) : null}
        </Section>
        {content.sections.map((section) => {
          if (section.id === "plans") return null;
          if (section.table) {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body} band={section.id === "comparison"}>
                <div className="table-wrap">
                  <table>
                    {section.table.caption ? <caption>{section.table.caption}</caption> : null}
                    <thead>
                      <tr>{section.table.columns.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr>
                    </thead>
                    <tbody>
                      {section.table.rows.map((r, i) => (
                        <tr key={i}>
                          {r.cells.map((c, j) =>
                            j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j} data-label={section.table?.columns[j] ?? ""}>{c}</td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {section.table.lastCheckedAt ? (
                  <p className="table-checked">
                    Checked{" "}
                    <time dateTime={section.table.lastCheckedAt}>
                      {new Date(`${section.table.lastCheckedAt}T00:00:00Z`).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                        timeZone: "UTC",
                      })}
                    </time>
                  </p>
                ) : null}
              </Section>
            );
          }
          // The short verified trust note between the table and the questions;
          // the questions section below keeps the page's #faq anchor.
          return <Section key={section.id} id={section.id === "faq" ? "payments" : section.id} title={section.title} lead={section.body} />;
        })}
        {content.faq?.length ? (
          <Section id="faq" title="Pricing questions">
            <Faq
              items={content.faq.map((entry) => ({
                question: entry.question,
                answer: <RichText text={entry.answer} />,
              }))}
            />
          </Section>
        ) : null}
        <Closing
          id="start-free"
          title="Start on the free generator"
          line="Every plan rides on the same verse engine. Try it first, then open the cloud lane only when a full song matters."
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
