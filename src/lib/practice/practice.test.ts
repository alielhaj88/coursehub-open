import { describe, expect, it } from "vitest";
import type { Attempt } from "@/lib/store/types";
import { band, bandUp, masteryOf, masteryByConcept, weakSpots } from "./mastery";
import { numericRight, parseNumber, capAnswer, ANSWER_CAP } from "./attempts";
import { dueReviews, entersQueue, gradeOf, isDue, schedule, Rating } from "./review";
import { buildSession, mistakes } from "./session";
import { parseGrade, scoreOf } from "./grade";
import { courseConcepts, courseItems, questionId } from "./items";
import { CourseFileSchema, LessonFrontmatterSchema, type CourseMeta } from "@/lib/content/schema";

const DAY = 86_400_000;
const T0 = Date.parse("2026-12-01T10:00:00Z");
let n = 0;
const att = (p: Partial<Attempt> & { score: number }, daysAgo = 0, now = T0): Attempt => {
  const at = new Date(now - daysAgo * DAY + n++).toISOString();
  return { id: `a${n}`, courseId: "c", lessonId: "l", itemId: p.itemId ?? `i${n}`, kind: "choice", concepts: ["x"], first: true, source: "lesson", at, updatedAt: at, ...p };
};

describe("mastery", () => {
  it("has no score before any attempt", () => {
    expect(masteryOf([]).score).toBeNull();
    expect(band(null)).toBe("new");
  });
  it("three right first tries reach solid", () => {
    const m = masteryOf([att({ score: 1 }), att({ score: 1 }), att({ score: 1 })], T0);
    expect(m.score).toBe(75);
    expect(band(m.score)).toBe("solid");
  });
  it("a miss after them drops a band", () => {
    const m = masteryOf([att({ score: 1 }), att({ score: 1 }), att({ score: 1 }), att({ score: 0 })], T0);
    expect(band(m.score)).toBe("building");
  });
  it("retries count for less than first tries", () => {
    const first = masteryOf([att({ score: 1 }), att({ score: 1 })], T0).score!;
    const retry = masteryOf([att({ score: 1, first: false }), att({ score: 1, first: false })], T0).score!;
    expect(retry).toBeLessThan(first);
  });
  it("fades without practice, and keeps the peak", () => {
    const list = [att({ score: 1 }), att({ score: 1 }), att({ score: 1 })];
    const later = masteryOf(list, T0 + 30 * DAY);
    expect(later.score!).toBeLessThan(masteryOf(list, T0).score!);
    expect(later.peak!).toBeGreaterThan(later.score!);
    expect(later.score!).toBeGreaterThanOrEqual(Math.floor(later.peak! / 2));
  });
  it("fades more slowly for concepts practised on more days", () => {
    const oneDay = [att({ score: 1 }, 0), att({ score: 1 }, 0), att({ score: 1 }, 0)];
    const spread = [att({ score: 1 }, 20), att({ score: 1 }, 10), att({ score: 1 }, 0)];
    const at = T0 + 20 * DAY;
    expect(masteryOf(spread, at).score!).toBeGreaterThan(masteryOf(oneDay, at).score!);
  });
  it("partial credit sits between right and wrong", () => {
    const half = masteryOf([att({ score: 0.5, kind: "written" }), att({ score: 0.5, kind: "written" })], T0).score!;
    expect(half).toBeGreaterThan(masteryOf([att({ score: 0 }), att({ score: 0 })], T0).score!);
    expect(half).toBeLessThan(masteryOf([att({ score: 1 }), att({ score: 1 })], T0).score!);
  });
  it("splits by concept and lists weak spots lowest first", () => {
    const m = masteryByConcept([att({ score: 0, concepts: ["a"] }), att({ score: 1, concepts: ["b"] }), att({ score: 1, concepts: ["b"] }), att({ score: 1, concepts: ["b"] }), att({ score: 0.6, concepts: ["c"] })], T0);
    expect(weakSpots(m)).toEqual(["a", "c"]);
  });
  it("reports a band moving up, not down", () => {
    const before = masteryOf([att({ score: 1 }), att({ score: 1 })], T0);
    const after = masteryOf([att({ score: 1 }), att({ score: 1 }), att({ score: 1 })], T0);
    expect(bandUp(before, after)).toBe("solid");
    expect(bandUp(after, before)).toBeNull();
  });
});

describe("answers", () => {
  it("checks numbers within tolerance", () => {
    expect(numericRight(23.3, { answer: 23 })).toBe(true);
    expect(numericRight(24, { answer: 23 })).toBe(false);
    expect(numericRight(24, { answer: 23, tolerance: 0.05 })).toBe(true);
    expect(numericRight(0.4, { answer: 0, abs: 0.5 })).toBe(true);
    expect(numericRight(NaN, { answer: 1 })).toBe(false);
  });
  it("reads typed numbers", () => {
    expect(parseNumber("1,250")).toBe(1250);
    expect(parseNumber(" -3.5 ")).toBe(-3.5);
    expect(parseNumber("2e3")).toBe(2000);
    expect(parseNumber("abc")).toBeNaN();
    expect(parseNumber("")).toBeNaN();
  });
  it("caps stored answers", () => {
    expect(capAnswer("x".repeat(2000))!.length).toBe(ANSWER_CAP);
    expect(capAnswer(undefined)).toBeUndefined();
  });
});

describe("review queue", () => {
  it("lets misses and flashcards in", () => {
    expect(entersQueue("choice", 0, true)).toBe(true);
    expect(entersQueue("choice", 1, true)).toBe(false);
    expect(entersQueue("choice", 0, false)).toBe(false);
    expect(entersQueue("card", 1, true)).toBe(true);
    expect(entersQueue("written", 0.5, true)).toBe(true);
  });
  it("brings misses back sooner than right answers", () => {
    const now = new Date(T0);
    const miss = schedule(undefined, "l", gradeOf(0), now);
    const right = schedule(undefined, "l", Rating.Good, now);
    expect(Date.parse(miss.due)).toBeLessThanOrEqual(Date.parse(right.due));
    const again = schedule({ ...right, courseId: "c", itemId: "i", updatedAt: "" }, "l", Rating.Good, new Date(Date.parse(right.due)));
    expect(Date.parse(again.due) - Date.parse(right.due)).toBeGreaterThan(Date.parse(right.due) - T0);
  });
  it("lists due items by local day", () => {
    const r = { courseId: "c", itemId: "i", lessonId: "l", due: new Date(T0).toISOString(), stability: 1, difficulty: 5, reps: 1, lapses: 0, state: 2, updatedAt: "" };
    expect(isDue(r, new Date(T0 + DAY))).toBe(true);
    expect(isDue(r, new Date(T0 - 2 * DAY))).toBe(false);
    expect(dueReviews({ a: r, b: { ...r, courseId: "d" }, c: { ...r, deleted: true } }, "c", new Date(T0 + DAY))).toHaveLength(1);
  });
});

const meta: CourseMeta = {
  id: "c", title: "Course", subtitle: "", code: "CC", reward: { title: "r" },
  concepts: [{ id: "flow", title: "Airflow", section: "s1" }],
  sections: [{ id: "s1", title: "S1", lessons: [
    { id: "r1", title: "Reading", type: "reading", source: { name: "x" }, sectionId: "s1", cards: [{ id: "card-1", front: "F", back: "B", concepts: ["flow"] }] },
    { id: "k1", title: "Check", type: "check", source: { name: "x" }, sectionId: "s1", questions: [
      { prompt: "Q1", options: ["a", "b"], answer: 0, explanation: "e", concepts: ["flow"] },
      { prompt: "Q2", kind: "numeric", answer: 23, explanation: "e" },
      { id: "w1", prompt: "Q3", kind: "written", rubric: ["p1", "p2"], model: "m" },
    ] },
  ] }],
};

describe("items and concepts", () => {
  it("gives questions stable ids and falls back to the lesson as concept", () => {
    const items = courseItems(meta);
    expect([...items.keys()]).toEqual(["card-1", "k1-q1", "k1-q2", "w1"]);
    expect(items.get("k1-q2")!.concepts).toEqual(["lesson-k1"]);
    expect(questionId("k1", { prompt: "p", options: ["a", "b"], answer: 0, explanation: "e" }, 0)).toBe("k1-q1");
  });
  it("lists declared and fallback concepts", () => {
    const c = courseConcepts(meta);
    expect(c.get("flow")!.title).toBe("Airflow");
    expect(c.get("flow")!.lessonIds).toEqual(["r1", "k1"]);
    expect(c.get("lesson-k1")!.title).toBe("Check");
  });
  it("builds a concept session: due first, then misses, then new", () => {
    const items = courseItems(meta);
    const attempts = [att({ itemId: "k1-q1", score: 0, concepts: ["flow"] })];
    const s = buildSession({ items, due: [], attempts, concept: "flow" });
    expect(s.map(x => x.id)).toEqual(["k1-q1", "card-1"]);
    expect(buildSession({ items, due: [{ courseId: "c", itemId: "w1", lessonId: "k1", due: "", stability: 1, difficulty: 1, reps: 1, lapses: 0, state: 1, updatedAt: "" }], attempts }).map(x => x.id)).toEqual(["w1"]);
  });
  it("lists mistakes once per item, newest first", () => {
    const list = [att({ itemId: "q", score: 0 }), att({ itemId: "q", score: 1, first: false }), att({ itemId: "r", score: 0 }), att({ itemId: "s", score: 1 })];
    expect(mistakes(list).map(a => a.itemId)).toEqual(["r"]);
  });
});

describe("grading", () => {
  it("scores marks with partial credit", () => {
    expect(scoreOf([{ mark: "met" }, { mark: "partial" }, { mark: "missed" }, { mark: "met" }])).toBe(0.63);
  });
  it("parses the model's JSON and rejects the wrong length", () => {
    const ok = parseGrade(JSON.stringify({ points: [{ mark: "met", note: "" }, { mark: "partial", note: "half" }], feedback: "Good", misconception: null }), 2);
    expect(ok?.score).toBe(0.75);
    expect(parseGrade(JSON.stringify({ points: [{ mark: "met", note: "" }], feedback: "x", misconception: null }), 2)).toBeNull();
    expect(parseGrade("not json", 1)).toBeNull();
  });
});

describe("schema", () => {
  it("accepts concepts, cards and the new question kinds", () => {
    expect(CourseFileSchema.safeParse({ id: "c", title: "t", subtitle: "", code: "CC", reward: { title: "r" }, concepts: [{ id: "a", title: "A" }], sections: [{ id: "s", title: "S", lessons: ["l"] }] }).success).toBe(true);
    const r = LessonFrontmatterSchema.safeParse({ id: "k", title: "K", type: "check", source: { name: "x" }, concepts: ["a"], questions: [
      { prompt: "p", kind: "numeric", answer: 2, unit: "kW", explanation: "e" }, { prompt: "p", kind: "written", rubric: ["x"], model: "m" }, { prompt: "p", options: ["a", "b"], answer: 1, explanation: "e" }] });
    expect(r.success).toBe(true);
    expect(LessonFrontmatterSchema.safeParse({ id: "r", title: "R", type: "reading", source: { name: "x" }, cards: [{ id: "c1", front: "f", back: "b" }] }).success).toBe(true);
  });
  it("rejects a written question without a rubric", () => {
    expect(LessonFrontmatterSchema.safeParse({ id: "k", title: "K", type: "check", source: { name: "x" }, questions: [{ prompt: "p", kind: "written", model: "m" }] }).success).toBe(false);
  });
});
