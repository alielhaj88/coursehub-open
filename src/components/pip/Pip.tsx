"use client";
import "@/styles/pip.css";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Fragment, Suspense, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useCourses } from "@/components/providers";
import { Icon } from "@/components/icons";
import { useTodayCourses } from "@/components/today/useTodayCourses";
import { useActivityDates, useApp, useHydrated } from "@/lib/store/hooks";
import { usePrivate } from "@/lib/private/store";
import { useSyncStatus } from "@/lib/sync/engine";
import { useVisitor } from "@/lib/sync/visitor";
import { dueReviews } from "@/lib/practice/review";
import { greet, type Greeting } from "@/lib/pip/greeting";
import { boxes, choose, type Place, type Target } from "@/lib/pip/place";
import { PipCharacter } from "./PipCharacter";
import { greetedThisSession, markGreeted, SHOW_EVENT, usePipOn } from "./pipPref";
import { useSplashDone } from "@/components/shell/splashState";

/**
 * Pip's greeting. Each time the app is opened, Pip rises from the bottom-right corner just as the logo load-in
 * dissolves, waves, and says where you are and what's next, worded for how you're doing (lib/pip/greeting). Once
 * per app session (as the load-in is); off in Settings; never over a lesson (the lesson has its own tutor in that
 * corner) or a public page.
 *
 * Rises a beat after the load-in dissolves, so the two never share the screen. By then the saved progress has
 * loaded; it waits a little longer only while the first sync or the database courses are still coming in (at
 * most 1.2 seconds), so the numbers match the page underneath.
 */
export function Pip() {
  return <Suspense fallback={null}><PipHost /></Suspense>;
}

/** Pages Pip may greet on: Today, Library, Practice, Trophies, Settings and a course's own page. */
export const greetsOn = (path: string) =>
  path === "/" || /^\/(library|practice|trophies|settings)\/?$/.test(path) || /^\/courses\/[^/]+\/?$/.test(path);

/** after the load-in: a short beat before Pip rises, and the longest extra wait for fresh data */
const AFTER_SPLASH = 240, MAX_WAIT = 1200, LEAVE_MS = 420;
/** away this long with the app in the background, and coming back greets again */
const AWAY_MS = 45 * 60_000;

function PipHost() {
  const path = usePathname();
  const params = useSearchParams();
  const on = usePipOn();
  const hydrated = useHydrated();
  const coursesReady = usePrivate(s => s.status === "ready");
  const syncing = useSyncStatus(s => s.state === "syncing");
  const [waited, setWaited] = useState<"min" | "max" | null>(null);
  const [shown, setShown] = useState<{ greeting: Greeting; at: number } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const session = useRef(false);
  const forced = params.get("pip") === "1";
  const compute = useGreeting();

  const splashDone = useSplashDone();
  useEffect(() => {
    if (!splashDone) return;
    const a = setTimeout(() => setWaited(w => w ?? "min"), AFTER_SPLASH);
    const b = setTimeout(() => setWaited("max"), MAX_WAIT);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [splashDone]);

  const ready = hydrated && waited !== null && ((coursesReady && !syncing) || waited === "max");

  const open = useCallback(() => {
    setLeaving(false);
    setShown({ greeting: compute(), at: Date.now() });
    session.current = true;
    markGreeted();
  }, [compute]);

  // The first page Pip may greet on in this app session, right after the load-in (or always with ?pip=1).
  useEffect(() => {
    if (!ready || session.current || !greetsOn(path)) return;
    if (!forced && (!on || greetedThisSession())) return;
    const t = setTimeout(open, 0);
    return () => clearTimeout(t);
  }, [ready, path, on, forced, open]);

  // Coming back to the app after a long while away (it stayed open in the background, so nothing reloads and the
  // load-in doesn't play) counts as a new visit: Pip greets again.
  const latest = useRef({ on, path, open });
  useEffect(() => { latest.current = { on, path, open }; });
  useEffect(() => {
    let hiddenAt = 0;
    const onVis = () => {
      if (document.visibilityState === "hidden") { hiddenAt = Date.now(); return; }
      const { on: isOn, path: p, open: show } = latest.current;
      if (hiddenAt && Date.now() - hiddenAt >= AWAY_MS && isOn && greetsOn(p)) show();
      hiddenAt = 0;
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // Settings' Show now.
  useEffect(() => {
    const show = () => open();
    window.addEventListener(SHOW_EVENT, show);
    return () => window.removeEventListener(SHOW_EVENT, show);
  }, [open]);

  const close = useCallback(() => {
    setLeaving(true);
    setTimeout(() => { setShown(null); setLeaving(false); }, LEAVE_MS);
  }, []);

  // Leaving for a page Pip doesn't greet on (a lesson, say) takes Pip away.
  useEffect(() => {
    if (!shown || leaving || greetsOn(path)) return;
    const t = setTimeout(close, 0);
    return () => clearTimeout(t);
  }, [path, shown, leaving, close]);

  if (!shown) return null;
  return <PipCard key={shown.at} greeting={shown.greeting} leaving={leaving} onClose={close} />;
}

/** Builds the greeting from the store at the moment Pip appears (it then stays as written). */
function useGreeting() {
  const courses = useCourses();
  const { items } = useTodayCourses(courses);
  const activity = useActivityDates();
  const name = useApp(s => s.records.profile.me);
  const reviews = useApp(s => s.records.review);
  const visitor = useVisitor();
  return useCallback(() => greet({
    name: name && !name.deleted ? name.recipientName : "",
    now: new Date(),
    courses: items.map(i => ({ view: i.view, lastAt: i.lastAt, reward: i.reward, certified: !!i.cert })),
    activity,
    reviewsDue: id => dueReviews(reviews, id).length,
    visitor,
  }), [items, activity, name, reviews, visitor]);
}

function PipCard({ greeting, leaving, onClose }: { greeting: Greeting; leaving: boolean; onClose: () => void }) {
  const [boop, setBoop] = useState(0);
  const [said, setSaid] = useState(false);
  const titleId = useId();
  const { rootRef, bubbleRef, charRef, at } = usePlacement();

  // The words go to screen readers once the bubble is up (a polite live region, so nothing is interrupted).
  useEffect(() => { const t = setTimeout(() => setSaid(true), 700); return () => clearTimeout(t); }, []);

  return (
    <div ref={rootRef} className="pip" data-mood={greeting.mood} data-place={at} data-leaving={leaving || undefined}>
      <section ref={bubbleRef} className="pip-bubble" aria-labelledby={titleId} onKeyDown={e => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
        <button type="button" className="pip-x" aria-label="Dismiss" onClick={onClose}><Icon name="x" /></button>
        <p className="pip-title" id={titleId}>{greeting.title}</p>
        <p className="pip-body"><Figures text={greeting.body} /></p>
        <div className="pip-actions">
          <Link className="btn btn-primary btn-sm" href={greeting.action.href} onClick={onClose}>
            {greeting.action.label}<Icon name="arrowRight" />
          </Link>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>Later</button>
        </div>
      </section>
      <button ref={charRef} type="button" className="pip-char" aria-label="Pip, your CourseHub guide" onClick={() => setBoop(b => b + 1)}>
        <PipCharacter mood={greeting.mood} boop={boop} />
      </button>
      <div className="sr-only" role="status" aria-live="polite">{said ? `${greeting.title} ${greeting.body}` : ""}</div>
    </div>
  );
}

/** Numbers in Pip's sentences are set as figures (Geist Mono, tabular), except inside quoted lesson titles. */
export function Figures({ text }: { text: string }) {
  const parts = text.split(/(“[^”]*”)/);
  return (
    <>
      {parts.map((p, i) => p.startsWith("“")
        ? <Fragment key={i}>{p}</Fragment>
        : p.split(/(\d+%?)/).map((q, j) => (/^\d+%?$/.test(q) ? <span key={`${i}-${j}`} className="num">{q}</span> : <Fragment key={`${i}-${j}`}>{q}</Fragment>)))}
    </>
  );
}

/** Controls and headings Pip's bubble should stay off: the primary action most, then buttons and fields, links, text. */
const TARGETS: [string, number][] = [
  [".btn-primary", 10],
  ["button, input, select, textarea, summary, [role='button'], .btn", 4],
  ["a[href]", 2],
  ["main h1, main h2, main h3, main dd, main td, main p", 0.5],
];
const SKIP = ".pip, .nav, .tabbar, .m-head, .toasts";

function measureTargets(): Target[] {
  const seen = new Set<Element>(), out: Target[] = [];
  const vw = window.innerWidth, vh = window.innerHeight;
  for (const [sel, weight] of TARGETS) {
    for (const el of document.querySelectorAll(sel)) {
      if (seen.has(el) || el.closest(SKIP)) continue;
      seen.add(el);
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
      out.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom, weight });
    }
  }
  return out;
}

/**
 * Picks the bubble's spot (beside Pip at eye level, beside Pip lower down, or above Pip) so it covers the least
 * of the page's controls (lib/pip/place). Measured before the first paint, then again on scroll and resize.
 */
function usePlacement() {
  const rootRef = useRef<HTMLDivElement>(null), bubbleRef = useRef<HTMLElement>(null), charRef = useRef<HTMLButtonElement>(null);
  const [at, setAt] = useState<Place>("eye");
  const atRef = useRef<Place>("eye");

  useLayoutEffect(() => {
    const measure = () => {
      const root = rootRef.current, b = bubbleRef.current, c = charRef.current;
      if (!root || !b || !c) return;
      const r = root.getBoundingClientRect();
      const phone = window.matchMedia("(max-width: 760px)").matches;
      const pip = { right: r.right, bottom: r.bottom, left: r.right - c.offsetWidth, top: r.bottom - c.offsetHeight };
      const sideWidth = phone ? r.width - c.offsetWidth - 2 : b.offsetWidth;
      const next = choose(boxes(pip, { sideWidth, aboveWidth: phone ? r.width - 4 : b.offsetWidth, height: b.offsetHeight }, phone), measureTargets(), atRef.current);
      if (next !== atRef.current) { atRef.current = next; setAt(next); }
    };
    measure();
    let raf = 0;
    const later = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; measure(); }); };
    window.addEventListener("scroll", later, { passive: true, capture: true });
    window.addEventListener("resize", later);
    const t = setTimeout(measure, 400); // late layout (fonts, images) settles
    return () => { window.removeEventListener("scroll", later, { capture: true }); window.removeEventListener("resize", later); cancelAnimationFrame(raf); clearTimeout(t); };
  }, []);

  return { rootRef, bubbleRef, charRef, at };
}
