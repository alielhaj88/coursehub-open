import { z } from "zod";
import { fail } from "@/lib/ai/server";
import { askJson } from "@/lib/create/models";
import { ASK_RULES, askJsonSchema, askUserText } from "@/lib/create/prompts";
import { caller, ok, readJson, take } from "@/lib/create/server";
import { AskedQuestion, Brief } from "@/lib/create/spec";
import { slug } from "@/lib/import/parse";

/* Course creation, step 1: two or three follow-up questions written for this topic and this learner. */

export const maxDuration = 60;

const Body = Brief.pick({ topic: true, goals: true, outcome: true, level: true, known: true });

export async function POST(request: Request) {
  const who = await caller(request);
  if (who instanceof Response) return who;
  const p = Body.safeParse(await readJson(request, 8_000));
  if (!p.success) return fail(400, "bad-request");
  const held = await take(request, who, "ask");
  if (held) return held;

  const r = await askJson({ tier: who.tier, stage: "ask", system: [{ text: ASK_RULES }], user: askUserText(p.data), schema: askJsonSchema(), userId: who.userId, signal: request.signal });
  if (!r.ok) return fail(r.status, r.error === "refused" ? "upstream" : r.error);
  const raw = (r.json as { questions?: unknown[] })?.questions ?? [];
  const questions = (Array.isArray(raw) ? raw : []).slice(0, 3).flatMap((q, i) => {
    const o = q as Record<string, unknown>;
    const options = (Array.isArray(o.options) ? o.options : []).slice(0, 6).map(x => ({ label: String((x as { label?: unknown })?.label ?? "").slice(0, 60).trim(), detail: String((x as { detail?: unknown })?.detail ?? "").slice(0, 120).trim() })).filter(x => x.label);
    const parsed = AskedQuestion.safeParse({
      id: slug(String(o.prompt ?? "")).slice(0, 40) || `q${i + 1}`,
      prompt: String(o.prompt ?? "").slice(0, 160).trim(),
      help: String(o.help ?? "").slice(0, 200).trim(),
      multi: o.multi === true,
      options,
      suggested: (Array.isArray(o.suggested) ? o.suggested : []).map(Number).filter(n => Number.isInteger(n) && n >= 0 && n < options.length).slice(0, 6),
    });
    return parsed.success ? [parsed.data] : [];
  });
  return ok({ questions: z.array(AskedQuestion).parse(questions) });
}
