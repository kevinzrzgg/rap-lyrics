"use client";

import { useEffect, useState } from "react";

type PayStatus = { keysBound?: boolean; salesOpen?: boolean; ready?: boolean; mode?: string };

/**
 * The paid plan's control on the pricing page. The checkout anchor is always
 * in the page's HTML with its data-shipsite-checkout / data-product hooks, so
 * the page sells the plan the card names. Until the backend says sales are
 * open (GET /api/pay/status: PAYMENT_SALES_OPEN="1" with the payment keys
 * bound) the same anchor renders and behaves as an honest coming-soon control
 * — its click is held and the route it names answers with a plain-language
 * page, never a charge. When sales open it becomes the tier's live checkout
 * link. `plan` is always the pricing contract's own tier id (pro, pro-annual,
 * studio), so a link charges exactly the card it sits on.
 */
export default function PayCta({ plan, label, className, note = true, noteText }: { plan: string; label: string; className?: string; note?: boolean; noteText?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let gone = false;
    fetch("/api/pay/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((status: PayStatus | null) => {
        if (!gone && status && status.ready !== false && status.mode !== "setup" && status.salesOpen === true && status.keysBound === true) setOpen(true);
      })
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, []);
  return (
    <span className={`pay-cta-soon ${className ?? ""}`} data-sales-open={open ? "true" : "false"}>
      <a
        className={`btn btn-primary plan-cta${open ? "" : " btn-ghost-disabled"}`}
        href={`/api/pay/checkout?plan=${plan}`}
        data-shipsite-checkout="true"
        data-product={plan}
        data-shipsite-cta="true"
        data-shipsite-moment="page"
        data-shipsite-offer={plan}
        aria-disabled={open ? undefined : "true"}
        onClick={
          open
            ? undefined
            : (event) => {
                event.preventDefault();
              }
        }
      >
        {label}
      </a>
      {!open && note ? (
        <span className="pay-cta-note">{noteText ?? "Paid plans are coming soon — the on-device verse is free today."}</span>
      ) : null}
    </span>
  );
}
