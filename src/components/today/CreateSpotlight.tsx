"use client";
import "@/styles/screens/spotlight.css";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { Icon } from "@/components/icons";
import { FitMap } from "@/components/library/FitMap";
import { useSplashDone } from "@/components/shell/splashState";
import { draftForTopic, loadDraft, saveDraft, TOPIC_MAX, topicReady } from "@/lib/create/draft";
import { progressOf, useJob, type Job } from "@/lib/create/job";
import { outlineMeta } from "@/lib/create/view";
import { deriveCourse } from "@/lib/domain/derive";
import { IDEAS } from "./spotlightIdeas";

/**
 * The first thing a visitor (no account) sees on Today: CourseHub can write a course on anything, and this is where
 * you start one. The topic typed here answers the flow's first question. While a course is being written, the same
 * spot shows how far it is.
 */
export function CreateSpotlight() {
  const job = useJob(s => s.job);
  return job && job.status !== "done" ? <Writing job={job} /> : <Start />;
}

function Start() {
  const router = useRouter();
  const splashDone = useSplashDone();
  const [saved, setSaved] = useState(loadDraft);
  const [topic, setTopic] = useState(saved.topic);
  // Next keeps this page alive while the flow is open and re-runs effects on the way back: pick up what changed there
  useLayoutEffect(() => {
    let live = true;
    // a microtask: still before the browser paints
    queueMicrotask(() => { if (live) { const d = loadDraft(); setSaved(d); setTopic(d.topic); } });
    return () => { live = false; };
  }, []);
  // the example on show
  const [shown, setShown] = useState(0);
  const idea = IDEAS[shown];
  const resuming = saved.step > 0 && topicReady(saved.topic) && topic.trim().toLowerCase() === saved.topic.trim().toLowerCase();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = draftForTopic(saved, topic);
    if (next !== saved) saveDraft(next);
    router.push("/create");
  };
  const pick = (i: number) => {
    setTopic(IDEAS[i].topic);
    setShown(i);
  };

  return (
    <section className="panel spot" aria-labelledby="spot-h">
      <div className="spot-l">
        <h2 id="spot-h">Create your own course on anything</h2>
        <p className="spot-sub">Name a topic and answer a few quick questions. AI plans the course and writes every lesson, with checks and flashcards.</p>
        <form className="spot-form" onSubmit={submit}>
          <input className="spot-in" value={topic} maxLength={TOPIC_MAX} onChange={e => setTopic(e.target.value)}
            placeholder="Any topic or skill" aria-label="What do you want to learn?" autoComplete="off" enterKeyHint="go" />
          <button type="submit" className="btn btn-primary btn-lg">{resuming ? "Continue" : "Create course"}<Icon name="arrowRight" /></button>
        </form>
        <div className="spot-ideas" role="group" aria-label="Topics to try">
          {IDEAS.map((x, i) => <button key={x.chip} type="button" aria-pressed={topic === x.topic} onClick={() => pick(i)}>{x.chip}</button>)}
        </div>
        <p className="spot-free"><Icon name="check" className="ic-sm" />Free, no account needed</p>
      </div>
      <figure className="spot-r" aria-label={`Example course: ${idea.topic}`}>
        <div className="spot-map-at">
          {splashDone && <Example key={idea.topic} i={shown} />}
        </div>
        <figcaption>
          <b>{idea.topic}</b><span>Example</span>
        </figcaption>
        <ol key={idea.topic}>
          {idea.sections.map((s, i) => <li key={s.title} style={{ "--i": i } as CSSProperties}><span className="ctl">{i + 1}</span>{s.title}<span className="num">{s.lessons}</span></li>)}
        </ol>
      </figure>
    </section>
  );
}

/** Mounted afresh for each example, so its course line draws in. */
function Example({ i }: { i: number }) {
  const [at] = useState(() => performance.now());
  return <FitMap className="spot-map" view={IDEAS[i].view} radius={10} pad={42} ticks={false} order={0} introAt={at} />;
}

function Writing({ job }: { job: Job }) {
  const p = progressOf(job);
  const done = useMemo(() => new Set(Object.entries(job.lessons).filter(([, l]) => l.state === "done").map(([id]) => id)), [job.lessons]);
  const view = useMemo(() => deriveCourse(outlineMeta(job.outline), done), [job.outline, done]);
  const stuck = job.status === "paused" || job.status === "attention" || job.status === "failed";
  const [at] = useState(() => performance.now());
  return (
    <section className="panel spot is-writing" aria-labelledby="spot-h">
      <div className="spot-l">
        <h2 id="spot-h">{stuck ? "Your course is waiting for you" : "Your course is being written"}</h2>
        <p className="spot-sub">{job.outline.title}</p>
        <div className="bar spot-bar"><i style={{ "--v": `${p.total ? Math.round((p.done / p.total) * 100) : 0}%` } as CSSProperties} /><span><span className="num">{p.done}</span> of <span className="num">{p.total}</span> lessons</span></div>
        <div className="spot-go"><Link className="btn btn-primary btn-lg" href="/create">{stuck ? "Pick it up" : "See it being written"}<Icon name="arrowRight" /></Link></div>
      </div>
      <div className="spot-r"><div className="spot-map-at"><FitMap className="spot-map" view={view} radius={10} pad={42} ticks={false} showHere={false} order={0} introAt={at} /></div></div>
    </section>
  );
}
