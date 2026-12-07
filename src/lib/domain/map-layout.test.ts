import { describe, it, expect } from "vitest";
import { mapGeometry } from "./map-layout";
import { deriveCourse } from "./derive";
import { fixture } from "./test-fixtures";
import type { CourseMeta, LessonMeta } from "@/lib/content/schema";

describe("mapGeometry", () => {
  const view = deriveCourse(fixture, new Set(["a", "b", "c"]));
  it("is deterministic for the same course id", () => {
    expect(mapGeometry(view, { w: 400, h: 260 }).points).toEqual(mapGeometry(view, { w: 400, h: 260 }).points);
  });
  it("has start + one control per section + finish", () => {
    expect(mapGeometry(view, { w: 400, h: 260 }).points.length).toBe(fixture.sections.length + 2);
  });
  it("keeps the shape under any box (uniform scale)", () => {
    const a = mapGeometry(view, { w: 400, h: 260, pad: 34 }).points;
    const b = mapGeometry(view, { w: 800, h: 300, pad: 34 }).points;
    const ratio = (p: { x: number; y: number }[]) => (p[1].x - p[0].x) / (p[1].y - p[0].y || 1);
    expect(ratio(b)).toBeCloseTo(ratio(a), 5);
  });
  it("stays inside the frame", () => {
    for (const p of mapGeometry(view, { w: 300, h: 120 }).points) {
      expect(p.x).toBeGreaterThanOrEqual(0); expect(p.x).toBeLessThanOrEqual(300);
      expect(p.y).toBeGreaterThanOrEqual(0); expect(p.y).toBeLessThanOrEqual(120);
    }
  });
});

const course = (id: string, sizes: number[]): CourseMeta => {
  let k = 0;
  return {
    id, title: id, subtitle: "", code: "XX", reward: { title: "Prize" },
    sections: sizes.map((n, si) => ({ id: `s${si}`, title: `S${si}`, lessons: Array.from({ length: n }, () => ({ id: `l${++k}`, title: "L", type: "reading", source: { name: "S" }, sectionId: `s${si}` }) as LessonMeta) })),
  };
};
type P = { x: number; y: number };
const side = (p: P, q: P, r: P) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
const crosses = (a: P, b: P, c: P, d: P) => side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);

describe("mapGeometry on real course shapes", () => {
  it("matches the mockup's Control Systems layout (design/ch.js)", () => {
    const view = deriveCourse(course("control-systems", [6, 6, 6, 7, 5, 4, 4]), new Set());
    const pts = mapGeometry(view, { w: 400, h: 260 }).points.map(p => [+p.x.toFixed(2), +p.y.toFixed(2)]);
    expect(pts).toEqual([[131.37, 87.22], [41.22, 67.33], [34.55, 156.08], [111.02, 201.61], [209.01, 200.22], [287.32, 216.61], [306.41, 148.23], [366, 109.62], [269.27, 103.56]]);
  });
  it("keeps a 200-lesson, 8-section course inside the box with no crossing legs", () => {
    for (let s = 0; s < 40; s++) {
      const view = deriveCourse(course(`big-course-${s}`, Array(8).fill(25)), new Set());
      const pts = mapGeometry(view, { w: 400, h: 260 }).points;
      for (const p of pts) {
        expect(p.x).toBeGreaterThanOrEqual(34); expect(p.x).toBeLessThanOrEqual(366);
        expect(p.y).toBeGreaterThanOrEqual(34); expect(p.y).toBeLessThanOrEqual(226);
      }
      for (let i = 0; i < pts.length - 1; i++) for (let j = i + 2; j < pts.length - 1; j++) {
        expect(crosses(pts[i], pts[i + 1], pts[j], pts[j + 1]), `big-course-${s}: legs ${i} and ${j} cross`).toBe(false);
      }
    }
  });
});
