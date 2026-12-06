"use client";

// Contact: the message form lands where the eye lands, above the guidance.
// The form posts to the site's own Worker (/api/_site/contact), which stores
// the message in D1 and answers with a status this line shows.
import { useState, type FormEvent } from "react";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { renderCopy } from "@/lib/render-copy";
import type { NativeRouteProps } from "@/components/native/registry";

type Section = {
  id: string;
  title: string;
  body?: string;
  items?: { title: string; body: string }[];
};

export default function ContactPage({ route, content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as Section[];
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setSending(true);
    setStatus("");
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(data.get("email") ?? ""),
          message: String(data.get("message") ?? ""),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.ok) {
        setStatus("Your message was stored. We reply to the address you gave.");
        form.reset();
      } else {
        setStatus(
          body.error === "message-needed"
            ? "Tell us what you are writing about — the message field is empty."
            : `Your message was not stored (${res.status}). Try again, or write to the address in the footer.`,
        );
      }
    } catch {
      setStatus("Your message was not stored — the network request failed. Try again.");
    } finally {
      setSending(false);
    }
  }

  const guidance = sections.filter((s) => s.id !== "what-to-write");
  const whatToWrite = sections.find((s) => s.id === "what-to-write");

  return (
    <>
      <SiteHeader config={config} currentPath={route} />
      <main id="main" className="page-contact">
        <div className="wrap">
          <header className="page-head">
            <h1>{content.h1}</h1>
            <p className="lede">{renderCopy(content.heroText)}</p>
          </header>

          <form className="contact-form" data-shipsite-contact onSubmit={onSubmit}>
            <label htmlFor="contact-email">Your email (for the reply)</label>
            <input
              id="contact-email"
              type="email"
              name="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
            />
            <label htmlFor="contact-message">Your message</label>
            <textarea
              id="contact-message"
              name="message"
              rows={7}
              required
              placeholder="What you typed, what you expected, what happened."
            />
            <button className="btn btn-primary" type="submit" disabled={sending} aria-busy={sending}>
              {sending ? "Sending…" : "Send the message"}
            </button>
            <p data-shipsite-status role="status" aria-live="polite" className="contact-status">
              {status}
            </p>
          </form>

          {whatToWrite ? (
            <section id={whatToWrite.id} aria-labelledby={`${whatToWrite.id}-h`}>
              <h2 id={`${whatToWrite.id}-h`}>{whatToWrite.title}</h2>
              {whatToWrite.body ? <p className="section-lede">{whatToWrite.body}</p> : null}
              <ul className="points-list">
                {(whatToWrite.items ?? []).map((item) => (
                  <li key={item.title}>
                    <strong>{item.title}</strong> — {renderCopy(item.body)}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {guidance.map((section) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-h`}>
              <h2 id={`${section.id}-h`}>{section.title}</h2>
              {section.body ? <p className="section-lede">{renderCopy(section.body)}</p> : null}
            </section>
          ))}
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
