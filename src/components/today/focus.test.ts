import { describe, expect, it } from "vitest";
import { deriveCourse } from "@/lib/domain/derive";
import { fixture } from "@/lib/domain/test-fixtures";
import type { CourseMeta } from "@/lib/content/schema";
import type { Records } from "@/lib/store/types";
import { lastActivity, pickFocus, railMilestones, toHalfway } from "./focus";

const other: CourseMeta = { ...fixture, id: "other", title: "Other" };
const rec = (rows: [string, string, string, boolean?][]): Records => ({
  completion: Object.fromEntries(rows.map(([courseId, lessonId, completedAt, deleted]) => [`${courseId}/${lessonId}`, { courseId, lessonId, completedAt, updatedAt: completedAt, deleted }])),
  note: {}, override: {}, certificate: {}, work: {}, profile: {}, attempt: {}, review: {}, saved: {}, item: {}, chat: {},
});
const items = [fixture, other].map(m => ({ view: deriveCourse(m, new Set()) }));

describe("focus course", () => {
  it("falls back to the first course when nothing is completed", () => {
    expect(pickFocus(items, lastActivity(rec([])))?.view.meta.id).toBe("demo");
  });
  it("picks the course with the latest completion", () => {
    const r = rec([["demo", "a", "2026-12-01T10:00:00.000Z"], ["other", "a", "2026-12-03T10:00:00.000Z"], ["demo", "b", "2026-12-02T10:00:00.000Z"]]);
    expect(pickFocus(items, lastActivity(r))?.view.meta.id).toBe("other");
  });
  it("ignores deleted completions", () => {
    const r = rec([["demo", "a", "2026-12-01T10:00:00.000Z"], ["other", "a", "2026-12-03T10:00:00.000Z", true]]);
    expect(pickFocus(items, lastActivity(r))?.view.meta.id).toBe("demo");
  });
  it("is undefined without courses", () => {
    expect(pickFocus([], new Map())).toBeUndefined();
  });
});

describe("toHalfway", () => {
  it("counts lessons to 50% and stops at zero", () => {
    // fixture has 6 lessons: halfway at 3
    expect(toHalfway(deriveCourse(fixture, new Set()))).toBe(3);
    expect(toHalfway(deriveCourse(fixture, new Set(["a", "b"])))).toBe(1);
    expect(toHalfway(deriveCourse(fixture, new Set(["a", "b", "c", "d"])))).toBe(0);
  });
  it("matches the floored pct for odd totals", () => {
    const odd: CourseMeta = { ...fixture, sections: fixture.sections.slice(1) }; // 4 lessons
    const five: CourseMeta = { ...fixture, sections: [fixture.sections[0], fixture.sections[1]] }; // 5 lessons
    expect(toHalfway(deriveCourse(odd, new Set(["c"])))).toBe(1);
    const v = deriveCourse(five, new Set(["a", "b"]));
    expect(toHalfway(v)).toBe(1);
    expect(deriveCourse(five, new Set(["a", "b", "c"])).pct).toBeGreaterThanOrEqual(50);
  });
});

describe("railMilestones", () => {
  // 12 sections of 2 lessons: halfway is the 12th lesson, the end of section 6
  const base = fixture.sections[0].lessons[0];
  const twelve: CourseMeta = {
    ...fixture,
    sections: Array.from({ length: 12 }, (_, i) => ({
      id: `s${i + 1}`, title: `S${i + 1}`,
      lessons: [0, 1].map(j => ({ ...base, id: `l${i * 2 + j + 1}`, sectionId: `s${i + 1}` })),
    })),
  };
  const upTo = (n: number) => new Set(Array.from({ length: n }, (_, i) => `l${i + 1}`));
  const list = (n: number) => railMilestones(deriveCourse(twelve, upTo(n))).map(m => `${m.label}:${m.toGo}`);

  it("shows the current section's end, then halfway, then the finish", () => {
    expect(list(0)).toEqual(["Section 1 done:2", "Halfway:12", "Finish:24"]);
    expect(list(3)).toEqual(["Section 2 done:1", "Halfway:9", "Finish:21"]);
  });

  it("in the halfway section, shows halfway and then the next section instead of the current one", () => {
    expect(list(10)).toEqual(["Halfway:2", "Section 7 done:4", "Finish:14"]);
    expect(list(11)).toEqual(["Halfway:1", "Section 7 done:3", "Finish:13"]);
  });

  it("past halfway, goes back to the current section", () => {
    expect(list(12)).toEqual(["Halfway:0", "Section 7 done:2", "Finish:12"]);
    expect(list(15)).toEqual(["Halfway:0", "Section 8 done:1", "Finish:9"]);
  });

  it("doesn't list the last section's end next to the finish", () => {
    expect(list(22)).toEqual(["Halfway:0", "Finish:2"]);
    expect(list(24)).toEqual(["Halfway:0", "Finish:0"]);
  });

  it("orders by lessons to go when lessons were done out of order", () => {
    // sections 3 to 6 done first: halfway is 4 lessons away, section 1's end is 2
    const done = new Set(["l5", "l6", "l7", "l8", "l9", "l10", "l11", "l12"]);
    expect(railMilestones(deriveCourse(twelve, done)).map(m => m.label)).toEqual(["Section 1 done", "Halfway", "Finish"]);
  });
});
