import { z } from "zod";

const Source = z.object({ name: z.string().min(1), url: z.string().url().optional() }).strict();
const Link = z.object({ label: z.string().min(1), url: z.string().url(), kind: z.enum(["article", "pdf", "docs", "video", "book"]).optional() }).strict();
const Common = { id: z.string().regex(/^[a-z0-9-]+$/), title: z.string().min(1), source: Source, links: z.array(Link).optional() };

export const Question = z.object({
  prompt: z.string().min(1),
  figure: z.string().optional(),           // name of a figure component in src/components/lesson/figures
  options: z.array(z.string().min(1)).min(2).max(5),
  answer: z.number().int().min(0),
  explanation: z.string().min(1),
}).strict().refine(q => q.answer < q.options.length, { message: "answer index out of range" });

export const LessonFrontmatterSchema = z.discriminatedUnion("type", [
  z.object({ ...Common, type: z.literal("video"), youtubeId: z.string().regex(/^[A-Za-z0-9_-]{11}$/), start: z.number().int().min(0).optional(), focus: z.array(z.string()).optional() }).strict(),
  z.object({ ...Common, type: z.literal("reading"), lede: z.string().optional() }).strict(),
  /** a reading with one or more videos embedded in the text */
  z.object({ ...Common, type: z.literal("mixed"), lede: z.string().optional() }).strict(),
  z.object({ ...Common, type: z.literal("check"), questions: z.array(Question).min(1) }).strict(),
  z.object({ ...Common, type: z.literal("exercise"), goal: z.string().min(1), steps: z.array(z.string().min(1)).min(1), hints: z.array(z.string()).default([]) }).strict(),
]);
export type LessonFrontmatter = z.infer<typeof LessonFrontmatterSchema>;
export type LessonType = LessonFrontmatter["type"];

export const CourseFileSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1),
  subtitle: z.string(),
  code: z.string().regex(/^[A-Z]{2}$/),
  reward: z.object({ title: z.string().min(1), why: z.string().optional() }).strict(),
  /** when set, checks must be passed at this score and exercise steps ticked before they count */
  passPercent: z.number().int().min(1).max(100).optional(),
  sections: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]+$/), title: z.string().min(1), lessons: z.array(z.string()).min(1) }).strict()).min(1),
}).strict().superRefine((c, ctx) => {
  const seen = new Set<string>();
  c.sections.forEach((s, i) => s.lessons.forEach((l, j) => {
    if (seen.has(l)) ctx.addIssue({ code: "custom", message: `duplicate lesson id "${l}"`, path: ["sections", i, "lessons", j] });
    seen.add(l);
  }));
});
export type CourseFile = z.infer<typeof CourseFileSchema>;

/** What client components receive: everything except MDX bodies. */
export type LessonMeta = LessonFrontmatter & { sectionId: string };
export type CourseMeta = Omit<CourseFile, "sections"> & {
  /** set on the owner's private courses, which come from the database instead of the build */
  private?: boolean;
  sections: { id: string; title: string; lessons: LessonMeta[] }[];
};
