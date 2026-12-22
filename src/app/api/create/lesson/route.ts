import { z } from "zod";
import { fail } from "@/lib/ai/server";
import { buildLesson, dropLinks, linksIn, needsSources, sourcesFrom, type BuiltLesson } from "@/lib/create/build";
import { deadLinks } from "@/lib/create/links";
import { askJson } from "@/lib/create/models";
import { outlineText, SOURCES_RULES, sourcesJsonSchema, sourcesUserText, writeJsonSchema, writeRules, writeUserText } from "@/lib/create/prompts";
import { canonical, sha256, sign, verify } from "@/lib/create/seal";
import { caller, ok, readJson, take } from "@/lib/create/server";
import { Outline, plannedLessons, Ticket } from "@/lib/create/spec";
import { takeJobBudget } from "@/lib/tutor/guest";

/*
 * Course creation, step 4: one writer writes one lesson of an approved outline. The browser runs several at once.
 * The lesson is built into CourseHub's format and checked; if the check fails, the writer gets one more try with
 * the problems listed. Every address is checked, and a lesson left without a source gets one more request for sources
 * alone; it isn't handed out without one. The lesson comes back signed, so the finished course can be sealed from these pieces only.
 */

export const maxDuration = 300;

const Body = z.object({ ticket: Ticket, tsig: z.string().max(100), outline: Outline, lessonId: z.string().regex(/^[a-z0-9-]+$/).max(48) }).strict();
/** A repair only starts if there's time left for it inside the function's limit. */
const REPAIR_BEFORE_MS = 140_000;

export async function POST(request: Request) {
  const t0 = Date.now();
  const who = await caller(request);
  if (who instanceof Response) return who;
  const p = Body.safeParse(await readJson(request, 80_000));
  if (!p.success) return fail(400, "bad-request");
  const { ticket, tsig, outline, lessonId } = p.data;
  if (!verify("ticket", ticket, tsig) || ticket.oh !== sha256(canonical(outline))) return fail(400, "bad-ticket");
  if (ticket.exp < Date.now()) return fail(410, "expired");
  if (ticket.tier !== who.tier) return fail(409, "tier-changed");
  const planned = plannedLessons(outline).find(l => l.id === lessonId);
  if (!planned) return fail(404, "lesson-not-found");

  const held = await take(request, who, "lesson");
  if (held) return held;
  if (!(await takeJobBudget(ticket.job, ticket.lessons * 3 + 6, process.env.GEMINI_API_KEY || process.env.ANTHROPIC_API_KEY!))) return fail(429, "job-limit");

  const system = [{ text: writeRules(outline) }, { text: outlineText(outline), cache: true }];
  let issues: string[] | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0 && Date.now() - t0 > REPAIR_BEFORE_MS) break;
    const r = await askJson({ tier: who.tier, stage: "write", system, user: writeUserText(outline, planned, issues), schema: writeJsonSchema(), userId: who.userId, signal: request.signal });
    if (!r.ok) return fail(r.status, r.error === "refused" ? "refused" : r.error);
    const built = buildLesson(planned, r.json, outline);
    if (!built.ok) { issues = built.issues; console.warn("Create: lesson failed checks", lessonId, r.model, issues.join(" | ")); continue; }
    const dead = await deadLinks(linksIn(built.lesson));
    let lesson: BuiltLesson = dropLinks(built.lesson, dead);
    if (needsSources(planned, outline) && !lesson.fm.sources?.length) {
      const s = await askJson({ tier: who.tier, stage: "ask", system: [{ text: SOURCES_RULES }], user: sourcesUserText(planned.title, lesson.body, [...dead]), schema: sourcesJsonSchema(), userId: who.userId, signal: request.signal });
      if (!s.ok) return fail(s.status, s.error);
      const found = { ...lesson, fm: { ...lesson.fm, sources: sourcesFrom(s.json) } } as BuiltLesson;
      lesson = dropLinks(found, await deadLinks(linksIn(found)));
      if (!lesson.fm.sources?.length) { console.warn("Create: no source held up", lessonId, s.model); break; }
    }
    return ok({ lesson, lsig: sign("lesson", { job: ticket.job, lesson }), model: r.model });
  }
  return fail(502, "unusable");
}
