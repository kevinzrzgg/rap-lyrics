"use client";

import { useEffect, useState } from "react";

type PayStatus = { keysBound?: boolean; salesOpen?: boolean };

/**
 * The paid plan's control on the pricing page. Launch state: sales are not
 * open, so the control is an honest coming-soon button — never a checkout
 * link. When the owner opens sales (PAYMENT_SALES_OPEN="1" with the payment
 * keys bound), GET /api/pay/status says so and this same control becomes the
 * tier's checkout link. `plan` is always the pricing contract's own tier id
 * (pro, pro-annual, studio), so a link charges exactly the card it sits on.
 */
export default function PayCta({ plan, label, className, note = true, noteText }: { plan: string; label: string; className?: string; note?: boolean; noteText?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let gone = false;
    fetch("/api/pay/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((status: PayStatus | null) => {
        if (!gone && status && status.salesOpen === true && status.keysBound === true) setOpen(true);
      })
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, []);
  if (open) {
    return (
      <span className={`pay-cta-soon ${className ?? ""}`} data-sales-open="true">
        <a
          className="btn btn-primary plan-cta"
          href={`/api/pay/checkout?plan=${plan}`}
          data-shipsite-checkout="true"
          data-product={plan}
          data-shipsite-cta="true"
          data-shipsite-moment="page"
          data-shipsite-offer={plan}
        >
          {label}
        </a>
      </span>
    );
  }
  return (
    <span className={`pay-cta-soon ${className ?? ""}`}>
      <span className="btn btn-primary btn-ghost-disabled" aria-disabled="true">
        {label}
      </span>
      {note ? <span className="pay-cta-note">{noteText ?? "Paid plans are coming soon — the on-device verse is free today."}</span> : null}
    </span>
  );
}
