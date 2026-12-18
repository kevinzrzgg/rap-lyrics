"use client";

// The site's shared chrome: the header (brand left, links grouped, action far
// right, a phone menu under 720px) and the footer (groups + smallprint).
// Both read lib/site-config.json through the `config` prop; Pricing and
// Contact join the Generator link from config.nav, as the design's
// navigation model states ("Generator, Pricing, Contact").
import { useState } from "react";
import { usePathname } from "next/navigation";
import { normalizeRoutePath, type Route, type SiteConfig } from "@/lib/site-config";
import { AccountArea } from "@/components/AccountArea";

// The plan names the header's account menu shows for a tier id: the pricing
// contract's names, monthly/annual ids and the credit pack included.
const PLAN_NAMES: Record<string, string> = {
  pro: "Pro", "pro-monthly": "Pro", "pro-annual": "Pro",
  studio: "Studio", "studio-monthly": "Studio", "studio-annual": "Studio",
  "credit-pack": "Credit Pack",
};
function planName(planId: string): string {
  return PLAN_NAMES[planId] ?? planId.charAt(0).toUpperCase() + planId.slice(1);
}

const CHROME_LINKS = [
  { label: "Pricing", href: "/pricing/" },
  { label: "Contact", href: "/contact/" },
];

function brandMark() {
  // The brand mark: a vinyl-inspired disc, the site's one signature shape.
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg width="16" height="16" viewBox="0 0 16 16" focusable="false" aria-hidden="true">
        <circle cx="8" cy="8" r="6.4" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="8" cy="8" r="2.4" fill="currentColor" />
      </svg>
    </span>
  );
}

export function SiteHeader({
  config,
  route,
  currentPath,
}: {
  config: SiteConfig;
  route?: Route;
  currentPath?: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const here = normalizeRoutePath(route?.path ?? currentPath ?? pathname ?? "/");
  const navLinks = [
    ...config.nav.map((item) => ({ label: item.label, href: item.href })),
    ...CHROME_LINKS,
  ];
  return (
    <header className="site-header">
      <div className="ss-container">
        <a className="brand" href="/" aria-label={`${config.brandName} home`}>
          {config.brandLogo ? (
            <img className="brand-logo" src={config.brandLogo} alt="" width={20} height={20} />
          ) : (
            brandMark()
          )}
          {config.brandName}
        </a>
        <button
          type="button"
          className="menu-btn"
          aria-expanded={open}
          aria-controls="site-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "✕" : "☰"}
        </button>
        <nav id="site-menu" className="site-nav" data-open={open ? "" : undefined} aria-label="Main">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              aria-current={here === normalizeRoutePath(link.href) ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              {link.label}
            </a>
          ))}
          <a className="nav-cta" href="/#generator" onClick={() => setOpen(false)}>
            Write a verse
          </a>
        </nav>
        {/* The account area at the header's right end: Sign in with Google, then the account menu. */}
        <AccountArea planName={planName} />
      </div>
    </header>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  return (
    <footer className="site-footer">
      <div className="ss-container">
        <div className="footer-grid">
          <div className="footer-group footer-about">
            <a className="brand" href="/">
              {brandMark()}
              {config.brandName}
            </a>
            <p className="prose">{config.description}</p>
          </div>
          {(config.footerGroups ?? []).map((group) => (
            <div className="footer-group" key={group.title}>
              <h3>{group.title}</h3>
              <ul>
                {group.links.map((link) => (
                  <li key={link.href}>
                    <a href={link.href}>{link.label}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="footer-smallprint">
          <span>{config.footerNote}</span>
          <a href="mailto:hello@raplyrics.org">hello@raplyrics.org</a>
          <span>© {new Date().getFullYear()} {config.brandName}</span>
        </div>
      </div>
    </footer>
  );
}
