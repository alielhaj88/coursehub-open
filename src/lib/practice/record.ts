"use client";
import { courseStore } from "@/lib/store/hooks";
import type { AttemptSource, ItemKind } from "@/lib/store/types";
import type { Grade } from "ts-fsrs";
import { courseAttempts } from "./attempts";
import { bandUp, masteryOf, type Band } from "./mastery";
import { entersQueue, gradeOf, schedule } from "./review";

export type AnswerInput = {
  courseId: string; lessonId: string; itemId: string; kind: ItemKind; concepts: string[];
  score: number; first: boolean; source: AttemptSource; answer?: string; note?: string;
  /** whether this item can come back in review (questions and cards); labs, cells and steps can't */
  reviewable: boolean;
  /** flashcards pass their rating; everything else is graded from the score */
  grade?: Grade;
};

/**
 * Saves one answer: the attempt, and on a first answer the item's review schedule. Returns the concepts that moved
 * up a band, so the caller can punch their rings.
 */
export function recordAnswer(a: AnswerInput): { concept: string; band: Band }[] {
  const st = courseStore.getState();
  const before = courseAttempts(st.records.attempt, a.courseId);
  st.logAttempt({ courseId: a.courseId, lessonId: a.lessonId, itemId: a.itemId, kind: a.kind, concepts: a.concepts, score: a.score, first: a.first, source: a.source, answer: a.answer, note: a.note });
  if (a.reviewable && a.first) {
    const prev = st.records.review[`${a.courseId}/${a.itemId}`];
    if ((prev && !prev.deleted) || entersQueue(a.kind, a.score, a.first)) {
      st.putReview(a.courseId, a.itemId, schedule(prev && !prev.deleted ? prev : undefined, a.lessonId, a.grade ?? gradeOf(a.score)));
    }
  }
  const after = courseAttempts(courseStore.getState().records.attempt, a.courseId);
  const ups: { concept: string; band: Band }[] = [];
  for (const c of a.concepts) {
    const m0 = masteryOf(before.filter(x => x.concepts.includes(c)));
    const m1 = masteryOf(after.filter(x => x.concepts.includes(c)));
    const up = bandUp(m0.attempts ? m0 : undefined, m1);
    if (up) ups.push({ concept: c, band: up });
  }
  return ups;
}

/** Put an item in the review queue by hand (due today), or take it out. */
export function setInReview(courseId: string, itemId: string, lessonId: string, on: boolean) {
  const st = courseStore.getState();
  if (!on) { st.putReview(courseId, itemId, null); return; }
  const prev = st.records.review[`${courseId}/${itemId}`];
  if (prev && !prev.deleted) return;
  st.putReview(courseId, itemId, { ...schedule(undefined, lessonId, 1 as Grade), due: new Date().toISOString() });
}
