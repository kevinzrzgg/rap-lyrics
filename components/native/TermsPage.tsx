// Terms of Service: a legal article in the same reading system as the privacy
// policy, with its own order — the short version first, then each rule.
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { renderCopy } from "@/lib/render-copy";
import type { NativeRouteProps } from "@/components/native/registry";

type Section = { id: string; title: string; body: string };

export default function TermsPage({ route, content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as Section[];
  return (
    <>
      <SiteHeader config={config} currentPath={route} />
      <main id="main" className="page-legal">
        <div className="wrap">
          <article className="prose legal-article">
            <header className="page-head">
              <h1>{content.h1}</h1>
              <p className="lede">{renderCopy(content.heroText)}</p>
            </header>
            <ol className="legal-toc legal-toc-ol">
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`}>{s.title}</a>
                </li>
              ))}
            </ol>
            {sections.map((s) => (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`}>
                <h2 id={`${s.id}-h`}>{s.title}</h2>
                <p>{renderCopy(s.body)}</p>
              </section>
            ))}
            <footer className="legal-end">
              <p>
                Anything here unclear? <a href="/contact/">Ask us</a> and we
                will answer plainly.
              </p>
            </footer>
          </article>
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
