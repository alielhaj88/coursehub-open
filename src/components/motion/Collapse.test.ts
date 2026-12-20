import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Collapse } from "./Collapse";

describe("Collapse", () => {
  it("renders nothing while closed", () => {
    expect(renderToStaticMarkup(createElement(Collapse, { open: false }, "Form"))).toBe("");
  });

  it("renders its content expanded when it starts open, and not inert", () => {
    const html = renderToStaticMarkup(createElement(Collapse, { open: true }, "Form"));
    expect(html).toContain('class="collapse"');
    expect(html).toContain('data-open="true"');
    expect(html).not.toContain("inert");
    expect(html).toContain("Form");
  });
});
