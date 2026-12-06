import type { ReactNode } from "react";

// Shared copy renderer: turns the frozen copy's [label](/path/) links into
// <a> elements and **bold** into <strong>, so prose never prints its markup.
// One helper every page renders its copy prose through.
export function renderCopy(text: string): ReactNode {
  const parts: ReactNode[] = [];
  const pattern = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0;
  let key = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    if (match[1] !== undefined) {
      parts.push(
        <a key={key++} href={match[2]}>{match[1]}</a>,
      );
    } else {
      parts.push(<strong key={key++}>{match[3]}</strong>);
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}
