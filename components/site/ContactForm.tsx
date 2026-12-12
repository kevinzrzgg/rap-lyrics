"use client";

import { useState } from "react";

const ui = {
  emailLabel: "Your email (for the reply)",
  emailPlaceholder: "you@example.com",
  messageLabel: "Message",
  messagePlaceholder: "What do you need — a question about a verse, a bug, a billing matter?",
  send: "Send message",
  sending: "Sending…",
  stored: "Message stored — the owner replies by email.",
  failed: "Could not store the message. Try again in a moment.",
  invalid: "Add an email and a message first.",
};

export default function ContactForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !message.trim()) {
      setStatus(ui.invalid);
      return;
    }
    setBusy(true);
    setStatus(ui.sending);
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, message, path: "/contact/" }),
      });
      setStatus(response.ok ? ui.stored : ui.failed);
      if (response.ok) {
        setMessage("");
      }
    } catch {
      setStatus(ui.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="contact-form sheet" data-shipsite-contact="" onSubmit={submit}>
      <div className="field-row">
        <label htmlFor="contact-email">{ui.emailLabel}</label>
        <input
          id="contact-email"
          className="field"
          type="email"
          name="email"
          required
          autoComplete="email"
          placeholder={ui.emailPlaceholder}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div className="field-row">
        <label htmlFor="contact-message">{ui.messageLabel}</label>
        <textarea
          id="contact-message"
          className="field"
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
      <p className="form-status" data-shipsite-status="" role="status" aria-live="polite">
        {status}
      </p>
    </form>
  );
}
