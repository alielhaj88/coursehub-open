/** Pure check helpers. A run (every answer of one go through a check) is saved with the learner's progress. */
import type { GradeResult } from "@/lib/practice/grade";

export type Graded = GradeResult & { self?: boolean };

/** Where one question stands. */
export type AnswerState = {
  /** the first try's score, 0 to 1; missing until the question counts as answered */
  first?: number;
  /** the second try's score, 0 or 1; written answers have none */
  second?: number;
  /** the option picked, the number typed or the text written; null after Try again */
  answer?: string | null;
  /** the answer was shown, which ends the tries */
  shown?: boolean;
  /** a written answer's grade, final once `first` is set */
  grade?: Graded;
  regraded?: boolean;
  /** the hint was opened */
  hinted?: boolean;
};

/** One go through a check. `id` changes on a retake, so a late grade can't land in the next run. */
export type CheckRun = { id: string; answers: Record<string, AnswerState> };

/** The part name a check's run is saved under. */
export const RUN_PART = "check";

/** Reads a saved run; anything unreadable is a fresh one. */
export function readRun(data: Record<string, unknown> | undefined): CheckRun {
  const a = data?.answers;
  return { id: typeof data?.id === "string" ? data.id : "", answers: a && typeof a === "object" && !Array.isArray(a) ? a as CheckRun["answers"] : {} };
}

export const isAnswered = (s: AnswerState | undefined) => typeof s?.first === "number";

/** The question to go to after q: the next open one, wrapping round to skipped ones. Null when all are answered. */
export function nextOpen(answered: boolean[], q: number): number | null {
  for (let k = 1; k < answered.length; k++) {
    const i = (q + k) % answered.length;
    if (!answered[i]) return i;
  }
  return null;
}

/** What a right second try earns. */
export const SECOND_TRY = 0.5;

/** Where a try's score is kept: the first, then the second. Later tries don't count. */
export const tryPatch = (s: AnswerState, score: number): AnswerState =>
  s.first === undefined ? { first: score } : s.second === undefined ? { second: score } : {};

/** Missed once, with the half point still to win. */
export const secondTryOpen = (s: AnswerState) => s.first === 0 && s.second === undefined && !s.shown;
export const rightOnSecond = (s: AnswerState | undefined) => s?.first === 0 && s.second === 1;

/** Points for a run, to one decimal: a first try's full score, half a point for a right second try, part marks for written answers. */
export const runScore = (states: (AnswerState | undefined)[]) =>
  Math.round(states.reduce((n, s) => n + (rightOnSecond(s) ? SECOND_TRY : s?.first ?? 0), 0) * 10) / 10;

/** Maps a key press to an option index: 1-9 or a-i. Null when the key is not an answer for n options. */
export function optionForKey(key: string, n: number): number | null {
  if (key.length !== 1) return null;
  const k = key.toLowerCase();
  const i = /[1-9]/.test(k) ? Number(k) - 1 : /[a-i]/.test(k) ? k.charCodeAt(0) - 97 : -1;
  return i >= 0 && i < n ? i : null;
}

export const optionLetter = (i: number) => String.fromCharCode(65 + i);
