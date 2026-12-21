import { z } from "zod";

/** What the grader returns for a written answer. Shared by the route, the client and their tests. */
export const Mark = z.enum(["met", "partial", "missed"]);
export const GradeResult = z.object({
  points: z.array(z.object({ mark: Mark, note: z.string().max(400) })).min(1).max(6),
  feedback: z.string().max(1200),
  misconception: z.string().max(400).optional().nullable(),
}).strict();
export type GradeResult = z.infer<typeof GradeResult> & { score: number };

/** Score from the marks: met counts 1, partial 0.5. */
export const scoreOf = (points: { mark: z.infer<typeof Mark> }[]) =>
  points.length ? Math.round((points.reduce((n, p) => n + (p.mark === "met" ? 1 : p.mark === "partial" ? 0.5 : 0), 0) / points.length) * 100) / 100 : 0;

/**
 * JSON Schema for the model's structured output (same shape as GradeResult).
 * The Claude API only accepts minItems 0 or 1 on arrays (and no maxItems), so the schema can't pin the
 * rubric length. The prompt asks for exactly n points and parseGrade checks the count.
 */
export const gradeJsonSchema = () => ({
  type: "object",
  additionalProperties: false,
  required: ["points", "feedback", "misconception"],
  properties: {
    points: {
      type: "array", minItems: 1,
      items: { type: "object", additionalProperties: false, required: ["mark", "note"], properties: { mark: { type: "string", enum: ["met", "partial", "missed"] }, note: { type: "string" } } },
    },
    feedback: { type: "string" },
    misconception: { type: ["string", "null"] },
  },
});

/** Parses the model's JSON against the rubric length. Null when it doesn't fit. */
export function parseGrade(text: string, n: number): GradeResult | null {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return null; }
  const r = GradeResult.safeParse(raw);
  if (!r.success || r.data.points.length !== n) return null;
  return { ...r.data, score: scoreOf(r.data.points) };
}
