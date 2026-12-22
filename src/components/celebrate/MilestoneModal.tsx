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
/* When the confetti fires (ms): as the marker lands on the next number, or, with no next number, as the finished one is punched. */
const LAND = 1340, PUNCH = 480;

/** Annotate the compact map for the sequence: the section you finished gets its dot, then the marker runs the last
    step into the next number, which lights up with the confetti: you have just hit a new section. Returns where to burst, and when. */
function annotatePunch(svg: SVGSVGElement, si: number, count: number): { mark: SVGGraphicsElement; at: number } | null {
  const get = <T extends SVGElement>(q: string) => svg.querySelector<T>(q);
  const ctl = get<SVGGraphicsElement>(`.control[data-s="${si}"]`), dot = get(`.dot[data-s="${si}"]`), leg = get(`.leg[data-leg="${si}"]`);
  if (!ctl || !dot || !leg) return null;
  ctl.classList.add("punched"); dot.classList.add("punch-dot");
  const ripple = (mark: Element, cx: string, cy: string, at: number) => [0, 150].forEach(d => {
    const e = mk("circle", { class: "ripple", cx, cy, r: +dot.getAttribute("r")! / 0.33 }) as SVGCircleElement;
    e.style.setProperty("--at", `${at + d}ms`); mark.before(e);
  });
  // finished out of order, or the last section with lessons left earlier: there is no next number to run into
  const next = get<SVGGraphicsElement>(`.control.current[data-s="${si + 1}"]`);
  if (!next) {
    ripple(ctl, dot.getAttribute("cx")!, dot.getAttribute("cy")!, PUNCH);
    return { mark: ctl, at: PUNCH };
  }
  // faint remainder beneath, then the solid leg draws its last step over it
  const under = leg.cloneNode() as Element; under.setAttribute("class", "leg ahead"); leg.before(under);
  leg.setAttribute("pathLength", "1"); leg.classList.add("draw");
  leg.style.setProperty("--from", (1 / count).toFixed(4));
  const [x1, y1, x2, y2] = leg.getAttribute("d")!.match(/-?[\d.]+/g)!.map(Number);
  const k = (count - 1) / count, px = x1 + (x2 - x1) * k, py = y1 + (y2 - y1) * k;
  const runner = mk("g", { class: "runner" }) as SVGGElement;
  runner.append(...([["halo", 12], ["here-ring", 5.5], ["here", 2.25]] as const).map(([c, r]) => mk("circle", { class: c, cx: px, cy: py, r })));
  runner.style.setProperty("--tx", (x2 - px) + "px"); runner.style.setProperty("--ty", (y2 - py) + "px");
  svg.append(runner); // above the ring it travels into
  ripple(next, next.getAttribute("cx")!, next.getAttribute("cy")!, LAND);
  next.classList.add("lit"); get(`.numeral[data-s="${si + 1}"]`)?.classList.add("lit-n");
  svg.querySelectorAll(".at .halo, .mark").forEach(e => e.classList.add("late"));
  return { mark: next, at: LAND };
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
    let punch: ReturnType<typeof annotatePunch> = null;
    if (!half && ev.kind === "section" && !svg.dataset.punched) {
      svg.dataset.punched = "1";
      punch = annotatePunch(svg, ev.sectionIndex, view.sections[ev.sectionIndex].count);
    }
    el.classList.add("play");
    const mobile = innerWidth <= 760;
    const fire = () => {
      if (half) {
        const at = svg.querySelector(".here, .halo") ?? svg;
        const p = center(at);
        confetti.burst({ ...p, count: 90, power: mobile ? 900 : 1050, angle: -90, spread: mobile ? 52 : 66, life: [1.4, 1.9] });
      } else if (punch) {
        const p = center(punch.mark);
        confetti.burst({ ...p, count: 120, power: mobile ? 1050 : 1250, angle: -90, spread: mobile ? 52 : 70, life: [1.5, 2.1], variant: "milestone" });
      }
    };
    timers.current.push(window.setTimeout(fire, half ? 700 : punch?.at ?? LAND));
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
          <div className="cel-map"><CourseMap view={view} w={412} h={236} pad={40} draw={half} /></div>
          <div className="cel-body">
            <h2 id={titleId} className="seq" style={dl(760, 560)}>{ev.kind === "section" ? `Section ${ev.sectionIndex + 1} complete` : "Halfway there"}</h2>
            <p className="sub seq" style={dl(820, 620)}>
              {sec ? <>{sec.title} · <span className="num">{sec.count} of {sec.count}</span></> : <><span className="num">{view.done} of {view.total}</span> lessons complete</>}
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
