"use client";
import { Fragment, useState } from "react";
import Link from "next/link";
import { Icon, typeIcon, typeLabel } from "@/components/icons";
import type { CourseView, FlatLesson } from "@/lib/domain/derive";
import { NextStop } from "@/components/map/NextStop";
import { LegStrip } from "./LegStrip";
import { OutlineToggle } from "./OutlineToggle";
import { TO_COURSE } from "@/components/motion/RouteTransition";

const lessonHref = (courseId: string, l: { id: string }) => `/courses/${courseId}/${l.id}`;

function Mark({ st }: { st: "done" | "here" | "ahead" }) {
  if (st === "done") return <span className="st st-done"><Icon name="check" className="ic-sm" /></span>;
  if (st === "here") return <span className="st st-here" aria-label="Current"><i /></span>;
  return <span className="st st-ahead"><i /></span>;
}

/** Left outline: back link, the leg strip, every section (the current one expanded to start), and the Finish row.
 *  The arrow beside a section expands or collapses its lessons; the section's name still goes to its first lesson. */
export function Outline({ view, current, reward, onClose }: { view: CourseView; current: FlatLesson; reward: string; onClose: () => void }) {
  const { meta } = view;
  const cur = view.sections[current.sectionIndex];
  const [open, setOpen] = useState<Set<string>>(() => new Set([cur.id]));
  const [openFor, setOpenFor] = useState(cur.id);
  if (openFor !== cur.id) { setOpenFor(cur.id); setOpen(new Set([cur.id])); }
  const toggle = (id: string) => setOpen(prev => {
    const nextOpen = new Set(prev);
    if (nextOpen.has(id)) nextOpen.delete(id); else nextOpen.add(id);
    return nextOpen;
  });
  const left = cur.count - cur.doneCount;
  return (
    <aside className="lo" id="lesson-outline" aria-label="Course outline">
      <span className="lo-grab" aria-hidden="true" />
      <div className="lo-head">
        <Link className="lo-back" href={`/courses/${meta.id}`} prefetch transitionTypes={TO_COURSE} title={`Back to ${meta.title}`}><Icon name="left" /><span>{meta.title}</span></Link>
        <span className="lo-count num">{view.done}/{view.total}</span>
        <OutlineToggle className="ol-hide" />
        <button className="btn btn-ghost btn-icon lo-close" onClick={onClose} aria-label="Close outline"><Icon name="x" /></button>
      </div>
      <div className="strip"><LegStrip sec={cur} here={current.inSection} last={cur.index === view.sections.length - 1} /></div>
      <p className="strip-cap">
        {left === 0
          ? <span>Section <span className="num">{cur.index + 1}</span> complete</span>
          : <span><span className="num">{left}</span> {left === 1 ? "lesson" : "lessons"} to reach <NextStop view={view} index={cur.index} /></span>}
      </p>
      <nav className="lo-list" aria-label="Sections">
        {view.sections.map(s => {
          const isCur = s === cur;
          const isOpen = open.has(s.id);
          const st = isCur ? "open" : s.doneCount === s.count ? "done" : "ahead";
          const next = view.next;
          const listId = `lo-sec-${s.id}`;
          return (
            <Fragment key={s.id}>
              <div className="lo-row">
                <Link className={`lo-sec is-${st}`} href={lessonHref(meta.id, s.lessons[0])}>
                  <span className="k">{s.index + 1}</span><span className="t">{s.title}</span>
                  <span className="r"><span className="num">{isCur ? <span className="cnt">{s.doneCount}</span> : s.doneCount}/{s.count}</span></span>
                </Link>
                <button type="button" className="lo-tog" onClick={() => toggle(s.id)} aria-expanded={isOpen} aria-controls={listId}
                  aria-label={`${isOpen ? "Collapse" : "Expand"} section ${s.index + 1}: ${s.title}`} title={isOpen ? "Collapse" : "Expand"}>
                  <Icon name="down" className="ic-sm" />
                </button>
              </div>
              <div className="lo-lw" data-open={isOpen} inert={!isOpen}>
                <div className="lo-lw-in">
                  <div className="lo-lessons" id={listId}>
                    {s.lessons.map(f => {
                      const viewing = f.id === current.id;
                      const lst = f.done ? "done" : next && f.id === next.id ? "here" : "ahead";
                      return (
                        <Link key={f.id} className={`lo-l ${viewing ? "is-viewing" : ""}`} href={lessonHref(meta.id, f)} aria-current={viewing ? "page" : undefined} title={`${typeLabel[f.type]} · Lesson ${f.n}`}>
                          <Icon name={typeIcon[f.type]} /><span>{f.title}</span>
                          {viewing && (lst === "here" || lst === "done") ? <><span className="st st-here" aria-label="Current"><i /></span><span className="st-swap"><Mark st="done" /></span></> : <Mark st={lst} />}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            </Fragment>
          );
        })}
        <div className="lo-row">
          <Link className="lo-sec lo-fin is-ahead" href={`/courses/${meta.id}`} transitionTypes={TO_COURSE}>
            <span className="k">F</span><span className="t">Finish · {reward}</span><span className="r"><Icon name="lock" className="ic-sm" /></span>
          </Link>
          <span className="lo-tog-gap" aria-hidden="true" />
        </div>
      </nav>
    </aside>
  );
}
