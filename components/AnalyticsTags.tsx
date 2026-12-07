"use client";

import { useEffect } from "react";
import { siteConfig, isPreviewDeployment } from "@/lib/site-config";

type AnalyticsTagSpec = {
  ga4?: string;
  clarity?: string;
  gtm?: string;
  cloudflare?: string;
  plausible?: { src: string; domain: string };
};

/** Adds a same-origin-free loader script: every vendor bootstrap runs as
 * ordinary code in the effect, only the vendor's own tag src is appended. */
function loadTag(tag: AnalyticsTagSpec): void {
  const { ga4, clarity, gtm, cloudflare, plausible } = tag;

  if (ga4) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
    window.gtag("js", new Date());
    window.gtag("config", ga4);
    const s = document.createElement("script");
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`;
    s.async = true;
    document.head.appendChild(s);
  }

  if (clarity) {
    window.clarity =
      window.clarity ||
      function (...args: unknown[]) {
        (window.clarity.q = window.clarity.q || []).push(args);
      };
    window.clarity.q = window.clarity.q || [];
    const s = document.createElement("script");
    s.src = `https://www.clarity.ms/tag/${encodeURIComponent(clarity)}`;
    s.async = true;
    document.head.appendChild(s);
  }

  if (gtm) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    const s = document.createElement("script");
    s.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtm)}`;
    s.async = true;
    document.head.appendChild(s);
  }

  if (cloudflare) {
    const s = document.createElement("script");
    s.src = "https://static.cloudflareinsights.com/beacon.min.js";
    s.defer = true;
    s.setAttribute("data-cf-beacon", JSON.stringify({ token: cloudflare }));
    document.head.appendChild(s);
  }

  if (plausible?.src) {
    const s = document.createElement("script");
    s.src = plausible.src;
    s.defer = true;
    s.setAttribute("data-domain", plausible.domain);
    document.head.appendChild(s);
  }
}

declare global {
  interface Window {
    dataLayer: unknown[];
    gtag: (...args: unknown[]) => void;
    clarity: ((...args: unknown[]) => void) & { q?: unknown[] };
  }
}

/** Renders nothing; on the production build only it appends every analytics
 * tag the site config carries. Shipsite keeps analyticsTags current, so an
 * id change never needs a code change. */
export default function AnalyticsTags() {
  useEffect(() => {
    if (isPreviewDeployment()) return;
    const tags = siteConfig.analyticsTags as AnalyticsTagSpec | undefined;
    if (!tags) return;
    loadTag(tags);
  }, []);

  return null;
}
