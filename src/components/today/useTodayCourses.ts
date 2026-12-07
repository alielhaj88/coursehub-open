"use client";
import { useMemo } from "react";
import type { CourseMeta } from "@/lib/content/schema";
import { deriveCourse, type CourseView } from "@/lib/domain/derive";
import { useApp } from "@/lib/store/hooks";
import { completedLessons } from "@/lib/store/store";
import type { Certificate } from "@/lib/store/types";
import { lastActivity } from "./focus";

export type TodayCourse = { view: CourseView; reward: string; cert?: Certificate; lastAt?: string };

/** Every course's derived progress, with its reward (override first) and certificate. */
export function useTodayCourses(courses: CourseMeta[]) {
  const records = useApp(s => s.records);
  return useMemo(() => {
    const last = lastActivity(records);
    const items: TodayCourse[] = courses.map(meta => {
      const raw = records.override[meta.id];
      const ov = raw && !raw.deleted ? raw : undefined;
      const cert = records.certificate[meta.id];
      return {
        view: deriveCourse(meta, completedLessons(records, meta.id), ov?.lessonOrder),
        reward: ov?.reward ?? meta.reward.title,
        cert: cert && !cert.deleted ? cert : undefined,
        lastAt: last.get(meta.id),
      };
    });
    return { items, last };
  }, [courses, records]);
}
