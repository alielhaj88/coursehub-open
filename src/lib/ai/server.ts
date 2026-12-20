import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { hasCourse, loadCourse } from "@/lib/content/load";
import { LocalCourse } from "@/lib/create/local";
import { parseCourseRow, type PrivateCourse } from "@/lib/private/row";
import { sha256, verify } from "@/lib/create/seal";

/* Shared by the AI routes (tutor, grade): who is asking, and the course they may read. Server only. */

export const fail = (status: number, error: string) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

/** Browsers always say where a request came from; another site's page has no business calling the free tier. */
export function crossSite(request: Request): boolean {
  const origin = request.headers.get("origin"), host = request.headers.get("host");
  if (!origin || !host) return false;
  try { return new URL(origin).host !== host; } catch { return true; }
}

export function allowed(email: string | undefined): boolean {
  const list = (process.env.TUTOR_ALLOWED_EMAILS ?? "").split(",").map(e => e.trim().toLowerCase()).filter(Boolean);
  return list.length === 0 || (!!email && list.includes(email.toLowerCase()));
}

/** The person's Supabase client (their token, so row-level security applies) and their user, or null. */
export async function signedIn(request: Request): Promise<{ db: SupabaseClient; id: string; email?: string } | null> {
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

export { LocalCourse };

/** The sealed course, if its signature holds and every body sent matches its hash. Bodies not sent read as empty. */
export function openLocal(local: LocalCourse | undefined, courseId: string): PrivateCourse | null {
  if (!local || local.meta.id !== courseId || !verify("course", { meta: local.meta, hashes: local.hashes }, local.sig)) return null;
  const bodies: Record<string, string> = {};
  for (const id of Object.keys(local.hashes)) {
    const b = local.bodies[id];
    if (b !== undefined && sha256(b) !== local.hashes[id]) return null;
    bodies[id] = b ?? "";
  }
  return parseCourseRow({ meta: local.meta, bodies }, true);
}

/** A built-in course, one in the database this person may read, or a sealed course from their device. */
export async function readableCourse(db: SupabaseClient | null, courseId: string, local?: LocalCourse): Promise<PrivateCourse | null> {
  if (hasCourse(courseId)) return loadCourse(courseId);
  if (local) return openLocal(local, courseId);
  if (!db) return null;
  let res = await db.from("courses").select("data,imported").eq("id", courseId).maybeSingle();
  if (res.error?.code === "42703") res = await db.from("courses").select("data").eq("id", courseId).maybeSingle();
  if (res.error || !res.data) return null;
  const row = res.data as { data: unknown; imported?: boolean };
  return parseCourseRow(row.data, row.imported === true);
}

/** Per person, per server instance: a soft cap against runaway use. */
export function softLimiter(windowMs: number, max: number) {
  const recent = new Map<string, number[]>();
  return (key: string): boolean => {
    const now = Date.now();
    const times = (recent.get(key) ?? []).filter(t => now - t < windowMs);
    if (times.length >= max) { recent.set(key, times); return true; }
    times.push(now); recent.set(key, times);
    if (recent.size > 5000) for (const [k, v] of recent) if (!v.some(t => now - t < windowMs)) recent.delete(k);
    return false;
  };
}

/** The model for grading and Teach me. Override with GRADE_MODEL. */
export const SMART_MODEL = () => process.env.GRADE_MODEL || "claude-sonnet-5-5";
