import { Fragment } from "react";
import Link from "next/link";
import { Icon, typeIcon, typeLabel } from "@/components/icons";
import type { CourseView, FlatLesson } from "@/lib/domain/derive";
import { LegStrip } from "./LegStrip";
import { OutlineToggle } from "./OutlineToggle";

const lessonHref = (courseId: string, l: { id: string }) => `/courses/${courseId}/${l.id}`;

function Mark({ st }: { st: "done" | "here" | "ahead" }) {
  if (st === "done") return <span className="st st-done"><Icon name="check" className="ic-sm" /></span>;
  if (st === "here") return <span className="st st-here" aria-label="Current"><i /></span>;
  return <span className="st st-ahead"><i /></span>;
}

/** Left outline: back link, the leg strip, every section with the current one expanded, and the Finish row. */
export function Outline({ view, current, reward, onClose }: { view: CourseView; current: FlatLesson; reward: string; onClose: () => void }) {
  const { meta } = view;
  const cur = view.sections[current.sectionIndex];
  const left = cur.count - cur.doneCount;
  const k = cur.index + 1;
  return (
    <aside className="lo" id="lesson-outline" aria-label="Course outline">
      <span className="lo-grab" aria-hidden="true" />
      <div className="lo-head">
        <Link className="lo-back" href={`/courses/${meta.id}`} title={`Back to ${meta.title}`}><Icon name="left" /><span>{meta.title}</span></Link>
        <span className="lo-count num">{view.done}/{view.total}</span>
        <OutlineToggle className="ol-hide" />
        <button className="btn btn-ghost btn-icon lo-close" onClick={onClose} aria-label="Close outline"><Icon name="x" /></button>
      </div>
      <div className="strip"><LegStrip sec={cur} here={current.inSection} /></div>
      <p className="strip-cap">
        {left === 0
          ? <span>Ready to reach milestone <span className="num">{k}</span></span>
          : <span><span className="num">{left}</span> {left === 1 ? "lesson" : "lessons"} to reach milestone <span className="num">{k}</span></span>}
      </p>
      <nav className="lo-list" aria-label="Sections">
        {view.sections.map(s => {
          if (s !== cur) {
            const st = s.doneCount === s.count ? "done" : "ahead";
            return (
              <Link key={s.id} className={`lo-sec is-${st}`} href={lessonHref(meta.id, s.lessons[0])}>
                <span className="k">{s.index + 1}</span><span className="t">{s.title}</span><span className="r"><span className="num">{s.doneCount}/{s.count}</span></span>
              </Link>
            );
          }
          const next = view.next;
          return (
            <Fragment key={s.id}>
              <Link className="lo-sec is-open" href={lessonHref(meta.id, s.lessons[0])} aria-expanded="true">
                <span className="k">{s.index + 1}</span><span className="t">{s.title}</span>
                <span className="r"><span className="num"><span className="cnt">{s.doneCount}</span>/{s.count}</span><Icon name="down" className="ic-sm" /></span>
              </Link>
              <div className="lo-lessons">
                {s.lessons.map(f => {
                  const viewing = f.id === current.id;
                  const st = f.done ? "done" : next && f.id === next.id ? "here" : "ahead";
                  return (
                    <Link key={f.id} className={`lo-l ${viewing ? "is-viewing" : ""}`} href={lessonHref(meta.id, f)} aria-current={viewing ? "page" : undefined} title={`${typeLabel[f.type]} · Lesson ${f.n}`}>
                      <Icon name={typeIcon[f.type]} /><span>{f.title}</span>
                      {viewing && (st === "here" || st === "done") ? <><span className="st st-here" aria-label="Current"><i /></span><span className="st-swap"><Mark st="done" /></span></> : <Mark st={st} />}
                    </Link>
                  );
                })}
              </div>
            </Fragment>
          );
        })}
        <Link className="lo-sec lo-fin is-ahead" href={`/courses/${meta.id}`}>
          <span className="k">F</span><span className="t">Finish · {reward}</span><span className="r"><Icon name="lock" className="ic-sm" /></span>
        </Link>
      </nav>
    </aside>
  );
}
