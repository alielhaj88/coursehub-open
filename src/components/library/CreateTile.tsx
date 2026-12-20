"use client";
import Link from "next/link";
import { useMemo, type CSSProperties } from "react";
import { Icon } from "@/components/icons";
import { deriveCourse } from "@/lib/domain/derive";
import { outlineMeta } from "@/lib/create/view";
import { progressOf, useJob, type Job } from "@/lib/create/job";
import { FitMap } from "./FitMap";

/** The tile that starts a new course. Sits in the grid so the way to make a course is where the courses are. */
export function CreateTile({ order, introAt }: { order: number; introAt: number }) {
  const job = useJob(s => s.job);
  if (job && job.status !== "done") return <BuildingTile job={job} order={order} introAt={introAt} />;
  return (
    <article className="tile make" aria-label="Create a course">
      <div className="make-art" aria-hidden="true">
        <svg viewBox="0 0 160 90" className="make-map">
          <path className="leg" d="M24 62 L50 30 L64 38" />
          <path className="leg" d="M96 52 L112 62 L138 26" />
          <path className="start" d="M24 55 l7 12 h-14 z" />
          <circle className="ctl" cx="50" cy="30" r="5.5" />
          <circle className="ctl" cx="112" cy="62" r="5.5" />
          <circle className="fin" cx="138" cy="26" r="7" />
          <circle className="fin" cx="138" cy="26" r="4" />
        </svg>
        <span className="make-plus"><Icon name="plus" /></span>
      </div>
      <div className="tbody">
        <h3><Link className="stretch" href="/create">Create a course</Link></h3>
        <p className="desc">Answer a few questions about what you want to learn. AI plans the sections and writes every lesson.</p>
      </div>
      <div className="tfoot"><div className="tfoot-row">
        <span className="tline"><Icon name="steps" /><span>Seven short questions</span></span>
        <span className="btn btn-sm make-go" aria-hidden="true">Start</span>
      </div></div>
    </article>
  );
}

/** A course still being written: its map fills in as lessons finish. */
function BuildingTile({ job, order, introAt }: { job: Job; order: number; introAt: number }) {
  const p = progressOf(job);
  const done = useMemo(() => new Set(Object.entries(job.lessons).filter(([, l]) => l.state === "done").map(([id]) => id)), [job.lessons]);
  const view = useMemo(() => deriveCourse(outlineMeta(job.outline), done), [job.outline, done]);
  const line = job.status === "paused" ? "Paused" : job.status === "attention" ? "Needs a look" : job.status === "failed" ? "Stopped" : job.status === "saving" ? "Saving" : "Writing lessons";
  return (
    <article className="tile building" aria-label={`${job.outline.title}, being written`}>
      <FitMap className="tmap" view={view} numerals={false} radius={9} pad={30} order={order} introAt={introAt} showHere={false} />
      <div className="tbody">
        <div className="ttop">
          <h3><Link className="stretch" href="/create">{job.outline.title}</Link></h3>
          <span className="num">{p.done}/{p.total}</span>
        </div>
        <p className="desc">{job.outline.subtitle}</p>
      </div>
      <div className="tfoot">
        <span className="tline">
          {job.status === "writing" || job.status === "saving" ? <span className="spin" aria-hidden="true" /> : <Icon name="note" />}
          <span>{line}</span>
        </span>
        <span className="bar" aria-hidden="true"><i style={{ "--v": `${p.total ? Math.round((p.done / p.total) * 100) : 0}%` } as CSSProperties} /></span>
      </div>
    </article>
  );
}
