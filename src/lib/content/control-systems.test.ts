import { describe, expect, it } from "vitest";
import { loadCourse } from "./load";

describe("Control Systems course content", () => {
  const { meta, bodies } = loadCourse("control-systems");
  const lessons = meta.sections.flatMap(s => s.lessons);

  it("has the approved 7 sections and 38 lessons", () => {
    expect(meta.sections.map(s => [s.id, s.lessons.length])).toEqual([
      ["modeling", 6], ["transfer-functions", 6], ["time-response", 6], ["frequency-response", 7],
      ["root-locus", 5], ["pid", 4], ["state-space", 4],
    ]);
    expect(lessons).toHaveLength(38);
  });

  it("uses unique lesson ids", () => {
    expect(new Set(lessons.map(l => l.id)).size).toBe(lessons.length);
  });

  it("keeps the final project last", () => {
    const last = lessons[lessons.length - 1];
    expect(last.title).toBe("Final project: balance an inverted pendulum");
    expect(last.type).toBe("exercise");
  });

  it("gives every check 3 to 5 questions with in-range answers", () => {
    for (const l of lessons) if (l.type === "check") {
      expect(l.questions.length).toBeGreaterThanOrEqual(3);
      expect(l.questions.length).toBeLessThanOrEqual(5);
      for (const q of l.questions) if (q.kind === undefined || q.kind === "choice") expect(q.answer).toBeLessThan(q.options.length);
    }
  });

  it("gives readings a body and exercises 3 to 5 steps with 1 to 3 hints", () => {
    for (const l of lessons) {
      if (l.type === "reading") expect(bodies[l.id].length).toBeGreaterThan(0);
      if (l.type === "exercise") {
        expect(l.steps.length).toBeGreaterThanOrEqual(3);
        expect(l.steps.length).toBeLessThanOrEqual(5);
        expect(l.hints.length).toBeGreaterThanOrEqual(1);
        expect(l.hints.length).toBeLessThanOrEqual(3);
      }
    }
  });
});
