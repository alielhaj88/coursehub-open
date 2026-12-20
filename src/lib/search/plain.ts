import type { LessonMeta } from "@/lib/content/schema";
import { richToText } from "@/lib/create/rich";

/*
 * Lesson text for search: the words a reader sees, without Markdown marks, MDX components, embedded
 * JavaScript (labs are exported objects), links' addresses or maths commands. Fast and forgiving on
 * purpose: it runs over every lesson in the browser, so it scans instead of parsing MDX.
 */

/** Attributes on lesson components whose text is shown to the reader. */
const SHOWN_ATTRS = new Set(["title", "label", "caption", "prompt", "question", "summary", "alt"]);

/** Index just past a JS string or template literal that starts at `i` (the quote). */
function skipString(s: string, i: number): number {
  const q = s[i];
  for (let j = i + 1; j < s.length; j++) {
    const c = s[j];
    if (c === "\\") { j++; continue; }
    if (c === q) return j + 1;
    if (q === "`" && c === "$" && s[j + 1] === "{") { j = skipBalanced(s, j + 1) - 1; continue; }
    if (q !== "`" && c === "\n") return j; // an unclosed quote ends at the line
  }
  return s.length;
}

/** Index just past the bracket group that opens at `i` ({, ( or [), skipping strings and comments. -1 if never closed. */
function skipBalanced(s: string, i: number): number {
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    const c = s[j];
    if (c === '"' || c === "'" || c === "`") { j = skipString(s, j) - 1; continue; }
    if (c === "/" && s[j + 1] === "/") { const e = s.indexOf("\n", j); j = e < 0 ? s.length : e; continue; }
    if (c === "/" && s[j + 1] === "*") { const e = s.indexOf("*/", j + 2); j = e < 0 ? s.length : e + 1; continue; }
    if (c === "{" || c === "(" || c === "[") depth++;
    else if (c === "}" || c === ")" || c === "]") { depth--; if (depth === 0) return j + 1; }
  }
  return -1;
}

/** Index just past an `import`/`export` statement starting at `i` (a line start). */
function skipStatement(s: string, i: number): number {
  for (let j = i; j < s.length; j++) {
    const c = s[j];
    if (c === "\n") return j + 1;
    if (c === '"' || c === "'" || c === "`") { j = skipString(s, j) - 1; continue; }
    if (c === "{" || c === "(" || c === "[") {
      const e = skipBalanced(s, j);
      if (e < 0) { // never closed: drop up to the next heading rather than the rest of the lesson
        const h = s.slice(j).search(/\n#{1,6} /);
        return h < 0 ? s.length : j + h + 1;
      }
      j = e - 1;
    }
  }
  return s.length;
}

/** A JSX tag starting at `i` (`<Name …>`, `</Name>`, `<>`): where it ends and the shown text of its attributes. */
function readTag(s: string, i: number): { end: number; text: string } | null {
  const m = /^<\/?([A-Za-z][\w.:-]*)?/.exec(s.slice(i, i + 80));
  if (!m || (!m[1] && s[i + 1] !== ">" && s[i + 1] !== "/")) return null;
  const words: string[] = [];
  let j = i + m[0].length;
  while (j < s.length) {
    const c = s[j];
    if (c === ">") return { end: j + 1, text: words.join(" ") };
    if (c === "{") { const e = skipBalanced(s, j); if (e < 0) return null; j = e; continue; }
    const a = /^([\w:-]+)\s*=\s*(["'])/.exec(s.slice(j, j + 60));
    if (a) {
      const end = skipString(s, j + a[0].length - 1);
      if (SHOWN_ATTRS.has(a[1])) words.push(s.slice(j + a[0].length, end - 1));
      j = end; continue;
    }
    if (c === "\n" && s[j + 1] === "\n") return null; // a blank line inside: this was prose with a "<" in it
    j++;
  }
  return null;
}

/** Inline Markdown and maths to plain words. */
function inline(line: string): string {
  return line
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\\[a-zA-Z]+/g, " ")
    .replace(/[$*_~`#>|{}^\\]+/g, " ");
}

/** The words of an MDX or Markdown lesson body, on one line. */
export function lessonPlainText(src: string): string {
  let s = richToText(src.replace(/\r\n?/g, "\n"));
  if (s.startsWith("---\n")) { const e = s.indexOf("\n---", 4); if (e > 0) s = s.slice(s.indexOf("\n", e + 1) + 1 || s.length); }
  const out: string[] = [];
  let i = 0, inFence = false;
  while (i < s.length) {
    const lineStart = i === 0 || s[i - 1] === "\n";
    if (lineStart) {
      const nl = s.indexOf("\n", i), line = s.slice(i, nl < 0 ? s.length : nl);
      if (/^\s*(```|~~~)/.test(line)) { inFence = !inFence; i = nl < 0 ? s.length : nl + 1; out.push(" "); continue; }
      if (inFence) { out.push(line, " "); i = nl < 0 ? s.length : nl + 1; continue; }
      if (/^(import|export)\s/.test(line)) { i = skipStatement(s, i); out.push(" "); continue; }
      if (/^\s*\|?\s*:?-{3,}/.test(line)) { i = nl < 0 ? s.length : nl + 1; continue; } // table rule
    }
    const c = s[i];
    if (c === "\n") { out.push("\n"); i++; continue; }
    if (c === "<") {
      const t = readTag(s, i);
      if (t) { out.push(" ", t.text, " "); i = t.end; continue; }
    }
    if (c === "{") {
      const e = skipBalanced(s, i);
      if (e > 0) { out.push(" "); i = e; continue; }
    }
    // copy plain text up to the next character that needs a look
    let j = i + 1;
    while (j < s.length && s[j] !== "<" && s[j] !== "{" && s[j] !== "\n") j++;
    if (j < s.length && s[j] === "\n") j++;
    out.push(s.slice(i, j));
    i = j;
  }
  return inline(out.join("")).replace(/\s+/g, " ").trim();
}

/** Searchable words a lesson carries outside its body: the lede, an exercise's goal and steps, check questions and card fronts. */
export function lessonMetaText(l: LessonMeta): string {
  const parts: string[] = [];
  const x = l as LessonMeta & Record<string, unknown>;
  if (typeof x.lede === "string") parts.push(x.lede);
  if (typeof x.goal === "string") parts.push(x.goal);
  for (const k of ["steps", "hints"] as const) if (Array.isArray(x[k])) parts.push(...(x[k] as unknown[]).filter((v): v is string => typeof v === "string"));
  if (Array.isArray(x.questions)) for (const q of x.questions as { prompt?: unknown; options?: unknown }[]) {
    if (typeof q.prompt === "string") parts.push(q.prompt);
    if (Array.isArray(q.options)) parts.push(...q.options.filter((v): v is string => typeof v === "string"));
  }
  if (Array.isArray(x.cards)) for (const c of x.cards as { front?: unknown }[]) if (typeof c.front === "string") parts.push(c.front);
  return inline(parts.join(" ")).replace(/\s+/g, " ").trim();
}
