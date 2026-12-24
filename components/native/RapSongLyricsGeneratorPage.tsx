import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";
import { Section, Closing, Points } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText } from "@/components/site/RichText";
import { uiStringsFor } from "@/lib/ui-strings";
import VerseGenerator from "./VerseGenerator";

// The rap song lyrics generator page: the site's own verse engine, given the
// full-song use — it runs three takes (verse 1, verse 2, bridge) from one
// topic and lays the parts out as a complete song. Same header, footer, type
// and palette as every other native page; the words come from the approved
// content JSON, untouched.

export default function RapSongLyricsGeneratorPage({ content, config, route }: { content: PageContent; config: SiteConfig; route?: Route }) {
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main">
        <Section id="top" level={1} title={content.h1} lead={content.heroText}>
          <VerseGenerator t={uiStringsFor(config.language)} variant="song" />
        </Section>
        <article>
          {content.sections.map((section) => (
            <Section key={section.id} id={section.id} title={section.title}>
              {section.body ? <RichText text={section.body} /> : null}
              {section.items ? (
                <Points
                  items={section.items.map((item) => ({ key: item.title, title: item.title, text: item.body }))}
                />
              ) : null}
            </Section>
          ))}
        </article>
        <Closing
          id="use-it"
          title="Need just sixteen bars?"
          line="The freestyle generator writes one verse and hook from the same topic, style and mood."
          action={
            <a className="btn btn-primary" href="/freestyle-rap-generator/">
              Write freestyle bars
            </a>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
