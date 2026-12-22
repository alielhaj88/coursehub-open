import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PublicRecord } from "./PublicRecord";

const html = renderToStaticMarkup(createElement(PublicRecord, {
  name: "Sam Lee", course: "Heat Transfer", lessons: 9,
  sections: [{ title: "Conduction", lessons: 5 }, { title: "Convection", lessons: 1 }, { title: "Radiation" }],
}));

describe("PublicRecord", () => {
  it("says the certificate is unofficial, lists every section, then says who owns the material, in that order", () => {
    const at = ["This is an unofficial certificate", "Sam Lee completed the course material listed below", "Conduction", "Convection", "Radiation", "designed with AI", "claims no ownership", "Full disclaimer"].map(t => html.indexOf(t));
    expect(at.every(i => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(html.match(/<li>/g)).toHaveLength(3);
  });
  it("counts lessons only where the count is known", () => {
    expect(html.match(/class="n"/g)).toHaveLength(2);
  });
});
