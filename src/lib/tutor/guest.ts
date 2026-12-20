import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

/*
 * Limits for the free guest tutor, so one visitor (or a script) can't use up the shared Gemini quota.
 *
 *  - a few questions a minute per visitor (kept in memory: it only has to stop bursts)
 *  - a number of questions a day per visitor, and a total a day for everyone (kept in Supabase, in
 *    guest_tutor_usage, so it holds across serverless instances: see migration 0005)
 *
 * Visitors are told apart by IP address. Addresses are never stored: the table holds an HMAC of the
 * address under GEMINI_API_KEY, which also makes the counter names impossible to guess, so nobody can
 * call the database function directly to burn someone else's allowance.
 */

const num = (v: string | undefined, fallback: number) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : fallback; };
/**
 * What a guest's AI request is for. Each has its own daily allowance per visitor; all three share one total a day,
 * kept under the Gemini free tier's daily request limit.
 *  tutor  chat questions               15 a day per visitor (GUEST_TUTOR_PER_IP_PER_DAY)
 *  grade  written answers graded       20 a day per visitor (GUEST_GRADE_PER_IP_PER_DAY)
 *  teach  Teach me questions asked     25 a day per visitor (GUEST_TEACH_PER_IP_PER_DAY)
 *  total  everything, every visitor   500 a day (GUEST_AI_PER_DAY, or the older GUEST_TUTOR_PER_DAY)
 */
export type Scope = "tutor" | "grade" | "teach" | CreateScope;
/**
 * Course creation has its own allowances and its own total a day, so building courses can't use up the tutor:
 *  ask     follow-up question sets       10 a day per visitor (GUEST_ASK_PER_IP_PER_DAY)
 *  plan    outlines and revisions          8 a day per visitor (GUEST_PLAN_PER_IP_PER_DAY)
 *  course  courses started                 2 a day per visitor (GUEST_COURSES_PER_IP_PER_DAY)
 *  lesson  lessons written               100 a day per visitor (GUEST_LESSONS_PER_IP_PER_DAY)
 *  totals  ask+plan+course 300 a day (GUEST_CREATE_PER_DAY); lessons 700 a day (GUEST_CREATE_LESSONS_PER_DAY)
 */
export type CreateScope = "ask" | "plan" | "course" | "lesson";
const PER_IP: Record<Scope, [string, number]> = {
  tutor: ["GUEST_TUTOR_PER_IP_PER_DAY", 15], grade: ["GUEST_GRADE_PER_IP_PER_DAY", 20], teach: ["GUEST_TEACH_PER_IP_PER_DAY", 25],
  ask: ["GUEST_ASK_PER_IP_PER_DAY", 10], plan: ["GUEST_PLAN_PER_IP_PER_DAY", 8], course: ["GUEST_COURSES_PER_IP_PER_DAY", 2], lesson: ["GUEST_LESSONS_PER_IP_PER_DAY", 100],
};
const TOTAL: Record<Scope, [string, string, number]> = {
  tutor: ["total", "GUEST_AI_PER_DAY", 500], grade: ["total", "GUEST_AI_PER_DAY", 500], teach: ["total", "GUEST_AI_PER_DAY", 500],
  ask: ["create-total", "GUEST_CREATE_PER_DAY", 300], plan: ["create-total", "GUEST_CREATE_PER_DAY", 300], course: ["create-total", "GUEST_CREATE_PER_DAY", 300],
  lesson: ["create-lessons-total", "GUEST_CREATE_LESSONS_PER_DAY", 700],
};
/** Requests a day per visitor for one scope, and in total. */
export const guestLimits = (scope: Scope = "tutor") => ({
  perIp: num(process.env[PER_IP[scope][0]], PER_IP[scope][1]),
  total: num(TOTAL[scope][1] === "GUEST_AI_PER_DAY" ? process.env.GUEST_AI_PER_DAY ?? process.env.GUEST_TUTOR_PER_DAY : process.env[TOTAL[scope][1]], TOTAL[scope][2]),
});
/** Requests a minute per visitor: Gemini's free tier allows about 15 a minute for the whole project. */
export const BURST_WINDOW_MS = 60_000, BURST_MAX = 5;
const BURST: Record<Scope, number> = { tutor: BURST_MAX, grade: 6, teach: 8, ask: 4, plan: 3, course: 2, lesson: 14 };

/** The visitor's address as Vercel reports it. */
export function clientIp(h: Headers): string | null {
  const raw = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "";
  return raw.trim() || null;
}

/** IPv4 as is; IPv6 cut to its /64, since one person controls the whole range and could rotate inside it. */
export function ipKey(ip: string): string {
  const v = ip.trim().toLowerCase().replace(/%.*$/, "").replace(/^::ffff:/, "");
  if (!v.includes(":")) return v;
  const dbl = v.indexOf("::");
  let groups: string[];
  if (dbl >= 0) {
    const left = v.slice(0, dbl) ? v.slice(0, dbl).split(":") : [];
    const right = v.slice(dbl + 2) ? v.slice(dbl + 2).split(":") : [];
    groups = [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  } else groups = v.split(":");
  return groups.slice(0, 4).map(g => (parseInt(g || "0", 16) || 0).toString(16)).join(":");
}

export const bucket = (secret: string, label: string) => createHmac("sha256", secret).update(label).digest("hex").slice(0, 32);

/** Counts a hit in a sliding window. Returns true when the key is over `max`. */
export function hit(store: Map<string, number[]>, key: string, now: number, windowMs: number, max: number): boolean {
  const times = (store.get(key) ?? []).filter(t => now - t < windowMs);
  if (times.length >= max) { store.set(key, times); return true; }
  times.push(now);
  store.set(key, times);
  if (store.size > 5000) for (const [k, v] of store) if (!v.some(t => now - t < windowMs)) store.delete(k);
  return false;
}

export type Quota = "ok" | "burst" | "ip" | "total";

const bursts = new Map<string, number[]>();
const DAY_MS = 86_400_000;
const fallback = new Map<string, number[]>();
let warned = false;

/**
 * Takes one question from this visitor's allowance and the shared one. If the database function isn't there
 * yet (migration 0005 not run) or can't be reached, falls back to counting in this server instance's memory:
 * weaker, since each instance counts alone, but it still stops a single visitor.
 */
export async function takeGuestQuota(ip: string | null, secret: string, scope: Scope = "tutor"): Promise<Quota> {
  const who = ipKey(ip ?? "unknown"), now = Date.now(), { perIp, total } = guestLimits(scope);
  if (hit(bursts, `${scope}:${who}`, now, BURST_WINDOW_MS, BURST[scope])) return "burst";
  // the tutor keeps its original counter names, so today's counts carry over
  const label = scope === "tutor" ? `ip:${who}` : `${scope}:ip:${who}`;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (url && key) {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    const { data, error } = await db.rpc("guest_tutor_take", {
      p_ip: bucket(secret, label), p_total: bucket(secret, TOTAL[scope][0]), p_ip_limit: perIp, p_total_limit: total,
    });
    if (!error && (data === "ok" || data === "ip" || data === "total")) return data;
    if (!warned) { warned = true; console.error("Guest tutor: guest_tutor_take failed, counting in memory instead. Run supabase/migrations/0005_guest_tutor.sql.", error?.message); }
  }
  if (hit(fallback, label, now, DAY_MS, perIp)) return "ip";
  if (hit(fallback, TOTAL[scope][0], now, DAY_MS, total)) return "total";
  return "ok";
}

/**
 * Takes one lesson from a creation job's own budget (lessons plus room for retries), for members and visitors
 * alike, so one ticket can't be replayed without end. Counted in the same database table under a keyed name.
 */
export async function takeJobBudget(job: string, budget: number, secret: string): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const label = `job:${job}`;
  if (url && key) {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    const { data, error } = await db.rpc("guest_tutor_take", { p_ip: bucket(secret, label), p_total: bucket(secret, "job-total"), p_ip_limit: budget, p_total_limit: 1_000_000 });
    if (!error && (data === "ok" || data === "ip" || data === "total")) return data === "ok";
  }
  return !hit(fallback, label, Date.now(), 3 * DAY_MS, budget);
}
