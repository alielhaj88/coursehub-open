"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "zustand";
import { celebrations, dismissCelebration } from "./bus";
import { MilestoneModal } from "./MilestoneModal";

/** Mounted once in Providers. Shows the head of the celebration queue: section and halfway moments as an overlay,
    the course event as the full takeover at /courses/<id>/complete (and it suppresses everything else). */
export function CelebrationHost() {
  const queue = useStore(celebrations, s => s.queue);
  const head = queue[0];
  const router = useRouter();
  const [shown, setShown] = useState<number | null>(null);

  useEffect(() => {
    if (!head) return;
    if (head.kind === "course") {
      dismissCelebration(head.uid);
      router.push(`/courses/${head.courseId}/complete`);
      return;
    }
    // a beat after the lesson is marked complete, so the moment lands rather than collides with the toast
    const t = setTimeout(() => setShown(head.uid), shown === null ? 380 : 260);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [head?.uid]);

  if (!head || head.kind === "course" || shown !== head.uid) return null;
  return <MilestoneModal key={head.uid} ev={head} />;
}
