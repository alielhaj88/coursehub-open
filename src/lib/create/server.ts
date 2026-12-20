import { allowed, crossSite, fail, signedIn, softLimiter } from "@/lib/ai/server";
import { clientIp, takeGuestQuota, type CreateScope } from "@/lib/tutor/guest";
import { signingKey } from "./seal";
import type { Tier } from "./prompts";

/* Who is asking for course creation, and whether they may: shared by the /api/create routes. Server only. */

export type Caller = { tier: Tier; userId?: string };

/** Claude for allow-listed members, Gemini's free tier for everyone else, or the response to send instead. */
export async function caller(request: Request): Promise<Caller | Response> {
  const claudeKey = process.env.ANTHROPIC_API_KEY, geminiKey = process.env.GEMINI_API_KEY;
  if ((!claudeKey && !geminiKey) || !signingKey()) return fail(503, "not-configured");
  const user = await signedIn(request);
  const member = claudeKey && user && allowed(user.email) ? user : null;
  if (member) return { tier: "claude", userId: member.id };
  if (!geminiKey) return user ? fail(403, "not-allowed") : fail(401, "signed-out");
  if (crossSite(request)) return fail(403, "forbidden");
  return { tier: "gemini", userId: user?.id };
}

/* Members aren't counted in the database, only held back from runaway use (per server instance). */
const memberLimits: Record<CreateScope, (k: string) => boolean> = {
  ask: softLimiter(10 * 60_000, 30),
  plan: softLimiter(10 * 60_000, 20),
  course: softLimiter(24 * 3600_000, 12),
  lesson: softLimiter(10 * 60_000, 240),
};

/** Takes one unit of a scope's allowance. Returns a response to send when it's used up. */
export async function take(request: Request, who: Caller, scope: CreateScope): Promise<Response | null> {
  if (who.tier === "claude") return memberLimits[scope](who.userId ?? "member") ? fail(429, "rate-limited") : null;
  const quota = await takeGuestQuota(clientIp(request.headers), process.env.GEMINI_API_KEY!, scope);
  if (quota === "burst") return fail(429, "rate-limited");
  if (quota === "ip") return fail(429, scope === "course" ? "course-limit" : "daily-limit");
  if (quota === "total") return fail(429, "daily-limit-all");
  return null;
}

export const ok = (body: unknown) => Response.json(body, { headers: { "Cache-Control": "no-store" } });

export async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  const len = Number(request.headers.get("content-length") ?? 0);
  if (len > maxBytes) return undefined;
  const text = await request.text().catch(() => "");
  if (!text || text.length > maxBytes) return undefined;
  try { return JSON.parse(text); } catch { return undefined; }
}
