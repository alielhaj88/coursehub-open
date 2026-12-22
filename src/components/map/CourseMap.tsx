"use client";

import { useEffect, useId, useMemo, useState, type CSSProperties, type ReactElement } from "react";
import type { CourseView } from "@/lib/domain/derive";
import { mapGeometry } from "@/lib/domain/map-layout";

/* SVG renderer for the course map. Each number marks where its section starts, and the lessons of that section are
   the steps to the next number (or the finish), so the marker sits between the same two numbers as in the syllabus. */

type Props = {
  view: CourseView; w: number; h: number; pad?: number; radius?: number;
  numerals?: boolean; ticks?: boolean; terrain?: boolean; showHere?: boolean; hereLabel?: string;
  /** Draw the finish as reached even before the course is complete (certificate previews). */
  complete?: boolean;
  className?: string;
  /** Animate the course line once on mount, from the start triangle to the finish.
      Read at mount only, so it must render the same on server and client. */
  draw?: boolean;
  /** Draw-in timing in ms: when the line starts and how long the whole line takes (library.html staggers its tiles). */
  drawDelay?: number; drawDuration?: number;
};

// default draw-in timing from design/screens/course.html
const DRAW_START = 120, DRAW_TOTAL = 1400;
/** From a ring's edge to the centre of its numeral. */
export const NUMERAL_GAP = 14;
// every emitted coordinate is rounded: V8 and JavaScriptCore can differ in the last float digits,
// which would make server and client markup disagree on hydration
const f = (v: number) => +v.toFixed(2);
const timing = (t: number, d?: number) => ({ "--t": `${Math.round(t)}ms`, ...(d !== undefined ? { "--d": `${Math.round(d)}ms` } : {}) }) as CSSProperties;

export function CourseMap({
  view, w, h, pad = 34, radius = 13, numerals = true, ticks = true, terrain = true,
  showHere = view.started && !view.complete, hereLabel, complete: forceComplete, className, draw = false,
  drawDelay = DRAW_START, drawDuration = DRAW_TOTAL,
}: Props) {
  const R = radius;
  const complete = forceComplete || view.complete;
  const clipId = "clip-" + useId().replace(/[^\w-]/g, "");
  const [drawing, setDrawing] = useState(draw);

  const meta = view.meta;
  const { points: pts, contours } = useMemo(() => mapGeometry({ meta }, { w, h, pad }), [meta, w, h, pad]);
  const n = view.sections.length;
  const els: ReactElement[] = [];

  // legs, trimmed to the marks at each end: leg i runs from section i's mark to the next section's (or the finish)
  const S = R + 4; // the start triangle's radius, a little larger so it looks the size of the rings
  const trim = (a: { x: number; y: number }, b: { x: number; y: number }, ra: number, rb: number) => {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    return { x1: a.x + dx / d * ra, y1: a.y + dy / d * ra, x2: b.x - dx / d * rb, y2: b.y - dy / d * rb };
  };
  const legs = view.sections.map((_, i) => trim(pts[i], pts[i + 1], i === 0 ? S : R, i === n - 1 ? R + 3 : R));
  const line = (x1: number, y1: number, x2: number, y2: number) => `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`;
  const ccx = pts.reduce((a, p) => a + p.x, 0) / pts.length, ccy = pts.reduce((a, p) => a + p.y, 0) / pts.length;

  // draw-in schedule (only used while drawing)
  const legLen = (x1: number, y1: number, x2: number, y2: number) => Math.hypot(x2 - x1, y2 - y1);
  // a split current leg has the same total length as the unsplit one
  const totalLen = legs.reduce((a, l) => a + legLen(l.x1, l.y1, l.x2, l.y2), 0) || 1;
  const clock = { t0: drawDelay, legEnd: drawDelay, hereAt: drawDelay + drawDuration * 0.6, end: 0 };
  const legStyle = (len: number) => {
    if (!drawing) return undefined;
    const d = (len / totalLen) * drawDuration; const s = timing(clock.t0, d);
    clock.t0 += d; clock.legEnd = clock.t0; clock.end = Math.max(clock.end, clock.t0);
    return s;
  };
  const fadeStyle = () => (drawing ? timing(clock.legEnd - 60) : undefined);

  // each finished lesson moves you one step along the leg; with none done you stand on the section's own mark
  let here: { x: number; y: number; nx: number; ny: number } | null = null;
  legs.forEach(({ x1, y1, x2, y2 }, i) => {
    const sec = view.sections[i], current = sec.state === "current";
    const k = current ? sec.doneCount / sec.count : 0, len = legLen(x1, y1, x2, y2) || 1;
    const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
    const mx = x1 + (x2 - x1) * k, my = y1 + (y2 - y1) * k;
    if (current && showHere) clock.hereAt = clock.t0 + (k * len / totalLen) * drawDuration;
    if (k > 0) {
      els.push(<path key={`leg-${i}-a`} data-leg={i} className="leg" d={line(x1, y1, mx, my)} pathLength={drawing ? 1 : undefined} style={legStyle(len * k)} />);
      if (showHere) {
        // the label sits on the outside of the course
        const side = -uy * (mx - ccx) + ux * (my - ccy) < 0 ? -1 : 1;
        here = { x: mx, y: my, nx: -uy * side, ny: ux * side };
      }
    }
    els.push(<path key={`leg-${i}`} data-leg={i} className={`leg ${sec.state === "done" ? "" : "ahead"}`} d={line(mx, my, x2, y2)} pathLength={drawing ? 1 : undefined} style={legStyle(len * (1 - k))} />);
    // a tick where each lesson ends; the last one ends at the next mark
    if (ticks) for (let t = 1; t < sec.count; t++) {
      if (here && t === sec.doneCount && current) continue; // the marker stands here
      const px = x1 + (x2 - x1) * t / sec.count, py = y1 + (y2 - y1) * t / sec.count;
      const on = current ? t <= sec.doneCount : sec.lessons[t - 1].done;
      els.push(<path key={`tick-${i}-${t}`} className={`tick ${on ? "" : "ahead"}`} d={line(px + uy * 4, py - ux * 4, px - uy * 4, py + ux * 4)} style={fadeStyle()} />);
    }
  });

  // the glow is always where you are: on a section's mark when you have just reached it, on the marker after that
  const halo = (r: number) => <circle className="halo" r={r} style={drawing ? timing(clock.hereAt) : undefined} />;
  if (showHere && drawing) clock.end = Math.max(clock.end, clock.hereAt + 360);

  // section marks: the start triangle is section 1, the rest are rings
  view.sections.forEach((sec, i) => {
    const p = pts[i], st = sec.state, atMark = st === "current" && showHere && sec.doneCount === 0;
    if (atMark) els.push(<g key="at" className="at" transform={`translate(${f(p.x)} ${f(p.y)})`}>{halo(R + 9)}</g>);
    const cls = `control ${st === "done" ? "" : st}`;
    if (i === 0) {
      const ang = Math.atan2(pts[1].y - p.y, pts[1].x - p.x);
      const tri = [0, 1, 2].map(k => { const t = ang + k * 2.0944; return `${(p.x + Math.cos(t) * S).toFixed(1)},${(p.y + Math.sin(t) * S).toFixed(1)}`; }).join(" ");
      els.push(<polygon key="control-0" data-s={0} className={`${cls} start`} points={tri} />);
    } else els.push(<circle key={`control-${i}`} data-s={i} className={cls} cx={f(p.x)} cy={f(p.y)} r={f(R)} />);
    if (st === "done") els.push(<circle key={`dot-${i}`} data-s={i} className="dot" cx={f(p.x)} cy={f(p.y)} r={f(R * 0.33)} />);
    if (numerals) {
      const dx = p.x - ccx, dy = p.y - ccy, d = Math.hypot(dx, dy) || 1, off = R + (atMark ? 20 : NUMERAL_GAP);
      els.push(<text key={`num-${i}`} data-s={i} className={`numeral ${st === "ahead" ? "ahead" : ""}`} x={(p.x + dx / d * off).toFixed(1)} y={(p.y + dy / d * off + 5).toFixed(1)} textAnchor="middle">{i + 1}</text>);
    }
  });

  // finish double circle
  {
    const p = pts[n], cls = `finish ${complete ? "" : "ahead"}`;
    els.push(<circle key="finish-in" className={cls} cx={f(p.x)} cy={f(p.y)} r={f(R - 3)} />);
    els.push(<circle key="finish-out" className={cls} cx={f(p.x)} cy={f(p.y)} r={f(R + 3)} />);
    if (complete) els.push(<circle key="finish-dot" className="dot" cx={f(p.x)} cy={f(p.y)} r={f(R * 0.28)} />);
  }

  // the "you are here" marker, on top of everything it passes
  if (here) {
    const { x, y, nx, ny } = here as { x: number; y: number; nx: number; ny: number };
    const fade = drawing ? timing(clock.hereAt - 60) : undefined;
    els.push(
      <g key="mark" className="mark" transform={`translate(${f(x)} ${f(y)})`}>
        {halo(Math.min(12, R - 1))}
        <circle className="here-ring" r={5.5} style={fade} /><circle className="here" r={2.25} style={fade} />
        {hereLabel && <text className="label" x={f(nx * 17)} y={f(ny * 17 + 3.5)} textAnchor={nx > 0.4 ? "start" : nx < -0.4 ? "end" : "middle"} style={fade}>{hereLabel}</text>}
      </g>,
    );
  }

  // the draw-in plays once: drop the class when it has finished so later updates render still.
  // If progress changes mid-draw, the changed elements mount with fresh animations, so the timer restarts.
  const drawEnd = clock.end, done = view.done;
  useEffect(() => {
    if (!drawing) return;
    const id = setTimeout(() => setDrawing(false), drawEnd + 100);
    return () => clearTimeout(id);
  }, [drawing, done, drawEnd]);

  return (
    <svg
      className={["map", drawing ? "draw" : "", className ?? ""].filter(Boolean).join(" ")}
      viewBox={`0 0 ${w} ${h}`} role="img"
      aria-label={`${view.meta.title} course map: ${view.done} of ${view.total} lessons`}
    >
      {terrain && (
        <>
          <defs><clipPath id={clipId}><rect x={0} y={0} width={w} height={h} rx={6} /></clipPath></defs>
          <g clipPath={`url(#${clipId})`}>{contours.map((d, i) => <path key={i} className="contour" d={d} />)}</g>
        </>
      )}
      {els}
    </svg>
  );
}
