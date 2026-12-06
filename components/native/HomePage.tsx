// Home: the free rap verse generator, first screen and page.
// First screen drawn from the approved comp: headline + lede + photo on the
// left, the console (the whole free loop) on the right. Sections below follow
// the comp: how-it-works with steps + wide photo, examples with cards + tall
// photo, limitations, then Start writing and the FAQ.
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import VersesConsole from "@/components/native/VersesConsole";
import { uiStringsFor } from "@/lib/ui-strings";
import { renderCopy } from "@/lib/render-copy";
import type { NativeRouteProps } from "@/components/native/registry";

export default function HomePage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language ?? "en");
  const section = (id: string) => content.sections.find((s) => s.id === id);

  const howItWorks = section("how-it-works");
  const examples = section("examples");
  const limitations = section("limitations");
  const start = section("start-writing");

  return (
    <>
      <SiteHeader config={config} currentPath={route} />
      <main id="main">
        <div className="wrap">
          <div className="hero-row" id="tool">
            <div className="hero">
              <h1>{content.h1}</h1>
              <p className="lede">{renderCopy(content.heroText)}</p>
              <figure className="hero-photo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/hero-writer.png" alt="A writer's notebook with pen, where verses start" />
              </figure>
            </div>
            <VersesConsole strings={t} />
          </div>
        </div>

        {howItWorks ? (
          <section className="band" id={howItWorks.id} aria-labelledby={`h-${howItWorks.id}`}>
            <div className="wrap steps-grid">
              <div className="steps">
                <h2 id={`h-${howItWorks.id}`}>{howItWorks.title}</h2>
                <ol>
                  {howItWorks.steps?.map((step) => (
                    <li key={step.title}>
                      <b>{step.title}</b>
                      {step.body}
                    </li>
                  ))}
                </ol>
              </div>
              <div>
                <figure className="wide-photo">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/images/studio-practice.jpg" alt="A rapper wearing headphones at a studio microphone" />
                </figure>
                {limitations ? (
                  <div className="prose" id={limitations.id}>
                    <h2 id={`h-${limitations.id}`}>{limitations.title}</h2>
                    {limitations.body ? <p>{renderCopy(limitations.body)}</p> : null}
                    {limitations.items?.map((item) => (
                      <p key={item.title}>
                        <b>{item.title}</b> {renderCopy(item.body)}
                      </p>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          </section>
        ) : null}

        {examples ? (
          <section className="band" id={examples.id} aria-labelledby={`h-${examples.id}`}>
            <div className="wrap">
              <div className="cards-grid">
                <div className="cards-col">
                  <h2 id={`h-${examples.id}`}>{examples.title}</h2>
                  {examples.body ? <div className="prose"><p>{renderCopy(examples.body)}</p></div> : null}
                  <div className="cards">
                    {examples.items?.map((item) => (
                      <div key={item.title} className="card">
                        <b>{item.title}</b>
                        {item.body}
                      </div>
                    ))}
                  </div>
                </div>
                <figure className="tall-photo">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/images/cypher-session.jpg" alt="Writers trading verses around a cypher session" />
                  <figcaption>Every style card borrows the cadence of a real cypher, not a template.</figcaption>
                </figure>
              </div>
            </div>
          </section>
        ) : null}

        {content.faq?.length ? (
          <section className="band faq" aria-labelledby="faq-heading">
            <div className="wrap">
              <h2 id="faq-heading">Questions writers ask</h2>
              {content.faq.map((item) => (
                <details key={item.question}>
                  <summary>{item.question}</summary>
                  <div className="prose"><p>{renderCopy(item.answer)}</p></div>
                </details>
              ))}
            </div>
          </section>
        ) : null}

        {start ? (
          <section className="band start-writing" id={start.id} aria-labelledby={`h-${start.id}`}>
            <div className="wrap">
              <h2 id={`h-${start.id}`}>{start.title}</h2>
              {start.body ? <div className="prose"><p>{renderCopy(start.body)}</p></div> : null}
              <a className="btn btn-primary" href="#tool">Write my verse</a>
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
