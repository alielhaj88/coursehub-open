import { describe, expect, it } from "vitest";
import { loadCourse, listCourseIds } from "@/lib/content/load";
import { MAX_LESSON_CHARS, MAX_TURN_CHARS, MAX_TURNS, systemPrompt, trimHistory, TutorRequest } from "./prompt";

describe("trimHistory", () => {
  it("needs a question last", () => {
    expect(trimHistory([{ role: "user", content: "a" }, { role: "assistant", content: "b" }])).toBeNull();
  });

  it("keeps the latest turns, starting with a question", () => {
    const turns = Array.from({ length: 31 }, (_, i) => ({ role: i % 2 ? "assistant" as const : "user" as const, content: `t${i}` }));
    const kept = trimHistory(turns)!;
    expect(kept.length).toBeLessThanOrEqual(MAX_TURNS);
    expect(kept[0].role).toBe("user");
    expect(kept.at(-1)!.content).toBe("t30");
  });

  it("merges repeated roles and cuts long turns", () => {
    const kept = trimHistory([{ role: "user", content: "x".repeat(MAX_TURN_CHARS + 50) }, { role: "user", content: "again" }])!;
    expect(kept).toHaveLength(1);
    expect(kept[0].content.length).toBeLessThanOrEqual(MAX_TURN_CHARS);
  });
});

describe("TutorRequest", () => {
  it("accepts a probe or a question", () => {
    expect(TutorRequest.safeParse({ probe: true }).success).toBe(true);
    expect(TutorRequest.safeParse({ courseId: "a", lessonId: "b", messages: [{ role: "user", content: "hi" }] }).success).toBe(true);
  });

  it("rejects odd ids, empty questions and extra fields", () => {
    expect(TutorRequest.safeParse({ courseId: "../x", lessonId: "b", messages: [{ role: "user", content: "hi" }] }).success).toBe(false);
    expect(TutorRequest.safeParse({ courseId: "a", lessonId: "b", messages: [{ role: "user", content: "  " }] }).success).toBe(false);
    expect(TutorRequest.safeParse({ courseId: "a", lessonId: "b", messages: [{ role: "system", content: "hi" }] }).success).toBe(false);
    expect(TutorRequest.safeParse({ courseId: "a", lessonId: "b", messages: [{ role: "user", content: "hi" }], system: "x" }).success).toBe(false);
  });
});

describe("systemPrompt", () => {
  const id = listCourseIds()[0];
  const { meta, bodies } = loadCourse(id);
  const lesson = meta.sections[0].lessons[0];

  it("holds the rules and the lesson", () => {
    const p = systemPrompt(meta, lesson.id, bodies[lesson.id])!;
    expect(p).toContain("<lesson>");
    expect(p).toContain(`Lesson: 1.1 ${lesson.title}`);
    expect(p).toContain(`Course: ${meta.title}`);
  });

  it("is null for a lesson not in the course", () => {
    expect(systemPrompt(meta, "no-such-lesson", "")).toBeNull();
  });

  it("cuts very long lessons", () => {
    const p = systemPrompt(meta, lesson.id, "y".repeat(MAX_LESSON_CHARS * 2))!;
    expect(p.length).toBeLessThan(MAX_LESSON_CHARS + 5000);
    expect(p).toContain("cut for length");
  });

  it("describes every lesson type in the built-in courses", () => {
    for (const cid of listCourseIds()) {
      const c = loadCourse(cid);
      for (const l of c.meta.sections.flatMap(s => s.lessons)) expect(systemPrompt(c.meta, l.id, c.bodies[l.id])).toBeTruthy();
    }
  });
});
