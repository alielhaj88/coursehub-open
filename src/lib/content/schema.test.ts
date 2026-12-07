import { describe, it, expect } from "vitest";
import { CourseFileSchema, LessonFrontmatterSchema } from "./schema";

describe("content schema", () => {
  it("accepts a valid course file", () => {
    const r = CourseFileSchema.safeParse({
      id: "control-systems", title: "Control Systems", subtitle: "x", code: "CS",
      reward: { title: "CourseHub certificate", why: "y" },
      sections: [{ id: "modeling", title: "Modeling", lessons: ["a", "b"] }],
    });
    expect(r.success).toBe(true);
  });
  it("rejects duplicate lesson ids across sections", () => {
    const r = CourseFileSchema.safeParse({
      id: "c", title: "C", subtitle: "", code: "CC", reward: { title: "R" },
      sections: [{ id: "s1", title: "S1", lessons: ["a"] }, { id: "s2", title: "S2", lessons: ["a"] }],
    });
    expect(r.success).toBe(false);
  });
  it("reports duplicate lesson ids at the offending path", () => {
    const r = CourseFileSchema.safeParse({
      id: "c", title: "C", subtitle: "", code: "CC", reward: { title: "R" },
      sections: [{ id: "s1", title: "S1", lessons: ["a"] }, { id: "s2", title: "S2", lessons: ["b", "a"] }],
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].path).toEqual(["sections", 1, "lessons", 1]);
  });
  it("requires youtubeId for video lessons and forbids end/duration", () => {
    expect(LessonFrontmatterSchema.safeParse({ id: "a", title: "A", type: "video", source: { name: "B" } }).success).toBe(false);
    expect(LessonFrontmatterSchema.safeParse({ id: "a", title: "A", type: "video", source: { name: "B" }, youtubeId: "abcdefghijk", start: 130 }).success).toBe(true);
    expect(LessonFrontmatterSchema.safeParse({ id: "a", title: "A", type: "video", source: { name: "B" }, youtubeId: "abcdefghijk", duration: 9 }).success).toBe(false);
  });
  it("accepts a mixed lesson (reading with embedded videos) and rejects a youtubeId on it", () => {
    const base = { id: "m", title: "M", type: "mixed", source: { name: "B" } };
    expect(LessonFrontmatterSchema.safeParse(base).success).toBe(true);
    expect(LessonFrontmatterSchema.safeParse({ ...base, youtubeId: "abcdefghijk" }).success).toBe(false);
  });
  it("validates check questions: answer must be one of the options", () => {
    const base = { id: "q", title: "Q", type: "check", source: { name: "CourseHub" } };
    expect(LessonFrontmatterSchema.safeParse({ ...base, questions: [{ prompt: "p", options: ["a", "b"], answer: 1, explanation: "e" }] }).success).toBe(true);
    expect(LessonFrontmatterSchema.safeParse({ ...base, questions: [{ prompt: "p", options: ["a", "b"], answer: 5, explanation: "e" }] }).success).toBe(false);
  });
});
