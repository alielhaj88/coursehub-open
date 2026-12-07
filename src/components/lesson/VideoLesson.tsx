"use client";
import type { ReactNode } from "react";
import { Icon, typeIcon, typeLabel } from "@/components/icons";
import { fmtClock } from "@/lib/domain/format";
import type { LessonMeta } from "@/lib/content/schema";
import { Player, watchUrl } from "./Player";

type Video = Extract<LessonMeta, { type: "video" }>;

/** Figures in plain-text focus lines go in mono, as the mockup's N() does: "−20", "+20", "±45°". */
const withNums = (s: string) => s.split(/([±+−-]?\d+(?:\.\d+)?°?)/).map((p, i) => (i % 2 ? <span key={i} className="num">{p}</span> : p));

/** design/screens/lesson-video.html. The player (poster, embed, or "can't be played"), then the lesson's text. */
export function VideoLesson({ lesson, children }: { lesson: Video; children: ReactNode }) {
  const { youtubeId: id, start, focus, source } = lesson;
  const yt = watchUrl(id, start);

  return (
    <>
      <Player id={id} title={lesson.title} by={source.name} start={start} then="mark it complete" />

      <div className="l-head">
        <div>
          <h1 className="l-title">{lesson.title}</h1>
          <div className="meta l-meta">
            <span><Icon name={typeIcon.video} />{typeLabel.video}</span>
            <span><Icon name="user" />{source.name}</span>
            {start ? <span>Starts at <span className="num">{fmtClock(start)}</span></span> : null}
          </div>
        </div>
        <a className="btn" href={yt} target="_blank" rel="noopener noreferrer">Open on YouTube<Icon name="external" className="ic-sm" /></a>
      </div>

      {focus && focus.length > 0 && (
        <section className="focus" aria-labelledby="f-h">
          <h2 className="l-h" id="f-h">What to focus on</h2>
          <ul>{focus.map(f => <li key={f}>{withNums(f)}</li>)}</ul>
        </section>
      )}

      <section className="ideas" aria-labelledby="k-h">
        <h2 className="l-h" id="k-h">Key ideas</h2>
        {children}
      </section>
    </>
  );
}
