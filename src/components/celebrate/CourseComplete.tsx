"use client";
import "@/styles/screens/celebrate-course.css";
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import { Brand } from "@/components/logo";
import { CourseMap } from "@/components/map/CourseMap";
import { useCourse } from "@/components/providers";
import { fmtDate } from "@/lib/domain/format";
import { courseStore, useApp, useCertificate, useCourseView, useHydrated } from "@/lib/store/hooks";
import type { CourseMeta } from "@/lib/content/schema";
import { CertThumb } from "@/components/certificate/CertThumb";
import { useCertData } from "@/components/certificate/useCertData";
import { ShareMenu } from "@/components/certificate/ShareMenu";
import { NamePrompt } from "@/components/certificate/NamePrompt";
import "@/styles/screens/cert.css";
import { confetti } from "./Confetti";

const NS = "http://www.w3.org/2000/svg";
const mk = (tag: string, attrs: Record<string, string | number>) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  return e;
};
const ms = (v: number) => Math.round(v) + "ms";
const setVar = (el: Element, k: string, v: string) => (el as HTMLElement | SVGElement).style.setProperty(k, v);

/** Annotate the hero map so it draws leg by leg into the finish. A port of the script in
    design/screens/celebrate-course.html. Returns the finish circle and the moment the burst fires. */
function annotateHero(svg: SVGSVGElement, W: number, H: number, R: number) {
  svg.querySelector("g[clip-path]")?.classList.add("contours");
  const legs: Element[][] = [], ticks: Element[][] = [];
  let li = -1, prevLeg = false;
  for (const el of [...svg.children]) {
    const isLeg = el.matches("path.leg");
    if (isLeg) { if (!prevLeg) { li++; legs[li] = []; ticks[li] = []; } legs[li].push(el); }
    else if (li >= 0 && el.matches("path.tick")) ticks[li].push(el);
    prevLeg = isLeg;
  }
  // geometry along the whole course (gaps through controls count as distance)
  type Seg = { x1: number; y1: number; x2: number; y2: number; len: number; gapBefore: number; s0: number; s1: number };
  const segs: Seg[] = legs.map(l => {
    const [x1, y1, x2, y2] = l[0].getAttribute("d")!.match(/-?[\d.]+/g)!.map(Number);
    return { x1, y1, x2, y2, len: Math.hypot(x2 - x1, y2 - y1), gapBefore: 0, s0: 0, s1: 0 };
  });
  let S = 0;
  segs.forEach((g, i) => {
    if (i) { const p = segs[i - 1]; g.gapBefore = Math.hypot(g.x1 - p.x2, g.y1 - p.y2); S += g.gapBefore; }
    g.s0 = S; S += g.len; g.s1 = S;
  });
  const TOTAL = S + R + 4;
  // invert the --ease-in-out bezier so the whole run eases while each leg draws linearly
  const bez = (p1: number, p2: number) => (u: number) => 3 * (1 - u) * (1 - u) * u * p1 + 3 * (1 - u) * u * u * p2 + u * u * u;
  const bx = bez(0.65, 0.35), by = bez(0, 1);
  const xForY = (y: number) => { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (by(m) < y) lo = m; else hi = m; } return bx((lo + hi) / 2); };
  const T0 = 120, TD = 1600, tAt = (s: number) => T0 + TD * xForY(Math.min(1, s / TOTAL));

  segs.forEach((g, i) => {
    const path = legs[i][0], a = tAt(g.s0), b = tAt(g.s1);
    if (path.classList.contains("final")) {
      // the dashed final leg draws through a mask so its dashes stay intact
      const id = "final-mask";
      const m = mk("mask", { id, maskUnits: "userSpaceOnUse", x: 0, y: 0, width: W, height: H });
      const mp = mk("path", { d: path.getAttribute("d")!, stroke: "#fff", "stroke-width": 8, fill: "none", pathLength: 1, class: "draw" });
      setVar(mp, "--dl", ms(a)); setVar(mp, "--du", ms(Math.max(60, b - a)));
      m.append(mp); svg.prepend(m); path.setAttribute("mask", `url(#${id})`);
    } else {
      path.setAttribute("pathLength", "1"); path.classList.add("draw");
      setVar(path, "--dl", ms(a)); setVar(path, "--du", ms(Math.max(60, b - a)));
    }
    const n = ticks[i].length;
    ticks[i].forEach((t, k) => setVar(t, "--dl", ms(tAt(g.s0 + g.len * (k + 1) / (n + 1)) - 40)));
  });
  const controls = [...svg.querySelectorAll("circle.control")], dots = [...svg.querySelectorAll("circle.dot")], nums = [...svg.querySelectorAll("text.numeral")];
  controls.forEach((ctl, i) => {
    const next = segs[i + 1]; const t = tAt(segs[i].s1 + (next ? next.gapBefore / 2 : 0)) - 30;
    setVar(ctl, "--dl", ms(t));
    const cx = ctl.getAttribute("cx"), cy = ctl.getAttribute("cy");
    const dot = dots.find(d => d.getAttribute("cx") === cx && d.getAttribute("cy") === cy);
    if (dot) setVar(dot, "--dl", ms(t + 90));
    if (nums[i]) setVar(nums[i], "--dl", ms(t + 60));
  });
  // finish: rings draw, the centre fills, the dot lands, two ripples
  const fins = [...svg.querySelectorAll("circle.finish")];
  const fx = +fins[0].getAttribute("cx")!, fy = +fins[0].getAttribute("cy")!;
  const TF = tAt(TOTAL);
  fins.forEach((f, k) => { f.setAttribute("pathLength", "1"); setVar(f, "--dl", ms(TF - 200 + k * 70)); });
  const fill = mk("circle", { class: "finish-fill", cx: fx, cy: fy, r: R - 3 }); setVar(fill, "--dl", ms(TF + 120));
  fins[0].before(fill);
  setVar(dots[dots.length - 1], "--dl", ms(TF + 180));
  [0, 180].forEach(d => { const r = mk("circle", { class: "ripple", cx: fx, cy: fy, r: R + 3 }); setVar(r, "--dl", ms(TF + 160 + d)); svg.append(r); });
  return { finish: fins[1] as SVGCircleElement, burstAt: Math.round(TF + 160) };
}

/** Feather the terrain contours out instead of ending on the clip rectangle. */
function featherContours(svgs: SVGSVGElement[]) {
  svgs.forEach((s, i) => {
    const g = s.querySelector("g[clip-path]"); if (!g || g.parentElement?.hasAttribute("mask")) return;
    const [, , w, h] = s.getAttribute("viewBox")!.split(" ").map(Number);
    let defs = s.querySelector("defs");
    if (!defs) { defs = mk("defs", {}) as SVGDefsElement; s.prepend(defs); }
    const rg = mk("radialGradient", { id: `fade-g${i}`, cx: "50%", cy: "50%", r: "50%" });
    rg.append(mk("stop", { offset: "0.55", "stop-color": "#fff" }), mk("stop", { offset: "1", "stop-color": "#fff", "stop-opacity": "0" }));
    const m = mk("mask", { id: `fade-m${i}`, maskUnits: "userSpaceOnUse", x: 0, y: 0, width: w, height: h });
    m.append(mk("rect", { x: 0, y: 0, width: w, height: h, fill: `url(#fade-g${i})` }));
    defs.append(rg, m);
    const wrap = mk("g", { mask: `url(#fade-m${i})` }); g.before(wrap); wrap.append(g);
  });
}

export function CourseComplete({ courseId }: { courseId: string }) {
  const course = useCourse(courseId);
  const hydrated = useHydrated();
  if (!course || !hydrated) return <div className="take"><header className="take-top"><Brand /></header></div>;
  return <Takeover course={course} />;
}

function Takeover({ course }: { course: CourseMeta }) {
  const router = useRouter();
  const { view, reward, override } = useCourseView(course);
  const cert = useCertificate(course.id);
  const { data: certData } = useCertData(course);
  const lastDone = useApp(s => Object.values(s.records.completion).filter(c => c.courseId === course.id && !c.deleted).map(c => c.completedAt).sort().pop());
  const claimed = !!override?.rewardClaimedAt;
  const root = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const decided = useRef<boolean | null>(null);
  const timers = useRef<number[]>([]);
  const ready = view.complete;

  // not finished: this isn't the place
  useEffect(() => { if (!ready) router.replace(`/courses/${course.id}`); }, [ready, course.id, router]);
  const close = useCallback(() => router.push("/"), [router]);

  useLayoutEffect(() => {
    const el = root.current;
    if (!ready || !el) return;
    const svg = el.querySelector<SVGSVGElement>(".hero-map svg");
    if (!svg) return;
    featherContours([...el.querySelectorAll<SVGSVGElement>(".hero-map svg")]);
    // the sequence plays on the first visit after completion only; a ref survives dev re-runs of this effect
    if (decided.current === null) {
      const key = `played:${course.id}`;
      decided.current = !matchMedia("(prefers-reduced-motion: reduce)").matches && !sessionStorage.getItem(key);
      try { sessionStorage.setItem(key, "1"); } catch { /* private mode: it just plays again next time */ }
    }
    if (!decided.current) return;
    const first = !svg.dataset.annotated;
    const hero = (svg as unknown as { __hero?: ReturnType<typeof annotateHero> });
    if (first) {
      svg.dataset.annotated = "1";
      hero.__hero = annotateHero(svg, 640, 420, 15);
    }
    const { finish, burstAt } = hero.__hero!;
    el.classList.add("play");
    const fire = () => {
      const r = finish.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, m = innerWidth <= 760;
      confetti.burst({ x, y, count: m ? 150 : 190, power: m ? 1250 : 1550, angle: -90, spread: m ? 58 : 72, life: [2.1, 2.7], variant: "course" });
      confetti.burst({ x, y, count: m ? 40 : 60, power: m ? 800 : 950, angle: -90, spread: 88, life: [1.8, 2.4], delay: 0.14, variant: "course" });
    };
    const ts = timers.current;
    ts.push(window.setTimeout(fire, burstAt));
    // settle: drop the sequence class so the resting styles are the final frame
    ts.push(window.setTimeout(() => { el.classList.remove("play"); confetti.stop(); }, 4900));
    return () => { ts.forEach(clearTimeout); ts.length = 0; confetti.stop(); el.classList.remove("play"); };
  }, [ready, course.id]);

  // focus the headline so the page reads from the top; Esc closes
  useEffect(() => {
    if (!ready) return;
    title.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); close(); } };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [ready, close]);

  if (!ready) return <div className="take"><header className="take-top"><Brand /></header></div>;

  const finished = cert?.completedAt ?? lastDone ?? new Date().toISOString();
  const setOn = override?.rewardSetAt ?? override?.startedAt;
  const dl = (v: number) => ({ "--dl": `${v}ms` }) as React.CSSProperties;
  const n = view.sections.length;

  return (
    <div ref={root} className="take">
      <header className="take-top">
        <Brand />
        <Link className="btn btn-ghost btn-icon" href="/" aria-label="Close"><Icon name="x" /></Link>
      </header>
      <main className="stage">
        <section className="hero" aria-labelledby="done-t">
          <div className="hero-map"><CourseMap view={view} w={640} h={420} pad={46} radius={15} /></div>
          <div className="hero-text">
            <h1 id="done-t" ref={title} tabIndex={-1} className="seq" style={dl(1980)}>Course complete</h1>
            <p className="ttl seq" style={dl(2060)}>{course.title}</p>
            <div className="meta seq" style={dl(2140)}>
              <span><Icon name="check" /><span className="num">{view.total}/{view.total}</span>&nbsp;lessons</span>
              <span><Icon name="flag" /><span className="num">{n}</span>&nbsp;milestones reached</span>
              <span><Icon name="today" /><span>Finished <span className="tnum">{fmtDate(finished)}</span></span></span>
            </div>
          </div>
        </section>

        <aside className="side" aria-label="Reward and certificate">
          <section className="panel reward seq" style={dl(2240)} aria-label="Reward">
            <div className="rw-ic">
              <svg className="ic lock" viewBox="0 0 16 16" aria-hidden="true"><path className="shackle" d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" /><rect x="3" y="7" width="10" height="6.5" rx="1.5" /></svg>
              <Icon name="gift" className="gift" />
            </div>
            <div><div className="rw-k"><span>Your reward</span></div><div className="rw-name">{reward}</div></div>
            <p className="rw-copy"><span className="locked">Unlocks at the finish.</span><span className="open">{setOn ? <>You set this reward on <span className="tnum">{fmtDate(setOn)}</span>. Go get it.</> : "You set this reward. Go get it."}</span></p>
            <div className="rw-act">
              <button className="btn" aria-pressed={claimed} onClick={() => courseStore.getState().claimReward(course.id, !claimed)}>
                <Icon name="check" />{claimed ? "Claimed" : "Mark as claimed"}
              </button>
            </div>
          </section>

          <div className="cert-stage">
            <div className="cert cert-a"><CertThumb data={certData} /></div>
          </div>

          {!certData.recipientName.trim() && <div className="seq" style={dl(3480)}><NamePrompt primary={false} /></div>}
          <div className="side-actions seq" style={dl(3560)}>
            <Link className="btn btn-primary btn-lg" href={`/trophies/${course.id}`}><Icon name="cert" />View certificate</Link>
            <ShareMenu data={certData} up disabled={!certData.recipientName.trim()} className="btn btn-lg" />
          </div>
        </aside>
      </main>
    </div>
  );
}
