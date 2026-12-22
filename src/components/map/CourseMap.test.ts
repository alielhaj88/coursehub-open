import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { deriveCourse } from "@/lib/domain/derive";
import { mapGeometry } from "@/lib/domain/map-layout";
import { fixture } from "@/lib/domain/test-fixtures";
import { CourseMap } from "./CourseMap";

// sections: One (a, b), Two (c, d, e), Three (f)
const draw = (...done: string[]) => renderToStaticMarkup(createElement(CourseMap, { view: deriveCourse(fixture, new Set(done)), w: 400, h: 260, terrain: false, hereLabel: "L" }));
const pts = mapGeometry({ meta: fixture }, { w: 400, h: 260 }).points;
const at = (html: string, cls: string) => {
  const m = html.match(new RegExp(`class="${cls}" transform="translate\\((\\S+) (\\S+)\\)`));
  return m && { x: +m[1], y: +m[2] };
};

describe("CourseMap", () => {
  it("puts you between the section you are in and the next one", () => {
    const p = at(draw("a", "b", "c"), "mark")!;
    const k = (p.x - pts[1].x) / (pts[2].x - pts[1].x);
    expect(k).toBeGreaterThan(0.25); expect(k).toBeLessThan(0.45);
    expect((p.y - pts[1].y) / (pts[2].y - pts[1].y)).toBeCloseTo(k, 1);
  });
  it("lands you on the next number the moment a section is finished", () => {
    const html = draw("a", "b"), p = at(html, "at")!;
    expect(p.x).toBeCloseTo(pts[1].x, 1); expect(p.y).toBeCloseTo(pts[1].y, 1);
    expect(at(html, "mark")).toBeNull();
    expect(html).toMatch(/data-s="0" class="dot"/);
    expect(html).not.toMatch(/data-s="1" class="dot"/);
  });
  it("leads the last section to the finish", () => {
    const html = draw("a", "b", "c", "d", "e", "f");
    expect(html).not.toContain("ahead"); expect(at(html, "mark")).toBeNull(); expect(at(html, "at")).toBeNull();
    expect(html.match(/class="dot"/g)).toHaveLength(4);
  });
});
