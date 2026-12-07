"use client";
import { useStore } from "zustand";
import { useMemo, useSyncExternalStore } from "react";
import { createCourseStore, type StoreState } from "./store";
import { deriveCourse } from "@/lib/domain/derive";
import type { CourseMeta } from "@/lib/content/schema";

export const courseStore = typeof window === "undefined" ? createCourseStore() : createCourseStore(() => localStorage);
// Cross-tab sync: another tab wrote the persisted state, so pull it in.
if (typeof window !== "undefined") {
  window.addEventListener("storage", e => {
    if (e.key === "coursehub:v1") void (courseStore as { persist?: { rehydrate: () => unknown } }).persist?.rehydrate();
  });
}

export const useApp = <T,>(sel: (s: StoreState) => T) => useStore(courseStore, sel);

const noSubscribe = () => () => {};
/** false during SSR and while hydrating (render skeletons until true). The persisted store loads
    synchronously from localStorage, so after hydration, and on client-side navigations, it is true at once. */
export const useHydrated = () => useSyncExternalStore(noSubscribe, () => true, () => false);

export function useCourseView(meta: CourseMeta) {
  const completion = useApp(s => s.records.completion);
  const ov = useApp(s => s.records.override[meta.id]);
  // Only this course's completions: a completion elsewhere yields an equal set and skips derivation.
  const lessonIds = useMemo(
    () => Object.values(completion).filter(c => c.courseId === meta.id && !c.deleted).map(c => c.lessonId).sort().join("\n"),
    [completion, meta.id],
  );
  return useMemo(() => {
    const set = new Set(lessonIds ? lessonIds.split("\n") : []);
    const view = deriveCourse(meta, set, ov?.lessonOrder);
    return { view, reward: ov?.reward ?? meta.reward.title, rewardWhy: ov?.rewardWhy ?? meta.reward.why, override: ov };
  }, [meta, lessonIds, ov]);
}

export function useActivityDates(): Date[] {
  const completion = useApp(s => s.records.completion);
  return useMemo(() => Object.values(completion).filter(c => !c.deleted).map(c => new Date(c.completedAt)), [completion]);
}

export function useNotes(courseId: string, lessonId: string) {
  const notes = useApp(s => s.records.note);
  return useMemo(
    () => Object.values(notes).filter(n => n.courseId === courseId && n.lessonId === lessonId && !n.deleted).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [notes, courseId, lessonId],
  );
}

export const useCertificate = (courseId: string) => useApp(s => {
  const c = s.records.certificate[courseId];
  return c && !c.deleted ? c : undefined;
});
