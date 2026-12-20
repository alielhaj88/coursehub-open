"use client";
import { useEffect, useState } from "react";
import { shortTopic } from "./Flow";

/*
 * While the planner works: a course line drawing itself between controls, and a line on what's happening.
 * The lines are a fixed sequence (the planner gives no progress), paced so they never run out before it's done.
 */

const LINES = ["Reading your answers", "Mapping out the topic", "Choosing what matters most", "Putting the ideas in order", "Placing practice where it helps", "Writing each lesson’s brief", "Checking the plan holds together"];
const LINES_REVISE = ["Reading your notes", "Reworking the plan", "Checking the plan holds together"];

export function Designing({ topic, revising, onStop }: { topic: string; revising: boolean; onStop: () => void }) {
  const lines = revising ? LINES_REVISE : LINES;
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI(n => Math.min(lines.length - 1, n + 1)), 6500);
    return () => clearInterval(t);
  }, [lines.length]);
  return (
    <section className="ct-design" aria-live="polite" aria-busy="true">
      <svg className="ct-design-map" viewBox="0 0 320 120" aria-hidden="true">
        <g className="contours"><path d="M10 92 C 80 70, 140 112, 210 84 S 300 60, 314 74" /><path d="M6 40 C 70 24, 150 58, 220 34 S 290 18, 316 30" /><path d="M20 112 C 110 100, 170 118, 260 104" /></g>
        <polyline className="leg" points="28,62 92,34 150,78 214,44 292,64" pathLength={100} />
        <path className="start" d="M28 53 35 66h-14z" />
        {[[92, 34], [150, 78], [214, 44]].map(([x, y], k) => <circle key={k} className="ctl" style={{ animationDelay: `${600 + k * 520}ms` }} cx={x} cy={y} r="9" />)}
        <circle className="fin" cx="292" cy="64" r="10" /><circle className="fin" cx="292" cy="64" r="6" />
      </svg>
      <h2>{revising ? "Updating your course plan" : `Designing your course on ${shortTopic(topic)}`}</h2>
      <p key={i} className="ct-design-line">{lines[i]}</p>
      <p className="ct-design-note">This step plans every section and lesson, so it takes a little longer than the questions did.</p>
      <button type="button" className="btn btn-ghost btn-sm" onClick={onStop}>Stop and go back</button>
    </section>
  );
}
