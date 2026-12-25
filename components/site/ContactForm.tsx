"use client";

import { useState } from "react";

const ui = {
  emailLabel: "Your email (for the reply)",
  emailPlaceholder: "you@example.com",
  messageLabel: "Message",
  messagePlaceholder: "What do you need — a question about a verse, a bug, a billing matter?",
  send: "Send a message",
  sending: "Sending…",
  stored: "Message stored — the owner replies by email.",
  failed: "Could not store the message. Try again in a moment.",
  invalid: "Add an email and a message first.",
};

export default function ContactForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");
  const [statusKind, setStatusKind] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !message.trim()) {
      setStatusKind("error");
      setStatus(ui.invalid);
      return;
    }
    setBusy(true);
    setStatusKind("");
    setStatus(ui.sending);
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, message, path: "/contact/" }),
      });
      setStatusKind(response.ok ? "ok" : "error");
      setStatus(response.ok ? ui.stored : ui.failed);
      if (response.ok) {
        setMessage("");
      }
    } catch {
      setStatusKind("error");
      setStatus(ui.failed);
    } finally {
      setBusy(false);
    }
  }

  // The kit's contact-form geometry (frame.css `form.ss-contact`): each field
  // is a label stacked over its control, the form one column with even gaps.
  return (
    <form className="ss-contact contact-form" data-shipsite-contact="" onSubmit={submit}>
      <div className="ss-field">
        <label htmlFor="contact-email">{ui.emailLabel}</label>
        <input
          id="contact-email"
          className="contact-input"
          type="email"
          name="email"
          required
          autoComplete="email"
          placeholder={ui.emailPlaceholder}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div className="ss-field">
        <label htmlFor="contact-message">{ui.messageLabel}</label>
        <textarea
          id="contact-message"
          className="contact-input contact-message"
          name="message"
          rows={6}
          required
          placeholder={ui.messagePlaceholder}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </div>
      <div className="cta-row">
        <button className="btn btn-primary" type="submit" disabled={busy} aria-busy={busy}>
          {busy ? ui.sending : ui.send}
        </button>
      </div>
      <p
        className="form-status"
        data-shipsite-status=""
        data-ok={statusKind === "ok" ? "" : undefined}
        data-error={statusKind === "error" ? "" : undefined}
        role="status"
        aria-live="polite"
      >
        {status}
      </p>
    </form>
  );
}
