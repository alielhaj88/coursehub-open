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

const processor = () => unified().use(remarkParse).use(remarkGfm).use(remarkMath).use(remarkRehype).use(rehypeSafe).use(rehypeKatex);

/** Markdown to React elements with `components` (p and a) swapped in. */
export function renderMarkdown(source: string, components: Record<string, ComponentType<never>>): ReactNode {
  const p = processor();
  const tree = p.runSync(p.parse(source)) as Hast;
  return toJsxRuntime(tree, { Fragment, jsx, jsxs, components: components as never, passNode: false });
}

/** What a reader would lose: HTML and images are dropped from imported lessons. Used for import warnings. */
export function unsupportedIn(source: string): { html: number; images: number } {
  const tree = unified().use(remarkParse).use(remarkGfm).use(remarkMath).parse(source) as Mdast;
  let html = 0, images = 0;
  visit(tree, (n: { type: string }) => { if (n.type === "html") html++; else if (n.type === "image" || n.type === "imageReference") images++; });
  return { html, images };
}
