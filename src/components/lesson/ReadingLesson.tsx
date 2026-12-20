import type { ReactNode } from "react";
import { Icon, typeIcon, typeLabel } from "@/components/icons";
import type { LessonMeta } from "@/lib/content/schema";

type Reading = Extract<LessonMeta, { type: "reading" | "mixed" }>;

const linkIcon = { article: "reading", pdf: "reading", docs: "reading", video: "video", book: "reading" } as const;

/** design/screens/lesson-reading.html: title, meta, lede, MDX in .prose, links and the source card. */
export function ReadingLesson({ lesson, children, after }: { lesson: Reading; children: ReactNode; after?: ReactNode }) {
  const { source, links } = lesson;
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
      {links && links.length > 0 && (
        <section className="links" aria-labelledby="rl-h">
          <h2 id="rl-h">Further reading</h2>
          <ul>
            {links.map(l => (
              <li key={l.url}>
                <a href={l.url} target="_blank" rel="noopener noreferrer"><Icon name={linkIcon[l.kind ?? "article"]} /><span>{l.label}</span><Icon name="external" /></a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {source.url && (
        <>
          <h2 className="src-h">Source</h2>
          <a className="src" href={source.url} target="_blank" rel="noopener noreferrer">
            <span className="src-ic"><Icon name="reading" /></span>
            <span><b>{source.name}</b></span>
            <span className="go">{new URL(source.url).host}<Icon name="external" className="ic-sm" /></span>
          </a>
        </>
      )}
    </article>
  );
}
