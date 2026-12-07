import { describe, expect, it } from "vitest";
import { blocker, passed } from "./rule";
import { createCourseStore } from "@/lib/store/store";
import type { CourseMeta } from "@/lib/content/schema";

const strict = { id: "c", title: "C", subtitle: "", code: "CC", reward: { title: "r" }, passPercent: 70, sections: [{ id: "s", title: "S", lessons: [
  { id: "q", title: "Q", type: "check", source: { name: "x" }, sectionId: "s", questions: [] },
  { id: "e", title: "E", type: "exercise", source: { name: "x" }, sectionId: "s", goal: "g", steps: ["a", "Submit part 2"], hints: [] },
] }] } as unknown as CourseMeta;

describe("course pass rule", () => {
  it("counts a check as passed from the pass mark up", () => {
    expect(passed(3, 4, 70)).toBe(true);
    expect(passed(2, 4, 70)).toBe(false);
    expect(passed(4, 5, 70)).toBe(true);
    expect(passed(3, 5, 70)).toBe(false);
  });
  it("holds a check until passed and an exercise until every step is ticked", () => {
    expect(blocker(strict, "q", undefined)).toMatch(/70 percent/);
    expect(blocker(strict, "e", { steps: [0], passed: false })).toMatch(/every step/);
    expect(blocker(strict, "e", { steps: [0, 1] })).toBeNull();
    expect(blocker({ ...strict, passPercent: undefined }, "q", undefined)).toBeNull();
  });
  it("issues the certificate only once both are met", () => {
    const s = createCourseStore();
    s.getState().complete(strict, "q"); s.getState().complete(strict, "e");
    expect(Object.keys(s.getState().records.completion)).toEqual([]);
    s.getState().saveWork("c", "q", { passed: true }); s.getState().complete(strict, "q");
    expect(s.getState().records.certificate.c).toBeUndefined();
    s.getState().saveWork("c", "e", { steps: [0, 1] }); s.getState().complete(strict, "e");
    expect(s.getState().records.certificate.c).toBeDefined();
  });
});
