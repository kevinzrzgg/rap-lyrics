// Free-first launch: sign-in and payments are not connected yet, so there is
// nothing to buy today. Every plan CTA is an honest "coming soon" button —
// never a checkout link. A later change turns sign-in and payments on and
// replaces this component with the real checkout control.
export default function PayCta({ label, className, note = true, noteText }: { label: string; className?: string; note?: boolean; noteText?: string }) {
  return (
    <span className={`pay-cta-soon ${className ?? ""}`}>
      <span className="btn btn-primary btn-ghost-disabled" aria-disabled="true">
        {label}
      </span>
      {note ? <span className="pay-cta-note">{noteText ?? "Paid plans are coming soon — the on-device verse is free today."}</span> : null}
    </span>
  );
}
