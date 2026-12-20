import { z } from "zod";
import { fail } from "@/lib/ai/server";
import { assemble } from "@/lib/create/build";
import { bodyHashes, canonical, sha256, sign, signingKey, verify } from "@/lib/create/seal";
import { ok, readJson } from "@/lib/create/server";
import { Outline, plannedLessons, Ticket } from "@/lib/create/spec";
import { uniqueCourseId } from "@/lib/import/parse";
import { LessonFrontmatterSchema } from "@/lib/content/schema";

/*
 * Course creation, last step: the written lessons become one course. Only lessons this server wrote for this job
 * (checked by their signatures) go in. The course comes back with a signature over its metadata and the hash of
 * every lesson body: a visitor's course lives on their device, and the AI routes accept it only with that signature.
 */

export const maxDuration = 60;

const Piece = z.object({ lesson: z.object({ fm: z.record(z.string(), z.unknown()), body: z.string().max(80_000) }).strict(), lsig: z.string().max(100) }).strict();
const Body = z.object({ ticket: Ticket, tsig: z.string().max(100), outline: Outline, lessons: z.array(Piece).min(1).max(80) }).strict();

export async function POST(request: Request) {
  if (!signingKey()) return fail(503, "not-configured");
  const p = Body.safeParse(await readJson(request, 3_500_000));
  if (!p.success) return fail(400, "bad-request");
  const { ticket, tsig, outline, lessons } = p.data;
  if (!verify("ticket", ticket, tsig) || ticket.oh !== sha256(canonical(outline))) return fail(400, "bad-ticket");
  const planned = new Set(plannedLessons(outline).map(l => l.id));
  const built: Record<string, { fm: z.infer<typeof LessonFrontmatterSchema>; body: string }> = {};
  for (const piece of lessons) {
    if (!verify("lesson", { job: ticket.job, lesson: piece.lesson }, piece.lsig)) return fail(400, "bad-lesson");
    const fm = LessonFrontmatterSchema.safeParse(piece.lesson.fm);
    if (!fm.success || !planned.has(fm.data.id)) return fail(400, "bad-lesson");
    built[fm.data.id] = { fm: fm.data, body: piece.lesson.body };
  }
  const course = assemble(outline, built, uniqueCourseId(outline.title));
  if (!course) return fail(422, "unusable");
  const meta = { ...course.meta, private: undefined };
  const hashes = bodyHashes(course.bodies);
  return ok({ course: { meta, bodies: course.bodies }, hashes, sig: sign("course", { meta, hashes }) });
}
