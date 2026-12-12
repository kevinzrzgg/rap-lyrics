"use client";

// Records the conversion funnel's "Visits" step (page_view) once per page load.
// Cookie-free, no personal data: path and time only, posted to this site's own
// /api/events. A second mount of the same path in one page load is ignored so
// a re-render never double-counts.
import { useEffect } from "react";
import { usePathname } from "next/navigation";

const sent = new Set<string>();

export default function VisitBeacon({ path }: { path?: string }) {
  const pathname = usePathname();
  const here = path || pathname || "/";
  useEffect(() => {
    const key = here || "/";
    if (sent.has(key)) return;
    sent.add(key);
    // A visit is an entrance: no stored id, so a first load (or a load from
    // another host) is one, and a reload of the same page is not. Nothing is
    // kept in the browser to measure it (aggregate mode).
    let entrance = true;
    try {
      const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      if (nav && nav.type === "reload") entrance = false;
      if (document.referrer) {
        const from = new URL(document.referrer).host;
        if (from && from === location.host) entrance = false;
      }
    } catch {
      entrance = true;
    }
    const body = JSON.stringify({
      name: "page_view",
      path: key,
      ts: new Date().toISOString(),
      props: entrance ? { entrance: true } : {},
    });
    try {
      if (navigator.sendBeacon) {
        const blob = new Blob([body], { type: "application/json" });
        if (navigator.sendBeacon("/api/_site/events", blob)) return;
      }
    } catch {
      /* fall through to fetch */
    }
    fetch("/api/_site/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  }, [here]);
  return null;
}
