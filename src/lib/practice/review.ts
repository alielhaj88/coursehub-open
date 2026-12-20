import { createEmptyCard, fsrs, Rating, type Card as FsrsCard, type Grade } from "ts-fsrs";
import type { Attempt, Review } from "@/lib/store/types";
import { RETRY } from "./mastery";

/*
 * The review queue. Items enter it when missed on a first try, graded under 70 percent, added by hand, or when
 * they are flashcards. Scheduling is FSRS (ts-fsrs, default parameters): right answers push the next review out,
 * misses bring it back soon. Dates are compared by calendar day in the learner's timezone.
 */

const scheduler = fsrs({ enable_fuzz: false });

/** A score (0 to 1) to an FSRS grade. Flashcards pass their own rating instead. */
export function gradeOf(score: number): Grade {
  if (score < 0.5) return Rating.Again;
  if (score < 0.8) return Rating.Hard;
  return score < 1 ? Rating.Good : Rating.Good;
}

const toCard = (r: Review | undefined, now: Date): FsrsCard => r ? {
  due: new Date(r.due), stability: r.stability, difficulty: r.difficulty, elapsed_days: r.elapsedDays ?? 0, scheduled_days: r.scheduledDays ?? 0,
  learning_steps: r.learningSteps ?? 0, reps: r.reps, lapses: r.lapses, state: r.state, last_review: r.last ? new Date(r.last) : undefined,
} : createEmptyCard(now);

export type ReviewFields = Omit<Review, "courseId" | "itemId" | "updatedAt">;

/** The next schedule after answering an item. */
export function schedule(prev: Review | undefined, lessonId: string, grade: Grade, now = new Date()): ReviewFields {
  const { card } = scheduler.next(toCard(prev, now), now, grade);
  return {
    lessonId, due: card.due.toISOString(), stability: card.stability, difficulty: card.difficulty, reps: card.reps, lapses: card.lapses,
    state: card.state, last: now.toISOString(), elapsedDays: card.elapsed_days, scheduledDays: card.scheduled_days, learningSteps: card.learning_steps,
  };
}

/** Whether an answer puts an item into the queue when it isn't there yet. */
export const entersQueue = (kind: Attempt["kind"], score: number, first: boolean) =>
  kind === "card" || (first && score < 0.7);

const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Due on or before today (local calendar day). */
export const isDue = (r: Review, now = new Date()) => !r.deleted && day(new Date(r.due)) <= day(now);

/** The review entries of a course that are due, earliest first. */
export function dueReviews(all: Record<string, Review>, courseId: string, now = new Date()): Review[] {
  return Object.values(all).filter(r => r.courseId === courseId && isDue(r, now)).sort((a, b) => a.due.localeCompare(b.due));
}

export { Rating, RETRY };
