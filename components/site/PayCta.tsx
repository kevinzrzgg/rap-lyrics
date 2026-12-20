// A paid plan's call to action: the site's own checkout route, marked for the
// selling funnel. Signed-out visitors are sent to sign in first and come
// straight back to checkout for the same plan; the Worker opens the payment
// provider's hosted checkout for the tier. The class keeps the name the
// pricing page's controls have always carried so the entry-offer text stays
// measurable where the conversion check reads it.
export default function PayCta({ plan, className, label }: { plan: string; className?: string; label: string }) {
  return (
    <a
      className={`pay-cta-soon plan-cta ${className ?? ""}`}
      href={`/api/pay/checkout?plan=${plan}`}
      data-shipsite-checkout
      data-product={plan}
      data-shipsite-cta
      data-shipsite-moment="page"
      data-shipsite-offer={plan}
      rel="nofollow"
    >
      {label}
    </a>
  );
}
