import type { Attempt } from "@/lib/store/types";

/** Longest answer text kept on an attempt: enough to show a mistake again, small enough for local storage. */
export const ANSWER_CAP = 600;
export const capAnswer = (s: string | undefined) => (s === undefined ? undefined : s.length > ANSWER_CAP ? `${s.slice(0, ANSWER_CAP - 1)}…` : s);

/** Live attempts for one course, oldest first. */
export function courseAttempts(all: Record<string, Attempt>, courseId: string): Attempt[] {
  return Object.values(all).filter(a => a.courseId === courseId && !a.deleted).sort((a, b) => a.at.localeCompare(b.at));
}

/** Whether a numeric answer is right: within `tolerance` of the answer (a fraction, default 2 percent) or within `abs`. */
export function numericRight(value: number, q: { answer: number; tolerance?: number; abs?: number }): boolean {
  if (!Number.isFinite(value)) return false;
  const diff = Math.abs(value - q.answer);
  if (q.abs !== undefined && diff <= q.abs) return true;
  const tol = q.tolerance ?? 0.02;
  return q.answer === 0 ? diff <= (q.abs ?? 1e-9) : diff <= Math.abs(q.answer) * tol;
}

/** Reads a typed number: accepts commas as thousands separators and a leading plus. NaN when it isn't one. */
export function parseNumber(text: string): number {
  const t = text.trim().replace(/,(?=\d{3}\b)/g, "").replace(/^\+/, "").replace(/\s+/g, "");
  if (!t || !/^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i.test(t)) return NaN;
  return Number(t);
}
