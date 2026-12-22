import type { ReactNode } from "react";
import { Icon, typeIcon, typeLabel } from "@/components/icons";
import type { LessonMeta } from "@/lib/content/schema";

type Reading = Extract<LessonMeta, { type: "reading" | "mixed" }>;

/** design/screens/lesson-reading.html: title, meta, lede, MDX in .prose (links and sources follow: LessonSources). */
export function ReadingLesson({ lesson, children, after }: { lesson: Reading; children: ReactNode; after?: ReactNode }) {
  const { source } = lesson;
  // "Author, Book, Chapter 6: Title" wraps as two units, the work and the chapter (lesson-reading.html)
  const at = source.name.search(/, Chapter \d/);
  const work = at > 0 ? source.name.slice(0, at) : source.name, chapter = at > 0 ? source.name.slice(at + 2) : null;
  return (
    <article className="prose">
      <h1 className="l-title">{lesson.title}</h1>
      <div className="meta l-meta">
        <span><Icon name={typeIcon[lesson.type]} />{typeLabel[lesson.type]}</span>
        <span><Icon name="user" />{work}</span>
        {chapter && <span>{chapter}</span>}
      </div>
      {lesson.lede && <p className="lede">{lesson.lede}</p>}
      {children}
      {after}
    </article>
  );
}
