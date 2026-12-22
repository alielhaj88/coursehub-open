import katex from "katex";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { describe, expect, it } from "vitest";

// The app imports the stylesheet of its own `katex`, while lessons are rendered
// by the `katex` that rehype-katex resolves. KaTeX renames CSS classes between
// releases, so two versions mean unstyled subscripts and fraction lines.
const classes = (names: string[]) => [...new Set(names.flatMap((n) => n.split(/\s+/)))].filter(Boolean).sort();

describe("lesson maths", () => {
  it("is marked up with the class names the loaded KaTeX stylesheet styles", async () => {
    const tex = "\\eta_p = \\frac{2}{1 + V_e/V_0} \\quad \\hat{x} \\overline{y} \\sqrt{z}";
    const processor = unified().use(remarkParse).use(remarkMath).use(remarkRehype).use(rehypeKatex);
    const tree = await processor.run(processor.parse(`$${tex}$`));
    const fromLesson: string[] = [];
    const walk = (node: unknown) => {
      const n = node as { properties?: { className?: string[] }; children?: unknown[] };
      fromLesson.push(...(n.properties?.className ?? []));
      n.children?.forEach(walk);
    };
    walk(tree);
    const fromStylesheetVersion = [...katex.renderToString(tex).matchAll(/class="([^"]*)"/g)].map((m) => m[1]);
    expect(classes(fromLesson)).toEqual(classes(fromStylesheetVersion));
  });
});
