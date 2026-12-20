import Anthropic from "@anthropic-ai/sdk";
import { allowed, crossSite, fail, readableCourse, signedIn, SMART_MODEL, softLimiter } from "@/lib/ai/server";
import { clientIp, takeGuestQuota } from "@/lib/tutor/guest";
import { geminiJson } from "@/lib/tutor/gemini";
import { courseConcepts } from "@/lib/practice/items";
import { describeQuestion } from "@/lib/tutor/prompt";
import { parseTaught, TEACH_RULES, TeachRequest, teachJsonSchema, teachLessonsText, teachUserText } from "@/lib/practice/teach";

/*
 * Teach me: one question at a time on a concept, written from the lessons tagged with it.
 * Allow-listed members get Claude Sonnet 5.5; everyone else gets Gemini's free tier, with daily limits (scope "teach").
 * The lesson text is loaded here, so a page can't put anything else into the prompt.
 */

export const maxDuration = 60;

const limited = softLimiter(10 * 60_000, 60);
const json = (body: unknown) => Response.json(body, { headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  const claudeKey = process.env.ANTHROPIC_API_KEY, geminiKey = process.env.GEMINI_API_KEY;
  if (!claudeKey && !geminiKey) return fail(503, "not-configured");
  const user = await signedIn(request);
  const member = claudeKey && user && allowed(user.email) ? user : null;
  if (!member && !geminiKey) return user ? fail(403, "not-allowed") : fail(401, "signed-out");
  if (!member && crossSite(request)) return fail(403, "forbidden");

  let raw: unknown;
  try { raw = await request.json(); } catch { return fail(400, "bad-request"); }
  const p = TeachRequest.safeParse(raw);
  if (!p.success) return fail(400, "bad-request");
  const b = p.data;

  const course = await readableCourse(user?.db ?? null, b.courseId, b.local).catch(() => null);
  if (!course) return fail(404, "lesson-not-found");
  const all = courseConcepts(course.meta);
  const concepts = b.concepts.map(id => all.get(id)).filter((c): c is NonNullable<typeof c> => !!c);
  if (concepts.length !== b.concepts.length) return fail(404, "lesson-not-found");
  const lessonIds = [...new Set(concepts.flatMap(c => c.lessonIds))];
  const flat = course.meta.sections.flatMap(s => s.lessons);
  // a check's text is its questions; when the tagged lessons hold little text, the rest of their section fills in
  const text = (l: (typeof flat)[number]) => (course.bodies[l.id] ?? "").trim() || (l.type === "check" ? l.questions.map(describeQuestion).join("\n\n") : "");
  const tagged = lessonIds.map(id => flat.find(l => l.id === id)).filter((l): l is NonNullable<typeof l> => !!l);
  const picked = [...tagged];
  if (tagged.reduce((n, l) => n + text(l).length, 0) < 3000) {
    for (const sid of new Set(tagged.map(l => l.sectionId))) for (const l of course.meta.sections.find(s => s.id === sid)?.lessons ?? []) if (!picked.includes(l)) picked.push(l);
  }
  const lessons = picked.map(l => ({ id: l.id, title: l.title, body: text(l) })).filter(l => l.body);
  if (!lessons.length) return fail(404, "lesson-not-found");

  if (member) {
    if (limited(member.id)) return fail(429, "rate-limited");
  } else {
    const quota = await takeGuestQuota(clientIp(request.headers), geminiKey!, "teach");
    if (quota === "burst") return fail(429, "rate-limited");
    if (quota === "ip") return fail(429, "daily-limit");
    if (quota === "total") return fail(429, "daily-limit-all");
  }

  const material = `Course: ${course.meta.title}\n\n${teachLessonsText(lessons)}`;
  const userText = teachUserText({ course: course.meta.title, concepts: concepts.map(c => ({ id: c.id, title: c.title })), mastery: b.mastery, asked: b.asked, last: b.last });
  const target = { concepts: b.concepts, lessonIds: lessons.map(l => l.id) };

  if (!member) {
    const r = await geminiJson({ key: geminiKey!, model: process.env.GEMINI_MODEL, system: `${TEACH_RULES}\n\n${material}`, user: `${userText}\nUse exactly these keys: ${teachJsonSchema().required.join(", ")}.`, maxTokens: 2500, signal: request.signal });
    if (!r.ok) return fail(r.status, r.error);
    const t = parseTaught(r.text, target);
    return t ? json(t) : fail(502, "upstream");
  }

  const client = new Anthropic();
  try {
    const res = await client.beta.messages.create({
      model: SMART_MODEL(), max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: teachJsonSchema() } },
      system: [{ type: "text", text: TEACH_RULES }, { type: "text", text: material, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: userText }],
      metadata: { user_id: member.id },
    }, { signal: request.signal });
    if (res.stop_reason === "refusal") return fail(502, "upstream");
    const out = res.content.filter(c => c.type === "text").map(c => (c as { text: string }).text).join("");
    const t = parseTaught(out, target);
    return t ? json(t) : fail(502, "upstream");
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return fail(429, "busy");
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) { console.error("Teach: the Anthropic key was refused."); return fail(503, "not-configured"); }
    if (e instanceof Anthropic.APIError) { console.error("Teach: API error", e.status, e.message); return fail(e.status === 529 ? 429 : 502, "upstream"); }
    console.error("Teach: request failed", e);
    return fail(502, "upstream");
  }
}
