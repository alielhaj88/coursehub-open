import type { Card, CourseMeta, LessonMeta, Question } from "@/lib/content/schema";
import type { GenItem } from "@/lib/store/types";

/** A practice item that can come back in review: a check question, a flashcard or a tutor question. */
export type PracticeItem =
  | { type: "question"; id: string; courseId: string; lessonId: string; concepts: string[]; question: Question; origin?: "tutor" }
  | { type: "card"; id: string; courseId: string; lessonId: string; concepts: string[]; card: Card };

export type ConceptInfo = { id: string; title: string; section?: string; lessonIds: string[] };

/** The stable id of a check question: its own id, or its lesson and position. */
export const questionId = (lessonId: string, q: Question, i: number) => q.id ?? `${lessonId}-q${i + 1}`;

const lessonConcept = (l: LessonMeta) => `lesson-${l.id}`;

/** The concept ids an item counts toward: its own tags, else its lesson's, else the lesson itself. */
export function itemConcepts(lesson: LessonMeta, tags?: string[]): string[] {
  if (tags?.length) return tags;
  if (lesson.concepts?.length) return lesson.concepts;
  return [lessonConcept(lesson)];
}

/** Every concept of a course: the declared map, plus a fallback per lesson for anything untagged. */
export function courseConcepts(meta: CourseMeta): Map<string, ConceptInfo> {
  const out = new Map<string, ConceptInfo>();
  for (const c of meta.concepts ?? []) out.set(c.id, { id: c.id, title: c.title, section: c.section, lessonIds: [] });
  const touch = (id: string, l: LessonMeta) => {
    let c = out.get(id);
    if (!c) { c = { id, title: l.title, section: l.sectionId, lessonIds: [] }; out.set(id, c); }
    if (!c.lessonIds.includes(l.id)) c.lessonIds.push(l.id);
    if (!c.section) c.section = l.sectionId;
  };
  for (const s of meta.sections) for (const l of s.lessons) {
    const ids = new Set<string>();
    for (const id of l.concepts ?? []) ids.add(id);
    if (l.type === "check") l.questions.forEach(q => itemConcepts(l, q.concepts).forEach(id => ids.add(id)));
    for (const c of l.cards ?? []) itemConcepts(l, c.concepts).forEach(id => ids.add(id));
    for (const id of ids) touch(id, l);
  }
  return out;
}

/** All reviewable items of a course, plus tutor questions saved for it. */
export function courseItems(meta: CourseMeta, gen: Record<string, GenItem> = {}): Map<string, PracticeItem> {
  const out = new Map<string, PracticeItem>();
  for (const s of meta.sections) for (const l of s.lessons) {
    if (l.type === "check") l.questions.forEach((q, i) => {
      const id = questionId(l.id, q, i);
      out.set(id, { type: "question", id, courseId: meta.id, lessonId: l.id, concepts: itemConcepts(l, q.concepts), question: q });
    });
    for (const c of l.cards ?? []) out.set(c.id, { type: "card", id: c.id, courseId: meta.id, lessonId: l.id, concepts: itemConcepts(l, c.concepts), card: c });
  }
  for (const g of Object.values(gen)) {
    if (g.deleted || g.courseId !== meta.id) continue;
    out.set(g.id, { type: "question", id: g.id, courseId: meta.id, lessonId: g.lessonId, concepts: g.concepts, question: g.question as unknown as Question, origin: "tutor" });
  }
  return out;
}

export const findLesson = (meta: CourseMeta, id: string) => meta.sections.flatMap(s => s.lessons).find(l => l.id === id);
