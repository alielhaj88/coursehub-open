"use client";
import { useCallback } from "react";
import { useCourse } from "@/components/providers";
import { toast } from "@/components/shell/Toasts";
import { bandLabel, type Band } from "@/lib/practice/mastery";
import { courseConcepts } from "@/lib/practice/items";

/** Tells the learner, quietly, when a concept moves up a band. Celebrations stay rare: a toast, never confetti. */
export function usePunch(courseId: string) {
  const meta = useCourse(courseId);
  return useCallback((ups: { concept: string; band: Band }[]) => {
    if (!meta || !ups.length) return;
    const all = courseConcepts(meta);
    for (const u of ups.filter(x => x.band === "solid" || x.band === "mastered")) {
      const title = all.get(u.concept)?.title ?? u.concept;
      toast({ title: `${title}: ${bandLabel(u.band)}`, sub: u.band === "mastered" ? "Concept mastered" : "Concept now solid" });
    }
  }, [meta]);
}
