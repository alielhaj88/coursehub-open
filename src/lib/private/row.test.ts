import { describe, expect, it } from "vitest";
import { parseCourseRow } from "./row";

const meta = { id: "mine", title: "Mine", subtitle: "", code: "MI", reward: { title: "r" },
  sections: [{ id: "s", title: "S", lessons: [{ id: "a", title: "A", type: "reading", source: { name: "x" }, sectionId: "s" }] }] };

describe("parseCourseRow", () => {
  it("returns the course marked private, with its bodies", () => {
    const c = parseCourseRow({ meta, bodies: { a: "text" } })!;
    expect(c.meta.private).toBe(true);
    expect(c.meta.sections[0].lessons[0].sectionId).toBe("s");
    expect(c.bodies.a).toBe("text");
  });
  it("rejects anything that could crash a screen", () => {
    expect(parseCourseRow(null)).toBeNull();
    expect(parseCourseRow({ meta })).toBeNull();
    expect(parseCourseRow({ meta: { ...meta, sections: [] }, bodies: {} })).toBeNull();
    expect(parseCourseRow({ meta: { ...meta, sections: [{ id: "s", title: "S", lessons: [{ id: "a" }] }] }, bodies: {} })).toBeNull();
  });
});
