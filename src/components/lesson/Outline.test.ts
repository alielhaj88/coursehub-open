import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Outline } from "./Outline";
import { deriveCourse } from "@/lib/domain/derive";
import { fixture } from "@/lib/domain/test-fixtures";

describe("Outline", () => {
  const view = deriveCourse(fixture, new Set(["a", "b", "c"]));
  const current = view.flat.find(l => l.id === "d")!;
  const html = renderToStaticMarkup(createElement(Outline, { view, current, reward: "Certificate", onClose: () => {} }));
  const toggles = [...html.matchAll(/<button[^>]*class="lo-tog"[^>]*>/g)].map(m => m[0]);

  it("gives every section its own expand or collapse button", () => {
    expect(toggles).toHaveLength(view.sections.length);
    for (const t of toggles) expect(t).toContain('type="button"');
  });

  it("starts with only the current section expanded, and its button controls its lesson list", () => {
    const cur = view.sections[current.sectionIndex];
    expect(toggles.filter(t => t.includes('aria-expanded="true"'))).toHaveLength(1);
    const open = toggles.find(t => t.includes('aria-expanded="true"'))!;
    expect(open).toContain(`aria-controls="lo-sec-${cur.id}"`);
    expect(html).toContain(`id="lo-sec-${cur.id}"`);
    // every section's lessons stay in the page so they can slide open; closed ones are folded and inert
    const wraps = [...html.matchAll(/<div class="lo-lw"[^>]*>/g)].map(m => m[0]);
    expect(wraps).toHaveLength(view.sections.length);
    expect(wraps.filter(w => w.includes('data-open="true"'))).toHaveLength(1);
    expect(wraps.filter(w => w.includes('data-open="false"') && w.includes("inert"))).toHaveLength(view.sections.length - 1);
  });

  it("keeps the section name as a link to the section's first lesson, outside the button", () => {
    const sec = view.sections[0];
    expect(html).toContain(`href="/courses/${fixture.id}/${sec.lessons[0].id}"`);
    for (const t of toggles) expect(t).not.toContain("href=");
  });
});
