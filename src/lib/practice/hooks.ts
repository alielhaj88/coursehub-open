"use client";
import { useEffect, useMemo, useState } from "react";
import type { CourseMeta } from "@/lib/content/schema";
import { useApp } from "@/lib/store/hooks";
import { courseAttempts } from "./attempts";
import { courseConcepts, courseItems } from "./items";
import { masteryByConcept, weakSpots } from "./mastery";
import { dueReviews } from "./review";

/** Re-render once a minute so fading and "due today" stay current on a page left open. */
function useMinute() {
  const [t, setT] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setT(Date.now()), 60_000); return () => clearInterval(id); }, []);
  return t;
}

/** Concepts, attempts and mastery for one course. */
export function useMastery(meta: CourseMeta | undefined) {
  const all = useApp(s => s.records.attempt);
  const now = useMinute();
  return useMemo(() => {
    if (!meta) return null;
    const attempts = courseAttempts(all, meta.id);
    const concepts = courseConcepts(meta);
    const mastery = masteryByConcept(attempts, now);
    return { attempts, concepts, mastery, weak: weakSpots(mastery, 5) };
  }, [meta, all, now]);
}

/** Review queue for one course: items due today, resolved to their content (stale ids dropped). */
export function useReview(meta: CourseMeta | undefined) {
  const reviews = useApp(s => s.records.review);
  const gen = useApp(s => s.records.item);
  const now = useMinute();
  return useMemo(() => {
    if (!meta) return null;
    const items = courseItems(meta, gen);
    const due = dueReviews(reviews, meta.id, new Date(now)).filter(r => items.has(r.itemId));
    const queued = Object.values(reviews).filter(r => r.courseId === meta.id && !r.deleted && items.has(r.itemId)).length;
    return { items, due, queued };
  }, [meta, reviews, gen, now]);
}
