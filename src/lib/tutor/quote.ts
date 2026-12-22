import { MAX_TURN_CHARS } from "./prompt";

/*
 * Lesson text the reader selected and took to the tutor. A question about it is one plain message: the text as a
 * Markdown quote, a blank line, then the question. So saved chats, sync, search and the route need nothing new.
 * Pure: shared by the chat, the selection toolbar and the tests.
 */

/** Longest selection sent along. A longer one is cut: the tutor has the whole lesson anyway. */
export const MAX_QUOTE_CHARS = 1500;

/** What the toolbar's one-click buttons ask about the quoted text. */
export const QUOTE_ASKS = { explain: "Explain this part.", quiz: "Quiz me on this part." } as const;
export type QuoteAction = keyof typeof QUOTE_ASKS | "ask";

/** The selected text, tidied: trimmed lines, no runs of blank lines, cut at a word when too long. "" when nothing is left. */
export function tidyQuote(raw: string): string {
  const text = raw.replace(/[\u200b\ufeff]/g, "").replace(/\u00a0/g, " ").split("\n").map(l => l.trimEnd()).join("\n")
    .replace(/\n{3,}/g, "\n\n").replace(/^\n+/, "").trimEnd();
  if (!/[\p{L}\p{N}]/u.test(text)) return "";
  if (text.length <= MAX_QUOTE_CHARS) return text;
  const cut = text.slice(0, MAX_QUOTE_CHARS - 1), at = cut.search(/\s\S*$/);
  return `${(at > MAX_QUOTE_CHARS / 2 ? cut.slice(0, at) : cut).trimEnd()}…`;
}

const quoted = (quote: string) => quote.split("\n").map(l => (l ? `> ${l}` : ">")).join("\n");

/** The message to send: the quote, then the question. */
export const withQuote = (quote: string | null, question: string) => (quote ? `${quoted(quote)}\n\n${question.trim()}` : question);

/** Characters left for the question, so the whole message fits in one turn. */
export const questionRoom = (quote: string | null) => MAX_TURN_CHARS - (quote ? quoted(quote).length + 2 : 0);

/** A message taken apart again, for showing. `quote` is null when it doesn't start with one. */
export function splitQuote(message: string): { quote: string | null; question: string } {
  const lines = message.split("\n");
  let n = 0;
  while (n < lines.length && /^>( |$)/.test(lines[n])) n++;
  const question = lines.slice(n).join("\n").trim();
  if (!n || !question || lines[n] !== "") return { quote: null, question: message };
  return { quote: lines.slice(0, n).map(l => l.slice(2)).join("\n"), question };
}
