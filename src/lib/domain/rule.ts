import type { CourseMeta } from "@/lib/content/schema";

/** Courses with a `passPercent` only let a check be completed once passed, and an exercise once every step is ticked. */
export const passed = (right: number, total: number, percent: number) => total > 0 && right * 100 >= percent * total;

/** Why this lesson can't be marked complete yet, or null. */
export function blocker(course: CourseMeta, lessonId: string, work: { passed?: boolean; steps?: number[] } | undefined): string | null {
  if (!course.passPercent) return null;
  const lesson = course.sections.flatMap(s => s.lessons).find(l => l.id === lessonId);
  if (lesson?.type === "check" && !work?.passed) return `Pass this check first: score at least ${course.passPercent} percent. A right second try counts for half a point.`;
  if (lesson?.type === "exercise" && lesson.steps.some((_, i) => !work?.steps?.includes(i))) return "Tick every step first, including each part.";
  return null;
}
