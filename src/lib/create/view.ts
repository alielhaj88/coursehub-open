import type { CourseMeta, LessonMeta } from "@/lib/content/schema";
import type { Outline } from "./spec";

/** An outline drawn as a course (for the map and the lesson list before anything is written). */
export function outlineMeta(o: Outline): CourseMeta {
  return {
    id: "draft", title: o.title, subtitle: o.subtitle, code: o.code, reward: { title: o.reward || "Course certificate" },
    sections: o.sections.map(s => ({
      id: s.id, title: s.title,
      lessons: s.lessons.map(l => ({ id: l.id, title: l.title, type: l.type, source: { name: "CourseHub AI" }, sectionId: s.id, ...(l.type === "check" ? { questions: [] } : l.type === "exercise" ? { goal: "", steps: [], hints: [] } : {}) }) as unknown as LessonMeta),
    })),
  };
}
