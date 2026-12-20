import type { Attempt, Review } from "@/lib/store/types";
import type { PracticeItem } from "./items";

/** Most items in one practice session. */
export const SESSION_MAX = 12;

/**
 * Items for a session. Review: everything due, earliest first. Concept: that concept's due items, then ones missed
 * before, then ones never answered, then the rest; no repeats, at most SESSION_MAX.
 */
export function buildSession(opts: {
  items: Map<string, PracticeItem>; due: Review[]; attempts: Attempt[]; concept?: string; max?: number;
}): PracticeItem[] {
  const max = opts.max ?? SESSION_MAX;
  const pick: PracticeItem[] = [], seen = new Set<string>();
  const add = (it: PracticeItem | undefined) => { if (it && !seen.has(it.id) && pick.length < max) { seen.add(it.id); pick.push(it); } };
  const fits = (it: PracticeItem) => !opts.concept || it.concepts.includes(opts.concept);
  for (const r of opts.due) { const it = opts.items.get(r.itemId); if (it && fits(it)) add(it); }
  if (!opts.concept) return pick;
  const last = new Map<string, Attempt>();
  for (const a of opts.attempts) last.set(a.itemId, a);
  const pool = [...opts.items.values()].filter(fits);
  pool.filter(it => (last.get(it.id)?.score ?? 1) < 0.7).forEach(add);
  pool.filter(it => !last.has(it.id)).forEach(add);
  pool.forEach(add);
  return pick;
}

/** First-try misses, newest first, one per item: the Mistakes list. */
export function mistakes(attempts: Attempt[], limit = 20): Attempt[] {
  const out: Attempt[] = [], seen = new Set<string>();
  for (let i = attempts.length - 1; i >= 0 && out.length < limit; i--) {
    const a = attempts[i];
    if (seen.has(a.itemId)) continue;
    seen.add(a.itemId);
    if (a.first && a.score < 0.7 && (a.kind === "choice" || a.kind === "numeric" || a.kind === "written")) out.push(a);
  }
  return out;
}
