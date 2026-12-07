import { createStore } from "zustand/vanilla";
import type { Milestone } from "@/lib/domain/milestones";

export type Celebration = Milestone & { courseId: string; uid: number };
type Bus = { queue: Celebration[] };

/** The celebration queue. The host shows the head; dismissing it shifts the next one in. */
export const celebrations = createStore<Bus>(() => ({ queue: [] }));
let uid = 0;

/** The lesson shell calls this without a course id; it lives at /courses/<id>/<lesson>. */
function courseFromPath(): string | undefined {
  if (typeof location === "undefined") return undefined;
  return /^\/courses\/([^/]+)/.exec(location.pathname)?.[1];
}

/**
 * Queue the events a completion produced. A course event takes priority and suppresses the others.
 * Section events come before halfway, so [section, halfway] plays in that order.
 */
export function celebrate(events: Milestone[], courseId = courseFromPath()): void {
  if (!events.length || !courseId) return;
  const course = events.find(e => e.kind === "course");
  const list = course ? [course] : [...events].sort((a, b) => Number(a.kind === "halfway") - Number(b.kind === "halfway"));
  const items = list.map(e => ({ ...e, courseId, uid: ++uid }));
  celebrations.setState(s => ({ queue: course ? items : [...s.queue.filter(q => q.kind !== "course"), ...items] }));
}

export const dismissCelebration = (u: number) => celebrations.setState(s => ({ queue: s.queue.filter(q => q.uid !== u) }));
