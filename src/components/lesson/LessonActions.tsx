"use client";
import { createContext, useContext } from "react";

/** What a lesson body needs from the shell: ids, completion state and the shared Mark complete action. */
export type LessonActionsValue = { courseId: string; lessonId: string; done: boolean; markComplete: () => void };

export const LessonActions = createContext<LessonActionsValue | null>(null);

export function useLessonActions(): LessonActionsValue {
  const v = useContext(LessonActions);
  if (!v) throw new Error("useLessonActions must be used inside LessonShell");
  return v;
}
