import { Fragment, type ComponentType, type ReactNode } from "react";
import { jsx, jsxs } from "react/jsx-runtime";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkRehype from "remark-rehype";
import rehypeKatex from "rehype-katex";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import { visit } from "unist-util-visit";
import type { Root as Hast, Element } from "hast";
import type { Root as Mdast } from "mdast";
import { safeUrl } from "./parse";
import { parseRich, RICH_LANGS } from "@/lib/create/rich";
import { Stepper, Step } from "@/components/practice/Stepper";
import { Code } from "@/components/practice/Code";

/**
 * Imported lessons are plain Markdown, never MDX: no scripts, no components, no raw HTML, no images.
 * Links keep only http(s) and mailto; everything else loses its address. KaTeX runs with its defaults (trust off).
 */
function rehypeSafe() {
  return (tree: Hast) => {
    visit(tree, "element", (node: Element, index, parent) => {
      if (node.tagName === "img" || node.tagName === "iframe" || node.tagName === "script" || node.tagName === "style") {
        if (parent && typeof index === "number") { parent.children.splice(index, 1); return ["skip", index]; }
      }
      if (node.tagName === "a") {
        const href = String(node.properties?.href ?? "");
        const ok = href.startsWith("#") || /^mailto:/i.test(href) || !!safeUrl(href);
        if (!ok) delete node.properties?.href;
      }
      for (const key of Object.keys(node.properties ?? {})) if (/^on/i.test(key) || key === "style") delete node.properties![key];
    });
  };
}

/**
 * Created courses carry worked examples and Python cells as fenced JSON (see create/build.ts). Those code blocks
 * become `ch-rich` elements holding the JSON as text; the renderer below draws them with the app's components.
 * The JSON is only data: it is parsed against a schema and never run.
 */
function rehypeRich() {
  return (tree: Hast) => {
    visit(tree, "element", (node: Element, index, parent) => {
      if (node.tagName !== "pre" || !parent || typeof index !== "number") return;
      const code = node.children.find((c): c is Element => c.type === "element" && c.tagName === "code");
      const cls = ([] as unknown[]).concat(code?.properties?.className ?? []).map(String);
      const lang = cls.map(c => c.replace(/^language-/, "")).find(c => c in RICH_LANGS);
      if (!code || !lang) return;
      const text = code.children.map(c => (c.type === "text" ? c.value : "")).join("");
      parent.children[index] = { type: "element", tagName: "ch-rich", properties: { dataLang: lang, dataJson: text }, children: [] };
      return ["skip", index];
    });
  };
}

const processor = () => unified().use(remarkParse).use(remarkGfm).use(remarkMath).use(remarkRehype).use(rehypeSafe).use(rehypeRich).use(rehypeKatex);

/** Markdown to React elements with `components` (p and a) swapped in. */
export function renderMarkdown(source: string, components: Record<string, ComponentType<never>>): ReactNode {
  const p = processor();
  const tree = p.runSync(p.parse(source)) as Hast;
  const Rich = (props: Record<string, unknown>) => <RichBlock lang={String(props["data-lang"] ?? "")} json={String(props["data-json"] ?? "")} components={components} />;
  return toJsxRuntime(tree, { Fragment, jsx, jsxs, components: { ...components, "ch-rich": Rich } as never, passNode: false });
}

/** A worked example or a Python cell from a created course. Invalid JSON renders nothing. */
function RichBlock({ lang, json, components }: { lang: string; json: string; components: Record<string, ComponentType<never>> }) {
  if (lang === "coursehub-example") {
    const ex = parseRich("coursehub-example", json);
    if (!ex) return null;
    return (
      <Stepper id={ex.id} title={ex.title} concepts={ex.concepts}>
        {ex.steps.map((st, i) => (
          <Step key={i} title={st.title || undefined} ask={st.ask ? renderMarkdown(st.ask, components) : undefined} answer={st.answer} unit={st.unit}>
            {st.text ? renderMarkdown(st.text, components) : null}
          </Step>
        ))}
      </Stepper>
    );
  }
  if (lang === "coursehub-code") {
    const c = parseRich("coursehub-code", json);
    return c ? <Code id={c.id} title={c.title} starter={c.starter} checks={c.checks} concepts={c.concepts} /> : null;
  }
  return null;
}

/** What a reader would lose: HTML and images are dropped from imported lessons. Used for import warnings. */
export function unsupportedIn(source: string): { html: number; images: number } {
  const tree = unified().use(remarkParse).use(remarkGfm).use(remarkMath).parse(source) as Mdast;
  let html = 0, images = 0;
  visit(tree, (n: { type: string }) => { if (n.type === "html") html++; else if (n.type === "image" || n.type === "imageReference") images++; });
  return { html, images };
}
