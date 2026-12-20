import { randomBytes } from "node:crypto";
import { z } from "zod";
import { fail } from "@/lib/ai/server";
import { canonical, sha256, sign, verify } from "@/lib/create/seal";
import { caller, ok, readJson, take } from "@/lib/create/server";
import { lessonCount, Outline, type Ticket } from "@/lib/create/spec";

/* Course creation, step 3: the learner approved the outline. Counts one course and issues the job's ticket. */

const Body = z.object({ outline: Outline, sig: z.string().max(100) }).strict();
const DAYS = 3;

export async function POST(request: Request) {
  const who = await caller(request);
  if (who instanceof Response) return who;
  const p = Body.safeParse(await readJson(request, 80_000));
  if (!p.success) return fail(400, "bad-request");
  if (!verify(`outline:${who.tier}`, p.data.outline, p.data.sig)) return fail(400, "bad-outline");
  const held = await take(request, who, "course");
  if (held) return held;
  const ticket: Ticket = {
    job: randomBytes(12).toString("hex"),
    tier: who.tier,
    oh: sha256(canonical(p.data.outline)),
    exp: Date.now() + DAYS * 86_400_000,
    lessons: lessonCount(p.data.outline),
  };
  return ok({ ticket, tsig: sign("ticket", ticket) });
}
