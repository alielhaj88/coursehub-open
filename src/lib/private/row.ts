import { z } from "zod";
import { safeUrl } from "@/lib/import/parse";
import { CourseFileSchema, LessonFrontmatterSchema, type CourseMeta, type LessonMeta } from "@/lib/content/schema";

export type PrivateCourse = { meta: CourseMeta; bodies: Record<string, string> };

const Shell = z.object({
  meta: z.object({
    sections: z.array(z.object({ id: z.string(), title: z.string(), lessons: z.array(z.record(z.string(), z.unknown())).min(1) })).min(1),
  }).loose(),
  bodies: z.record(z.string(), z.string()),
});

/** `o` minus one key: the content schemas are strict and reject the fields added after loading. */
const without = <T extends object>(o: T, key: string) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== key)) as T;

/** Every address in an imported course must be a web link: nothing else is ever put in an href. */
function onlyWebLinks(meta: CourseMeta): boolean {
  const ok = (u: string | undefined) => u === undefined || safeUrl(u) !== undefined;
  return meta.sections.every(s => s.lessons.every(l => ok(l.source.url) && (l.links ?? []).every(k => ok(k.url)) && (l.sources ?? []).every(k => ok(k.url))));
}

/**
 * Validates a `courses.data` value (also what the cache holds). Null when unusable.
 * `imported` rows were written by the person's own import, so they get the stricter checks too.
 */
export function parseCourseRow(raw: unknown, imported = false): PrivateCourse | null {
  const row = Shell.safeParse(raw);
  if (!row.success) return null;
  const meta = without(row.data.meta, "private");
  const course = CourseFileSchema.safeParse({
    ...meta,
    sections: meta.sections.map(s => ({ id: s.id, title: s.title, lessons: s.lessons.map(l => l.id) })),
  });
  if (!course.success) return null;
  const sections: CourseMeta["sections"] = [];
  for (const s of meta.sections) {
    const lessons: LessonMeta[] = [];
    for (const lesson of s.lessons) {
      const l = LessonFrontmatterSchema.safeParse(without(lesson, "sectionId"));
      if (!l.success) return null;
      lessons.push({ ...l.data, sectionId: s.id });
    }
    sections.push({ id: s.id, title: s.title, lessons });
  }
  const out: CourseMeta = { ...course.data, sections, private: true };
  if (imported && !onlyWebLinks(out)) return null;
  return { meta: out, bodies: row.data.bodies };
}
