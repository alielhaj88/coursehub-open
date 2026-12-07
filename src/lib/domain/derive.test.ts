import { describe, it, expect } from "vitest";
import { deriveCourse } from "./derive";
import { fixture } from "./test-fixtures";
import type { CourseMeta, LessonMeta } from "@/lib/content/schema";

const done = (...ids: string[]) => new Set(ids);

describe("deriveCourse", () => {
  it("not started: section 1 is current, next is first lesson, started=false", () => {
    const v = deriveCourse(fixture, done());
    expect(v.total).toBe(6); expect(v.done).toBe(0); expect(v.started).toBe(false);
    expect(v.sections.map(s => s.state)).toEqual(["current", "ahead", "ahead"]);
    expect(v.next?.id).toBe("a"); expect(v.next?.n).toBe(1);
  });
  it("mid-course: punched, current and ahead sections; lessons to next control", () => {
    const v = deriveCourse(fixture, done("a", "b", "c"));
    expect(v.sections.map(s => s.state)).toEqual(["done", "current", "ahead"]);
    expect(v.sections[1].doneCount).toBe(1);
    expect(v.next?.id).toBe("d"); expect(v.next?.n).toBe(4);
    expect(v.toNextControl).toBe(2);
    expect(v.pct).toBe(50);
  });
  it("out-of-order completion still counts and a later full section is done", () => {
    const v = deriveCourse(fixture, done("f"));
    expect(v.sections.map(s => s.state)).toEqual(["current", "ahead", "done"]);
    expect(v.done).toBe(1);
  });
  it("complete course has no next and no current section", () => {
    const v = deriveCourse(fixture, done("a", "b", "c", "d", "e", "f"));
    expect(v.complete).toBe(true); expect(v.next).toBeNull(); expect(v.currentSection).toBeNull();
  });
  it("applies a lesson order override within a section and numbers lessons globally", () => {
    const v = deriveCourse(fixture, done(), { s2: ["e", "c", "d"] });
    expect(v.sections[1].lessons.map(l => l.id)).toEqual(["e", "c", "d"]);
    expect(v.flat.map(l => l.n)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(v.flat[2].id).toBe("e");
  });
  it("ignores unknown ids in an override and appends lessons missing from it", () => {
    const v = deriveCourse(fixture, done(), { s2: ["zzz", "d"] });
    expect(v.sections[1].lessons.map(l => l.id)).toEqual(["d", "c", "e"]);
  });
  it("floors pct so 100 only shows when complete and 50 never fires early", () => {
    const lessons = Array.from({ length: 200 }, (_, i) => ({ id: `l${i}`, title: "t", type: "reading", source: { name: "S" }, sectionId: "s" }) as unknown as LessonMeta);
    const big = { ...fixture, sections: [{ id: "s", title: "S", lessons }] } as CourseMeta;
    const ids = (n: number) => new Set(lessons.slice(0, n).map(l => l.id));
    expect(deriveCourse(big, ids(199)).pct).toBe(99);
    expect(deriveCourse(big, ids(99)).pct).toBe(49);
    expect(deriveCourse(big, ids(200)).pct).toBe(100);
  });
});
