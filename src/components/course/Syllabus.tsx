"use client";
import { useEffect, useMemo, useState } from "react";
import { LessonLink } from "@/components/motion/RouteTransition";
import { Icon, typeIcon, typeLabel } from "@/components/icons";
import { useApp } from "@/lib/store/hooks";
import type { CourseView, SectionView } from "@/lib/domain/derive";

const statusOf = (s: SectionView) => s.state === "done" ? <span className="punch"><i />Reached</span> : s.state === "current" ? "In progress" : "Ahead";

export function Syllabus({ view, reward, lessonHref }: { view: CourseView; reward: string; lessonHref: (lessonId: string) => string }) {
  const courseId = view.meta.id;
  const notes = useApp(s => s.records.note);
  const withNote = useMemo(() => new Set(Object.values(notes).filter(n => n.courseId === courseId && !n.deleted && n.body.trim()).map(n => n.lessonId)), [notes, courseId]);
  const [open, setOpen] = useState<Set<string>>(() => new Set(view.currentSection && !view.complete ? [view.currentSection.id] : []));
  const toggle = (id: string) => setOpen(o => { const n = new Set(o); if (!n.delete(id)) n.add(id); return n; });

  // #section-<id> opens and scrolls to that section
  useEffect(() => {
    const go = () => {
      const m = /^#section-(.+)$/.exec(location.hash);
      if (!m) return;
      const id = decodeURIComponent(m[1]);
      if (!view.sections.some(s => s.id === id)) return;
      setOpen(o => new Set(o).add(id));
      requestAnimationFrame(() => document.getElementById(`section-${id}`)?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, [view.sections]);

  const nextId = view.next?.id;
  return (
    <section className="syl" aria-label="Syllabus">
      <div className="syl-h"><h2>Syllabus</h2><span><span className="num">{view.sections.length}</span> sections · <span className="num">{view.total}</span> lessons</span></div>
      <div className="panel syl-list">
        {view.sections.map(s => {
          const isOpen = open.has(s.id);
          const statM = s.state === "done" ? "Reached · " : s.state === "current" ? <><span style={{ color: "var(--course)" }}>In progress</span> · </> : null;
          return (
            <div key={s.id} id={`section-${s.id}`} className={`sec is-${s.state}`} data-open={isOpen}>
              <button type="button" className="sec-row" aria-expanded={isOpen} aria-controls={`ls-${s.id}`} onClick={() => toggle(s.id)}>
                <Icon name="down" className="chev" />
                <span className="ctl">{s.index + 1}</span>
                <span><span className="tt">{s.title}</span><span className="st"><span className="stat-m">{statM}</span>Lessons <span className="num">{s.first}–{s.first + s.count - 1}</span></span></span>
                <span className="cnt num">{s.doneCount}/{s.count}</span>
                <span className="status">{statusOf(s)}</span>
              </button>
              <div className="ls-wrap">
                <ol id={`ls-${s.id}`} aria-label={`Section ${s.index + 1} lessons`} inert={!isOpen}>
                  {s.lessons.map(l => {
                    const st = l.done ? "done" : l.id === nextId ? "current" : "ahead";
                    const ty = <><Icon name={typeIcon[l.type]} />{typeLabel[l.type]}</>;
                    return (
                      <li key={l.id}>
                        <LessonLink className={`ls is-${st}`} href={lessonHref(l.id)}>
                          <span className="sp" /><span className="leg" aria-hidden="true" />
                          <span className="n num">{l.n}</span>
                          <span className="body">
                            <span className="ttl"><span>{l.title}</span>
                              {withNote.has(l.id) && <span role="img" aria-label="Has a personal note" title="Personal note"><Icon name="note" className="ic-sm" /></span>}
                            </span>
                            <span className="m-sub">{ty} · {l.source.name}</span>
                          </span>
                          <span className="ty">{ty}</span>
                          <span className="src">{l.source.name}</span>
                          <span className="state">
                            {st === "done" ? <span aria-label="Done"><Icon name="check" /></span> : st === "current" ? <span className="chip chip-course">Up next</span> : null}
                          </span>
                        </LessonLink>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>
          );
        })}
        <div className="sec is-finish"><div className="sec-row">
          <span className="chev" /><span className="ctl">F</span>
          <span><span className="tt">Finish</span><span className="st">{reward} and certificate</span></span>
          <span className="cnt"><span className="num">{view.toFinish}</span>&nbsp;to&nbsp;go</span>
          <span className="status">{view.complete ? <span className="punch"><i />Reached</span> : <><Icon name="lock" className="ic-sm" />Locked</>}</span>
        </div></div>
      </div>
    </section>
  );
}
