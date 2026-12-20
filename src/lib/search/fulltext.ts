import { fold } from "@/lib/domain/search";

/*
 * Full-text search over lesson text, notes and tutor chats. Every document is folded once (case, accents and
 * punctuation removed); a query is folded the same way and looked up as a phrase, so a search is one
 * indexOf per document.
 */

/** Shorter queries match nearly every lesson, so full-text search waits for this many letters or digits. */
export const MIN_FULLTEXT = 3;

export type Doc = { text: string; folded: string };
export const makeDoc = (text: string): Doc => ({ text, folded: fold(text) });

/** The folded query when it's long enough for full-text search, else null. */
export function fulltextQuery(q: string): string | null {
  const f = fold(q);
  return f.replace(/ /g, "").length >= MIN_FULLTEXT ? f : null;
}

/** How many times the folded query appears in the document, up to `cap`. 0 = no match. */
export function countHits(folded: string, fq: string, cap = 99): number {
  let n = 0;
  for (let i = folded.indexOf(fq); i >= 0 && n < cap; i = folded.indexOf(fq, i + fq.length)) {
    // only count a hit that starts a word, or the query is long enough to mean itself inside one
    if (i === 0 || folded[i - 1] === " " || fq.length >= 5) n++;
  }
  return n;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * A short excerpt of `text` around the first place the query appears, on word boundaries, with … where cut.
 * Falls back to the start of the text when the phrase can't be found in the original (accents, for one).
 */
export function snippet(text: string, q: string, before = 36, total = 120): string {
  const words = fold(q).split(" ").filter(Boolean);
  let at = 0, len = 0;
  if (words.length) {
    const m = new RegExp(words.map(escape).join("[^\\p{L}\\p{N}]+"), "iu").exec(text);
    if (m) { at = m.index; len = m[0].length; }
  }
  let start = Math.max(0, at - before);
  if (start > 0) { const sp = text.indexOf(" ", start); start = sp >= 0 && sp < at ? sp + 1 : start; }
  let end = Math.min(text.length, Math.max(start + total, at + len));
  if (end < text.length) { const sp = text.lastIndexOf(" ", end); if (sp > at + len) end = sp; }
  return `${start > 0 ? "…" : ""}${text.slice(start, end).trim()}${end < text.length ? "…" : ""}`;
}
