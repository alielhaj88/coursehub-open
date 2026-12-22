"use client";
import Link from "next/link";
import { Suspense, useCallback, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { AppFrame } from "@/components/shell/AppFrame";
import { MobileHead, SearchAction } from "@/components/shell/MobileHead";
import { Icon } from "@/components/icons";
import { CourseMap } from "@/components/map/CourseMap";
import { useCourse } from "@/components/providers";
import { Visibility } from "@/components/private/Visibility";
import { ImportedNote } from "@/components/private/ImportedNote";
import { EditSheet } from "@/components/edit/EditSheet";
import { useCourseView, useHydrated } from "@/lib/store/hooks";
import { fmtDate } from "@/lib/domain/format";
import { Finish } from "./Finish";
import { Syllabus } from "./Syllabus";
import { CourseSkeleton } from "./CourseSkeleton";
import { ScreenTransition, TO_LESSON, useCameFromLesson } from "@/components/motion/RouteTransition";
import { ConceptsPanel } from "@/components/practice/ConceptsPanel";

const glyph = {
  start: <svg className="ic" viewBox="0 0 16 16"><path d="M8 3 13.2 12H2.8z" /></svg>,
  control: <svg className="ic" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5" /></svg>,
  punched: <svg className="ic" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5" /><circle className="dotfill" cx="8" cy="8" r="1.8" /></svg>,
};

/** Course overview (design/screens/course.html) with the edit sheet (edit.html) opened from Edit or `?edit=1`. */
export function Course({ courseId }: { courseId: string }) {
  const meta = useCourse(courseId)!;
  const hydrated = useHydrated();
  // the map draws itself when you arrive, but not each time you step out of a lesson
  const draw = !useCameFromLesson();
  const { view, reward, rewardWhy, override } = useCourseView(meta);
  // Opened from the Edit buttons. `?edit=` (the palette's "Edit reward…") opens it from the URL instead.
  const [edit, setEdit] = useState<false | "reward" | "top">(false);
  const close = useCallback(() => {
    setEdit(false);
    const u = new URL(location.href);
    if (u.searchParams.has("edit")) { u.searchParams.delete("edit"); history.replaceState(null, "", u); }
  }, []);
  const sheet = (focus: "reward" | "top") =>
    <EditSheet view={view} reward={reward} why={rewardWhy ?? ""} focus={focus === "reward" ? "reward" : "close"} onClose={close} />;

  const next = view.next;
  const lessonHref = (id: string) => `/courses/${courseId}/${id}`;
  const primary = view.complete
    ? <Link className="btn btn-primary btn-lg" href={`/trophies/${courseId}`}><Icon name="cert" /><span>View certificate</span></Link>
    : next && <Link className="btn btn-primary btn-lg" href={lessonHref(next.id)} prefetch transitionTypes={TO_LESSON}><Icon name="play" /><span>{view.started ? <>Resume lesson <span className="num">{next.n}</span></> : "Start course"}</span></Link>;
  const editBtn = (cls: string, label?: string) => (
    <button type="button" className={cls} aria-label={label} onClick={() => setEdit("top")}><Icon name="edit" />{!label && "Edit"}</button>
  );

  return (
    <>
      <ScreenTransition of="course">
      <AppFrame
        active={courseId} className="course-pg"
        mobileHead={<MobileHead back="/library" backLabel="Library" actions={<>{editBtn("btn btn-ghost btn-icon", "Edit course")}<SearchAction /></>} />}
      >
        <nav className="crumbs" aria-label="Breadcrumb"><Link href="/library">Library</Link><span className="sep">/</span><span className="here">{meta.title}</span></nav>
        <header className="c-head">
          <div>
            <h1>{meta.title}</h1>
            <p className="sub">{meta.subtitle}</p>
            {hydrated ? (
              <div className="meta">
                <span><Icon name="library" /><span><span className="num">{view.done}</span> of <span className="num">{view.total}</span> lessons</span></span>
                {override?.startedAt && <span><Icon name="today" />Started <span className="tnum">{fmtDate(override.startedAt)}</span></span>}
              </div>
            ) : <div className="meta"><i className="sk" style={{ width: 180, height: 14 }} /></div>}
          </div>
          <div className="c-actions">
            {editBtn("btn btn-ghost btn-lg")}
            {hydrated ? primary : <i className="sk" style={{ width: 160, height: 40, borderRadius: 10 }} />}
          </div>
        </header>

        <Visibility courseId={courseId} />
        <ImportedNote courseId={courseId} />

        {!hydrated ? <CourseSkeleton /> : (
          <>
            <div className="hero">
              <section className="panel map-panel" aria-label="Course map">
                <header className="panel-head">
                  <div className="l">
                    <h3>Course map</h3>
                    {view.currentSection && !view.complete && (
                      <span className="leg-of">Section <span className="num">{view.currentSection.index + 1}</span> of <span className="num">{view.sections.length}</span> · {view.currentSection.title}</span>
                    )}
                  </div>
                  <div className="legend" aria-hidden="true">
                    <span>{glyph.start}Start</span><span>{glyph.punched}Done</span><span>{glyph.control}Section</span>
                    <span><svg className="ic" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" /><circle cx="8" cy="8" r="3.25" /></svg>Finish</span>
                  </div>
                </header>
                <div className="map-body">
                  <div className="map-d"><CourseMap view={view} w={760} h={400} pad={50} radius={15} showHere={!view.complete} hereLabel={next && view.started ? "L" + next.n : undefined} draw={draw} /></div>
                  <div className="show-m map-m"><CourseMap view={view} w={360} h={260} pad={38} radius={12} showHere={!view.complete} hereLabel={next && view.started ? "L" + next.n : undefined} draw={draw} /></div>
                </div>
              </section>
              <Finish view={view} reward={reward} why={rewardWhy} onEditReward={() => setEdit("reward")} />
            </div>
            <Syllabus view={view} reward={reward} lessonHref={lessonHref} />
            <ConceptsPanel meta={meta} />
          </>
        )}
      </AppFrame>
      </ScreenTransition>
      {hydrated && (edit ? sheet(edit) : <Suspense fallback={null}><EditFromQuery sheet={sheet} /></Suspense>)}
    </>
  );
}

/** The sheet requested by `?edit=` (reward or top). Reads the live search params, so it also opens when the
    palette navigates here from this same page; closing removes the param, which closes it. */
function EditFromQuery({ sheet }: { sheet: (focus: "reward" | "top") => ReactNode }) {
  const e = useSearchParams().get("edit");
  return e === null ? null : sheet(e === "reward" ? "reward" : "top");
}
