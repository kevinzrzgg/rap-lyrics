"use client";

import { useState, type ReactNode } from "react";

/**
 * One paid card's own monthly/yearly control. The pricing contract sells
 * recurring plans in two periods; the card shows the period the visitor
 * picks. Both views stay in the page's HTML (a monthly/annual toggle only
 * switches which set shows); the figure, terms and button switch with it.
 */
export default function PlanBillingViews({
  monthly,
  yearly,
  labels,
}: {
  monthly: ReactNode;
  yearly: ReactNode;
  labels: { group: string; month: string; year: string };
}) {
  const [year, setYear] = useState(false);
  return (
    <div className="plan-billing" data-billing={year ? "year" : "month"}>
      <div className="plan-views" role="group" aria-label={labels.group}>
        <button
          type="button"
          className={year ? "pv-btn" : "pv-btn pv-active"}
          aria-pressed={!year}
          onClick={() => setYear(false)}
        >
          {labels.month}
        </button>
        <button
          type="button"
          className={year ? "pv-btn pv-active" : "pv-btn"}
          aria-pressed={year}
          onClick={() => setYear(true)}
        >
          {labels.year}
        </button>
      </div>
      <div className="plan-view" hidden={year}>{monthly}</div>
      <div className="plan-view" hidden={!year}>{yearly}</div>
    </div>
  );
}
