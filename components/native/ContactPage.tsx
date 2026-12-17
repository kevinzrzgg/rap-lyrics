import type { PageContent, SiteConfig, Route } from "@/lib/content";
import { Section, Points, Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { InlineText, RichText } from "@/components/site/RichText";
import ContactForm from "@/components/site/ContactForm";

export default function ContactPage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  const emailSection = content.sections.find((s) => s.id === "email");
  const firstSection = content.sections.find((s) => s.id !== "email");
  const restSections = content.sections.filter((s) => s.id !== "email" && s !== firstSection);
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main">
        <article>
          <Section id="contact" level={1} title={content.h1} lead={content.heroText} className="contact-head">
            <div className="contact-grid">
              <div className="contact-form-col">
                <ContactForm />
              </div>
              <aside className="contact-aside">
                {emailSection ? (
                  <div className="sheet" id={emailSection.id}>
                    <h2>{emailSection.title}</h2>
                    <RichText text={emailSection.body} />
                  </div>
                ) : null}
                {firstSection ? (
                  <div id={firstSection.id}>
                    <h2>{firstSection.title}</h2>
                    <RichText text={firstSection.body} />
                    {firstSection.items ? (
                      <Points items={firstSection.items.map((i) => ({ key: i.title, title: i.title, text: i.body }))} />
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
        <Closing
          id="try-while-you-write"
          title="While your message is on its way"
          line="The generator answers on your device in seconds — write a verse while you wait."
          action={
            <a className="btn btn-primary" href="/">
              Open the generator
            </a>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
