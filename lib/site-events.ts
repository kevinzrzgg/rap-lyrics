// One client helper for the site's own event record. Every key event a visitor
// causes (task_start, task_complete, export, page_view) is reported the moment
// it happens to this site's own Worker route /api/_site/events, which stores it
// in the D1 bound as DB, table shipsite_events. Anonymous: path and time only,
// plus a random per-page-load sid (the visit's id the page sends) so the events
// of one visit can be read together. Event loss is never fatal to the page.
type Props = Record<string, unknown>;

declare global {
  interface Window {
    __sid?: string;
  }
}

function sid(): string {
  if (typeof window === "undefined") return "";
  if (!window.__sid) {
    const hex = () => Math.floor(Math.random() * 65536).toString(16).padStart(4, "0");
    window.__sid = hex() + hex() + hex() + hex();
  }
  return window.__sid;
}

function post(body: string) {
  if (typeof window === "undefined") return;
  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon("/api/_site/events", blob)) return;
    }
  } catch {
    /* fall through to fetch */
  }
  try {
    fetch("/api/_site/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* the page keeps working without the event */
  }
}

export function reportSiteEvent(name: string, props: Props = {}) {
  post(
    JSON.stringify({
      name,
      path: typeof window !== "undefined" ? window.location.pathname : "/",
      ts: new Date().toISOString(),
      sid: sid(),
      props,
    })
  );
}
