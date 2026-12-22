"use client";
import "@/styles/screens/celebrate.css";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon, typeIcon } from "@/components/icons";
import { CourseMap } from "@/components/map/CourseMap";
import { useCourse } from "@/components/providers";
import { useCourseView } from "@/lib/store/hooks";
import type { CourseMeta } from "@/lib/content/schema";
import { confetti } from "./Confetti";
import { dismissCelebration, type Celebration } from "./bus";

const NS = "http://www.w3.org/2000/svg";
const mk = (tag: string, attrs: Record<string, string | number>) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  return e;
};
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const center = (el: Element) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
const BURST = 1200;

/** Annotate the compact map for the punch sequence: the leg draws to the control, the control punches,
    the halo moves on. A port of the script in design/screens/celebrate-milestone.html. Returns the control element. */
function annotatePunch(svg: SVGSVGElement, si: number, count: number): SVGCircleElement | null {
  const legs: Element[][] = [], ticks: Element[][] = [];
  let li = -1, prevLeg = false;
  for (const el of [...svg.children]) {
    const isLeg = el.matches("path.leg");
    if (isLeg) { if (!prevLeg) { li++; legs[li] = []; ticks[li] = []; } legs[li].push(el); }
    else if (li >= 0 && el.matches(".tick, .here, .here-ring, .label") && !el.matches("polygon")) ticks[li].push(el);
    prevLeg = isLeg;
  }
  const leg = legs[si]?.[0] as SVGPathElement | undefined;
  const ctl = svg.querySelectorAll<SVGCircleElement>("circle.control")[si];
  if (!leg || !ctl) return null;
  const [x1, y1, x2, y2] = leg.getAttribute("d")!.match(/-?[\d.]+/g)!.map(Number);
  // faint remainder beneath, then the solid leg draws over it from (n-2)/n to the control
  const under = leg.cloneNode() as Element; under.setAttribute("class", "leg ahead"); leg.before(under);
  leg.setAttribute("pathLength", "1"); leg.classList.add("draw");
  (leg as unknown as HTMLElement).style.setProperty("--from", (1 - Math.max(0, count - 2) / count).toFixed(4));
  const t = ticks[si];
  t[count - 2]?.classList.add("t-reveal"); t[count - 1]?.classList.add("t-on");
  // the "you are here" marker rides the line into the control
  const f = Math.max(0, count - 1) / (count + 1), px = x1 + (x2 - x1) * f, py = y1 + (y2 - y1) * f;
  const runner = mk("g", { class: "runner" }) as SVGGElement;
  runner.append(mk("circle", { class: "here-ring", cx: px, cy: py, r: 5.5 }), mk("circle", { class: "here", cx: px, cy: py, r: 2.25 }));
  runner.style.setProperty("--tx", (x2 - px) + "px"); runner.style.setProperty("--ty", (y2 - py) + "px");
  leg.after(runner);
  // the control: punch, dot, ripples, old halo
  const cx = +ctl.getAttribute("cx")!, cy = +ctl.getAttribute("cy")!, R = +ctl.getAttribute("r")!;
  ctl.classList.add("punched");
  [...svg.querySelectorAll("circle.dot")].find(d => +d.getAttribute("cx")! === cx && +d.getAttribute("cy")! === cy)?.classList.add("punch-dot");
  ctl.before(mk("circle", { class: "halo old-halo", cx, cy, r: R + 7 }));
  ctl.before(mk("circle", { class: "ripple", cx, cy, r: R }), mk("circle", { class: "ripple", cx, cy, r: R }));
  svg.append(runner); // keep the runner above the control it travels into
  // the next section becomes current after the punch
  svg.querySelector("circle.halo:not(.old-halo)")?.classList.add("late");
  ticks[si + 1]?.filter(e => e.matches(".here, .here-ring, .label")).forEach(e => e.classList.add("late"));
  return ctl;
}

function Facts({ ev, view }: { ev: Celebration; view: ReturnType<typeof useCourseView>["view"] }) {
  if (ev.kind === "section") {
    const next = view.sections[ev.sectionIndex + 1];
    const first = next && (next.lessons.find(l => !l.done) ?? next.lessons[0]);
    return (
      <dl className="facts cel-facts seq" style={{ "--dl": "1400ms" } as React.CSSProperties}>
        {next && <div><dt>Next up</dt><dd><span className="ctl-chip">{ev.sectionIndex + 2}</span>Section {ev.sectionIndex + 2} · {next.title}</dd></div>}
        {first && <div><dt>First lesson</dt><dd><Icon name={typeIcon[first.type]} className="ic-sm" />{first.title}</dd></div>}
        <div><dt>Course</dt><dd><span className="num">{view.done} of {view.total}</span>lessons</dd></div>
      </dl>
    );
  }
  const next = view.next;
  return (
    <dl className="facts cel-facts seq" style={{ "--dl": "900ms" } as React.CSSProperties}>
      {next && <div><dt>Next up</dt><dd><Icon name={typeIcon[next.type]} className="ic-sm" />{next.title}</dd></div>}
      {view.currentSection && <div><dt>Section</dt><dd><span className="ctl-chip">{view.currentSection.index + 1}</span>{view.currentSection.title}</dd></div>}
      <div><dt>To go</dt><dd><span className="num">{view.total - view.done}</span>lessons</dd></div>
    </dl>
  );
}

export function MilestoneModal({ ev, onClosed }: { ev: Celebration; onClosed?: () => void }) {
  const course = useCourse(ev.courseId);
  if (!course) return null;
  return <Moment course={course} ev={ev} onClosed={onClosed} />;
}

function Moment({ course, ev, onClosed }: { course: CourseMeta; ev: Celebration; onClosed?: () => void }) {
  const { view } = useCourseView(course);
  const root = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const opener = useRef<Element | null>(null);
  const half = ev.kind === "halfway";

  const close = useCallback(() => {
    dismissCelebration(ev.uid);
    onClosed?.();
  }, [ev.uid, onClosed]);

  // the sequence: annotate the map, play, fire the confetti, settle
  useLayoutEffect(() => {
    const el = root.current!;
    const svg = el.querySelector<SVGSVGElement>(".cel-map svg");
    if (!svg || reducedMotion()) return;
    let ctl: SVGCircleElement | null = null;
    if (!half && ev.kind === "section" && !svg.dataset.punched) {
      svg.dataset.punched = "1";
      ctl = annotatePunch(svg, ev.sectionIndex, view.sections[ev.sectionIndex].count);
    }
    el.classList.add("play");
    const mobile = innerWidth <= 760;
    const fire = () => {
      if (half) {
        const at = svg.querySelector(".here") ?? svg;
        const p = center(at);
        confetti.burst({ ...p, count: 90, power: mobile ? 900 : 1050, angle: -90, spread: mobile ? 52 : 66, life: [1.4, 1.9] });
      } else if (ctl) {
        const p = center(ctl);
        confetti.burst({ ...p, count: 120, power: mobile ? 1050 : 1250, angle: -90, spread: mobile ? 52 : 70, life: [1.5, 2.1], variant: "milestone" });
      }
    };
    timers.current.push(window.setTimeout(fire, half ? 700 : BURST));
    // settle: drop the sequence class so the resting styles are the final frame
    timers.current.push(window.setTimeout(() => { el.classList.remove("play"); confetti.stop(); }, half ? 3000 : 3700));
    const ts = timers.current;
    return () => { ts.forEach(clearTimeout); ts.length = 0; confetti.stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // focus: into the dialog on open, back to where it was on close; Esc closes; Tab stays inside
  useEffect(() => {
    opener.current = document.activeElement;
    const primary = dialog.current?.querySelector<HTMLElement>(".btn-primary");
    primary?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (e.key !== "Tab" || !dialog.current) return;
      const f = [...dialog.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")];
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1], at = document.activeElement;
      if (!dialog.current.contains(at)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && at === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey, true);
    const back = opener.current;
    return () => {
      document.removeEventListener("keydown", onKey, true);
      if (back instanceof HTMLElement && document.contains(back)) back.focus({ preventScroll: true });
    };
  }, [close]);

  const sec = ev.kind === "section" ? view.sections[ev.sectionIndex] : null;
  const nextSec = ev.kind === "section" ? view.sections[ev.sectionIndex + 1] : null;
  // a long section title never truncates the primary action: it falls back to the section number,
  // which the Next up row above already pairs with the title
  const go = useRef<HTMLSpanElement>(null);
  const [shortGo, setShortGo] = useState(false);
  useLayoutEffect(() => {
    const el = go.current;
    if (el && !shortGo && el.scrollWidth > el.clientWidth + 1) setShortGo(true);
  }, [shortGo]);
  const nextHref = view.next ? `/courses/${course.id}/${view.next.id}` : `/courses/${course.id}`;
  const dl = (a: number, b: number) => ({ "--dl": `${half ? b : a}ms` }) as React.CSSProperties;
  const titleId = `cel-t-${ev.uid}`;

  return (
    <div ref={root} className="mile">
      <div className="scrim" onClick={close} />
      <div className="cel-wrap" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={dialog}>
        <div className={`popover cel ${half ? "half" : ""}`}>
          <span className="grabber" />
          <div className="cel-map"><CourseMap view={view} w={412} h={236} pad={30} draw={half} /></div>
          <div className="cel-body">
            <h2 id={titleId} className="seq" style={dl(1250, 560)}>{ev.kind === "section" ? `Milestone ${ev.sectionIndex + 1} reached` : "Halfway there"}</h2>
            <p className="sub seq" style={dl(1310, 620)}>
              {sec ? <>{sec.title} complete · <span className="num">{sec.count} of {sec.count}</span></> : <><span className="num">{view.done} of {view.total}</span> lessons complete</>}
            </p>
            <Facts ev={ev} view={view} />
            <div className="cel-actions seq" style={dl(1480, 980)}>
              <Link className="btn btn-lg" href={`/courses/${course.id}`} transitionTypes={["to-course"]} onClick={close}>Back to course</Link>
              <Link className="btn btn-primary btn-lg" href={nextHref} onClick={close}>
                <span className="cel-go" ref={go}>{sec && nextSec ? (shortGo ? <>Continue to section <span className="num">{nextSec.index + 1}</span></> : <>Continue to {nextSec.title}</>) : sec && !view.next ? "Go to the finish" : "Continue"}</span>
                <Icon name="arrowRight" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
