import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { OutlineToggle } from "./OutlineToggle";
import { themeScript } from "@/app/theme-script";

describe("OutlineToggle", () => {
  // Server and first paint show the outline; the theme script restores a hidden outline before paint.
  it("renders as a hide button, labelled for screen readers and with its shortcut", () => {
    const html = renderToStaticMarkup(createElement(OutlineToggle, { className: "ol-hide" }));
    expect(html).toContain('aria-label="Hide outline"');
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('aria-controls="lesson-outline"');
    expect(html).toContain("(\\)");
    expect(html).toContain("ol-hide");
  });

  it("is restored before first paint from the saved choice", () => {
    expect(themeScript).toContain('"coursehub:outline"');
    expect(themeScript).toContain("dataset.outline");
  });
});
