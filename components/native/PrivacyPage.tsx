// Privacy Policy: a legal article. The eye lands on the policy date and the
// plain-language sections; the visitor who came for one fact can scan the
// section list first.
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { renderCopy } from "@/lib/render-copy";
import type { NativeRouteProps } from "@/components/native/registry";

type Section = { id: string; title: string; body: string };

export default function PrivacyPage({ route, content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as Section[];
  const schema = (content as { schema?: { dateModified?: string } }).schema;
  return (
    <>
      <SiteHeader config={config} currentPath={route} />
      <main id="main" className="page-legal">
        <div className="wrap">
          <article className="prose legal-article">
            <header className="page-head">
              <h1>{content.h1}</h1>
              <p className="lede">{renderCopy(content.heroText)}</p>
              {schema?.dateModified ? (
                <p className="table-checked">
                  Last updated <time dateTime={schema.dateModified}>{schema.dateModified}</time>
                </p>
              ) : null}
            </header>
            <nav className="legal-toc" aria-label="On this page">
              <ul>
                {sections.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`}>{s.title}</a>
                  </li>
                ))}
              </ul>
            </nav>
            {sections.map((s) => (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`}>
                <h2 id={`${s.id}-h`}>{s.title}</h2>
                <p>{renderCopy(s.body)}</p>
              </section>
            ))}
            <footer className="legal-end">
              <p>
                Questions about this policy?{" "}
                <a href="/contact/">Write to us</a> — the form goes to the person
                who runs this site.
              </p>
            </footer>
          </article>
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
