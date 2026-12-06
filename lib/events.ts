// Anonymous, cookie-free event reporting. Every event is a plain POST to the
// site's own Worker, which stores it in D1 with no identifier attached — no
// cookie, no consent banner (parity P5). Strings come from the page; this
// module never imports site config, so it is safe in any client component.

export type SiteEvent =
  | { name: "page_view"; props: { entrance?: boolean } }
  | { name: "tool_job"; props: { tool: string; ms?: number } }
  | { name: "task_error"; props: { tool: string; code: string } };

export function track(event: SiteEvent) {
  const payload = {
    name: event.name,
    path: typeof window === "undefined" ? "/" : window.location.pathname,
    ts: new Date().toISOString(),
    environment: "production",
    props: event.props,
  };
  const body = JSON.stringify(payload);
  try {
    if (typeof navigator !== "undefined" && navigator.sendBeacon) {
      navigator.sendBeacon("/api/_site/events", new Blob([body], { type: "application/json" }));
      return;
    }
  } catch {
    /* fall through to fetch */
  }
  void fetch("/api/_site/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {
    /* analytics never breaks the page */
  });
}
