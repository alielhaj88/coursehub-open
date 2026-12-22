import { CourseFileSchema, LessonFrontmatterSchema, type CourseFile, type CourseMeta, type LessonFrontmatter, type LessonMeta } from "@/lib/content/schema";

/** Limits that keep one import (and one user's storage) sane. */
export const LIMITS = { sections: 30, lessons: 150, lessonChars: 60_000, totalChars: 2_000_000, questions: 15 } as const;

/** Written between an exercise's steps and its answer key; the lesson page splits on it (see content/split.ts). */
export const AFTER_STEPS = "{/* after-steps */}";

export type ParsedCourse = { meta: CourseMeta; bodies: Record<string, string> };
export type ImportIssue = { message: string; where?: string };
export type ImportResult =
  | { ok: true; course: ParsedCourse; warnings: ImportIssue[]; stats: { sections: number; lessons: number; byType: Record<LessonFrontmatter["type"], number> } }
  | { ok: false; errors: ImportIssue[]; warnings: ImportIssue[] };

const SLUG = /^[a-z0-9-]+$/;
export const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);

/** Only web links are kept: anything else (javascript:, data:, file:) is dropped. */
export function safeUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : undefined;
  } catch { return undefined; }
}

/** The 11-character video id from an id, a youtu.be / youtube.com link, or undefined. */
export function youtubeId(raw: string): string | undefined {
  const v = raw.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(v)) return v;
  try {
    const u = new URL(v);
    const host = u.hostname.replace(/^www\./, "");
    const id = host === "youtu.be" ? u.pathname.slice(1)
      : host.endsWith("youtube.com") ? (u.searchParams.get("v") ?? /^\/(?:embed|shorts|live|v)\/([^/?]+)/.exec(u.pathname)?.[1] ?? "")
      : "";
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : undefined;
  } catch { return undefined; }
}

/* ---------- text clean-up ---------- */

/** What a chat reply looks like once copied: outer ```` fences, stray carriage returns, a leading BOM. */
export function cleanPaste(text: string): string {
  return text.replace(/^﻿/, "").replace(/\r\n?/g, "\n")
    // outer fences are four or more backticks; body code fences use three and stay
    .split("\n").filter(l => !/^`{4,}[A-Za-z]*\s*$/.test(l)).join("\n");
}

const SENTINEL = /^={3,}\s*(.*?)\s*={3,}\s*$/;
type Sentinel = { kind: "course" | "section" | "lesson" | "answer" | "continue" | "end"; arg: string };
function sentinel(line: string): Sentinel | null {
  const m = SENTINEL.exec(line);
  if (!m) return null;
  const t = m[1];
  if (/^COURSEHUB COURSE\b/i.test(t)) return { kind: "course", arg: "" };
  const sec = /^SECTION\s*[:.\-–]?\s*(.*)$/i.exec(t);
  if (sec) return { kind: "section", arg: sec[1].trim().replace(/^(?:\d+|[IVX]+)\s*[:.\-–]\s*/, "") };
  if (/^LESSON\b/i.test(t)) return { kind: "lesson", arg: "" };
  if (/^ANSWER KEY\b/i.test(t)) return { kind: "answer", arg: "" };
  if (/^(TO BE CONTINUED|CONTINUED|CONTINUE)\b/i.test(t)) return { kind: "continue", arg: "" };
  if (/^END\b/i.test(t)) return { kind: "end", arg: "" };
  return null;
}

/* ---------- "key: value" blocks ---------- */

type Meta = { v: Record<string, string>; l: Record<string, string[]> };
const KEY = /^([A-Za-z][A-Za-z0-9_ -]*?)\s*:\s*(.*)$/;
const norm = (k: string) => k.toLowerCase().replace(/[\s_-]+/g, "");

function parseMeta(lines: string[]): Meta {
  const m: Meta = { v: {}, l: {} };
  let list: string | null = null, last: string | null = null;
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;
    const item = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/.exec(line);
    if (item && list) { m.l[list].push(item[1].trim()); continue; }
    const kv = KEY.exec(line);
    if (kv && !/^\s/.test(line)) {
      const key = norm(kv[1]), val = kv[2].trim();
      last = key;
      if (val) { m.v[key] = val; list = null; } else { list = key; m.l[key] ??= []; }
      continue;
    }
    // a wrapped line: keep it with whatever came before
    if (list && m.l[list].length) m.l[list][m.l[list].length - 1] += " " + line.trim();
    else if (last && m.v[last] !== undefined) m.v[last] += " " + line.trim();
  }
  return m;
}

const nameUrl = (s: string, warn: (m: string) => void, what: string): { name: string; url?: string } => {
  const [name, url] = s.split("|").map(x => x.trim());
  if (url && !safeUrl(url)) warn(`${what}: "${url}" isn't a web link, so it was left out.`);
  return { name: name || "Unknown source", ...(safeUrl(url) ? { url: safeUrl(url) } : {}) };
};

/* ---------- the markdown format ---------- */

type RawLesson = { line: number; meta: Meta; body: string[]; metaOk: boolean; answer: string[] | null };
type RawSection = { title: string; line: number; lessons: RawLesson[] };

/** Splits the text into the course header, sections and lesson blocks. Never throws. */
function scan(text: string, errors: ImportIssue[]) {
  const lines = cleanPaste(text).split("\n");
  let i = lines.findIndex(l => sentinel(l)?.kind === "course");
  if (i < 0) { errors.push({ message: "Couldn't find the line “=== COURSEHUB COURSE v1 ===” that starts the course. Paste the AI's whole file." }); return null; }
  const head: string[] = [];
  i++;
  for (; i < lines.length && !sentinel(lines[i]); i++) head.push(lines[i]);
  const sections: RawSection[] = [];
  let sec: RawSection | null = null, cur: RawLesson | null = null, mode: "meta" | "body" | "answer" | "skip" = "skip", ended = false, sawContinue = false;
  for (; i < lines.length; i++) {
    const s = sentinel(lines[i]);
    if (s) {
      if (s.kind === "end") { ended = true; cur = null; mode = "skip"; continue; }
      if (s.kind === "continue") { sawContinue = true; mode = "skip"; cur = null; continue; }
      if (s.kind === "section") { sec = { title: s.arg, line: i + 1, lessons: [] }; sections.push(sec); cur = null; mode = "skip"; continue; }
      if (s.kind === "lesson") {
        if (!sec) { sec = { title: "", line: i + 1, lessons: [] }; sections.push(sec); }
        cur = { line: i + 1, meta: { v: {}, l: {} }, body: [], metaOk: false, answer: null };
        sec.lessons.push(cur); mode = "meta"; continue;
      }
      if (s.kind === "answer" && cur) { cur.answer = []; mode = "answer"; continue; }
      if (s.kind === "course") continue; // a repeated header from a later part: ignore it
    }
    if (!cur) continue;
    if (mode === "meta") {
      // a check lesson may go straight from its settings to its questions without the dashes
      if (/^-{3,}\s*$/.test(lines[i]) || /^#{1,6}\s*(question|q)\b/i.test(lines[i].trim())) {
        const dashes = /^-{3,}\s*$/.test(lines[i]); cur.metaOk = true; cur.meta = parseMeta(cur.body); cur.body = dashes ? [] : [lines[i]]; mode = "body"; }
      else cur.body.push(lines[i]);
    } else if (mode === "body") cur.body.push(lines[i]);
    else if (mode === "answer") cur.answer!.push(lines[i]);
  }
  if (!ended) errors.push({ message: sawContinue
    ? "The file stops at “=== TO BE CONTINUED ===”. Ask the AI to continue, then paste its next part after this one."
    : "The file has no “=== END ===” line, so it may have been cut off. Ask the AI to continue from the last lesson, and paste its reply after this." });
  return { head: parseMeta(head), sections };
}

type Q = NonNullable<Extract<LessonFrontmatter, { type: "check" }>["questions"]>[number];

/** Parses the "### Question" blocks of a check lesson. */
function parseQuestions(body: string[], where: string, errors: ImportIssue[], warn: (m: string, w?: string) => void): Q[] {
  const blocks: string[][] = [];
  for (const l of body) {
    if (/^#{1,6}\s*(question|q)\b.*$/i.test(l.trim())) blocks.push([]);
    else if (blocks.length) blocks[blocks.length - 1].push(l);
  }
  const out: Q[] = [];
  blocks.forEach((b, qi) => {
    const at = `${where}, question ${qi + 1}`;
    const prompt: string[] = [], options: string[] = [], expl: string[] = [], hint: string[] = [];
    let correct = -1, state: "prompt" | "options" | "expl" | "hint" = "prompt";
    for (const l of b) {
      const opt = /^\s*[-*]\s+\[( |x|X)\]\s+(.*)$/.exec(l);
      const ex = /^\s*\**\s*explanation\s*:?\**\s*:?\s*(.*)$/i.exec(l);
      const hi = /^\s*\**\s*hint\s*\**\s*:\**\s*(.*)$/i.exec(l);
      if (opt && state !== "expl") { state = "options"; options.push(opt[2].trim()); if (opt[1] !== " ") { if (correct >= 0) correct = -2; else correct = options.length - 1; } }
      else if (ex) { state = "expl"; if (ex[1].trim()) expl.push(ex[1].trim()); }
      else if (hi && options.length) { state = "hint"; if (hi[1].trim()) hint.push(hi[1].trim()); }
      else if (state === "prompt") prompt.push(l);
      else if (state === "expl") expl.push(l);
      else if (state === "hint") hint.push(l);
      else if (l.trim() && options.length) options[options.length - 1] += " " + l.trim();
    }
    const p = prompt.join(" ").replace(/\s+/g, " ").trim(), e = expl.join(" ").replace(/\s+/g, " ").trim(), h = hint.join(" ").replace(/\s+/g, " ").trim();
    if (!p) return errors.push({ where: at, message: "has no question text above its options." });
    if (options.length < 2 || options.length > 5) return errors.push({ where: at, message: `needs 2 to 5 options, written as “- [ ] text” and “- [x] text” (found ${options.length}).` });
    if (correct === -1) return errors.push({ where: at, message: "has no correct option. Mark exactly one with “- [x]”." });
    if (correct === -2) return errors.push({ where: at, message: "has more than one correct option. Mark exactly one with “- [x]”." });
    if (!e) { warn("has no explanation, so a generic one was added.", at); }
    if (h.length > 300) warn("has a hint longer than 300 characters, so it was left out.", at);
    out.push({ prompt: p, ...(h && h.length <= 300 ? { hint: h } : {}), options, answer: correct, explanation: e || "This is the correct answer." });
  });
  return out;
}

const trimBlock = (lines: string[]) => lines.join("\n").replace(/^\s*\n+/, "").replace(/\s+$/, "");

/** Turns a lesson block into a lesson that passes the content schema. Pushes errors and returns null if it can't. */
function lessonFrom(raw: RawLesson, n: number, courseSource: string, errors: ImportIssue[], warnings: ImportIssue[]): { fm: LessonFrontmatter; body: string; explicitId: boolean } | null {
  const title0 = raw.meta.v.title;
  const where = `Lesson ${n}${title0 ? ` “${title0}”` : ""} (line ${raw.line})`;
  const err = (message: string, w = where) => errors.push({ where: w, message });
  const warn = (message: string, w = where) => warnings.push({ where: w, message });
  if (!raw.metaOk) { err("has no line of three dashes (---) after its settings, so its settings and text can't be told apart."); return null; }
  const v = raw.meta.v, l = raw.meta.l;
  const type = (v.type ?? "").toLowerCase() as LessonFrontmatter["type"];
  if (!["video", "reading", "check", "exercise"].includes(type)) { err(`needs “type:” set to video, reading, check or exercise (found “${v.type ?? ""}”).`); return null; }
  if (!title0) { err("needs a “title:”."); return null; }
  const source = v.source ? nameUrl(v.source, m => warn(m), "source") : { name: courseSource };
  const links = (l.links ?? []).flatMap(x => {
    const md = /^\[([^\]]+)\]\(([^)\s]+)\)\s*(?:\|\s*(\w+))?$/.exec(x);
    const [label, url, kind] = md ? [md[1], md[2], md[3]] : x.split("|").map(p => p.trim());
    if (!label || !safeUrl(url)) { warn(`link “${x.slice(0, 60)}” isn't “Label | https://…”, so it was left out.`); return []; }
    return [{ label, url: safeUrl(url)!, ...(["article", "pdf", "docs", "video", "book"].includes(kind ?? "") ? { kind: kind as "article" } : {}) }];
  });
  const sources = (l.sources ?? []).map(x => {
    const md = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(x);
    const s = nameUrl(md ? `${md[1]} | ${md[2]}` : x, m => warn(m), "source");
    return { ...s, name: s.name.slice(0, 200) };
  }).slice(0, 12);
  const common = { id: "x", title: title0, source: !v.source && sources.length ? { name: sources[0].name } : source, ...(sources.length ? { sources } : {}), ...(links.length ? { links } : {}) };
  const body = trimBlock(raw.body);
  if (body.length > LIMITS.lessonChars) { err(`is ${body.length.toLocaleString()} characters long; the limit is ${LIMITS.lessonChars.toLocaleString()}. Split it into two lessons.`); return null; }
  let fm: unknown, out = body;
  if (type === "reading") {
    if (!body) { err("is a reading with no text."); return null; }
    fm = { ...common, type, ...(v.lede ? { lede: v.lede } : {}) };
  } else if (type === "video") {
    const id = youtubeId(v.youtube ?? v.youtubeid ?? v.video ?? v.url ?? "");
    if (!id) { err("is a video but has no usable “youtube:” (an 11-character id or a YouTube link). If the AI isn't sure the video exists, it should write a reading instead."); return null; }
    const start = Number.parseInt(v.start ?? "", 10);
    fm = { ...common, type, youtubeId: id, ...(Number.isFinite(start) && start > 0 ? { start } : {}), ...(l.focus?.length ? { focus: l.focus } : {}) };
  } else if (type === "check") {
    const questions = parseQuestions(raw.body, where, errors, warn);
    if (!questions.length) { if (!errors.some(e => e.where?.startsWith(where))) err("has no questions. Each starts with “### Question”."); return null; }
    if (questions.length > LIMITS.questions) { err(`has ${questions.length} questions; the limit is ${LIMITS.questions}.`); return null; }
    fm = { ...common, type, questions }; out = "";
  } else {
    const steps = l.steps ?? [];
    if (!v.goal) { err("is an exercise with no “goal:”."); return null; }
    if (!steps.length) { err("is an exercise with no “steps:” list."); return null; }
    fm = { ...common, type, goal: v.goal, steps, hints: l.hints ?? [] };
    const key = trimBlock(raw.answer ?? []);
    out = key ? `${body}\n\n${AFTER_STEPS}\n\n${key}` : body;
  }
  const parsed = LessonFrontmatterSchema.safeParse(fm);
  if (!parsed.success) { err(parsed.error.issues.map(i => `${i.path.join(".") || "settings"}: ${i.message}`).join("; ")); return null; }
  const given = v.id ? slug(v.id) : "";
  return { fm: { ...parsed.data, id: given || slug(title0) || "lesson" }, body: out, explicitId: !!given };
}

function build(head: Meta, sections: RawSection[], errors: ImportIssue[], warnings: ImportIssue[]): ParsedCourse | null {
  const h = head.v;
  const title = h.title;
  if (!title) errors.push({ where: "Course header", message: "needs a “title:”." });
  if (!sections.length) errors.push({ message: "The file has no lessons. Each lesson starts with “=== LESSON ===”." });
  if (sections.length > LIMITS.sections) errors.push({ message: `The course has ${sections.length} sections; the limit is ${LIMITS.sections}.` });
  const author = h.author ?? "AI-written course";
  // One slot per lesson block, in file order. A broken lesson keeps its place so that a corrected copy
  // of it (same title), pasted after the file, fills the slot and clears its errors.
  type Slot = { sec: number; made: ReturnType<typeof lessonFrom>; errs: ImportIssue[]; explicit: boolean };
  const slots: Slot[] = [], byKey = new Map<string, Slot>();
  let n = 0;
  sections.forEach((rs, si) => rs.lessons.forEach(rl => {
    n++;
    if (n > LIMITS.lessons) { if (n === LIMITS.lessons + 1) errors.push({ message: `The course has more than ${LIMITS.lessons} lessons, which is the limit.` }); return; }
    const le: ImportIssue[] = [], lw: ImportIssue[] = [];
    const made = lessonFrom(rl, n, author, le, lw);
    const explicitId = rl.meta.v.id ? slug(rl.meta.v.id) : "";
    const key = explicitId || (rl.meta.v.title ? slug(rl.meta.v.title) : "");
    const prev = key ? byKey.get(key) : undefined;
    if (prev && (prev.errs.length || (explicitId && prev.explicit))) {
      if (made) {
        if (!prev.errs.length) warnings.push({ where: `Lesson “${made.fm.title}”`, message: "appears twice, so the later version is used." });
        Object.assign(prev, { made, errs: [], explicit: !!explicitId }); warnings.push(...lw);
      } else if (prev.errs.length) prev.errs = le;
      else warnings.push(...le.map(e => ({ ...e, message: `${e.message} (the earlier copy of this lesson is used)` })));
      return;
    }
    const slot: Slot = { sec: si, made, errs: le, explicit: !!explicitId };
    slots.push(slot);
    if (key && !prev) byKey.set(key, slot);
    warnings.push(...lw);
  }));
  for (const sl of slots) errors.push(...sl.errs);

  const used = new Set<string>(), bodies: Record<string, string> = {};
  const outSections: CourseMeta["sections"] = [];
  let total = 0;
  sections.forEach((rs, si) => {
    const sid = `s${si + 1}`;
    const lessons: LessonMeta[] = [];
    for (const sl of slots) {
      if (sl.sec !== si || !sl.made) continue;
      const base = sl.made.fm.id;
      let id = base, k = 2;
      while (used.has(id)) id = `${base.slice(0, 44)}-${k++}`;
      used.add(id);
      bodies[id] = sl.made.body; total += sl.made.body.length;
      lessons.push({ ...sl.made.fm, id, sectionId: sid } as LessonMeta);
    }
    if (lessons.length) outSections.push({ id: sid, title: rs.title || (sections.length === 1 ? title ?? "Lessons" : `Section ${si + 1}`), lessons });
    else if (rs.lessons.length === 0) warnings.push({ where: `Section “${rs.title}”`, message: "has no lessons and was left out." });
    if (!rs.title && rs.lessons.length) warnings.push({ where: `Lesson at line ${rs.lessons[0].line}`, message: "comes before any “=== SECTION: … ===” line; it was put in an untitled section." });
  });
  if (total > LIMITS.totalChars) errors.push({ message: `The course text is ${(total / 1e6).toFixed(1)} MB; the limit is ${LIMITS.totalChars / 1e6} MB.` });
  if (!title || !outSections.length || errors.length) return null;

  const [rTitle, rWhy] = (h.reward ?? "").split("|").map(s => s.trim());
  const pass = Number.parseInt(h.pass ?? h.passpercent ?? "", 10);
  const file: unknown = {
    id: slug(title) || "course",
    title,
    subtitle: h.subtitle ?? "",
    code: /^[A-Z]{2}$/.test((h.code ?? "").toUpperCase()) ? h.code.toUpperCase() : initialsOf(title),
    reward: { title: rTitle || "Course certificate", ...(rWhy ? { why: rWhy } : {}) },
    ...(pass >= 1 && pass <= 100 ? { passPercent: pass } : {}),
    sections: outSections.map(s => ({ id: s.id, title: s.title, lessons: s.lessons.map(l => l.id) })),
  };
  const course = CourseFileSchema.safeParse(file);
  if (!course.success) { errors.push({ where: "Course header", message: course.error.issues.map(i => `${i.path.join(".")}: ${i.message}`).join("; ") }); return null; }
  if (!SLUG.test(course.data.id)) return null;
  const meta: CourseMeta = { ...(course.data as CourseFile), sections: outSections };
  return { meta, bodies };
}

const initialsOf = (title: string) => {
  const words = title.toUpperCase().replace(/[^A-Z ]/g, " ").split(/\s+/).filter(Boolean);
  return ((words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "CH").padEnd(2, "X").slice(0, 2))).slice(0, 2);
};

const stats = (c: ParsedCourse): { sections: number; lessons: number; byType: Record<LessonFrontmatter["type"], number> } => {
  const byType = { video: 0, mixed: 0, reading: 0, check: 0, exercise: 0 };
  let lessons = 0;
  for (const s of c.meta.sections) for (const l of s.lessons) { byType[l.type]++; lessons++; }
  return { sections: c.meta.sections.length, lessons, byType };
};

/** Teaching lessons that credit nothing but the AI that wrote them. */
function unsourced(c: ParsedCourse): ImportIssue[] {
  const bare = c.meta.sections.flatMap(s => s.lessons).filter(l => l.type !== "check" && l.type !== "exercise" && !l.sources?.length && !l.source.url && /\bAI\b|^Unknown source$/i.test(l.source.name));
  if (!bare.length) return [];
  const names = bare.slice(0, 4).map(l => `“${l.title}”`).join(", ");
  return [{ message: `${bare.length === 1 ? "1 lesson names" : `${bare.length} lessons name`} no source: ${names}${bare.length > 4 ? ` and ${bare.length - 4} more` : ""}. Ask your AI to add a “sources:” list to each if you want them credited.` }];
}

function finish(course: ParsedCourse | null, errors: ImportIssue[], warnings: ImportIssue[]): ImportResult {
  if (course && !errors.length) warnings.push(...unsourced(course));
  return course && !errors.length ? { ok: true, course, warnings, stats: stats(course) } : { ok: false, errors, warnings };
}

export function parseMarkdownCourse(text: string): ImportResult {
  const errors: ImportIssue[] = [], warnings: ImportIssue[] = [];
  const s = scan(text, errors);
  if (!s) return finish(null, errors, warnings);
  const course = build(s.head, s.sections, errors, warnings);
  return finish(course, errors, warnings);
}

/* ---------- the JSON format ---------- */

/**
 * `{ ...course.json fields, "lessons": { "<lesson id>": { ...lesson frontmatter, "body": "markdown" } } }`
 * or `lessons` as an array of the same objects. Lessons are listed by the sections as in course.json.
 */
export function parseJsonCourse(text: string): ImportResult {
  const errors: ImportIssue[] = [], warnings: ImportIssue[] = [];
  let raw: unknown;
  try { raw = JSON.parse(cleanPaste(text).replace(/^[^{]*/, "").replace(/[^}]*$/, "")); }
  catch (e) { return finish(null, [{ message: `That isn't valid JSON: ${e instanceof Error ? e.message : String(e)}. (LaTeX backslashes must be doubled in JSON; the Markdown format avoids this.)` }], warnings); }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return finish(null, [{ message: "The JSON must be one object." }], warnings);
  const { lessons, ...rest } = raw as Record<string, unknown>;
  const list: Record<string, unknown>[] = Array.isArray(lessons) ? lessons as Record<string, unknown>[]
    : lessons && typeof lessons === "object" ? Object.entries(lessons).map(([id, v]) => ({ id, ...(v as object) })) : [];
  if (!list.length) return finish(null, [{ message: "The JSON needs a “lessons” list or object." }], warnings);
  const base = CourseFileSchema.safeParse({ ...rest, id: typeof rest.id === "string" && SLUG.test(rest.id) ? rest.id : slug(String(rest.title ?? "")) || "course" });
  if (!base.success) return finish(null, base.error.issues.map(i => ({ where: "Course", message: `${i.path.join(".") || "course"}: ${i.message}` })), warnings);
  const byId = new Map(list.map(l => [String(l.id), l]));
  const bodies: Record<string, string> = {}, sections: CourseMeta["sections"] = [];
  let total = 0, count = 0;
  for (const s of base.data.sections) {
    const ls: LessonMeta[] = [];
    for (const lid of s.lessons) {
      const item = byId.get(lid);
      if (!item) { errors.push({ where: `Section “${s.title}”`, message: `lists lesson “${lid}” but "lessons" has no entry with that id.` }); continue; }
      const { body, ...fmRaw } = item;
      const where = `Lesson “${lid}”`;
      const fixUrl = (u: unknown) => (typeof u === "string" ? safeUrl(u) : undefined);
      const src = (fmRaw.source ?? { name: "AI-written course" }) as { name?: string; url?: string };
      const links = Array.isArray(fmRaw.links) ? (fmRaw.links as { url?: string }[]).filter(x => fixUrl(x?.url)).map(x => ({ ...x, url: fixUrl(x.url)! })) : undefined;
      const sources = Array.isArray(fmRaw.sources) ? (fmRaw.sources as { url?: string }[]).map(x => { const { url, ...o } = x ?? {}; return { ...o, ...(fixUrl(url) ? { url: fixUrl(url) } : {}) }; }) : undefined;
      const fm = LessonFrontmatterSchema.safeParse({ ...fmRaw, ...(sources ? { sources } : {}), id: lid, source: { name: src.name ?? "AI-written course", ...(fixUrl(src.url) ? { url: fixUrl(src.url) } : {}) }, ...(links ? { links } : {}) });
      if (!fm.success) { errors.push({ where, message: fm.error.issues.map(i => `${i.path.join(".") || "settings"}: ${i.message}`).join("; ") }); continue; }
      const text = typeof body === "string" ? body.trim() : "";
      if (fm.data.type === "reading" && !text) { errors.push({ where, message: "is a reading with no “body”." }); continue; }
      if (text.length > LIMITS.lessonChars) { errors.push({ where, message: `body is over ${LIMITS.lessonChars.toLocaleString()} characters.` }); continue; }
      bodies[lid] = fm.data.type === "check" ? "" : text; total += text.length; count++;
      ls.push({ ...fm.data, sectionId: s.id });
    }
    if (ls.length) sections.push({ id: s.id, title: s.title, lessons: ls });
  }
  if (count > LIMITS.lessons) errors.push({ message: `The course has ${count} lessons; the limit is ${LIMITS.lessons}.` });
  if (total > LIMITS.totalChars) errors.push({ message: `The course text is over ${LIMITS.totalChars / 1e6} MB.` });
  if (base.data.sections.length > LIMITS.sections) errors.push({ message: `The course has more than ${LIMITS.sections} sections.` });
  return finish(sections.length ? { meta: { ...base.data, sections }, bodies } : null, errors, warnings);
}

/** Reads whatever was pasted or uploaded: the Markdown format, or JSON if it starts with a brace. */
export function parseCourse(text: string): ImportResult {
  const t = cleanPaste(text).trim();
  if (!t) return { ok: false, errors: [{ message: "Nothing to import yet. Paste the AI's file, or choose it from your device." }], warnings: [] };
  if (t.startsWith("{") && !/^={3,}\s*COURSEHUB COURSE/im.test(t)) return parseJsonCourse(t);
  return parseMarkdownCourse(t);
}

/** A course id that no one else has: the title plus six random characters. */
export function uniqueCourseId(title: string, rand: () => number = Math.random): string {
  const tail = Array.from({ length: 6 }, () => "abcdefghjkmnpqrstuvwxyz23456789"[Math.floor(rand() * 31)]).join("");
  return `${slug(title).slice(0, 36).replace(/-+$/, "") || "course"}-${tail}`;
}
