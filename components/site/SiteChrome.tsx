"use client";

// The site's shared chrome: the header (brand left, links grouped, action far
// right, a phone menu under 720px) and the footer (groups + smallprint).
// Both read lib/site-config.json through the `config` prop; Pricing and
// Contact join the Generator link from config.nav, as the design's
// navigation model states ("Generator, Pricing, Contact").
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AccountArea } from "@/components/AccountArea";
import { normalizeRoutePath, type Route, type SiteConfig } from "@/lib/site-config";

const CHROME_LINKS = [
  // config.nav carries the generator and Contact; the chrome adds Pricing so
  // every top-level page is one click away, and the footer repeats the map.
  { label: "Pricing", href: "/pricing/" },
];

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

// Shown when the worker sent the visitor back from the sign-in / checkout
// chain with a flag (?sign_in=unavailable: Google sign-in not configured;
// ?sign_in=failed or ?checkout_error=…: the flow didn't finish). A
// plain-language note, never a raw error, and never a silent home bounce.
function FlowNote() {
  const [note, setNote] = useState<{ kind: "error" | "status"; text: string } | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const signIn = params.get("sign_in");
    const checkoutError = params.get("checkout_error");
    if (signIn === "unavailable") {
      setNote({
        kind: "status",
        text: "Signing in isn't available right now, so starting a paid plan checkout is paused too. The free generator still works — and once sign-in is back, buying a plan takes it up from there.",
      });
    } else if (signIn === "failed" || checkoutError === "sign_in") {
      setNote({
        kind: "error",
        text: "Sign-in didn't complete, so the checkout didn't open and nothing was charged. Your plan is still waiting on the pricing page — click its button again and sign in when Google asks. If it keeps failing, check that cookies are allowed for this site.",
      });
    } else if (checkoutError === "start") {
      setNote({
        kind: "error",
        text: "The checkout couldn't be started, so nothing was charged. Try the plan's button again in a moment.",
      });
    }
  }, []);
  if (!note) return null;
  return (
    <div className="ss-container" role={note.kind === "error" ? "alert" : "status"}>
      <p
        style={{
          margin: "12px 0 0",
          padding: "10px 14px",
          border: "1px solid var(--line)",
          borderRadius: "8px",
          background: "var(--paper, #fff)",
        }}
      >
        {note.text}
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
  const navLinks = [
    ...config.nav.map((item) => ({ label: item.label, href: item.href })),
    ...CHROME_LINKS,
  ];
  return (
    <>
      <header className="site-header">
        <FlowNote />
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
