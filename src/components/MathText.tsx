import { Fragment, useMemo } from "react";
import katex from "katex";

type Piece = { math: false; text: string; code?: boolean; block?: boolean } | { math: true; tex: string; display: boolean };

/**
 * Split plain text into text and TeX. Follows Pandoc's dollar rules so prices stay prices: an opening `$` is
 * followed by a non-space, a closing `$` follows a non-space and is not followed by a digit ("$5 and $10" is text).
 * Also takes `$$...$$`, `\(...\)` and `\[...\]`.
 */
export function splitMath(s: string): Piece[] {
  const out: Piece[] = [];
  let buf = "", i = 0;
  const flush = () => { if (buf) { out.push({ math: false, text: buf }); buf = ""; } };
  while (i < s.length) {
    const c = s[i];
    if (s.startsWith("```", i)) {
      const end = s.indexOf("```", i + 3);
      if (end > i + 3) {
        flush();
        const body = s.slice(i + 3, end).replace(/^[\w+-]*[ \t]*\n/, "").replace(/^\n+|\s+$/g, "");
        out.push({ math: false, text: body, code: true, block: true });
        i = end + 3; continue;
      }
    }
    if (c === "`") {
      const end = s.indexOf("`", i + 1);
      if (end > i + 1) { flush(); out.push({ math: false, text: s.slice(i + 1, end), code: true }); i = end + 1; continue; }
    }
    if (c === "\\" && (s[i + 1] === "(" || s[i + 1] === "[")) {
      const close = s[i + 1] === "(" ? "\\)" : "\\]";
      const end = s.indexOf(close, i + 2);
      if (end > i + 2) { flush(); out.push({ math: true, tex: s.slice(i + 2, end), display: s[i + 1] === "[" }); i = end + 2; continue; }
    }
    if (c === "\\" && s[i + 1] === "$") { buf += "$"; i += 2; continue; }
    if (c === "$" && s[i + 1] === "$") {
      const end = s.indexOf("$$", i + 2);
      if (end > i + 2) { flush(); out.push({ math: true, tex: s.slice(i + 2, end), display: true }); i = end + 2; continue; }
    }
    if (c === "$" && s[i + 1] && !/\s/.test(s[i + 1])) {
      let j = i + 1, end = -1;
      while (j < s.length) {
        if (s[j] === "\\") { j += 2; continue; }
        if (s[j] === "$" && !/\s/.test(s[j - 1]) && !/\d/.test(s[j + 1] ?? "")) { end = j; break; }
        if (s[j] === "\n" && s[j + 1] === "\n") break;
        j++;
      }
      if (end > i + 1) { flush(); out.push({ math: true, tex: s.slice(i + 1, end), display: false }); i = end + 1; continue; }
    }
    buf += c; i++;
  }
  flush();
  return out;
}

/** Line breaks the writer put in a prompt or answer, kept as line breaks. */
const lines = (t: string) => {
  const parts = t.replace(/^\n+|\n+$/g, "").split("\n");
  return parts.length === 1 ? t : parts.map((l, i) => <Fragment key={i}>{i > 0 && <br />}{l}</Fragment>);
};

const render = (tex: string, display: boolean) => {
  try { return katex.renderToString(tex, { displayMode: display, throwOnError: false, output: "htmlAndMathml", trust: false, strict: "ignore" }); }
  catch { return null; }
};

/** Plain text with TeX maths set by KaTeX and `code` in code type (question prompts, answers, cards). Other text renders as is. */
export function MathText({ text }: { text: string }) {
  const pieces = useMemo(() => (/[$\\`\n]/.test(text) ? splitMath(text) : null), [text]);
  if (!pieces || pieces.every(p => !p.math && !p.code)) return <>{lines(text)}</>;
  return (
    <>
      {pieces.map((p, k) => {
        if (!p.math) {
          if (p.block) return <pre key={k} className="mt-code"><code>{p.text}</code></pre>;
          if (p.code) return <code key={k}>{p.text}</code>;
          return <Fragment key={k}>{lines(p.text)}</Fragment>;
        }
        const html = render(p.tex, p.display);
        return html === null
          ? <Fragment key={k}>{p.tex}</Fragment>
          : <span key={k} className={p.display ? "math-display" : "math-inline"} dangerouslySetInnerHTML={{ __html: html }} />;
      })}
    </>
  );
}
