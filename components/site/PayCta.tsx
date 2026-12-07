"use client";
import { useEffect, useState } from "react";

// Free-first launch: a buy control renders only once sign-in is actually
// connected (/api/auth/config says sign_in_ready). Until then every plan CTA
// is an honest "coming soon" note, never a checkout link that stops on a
// sign-in that is not set up. The server renders the not-ready state, so the
// static HTML carries no checkout link either.
export default function PayCta({
  label,
  href,
  product,
  className,
}: {
  label: string;
  href: string;
  product?: string;
  className?: string;
}) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    fetch("/api/auth/config")
      .then((r) => r.json())
      .then((d: { sign_in_ready?: boolean }) => {
        if (d?.sign_in_ready) setReady(true);
      })
      .catch(() => {});
  }, []);
  if (!ready) {
    return (
      <span className={`pay-cta-soon ${className ?? ""}`}>
        <span className="btn btn-primary btn-ghost-disabled" aria-disabled="true">
          {label}
        </span>
        <span className="pay-cta-note">Pro is coming soon — sign-in first, nothing to buy today.</span>
      </span>
    );
  }
  return (
    <a
      className={className}
      href={product ? `/api/pay/checkout?plan=${product}` : href}
      data-shipsite-checkout={product ? "" : undefined}
      data-product={product}
    >
      {label}
    </a>
  );
}
