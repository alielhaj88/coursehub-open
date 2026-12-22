import { rng } from "./rng";
import type { CourseView } from "./derive";

/* Course map geometry: a straight port of layout() and contours() from design/ch.js.
   One canonical layout per course in a 400x260 base space, mapped into any frame with
   a single uniform scale, so the shape is the same at every size. */

export type Pt = { x: number; y: number };
export type MapOpts = { w: number; h: number; pad?: number };

/* Longest a leg may insist on, as a share of the short side. Above about 0.45 a 200-lesson course
   (8 sections of 25) tangles; 0.4 keeps it clean and still leaves every section up to 8 lessons
   (the design's courses) on exactly the mockup geometry. */
const MAX_LEG = 0.4;

function baseLayout(view: Pick<CourseView, "meta">, w: number, h: number, pad: number): Pt[] {
  const c = view.meta; const r = rng(c.id + "·map"); const n = c.sections.length; const pts: Pt[] = [];
  const cx = w / 2, cy = h / 2, rx = w / 2 - pad, ry = h / 2 - pad;
  const start = r() * Math.PI * 2, span = Math.PI * (1.55 + r() * 0.35), dir = r() > 0.5 ? 1 : -1;
  // angular weight per leg follows its lesson count, so long sections get long legs
  const weights = [1.2, ...c.sections.map(s => 0.6 + s.lessons.length * 0.22), 1.1];
  const wsum = weights.reduce((a, b) => a + b, 0); let acc = 0;
  for (let i = 0; i <= n + 1; i++) {
    const t = acc / wsum; acc += weights[i] || 0; const a = start + dir * span * t;
    const k = i === 0 ? 0.62 : i === n + 1 ? 0.5 : 0.72 + r() * 0.28;
    pts.push({ x: cx + Math.cos(a) * rx * k, y: cy + Math.sin(a) * ry * k });
  }
  // a leg needs room for its lesson ticks; capped so very long sections can't push the course into a tangle
  const minFor = (i: number, j: number) => (j === i + 1 && i < n ? Math.min(2 * 13 + (c.sections[i].lessons.length + 1) * 9, Math.min(w, h) * MAX_LEG) : Math.min(w, h) * 0.2);
  for (let it = 0; it < 120; it++) for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    const dx = pts[j].x - pts[i].x, dy = pts[j].y - pts[i].y, d = Math.hypot(dx, dy) || 1, min = minFor(i, j);
    if (d < min) { const m = (min - d) / 2 / d * 0.6; pts[i].x -= dx * m; pts[i].y -= dy * m; pts[j].x += dx * m; pts[j].y += dy * m; }
    pts.forEach(p => { p.x = Math.max(pad, Math.min(w - pad, p.x)); p.y = Math.max(pad, Math.min(h - pad, p.y)); });
  }
  return pts;
}

/** Terrain contour rings for the course, as SVG path data. */
export function contourPaths(id: string, w: number, h: number): string[] {
  const r = rng(id + "·terrain"); const out: string[] = [];
  const hills = 2 + Math.floor(r() * 2);
  for (let k = 0; k < hills; k++) {
    const hx = w * (0.15 + r() * 0.7), hy = h * (0.15 + r() * 0.7), base = Math.min(w, h) * (0.12 + r() * 0.08);
    const p1 = r() * 6.28, p2 = r() * 6.28, rings = 3 + Math.floor(r() * 3);
    for (let ring = 1; ring <= rings; ring++) {
      let d = ""; const R = base * ring * 0.62;
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const rr = R * (1 + 0.16 * Math.sin(2 * a + p1) + 0.09 * Math.sin(3 * a + p2 + ring * 0.3));
        d += (i ? "L" : "M") + (hx + Math.cos(a) * rr * 1.25).toFixed(1) + " " + (hy + Math.sin(a) * rr).toFixed(1);
      }
      out.push(d + "Z");
    }
  }
  return out;
}

const BW = 400, BH = 260, BP = 34;

/* The most a course may grow past the base scale to fill its frame, so a two-point course doesn't stretch edge to edge. */
const MAX_FIT = 1.4;

/** Points are [section 1..n, finish] in the w x h frame: section i's lessons lie between point i and the next one.
    baseLayout() is the mockup's [start, control 1..n, finish], whose legs are already sized by section; the start is
    now section 1, the last control is the finish, and the mockup's own finish (which had no lessons before it) goes.
    Depends only on the course meta and the frame, never on progress. */
export function mapGeometry(view: Pick<CourseView, "meta">, o: MapOpts) {
  const pad = o.pad ?? 34;
  const base = baseLayout(view, BW, BH, BP).slice(0, -1);
  const xs = base.map(p => p.x), ys = base.map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  // one scale, so the shape never distorts; the course is centred and fills the frame up to MAX_FIT
  const k = Math.min(
    (o.w - 2 * pad) / Math.max(1, x1 - x0), (o.h - 2 * pad) / Math.max(1, y1 - y0),
    MAX_FIT * Math.min((o.w - 2 * pad) / (BW - 2 * BP), (o.h - 2 * pad) / (BH - 2 * BP)),
  );
  const points = base.map(p => ({ x: o.w / 2 + (p.x - (x0 + x1) / 2) * k, y: o.h / 2 + (p.y - (y0 + y1) / 2) * k }));
  return { points, contours: contourPaths(view.meta.id, o.w, o.h) };
}
