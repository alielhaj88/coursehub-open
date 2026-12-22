import { describe, expect, it } from "vitest";
import { loadCourse, listCourseIds } from "@/lib/content/load";
import { MAX_LESSON_CHARS, MAX_SENT_TURNS, MAX_TURN_CHARS, MAX_TURNS, systemPrompt, trimHistory, turnsToSend, TutorRequest } from "./prompt";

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

describe("turnsToSend", () => {
  const chat = (n: number) => Array.from({ length: n }, (_, i) => ({ role: i % 2 ? "assistant" as const : "user" as const, content: `t${i}` }));

  it("sends only the latest turns of a long saved chat, ending with the new question", () => {
    const sent = turnsToSend(chat(61));
    expect(sent).toHaveLength(MAX_SENT_TURNS);
    expect(sent.at(-1)!.content).toBe("t60");
    expect(TutorRequest.safeParse({ courseId: "a", lessonId: "b", messages: sent }).success).toBe(true);
  });

  it("drops empty turns and cuts long ones", () => {
    const sent = turnsToSend([{ role: "user", content: "x".repeat(MAX_TURN_CHARS + 10) }, { role: "assistant", content: " " }, { role: "user", content: "next" }]);
    expect(sent).toHaveLength(2);
    expect(sent[0].content).toHaveLength(MAX_TURN_CHARS);
  });
});

describe("TutorRequest", () => {
  it("accepts a long chat from an older page (the route keeps only the latest turns)", () => {
    const turns = Array.from({ length: 61 }, (_, i) => ({ role: i % 2 ? "assistant" as const : "user" as const, content: `t${i}` }));
    expect(TutorRequest.safeParse({ courseId: "a", lessonId: "b", messages: turns }).success).toBe(true);
  });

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
    expect(p).toContain("Markdown quote");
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
