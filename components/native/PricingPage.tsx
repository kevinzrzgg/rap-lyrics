// Pricing: a conventional, scannable pricing page — plans side by side, the
// comparison table, billing questions, trust. The entry offer (Pro monthly,
// the contract's cheapest paid tier) leads; each paid plan's call to action
// goes straight to its own checkout, never to a "coming soon" line.
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { renderCopy } from "@/lib/render-copy";
import type { NativeRouteProps } from "@/components/native/registry";

// One CTA per plan card; both paid tiers go straight to their own checkout.
const PLAN_CTAS = [
  { label: "Start writing free", href: "/", price: "Free", checkout: "" },
  {
    label: "Get Pro monthly",
    href: "/api/pay/checkout?plan=pro-monthly",
    price: "$9.99/mo",
    checkout: "pro-monthly",
  },
  {
    label: "Get Pro annual",
    href: "/api/pay/checkout?plan=pro-annual",
    price: "$89.99/yr — about $7.50/mo",
    checkout: "pro-annual",
  },
];

type PlanItem = { title: string; body: string };
type Section = {
  id: string;
  title: string;
  body?: string;
  items?: PlanItem[];
  table?: {
    caption: string;
    columns: string[];
    rows: { cells: string[] }[];
    lastCheckedAt?: string;
  };
};

export default function PricingPage({ route, content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as Section[];
  const plans = sections.find((s) => s.id === "plans");
  const comparison = sections.find((s) => s.id === "comparison");
  const faqSection = sections.find((s) => s.id === "faq");
  const trust = sections.find((s) => s.id === "trust");
  const rest = sections.filter(
    (s) => !["plans", "comparison", "faq", "trust"].includes(s.id),
  );
  const faqs = (content as { faq?: { question: string; answer: string }[] }).faq ?? [];

  return (
    <>
      <SiteHeader config={config} currentPath={route} />
      <main id="main" className="page-pricing">
        <div className="wrap">
          <header className="page-head">
            <h1>{content.h1}</h1>
            <p className="lede">{renderCopy(content.heroText)}</p>
            <div className="pricing-ctas">
              <a
                className="btn btn-primary"
                href="/api/pay/checkout?plan=pro-monthly"
                data-shipsite-checkout
                data-product="pro-monthly"
              >
                Get Pro — $9.99/mo
              </a>
              <a className="btn btn-secondary" href="/">
                Start writing free
              </a>
            </div>
          </header>

          {plans ? (
            <section id={plans.id} className="plans-row" aria-labelledby={`${plans.id}-h`}>
              <h2 id={`${plans.id}-h`}>{plans.title}</h2>
              {plans.body ? <p className="section-lede">{plans.body}</p> : null}
              <div className="plan-cards">
                {(plans.items ?? []).map((item, i) => {
                  const cta = PLAN_CTAS[i];
                  return (
                    <article key={item.title} className={i === 1 ? "plan-card plan-featured" : "plan-card"}>
                      <h3>{item.title}</h3>
                      {cta ? <p className="plan-price">{cta.price}</p> : null}
                      <p>{renderCopy(item.body)}</p>
                      {cta ? (
                        cta.checkout ? (
                          <a
                            className="btn btn-secondary plan-cta"
                            href={cta.href}
                            data-shipsite-checkout
                            data-product={cta.checkout}
                          >
                            {cta.label}
                          </a>
                        ) : (
                          <a className="btn btn-secondary plan-cta" href={cta.href}>
                            {cta.label}
                          </a>
                        )
                      ) : null}
                    </article>
                  );
                })}
              </div>
            </section>
          ) : null}

          {rest.map((section) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-h`}>
              <h2 id={`${section.id}-h`}>{section.title}</h2>
              {section.body ? <p className="section-lede">{renderCopy(section.body)}</p> : null}
            </section>
          ))}

          {comparison?.table ? (
            <section id={comparison.id} aria-labelledby={`${comparison.id}-h`}>
              <h2 id={`${comparison.id}-h`}>{comparison.title}</h2>
              <p className="section-lede">{renderCopy(comparison.body ?? "")}</p>
              <div className="table-scroll">
                <table className="data-table">
                  <caption>{comparison.table.caption}</caption>
                  <thead>
                    <tr>
                      <th scope="col">Feature</th>
                      {comparison.table.columns.map((col) => (
                        <th key={col} scope="col">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {comparison.table.rows.map((row, i) => (
                      <tr key={i}>
                        <th scope="row">{row.cells[0]}</th>
                        {row.cells.slice(1).map((cell, j) => (
                          <td key={j}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {faqSection ? (
            <section id={faqSection.id} aria-labelledby={`${faqSection.id}-h`}>
              <h2 id={`${faqSection.id}-h`}>{faqSection.title}</h2>
              {faqSection.body ? <p className="section-lede">{faqSection.body}</p> : null}
              <dl className="faq-list">
                {faqs.map((qa) => (
                  <div key={qa.question} className="faq-item">
                    <dt>{qa.question}</dt>
                    <dd>{renderCopy(qa.answer)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}

          {trust ? (
            <section id={trust.id} aria-labelledby={`${trust.id}-h`} className="trust-line">
              <h2 id={`${trust.id}-h`}>{trust.title}</h2>
              <p>{trust.body}</p>
            </section>
          ) : null}
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
