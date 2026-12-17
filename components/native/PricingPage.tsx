import type { PageContent, SiteConfig, Route } from "@/lib/content";
import { Section, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/RichText";
import BillingToggle from "@/components/site/BillingToggle";
import OfferProof from "@/components/site/OfferProof";

type FactsTable = { caption?: string; columns: string[]; rows: { cells: string[] }[] };
type PlanItem = { title: string; body: string; billing?: string; price?: string; priceWas?: string; priceNote?: string; featured?: boolean };

/** The tier id the checkout charges for a card: it bills exactly the card's shown price (contract tier ids). */
function planTier(plan: PlanItem): string {
  if (plan.billing === "year") return "pro-annual";
  return plan.price === "$19.99" ? "studio" : "pro";
}

/** The card's CTA leads with the offer it buys (Pro/Studio family, shown price, period). */
function planOffer(plan: PlanItem): string {
  const family = plan.title.replace(/ (monthly|yearly)$/, "");
  return `Get ${family} — ${plan.price}${plan.billing === "year" ? "/year" : "/month"}`;
}

/** A facts table from the content: first column reads as row labels, every other cell carries its column's name for the phone restack. */
function FactsTableBlock({ table }: { table: FactsTable }) {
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
 * /pricing/ — the plans (Free, Pro monthly, Pro yearly, Studio monthly) behind
 * one billing toggle. Every paid card's CTA is its own checkout link
 * (data-shipsite-checkout): /api/pay/checkout charges exactly the price the
 * card shows, with the card's billing period.
 */
export default function PricingPage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  const plansSection = content.sections.find((s) => s.id === "plans");
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main">
        <Section id="plans" level={1} title={content.h1} lead={content.heroText}>
          {plansSection ? (
            <>
              <h2 className="plans-heading">{plansSection.title}</h2>
              <p className="plans-intro">{plansSection.body}</p>
              <BillingToggle>
                {(plansSection.items ?? []).map((raw) => {
                  const plan = raw as PlanItem;
                  const billingClass =
                    plan.billing === "year"
                      ? "plan-yearly"
                      : plan.billing === "month" && plan.price !== "$0"
                        ? "plan-monthly"
                        : "plan-once";
                  return (
                    <article key={plan.title} className={`sheet plan-card ${billingClass}${plan.featured ? " plan-featured" : ""}`}>
                      <h3>{plan.title}</h3>
                      {plan.price ? (
                        <p className="plan-price">
                          {plan.price}
                          {plan.priceWas ? <s className="plan-was">{plan.priceWas}</s> : null}
                        </p>
                      ) : null}
                      {plan.priceNote ? <p className="plan-terms">{plan.priceNote}</p> : null}
                      <RichText text={plan.body} />
                      {plan.title === "Free" ? (
                        <a className="btn btn-primary plan-cta" href="/">
                          Open the generator
                        </a>
                      ) : (
                        <>
                          {!plan.title.startsWith("Pro yearly") ? <OfferProof /> : null}
                          <a
                            className="btn btn-primary plan-cta"
                            href={`/api/pay/checkout?plan=${planTier(plan)}`}
                            data-shipsite-checkout
                            data-product={planTier(plan)}
                          >
                            {planOffer(plan)}
                          </a>
                        </>
                      )}
                    </article>
                  );
                })}
              </BillingToggle>
            </>
          ) : null}
        </Section>
        {content.sections.map((section) => {
          if (section.id === "plans") return null;
          if (section.table) {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body} band={section.id === "comparison"}>
                <FactsTableBlock table={section.table} />
              </Section>
            );
          }
          return <Section key={section.id} id={section.id} title={section.title} lead={section.body} />;
        })}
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
