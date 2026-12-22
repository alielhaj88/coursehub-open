import type { CourseView } from "@/lib/domain/derive";
import type { Records } from "@/lib/store/types";

/** The latest completedAt per course (ISO strings compare in time order). */
export function lastActivity(records: Records): Map<string, string> {
  const out = new Map<string, string>();
  for (const c of Object.values(records.completion)) {
    if (c.deleted) continue;
    const prev = out.get(c.courseId);
    if (!prev || c.completedAt > prev) out.set(c.courseId, c.completedAt);
  }
  return out;
}

/** The focus course: the most recently active one (latest completion), else the first course. */
export function pickFocus<T extends { view: CourseView }>(items: T[], last: Map<string, string>): T | undefined {
  let best: T | undefined, at = "";
  for (const it of items) {
    const t = last.get(it.view.meta.id);
    if (t && t > at) { best = it; at = t; }
  }
  return best ?? items[0];
}

/** Lessons still needed to reach 50% (pct is floored, so halfway means done * 2 >= total). */
export const toHalfway = (v: CourseView) => Math.max(0, Math.ceil(v.total / 2) - v.done);

export type RailMilestone = { key: string; label: string; toGo: number };

/** Lessons still needed before section `index` is done, counting every unfinished lesson up to its end. */
const toSectionEnd = (v: CourseView, index: number) =>
  v.sections.slice(0, index + 1).reduce((n, s) => n + s.count - s.doneCount, 0);

/**
 * The Today rail's milestones for one course, nearest first: the current section's end, halfway and
 * the finish. When the current section is the one halfway falls in, its end is left out (halfway marks
 * it) and the section after it is shown instead. The last section's end is the finish, so it isn't listed twice.
 */
export function railMilestones(v: CourseView): RailMilestone[] {
  const half = toHalfway(v);
  const out: RailMilestone[] = [
    { key: "halfway", label: "Halfway", toGo: half },
    { key: "finish", label: "Finish", toGo: v.toFinish },
  ];
  const cur = v.currentSection;
  if (cur && v.total > 0) {
    const halfSection = v.flat[Math.ceil(v.total / 2) - 1].sectionIndex;
    const index = half > 0 && cur.index === halfSection ? cur.index + 1 : cur.index;
    if (index < v.sections.length - 1) out.push({ key: `section:${index}`, label: `Section ${index + 1} done`, toGo: toSectionEnd(v, index) });
  }
  const rank = (m: RailMilestone) => (m.key === "finish" ? 2 : m.key === "halfway" ? 1 : 0);
  return out.sort((a, b) => a.toGo - b.toGo || rank(a) - rank(b));
}
