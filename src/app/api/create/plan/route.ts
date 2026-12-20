import { z } from "zod";
import { fail } from "@/lib/ai/server";
import { normalizePlan } from "@/lib/create/build";
import { askJson } from "@/lib/create/models";
import { planJsonSchema, planRules, planUserText } from "@/lib/create/prompts";
import { sign, verify } from "@/lib/create/seal";
import { caller, ok, readJson, take } from "@/lib/create/server";
import { Brief, Outline } from "@/lib/create/spec";

/*
 * Course creation, step 2: the planner drafts the outline from the brief (or revises a signed outline with the
 * learner's notes). The outline comes back signed for this tier, so the writers only write what was planned here.
 */

export const maxDuration = 300;

const Body = z.object({
  brief: Brief,
  revise: z.object({ outline: Outline, sig: z.string().max(100), feedback: z.string().trim().min(2).max(800) }).strict().optional(),
}).strict();

export async function POST(request: Request) {
  const who = await caller(request);
  if (who instanceof Response) return who;
  const p = Body.safeParse(await readJson(request, 80_000));
  if (!p.success) return fail(400, "bad-request");
  const { brief, revise } = p.data;
  if (revise && !verify(`outline:${who.tier}`, revise.outline, revise.sig)) return fail(400, "bad-outline");
  const held = await take(request, who, "plan");
  if (held) return held;

  // one retry when the plan comes back unusable
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await askJson({ tier: who.tier, stage: "plan", system: [{ text: planRules(brief, who.tier) }], user: planUserText(brief, revise), schema: planJsonSchema(), userId: who.userId, signal: request.signal });
    if (!r.ok) {
      if (r.error === "refused") return fail(422, "refused");
      return fail(r.status, r.error);
    }
    const outline = normalizePlan(r.json, brief, who.tier);
    if (outline) return ok({ outline, sig: sign(`outline:${who.tier}`, outline), tier: who.tier });
    console.error("Create: plan unusable", r.model, attempt);
  }
  return fail(502, "upstream");
}
