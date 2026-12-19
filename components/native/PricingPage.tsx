import type { PageContent, SiteConfig, Route } from "@/lib/content";
import { Section, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/RichText";
import BillingToggle from "@/components/site/BillingToggle";
import OfferProof from "@/components/site/OfferProof";

type FactsTable = { caption?: string; columns: string[]; rows: { cells: string[] }[] };
type PlanItem = { title: string; body: string; billing?: string; price?: string; priceWas?: string; priceNote?: string; featured?: boolean };

/**
 * Checkout control per plan card (keys are the content card titles). The tier
 * ids are the approved pricing contract's; the labels lead with the entry
 * offer. Pro monthly's first month is the owner's exact $2 and renews at the
 * regular $9.99/month — the card's body and the checkout charge agree.
 */
const CHECKOUT: Record<string, { tier: string; label: string }> = {
  "Pro monthly": { tier: "pro", label: "Get Pro — $2 first month" },
  "Pro yearly": { tier: "pro-annual", label: "Get Pro yearly — $89.99/year" },
  "Studio monthly": { tier: "studio", label: "Get Studio — $19.99/month" },
};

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
 * /pricing/ — four kinds of plan (Free, Pro, Studio, Credit Pack), Pro and
 * Studio with monthly and yearly cards behind one billing toggle. Free-first
 * launch: paid cards are honest "coming soon" controls, never checkout links;
 * the price each card shows is the contract's, with its billing period.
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
                          {CHECKOUT[plan.title] ? (
                            <a
                              className="btn btn-primary plan-cta"
                              href={`/api/pay/checkout?plan=${CHECKOUT[plan.title].tier}`}
                              data-shipsite-checkout
                              data-product={CHECKOUT[plan.title].tier}
                            >
                              {CHECKOUT[plan.title].label}
                            </a>
                          ) : (
                            <span className="plan-cta-soon">Coming soon</span>
                          )}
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
  return (
    <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
      {section.steps?.length ? (
        <ol className="buy-steps">
          {section.steps.map((s) => (
            <li key={s.title}>
              <strong>{s.title}</strong> <span>{s.body}</span>
            </li>
          ))}
        </ol>
      ) : null}
    </Section>
  );
        })}
        {content.faq?.length ? (
          <Section id="faq" title="Pricing questions">
            <dl className="faq" data-one-col="">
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
