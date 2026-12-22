import { describe, expect, it } from "vitest";
import type { CourseMeta, LessonMeta } from "@/lib/content/schema";
import { lessonSources } from "./sources";

const L = (o: object) => ({ title: "T", type: "reading", source: { name: "CourseHub AI" }, sectionId: "s1", ...o }) as unknown as LessonMeta;
const a = L({ id: "a", sources: [{ name: "Doc", url: "https://a.org/x" }, { name: "A book", kind: "book" }] });
const b = L({ id: "b", source: { name: "Doc again", url: "https://a.org/x" } });
const check = L({ id: "c", type: "check" }), ex = L({ id: "e", type: "exercise", sources: [{ name: "Data", url: "https://d.org" }] });
const other = L({ id: "z", sectionId: "s2", sources: [{ name: "Elsewhere", url: "https://z.org" }] });
const course = { sections: [{ id: "s1", title: "S1", lessons: [a, b, check, ex] }, { id: "s2", title: "S2", lessons: [other] }] } as unknown as CourseMeta;

describe("lessonSources", () => {
  it("gives a lesson its own sources, or its source page", () => {
    expect(lessonSources(course, a).items.map(s => s.name)).toEqual(["Doc", "A book"]);
    expect(lessonSources(course, b)).toEqual({ from: "lesson", items: [{ name: "Doc again", url: "https://a.org/x" }] });
  });
  it("credits a check with its own section's sources, each once", () => {
    const r = lessonSources(course, check);
    expect(r.from).toBe("section");
    expect(r.items.map(s => s.name)).toEqual(["Doc", "A book", "Data"]);
  });
  it("prefers what an exercise names, and never borrows for a reading", () => {
    expect(lessonSources(course, ex).items).toHaveLength(1);
    expect(lessonSources(course, L({ id: "x" })).items).toEqual([]);
  });
});
