import type { CourseMeta, LessonMeta, LessonSource } from "@/lib/content/schema";

const unique = (list: LessonSource[]) => {
  const seen = new Set<string>();
  return list.filter(s => { const k = s.url ?? s.name.toLowerCase(); return seen.has(k) ? false : !!seen.add(k); });
};

/** The sources a lesson names itself: its `sources`, and its `source` when that has a page to open. */
const own = (l: LessonMeta): LessonSource[] =>
  unique([...(l.sources ?? []), ...(l.source.url ? [{ name: l.source.name, url: l.source.url, ...(l.type === "video" ? { kind: "video" as const } : {}) }] : [])]);

/**
 * What to credit under a lesson. A check or an exercise that names nothing rests on what its section
 * taught, so it shows that section's sources.
 */
export function lessonSources(course: CourseMeta | undefined, lesson: LessonMeta): { from: "lesson" | "section"; items: LessonSource[] } {
  const mine = own(lesson);
  if (mine.length || (lesson.type !== "check" && lesson.type !== "exercise")) return { from: "lesson", items: mine };
  const section = course?.sections.find(s => s.id === lesson.sectionId);
  // a video is credited by its channel alone, which says too little away from its own lesson
  const named = (l: LessonMeta) => own(l).map(s => (s.url === l.source.url && l.type === "video" ? { ...s, name: `${s.name}, the video in “${l.title}”` } : s));
  return { from: "section", items: unique((section?.lessons ?? []).flatMap(named)) };
}
