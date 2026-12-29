"use client";

import { useEffect, useState } from "react";

type PayStatus = { keysBound?: boolean; salesOpen?: boolean; ready?: boolean; mode?: string };

/* The paid plan's control on the pricing page: an anchor to the site's own
 * checkout with the checkout hooks QA drives. `plan` is the contract's tier id
 * (pro, pro-annual); `offer` names the intro offer the contract gives it. */
export default function PayCta({ plan, label, className, note = true, noteText, offer }: { plan: string; label: string; className?: string; note?: boolean; noteText?: string; offer?: string }) {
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
        href={`/api/pay/checkout?plan=${plan}${offer ? `&offer=${offer}` : ""}`}
        data-shipsite-checkout="true"
        data-product={plan}
        data-shipsite-cta="true"
        data-shipsite-moment="page"
        data-shipsite-offer={offer ?? plan}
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
        <span className="pay-cta-note">{noteText ?? "Paid plans are coming soon. The on-device verse is free today."}</span>
      ) : null}
    </span>
  );
}
