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
/** Questions a day per visitor, and in total. Change them with GUEST_TUTOR_PER_IP_PER_DAY and GUEST_TUTOR_PER_DAY. */
export const guestLimits = () => ({ perIp: num(process.env.GUEST_TUTOR_PER_IP_PER_DAY, 15), total: num(process.env.GUEST_TUTOR_PER_DAY, 300) });
export const BURST_WINDOW_MS = 60_000, BURST_MAX = 5;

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
export async function takeGuestQuota(ip: string | null, secret: string): Promise<Quota> {
  const who = ipKey(ip ?? "unknown"), now = Date.now(), { perIp, total } = guestLimits();
  if (hit(bursts, who, now, BURST_WINDOW_MS, BURST_MAX)) return "burst";

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (url && key) {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    const { data, error } = await db.rpc("guest_tutor_take", {
      p_ip: bucket(secret, `ip:${who}`), p_total: bucket(secret, "total"), p_ip_limit: perIp, p_total_limit: total,
    });
    if (!error && (data === "ok" || data === "ip" || data === "total")) return data;
    if (!warned) { warned = true; console.error("Guest tutor: guest_tutor_take failed, counting in memory instead. Run supabase/migrations/0005_guest_tutor.sql.", error?.message); }
  }
  if (hit(fallback, `ip:${who}`, now, DAY_MS, perIp)) return "ip";
  if (hit(fallback, "total", now, DAY_MS, total)) return "total";
  return "ok";
}
