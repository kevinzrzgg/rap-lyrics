import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";
import { Section, Closing, Faq } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/RichText";

// The freestyle rap generator guide: the eight approved sections in order,
// the tool framing on top (the generator itself lives on the home page).
export default function FreestyleRapGeneratorPage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  const faqSection = content.sections.find((s) => s.id === "faq");
  const sections = content.sections.filter((s) => s.id !== "faq");
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main">
        <Section id="top" level={1} title={content.h1} lead={content.heroText} />
        <article>
          {sections.map((section) => (
            <Section key={section.id} id={section.id} title={section.title}>
              <RichText text={section.body} />
            </Section>
          ))}
          {faqSection && content.faq?.length ? (
            <Section id="faq" title={faqSection.title}>
              <Faq
                items={content.faq.map((entry) => ({ question: entry.question, answer: <RichText text={entry.answer} /> }))}
              />
            </Section>
          ) : null}
        </article>
        <Closing
          id="use-it"
          title="Open the generator"
          line="The home page tool takes the same topic, style and mood this page walks through."
          action={
            <a className="btn btn-primary" href="/">
              Write your 16 bars
            </a>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
