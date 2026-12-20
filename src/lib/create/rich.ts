import { z } from "zod";

/*
 * The interactive pieces a created course carries inside its Markdown, as fenced JSON blocks (written by
 * create/build.ts). Parsing is strict: anything that doesn't fit is shown as nothing rather than as raw JSON.
 */

const Concepts = z.array(z.string().regex(/^[a-z0-9-]+$/)).max(8).optional();

export const ExampleSpec = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/).max(40),
  title: z.string().max(200),
  concepts: Concepts,
  steps: z.array(z.object({
    title: z.string().max(200).default(""),
    text: z.string().max(4000).default(""),
    ask: z.string().max(400).optional(),
    answer: z.number().finite().optional(),
    unit: z.string().max(30).optional(),
  })).min(2).max(10),
});
export type ExampleSpec = z.infer<typeof ExampleSpec>;

export const CodeSpec = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/).max(40),
  title: z.string().max(160),
  starter: z.string().max(8000),
  checks: z.array(z.tuple([z.string().max(200), z.string().max(500)])).max(8),
  concepts: Concepts,
});
export type CodeSpec = z.infer<typeof CodeSpec>;

export const RICH_LANGS = { "coursehub-example": ExampleSpec, "coursehub-code": CodeSpec } as const;

export function parseRich<K extends keyof typeof RICH_LANGS>(lang: K, text: string): z.infer<(typeof RICH_LANGS)[K]> | null {
  try { const r = RICH_LANGS[lang].safeParse(JSON.parse(text)); return r.success ? r.data as z.infer<(typeof RICH_LANGS)[K]> : null; }
  catch { return null; }
}

/** The reader-visible words of the rich blocks in a body, for search: titles and step text instead of JSON. */
export function richToText(src: string): string {
  return src.replace(/^(`{3,})(coursehub-example|coursehub-code)[ \t]*\n([\s\S]*?)\n\1[ \t]*$/gm, (_m, _f, lang: keyof typeof RICH_LANGS, json: string) => {
    const spec = parseRich(lang, json);
    if (!spec) return "";
    if ("steps" in spec) return `\n${spec.title}\n${spec.steps.map(s => `${s.title} ${s.text} ${s.ask ?? ""}`).join("\n")}\n`;
    return `\n${spec.title}\n`;
  });
}
