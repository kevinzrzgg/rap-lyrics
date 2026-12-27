import type { PageContent, PageTable, SiteConfig, Route } from "@/lib/content";
import { Section, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/RichText";
import PayCta from "@/components/site/PayCta";
import BillingToggle from "@/components/site/BillingToggle";
import OfferProof from "@/components/site/OfferProof";
import { uiStringsFor } from "@/lib/ui-strings";

import FactsTable from "@/components/site/FactsTable";

type PlanItem = { title: string; body: string; billing?: string; price?: string; priceWas?: string; priceNote?: string; featured?: boolean };

/** The paid control names its plan and the contract's price. Sales are not
 * open yet, so the control stays an honest coming-soon button (PayCta); the
 * price it states is the pricing contract's own number — the current
 * contract sells no intro price and no credit pack, so none is named. */
function planCtaLabel(plan: PlanItem, t: ReturnType<typeof uiStringsFor>): string {
  if (plan.title.startsWith("Pro yearly")) return t.prCtaProYearly;
  if (plan.title.startsWith("Studio yearly")) return t.prCtaStudioYearly;
  if (plan.title.startsWith("Studio")) return t.prCtaStudio;
  if (plan.title.startsWith("Credit Pack")) return t.prCtaPack;
  return t.prCtaPro;
}

/** The contract tier id this card's control buys — the checkout link must charge exactly this plan. */
function planCtaId(plan: PlanItem): string {
  if (plan.title.startsWith("Pro yearly")) return "pro-annual";
  if (plan.title.startsWith("Studio yearly")) return "studio-annual";
  if (plan.title.startsWith("Studio")) return "studio";
  if (plan.title.startsWith("Credit Pack")) return "pack";
  return "pro";
}

/**
 * /pricing/ — the owner's four tiers (offer decisions, owner's chat
 * 2026-12-25): Free on device, Pro monthly or yearly, Studio monthly or
 * yearly, and a one-off Credit Pack, behind one billing toggle (monthly
 * default; the once-billed cards show in both views). The price each card
 * shows is the contract's, with its billing period; there is no intro price.
 */
export default function PricingPage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  const plansSection = content.sections.find((s) => s.id === "plans");
  const t = uiStringsFor(config.language);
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
                          <PayCta plan={planCtaId(plan)} label={planCtaLabel(plan, t)} note={false} />
                        </>
                      )}
                    </article>
                  );
                })}
              </BillingToggle>
              <p className="plans-manage">
                <a className="link-quiet" href="/api/pay/portal" data-shipsite-billing-portal="true">
                  {t.prManage}
                </a>
              </p>
              <p className="plans-soon">{t.prSoon}</p>
            </>
          ) : null}
        </Section>
        {content.sections.map((section) => {
          if (section.id === "plans") return null;
          if (section.table) {
            return (
              <Section key={section.id} id={section.id} title={section.title} lead={section.body} band={section.id === "comparison"}>
                {(() => {
                  const table = section.table as PageTable & { lastCheckedAt?: string };
                  return (
                    <>
                      <FactsTable table={table} />
                      {table.lastCheckedAt ? (
                        <p className="table-checked">
                          Checked{" "}
                          <time dateTime={table.lastCheckedAt}>
                            {new Date(`${table.lastCheckedAt}T00:00:00Z`).toLocaleDateString("en-GB", {
                              day: "numeric",
                              month: "long",
                              year: "numeric",
                              timeZone: "UTC",
                            })}
                          </time>
                        </p>
                      ) : null}
                    </>
                  );
                })()}
              </Section>
            );
          }
          return <Section key={section.id} id={section.id} title={section.title} lead={section.body} />;
        })}
        {content.faq?.length ? (
          <Section id="faq" title="Pricing questions">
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
          id="start-free"
          title="Start on the free generator"
          line="Every plan rides on the same verse engine. Try it first, upgrade only when the cloud lane matters."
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
