import type { CourseMeta, LessonMeta } from "@/lib/content/schema";

/*
 * The whole course, as the tutor sees it. Pure: shared by the route and its tests.
 *
 * Every question carries a short outline of the course (each section and lesson with a one-line summary),
 * so the tutor knows what's where. The full text of other lessons is only read when a question needs it,
 * through two tools: read_section and read_lessons. That keeps everyday questions as fast and cheap as before.
 */

/** A course's lessons and their text, as the route loads it. */
export type TutorCourse = { meta: CourseMeta; bodies: Record<string, string> };

/** Longest one-line summary in the outline. */
export const SUMMARY_CHARS = 150;
/** Most lesson text one tool call returns (about 30K tokens). Longer reads are shared out between the lessons. */
export const READ_CHARS = 120_000;
/** Most lessons one read_lessons call takes. */
export const MAX_READ_LESSONS = 6;

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** Removes MDX import and export statements (lab definitions and the like), which can run over many lines. */
export function dropStatements(text: string): string {
  const lines = text.split("\n"), out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/^(export|import)\s/.test(lines[i])) { out.push(lines[i]); continue; }
    let depth = 0;
    for (; i < lines.length; i++) {
      for (const c of lines[i]) { if (c === "{" || c === "[" || c === "(") depth++; else if (c === "}" || c === "]" || c === ")") depth--; }
      if (depth <= 0) break;
    }
  }
  return out.join("\n");
}

/** Removes MDX and HTML tags, props and all: a prop like spec={{ run: v => v > 0 }} can span lines and hold ">". */
function dropTags(text: string): string {
  let out = "", i = 0;
  while (i < text.length) {
    if (text[i] === "<" && /[A-Za-z/]/.test(text[i + 1] ?? "")) {
      let depth = 0, j = i + 1;
      for (; j < text.length; j++) {
        const c = text[j];
        if (c === "{") depth++;
        else if (c === "}") depth = Math.max(0, depth - 1);
        else if (c === ">" && depth === 0) break;
      }
      out += " ";
      i = j + 1;
    } else out += text[i++];
  }
  return out;
}

/** Markdown and MDX reduced to plain prose: no code, math blocks, components, links or emphasis. */
export function plainText(body: string): string {
  return dropTags(dropStatements(body.replace(/^---\n[\s\S]*?\n---\n?/, ""))
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\$\$[\s\S]*?\$\$/g, " "))
    .split("\n")
    .filter(l => !/^\s*(#{1,6}\s|>|\|)/.test(l))
    .join("\n")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`~]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** The first sentence or so of a lesson's text. */
export function firstSentence(body: string): string {
  const text = plainText(body);
  if (!text) return "";
  const m = /^(.{25,}?[.!?])(\s|$)/.exec(text);
  return clip(m ? m[1] : text, SUMMARY_CHARS);
}

/** One line on what a lesson covers: its own summary field where it has one, or the start of its text. */
export function lessonSummary(lesson: LessonMeta, body: string): string {
  switch (lesson.type) {
    case "reading": case "mixed": if (lesson.lede) return clip(plainText(lesson.lede), SUMMARY_CHARS); break;
    case "exercise": return clip(plainText(`Exercise. ${lesson.goal}`), SUMMARY_CHARS);
    case "check": return `Check: ${lesson.questions.length} question${lesson.questions.length === 1 ? "" : "s"} on the section.`;
    case "video": if (!body.trim() && lesson.focus?.length) return clip(`Video. ${plainText(lesson.focus[0])}`, SUMMARY_CHARS); break;
  }
  return firstSentence(body) || (lesson.type === "video" ? "Video." : "");
}

/** The course outline for the system prompt. Stable per course, so it caches with the rest of the prompt. */
export function courseOutline(course: TutorCourse): string {
  const { meta, bodies } = course;
  return meta.sections.map((s, i) => [
    `Section ${i + 1}: ${s.title}`,
    ...s.lessons.map((l, j) => {
      const summary = lessonSummary(l, bodies[l.id] ?? "");
      return `  ${i + 1}.${j + 1} ${l.title} [${l.id}]${summary ? `: ${summary}` : ""}`;
    }),
  ].join("\n")).join("\n");
}

function lessonText(course: TutorCourse, lesson: LessonMeta, where: string, cap: number): string {
  const body = dropStatements(course.bodies[lesson.id] ?? "").trim();
  const extra = lesson.type === "exercise" ? `Goal: ${lesson.goal}\nSteps:\n${lesson.steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}\n\n`
    : lesson.type === "check" ? `Questions:\n${lesson.questions.map((q, i) => `${i + 1}. ${q.prompt}`).join("\n")}\n\n`
    : lesson.type === "video" && lesson.focus?.length ? `Video. What to watch for:\n${lesson.focus.map(f => `- ${f}`).join("\n")}\n\n` : "";
  let text = `${extra}${body}`.trim() || "(This lesson has no text.)";
  if (text.length > cap) text = `${text.slice(0, cap)}\n\n[The rest of this lesson is cut for length.]`;
  return `<lesson id="${lesson.id}" where="${where}" title="${lesson.title.replace(/"/g, "'")}">\n${text}\n</lesson>`;
}

/** Several lessons' text, sharing READ_CHARS between them. */
function readMany(course: TutorCourse, picks: { lesson: LessonMeta; where: string }[]): string {
  const cap = Math.max(4000, Math.floor(READ_CHARS / Math.max(1, picks.length)));
  return picks.map(p => lessonText(course, p.lesson, p.where, cap)).join("\n\n");
}

export type ToolRun = { ok: boolean; text: string; label: string };

/** Runs one of the tutor's tools. `label` is what the student sees while it runs. */
export function runTool(course: TutorCourse, name: string, input: unknown): ToolRun {
  const { sections } = course.meta;
  const args = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  if (name === "read_section") {
    const n = Math.floor(Number(args.section));
    const s = sections[n - 1];
    if (!Number.isFinite(n) || !s) return { ok: false, text: `There is no section ${String(args.section)}. Sections run from 1 to ${sections.length}.`, label: "Reading the course" };
    const text = readMany(course, s.lessons.map((lesson, j) => ({ lesson, where: `${n}.${j + 1}` })));
    return { ok: true, text: `Section ${n}: ${s.title}\n\n${text}`, label: `Reading section ${n}: ${s.title}` };
  }
  if (name === "read_lessons") {
    const ids = (Array.isArray(args.lesson_ids) ? args.lesson_ids : []).filter((x): x is string => typeof x === "string").slice(0, MAX_READ_LESSONS);
    const picks: { lesson: LessonMeta; where: string }[] = [], missing: string[] = [];
    for (const id of ids) {
      const i = sections.findIndex(s => s.lessons.some(l => l.id === id));
      const j = i < 0 ? -1 : sections[i].lessons.findIndex(l => l.id === id);
      if (j < 0) missing.push(id); else picks.push({ lesson: sections[i].lessons[j], where: `${i + 1}.${j + 1}` });
    }
    if (!picks.length) return { ok: false, text: `No lesson matches ${ids.length ? ids.join(", ") : "that"}. Use the ids in square brackets in the course outline.`, label: "Reading the course" };
    const note = missing.length ? `\n\n(Not found: ${missing.join(", ")}.)` : "";
    const label = picks.length === 1 ? `Reading ${picks[0].lesson.title}` : `Reading ${picks.length} lessons`;
    return { ok: true, text: readMany(course, picks) + note, label };
  }
  return { ok: false, text: `Unknown tool ${name}.`, label: "Reading the course" };
}

const SECTION_DESC = "Read the full text of every lesson in one section of the course. Use it when the student asks about a whole section (for example to summarize or review it) or about material outside the current lesson that spans a section.";
const LESSONS_DESC = `Read the full text of up to ${MAX_READ_LESSONS} lessons by id (the ids in square brackets in the course outline). Use it when the student asks about specific lessons other than the current one.`;

/** The tools in Claude's format. */
export const CLAUDE_TOOLS = [
  {
    name: "read_section", description: SECTION_DESC, strict: true,
    input_schema: { type: "object" as const, properties: { section: { type: "integer", description: "The section's number in the outline, from 1." } }, required: ["section"], additionalProperties: false },
  },
  {
    name: "read_lessons", description: LESSONS_DESC, strict: true,
    input_schema: { type: "object" as const, properties: { lesson_ids: { type: "array", items: { type: "string" }, description: "Lesson ids from the outline." } }, required: ["lesson_ids"], additionalProperties: false },
  },
];

/** The same tools in Gemini's format. */
export const GEMINI_TOOLS = [{
  functionDeclarations: [
    { name: "read_section", description: SECTION_DESC, parameters: { type: "object", properties: { section: { type: "integer", description: "The section's number in the outline, from 1." } }, required: ["section"] } },
    { name: "read_lessons", description: LESSONS_DESC, parameters: { type: "object", properties: { lesson_ids: { type: "array", items: { type: "string" }, description: "Lesson ids from the outline." } }, required: ["lesson_ids"] } },
  ],
}];

/** Marks a status line inside the answer stream (see Tutor.tsx). Never part of an answer's text. */
export const STATUS_MARK = "\u001e";
export const statusLine = (label: string) => `${STATUS_MARK}${JSON.stringify({ reading: label })}${STATUS_MARK}`;
