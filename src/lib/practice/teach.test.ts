import { describe, expect, it } from "vitest";
import { level, parseTaught, teachLessonsText, TEACH_MAX_TOTAL_CHARS, teachUserText } from "./teach";

const base = { lead: "", options: [], answer_index: -1, answer_value: 0, unit: "", tolerance: 0, rubric: [], model: "", explanation: "Because.", lesson_id: "l2" };
const o = { concepts: ["airflow"], lessonIds: ["l1", "l2"] };

describe("Teach me", () => {
  it("pitches the level from mastery and the last answer", () => {
    expect(level(null)).toBe("foundation");
    expect(level(55)).toBe("applied");
    expect(level(85)).toBe("stretch");
    expect(level(85, { score: 0 })).toBe("applied");
    expect(level(30, { score: 0.2 })).toBe("foundation");
  });

  it("turns each kind into a valid question", () => {
    const c = parseTaught(JSON.stringify({ ...base, kind: "choice", prompt: "Which?", options: ["a", "b", "c"], answer_index: 2 }), o)!;
    expect(c.question).toMatchObject({ kind: "choice", answer: 2, concepts: ["airflow"] });
    expect(c.lessonId).toBe("l2");
    const n = parseTaught(JSON.stringify({ ...base, kind: "numeric", prompt: "How much?", answer_value: 12.5, unit: "kW", tolerance: 0, lesson_id: "nope" }), o)!;
    expect(n.question).toMatchObject({ kind: "numeric", answer: 12.5, unit: "kW", tolerance: 0.02 });
    expect(n.lessonId).toBe("l1");
    const w = parseTaught("```json\n" + JSON.stringify({ ...base, kind: "written", prompt: "Explain", rubric: ["one", " ", "two"], model: "Model." }) + "\n```", o)!;
    expect(w.question).toMatchObject({ kind: "written", rubric: ["one", "two"] });
  });

  it("rejects questions that don't hold together", () => {
    expect(parseTaught("not json", o)).toBeNull();
    expect(parseTaught(JSON.stringify({ ...base, kind: "choice", prompt: "Which?", options: ["a", "b"], answer_index: 3 }), o)).toBeNull();
    expect(parseTaught(JSON.stringify({ ...base, kind: "written", prompt: "Explain", rubric: [], model: "M" }), o)).toBeNull();
  });

  it("caps the lesson text and lists what was asked", () => {
    const big = teachLessonsText(Array.from({ length: 6 }, (_, k) => ({ id: `l${k}`, title: `L${k}`, body: "x".repeat(20_000) })));
    expect(big.length).toBeLessThan(TEACH_MAX_TOTAL_CHARS + 1000);
    const u = teachUserText({ course: "C", concepts: [{ id: "airflow", title: "Airflow" }], mastery: 42, asked: ["Q one"], last: { kind: "choice", score: 0 } });
    expect(u).toContain("Q one");
    expect(u).toContain("missed");
    expect(u).toContain("42 of 100");
  });
});
