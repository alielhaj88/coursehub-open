import type { Attempt, ItemKind } from "@/lib/store/types";

/*
 * Mastery per concept, worked out from attempts (never stored, so it can't drift between devices).
 *
 *  level  = weighted share of right answers, with one imaginary miss mixed in so a single right answer isn't
 *           "mastered": three right first tries give 0.75, one miss after them 0.6. Recent evidence weighs
 *           more (an attempt's weight halves every 45 days).
 *  recall = how much of that level is still there. It fades with days since the last practice, and fades
 *           more slowly the more separate days a concept has been practised on (5, 10, 20 … up to 160 days).
 *  shown  = level × (0.5 + 0.5 × recall), so an idle concept falls to half its level at most.
 */

const DAY = 86_400_000;
export const WEIGHT: Record<ItemKind, number> = { choice: 1, numeric: 1, written: 1, code: 1, lab: 0.8, predict: 0.5, card: 0.5, step: 0.4 };
/** Retries count for this share of a first try. */
export const RETRY = 0.35;
const HALF_LIFE_DAYS = 45;

export type Band = "new" | "shaky" | "building" | "solid" | "mastered";
export const BANDS: { id: Band; label: string; min: number }[] = [
  { id: "mastered", label: "Mastered", min: 90 }, { id: "solid", label: "Solid", min: 70 },
  { id: "building", label: "Building", min: 40 }, { id: "shaky", label: "Shaky", min: 0 },
];
export const band = (score: number | null): Band => (score === null ? "new" : BANDS.find(b => score >= b.min)!.id);
export const bandLabel = (b: Band) => (b === "new" ? "Not practised" : BANDS.find(x => x.id === b)!.label);

export type Mastery = {
  /** 0 to 100 as shown, or null with no attempts */
  score: number | null;
  /** the level before fading, 0 to 100: `peak - score` is what has faded since the last practice */
  peak: number | null;
  attempts: number; right: number; lastAt: string | null; days: number;
};

const EMPTY: Mastery = { score: null, peak: null, attempts: 0, right: 0, lastAt: null, days: 0 };

export function masteryOf(attempts: Attempt[], now = Date.now()): Mastery {
  if (!attempts.length) return EMPTY;
  let num = 0, den = 1, right = 0, last = 0;
  const days = new Set<string>();
  for (const a of attempts) {
    const t = Date.parse(a.at);
    const age = Math.max(0, (now - t) / DAY);
    const w = (WEIGHT[a.kind] ?? 1) * (a.first ? 1 : RETRY) * 0.5 ** (age / HALF_LIFE_DAYS);
    const s = Math.min(1, Math.max(0, a.score));
    num += w * s; den += w;
    if (s >= 0.7) right++;
    if (t > last) last = t;
    days.add(a.at.slice(0, 10));
  }
  const level = num / den;
  const stability = Math.min(160, 5 * 2 ** (days.size - 1));
  const idle = Math.max(0, (now - last) / DAY);
  const recall = Math.exp(-idle / stability);
  const shown = level * (0.5 + 0.5 * recall);
  return { score: Math.round(shown * 100), peak: Math.round(level * 100), attempts: attempts.length, right, lastAt: new Date(last).toISOString(), days: days.size };
}

/** Mastery for every concept from a course's attempts. */
export function masteryByConcept(attempts: Attempt[], now = Date.now()): Map<string, Mastery> {
  const by = new Map<string, Attempt[]>();
  for (const a of attempts) for (const c of a.concepts) { const l = by.get(c); if (l) l.push(a); else by.set(c, [a]); }
  const out = new Map<string, Mastery>();
  for (const [c, list] of by) out.set(c, masteryOf(list, now));
  return out;
}

/** Concepts to work on: practised ones below 70, lowest first, then ones that recently slipped. */
export function weakSpots(m: Map<string, Mastery>, limit = 5): string[] {
  return [...m.entries()]
    .filter(([, v]) => v.score !== null && v.score < 70)
    .sort((a, b) => a[1].score! - b[1].score! || (b[1].peak! - b[1].score!) - (a[1].peak! - a[1].score!))
    .slice(0, limit).map(([k]) => k);
}

/** The band a concept moved into after an attempt, if it moved up. Drives the "punch" on the ring. */
export function bandUp(before: Mastery | undefined, after: Mastery): Band | null {
  const b = band(before?.score ?? null), a = band(after.score);
  const order: Band[] = ["new", "shaky", "building", "solid", "mastered"];
  return order.indexOf(a) > order.indexOf(b) && a !== "shaky" ? a : null;
}
