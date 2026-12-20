import type { CourseMeta } from "@/lib/content/schema";

/** The name every lesson of a course created in the app carries as its source. */
export const MADE_SOURCE = "CourseHub AI";

/** Whether a course was created in the app (rather than imported or published). */
export const madeInApp = (meta: CourseMeta) => meta.sections.every(s => s.lessons.every(l => l.source.name === MADE_SOURCE));
