"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon, typeIcon, typeLabel } from "@/components/icons";
import { FitMap } from "@/components/library/FitMap";
import { ConfirmDialog } from "@/components/settings/ConfirmDialog";
import { deriveCourse } from "@/lib/domain/derive";
import { cancelJob, clearJob, finishWithout, progressOf, resume, type Job, type LessonState } from "@/lib/create/job";
import { outlineMeta } from "@/lib/create/view";

/*
 * The course being written. The map fills in as lessons are finished (the course line is drawn up to the
 * first lesson still being written), and every lesson shows its state. It keeps going while you use the rest of
 * the app; closing the tab pauses it until CourseHub is opened again.
 */

const STATE_LABEL: Record<LessonState, string> = { queued: "Waiting", writing: "Writing", done: "Written", failed: "Didn’t work" };

export function Build({ job }: { job: Job }) {
  const router = useRouter();
  const [introAt] = useState(() => performance.now());
  const [asking, setAsking] = useState(false);
  // arriving from the plan review (long page): start at the top, where the progress is
  useEffect(() => { window.scrollTo({ top: 0 }); }, []);
  const meta = useMemo(() => outlineMeta(job.outline), [job.outline]);
  const doneIds = useMemo(() => new Set(Object.entries(job.lessons).filter(([, l]) => l.state === "done").map(([k]) => k)), [job.lessons]);
  const view = useMemo(() => deriveCourse(meta, doneIds), [meta, doneIds]);
  const p = progressOf(job);
  const finished = job.status === "done";
  const first = job.outline.sections[0]?.lessons[0]?.id;
  const open = () => { const id = job.courseId; clearJob(); if (id) router.push(first ? `/courses/${id}/${first}` : `/courses/${id}`); };

  const head = finished ? "Your course is ready"
    : job.status === "saving" ? "Putting your course together"
    : job.status === "paused" ? "Writing is paused"
    : job.status === "attention" ? (p.failed ? "Almost there" : "Couldn’t save the course")
    : job.status === "failed" ? "This course stopped"
    : "Writing your course";

  return (
    <div className={`ct-build${finished ? " is-done" : ""}`}>
      <header className="ct-bd-head">
        <h2 tabIndex={-1}>{head}</h2>
        <p className="ct-bd-title">{job.outline.title}</p>
        <p className="ct-bd-fig" aria-live="polite">
          <span className="num">{p.done}</span><span className="of"> of <span className="num">{p.total}</span> lessons written</span>
        </p>
      </header>

      <FitMap className="ct-bd-map" view={view} pad={40} order={0} introAt={introAt}
        showHere={false} complete={finished} />

      {job.status === "writing" && (
        <p className="ct-bd-note"><span className="spin" />{p.writing ? `Writing ${p.writing === 1 ? "one lesson" : `${p.writing} lessons`} at a time.` : "Getting the next lessons ready."} You can use the rest of CourseHub meanwhile. If you close the tab, it carries on the next time you open CourseHub.</p>
      )}
      {(job.status === "paused" || job.status === "failed" || (job.status === "attention" && job.note)) && job.note && <p className="ct-bd-warn" role="status">{job.note}</p>}

      <div className="ct-actions ct-bd-actions">
        {finished ? (
          <>
            <Link className="btn btn-ghost" href="/library" onClick={() => clearJob()}>See it in the Library</Link>
            <span className="ct-grow" />
            <button type="button" className="btn btn-lg btn-primary" onClick={open}><Icon name="play" />Start the course</button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setAsking(true)}>{job.status === "failed" ? "Discard" : "Cancel"}</button>
            <span className="ct-grow" />
            {job.status === "paused" && <button type="button" className="btn btn-primary" onClick={resume}>Try again now</button>}
            {job.status === "attention" && p.failed > 0 && <>
              <button type="button" className="btn" onClick={finishWithout}>Finish without {p.failed === 1 ? "it" : "them"}</button>
              <button type="button" className="btn btn-primary" onClick={resume}><Icon name="refresh" />Retry {p.failed === 1 ? "the lesson" : `${p.failed} lessons`}</button>
            </>}
            {job.status === "attention" && !p.failed && <button type="button" className="btn btn-primary" onClick={finishWithout}><Icon name="refresh" />Try again</button>}
          </>
        )}
      </div>

      <ol className="ct-secs ct-bd-secs" aria-label="Lessons">
        {job.outline.sections.map((s, i) => {
          const states = s.lessons.map(l => job.lessons[l.id]?.state ?? "queued");
          const done = states.filter(x => x === "done").length;
          return (
            <li key={s.id}>
              <details className="ct-sec" open={!finished && done < s.lessons.length && (i === 0 || states.some(x => x !== "queued"))}>
                <summary>
                  <span className={`ctl${done === s.lessons.length ? " done" : ""}`} aria-hidden="true">{i + 1}</span>
                  <span className="ct-sec-t"><b>{s.title}</b></span>
                  <span className="ct-sec-n"><span className="num">{done}/{s.lessons.length}</span></span>
                  <Icon name="down" className="ct-chev" />
                </summary>
                <ol className="ct-lessons">
                  {s.lessons.map(l => {
                    const st = job.lessons[l.id]?.state ?? "queued";
                    return (
                      <li key={l.id} className={`ct-ls s-${st}`}>
                        <span className="ct-ls-ic" title={typeLabel[l.type]}><Icon name={typeIcon[l.type]} /></span>
                        <span className="ct-ls-t"><b>{l.title}</b></span>
                        <span className="ct-st" aria-label={STATE_LABEL[st]} title={STATE_LABEL[st]}>
                          {st === "writing" ? <span className="spin" /> : st === "done" ? <Icon name="check" /> : st === "failed" ? <Icon name="x" /> : <i className="dot" />}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </details>
            </li>
          );
        })}
      </ol>

      {asking && (
        <ConfirmDialog title="Stop writing this course?" confirm={job.status === "failed" ? "Discard" : "Stop and discard"}
          body={<>The lessons written so far for “{job.outline.title}” are thrown away. {job.tier === "gemini" ? "It still counts toward today’s free courses." : ""}</>}
          onConfirm={() => { setAsking(false); cancelJob(); }} onCancel={() => setAsking(false)} />
      )}
    </div>
  );
}
