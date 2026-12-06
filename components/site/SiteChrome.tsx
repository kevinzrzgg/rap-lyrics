"use client";

// The site's shared chrome: header and footer, one per page, styled from the
// design system in app/globals.css. Every page renders both.
// This site launches free first: no sign-in control and no checkout control
// anywhere in the chrome — a paid plan may say "Coming soon" on the pricing
// page with nothing to buy today.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { normalizeRoutePath, type Route, type SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { track } from "@/lib/events";

const t = uiStringsFor("en");

const NAV_EXTRA: { label: string; href: string }[] = [
  { label: t.navPricing, href: "/pricing/" },
  { label: t.navContact, href: "/contact/" },
];

export function SiteHeader({
  config,
  currentPath,
}: {
  config: SiteConfig;
  currentPath?: Route;
}) {
  const pathname = usePathname();
  useEffect(() => {
    // Cookie-free, aggregate only: one count per page view, no consent needed.
    track({ name: "page_view", props: { entrance: true } });
  }, [pathname]);
  const current = currentPath ?? pathname;
  const pathOf = (v: Route | string | null | undefined) => (typeof v === "string" ? v : (v?.path ?? "/"));
  const currentNorm = normalizeRoutePath(pathOf(current));
  const nav = config.nav ?? [];
  const headerLinks = [
    ...nav,
    ...NAV_EXTRA.filter((extra) => !nav.some((item) => item.href === extra.href)),
  ];

  return (
    <header className="site-header">
      <a className="skip-link" href="#main">{t.skipToContent}</a>
      <div className="wrap header-row">
        <Link className="brand" href="/" aria-label={`${config.brandName} home`}>
          {config.brandLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="brand-logo" src={config.brandLogo} alt="" width={34} height={34} />
          ) : null}
          <span>{config.brandName}</span>
        </Link>
        <nav className="header-nav" aria-label="Main">
          {headerLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={normalizeRoutePath(item.href) === currentNorm ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const groups = config.footerGroups ?? [];
  const email = config.contactEmail ?? "hello@raplyrics.app";
  return (
    <footer className="site-footer">
      <div className="wrap footer-grid">
        {groups.map((group) => (
          <div key={group.title} className="footer-group">
            <h2>{group.title}</h2>
            <ul>
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href}>{link.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="footer-note">
          <p>{config.footerNote}</p>
          <p>
            {t.footerQuestions} <a href={`mailto:${email}`}>{email}</a>
          </p>
        </div>
      </div>
    </footer>
  );
}
