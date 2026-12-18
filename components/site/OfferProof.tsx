"use client";

// Live trust proof beside the offer. Counts come only from GET
// /api/conversion-proof (real events stored on this site); this component
// never invents a number, a review or a refund promise. With no consented
// reviews it says so. Refund and cancel are stated as the real terms of the
// sale.
import { useEffect, useState } from "react";

type Proof = {
  usage?: { results_7d?: number };
  testimonials?: unknown[];
};

export default function OfferProof() {
  const [results, setResults] = useState<number | null>(null);
  const [reviews, setReviews] = useState<number | null>(null);

  useEffect(() => {
    let gone = false;
    fetch("/api/conversion-proof")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Proof | null) => {
        if (gone || !data) return;
        const count = data.usage?.results_7d;
        setResults(typeof count === "number" ? count : 0);
        setReviews(Array.isArray(data.testimonials) ? data.testimonials.length : 0);
      })
      .catch(() => {
        if (!gone) {
          setResults(null);
          setReviews(null);
        }
      });
    return () => {
      gone = true;
    };
  }, []);

  return (
    <aside className="offer-proof" role="region" data-conversion-proof="usage" aria-label="Offer terms and recent results">
      <table className="offer-terms">
        <tbody>
          <tr>
            <th scope="row">Cancel</th>
            <td>Any time, in the billing portal (Manage or cancel your plan on this page) or through the contact form — access runs to the end of the period you paid for.</td>
          </tr>
          <tr>
            <th scope="row">Refund</th>
            <td>A billing error is put right through the contact form with your receipt.</td>
          </tr>
          <tr>
            <th scope="row">First month</th>
            <td>The Pro $2 first month is for first-time buyers only.</td>
          </tr>
        </tbody>
      </table>
      <p className="offer-proof-count" data-results-7d={results ?? ""}>
        {results === null
          ? "Recent results are counted on this site and shown here once the count loads."
          : results === 0
            ? "Verses generated in the last 7 days: 0. The count is real and updates as people use the generator."
            : `Verses generated in the last 7 days: ${results}.`}
      </p>
      {reviews === 0 ? (
        <p className="offer-proof-reviews">No reviews yet — we only show a review after the writer agrees to it.</p>
      ) : null}
    </aside>
  );
}
