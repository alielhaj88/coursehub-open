"use client";
import "@/styles/screens/cert.css";
import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { LogoMark } from "@/components/logo";
import { CourseMap, NUMERAL_GAP } from "@/components/map/CourseMap";
import { mapGeometry, type Pt } from "@/lib/domain/map-layout";
import { fmtDate, fmtMonthYear } from "@/lib/domain/format";
import { FMT, maskedCredential, type CertData, type Fmt } from "./formats";
import { Seal } from "./Seal";

/* Certificate A, "Engineered" (design/screens/cert-engineered.html): sheet(fmt) and chrome() as React.
   Each format is its own composition at true pixel size; scale it with CertThumb or capture it with export.ts. */

const MAP_W = 440, MAP_H = 290;
const f = (v: number) => +v.toFixed(2);

/* ---------- sheet chrome: hairline frame, crop + registration marks, ruler ticks ---------- */
function Chrome({ W, H, m }: { W: number; H: number; m: number }) {
  const a = Math.round(m * 0.2), b = Math.round(m * 0.72), r = m * 0.13;
  const crops = ([[m, m, -1, -1], [W - m, m, 1, -1], [m, H - m, -1, 1], [W - m, H - m, 1, 1]] as const)
    .map(([x, y, dx, dy]) => `M${x + dx * a} ${y - 0.5}H${x + dx * b}M${x - 0.5} ${y + dy * a}V${y + dy * b}`).join("");
  const regs = [[m / 2, H / 2], [W - m / 2, H / 2], [W / 2, m / 2], [W / 2, H - m / 2]];
  // ruler ticks, merged into one path per weight (the mockup draws one path per tick)
  let tk = "", tk2 = "";
  const add = (k: boolean, d: string) => (k ? (tk2 += d) : (tk += d));
  for (let x = m + 10; x < W - m; x += 10) {
    const k = (x - m) % 100 === 0, h = k ? 9 : (x - m) % 50 === 0 ? 6 : 3;
    add(k, `M${x - 0.5} ${m}V${m + h}M${x - 0.5} ${H - m}V${H - m - h}`);
  }
  for (let y = m + 10; y < H - m; y += 10) {
    const k = (y - m) % 100 === 0, h = k ? 9 : (y - m) % 50 === 0 ? 6 : 3;
    add(k, `M${m} ${y - 0.5}H${m + h}M${W - m} ${y - 0.5}H${W - m - h}`);
  }
  return (
    <svg className="e-chrome" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true">
      <rect className="fr" x={m - 0.5} y={m - 0.5} width={W - 2 * m + 1} height={H - 2 * m + 1} />
      <path className="mk" d={crops} />
      {regs.map(([x, y], i) => (
        <g className="mk" key={i}>
          <circle cx={x} cy={y} r={f(r)} />
          <path d={`M${f(x - r * 2)} ${y}H${f(x + r * 2)}M${x} ${f(y - r * 2)}V${f(y + r * 2)}`} />
        </g>
      ))}
      <path className="tk" d={tk} />
      <path className="tk2" d={tk2} />
    </svg>
  );
}

/* ---------- drafting annotations over the map: start and finish callouts, overall dimension ---------- */
function Annotations({ pts, fs, dim, started, completed, dimText }: { pts: Pt[]; fs: number; dim: boolean; started: string; completed: string; dimText: string }) {
  const start = pts[0], finish = pts[pts.length - 1], ctl = pts.slice(0, -1);
  const minX = Math.min(...pts.map(p => p.x)) - 13, maxX = Math.max(...pts.map(p => p.x)) + 13, maxY = Math.max(...pts.map(p => p.y)) + 34;
  // obstacles: every section mark with its numeral, and the finish
  const cx = pts.reduce((a, q) => a + q.x, 0) / pts.length, cy = pts.reduce((a, q) => a + q.y, 0) / pts.length;
  const obstacles = [
    ...pts.map((q, i) => ({ x: q.x, y: q.y, r: i === 0 || i === pts.length - 1 ? 18 : 15 })),
    ...ctl.map(q => { const d = Math.hypot(q.x - cx, q.y - cy) || 1; return { x: q.x + (q.x - cx) / d * (13 + NUMERAL_GAP), y: q.y + (q.y - cy) / d * (13 + NUMERAL_GAP), r: 9 }; }),
  ];
  type Box = { x0: number; x1: number; y0: number; y1: number };
  const taken: Box[] = [];
  // the mockup draws both callouts up and outward; a callout that would sit on a control flips side or goes below
  const place = (p: Pt, label: string, k: string, pref: number) => {
    const w = (k.length + 1 + label.length) * fs * 0.66;
    const options = [[pref, -1], [-pref, -1], [pref, 1], [-pref, 1]].map(([dx, dy]) => {
      const r = 17, sx = p.x + dx * r * 0.62, sy = p.y + dy * r * 0.78, ex = p.x + dx * 24, ey = p.y + dy * 32, tx = ex + dx * (dx < 0 ? 30 : 14);
      const t0 = tx + dx * 3, box: Box = { x0: Math.min(t0, t0 + dx * w) - 2, x1: Math.max(t0, t0 + dx * w) + 2, y0: ey - fs, y1: ey + fs * 0.6 };
      const line: Box = { x0: Math.min(ex, tx), x1: Math.max(ex, tx), y0: ey - 1, y1: ey + 1 };
      const hit = (b: Box) => obstacles.filter(o => o.x + o.r > b.x0 && o.x - o.r < b.x1 && o.y + o.r > b.y0 && o.y - o.r < b.y1).length
        + taken.filter(t => t.x0 < b.x1 && t.x1 > b.x0 && t.y0 < b.y1 && t.y1 > b.y0).length;
      const out = box.x0 < -24 || box.x1 > MAP_W + 24 || box.y0 < -6 || box.y1 > MAP_H - 12 ? 1 : 0;
      return { dx, sx, sy, ex, ey, tx, box, cost: hit(box) * 2 + hit(line) + out * 3 };
    });
    const c = options.reduce((m, o) => (o.cost < m.cost ? o : m), options[0]);
    taken.push(c.box);
    return (
      <g key={k}>
        <path className="an-l" d={`M${f(c.sx)} ${f(c.sy)}L${f(c.ex)} ${f(c.ey)}H${f(c.tx)}`} />
        <circle className="an-d" cx={f(c.sx)} cy={f(c.sy)} r={1.1} />
        <text className="an-t" x={f(c.tx + c.dx * 3)} y={f(c.ey + fs * 0.34)} fontSize={fs} textAnchor={c.dx < 0 ? "end" : "start"}>
          <tspan className="k">{k}</tspan>{" "}{label}
        </text>
      </g>
    );
  };
  const sDir = start.x < finish.x ? -1 : 1;
  let dimEl: ReactNode = null;
  if (dim) {
    const low = ctl.reduce((m, p) => (p.y > m.y ? p : m), ctl[0]);
    const y = Math.min(MAP_H - 3, maxY + 22), tw = Math.round(fs * 0.59 * dimText.length), t0 = minX + 14, gx = low.x;
    // the line breaks around the lowest control's numeral when it falls on the line
    const ny = low.y + (low.y - cy) / (Math.hypot(low.x - cx, low.y - cy) || 1) * (13 + NUMERAL_GAP);
    const gap = Math.abs(ny - y) < 11 && gx - 9 > t0 + tw + 4 && gx + 9 < maxX;
    const d = `M${f(minX)} ${y - 5}V${y + 5}M${f(maxX)} ${y - 5}V${y + 5}M${f(minX)} ${y}H${f(t0 - 4)}`
      + (gap ? `M${f(t0 + tw + 4)} ${y}H${f(gx - 9)}M${f(gx + 9)} ${y}H${f(maxX)}` : `M${f(t0 + tw + 4)} ${y}H${f(maxX)}`)
      + `M${f(minX + 5)} ${y - 2.2}L${f(minX)} ${y}L${f(minX + 5)} ${y + 2.2}M${f(maxX - 5)} ${y - 2.2}L${f(maxX)} ${y}L${f(maxX - 5)} ${y + 2.2}`;
    dimEl = (
      <>
        <path className="dim" d={d} />
        <text className="dim-t" x={f(t0)} y={f(y + fs * 0.34)} fontSize={f(fs * 0.92)} textLength={tw} lengthAdjust="spacingAndGlyphs">{dimText}</text>
      </>
    );
  }
  return (
    <g className="anno">
      {place(start, started, "START", sDir)}
      {place(finish, completed, "FINISH", -sDir)}
      {dimEl}
    </g>
  );
}

/** The recipient's name, shrunk to fit its column when it is long (the mockup's name never wraps). */
function Name({ children }: { children: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let live = true;
    const fit = () => {
      if (!live) return;
      el.style.fontSize = "";
      const over = el.scrollWidth / Math.max(1, el.clientWidth);
      if (over > 1) el.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(el).fontSize) / over)}px`;
    };
    fit();
    document.fonts?.ready.then(fit);
    return () => { live = false; };
  }, [children]);
  return <h2 ref={ref} className="e-name">{children}</h2>;
}

/** The one authored moment: the course line is drafted onto the sheet (the mockup's draft()). */
function useDraft(ref: React.RefObject<HTMLElement | null>, on: boolean) {
  useLayoutEffect(() => {
    const svg = ref.current?.querySelector<SVGSVGElement>(".e-map .map:not(.e-anno)");
    if (!on || !svg || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ease = "cubic-bezier(0.65, 0, 0.35, 1)", spring = "cubic-bezier(0.34, 1.56, 0.64, 1)";
    const anims: Animation[] = [];
    const kids = [...svg.children] as SVGGraphicsElement[];
    const fade = (el: Element, d: number, dur = 260) => anims.push(el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur, delay: d, fill: "backwards", easing: "ease-out" }));
    const pop = (el: SVGElement, d: number) => {
      el.style.transformBox = "fill-box"; el.style.transformOrigin = "center";
      anims.push(el.animate([{ transform: "scale(.2)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 420, delay: d, fill: "backwards", easing: spring }));
    };
    const legDur = 240; let t = 380;
    const legEnds: number[] = [];
    for (const k of kids) {
      if (k.classList.contains("leg")) {
        const L = (k as SVGGeometryElement).getTotalLength();
        k.style.strokeDasharray = String(L);
        anims.push(k.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: legDur, delay: t, fill: "backwards", easing: ease }));
        legEnds.push(t + legDur); t += legDur + 60;
      } else if (k.classList.contains("tick")) fade(k, t - 220, 180);
    }
    const last = legEnds[legEnds.length - 1] ?? t;
    // a section's mark appears as the line reaches it; the first is there before the line sets off
    const at = (i: number) => (i ? legEnds[i - 1] ?? last : 240);
    kids.filter(k => k.classList.contains("control")).forEach((el, i) => pop(el, at(i) - 40));
    kids.filter(k => k.classList.contains("numeral")).forEach((el, i) => fade(el, at(i) + 40, 300));
    kids.filter(k => k.classList.contains("dot")).forEach((el, i) => pop(el, at(i) + 80));
    kids.filter(k => k.classList.contains("finish")).forEach(el => pop(el, last - 40));
    const anno = ref.current?.querySelector(".e-map .anno");
    if (anno) fade(anno, last + 200, 500);
    return () => { for (const a of anims) a.cancel(); };
  }, [ref, on]);
}

type Props = { fmt: Fmt; data: CertData; locked?: boolean; draw?: boolean; className?: string };

export function CertificateA({ fmt, data, locked = false, draw = false, className }: Props) {
  const F = FMT[fmt];
  const root = useRef<HTMLDivElement>(null);
  useDraft(root, draw && !locked);

  const meta = data.view.meta;
  const pts = useMemo(() => mapGeometry({ meta }, { w: MAP_W, h: MAP_H }).points, [meta]);
  const id = locked ? maskedCredential(data.code) : data.credentialId;
  const nSec = data.sections.length, nLes = data.lessons;
  const completed = locked || !data.completedAt ? "—" : fmtDate(data.completedAt);
  const started = data.startedAt ? fmtMonthYear(data.startedAt) : "—";
  const counts = meta.sections.map(s => s.lessons.length);

  const map = (fs: number, dim = true) => (
    <figure className="e-map">
      <CourseMap view={data.view} w={MAP_W} h={MAP_H} complete={!locked} />
      {/* drafting annotations: a second layer in the map's coordinates */}
      <svg className="map e-anno" viewBox={`0 0 ${MAP_W} ${MAP_H}`} aria-hidden="true">
        <Annotations pts={pts} fs={fs} dim={dim} started={started.toUpperCase()} completed={completed.toUpperCase()} dimText={`${nLes} LESSONS · ${nSec} SECTIONS`} />
      </svg>
    </figure>
  );
  const header = (s: number) => (
    <header className="e-hd">
      <div className="e-brand"><LogoMark size={s} className="e-mark" /><b>CourseHub</b><i /><span>Certificate of completion</span></div>
      <div className="e-hd-r">{data.serial != null && <span className="no">No. {String(data.serial).padStart(3, "0")}</span>}<span>{id}</span></div>
    </header>
  );
  const cell = (l: string, v: ReactNode, num: boolean, cls = "") => (
    <div className={cls || undefined}><span className="l">{l}</span><span className={num ? "v num" : "v"}>{v}</span></div>
  );
  const copy = (extra?: ReactNode) => (
    <div className="e-copy">
      <Name>{data.recipientName}</Name>
      <p className="e-has">completed</p>
      <p className="e-course">{data.courseTitle}</p>
      {extra}
    </div>
  );
  const facts = (story = false) => (
    <div className="tb">
      {cell("Sections", nSec, true, story ? "" : "b0")}
      {cell("Lessons", nLes, true, story ? "r0" : "b0")}
      {cell("Completed", completed, !locked, "b0")}
      {cell("Credential ID", id, true, "b0 r0")}
    </div>
  );

  let body: ReactNode;
  if (fmt === "a4") {
    body = (
      <>
        {header(22)}
        <div className="e-body">
          {copy(<p className="e-desc">{data.courseSubtitle} <span className="num">{nLes}</span> lessons across <span className="num">{nSec}</span> sections, every section complete.</p>)}
          {map(7.2)}
        </div>
        <div className="tb">
          {cell("Course", data.courseTitle, false)}
          {cell("Sections", nSec, true)}
          {cell("Lessons", nLes, true)}
          {cell("Started", started, !!data.startedAt)}
          {cell("Completed", completed, !locked)}
          {cell("Credential ID", id, true, "r0")}
          <div className="tall b0" style={{ gridColumn: "span 3" }}>
            <span className="l">Sections</span>
            <ol>{data.sections.map((t, i) => <li key={i}><span className="ctl num">{i + 1}</span>{t}</li>)}</ol>
          </div>
          <div className="tall b0" style={{ gridColumn: "span 2" }}>
            <span className="l">Recipient</span><span className="v">{data.recipientName}</span><span className="s">Self-signed on completion</span>
          </div>
          <div className="tall b0 r0 iss">
            <div><span className="l">Issued by</span><span className="v"><LogoMark size={18} className="e-mark" />CourseHub</span><span className="s">Personal course record</span></div>
            <Seal size={82} counts={counts} />
          </div>
        </div>
      </>
    );
  } else if (fmt === "link") {
    body = (<>{header(20)}<div className="e-body">{copy()}{map(7.6, false)}</div>{facts()}</>);
  } else {
    // feed and story: map on top, name below. The story's annotations are larger so they stay above 5px on an iPhone.
    body = (<>{header(fmt === "feed" ? 24 : 26)}{map(fmt === "feed" ? 6.4 : 8)}{copy()}{facts(fmt === "story")}</>);
  }

  return (
    <div ref={root} className={["e", `e-${fmt}`, locked ? "is-locked" : "", className ?? ""].filter(Boolean).join(" ")} style={{ width: F.W, height: F.H }}>
      <div className="e-grid" style={{ inset: F.m }} />
      <Chrome W={F.W} H={F.H} m={F.m} />
      <div className="e-in" style={{ inset: F.m }}>{body}</div>
      {/* the control-numeral face is used only inside SVG, where html-to-image's font scan does not look */}
      <span className="e-fontprobe" aria-hidden="true">0</span>
    </div>
  );
}
