import type { PageContent, SiteConfig, Route } from "@/lib/content";
import { Section, Points } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText, RichText } from "@/components/site/RichText";
import ContactForm from "@/components/site/ContactForm";

/**
 * /contact/ — the plan's composition: the message form is the first task,
 * with what to write about beside it, then what this page cannot help with.
 * The reply email sits where the eye lands (the design brief names it); the
 * footer carries it on every page, so the page does not repeat itself twice
 * in one view.
 */
export default function ContactPage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  const email = config.contactEmail || "hello@raplyrics.org";
  const whatToWrite = content.sections.find((s) => s.id === "what-to-write");
  const restSections = content.sections.filter((s) => s.id !== "what-to-write");
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main">
        <article>
          <Section id="contact" level={1} title={content.h1} lead={content.heroText} className="contact-head">
            <div className="contact-grid">
              <div className="contact-form-col">
                <ContactForm />
                <p className="contact-email">
                  Prefer email? <a href={`mailto:${email}`}>{email}</a>
                </p>
              </div>
              <aside className="contact-aside">
                {whatToWrite ? (
                  <div id={whatToWrite.id}>
                    <h2>{whatToWrite.title}</h2>
                    <RichText text={whatToWrite.body} />
                    {whatToWrite.items ? (
                      <Points items={whatToWrite.items.map((i) => ({ key: i.title, title: i.title, text: i.body }))} />
                    ) : null}
                  </div>
                ) : null}
              </aside>
            </div>
          </Section>
          {restSections.map((section) => (
            <Section key={section.id} id={section.id} title={section.title} lead={<InlineText text={section.body ?? ""} />}>
              {section.items ? (
                <Points items={section.items.map((i) => ({ key: i.title, title: i.title, text: i.body }))} />
              ) : null}
            </Section>
          ))}
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
