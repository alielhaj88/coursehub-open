/*
 * Reads the text selected in a lesson, for the tutor. The browser's own selection.toString() repeats every equation
 * (KaTeX draws it twice) and includes button labels, so the text is read from the page instead: equations as $TeX$,
 * blocks on their own lines, controls left out.
 */

const LESSON = ".lc-in";
/** Never read: controls, icons, navigation, anything hidden from readers. Answer options are buttons, but are lesson text. */
const SKIP = "button:not(.opt):not(.step), svg, nav, .q-foot, script, style, input, textarea, select, iframe, video, [aria-hidden='true']";

const elementOf = (n: Node) => (n instanceof Element ? n : n.parentElement);

/** The selected part of the lesson, whole equations included, or null when the selection isn't lesson text. */
export function lessonRange(): Range | null {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
  const range = sel.getRangeAt(0).cloneRange();
  const from = elementOf(range.startContainer), root = from?.closest(LESSON);
  if (!root || from?.closest("input, textarea, [contenteditable='true'], nav")) return null;
  // a triple click on the last paragraph runs on past the lesson
  if (!root.contains(range.endContainer)) range.setEnd(root, root.childNodes.length);
  const math = (n: Node) => { const k = elementOf(n)?.closest(".katex"); return k?.closest(".katex-display") ?? k; };
  const a = math(range.startContainer), b = math(range.endContainer);
  if (a) range.setStartBefore(a);
  if (b) range.setEndAfter(b);
  return range;
}

export function rangeText(range: Range): string {
  let out = "";
  const newline = () => { if (out && !out.endsWith("\n")) out += "\n"; };
  const walk = (node: Node) => {
    if (!range.intersectsNode(node)) return;
    if (node instanceof Text) {
      const start = node === range.startContainer ? range.startOffset : 0;
      const end = node === range.endContainer ? range.endOffset : node.data.length;
      let text = node.data.slice(start, end);
      if (!node.parentElement?.closest("pre")) {
        text = text.replace(/\s+/g, " ");
        if (!out || /\s$/.test(out)) text = text.trimStart();
      }
      out += text;
      return;
    }
    if (!(node instanceof Element) || node.matches(SKIP)) return;
    if (node.matches(".katex")) {
      const tex = node.querySelector("annotation[encoding='application/x-tex']")?.textContent?.trim();
      if (!tex) return;
      if (node.closest(".katex-display")) { newline(); out += `$$${tex}$$\n`; } else out += `$${tex}$`;
      return;
    }
    if (node.tagName === "BR") { out += "\n"; return; }
    // an answer option on one line: "A. text"
    if (node.matches(".opt > kbd")) { out += `${node.textContent}. `; return; }
    const { display, visibility } = getComputedStyle(node);
    if (display === "none" || visibility === "hidden") return;
    if (display === "table-cell") { if (out && !/\s$/.test(out)) out += " | "; node.childNodes.forEach(walk); return; }
    const block = !display.startsWith("inline") && display !== "contents" && !node.matches(".opt > *");
    if (block) newline();
    node.childNodes.forEach(walk);
    if (block) { newline(); if (node.tagName === "P" && !node.closest("li, td, th")) out += "\n"; }
  };
  const top = range.commonAncestorContainer;
  walk(top);
  return out;
}
