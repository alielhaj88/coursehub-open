import Anthropic from "@anthropic-ai/sdk";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readableCourse } from "@/lib/ai/server";
import { systemPrompt, trimHistory, TutorRequest } from "@/lib/tutor/prompt";
import { geminiChunks, geminiContents, streamGemini, type GeminiContent, type GeminiPart } from "@/lib/tutor/gemini";
import { clientIp, takeGuestQuota } from "@/lib/tutor/guest";
import { CLAUDE_TOOLS, GEMINI_TOOLS, runTool, statusLine, type TutorCourse } from "@/lib/tutor/course";

/*
 * The lesson tutor. Both API keys are read here, on the server, and never reach the browser.
 *
 *  - Signed-in people on the TUTOR_ALLOWED_EMAILS list (or everyone signed in, if it is unset) are answered
 *    by Claude with ANTHROPIC_API_KEY. Their Supabase session is checked on every request.
 *  - Everyone else (signed out, or signed in but not on the list) gets the free guest tutor: Gemini with
 *    GEMINI_API_KEY, limited per visitor and per day (see lib/tutor/guest). Guests only get the built-in
 *    courses, plus their own imports if they are signed in.
 *
 * The course is loaded here too, so the browser can't put anything else in the system prompt. Every question
 * carries the current lesson and an outline of the whole course; the tutor reads other lessons in full only
 * when a question needs them, through the read_section and read_lessons tools (lib/tutor/course).
 */

export const maxDuration = 60;

/** Small, fast and cheap: plenty for explaining one lesson. */
const MODEL = "claude-haiku-5-5";
const MAX_TOKENS = 3000;

/** Per person, per server instance: a soft cap against runaway use, not a quota. */
const WINDOW_MS = 10 * 60_000, PER_WINDOW = 30;
const recent = new Map<string, number[]>();
function limited(userId: string): boolean {
  const now = Date.now();
  const times = (recent.get(userId) ?? []).filter(t => now - t < WINDOW_MS);
  if (times.length >= PER_WINDOW) { recent.set(userId, times); return true; }
  times.push(now);
  recent.set(userId, times);
  if (recent.size > 5000) for (const [k, v] of recent) if (!v.some(t => now - t < WINDOW_MS)) recent.delete(k);
  return false;
}

const fail = (status: number, error: string) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

/** Browsers always say where a request came from; another site's page has no business calling the guest tutor. */
function crossSite(request: Request): boolean {
  const origin = request.headers.get("origin"), host = request.headers.get("host");
  if (!origin || !host) return false;
  try { return new URL(origin).host !== host; } catch { return true; }
}

function allowed(email: string | undefined): boolean {
  const list = (process.env.TUTOR_ALLOWED_EMAILS ?? "").split(",").map(e => e.trim().toLowerCase()).filter(Boolean);
  return list.length === 0 || (!!email && list.includes(email.toLowerCase()));
}

/** The person's Supabase client (their token, so row-level security applies) and their user, or null. */
async function signedIn(request: Request): Promise<{ db: SupabaseClient; id: string; email?: string } | null> {
  const token = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url || !key) return null;
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return null;
  return { db, id: data.user.id, email: data.user.email };
}

/** Rounds of reading the tutor may do for one question before it has to answer. */
const MAX_READ_ROUNDS = 3;
/** Most course text one question may read in total (about 60K tokens). */
const MAX_READ_TOTAL = 250_000;

/** Runs the tool calls of one round, within the question's reading budget. */
function readFor(course: TutorCourse, calls: { name: string; input: unknown }[], used: { chars: number }) {
  return calls.map(c => {
    if (used.chars >= MAX_READ_TOTAL) return { ok: false, text: "You have read as much of the course as one answer allows. Answer from what you have read.", label: "" };
    const r = runTool(course, c.name, c.input);
    used.chars += r.text.length;
    return r;
  });
}

export async function POST(request: Request) {
  const claudeKey = process.env.ANTHROPIC_API_KEY, geminiKey = process.env.GEMINI_API_KEY;
  if (!claudeKey && !geminiKey) return fail(503, "not-configured");
  const user = await signedIn(request);
  const member = claudeKey && user && allowed(user.email) ? user : null;
  if (!member && !geminiKey) return user ? fail(403, "not-allowed") : fail(401, "signed-out");
  if (!member && crossSite(request)) return fail(403, "forbidden");

  let body: unknown;
  try { body = await request.json(); } catch { return fail(400, "bad-request"); }
  const parsed = TutorRequest.safeParse(body);
  if (!parsed.success) return fail(400, "bad-request");
  if ("probe" in parsed.data) return new Response(null, { status: 204, headers: { "Cache-Control": "no-store", "X-Tutor-Tier": member ? "premium" : "guest" } });

  const { courseId, lessonId, messages, local } = parsed.data;
  const history = trimHistory(messages);
  if (!history?.length) return fail(400, "bad-request");

  if (member) {
    if (limited(member.id)) return fail(429, "rate-limited");
  } else if (geminiKey) {
    const quota = await takeGuestQuota(clientIp(request.headers), geminiKey);
    if (quota === "burst") return fail(429, "rate-limited");
    if (quota === "ip") return fail(429, "daily-limit");
    if (quota === "total") return fail(429, "daily-limit-all");
  }

  const course = await readableCourse(user?.db ?? null, courseId, local).catch(() => null);
  const system = course && systemPrompt(course.meta, lessonId, course.bodies[lessonId] ?? "", course);
  if (!course || !system) return fail(404, "lesson-not-found");
  if (!member && geminiKey) return guestAnswer(request, geminiKey, system, history, course);
  if (!member) return fail(503, "not-configured");

  const client = new Anthropic();
  const convo: Anthropic.MessageParam[] = history.map(t => ({ role: t.role, content: t.content }));
  const ask = (round: number) => client.messages.stream({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    output_config: { effort: "low" },
    tools: CLAUDE_TOOLS,
    // after the last reading round the tutor has to answer
    tool_choice: { type: round < MAX_READ_ROUNDS ? "auto" : "none" },
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages: convo,
    metadata: { user_id: member.id },
  }, { signal: request.signal });
  let stream = ask(0);

  // Wait for the first event so a bad key or an overloaded API returns a status, not a broken stream.
  const events = stream[Symbol.asyncIterator]();
  let first: IteratorResult<Anthropic.MessageStreamEvent>;
  try { first = await events.next(); } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return fail(429, "busy");
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) { console.error("Tutor: the Anthropic key was refused."); return fail(503, "not-configured"); }
    if (e instanceof Anthropic.APIError) { console.error("Tutor: API error", e.status, e.message); return fail(e.status === 529 ? 429 : 502, "upstream"); }
    console.error("Tutor: request failed", e);
    return fail(502, "upstream");
  }

  const enc = new TextEncoder();
  const out = new ReadableStream<Uint8Array>({
    async start(controller) {
      let wrote = false, gap = false;
      const send = (ev: Anthropic.MessageStreamEvent) => {
        if (ev.type !== "content_block_delta" || ev.delta.type !== "text_delta" || !ev.delta.text) return;
        // text written before a reading round stays apart from the answer that follows it
        controller.enqueue(enc.encode(gap ? `\n\n${ev.delta.text}` : ev.delta.text));
        wrote = true; gap = false;
      };
      const used = { chars: 0 };
      try {
        let it = events, head: IteratorResult<Anthropic.MessageStreamEvent> | null = first;
        for (let round = 0; ; round++) {
          if (head && !head.done) send(head.value);
          for (let r = await it.next(); !r.done; r = await it.next()) send(r.value);
          const final = await stream.finalMessage();
          const calls = final.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
          if (final.stop_reason === "tool_use" && calls.length && round < MAX_READ_ROUNDS) {
            const runs = readFor(course, calls, used);
            const labels = [...new Set(runs.map(r => r.label).filter(Boolean))];
            if (labels.length) controller.enqueue(enc.encode(statusLine(labels.join(" and "))));
            convo.push({ role: "assistant", content: final.content });
            convo.push({ role: "user", content: calls.map((c, i) => ({ type: "tool_result" as const, tool_use_id: c.id, content: runs[i].text, ...(runs[i].ok ? {} : { is_error: true }) })) });
            gap = wrote;
            stream = ask(round + 1);
            it = stream[Symbol.asyncIterator]();
            head = null;
            continue;
          }
          if (final.stop_reason === "refusal") controller.enqueue(enc.encode("\n\n*I can't help with that one. Try asking about the lesson another way.*"));
          else if (final.stop_reason === "max_tokens") controller.enqueue(enc.encode("\n\n*The answer was cut short. Ask me to continue.*"));
          else if (!wrote) controller.enqueue(enc.encode("*I couldn't come up with an answer. Try asking again.*"));
          break;
        }
      } catch (e) {
        if (!request.signal.aborted) {
          console.error("Tutor: stream failed", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
          controller.enqueue(enc.encode("\n\n*The answer stopped early. Try asking again.*"));
        }
      }
      controller.close();
    },
    cancel() { stream.abort(); },
  });
  return new Response(out, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

/**
 * The free tutor: Gemini's streamed answer, passed on as plain text like Claude's. Gemini may ask to read other
 * lessons once per question; that second request comes out of the visitor's daily allowance like a question.
 */
async function guestAnswer(request: Request, key: string, system: string, history: NonNullable<ReturnType<typeof trimHistory>>, course: TutorCourse) {
  const ctrl = new AbortController();
  request.signal.addEventListener("abort", () => ctrl.abort());
  const model = process.env.GEMINI_MODEL;
  const contents: GeminiContent[] = geminiContents(history);
  const res = await streamGemini({ key, model, system, history: contents, tools: GEMINI_TOOLS, signal: ctrl.signal });
  if (!res.ok) return fail(res.status, res.error);

  const enc = new TextEncoder();
  const REFUSED = new Set(["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION", "IMAGE_SAFETY"]);
  const out = new ReadableStream<Uint8Array>({
    async start(controller) {
      const note = (t: string) => controller.enqueue(enc.encode(t));
      let any = false, finish: string | null = null, blocked = false;
      const read = async (body: ReadableStream<Uint8Array>, gap: boolean) => {
        const parts: GeminiPart[] = [];
        for await (const c of geminiChunks(body)) {
          if (c.text) { note(gap && !any ? `\n\n${c.text}` : c.text); gap = false; any = true; }
          if (c.finish) finish = c.finish;
          if (c.blocked) blocked = true;
          parts.push(...c.parts);
        }
        return parts;
      };
      try {
        const parts = await read(res.body, false);
        const calls = parts.filter(p => p.functionCall?.name);
        if (calls.length && !blocked) {
          const quota = await takeGuestQuota(clientIp(request.headers), key);
          if (quota !== "ok") {
            note(`${any ? "\n\n" : ""}*To answer this I'd need to read other parts of the course, and the free tutor has reached its limit for now. Try again later, or ask about this lesson.*`);
            controller.close();
            return;
          }
          const runs = readFor(course, calls.map(c => ({ name: c.functionCall!.name, input: c.functionCall!.args })), { chars: 0 });
          const labels = [...new Set(runs.map(r => r.label).filter(Boolean))];
          if (labels.length) note(statusLine(labels.join(" and ")));
          contents.push({ role: "model", parts });
          contents.push({ role: "user", parts: calls.map((c, i) => ({ functionResponse: { ...(c.functionCall!.id ? { id: c.functionCall!.id } : {}), name: c.functionCall!.name, response: { content: runs[i].text } } })) });
          const gap = any;
          any = false; finish = null;
          // no tools on the second request: it has to answer
          const next = await streamGemini({ key, model, system, history: contents, signal: ctrl.signal });
          if (!next.ok) { note(`${gap ? "\n\n" : ""}*I couldn't read the rest of the course just now. Try asking again.*`); controller.close(); return; }
          await read(next.body, gap);
        }
        if (finish === "MAX_TOKENS") note("\n\n*The answer was cut short. Ask me to continue.*");
        else if (blocked || (finish && REFUSED.has(finish))) note("\n\n*I can't help with that one. Try asking about the lesson another way.*");
        else if (!any) note("*I couldn't come up with an answer. Try asking again.*");
      } catch (e) {
        if (!request.signal.aborted) {
          console.error("Guest tutor: stream failed", e instanceof Error ? e.message : e);
          note("\n\n*The answer stopped early. Try asking again.*");
        }
      }
      controller.close();
    },
    cancel() { ctrl.abort(); },
  });
  return new Response(out, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}
