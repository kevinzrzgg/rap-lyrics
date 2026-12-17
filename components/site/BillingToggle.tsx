"use client";

import { useState, type ReactNode } from "react";

/**
 * Billing toggle for the pricing plans: Monthly | Yearly. Both sets of cards
 * stay in the page's HTML; the toggle only decides which set shows. Shared
 * plans (Free, Credit Pack) carry no month/year class and show in both views.
 */
export default function BillingToggle({ children }: { children: ReactNode }) {
  const [billing, setBilling] = useState<"month" | "year">("month");
  return (
    <div className="billing-toggle-wrap" data-billing={billing}>
      <div className="billing-toggle" role="group" aria-label="Billing period">
        <button
          type="button"
          className={billing === "month" ? "bt-btn bt-active" : "bt-btn"}
          aria-pressed={billing === "month"}
          onClick={() => setBilling("month")}
        >
          Monthly
        </button>
        <button
          type="button"
          className={billing === "year" ? "bt-btn bt-active" : "bt-btn"}
          aria-pressed={billing === "year"}
          onClick={() => setBilling("year")}
        >
          Yearly
        </button>
      </div>
      <div className="plans-grid">{children}</div>
    </div>
  );
}
