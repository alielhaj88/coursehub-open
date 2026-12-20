import Anthropic from "@anthropic-ai/sdk";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { hasCourse, loadCourse } from "@/lib/content/load";
import { parseCourseRow } from "@/lib/private/row";
import { openLocal } from "@/lib/ai/server";
import type { LocalCourse } from "@/lib/create/local";
import { systemPrompt, trimHistory, TutorRequest } from "@/lib/tutor/prompt";
import { geminiChunks, streamGemini } from "@/lib/tutor/gemini";
import { clientIp, takeGuestQuota } from "@/lib/tutor/guest";

/*
 * The lesson tutor. Both API keys are read here, on the server, and never reach the browser.
 *
 *  - Signed-in people on the TUTOR_ALLOWED_EMAILS list (or everyone signed in, if it is unset) are answered
 *    by Claude with ANTHROPIC_API_KEY. Their Supabase session is checked on every request.
 *  - Everyone else (signed out, or signed in but not on the list) gets the free guest tutor: Gemini with
 *    GEMINI_API_KEY, limited per visitor and per day (see lib/tutor/guest). Guests only get the built-in
 *    courses, plus their own imports if they are signed in.
 *
 * The lesson text is loaded here too, so the browser can't put anything else in the system prompt.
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

/** The lesson's system prompt: a built-in course, or one in the database this person may read. */
async function lessonPrompt(db: SupabaseClient | null, courseId: string, lessonId: string, local?: LocalCourse): Promise<string | null> {
  if (hasCourse(courseId)) {
    const { meta, bodies } = loadCourse(courseId);
    return systemPrompt(meta, lessonId, bodies[lessonId] ?? "");
  }
  if (local) {
    const course = openLocal(local, courseId);
    return course ? systemPrompt(course.meta, lessonId, course.bodies[lessonId] ?? "") : null;
  }
  if (!db) return null;
  let res = await db.from("courses").select("data,imported").eq("id", courseId).maybeSingle();
  // before migration 0004 the `imported` column doesn't exist
  if (res.error?.code === "42703") res = await db.from("courses").select("data").eq("id", courseId).maybeSingle();
  if (res.error || !res.data) return null;
  const row = res.data as { data: unknown; imported?: boolean };
  const course = parseCourseRow(row.data, row.imported === true);
  return course ? systemPrompt(course.meta, lessonId, course.bodies[lessonId] ?? "") : null;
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

  const system = await lessonPrompt(user?.db ?? null, courseId, lessonId, local).catch(() => null);
  if (!system) return fail(404, "lesson-not-found");
  if (!member && geminiKey) return guestAnswer(request, geminiKey, system, history);
  if (!member) return fail(503, "not-configured");

  const client = new Anthropic();
  const stream = client.messages.stream({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    output_config: { effort: "low" },
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages: history,
    metadata: { user_id: member.id },
  }, { signal: request.signal });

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
      const send = (ev: Anthropic.MessageStreamEvent) => {
        if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") controller.enqueue(enc.encode(ev.delta.text));
      };
      try {
        if (!first.done) send(first.value);
        for (let r = await events.next(); !r.done; r = await events.next()) send(r.value);
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal") controller.enqueue(enc.encode("\n\n*I can't help with that one. Try asking about the lesson another way.*"));
        else if (final.stop_reason === "max_tokens") controller.enqueue(enc.encode("\n\n*The answer was cut short. Ask me to continue.*"));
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

/** The free tutor: Gemini's streamed answer, passed on as plain text like Claude's. */
async function guestAnswer(request: Request, key: string, system: string, history: NonNullable<ReturnType<typeof trimHistory>>) {
  const ctrl = new AbortController();
  request.signal.addEventListener("abort", () => ctrl.abort());
  const res = await streamGemini({ key, model: process.env.GEMINI_MODEL, system, history, signal: ctrl.signal });
  if (!res.ok) return fail(res.status, res.error);

  const enc = new TextEncoder();
  const REFUSED = new Set(["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION", "IMAGE_SAFETY"]);
  const out = new ReadableStream<Uint8Array>({
    async start(controller) {
      const note = (t: string) => controller.enqueue(enc.encode(t));
      let any = false, finish: string | null = null, blocked = false;
      try {
        for await (const c of geminiChunks(res.body)) {
          if (c.text) { any = true; note(c.text); }
          if (c.finish) finish = c.finish;
          if (c.blocked) blocked = true;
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
