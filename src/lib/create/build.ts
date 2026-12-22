import { z } from "zod";
import { LessonFrontmatterSchema, type CourseMeta, type LessonFrontmatter, type LessonSource, type Question } from "@/lib/content/schema";
import { AFTER_STEPS, safeUrl, slug } from "@/lib/import/parse";
import { parseCourseRow, type PrivateCourse } from "@/lib/private/row";
import { GUEST_MAX_LESSONS, Outline, SIZES, type Brief, type PlannedLesson } from "./spec";
import type { Tier } from "./prompts";
import { MADE_SOURCE } from "./made";

/*
 * Turns what the agents write into CourseHub's own course format, and checks it. Pure.
 *
 *  normalizePlan  the planner's JSON -> an Outline (ids, a check closing each section, limits, concept tags)
 *  buildLesson    a writer's JSON -> a lesson's frontmatter and Markdown body, with what's wrong listed
 *  assemble       the outline and its lessons -> a course that passes the same checks as an imported one
 *
 * Generated courses are stored as imported courses: plain Markdown rendered without MDX. Worked examples and
 * Python cells travel as fenced blocks (```coursehub-example / ```coursehub-code) holding JSON this file writes;
 * the safe renderer turns those into the app's Stepper and Code components.
 */

export const SOURCE = { name: MADE_SOURCE } as const;
export const EXAMPLE_FENCE = "coursehub-example";
export const CODE_FENCE = "coursehub-code";

const str = (max: number) => z.preprocess(v => (v == null ? "" : typeof v === "number" ? String(v) : v), z.string()).transform(s => s.trim().slice(0, max));
const arr = <T extends z.ZodTypeAny>(t: T, max: number) => z.preprocess(v => (Array.isArray(v) ? v : []), z.array(z.unknown())).transform(a => a.flatMap(x => { const r = t.safeParse(x); return r.success ? [r.data as z.infer<T>] : []; }).slice(0, max));
const num = z.preprocess(v => (typeof v === "string" ? Number(v) : v), z.number()).catch(NaN);

/* ---------------- plan ---------------- */

const PlanRaw = z.object({
  title: str(120), subtitle: str(240), profile: str(2000), reward_suggestion: str(120),
  concepts: arr(z.object({ key: str(60), title: str(100), section: num }), 80),
  sections: arr(z.object({
    title: str(100), summary: str(400),
    lessons: arr(z.object({ title: str(120), type: str(20), focus: str(900), concepts: arr(str(60), 8) }), 16),
  }), 14),
});

const initials = (title: string) => {
  const w = title.toUpperCase().replace(/[^A-Z ]/g, " ").split(/\s+/).filter(x => x && !["A", "AN", "THE", "OF", "AND", "TO", "FOR", "IN", "ON"].includes(x));
  return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] ?? "CH").padEnd(2, "X").slice(0, 2)).slice(0, 2);
};
const cut = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, "")}…`);
const tidyTitle = (s: string) => cut(s.replace(/\s+/g, " ").replace(/^["'“]|["'”]$/g, "").trim(), 60);

/** The planner's JSON, made into a valid outline for this brief. Null when there's nothing usable. */
export function normalizePlan(raw: unknown, brief: Brief, tier: Tier): Outline | null {
  const p = PlanRaw.safeParse(raw);
  if (!p.success) return null;
  const plan = p.data;
  const size = SIZES[brief.size];
  const max = tier === "gemini" ? Math.min(size.lessons[1], GUEST_MAX_LESSONS) : size.lessons[1];

  // section ids follow the sections that survive; concepts point at them by the planner's index
  const kept = plan.sections.map((s, i) => ({ s, i })).filter(x => x.s.title && x.s.lessons.length).slice(0, 10);
  const sidOf = (planIndex: number) => {
    const k = kept.findIndex(x => x.i >= planIndex);
    return `s${(k < 0 ? kept.length - 1 : k) + 1}`;
  };
  const conceptIds = new Map<string, string>();
  const concepts: Outline["concepts"] = [];
  for (const c of plan.concepts) {
    const id = slug(c.key || c.title).slice(0, 40);
    if (!id || conceptIds.has(c.key) || concepts.some(x => x.id === id) || !c.title) continue;
    conceptIds.set(c.key, id);
    conceptIds.set(id, id);
    const si = Number.isFinite(c.section) ? Math.max(0, Math.round(c.section)) : 0;
    concepts.push({ id, title: cut(c.title, 80), section: sidOf(si) });
    if (concepts.length >= 50) break;
  }

  const used = new Set<string>();
  const uid = (base: string) => {
    const b = slug(base).slice(0, 40).replace(/-+$/, "") || "lesson";
    let id = b, k = 2;
    while (used.has(id)) id = `${b.slice(0, 36)}-${k++}`;
    used.add(id);
    return id;
  };

  let sections: Outline["sections"] = kept.map(({ s }, si) => {
    const sid = `s${si + 1}`;
    const lessons: PlannedLesson[] = s.lessons.filter(l => l.title).slice(0, 11).map(l => {
      const type = (["reading", "check", "exercise"].includes(l.type.toLowerCase()) ? l.type.toLowerCase() : "reading") as PlannedLesson["type"];
      const tags = [...new Set(l.concepts.map(c => conceptIds.get(c) ?? conceptIds.get(slug(c))).filter((x): x is string => !!x))].slice(0, 3);
      const t = l.title.replace(/\s+/g, " ").replace(/^(?:exercise|check|quiz|reading|lesson|practice|lab)\s*\d*\s*[:\-–]\s*/i, "").trim() || l.title;
      return { id: uid(t), title: cut(t, 90), type, focus: cut(l.focus || l.title, 700), concepts: tags };
    });
    // every section closes with a check on its ideas (an exercise may follow it)
    if (!lessons.some(l => l.type === "check")) {
      const readings = lessons.filter(l => l.type === "reading");
      const check: PlannedLesson = { id: uid(`check-${s.title}`), title: cut(`Check: ${s.title}`, 90), type: "check", focus: cut(`Test the ideas of this section: ${readings.map(r => r.title).join("; ")}.`, 700), concepts: [...new Set(readings.flatMap(r => r.concepts))].slice(0, 6) };
      const ex = lessons.findIndex(l => l.type === "exercise");
      lessons.splice(ex >= 0 ? ex : lessons.length, 0, check);
    }
    return { id: sid, title: cut(s.title, 80), summary: cut(s.summary, 300), lessons };
  });

  // over the size: drop readings from the longest sections, never a section's check
  let total = sections.reduce((n, s) => n + s.lessons.length, 0);
  while (total > max) {
    const longest = [...sections].sort((a, b) => b.lessons.length - a.lessons.length)[0];
    const i = longest.lessons.map(l => l.type).lastIndexOf("reading");
    if (i < 0 || longest.lessons.length <= 2) break;
    longest.lessons.splice(i, 1);
    total--;
  }
  sections = sections.filter(s => s.lessons.length);
  if (!sections.length) return null;

  // every lesson practises something: untagged lessons take their section's first concept
  for (const s of sections) {
    const own = concepts.filter(c => c.section === s.id).map(c => c.id);
    for (const l of s.lessons) if (!l.concepts.length && own[0]) l.concepts = [own[0]];
  }

  const title = tidyTitle(plan.title || brief.topic);
  const out = Outline.safeParse({
    title,
    subtitle: cut(plan.subtitle, 160),
    code: initials(title),
    profile: cut(plan.profile || `A course on ${brief.topic}.`, 1600),
    practice: brief.practice,
    reward: cut(brief.reward || "Course certificate", 120),
    concepts,
    sections,
  });
  return out.success ? out.data : null;
}

/* ---------------- lessons ---------------- */

const SourceRaw = z.object({ name: str(300), url: str(500), kind: str(10) });
const WriteRaw = z.object({
  lede: str(400), body: str(40_000),
  examples: arr(z.object({ title: str(160), steps: arr(z.object({ title: str(160), text: str(3000), ask: str(300), answer: num, unit: str(24) }), 10) }), 4),
  code: arr(z.object({ title: str(120), starter: str(6000), checks: arr(z.object({ label: str(200), expr: str(400) }), 8) }), 3),
  cards: arr(z.object({ front: str(400), back: str(700), concept: str(60) }), 10),
  questions: arr(z.object({ kind: str(12), prompt: str(1500), options: arr(str(400), 6), answer_index: num, answer_value: num, tolerance: num, unit: str(24), rubric: arr(str(400), 6), model_answer: str(3000), hint: str(600), explanation: str(2000), concept: str(60) }), 10),
  exercise: z.preprocess(v => v ?? {}, z.object({ goal: str(500), steps: arr(str(800), 10), hints: arr(str(600), 4), answer_key: str(15_000) })),
  sources: arr(SourceRaw, 8),
});
export type WriteRaw = z.infer<typeof WriteRaw>;

/** Sentences that announce a duration, which the app never shows. */
const DURATION = /(estimated|reading|study)\s+time|time to (complete|read|finish)|\b\d+\s*(?:-|to|–)?\s*\d*\s*(?:min(?:ute)?s?|hours?|hrs?)\s+(?:read|lesson|course|exercise|quiz|to (?:read|complete|finish))\b/i;
const EMOJI = /\p{Extended_Pictographic}\uFE0F?/gu;

/** Common clean-up for any text an agent wrote. */
export function cleanText(s: string): string {
  return s.replace(EMOJI, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")               // images are never shown
    .split("\n").filter(line => !DURATION.test(line)).join("\n")
    .replace(/\n{3,}/g, "\n\n").trim();
}

/** An equation alone on its line, written as inline maths ($...$ or \\(...\\)), set as a centred display equation. */
export function displayMath(body: string): string {
  return body.replace(/^[ \t]*(?:\$([^$\n]+)\$|\\\(([^\n]+?)\\\))[ \t]*$/gm, (_, a: string | undefined, b: string | undefined) => `$$\n${(a ?? b ?? "").trim()}\n$$`)
    .replace(/^[ \t]*\\\[([\s\S]+?)\\\][ \t]*$/gm, (_, m: string) => `$$\n${m.trim()}\n$$`);
}

/** A fence long enough that nothing inside it can close it. */
function fenced(lang: string, json: unknown): string {
  const text = JSON.stringify(json, null, 1);
  const run = Math.max(2, ...[...text.matchAll(/`+/g)].map(m => m[0].length));
  const f = "`".repeat(run + 1);
  return `${f}${lang}\n${text}\n${f}`;
}

/** Sources that can be shown: a named work, with a web address unless it's a book or standard. */
function tidySources(raw: z.infer<typeof SourceRaw>[]): LessonSource[] {
  const seen = new Set<string>();
  return raw.flatMap(k => {
    const name = cut(cleanText(k.name).replace(/\s+/g, " "), 200), url = safeUrl(k.url), kind = k.kind.toLowerCase();
    if (!name || (!url && kind !== "book") || (url && /youtube\.com|youtu\.be/i.test(url))) return [];
    const key = url ?? name.toLowerCase();
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ name, ...(url ? { url } : {}), ...(["article", "pdf", "docs", "book"].includes(kind) ? { kind: kind as "article" } : {}) }];
  }).slice(0, 5);
}

/** The sources in the answer to a request for sources alone. */
export function sourcesFrom(raw: unknown): LessonSource[] {
  const p = z.object({ sources: arr(SourceRaw, 8) }).safeParse(raw ?? {});
  return p.success ? tidySources(p.data.sources) : [];
}

/** Every lesson leads to a source: readings name their own; a check or exercise may rest on its section's readings. */
export function needsSources(planned: PlannedLesson, outline: Outline): boolean {
  if (planned.type === "reading") return true;
  return !outline.sections.some(s => s.lessons.some(l => l.id === planned.id) && s.lessons.some(l => l.type === "reading"));
}

export type BuiltLesson = { fm: LessonFrontmatter; body: string };
export type BuildResult = { ok: true; lesson: BuiltLesson; notes: string[] } | { ok: false; issues: string[] };

export function buildLesson(planned: PlannedLesson, raw: unknown, outline: Outline): BuildResult {
  const p = WriteRaw.safeParse(raw ?? {});
  if (!p.success) return { ok: false, issues: ["The answer wasn't the JSON object asked for."] };
  const w = p.data, issues: string[] = [], notes: string[] = [];
  const lid = planned.id;
  const known = new Set(outline.concepts.map(c => c.id));
  const tag = (c: string) => {
    const id = slug(c);
    return known.has(id) ? [id] : planned.concepts.length ? [planned.concepts[0]] : undefined;
  };

  let body = displayMath(cleanText(w.body).replace(/^#\s+[^\n]*\n+/, ""));
  if ((body.match(/\$\$/g)?.length ?? 0) % 2) issues.push("A display maths block ($$ ... $$) is not closed.");

  // worked examples and Python cells go where their markers are, or at the end
  const pieces: { kind: "example" | "code"; n: number; text: string }[] = [];
  w.examples.forEach((ex, i) => {
    const steps = ex.steps.filter(s => s.text || s.title).map(s => {
      const ask = s.ask && Number.isFinite(s.answer) ? { ask: cut(s.ask, 300), answer: s.answer, ...(s.unit ? { unit: s.unit } : {}) } : {};
      return { title: cleanText(s.title), text: cleanText(s.text), ...ask };
    });
    if (steps.length < 2) { notes.push(`Worked example ${i + 1} had fewer than two steps and was left out.`); return; }
    pieces.push({ kind: "example", n: i + 1, text: fenced(EXAMPLE_FENCE, { id: `ex${i + 1}`, title: cleanText(ex.title) || "Worked example", concepts: planned.concepts, steps }) });
  });
  if (outline.practice.includes("code")) w.code.forEach((c, i) => {
    if (!c.starter.trim()) return;
    const checks = c.checks.filter(k => k.label && k.expr && !/__|\bimport\b|\bopen\s*\(|\bexec\b|\beval\b|\bcompile\b/.test(k.expr)).map(k => [cut(k.label, 160), k.expr] as [string, string]);
    pieces.push({ kind: "code", n: i + 1, text: fenced(CODE_FENCE, { id: `code${i + 1}`, title: cleanText(c.title) || "Python", starter: c.starter.replace(/\s+$/, ""), checks, concepts: planned.concepts }) });
  });
  for (const pc of pieces) {
    const marker = new RegExp(`^[ \\t]*\\[\\[\\s*${pc.kind}\\s*:\\s*${pc.n}\\s*\\]\\][ \\t]*$`, "mi");
    if (marker.test(body)) body = body.replace(marker, pc.text);
    else body = `${body}\n\n${pc.text}`;
  }
  body = body.replace(/^[ \t]*\[\[\s*(?:example|code)\s*:\s*\d+\s*\]\][ \t]*$/gim, "").replace(/\n{3,}/g, "\n\n").trim();

  const sources = tidySources(w.sources);

  const cards = w.cards.filter(c => c.front && c.back).slice(0, 8).map((c, i) => ({ id: `${lid}-c${i + 1}`, front: cleanText(c.front), back: cleanText(c.back), ...(tag(c.concept) ? { concepts: tag(c.concept) } : {}) }));
  const common = { id: lid, title: planned.title, source: { ...SOURCE }, ...(sources.length ? { sources } : {}), ...(planned.concepts.length ? { concepts: planned.concepts } : {}) };

  let fm: unknown;
  if (planned.type === "reading") {
    if (body.length < 500) issues.push(`The reading is too short (${body.length} characters). Teach the focus in full.`);
    fm = { ...common, type: "reading", ...(w.lede ? { lede: cleanText(w.lede) } : {}), ...(cards.length ? { cards } : {}) };
  } else if (planned.type === "check") {
    const qs: Question[] = [];
    w.questions.forEach((q, i) => {
      const hint = cleanText(q.hint);
      const base = { id: `${lid}-q${qs.length + 1}`, prompt: cleanText(q.prompt), ...(hint && hint.length <= 300 ? { hint } : {}), ...(tag(q.concept) ? { concepts: tag(q.concept) } : {}) };
      const why = cleanText(q.explanation);
      if (!base.prompt) return;
      const kind = q.kind.toLowerCase();
      if (kind === "numeric") {
        if (!Number.isFinite(q.answer_value)) { notes.push(`Question ${i + 1} had no number for its answer and was left out.`); return; }
        const tol = Number.isFinite(q.tolerance) && q.tolerance > 0 ? Math.min(0.2, q.tolerance) : 0.02;
        qs.push({ ...base, kind: "numeric", answer: q.answer_value, tolerance: tol, ...(q.answer_value === 0 ? { abs: 0.001 } : {}), ...(q.unit ? { unit: q.unit } : {}), explanation: why || "Work through the steps above to get this value." });
      } else if (kind === "written") {
        const rubric = q.rubric.filter(Boolean).slice(0, 5);
        if (!rubric.length || !q.model_answer) { notes.push(`Question ${i + 1} had no rubric or model answer and was left out.`); return; }
        qs.push({ ...base, kind: "written", rubric, model: cleanText(q.model_answer), ...(why ? { explanation: why } : {}) });
      } else {
        const options = q.options.map(cleanText).filter(Boolean);
        const idx = Math.round(q.answer_index);
        if (options.length < 2 || options.length > 5 || !(idx >= 0 && idx < options.length) || new Set(options.map(o => o.toLowerCase())).size !== options.length) { notes.push(`Question ${i + 1} had unusable options and was left out.`); return; }
        qs.push({ ...base, options, answer: idx, explanation: why || "This is the correct answer." } as Question);
      }
    });
    if (qs.length < 3) issues.push(`A check needs at least 3 usable questions; only ${qs.length} were. Each choice question needs 2 to 5 different options and a valid answer_index.`);
    fm = { ...common, type: "check", questions: qs.slice(0, 8) };
    body = "";
  } else {
    const ex = w.exercise;
    const steps = ex.steps.map(cleanText).filter(Boolean);
    if (!ex.goal) issues.push("The exercise has no goal.");
    if (steps.length < 2) issues.push("The exercise needs at least 2 steps.");
    if (!ex.answer_key) issues.push("The exercise has no answer key.");
    if (!body) body = cleanText(ex.goal);
    fm = { ...common, type: "exercise", goal: cleanText(ex.goal) || planned.title, steps: steps.length ? steps : [planned.title], hints: ex.hints.map(cleanText).filter(Boolean) };
    if (ex.answer_key) body = `${body}\n\n${AFTER_STEPS}\n\n${cleanText(ex.answer_key)}`;
  }
  if (issues.length) return { ok: false, issues };
  const parsed = LessonFrontmatterSchema.safeParse(fm);
  if (!parsed.success) return { ok: false, issues: parsed.error.issues.slice(0, 6).map(i => `${i.path.join(".") || "lesson"}: ${i.message}`) };
  return { ok: true, lesson: { fm: parsed.data, body }, notes };
}

/** Web links in a body or in links, for checking that they resolve. */
export function linksIn(l: BuiltLesson): string[] {
  const inBody = [...l.body.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)].map(m => m[1]);
  return [...new Set([...(l.fm.sources ?? []).flatMap(k => (k.url ? [k.url] : [])), ...(l.fm.links ?? []).map(k => k.url), ...inBody])].slice(0, 12);
}

/** The lesson without links that didn't resolve: a dead link becomes plain text, a book keeps its name, any other source goes. */
export function dropLinks(l: BuiltLesson, dead: Set<string>): BuiltLesson {
  if (!dead.size) return l;
  const body = l.body.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (m, text: string, url: string) => (dead.has(url) ? text : m));
  const links = l.fm.links?.filter(k => !dead.has(k.url));
  const fm = { ...l.fm } as LessonFrontmatter;
  if (links?.length) fm.links = links; else delete fm.links;
  const sources = l.fm.sources?.flatMap(k => (!k.url || !dead.has(k.url) ? [k] : k.kind === "book" ? [{ name: k.name, kind: k.kind }] : []));
  if (sources?.length) fm.sources = sources; else delete fm.sources;
  return { fm, body };
}

/* ---------------- course ---------------- */

/** The finished course, checked like an imported one. Lessons missing from `lessons` are left out. */
export function assemble(o: Outline, lessons: Record<string, BuiltLesson>, id: string): PrivateCourse | null {
  const sections = o.sections.map(s => ({ id: s.id, title: s.title, lessons: s.lessons.filter(l => lessons[l.id]).map(l => ({ ...lessons[l.id].fm, id: l.id, sectionId: s.id })) })).filter(s => s.lessons.length);
  if (!sections.length) return null;
  const present = new Set(sections.map(s => s.id));
  const meta = {
    id, title: o.title, subtitle: o.subtitle, code: o.code,
    reward: { title: o.reward || "Course certificate" },
    passPercent: 70,
    concepts: o.concepts.filter(c => present.has(c.section)),
    sections,
  } as unknown as CourseMeta;
  const bodies: Record<string, string> = {};
  for (const s of sections) for (const l of s.lessons) bodies[l.id] = lessons[l.id].body;
  return parseCourseRow({ meta, bodies }, true);
}
