import { z } from "zod";

const Source = z.object({ name: z.string().min(1), url: z.string().url().optional() }).strict();
const Link = z.object({ label: z.string().min(1), url: z.string().url(), kind: z.enum(["article", "pdf", "docs", "video", "book"]).optional() }).strict();
/** A work the lesson draws on. No `url` for a book or a standard that isn't online. */
const LessonSource = z.object({ name: z.string().min(1).max(200), url: z.string().url().optional(), kind: z.enum(["article", "pdf", "docs", "video", "book"]).optional() }).strict();
export type LessonSource = z.infer<typeof LessonSource>;
const Slug = z.string().regex(/^[a-z0-9-]+$/);
/** Concept ids an item practices. Untagged items count toward their lesson's concepts, or the lesson itself. */
const Concepts = z.array(Slug).max(8).optional();
/** A stable id for a practice item (question or card). Unique within the course. */
const ItemId = z.string().regex(/^[a-z0-9-]+$/).max(80).optional();

const QBase = { id: ItemId, concepts: Concepts, prompt: z.string().min(1),
  /** a nudge shown on request before answering: points at the idea or first step, never the answer */
  hint: z.string().min(1).max(300).optional(),
  figure: z.string().optional() /* a component in src/components/lesson/figures */ };
export const ChoiceQuestion = z.object({
  ...QBase,
  kind: z.literal("choice").optional(),
  options: z.array(z.string().min(1)).min(2).max(5),
  answer: z.number().int().min(0),
  explanation: z.string().min(1),
}).strict().refine(q => q.answer < q.options.length, { message: "answer index out of range" });
/** A number typed in. Right when within `tolerance` (a fraction of the answer, default 2 percent) or `abs`. */
export const NumericQuestion = z.object({
  ...QBase,
  kind: z.literal("numeric"),
  answer: z.number().finite(),
  tolerance: z.number().min(0).max(1).optional(),
  abs: z.number().min(0).optional(),
  unit: z.string().max(24).optional(),
  explanation: z.string().min(1),
}).strict();
/** A written answer, graded against the rubric points (by the AI grader, or by the learner offline). */
export const WrittenQuestion = z.object({
  ...QBase,
  kind: z.literal("written"),
  rubric: z.array(z.string().min(1)).min(1).max(6),
  model: z.string().min(1),
  explanation: z.string().optional(),
}).strict();
export const Question = z.union([ChoiceQuestion, NumericQuestion, WrittenQuestion]);
export type Question = z.infer<typeof Question>;
export type ChoiceQ = z.infer<typeof ChoiceQuestion>;
export type NumericQ = z.infer<typeof NumericQuestion>;
export type WrittenQ = z.infer<typeof WrittenQuestion>;

/** A flashcard. Every card joins the review queue. Plain text with $math$ allowed. */
export const Card = z.object({ id: Slug.max(80), front: z.string().min(1), back: z.string().min(1), concepts: Concepts }).strict();
export type Card = z.infer<typeof Card>;

const Common = { id: Slug, title: z.string().min(1), source: Source, sources: z.array(LessonSource).max(12).optional(), links: z.array(Link).optional(), concepts: Concepts, cards: z.array(Card).max(40).optional() };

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
  /** the topics mastery is tracked by; items name them in `concepts` */
  concepts: z.array(z.object({ id: Slug, title: z.string().min(1), section: Slug.optional() }).strict()).max(200).optional(),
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
