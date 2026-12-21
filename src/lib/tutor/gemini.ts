import type { Turn } from "./prompt";

/*
 * The guest tutor talks to Google's Gemini API over plain HTTPS (no SDK). The key goes in a header, never
 * in the URL, so it can't end up in a log line. Server only: GEMINI_API_KEY is never sent to the browser.
 */

/** Free-tier friendly. Override with GEMINI_MODEL if Google retires it. */
export const GEMINI_MODEL = "gemini-3.5-flash-lite";
/** Guests get shorter answers than signed-in people: it stretches the free quota. */
export const GEMINI_MAX_TOKENS = 2500;

/** One part of a Gemini message, kept whole so a function call's thought signature goes back unchanged. */
export type GeminiPart = { text?: string; thought?: boolean; thoughtSignature?: string; functionCall?: { id?: string; name: string; args?: Record<string, unknown> }; functionResponse?: unknown };
export type GeminiContent = { role: "user" | "model"; parts: GeminiPart[] };
export type GeminiChunk = { text: string; finish: string | null; blocked: boolean; parts: GeminiPart[] };

export const geminiContents = (history: Turn[]): GeminiContent[] =>
  history.map(t => ({ role: t.role === "assistant" ? "model" : "user", parts: [{ text: t.content }] }));

export function geminiRequestBody(system: string, history: Turn[] | GeminiContent[], tools?: unknown[]) {
  const contents = history.length && "parts" in history[0] ? history as GeminiContent[] : geminiContents(history as Turn[]);
  return {
    systemInstruction: { parts: [{ text: system }] },
    contents,
    ...(tools?.length ? { tools } : {}),
    generationConfig: { maxOutputTokens: GEMINI_MAX_TOKENS, temperature: 0.4 },
  };
}

/** One server-sent event's JSON, reduced to the text, why it ended, and whether the prompt was blocked. */
function chunkOf(block: string): GeminiChunk | null {
  const data = block.split(/\r?\n/).filter(l => l.startsWith("data:")).map(l => l.slice(5).trimStart()).join("\n");
  if (!data || data === "[DONE]") return null;
  let json: { candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[]; promptFeedback?: { blockReason?: string } };
  try { json = JSON.parse(data); } catch { return null; }
  const cand = json.candidates?.[0];
  const parts = (cand?.content?.parts ?? []).filter(p => p && typeof p === "object");
  const text = parts.filter(p => !p.thought && typeof p.text === "string").map(p => p.text).join("");
  return { text, finish: cand?.finishReason ?? null, blocked: !!json.promptFeedback?.blockReason, parts };
}

/** Reads Gemini's `alt=sse` stream and yields each event. */
export async function* geminiChunks(body: ReadableStream<Uint8Array>): AsyncGenerator<GeminiChunk> {
  const reader = body.getReader(), dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    buf += dec.decode(value, { stream: !done });
    for (let m = /\r?\n\r?\n/.exec(buf); m; m = /\r?\n\r?\n/.exec(buf)) {
      const c = chunkOf(buf.slice(0, m.index));
      buf = buf.slice(m.index + m[0].length);
      if (c) yield c;
    }
    if (done) {
      const c = buf.trim() ? chunkOf(buf) : null;
      if (c) yield c;
      return;
    }
  }
}

export type GeminiResult = { ok: true; body: ReadableStream<Uint8Array> } | { ok: false; status: 429 | 502 | 503; error: "busy" | "upstream" | "not-configured" };

/** Starts a streamed answer. Maps Google's errors to the codes the tutor route returns. */
export async function streamGemini(opts: { key: string; model?: string; system: string; history: Turn[] | GeminiContent[]; tools?: unknown[]; signal: AbortSignal }): Promise<GeminiResult> {
  const model = opts.model || GEMINI_MODEL;
  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
      method: "POST", signal: opts.signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": opts.key },
      body: JSON.stringify(geminiRequestBody(opts.system, opts.history, opts.tools)),
    });
  } catch (e) {
    if (!opts.signal.aborted) console.error("Guest tutor: Gemini request failed", e instanceof Error ? e.message : e);
    return { ok: false, status: 502, error: "upstream" };
  }
  if (res.ok && res.body) return { ok: true, body: res.body };
  const detail = await res.text().then(t => t.slice(0, 300), () => "");
  // 503 is Google's "model overloaded": a busy tutor, not a broken one
  if (res.status === 429 || res.status === 503) return { ok: false, status: 429, error: "busy" };
  if (res.status === 400 || res.status === 401 || res.status === 403 || res.status === 404) {
    console.error("Guest tutor: Gemini refused the request", res.status, detail);
    return { ok: false, status: 503, error: "not-configured" };
  }
  console.error("Guest tutor: Gemini error", res.status, detail);
  return { ok: false, status: 502, error: "upstream" };
}

/** A one-shot JSON answer from Gemini (no streaming), for grading and Teach me questions. Null text on a refusal. */
export async function geminiJson(opts: { key: string; model?: string; system: string; user: string; maxTokens?: number; signal?: AbortSignal }): Promise<{ ok: true; text: string } | { ok: false; status: 429 | 502 | 503; error: "busy" | "upstream" | "not-configured" }> {
  const model = opts.model || GEMINI_MODEL;
  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST", signal: opts.signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": opts.key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opts.system }] },
        contents: [{ role: "user", parts: [{ text: opts.user }] }],
        generationConfig: { maxOutputTokens: opts.maxTokens ?? 2000, temperature: 0.2, responseMimeType: "application/json" },
      }),
    });
  } catch {
    return { ok: false, status: 502, error: "upstream" };
  }
  if (res.status === 429) return { ok: false, status: 429, error: "busy" };
  if (res.status === 400 || res.status === 401 || res.status === 403 || res.status === 404) { console.error("Gemini refused the request", res.status); return { ok: false, status: 503, error: "not-configured" }; }
  if (!res.ok) return { ok: false, status: 502, error: "upstream" };
  const json = await res.json().catch(() => null) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] } | null;
  const text = (json?.candidates?.[0]?.content?.parts ?? []).filter(p => !p.thought && typeof p.text === "string").map(p => p.text).join("");
  return text ? { ok: true, text } : { ok: false, status: 502, error: "upstream" };
}
