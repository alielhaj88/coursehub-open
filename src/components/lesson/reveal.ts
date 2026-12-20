import { fold } from "@/lib/domain/search";

/*
 * Brings a search match into view inside a lesson, its notes or a tutor chat, and marks it with the CSS Custom
 * Highlight API (the browser's selection where that isn't supported). The mark goes at the next click or key.
 */

const HIGHLIGHT = "coursehub-find";
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

type HighlightApi = { highlights: Map<string, unknown> };
type HighlightCtor = new (...ranges: Range[]) => unknown;

/** Where the words of `q` first appear in `root`'s visible text, as a Range. Null when they don't. */
export function findRange(root: Node, q: string): Range | null {
  const words = fold(q).split(" ").filter(Boolean);
  if (!words.length) return null;
  const re = new RegExp(words.map(escape).join("[^\\p{L}\\p{N}]+"), "iu");
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => (n.parentElement?.closest("script, style, .katex-mathml, [aria-hidden='true'], textarea, input")
      ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const nodes: { node: Text; start: number }[] = [];
  let all = "";
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    nodes.push({ node: n as Text, start: all.length });
    all += (n as Text).data;
  }
  const m = re.exec(all);
  if (!m) return null;
  const at = (pos: number, end: boolean) => {
    // the text node holding this offset (an end offset may sit at a node's very end)
    let i = nodes.length - 1;
    while (i > 0 && (end ? nodes[i].start >= pos : nodes[i].start > pos)) i--;
    return { node: nodes[i].node, offset: Math.min(pos - nodes[i].start, nodes[i].node.data.length) };
  };
  const a = at(m.index, false), b = at(m.index + m[0].length, true);
  const range = document.createRange();
  range.setStart(a.node, a.offset);
  range.setEnd(b.node, b.offset);
  return range;
}

let clearMark: (() => void) | null = null;

/** Scrolls the range to the middle of its scroller and marks it. */
function mark(range: Range) {
  clearMark?.();
  const el = range.startContainer.parentElement;
  // a match inside a closed <details> opens it first
  for (let d = el?.closest("details"); d; d = d.parentElement?.closest("details") ?? null) if (!d.open) d.open = true;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });

  const api = (globalThis as unknown as { CSS?: Partial<HighlightApi> }).CSS;
  const Ctor = (globalThis as unknown as { Highlight?: HighlightCtor }).Highlight;
  if (api?.highlights && Ctor) api.highlights.set(HIGHLIGHT, new Ctor(range));
  else { const sel = window.getSelection(); sel?.removeAllRanges(); sel?.addRange(range); }

  const off = () => {
    if (api?.highlights) api.highlights.delete(HIGHLIGHT);
    window.removeEventListener("pointerdown", off, true);
    window.removeEventListener("keydown", off, true);
    if (clearMark === off) clearMark = null;
  };
  window.addEventListener("pointerdown", off, true);
  window.addEventListener("keydown", off, true);
  clearMark = off;
}

/**
 * Looks for the words in the element `selector` names, trying again while the content loads (database lessons
 * compile in the browser, chats render their Markdown late). Returns a cancel function.
 */
export function revealWhenReady(selector: string, q: string, { tries = 30, every = 150 } = {}): () => void {
  let n = 0, timer: ReturnType<typeof setTimeout> | undefined;
  const attempt = () => {
    const root = document.querySelector(selector);
    const busy = root?.querySelector("[aria-busy='true']");
    const range = root && !busy ? findRange(root, q) : null;
    if (range) { mark(range); return; }
    if (++n < tries) timer = setTimeout(attempt, every);
  };
  timer = setTimeout(attempt, 60);
  return () => clearTimeout(timer);
}
