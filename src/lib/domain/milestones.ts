import type { CourseView } from "./derive";
export type Milestone = { kind: "section"; sectionId: string; sectionIndex: number } | { kind: "halfway" } | { kind: "course" };
export const milestoneKey = (m: Milestone) => (m.kind === "section" ? `section:${m.sectionId}` : m.kind);

/** Events caused by going from `before` to `after`, minus ones already celebrated. The course event replaces a final section event. */
export function milestoneEvents(before: CourseView, after: CourseView, celebrated: Set<string>): Milestone[] {
  if (after.complete && !before.complete) return celebrated.has("course") ? [] : [{ kind: "course" }];
  const out: Milestone[] = [];
  after.sections.forEach((s, i) => {
    if (s.state === "done" && before.sections[i].state !== "done") out.push({ kind: "section", sectionId: s.id, sectionIndex: i });
  });
  if (after.pct >= 50 && before.pct < 50) out.push({ kind: "halfway" });
  return out.filter(m => !celebrated.has(milestoneKey(m)));
}
