import katex from "katex";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const tex = (src: string, display: boolean) => {
  try { return katex.renderToString(src, { displayMode: display, throwOnError: false, trust: false, output: "htmlAndMathml" }); }
  catch { return esc(src); }
};

/** Inline markdown for notes: `code`, **bold**, *italic*, $math$. Input is escaped first; only KaTeX output is raw. */
function inline(s: string): string {
  const parts: string[] = [];
  const keep = (h: string) => `\u0000${parts.push(h) - 1}\u0000`;
  let t = s.replace(/`([^`\n]+)`/g, (_, c) => keep(`<code>${esc(c)}</code>`));
  t = t.replace(/\$([^$\n]+?)\$/g, (_, m) => keep(tex(m, false)));
  t = esc(t)
    .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  return t.replace(/\u0000(\d+)\u0000/g, (_, i) => parts[Number(i)]);
}

/** Notes markdown to HTML: paragraphs, `$$ display $$` blocks and inline markdown with math. */
export function noteHtml(body: string): string {
  const out: string[] = [];
  const re = /\$\$([\s\S]+?)\$\$/g;
  let last = 0, m: RegExpExecArray | null;
  const text = (chunk: string) => chunk.split(/\n{2,}/).map(p => p.trim()).filter(Boolean).forEach(p => out.push(`<p>${inline(p).replace(/\n/g, "<br>")}</p>`));
  while ((m = re.exec(body))) { text(body.slice(last, m.index)); out.push(tex(m[1].trim(), true)); last = m.index + m[0].length; }
  text(body.slice(last));
  return out.join("");
}
