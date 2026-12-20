import type { PageContent, SiteConfig, Route } from "@/lib/content";
import { Section, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/RichText";
import PayCta from "@/components/site/PayCta";
import BillingToggle from "@/components/site/BillingToggle";
import OfferProof from "@/components/site/OfferProof";

type FactsTable = { caption?: string; columns: string[]; rows: { cells: string[] }[] };
type PlanItem = { title: string; body: string; billing?: string; price?: string; priceWas?: string; priceNote?: string; featured?: boolean };

/** Checkout per plan card (keys are the content card titles, kebab-cased): the contract tier id the Worker charges and the button label. The owner sets Pro's first month at exactly $2, renews at the regular $9.99/month. */
const CHECKOUT_LABELS: Record<string, { plan: string; label: string }> = {
  "pro-monthly": { plan: "pro", label: "Get Pro — $2 first month" },
  "pro-yearly": { plan: "pro-annual", label: "Get Pro yearly" },
  "studio-monthly": { plan: "studio", label: "Get Studio" },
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

/** The buying path, drawn in code: three numbered stages between the copy and the questions below. */
function BuyFlow({ steps }: { steps: { title: string; body: string }[] }) {
  return (
    <figure className="buy-flow">
      <ol>
        {steps.map((step, i) => (
          <li key={step.title} className="sheet">
            <span className="buy-flow-num" aria-hidden="true">
              {i + 1}
            </span>
            <span>
              <strong>{step.title}</strong> {step.body}
            </span>
          </li>
        ))}
      </ol>
    </figure>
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
                          <PayCta plan={CHECKOUT_LABELS[plan.title.toLowerCase().replace(/\s+/g, "-")].plan} label={CHECKOUT_LABELS[plan.title.toLowerCase().replace(/\s+/g, "-")].label} />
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
            <Section key={section.id} id={section.id} title={section.title} lead={section.body} band={section.id === "comparison"}>
              {section.steps ? <BuyFlow steps={section.steps} /> : null}
            </Section>
          );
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
