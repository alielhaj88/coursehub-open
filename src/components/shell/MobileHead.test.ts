import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MobileHead } from "./MobileHead";

const render = (props: Parameters<typeof MobileHead>[0]) => renderToStaticMarkup(createElement(MobileHead, props));

describe("MobileHead", () => {
  // The sidebar is hidden on iPhone and Settings has no tab, so the header is the way in.
  it("links to Settings on the top-level screens", () => {
    const html = render({ title: "Today" });
    expect(html).toMatch(/<a [^>]*href="\/settings"/);
    expect(html).toContain('aria-label="Settings"');
  });

  it("shows only the back button on inner screens", () => {
    expect(render({ title: "Certificate", back: "/trophies" })).not.toContain('href="/settings"');
  });
});
