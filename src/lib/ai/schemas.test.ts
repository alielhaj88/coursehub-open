import { describe, expect, it } from "vitest";
import { gradeJsonSchema } from "@/lib/practice/grade";
import { teachJsonSchema } from "@/lib/practice/teach";
import { askJsonSchema, planJsonSchema, writeJsonSchema } from "@/lib/create/prompts";

/*
 * The Claude API's structured outputs accept minItems 0 or 1 on arrays and no maxItems; anything else is a 400
 * ("For 'array' type, 'minItems' values other than 0 or 1 are not supported"). Counts are checked in code after parsing.
 */
function arrayProblems(node: unknown, path = "$"): string[] {
  if (!node || typeof node !== "object") return [];
  if (Array.isArray(node)) return node.flatMap((v, i) => arrayProblems(v, `${path}[${i}]`));
  const o = node as Record<string, unknown>;
  const out: string[] = [];
  if ("minItems" in o && o.minItems !== 0 && o.minItems !== 1) out.push(`${path}.minItems = ${JSON.stringify(o.minItems)}`);
  if ("maxItems" in o) out.push(`${path}.maxItems`);
  for (const [k, v] of Object.entries(o)) out.push(...arrayProblems(v, `${path}.${k}`));
  return out;
}

describe("structured output schemas", () => {
  const schemas: [string, unknown][] = [
    ["grade", gradeJsonSchema()], ["teach", teachJsonSchema()],
    ["create ask", askJsonSchema()], ["create plan", planJsonSchema()], ["create write", writeJsonSchema()],
  ];
  it.each(schemas)("%s only uses array limits the Claude API accepts", (_name, schema) => {
    expect(arrayProblems(schema)).toEqual([]);
  });
});
