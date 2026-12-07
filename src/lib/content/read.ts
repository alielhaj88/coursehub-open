import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { z } from "zod";
import { CourseFileSchema, LessonFrontmatterSchema, type CourseMeta, type LessonMeta } from "./schema";

const ID_RE = /^[a-z0-9-]+$/;

function fail(file: string, err: unknown): never {
  throw new Error(`Invalid course content in ${path.relative(process.cwd(), file)}:\n${err instanceof z.ZodError ? z.prettifyError(err) : err instanceof Error ? err.message : String(err)}`);
}

/** Reads and validates one course folder under `root`. */
export function readCourse(root: string, courseId: string): { meta: CourseMeta; bodies: Record<string, string> } {
  if (!ID_RE.test(courseId)) throw new Error(`Invalid course id "${courseId}"`);
  const dir = path.join(root, courseId);
  const file = path.join(dir, "course.json");
  let raw: unknown;
  try { raw = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { fail(file, e); }
  const parsed = CourseFileSchema.safeParse(raw);
  if (!parsed.success) fail(file, parsed.error);
  const c = parsed.data;
  if (c.id !== courseId) fail(file, `course id "${c.id}" must equal folder name "${courseId}"`);
  const bodies: Record<string, string> = {};
  const sections = c.sections.map(s => ({
    id: s.id, title: s.title,
    lessons: s.lessons.map((lid): LessonMeta => {
      const lf = path.join(dir, "lessons", `${lid}.mdx`);
      if (!fs.existsSync(lf)) fail(file, `missing lesson file lessons/${lid}.mdx`);
      let data: Record<string, unknown>, content: string;
      try { ({ data, content } = matter(fs.readFileSync(lf, "utf8"))); } catch (e) { fail(lf, e); }
      const fm = LessonFrontmatterSchema.safeParse(data);
      if (!fm.success) fail(lf, fm.error);
      if (fm.data.id !== lid) fail(lf, `frontmatter id "${fm.data.id}" must equal file name "${lid}"`);
      bodies[lid] = content.trim();
      return { ...fm.data, sectionId: s.id };
    }),
  }));
  return { meta: { ...c, sections }, bodies };
}

export const readCourseIds = (root: string): string[] =>
  fs.existsSync(root) ? fs.readdirSync(root).filter(d => fs.existsSync(path.join(root, d, "course.json"))).sort() : [];
