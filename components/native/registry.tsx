import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import ContactPage from "./ContactPage";
import CookiesPage from "./CookiesPage";
import FreestyleRapGeneratorPage from "./FreestyleRapGeneratorPage";
import PricingPage from "./PricingPage";
import PrivacyPage from "./PrivacyPage";
import RapSongLyricsGeneratorPage from "./RapSongLyricsGeneratorPage";
import RefundPage from "./RefundPage";
import TermsPage from "./TermsPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/contact/": ContactPage,
  "/cookies/": CookiesPage,
  "/freestyle-rap-generator/": FreestyleRapGeneratorPage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/rap-song-lyrics-generator/": RapSongLyricsGeneratorPage,
  "/refund/": RefundPage,
  "/terms/": TermsPage,
};

