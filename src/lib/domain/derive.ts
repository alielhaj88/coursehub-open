import type { CourseMeta, LessonMeta } from "@/lib/content/schema";

export type SectionState = "done" | "current" | "ahead";
export type FlatLesson = LessonMeta & { n: number; sectionIndex: number; inSection: number; done: boolean };
export type SectionView = {
  id: string; title: string; index: number; first: number; count: number; doneCount: number;
  state: SectionState; lessons: FlatLesson[];
};
export type CourseView = {
  meta: CourseMeta; total: number; done: number; pct: number; started: boolean; complete: boolean;
  sections: SectionView[]; flat: FlatLesson[]; next: FlatLesson | null; currentSection: SectionView | null;
  toNextControl: number; toFinish: number;
};
export type LessonOrder = Record<string, string[]>;

export function orderSection(lessons: LessonMeta[], order?: string[]): LessonMeta[] {
  if (!order?.length) return lessons;
  const byId = new Map(lessons.map(l => [l.id, l]));
  const out: LessonMeta[] = [];
  for (const id of order) { const l = byId.get(id); if (l) { out.push(l); byId.delete(id); } }
  for (const l of lessons) if (byId.has(l.id)) out.push(l);
  return out;
}

export function deriveCourse(meta: CourseMeta, completed: Set<string>, order: LessonOrder = {}): CourseView {
  const flat: FlatLesson[] = [];
  let n = 0;
  const sections: SectionView[] = meta.sections.map((s, si) => {
    const first = n + 1;
    const lessons = orderSection(s.lessons, order[s.id]).map((l, li) => {
      n++;
      const fl: FlatLesson = { ...l, n, sectionIndex: si, inSection: li, done: completed.has(l.id) };
      flat.push(fl); return fl;
    });
    const doneCount = lessons.filter(l => l.done).length;
    return { id: s.id, title: s.title, index: si, first, count: lessons.length, doneCount, state: "ahead" as SectionState, lessons };
  });
  // The schema guarantees every section has at least one lesson and every course has at least one section,
  // so empty sections and lessonless courses cannot occur; the total ? : 0 guard is purely defensive.
  const total = flat.length;
  const done = flat.filter(l => l.done).length;
  const next = flat.find(l => !l.done) ?? null;
  for (const s of sections) s.state = s.doneCount === s.count ? "done" : next && next.sectionIndex === s.index ? "current" : "ahead";
  const currentSection = next ? sections[next.sectionIndex] : null;
  return {
    // floor, not round: 100% only when complete, and 50% never fires early
    meta, total, done, pct: total ? Math.floor((done / total) * 100) : 0,
    started: done > 0, complete: total > 0 && done === total,
    sections, flat, next, currentSection,
    toNextControl: currentSection ? currentSection.count - currentSection.doneCount : 0,
    toFinish: total - done,
  };
}
