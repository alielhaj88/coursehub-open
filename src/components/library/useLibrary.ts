"use client";
import { useMemo } from "react";
import type { CourseMeta } from "@/lib/content/schema";
import { deriveCourse, type CourseView } from "@/lib/domain/derive";
import { completedLessons } from "@/lib/store/store";
import { useApp } from "@/lib/store/hooks";

export type LibState = "progress" | "new" | "finished";
export type Filter = "all" | LibState | "archived";
export type Sort = "recent" | "title";

export type Entry = {
  view: CourseView; reward: string; claimed: boolean; state: LibState;
  /** latest completion in this course (ISO), or null when untouched */
  lastActive: string | null;
  /** when the certificate was earned (ISO), finished courses only */
  finishedAt: string | null;
  archived: boolean;
};

export const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "progress", label: "In progress" },
  { id: "new", label: "Not started" },
  { id: "finished", label: "Finished" },
  { id: "archived", label: "Archived" },
];
export const parseFilter = (v: string | null): Filter => (FILTERS.some(f => f.id === v) ? (v as Filter) : "all");
/** Archived courses show only under Archived; every other filter skips them. */
export const matches = (e: Entry, f: Filter) => (f === "archived" ? e.archived : !e.archived && (f === "all" || e.state === f));

/** Every course with its progress, plus the hero: the most recently active unfinished course, else the first unfinished one. */
export function useLibrary(courses: CourseMeta[]) {
  const records = useApp(s => s.records);
  return useMemo(() => {
    const entries: Entry[] = courses.map(meta => {
      const ov = records.override[meta.id];
      const view = deriveCourse(meta, completedLessons(records, meta.id), ov?.lessonOrder);
      let lastActive: string | null = null;
      for (const c of Object.values(records.completion)) {
        if (c.courseId === meta.id && !c.deleted && (!lastActive || c.completedAt > lastActive)) lastActive = c.completedAt;
      }
      const cert = records.certificate[meta.id];
      const state: LibState = view.complete ? "finished" : view.started ? "progress" : "new";
      return {
        view, state, lastActive, archived: !!ov?.archivedAt && !ov.deleted,
        reward: ov?.reward ?? meta.reward.title,
        claimed: !!ov?.rewardClaimedAt,
        finishedAt: state === "finished" ? (cert && !cert.deleted ? cert.completedAt : lastActive) : null,
      };
    });
    const unfinished = entries.filter(e => e.state !== "finished" && !e.archived);
    const hero = unfinished.filter(e => e.lastActive).sort((a, b) => b.lastActive!.localeCompare(a.lastActive!))[0] ?? unfinished[0] ?? null;
    return { entries, hero };
  }, [courses, records]);
}

const desc = (a: string | null, b: string | null) => (b ?? "").localeCompare(a ?? "");
const rank: Record<LibState, number> = { progress: 0, finished: 1, new: 2 };

/** Recent activity: the hero first, then other active courses, finished by date, untouched last (content order). */
export function ordered(entries: Entry[], hero: Entry | null, sort: Sort): Entry[] {
  const rest = entries.filter(e => e !== hero);
  if (sort === "title") rest.sort((a, b) => a.view.meta.title.localeCompare(b.view.meta.title));
  else rest.sort((a, b) =>
    rank[a.state] - rank[b.state] ||
    (a.state === "finished" ? desc(a.finishedAt, b.finishedAt) : desc(a.lastActive, b.lastActive)));
  return hero ? [hero, ...rest] : rest;
}
