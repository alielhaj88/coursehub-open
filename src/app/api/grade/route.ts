import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { allowed, crossSite, fail, LocalCourse, readableCourse, signedIn, SMART_MODEL, softLimiter } from "@/lib/ai/server";
import { clientIp, takeGuestQuota } from "@/lib/tutor/guest";
import { geminiJson } from "@/lib/tutor/gemini";
import { gradeJsonSchema, parseGrade } from "@/lib/practice/grade";
import { GRADE_RULES, gradeUserText } from "@/lib/practice/gradePrompt";
import { questionId } from "@/lib/practice/items";

/*
 * Grades a written answer against its rubric. Signed-in people on the allow list are graded by Claude Sonnet 5.5;
 * everyone else by Gemini on the free tier, with daily limits (lib/tutor/guest, scope "grade").
 * For course questions the browser sends only the item id; the rubric is loaded here so a page can't change it.
 * Tutor-made questions send their rubric inline (they exist only on the device that asked for them).
 */

export const maxDuration = 60;

const Id = z.string().regex(/^[a-z0-9-]+$/).max(120);
const Body = z.object({
  courseId: Id, lessonId: Id,
  itemId: Id.optional(),
  item: z.object({ prompt: z.string().min(1).max(2000), rubric: z.array(z.string().min(1).max(400)).min(1).max(6), model: z.string().min(1).max(3000) }).strict().optional(),
  answer: z.string().trim().min(1).max(3000),
  dispute: z.string().trim().max(600).optional(),
  local: LocalCourse.optional(),
}).strict().refine(b => !!b.itemId !== !!b.item, { message: "itemId or item" });

const limited = softLimiter(10 * 60_000, 40);

export async function POST(request: Request) {
  const claudeKey = process.env.ANTHROPIC_API_KEY, geminiKey = process.env.GEMINI_API_KEY;
  if (!claudeKey && !geminiKey) return fail(503, "not-configured");
  const user = await signedIn(request);
  const member = claudeKey && user && allowed(user.email) ? user : null;
  if (!member && !geminiKey) return user ? fail(403, "not-allowed") : fail(401, "signed-out");
  if (!member && crossSite(request)) return fail(403, "forbidden");

  let raw: unknown;
  try { raw = await request.json(); } catch { return fail(400, "bad-request"); }
  const p = Body.safeParse(raw);
  if (!p.success) return fail(400, "bad-request");
  const b = p.data;

  const course = await readableCourse(user?.db ?? null, b.courseId, b.local).catch(() => null);
  if (!course) return fail(404, "lesson-not-found");
  const lesson = course.meta.sections.flatMap(s => s.lessons).find(l => l.id === b.lessonId);
  if (!lesson) return fail(404, "lesson-not-found");
  let q: { prompt: string; rubric: string[]; model: string } | null = b.item ?? null;
  if (b.itemId) {
    if (lesson.type !== "check") return fail(404, "lesson-not-found");
    const found = lesson.questions.find((x, i) => questionId(lesson.id, x, i) === b.itemId);
    if (!found || found.kind !== "written") return fail(404, "lesson-not-found");
    q = found;
  }
  if (!q) return fail(400, "bad-request");

  if (member) {
    if (limited(member.id)) return fail(429, "rate-limited");
  } else {
    const quota = await takeGuestQuota(clientIp(request.headers), geminiKey!, "grade");
    if (quota === "burst") return fail(429, "rate-limited");
    if (quota === "ip") return fail(429, "daily-limit");
    if (quota === "total") return fail(429, "daily-limit-all");
  }

  const text = gradeUserText({ course: course.meta.title, lesson: lesson.title, prompt: q.prompt, rubric: q.rubric, model: q.model, answer: b.answer, dispute: b.dispute });
  const n = q.rubric.length;

  if (!member) {
    const r = await geminiJson({ key: geminiKey!, model: process.env.GEMINI_MODEL, system: GRADE_RULES, user: text, maxTokens: 1500, signal: request.signal });
    if (!r.ok) return fail(r.status, r.error);
    const g = parseGrade(r.text, n);
    return g ? Response.json(g, { headers: { "Cache-Control": "no-store" } }) : fail(502, "upstream");
  }

  const client = new Anthropic();
  try {
    const res = await client.beta.messages.create({
      model: SMART_MODEL(), max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: gradeJsonSchema(n) } },
      system: GRADE_RULES,
      messages: [{ role: "user", content: text }],
      metadata: { user_id: member.id },
    }, { signal: request.signal });
    if (res.stop_reason === "refusal") return fail(502, "upstream");
    const out = res.content.filter(c => c.type === "text").map(c => (c as { text: string }).text).join("");
    const g = parseGrade(out, n);
    return g ? Response.json(g, { headers: { "Cache-Control": "no-store" } }) : fail(502, "upstream");
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return fail(429, "busy");
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) { console.error("Grade: the Anthropic key was refused."); return fail(503, "not-configured"); }
    if (e instanceof Anthropic.APIError) { console.error("Grade: API error", e.status, e.message); return fail(e.status === 529 ? 429 : 502, "upstream"); }
    console.error("Grade: request failed", e);
    return fail(502, "upstream");
  }
}
