import type { CourseMeta, LessonMeta } from "@/lib/content/schema";
const L = (id: string, sectionId: string, type: "video" | "reading" | "check" | "exercise" = "video") =>
  ({ id, title: id.toUpperCase(), type, source: { name: "S" }, sectionId, ...(type === "video" ? { youtubeId: "abcdefghijk" } : type === "check" ? { questions: [] } : type === "exercise" ? { goal: "g", steps: ["s"], hints: [] } : {}) }) as unknown as LessonMeta;
export const fixture: CourseMeta = {
  id: "demo", title: "Demo", subtitle: "", code: "DM", reward: { title: "Prize" },
  sections: [
    { id: "s1", title: "One", lessons: [L("a", "s1"), L("b", "s1")] },
    { id: "s2", title: "Two", lessons: [L("c", "s2"), L("d", "s2"), L("e", "s2")] },
    { id: "s3", title: "Three", lessons: [L("f", "s3")] },
  ],
};
