import { z } from "zod";

/*
 * The shapes of in-app course creation, shared by the browser and the server.
 *
 *  Brief    what the learner told the question flow (topic, goal, level, length, practice wanted...)
 *  Outline  what the planner made of it: sections and lessons, each with a focus, plus a short learner
 *           profile the writers work from. The server signs every outline it hands out, so the writers
 *           only ever write lessons a planner planned.
 *  Lesson   one written lesson, as it will be stored (frontmatter + Markdown body).
 *
 * No durations anywhere (DESIGN.md): length is told in lessons.
 */

export const SIZES = {
  crash: { label: "Crash course", lessons: [10, 16] as const, sections: [3, 4] as const, blurb: "The essentials, tight and focused." },
  standard: { label: "Standard", lessons: [20, 28] as const, sections: [5, 6] as const, blurb: "Solid coverage with room for practice." },
  full: { label: "Full course", lessons: [34, 48] as const, sections: [7, 9] as const, blurb: "In depth, from the ground up." },
} as const;
export type Size = keyof typeof SIZES;
/** Visitors on the free tier get a little less room in a full course. */
export const GUEST_MAX_LESSONS = 36;

export const LEVELS = {
  new: { label: "New to it", detail: "Start from zero" },
  basics: { label: "Know the basics", detail: "I’ve seen the core ideas" },
  comfortable: { label: "Comfortable", detail: "I use it, want depth" },
  advanced: { label: "Advanced", detail: "Fill gaps, go further" },
} as const;
export type Level = keyof typeof LEVELS;

export const GOALS = {
  understand: "Understand it properly",
  work: "Use it at work",
  project: "Build a project",
  exam: "Prepare for an exam",
  interview: "Get ready for interviews",
  curious: "Pure curiosity",
} as const;
export type Goal = keyof typeof GOALS;

export const STYLES = {
  intuitive: { label: "Intuition first", detail: "Plain language, analogies, light maths" },
  balanced: { label: "Balanced", detail: "Ideas, then the maths behind them" },
  rigorous: { label: "Rigorous", detail: "Derivations, proofs and precise detail" },
} as const;
export type Style = keyof typeof STYLES;

export const PRACTICE = {
  checks: { label: "Quick checks", detail: "Multiple-choice questions after each section" },
  examples: { label: "Worked examples", detail: "Problems solved one step at a time" },
  numeric: { label: "Number problems", detail: "Calculate and type the answer" },
  written: { label: "Written answers", detail: "Explain in your words, graded by AI" },
  cards: { label: "Flashcards", detail: "Key facts for spaced review" },
  exercises: { label: "Hands-on exercises", detail: "Tasks with steps and an answer key" },
  code: { label: "Python in the browser", detail: "Code cells you run and check in the lesson" },
} as const;
export type Practice = keyof typeof PRACTICE;

const clip = (n: number) => z.string().trim().max(n);
const Slug = z.string().regex(/^[a-z0-9-]+$/).max(48);

export const Tailored = z.object({ question: clip(200).min(1), answers: z.array(clip(160).min(1)).max(6) }).strict();

export const Brief = z.object({
  topic: clip(200).min(2),
  outcome: clip(500).default(""),
  goals: z.array(z.enum(Object.keys(GOALS) as [Goal, ...Goal[]])).max(6).default([]),
  level: z.enum(Object.keys(LEVELS) as [Level, ...Level[]]),
  known: clip(500).default(""),
  tailored: z.array(Tailored).max(4).default([]),
  size: z.enum(Object.keys(SIZES) as [Size, ...Size[]]),
  style: z.enum(Object.keys(STYLES) as [Style, ...Style[]]).default("balanced"),
  practice: z.array(z.enum(Object.keys(PRACTICE) as [Practice, ...Practice[]])).max(7).default([]),
  include: clip(600).default(""),
  reward: clip(120).default(""),
}).strict();
export type Brief = z.infer<typeof Brief>;

/** One planned lesson. `id` is the lesson's id in the finished course. */
export const PlannedLesson = z.object({
  id: Slug,
  title: clip(90).min(1),
  type: z.enum(["reading", "check", "exercise"]),
  focus: clip(700).min(1),
  concepts: z.array(Slug).max(6),
}).strict();
export type PlannedLesson = z.infer<typeof PlannedLesson>;

export const Outline = z.object({
  title: clip(70).min(2),
  subtitle: clip(160),
  code: z.string().regex(/^[A-Z]{2}$/),
  /** Who it's for and how to write for them; every writer reads it. */
  profile: clip(1600),
  practice: z.array(z.enum(Object.keys(PRACTICE) as [Practice, ...Practice[]])).max(7),
  reward: clip(120),
  concepts: z.array(z.object({ id: Slug, title: clip(80).min(1), section: Slug }).strict()).max(60),
  sections: z.array(z.object({
    id: Slug,
    title: clip(80).min(1),
    summary: clip(300),
    lessons: z.array(PlannedLesson).min(1).max(12),
  }).strict()).min(1).max(10),
}).strict();
export type Outline = z.infer<typeof Outline>;

export const lessonCount = (o: Outline) => o.sections.reduce((n, s) => n + s.lessons.length, 0);
export const plannedLessons = (o: Outline) => o.sections.flatMap(s => s.lessons.map(l => ({ ...l, sectionId: s.id })));

/** A server-made pass: which tier pays, for which outline, until when. */
export const Ticket = z.object({
  job: z.string().regex(/^[a-z0-9]{16,40}$/),
  tier: z.enum(["claude", "gemini"]),
  oh: z.string().regex(/^[a-f0-9]{64}$/),
  exp: z.number().int(),
  lessons: z.number().int().min(1).max(80),
}).strict();
export type Ticket = z.infer<typeof Ticket>;

/** Follow-up questions the interviewer asks after the basics. */
export const AskedQuestion = z.object({
  id: Slug,
  prompt: clip(160).min(1),
  help: clip(200).default(""),
  multi: z.boolean(),
  options: z.array(z.object({ label: clip(60).min(1), detail: clip(120).default("") }).strict()).min(2).max(6),
  suggested: z.array(z.number().int().min(0).max(5)).max(6).default([]),
}).strict();
export type AskedQuestion = z.infer<typeof AskedQuestion>;
