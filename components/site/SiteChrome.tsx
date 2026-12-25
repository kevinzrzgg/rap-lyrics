"use client";

// The site's shared chrome: the header (brand left, links grouped, action far
// right, a phone menu under 720px) and the footer (groups + smallprint).
// Both read lib/site-config.json through the `config` prop: its nav carries
// the design's navigation model ("Generator, Pricing, Contact"), and the
// chrome de-duplicates by destination so no link appears twice on a row.
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AccountArea } from "@/components/AccountArea";
import { normalizeRoutePath, type Route, type SiteConfig } from "@/lib/site-config";

function brandMark() {
  // The brand mark: the double-pen rhyme-end bars, same drawing as
  // public/brand/logo.svg, in the current text colour.
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">
        <path fill="currentColor" d="M15 12H58L50 26H7ZM15 34H58L50 48H7Z" />
      </svg>
    </span>
  );
}

// Shown when the worker sent the visitor home with ?sign_in=unavailable
// (Google sign-in not configured): a plain-language note, never a raw error.
function SignInUnavailableNote() {
  const [show, setShow] = useState(false);
  useEffect(() => { setShow(new URLSearchParams(window.location.search).get("sign_in") === "unavailable"); }, []);
  if (!show) return null;
  return (
    <div className="ss-container" role="status">
      <p
        style={{
          margin: "12px 0 0",
          padding: "10px 14px",
          border: "1px solid var(--line)",
          borderRadius: "8px",
          background: "var(--paper, #fff)",
        }}
      >
        Signing in isn&apos;t available right now, so starting a paid plan checkout is paused too. The free generator still works — and once sign-in is back, buying a plan takes it up from there.
      </p>
    </div>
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
  const navLinks = config.nav.map((item) => ({ label: item.label, href: item.href }));
  // One entry per destination: a nav link that also serves as the main action
  // stays on the row once, and the phone menu keeps the same set.
  const seen = new Set<string>();
  const navRows = navLinks.filter((link) => {
    const key = normalizeRoutePath(link.href);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return (
    <>
      <header className="site-header">
        <SignInUnavailableNote />
      <div className="ss-container">
        <a className="brand" href="/" aria-label={`${config.brandName} home`}>
          {config.brandLogo ? (
            <img className="brand-logo" src={config.brandLogo} alt="" width={30} height={30} />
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
          {navRows.map((link) => (
            <a
              key={link.href}
              href={link.href}
              aria-current={here === normalizeRoutePath(link.href) ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              {link.label}
            </a>
          ))}
          <div className="hdr-acct hdr-acct-phone">
            <AccountArea layout="list" />
          </div>
        </nav>
        <div className="hdr-acct hdr-acct-desk">
          <AccountArea />
        </div>
      </div>
      </header>
    </>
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
