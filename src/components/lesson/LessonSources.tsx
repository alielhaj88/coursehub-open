"use client";
import { Icon } from "@/components/icons";
import { useCourse } from "@/components/providers";
import type { LessonMeta, LessonSource } from "@/lib/content/schema";
import { lessonSources } from "@/lib/domain/sources";
import { useLessonActions } from "./LessonActions";

const linkIcon = { article: "reading", pdf: "reading", docs: "reading", video: "video", book: "reading" } as const;
const host = (url: string) => { try { return new URL(url).host.replace(/^www\./, ""); } catch { return ""; } };

/** One source is a card, several are rows. A book with no page to open is plain text. */
function Sources({ items }: { items: LessonSource[] }) {
  const [one] = items;
  if (items.length === 1 && one.url) {
    return (
      <a className="src" href={one.url} target="_blank" rel="noopener noreferrer">
        <span className="src-ic"><Icon name={linkIcon[one.kind ?? "article"]} /></span>
        <span><b>{one.name}</b></span>
        <span className="go">{host(one.url)}<Icon name="external" className="ic-sm" /></span>
      </a>
    );
  }
  return (
    <ul>
      {items.map(s => {
        const row = <><Icon name={linkIcon[s.kind ?? "article"]} /><span>{s.name}</span></>;
        return (
          <li key={s.url ?? s.name}>
            {s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer">{row}<span className="host">{host(s.url)}</span><Icon name="external" /></a> : <span className="row">{row}</span>}
          </li>
        );
      })}
    </ul>
  );
}

/** The end of every lesson, whatever its type: further reading, then where its material comes from. */
export function LessonSources({ lesson }: { lesson: LessonMeta }) {
  const { courseId } = useLessonActions();
  const course = useCourse(courseId);
  const { from, items } = lessonSources(course, lesson);
  const links = lesson.links ?? [];
  if (!links.length && !items.length) return null;
  return (
    <div className="prose l-refs">
      {links.length > 0 && (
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
      {items.length > 0 && (
        <section className="links" aria-labelledby="src-h">
          <h2 id="src-h">{from === "section" ? "Sources for this section" : items.length === 1 ? "Source" : "Sources"}</h2>
          <Sources items={items} />
        </section>
      )}
    </div>
  );
}
