import Anthropic from "@anthropic-ai/sdk";
import type { Tier } from "./prompts";

/*
 * The model calls behind course creation. Server only: the keys never leave the server.
 *
 * Allow-listed members run on Claude with ANTHROPIC_API_KEY; every model is picked per stage:
 *   ask    follow-up questions   Claude Haiku 5.5   (fast and cheap: the person is waiting on it)
 *   plan   the outline           Claude Opus 5.5    (one call that decides the whole course)
 *   write  each lesson           Claude Sonnet 5.5  (many calls in parallel: quality at half Opus's price)
 * Visitors run on Gemini's free tier with GEMINI_API_KEY, trying a stronger Flash model first and
 * falling back to the tutor's Flash-Lite when Google refuses or is busy.
 * Each choice can be overridden with an environment variable (CREATE_ASK_MODEL, CREATE_PLAN_MODEL, ...).
 */

export type Stage = "ask" | "plan" | "write";

const CLAUDE: Record<Stage, { env: string; model: string; effort: "low" | "medium" | "high"; maxTokens: number }> = {
  ask: { env: "CREATE_ASK_MODEL", model: "claude-haiku-5-5", effort: "low", maxTokens: 4000 },
  plan: { env: "CREATE_PLAN_MODEL", model: "claude-opus-5-5", effort: "medium", maxTokens: 24000 },
  write: { env: "CREATE_WRITE_MODEL", model: "claude-sonnet-5-5", effort: "medium", maxTokens: 32000 },
};
const GEMINI: Record<Stage, { env: string; models: string[]; maxTokens: number }> = {
  ask: { env: "CREATE_GEMINI_ASK_MODEL", models: ["gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash"], maxTokens: 3000 },
  plan: { env: "CREATE_GEMINI_PLAN_MODEL", models: ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"], maxTokens: 16000 },
  write: { env: "CREATE_GEMINI_WRITE_MODEL", models: ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"], maxTokens: 16000 },
};

export type AiFailure = { ok: false; status: 429 | 502 | 503; error: "busy" | "upstream" | "not-configured" | "refused" };
export type AiResult = { ok: true; json: unknown; model: string } | AiFailure;

/**
 * Make a near-JSON reply parse. Smaller models write LaTeX straight into strings (`\alpha`, `\frac`) and
 * sometimes raw line breaks: escape every backslash that doesn't start a JSON escape, and every raw control
 * character inside a string. Valid JSON passes through unchanged.
 */
export function repairJson(t: string): string {
  let out = "", inStr = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (!inStr) { out += c; if (c === '"') inStr = true; continue; }
    if (c === '"') { out += c; inStr = false; continue; }
    if (c === "\\") {
      const n = t[i + 1] ?? "";
      if (n === "u" ? /^[0-9a-fA-F]{4}$/.test(t.slice(i + 2, i + 6)) : '"\\/bfnrt'.includes(n) && n !== "") { out += c + n; i++; }
      else out += "\\\\";
      continue;
    }
    if (c === "\n") out += "\\n"; else if (c === "\r") out += "\\r"; else if (c === "\t") out += "\\t";
    else if (c < " ") out += `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`;
    else out += c;
  }
  return out;
}

/** LaTeX that a model wrote as a JSON escape (`\frac` read as form feed + "rac") turned back into LaTeX. */
function unescapeLatex(v: unknown): unknown {
  if (typeof v === "string") {
    return v.replace(/\u0008/g, "\\b").replace(/\f/g, "\\f")
      .replace(/\t(?=[a-zA-Z])/g, "\\t").replace(/\r(?=[a-zA-Z])/g, "\\r")
      .replace(/\n(?=(?:abla|eq|eg|u|ot|otin|ewline|i|e|leftarrow|earrow|warrow)\b)/g, "\\n");
  }
  if (Array.isArray(v)) return v.map(unescapeLatex);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, unescapeLatex(x)]));
  return v;
}

/** The JSON object in a reply, even with a fence or a sentence around it, or LaTeX left unescaped. */
export function extractJson(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  const tries = [t, a >= 0 && b > a ? t.slice(a, b + 1) : ""].filter(Boolean);
  for (const x of tries) { try { return unescapeLatex(JSON.parse(x)); } catch { /* next */ } }
  for (const x of tries) { try { return unescapeLatex(JSON.parse(repairJson(x))); } catch { /* next */ } }
  return undefined;
}

export function modelFor(tier: Tier, stage: Stage): string {
  if (tier === "claude") return process.env[CLAUDE[stage].env] || CLAUDE[stage].model;
  return process.env[GEMINI[stage].env] || GEMINI[stage].models[0];
}

/**
 * One JSON answer. `system` parts are joined in order; the part marked `cache` is the shared prefix
 * (the course outline for writers) and is cached on Claude.
 */
export async function askJson(opts: {
  tier: Tier; stage: Stage; system: { text: string; cache?: boolean }[]; user: string;
  schema: Record<string, unknown>; userId?: string; signal?: AbortSignal;
}): Promise<AiResult> {
  return opts.tier === "claude" ? claude(opts) : gemini(opts);
}

async function claude(o: Parameters<typeof askJson>[0]): Promise<AiResult> {
  const cfg = CLAUDE[o.stage], model = modelFor("claude", o.stage);
  const client = new Anthropic({ maxRetries: 2 });
  try {
    const stream = client.beta.messages.stream({
      model, max_tokens: cfg.maxTokens,
      betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      output_config: { effort: cfg.effort, format: { type: "json_schema", schema: o.schema } },
      system: o.system.map(s => ({ type: "text" as const, text: s.text, ...(s.cache ? { cache_control: { type: "ephemeral" as const } } : {}) })),
      messages: [{ role: "user", content: o.user }],
      ...(o.userId ? { metadata: { user_id: o.userId } } : {}),
    }, { signal: o.signal });
    const res = await stream.finalMessage();
    if (res.stop_reason === "refusal") return { ok: false, status: 502, error: "refused" };
    const text = res.content.filter(c => c.type === "text").map(c => (c as { text: string }).text).join("");
    const json = extractJson(text);
    if (json === undefined) { console.error("Create: Claude reply wasn't JSON", o.stage, res.stop_reason, text.length); return { ok: false, status: 502, error: "upstream" }; }
    return { ok: true, json, model };
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return { ok: false, status: 429, error: "busy" };
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) { console.error("Create: the Anthropic key was refused."); return { ok: false, status: 503, error: "not-configured" }; }
    if (e instanceof Anthropic.APIError) { console.error("Create: API error", o.stage, e.status, e.message); return { ok: false, status: e.status === 529 ? 429 : 502, error: e.status === 529 ? "busy" : "upstream" }; }
    if (o.signal?.aborted) return { ok: false, status: 502, error: "upstream" };
    console.error("Create: request failed", o.stage, e instanceof Error ? e.message : e);
    return { ok: false, status: 502, error: "upstream" };
  }
}

/** Models that refused or don't exist for this key: skipped for a while so later calls go straight to one that works. */
const skip = new Map<string, number>();

async function gemini(o: Parameters<typeof askJson>[0]): Promise<AiResult> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return { ok: false, status: 503, error: "not-configured" };
  const cfg = GEMINI[o.stage];
  const pinned = process.env[cfg.env];
  const chain = (pinned ? [pinned, ...cfg.models] : cfg.models).filter((m, i, a) => a.indexOf(m) === i);
  const now = Date.now();
  let last: AiFailure = { ok: false, status: 502, error: "upstream" };
  for (const model of chain) {
    if ((skip.get(model) ?? 0) > now && model !== chain.at(-1)) continue;
    let res: Response;
    try {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST", signal: o.signal,
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: o.system.map(s => s.text).join("\n\n") }] },
          contents: [{ role: "user", parts: [{ text: o.user }] }],
          generationConfig: { maxOutputTokens: cfg.maxTokens, temperature: o.stage === "write" ? 0.5 : 0.4, responseMimeType: "application/json" },
        }),
      });
    } catch {
      if (o.signal?.aborted) return last;
      last = { ok: false, status: 502, error: "upstream" };
      continue;
    }
    if (res.status === 429 || res.status === 400 || res.status === 403 || res.status === 404) {
      const detail = await res.text().then(t => t.slice(0, 200), () => "");
      // a missing or refused model is skipped for an hour; a busy one for a minute
      skip.set(model, now + (res.status === 429 ? 60_000 : 3_600_000));
      if (res.status !== 429) console.error("Create: Gemini refused", model, res.status, detail);
      else console.warn("Create: Gemini busy", model, o.stage);
      last = res.status === 429 ? { ok: false, status: 429, error: "busy" } : { ok: false, status: 503, error: "not-configured" };
      continue;
    }
    if (!res.ok) { last = { ok: false, status: 502, error: "upstream" }; continue; }
    const body = await res.json().catch(() => null) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[]; promptFeedback?: { blockReason?: string } } | null;
    if (body?.promptFeedback?.blockReason) return { ok: false, status: 502, error: "refused" };
    const text = (body?.candidates?.[0]?.content?.parts ?? []).filter(p => !p.thought && typeof p.text === "string").map(p => p.text).join("");
    const json = extractJson(text);
    if (json === undefined) { console.error("Create: Gemini reply wasn't JSON", model, body?.candidates?.[0]?.finishReason, text.length); last = { ok: false, status: 502, error: "upstream" }; continue; }
    return { ok: true, json, model };
  }
  return last;
}
