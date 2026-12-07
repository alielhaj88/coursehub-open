"use client";

import { useEffect, useId, useMemo, useState, type CSSProperties, type ReactElement } from "react";
import type { CourseView } from "@/lib/domain/derive";
import { mapGeometry } from "@/lib/domain/map-layout";

/* SVG renderer for the course map: a port of the drawing half of courseMap() in design/ch.js.
   Class names match ch.js so the `.map` rules in app.css apply unchanged. */

type Props = {
  view: CourseView; w: number; h: number; pad?: number; radius?: number;
  numerals?: boolean; ticks?: boolean; terrain?: boolean; showHere?: boolean; hereLabel?: string;
  /** Draw the finish as reached even before the course is complete (certificate previews). */
  complete?: boolean;
  className?: string;
  /** Animate the course line once on mount, from the start triangle to the here marker.
      Read at mount only, so it must render the same on server and client. */
  draw?: boolean;
  /** Draw-in timing in ms: when the line starts and how long the whole line takes (library.html staggers its tiles). */
  drawDelay?: number; drawDuration?: number;
};

// default draw-in timing from design/screens/course.html
const DRAW_START = 120, DRAW_TOTAL = 1400;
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

  // draw-in schedule (only used while drawing)
  const legLen = (x1: number, y1: number, x2: number, y2: number) => Math.hypot(x2 - x1, y2 - y1);
  const legs: { x1: number; y1: number; x2: number; y2: number }[] = [];
  const trim = (a: { x: number; y: number }, b: { x: number; y: number }, ra: number, rb: number) => {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    return [a.x + dx / d * ra, a.y + dy / d * ra, b.x - dx / d * rb, b.y - dy / d * rb] as const;
  };
  for (let i = 0; i <= n; i++) {
    const [x1, y1, x2, y2] = trim(pts[i], pts[i + 1], i === 0 ? R + 2 : R, i === n ? R + 4 : R);
    legs.push({ x1, y1, x2, y2 });
  }
  // a split current leg has the same total length as the unsplit one
  const totalLen = legs.reduce((a, l) => a + legLen(l.x1, l.y1, l.x2, l.y2), 0) || 1;
  const clock = { t0: drawDelay, legEnd: 0, hereAt: drawDelay + drawDuration * 0.6, end: 0 };
  const legStyle = (len: number, final = false) => {
    if (!drawing) return undefined;
    const d = (len / totalLen) * drawDuration; const s = final ? timing(clock.t0) : timing(clock.t0, d);
    clock.t0 += d; clock.legEnd = clock.t0; clock.end = Math.max(clock.end, final ? clock.t0 + 240 : clock.t0);
    return s;
  };
  const fadeStyle = () => (drawing ? timing(clock.legEnd - 60) : undefined);

  // legs
  for (let i = 0; i <= n; i++) {
    const { x1, y1, x2, y2 } = legs[i];
    if (i === n) {
      els.push(<path key={`leg-${i}`} className={`leg final ${complete ? "" : "ahead"}`} d={`M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`} style={legStyle(legLen(x1, y1, x2, y2), true)} />);
      continue;
    }
    const sec = view.sections[i];
    if (sec.state === "current") {
      const k = sec.doneCount / sec.count; const mx = x1 + (x2 - x1) * k, my = y1 + (y2 - y1) * k;
      els.push(<path key={`leg-${i}-a`} className="leg" d={`M${f(x1)} ${f(y1)}L${f(mx)} ${f(my)}`} pathLength={drawing ? 1 : undefined} style={legStyle(legLen(x1, y1, mx, my))} />);
      els.push(<path key={`leg-${i}-b`} className="leg ahead" d={`M${f(mx)} ${f(my)}L${f(x2)} ${f(y2)}`} pathLength={drawing ? 1 : undefined} style={legStyle(legLen(mx, my, x2, y2))} />);
    } else {
      els.push(<path key={`leg-${i}`} className={`leg ${sec.state === "ahead" ? "ahead" : ""}`} d={`M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`} pathLength={drawing ? 1 : undefined} style={legStyle(legLen(x1, y1, x2, y2))} />);
    }
    // lesson ticks, with the here marker at the first lesson not yet done
    if (ticks) {
      const ux = x2 - x1, uy = y2 - y1, len = Math.hypot(ux, uy), nx = -uy / len * 4, ny = ux / len * 4;
      const hereT = sec.state === "current" && showHere ? sec.lessons.findIndex(l => !l.done) : -1;
      for (let t = 0; t < sec.count; t++) {
        const k = (t + 1) / (sec.count + 1); const px = x1 + ux * k, py = y1 + uy * k;
        if (t === hereT) {
          if (drawing) clock.hereAt = clock.legEnd;
          els.push(<circle key={`ring-${i}`} className="here-ring" cx={f(px)} cy={f(py)} r={5.5} style={fadeStyle()} />);
          els.push(<circle key={`here-${i}`} className="here" cx={f(px)} cy={f(py)} r={2.25} style={fadeStyle()} />);
          if (hereLabel) {
            const lx = px + nx * 3.2, ly = py + ny * 3.2;
            els.push(<text key={`label-${i}`} className="label" x={f(lx)} y={f(ly + 3)} textAnchor="middle" style={fadeStyle()}>{hereLabel}</text>);
          }
          continue;
        }
        els.push(<path key={`tick-${i}-${t}`} className={`tick ${sec.lessons[t].done ? "" : "ahead"}`} d={`M${f(px - nx)} ${f(py - ny)}L${f(px + nx)} ${f(py + ny)}`} style={fadeStyle()} />);
      }
    }
  }

  // start triangle
  {
    const a = pts[0], b = pts[1], ang = Math.atan2(b.y - a.y, b.x - a.x), S = R + 2;
    const tri = [0, 1, 2].map(k => { const t = ang + k * 2.094; return `${(a.x + Math.cos(t) * S).toFixed(1)},${(a.y + Math.sin(t) * S).toFixed(1)}`; }).join(" ");
    els.push(<polygon key="start" className="start" points={tri} />);
  }

  // controls
  const ccx = pts.reduce((a, p) => a + p.x, 0) / pts.length, ccy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
  const showHalo = view.started || showHere;
  for (let i = 1; i <= n; i++) {
    const p = pts[i], st = view.sections[i - 1].state;
    if (st === "current" && showHalo) {
      els.push(<circle key={`halo-${i}`} className="halo" cx={f(p.x)} cy={f(p.y)} r={f(R + 7)} style={drawing ? timing(clock.hereAt) : undefined} />);
      if (drawing) clock.end = Math.max(clock.end, clock.hereAt + 360);
    }
    els.push(<circle key={`control-${i}`} className={`control ${st === "ahead" ? "ahead" : ""} ${st === "current" ? "current" : ""}`} cx={f(p.x)} cy={f(p.y)} r={f(R)} />);
    if (st === "done") els.push(<circle key={`dot-${i}`} className="dot" cx={f(p.x)} cy={f(p.y)} r={f(R * 0.33)} />);
    if (numerals) {
      const dx = p.x - ccx, dy = p.y - ccy, d = Math.hypot(dx, dy) || 1, off = R + 12;
      els.push(<text key={`num-${i}`} className={`numeral ${st === "ahead" ? "ahead" : ""}`} x={(p.x + dx / d * off).toFixed(1)} y={(p.y + dy / d * off + 5).toFixed(1)} textAnchor="middle">{i}</text>);
    }
  }

  // finish double circle
  {
    const p = pts[n + 1], cls = `finish ${complete ? "" : "ahead"}`;
    els.push(<circle key="finish-in" className={cls} cx={f(p.x)} cy={f(p.y)} r={f(R - 3)} />);
    els.push(<circle key="finish-out" className={cls} cx={f(p.x)} cy={f(p.y)} r={f(R + 3)} />);
    if (complete) els.push(<circle key="finish-dot" className="dot" cx={f(p.x)} cy={f(p.y)} r={f(R * 0.28)} />);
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
