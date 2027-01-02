import type { MetadataRoute } from "next";
import { absoluteSiteUrl, localePublicPath, normalizeRoutePath, siteConfig } from "../lib/site-config";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const primary: MetadataRoute.Sitemap = siteConfig.routes.filter((route) => route.index !== false).map((route) => ({
    url: absoluteSiteUrl(route.path === "/" ? "/" : route.path),
    // The page's own last content change (written when its words are), never the build time.
    ...(route.lastModified ? { lastModified: route.lastModified } : {}),
    changeFrequency: route.path === "/" ? "weekly" : "monthly",
    priority: route.path === "/" ? 1 : 0.7,
  }));
  // Locale pages ship in the same sitemap under their public /{code}/ paths;
  // a site without locales contributes nothing here.
  const locales: MetadataRoute.Sitemap = (siteConfig.locales ?? []).flatMap((locale) =>
    locale.routes.filter((route) => route.index !== false).map((route) => ({
      url: absoluteSiteUrl(localePublicPath(locale.code, route.path)),
      ...(route.lastModified ? { lastModified: route.lastModified } : {}),
      changeFrequency: normalizeRoutePath(route.path) === "/" ? "weekly" as const : "monthly" as const,
      priority: normalizeRoutePath(route.path) === "/" ? 0.8 : 0.6,
    })));
  // The /rap-lyrics/ guide page. Its route contract may live in
  // siteConfig.routes; when it does, that entry (with its own lastModified)
  // stands and this fallback contributes nothing, so the URL never ships twice.
  const guidePath = "/rap-lyrics/";
  const guideEntries: MetadataRoute.Sitemap = siteConfig.routes.some((route) => normalizeRoutePath(route.path) === guidePath)
    ? []
    : [
        {
          url: absoluteSiteUrl(guidePath),
          // The change that wrote the page's words, never the build time.
          lastModified: "2027-01-02",
          changeFrequency: "monthly",
          priority: 0.7,
        },
      ];
  return [...primary, ...locales, ...guideEntries];
}
