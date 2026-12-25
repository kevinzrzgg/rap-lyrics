// Small markdown-lite renderer for the approved copy bodies:
// paragraphs on blank lines, [text](href) links, **bold**, `code`.
import { Fragment, type ReactNode } from "react";

function inline(text: string, keyBase: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|`[^`]+`)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let i = 0;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    if (token.startsWith("**")) {
      nodes.push(<strong key={`${keyBase}-b${i++}`}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("`")) {
      nodes.push(<code key={`${keyBase}-c${i++}`}>{token.slice(1, -1)}</code>);
    } else {
      const label = token.slice(1, token.indexOf("]"));
      const href = token.slice(token.indexOf("(") + 1, -1);
      nodes.push(
        <a key={`${keyBase}-a${i++}`} href={href}>
          {label}
        </a>,
      );
    }
    last = pattern.lastIndex;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

// One run of copy kept on a single line (a section lead): its [label](href)
// links become anchors, its **bold** and `code` stay, and no <p> is added.
export function InlineText({ text }: { text: string }) {
  return <>{inline(text, "inline")}</>;
}

export function RichText({ text }: { text: string }) {
  const paragraphs = text.split(/\n\n+/);
  return (
    <>
      {paragraphs.map((para, pi) => {
        const lines = para.split("\n");
        const isList = lines.every((l) => /^\s*[-*]\s+/.test(l)) && lines.length > 0;
        if (isList) {
          return (
            <ul key={pi}>
              {lines.map((line, li) => (
                <li key={li}>{inline(line.replace(/^\s*[-*]\s+/, ""), `${pi}-${li}`)}</li>
              ))}
            </ul>
          );
        }
        // A block broken by single newlines is the copy's own line layout (a
        // verse, a hook): keep each line on its own line instead of collapsing
        // the run into one wrapped paragraph.
        if (para.includes("\n")) {
          const lines = para.split("\n");
          return (
            <p key={pi}>
              {lines.map((line, li) => (
                <Fragment key={li}>
                  {li > 0 ? <br /> : null}
                  {inline(line, `${pi}-${li}`)}
                </Fragment>
              ))}
            </p>
          );
        }
        return <p key={pi}>{inline(para, String(pi))}</p>;
      })}
    </>
  );
}

// A doc-point body runs several comma clauses in one sentence, which reads as
// a wall of prose. Splitting on top-level commas and sentence ends turns each
// clause into its own scannable point; no word is added, dropped or reordered.
// (Commas and bracketed asides stay nested: "(such as its length, format …)"
// keeps its inner commas.)
export function splitProsePoints(body: string): string[] {
  const text = String(body ?? "");
  const points: string[] = [];
  let start = 0;
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "(" || ch === "[") depth += 1;
    else if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);
    else if (depth === 0 && ch === ",") {
      const fragment = text.slice(start, i).trim();
      if (fragment) points.push(fragment);
      start = i + 1;
    } else if (depth === 0 && /[.!?]/.test(ch) && (i + 1 >= text.length || /[\s"'”’)]/.test(text[i + 1]))) {
      const fragment = text.slice(start, i + 1).trim();
      if (fragment) points.push(fragment);
      start = i + 1;
    }
  }
  const tail = text.slice(start).trim();
  if (tail) points.push(tail);
  return points;
}

/** A doc-point's body: one short body stays a paragraph; a long one breaks
 *  into its own clause points so the list can be scanned. Inline copy
 *  ([label](href) links, **bold**, `code`) renders as real elements. */
export function DocPointBody({ body }: { body: string }) {
  const points = splitProsePoints(body);
  if (points.length < 2) return <>{inline(body, "dp")}</>;
  return (
    <ul className="doc-point-list">
      {points.map((point, i) => (
        <li key={point}>{inline(point, `dp-${i}`)}</li>
      ))}
    </ul>
  );
}
