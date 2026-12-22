"use client";
import "@/styles/screens/lesson.css";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { useCourse } from "@/components/providers";
import { toast } from "@/components/shell/Toasts";
import { celebrate } from "@/components/celebrate/bus";
import { deriveCourse } from "@/lib/domain/derive";
import { blocker } from "@/lib/domain/rule";
import { courseStore, useApp, useCourseView, useHydrated, useNotes } from "@/lib/store/hooks";
import { NextStop } from "@/components/map/NextStop";
import { Outline } from "./Outline";
import { OutlineToggle } from "./OutlineToggle";
import { toggleOutline } from "./outlinePref";
import { NotesPanel } from "./NotesPanel";
import { LessonActions } from "./LessonActions";
import { Tutor } from "./Tutor";
import { ScreenTransition, TO_COURSE, useLessonOnScreen } from "@/components/motion/RouteTransition";
import { ReadingProgress } from "./ReadingProgress";
import { revealWhenReady } from "./reveal";

const desktop = () => window.matchMedia("(min-width: 761px)").matches;
const typing = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

/** The focused lesson layout (design/lesson.js LX.render): outline, top bar, content, notes, mobile action bar. */
export function LessonShell({ courseId, lessonId, children }: { courseId: string; lessonId: string; children: ReactNode }) {
  const meta = useCourse(courseId)!;
  const router = useRouter();
  useLessonOnScreen();
  const hydrated = useHydrated();
  const { view: live, reward } = useCourseView(meta);
  const empty = useMemo(() => deriveCourse(meta, new Set()), [meta]);
  const view = hydrated ? live : empty;
  const current = view.flat.find(l => l.id === lessonId)!;
  const prev = view.flat[current.n - 2], next = view.flat[current.n];
  const sec = view.sections[current.sectionIndex];
  const notes = useNotes(courseId, lessonId);
  const complete = useApp(s => s.complete), uncomplete = useApp(s => s.uncomplete);

  const [notesOpen, setNotesOpen] = useState(false);
  const [sheet, setSheet] = useState<"outline" | "notes" | null>(null);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorChat, setTutorChat] = useState<string | undefined>(undefined);
  const [punch, setPunch] = useState(false);
  const punchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(punchTimer.current), []);
  // Each lesson starts with its own sheet state (reset during render, not in an effect).
  const [sheetLesson, setSheetLesson] = useState(lessonId);
  if (sheetLesson !== lessonId) { setSheetLesson(lessonId); setSheet(null); setTutorOpen(false); setTutorChat(undefined); }

  // Arriving from search (?find=words, with &notes=1 or &chat=key): open the place the words were found and show them.
  // Search on the lesson already open changes only the address, and says so with a "coursehub:find" event.
  useEffect(() => {
    let cancel = () => {}, t: ReturnType<typeof setTimeout> | undefined;
    const arrive = () => {
      const params = new URLSearchParams(window.location.search);
      const find = params.get("find")?.trim();
      if (!find) return;
      const chat = params.get("chat"), inNotes = params.get("notes") === "1";
      // drop the search from the address, so a reload or a shared link opens the lesson plainly
      const url = new URL(window.location.href);
      ["find", "chat", "notes"].forEach(k => url.searchParams.delete(k));
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
      cancel(); clearTimeout(t);
      // from a timer: the address lives outside React and is read once per arrival
      t = setTimeout(() => {
        let where = ".lc-in";
        if (chat) { setTutorChat(chat); setTutorOpen(true); setSheet(null); where = ".tutor-body"; }
        else if (inNotes) {
          setTutorOpen(false);
          if (desktop()) setNotesOpen(true); else { setSheet("notes"); setNotesOpen(true); }
          where = ".ln-body";
        } else { setSheet(null); setTutorOpen(false); }
        cancel = revealWhenReady(where, find);
      }, 0);
    };
    arrive();
    window.addEventListener("coursehub:find", arrive);
    return () => { window.removeEventListener("coursehub:find", arrive); clearTimeout(t); cancel(); };
  }, [lessonId]);

  const done = current.done;
  const href = (id: string) => `/courses/${courseId}/${id}`;

  const markComplete = useCallback(() => {
    if (done) {
      toast({ title: <>Lesson <span className="num">{current.n}</span> is complete</>, action: { label: "Mark incomplete", onClick: () => uncomplete(courseId, lessonId) } });
      return;
    }
    const why = blocker(meta, lessonId, courseStore.getState().records.work[`${courseId}/${lessonId}`]);
    if (why) { toast({ title: "Not complete yet", sub: why }); return; }
    const left = sec.count - sec.doneCount - 1;
    const events = complete(meta, lessonId);
    setPunch(true); clearTimeout(punchTimer.current); punchTimer.current = setTimeout(() => setPunch(false), 900);
    toast({
      title: <>Lesson <span className="num">{current.n}</span> complete</>,
      sub: left > 0 ? <><span className="num">{left}</span> to reach <NextStop view={view} index={sec.index} /></> : <>Section <span className="num">{sec.index + 1}</span> complete</>,
      action: { label: "Undo", undo: true, onClick: () => uncomplete(courseId, lessonId) },
    });
    celebrate(events);
  }, [done, current.n, sec, view, complete, uncomplete, meta, courseId, lessonId]);

  // Keyboard: ⌘↵ mark complete, ] next, [ previous, \ hide or show the outline (⌘B does too, app-wide), Esc closes sheets.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        if ((e.target as HTMLElement | null)?.closest?.(".ln, .tutor")) return;
        e.preventDefault(); markComplete(); return;
      }
      if (e.key === "Escape") { setSheet(null); setTutorOpen(false); return; }
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      if (e.key === "\\" && desktop()) { e.preventDefault(); toggleOutline(); return; }
      if (e.key === "]" && next) router.push(href(next.id));
      if (e.key === "[" && prev) router.push(href(prev.id));
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });

  const toggleNotes = () => {
    if (!desktop()) { setSheet(s => (s === "notes" ? null : "notes")); setNotesOpen(true); }
    else setNotesOpen(o => !o);
  };
  const closeNotes = () => { setSheet(null); if (desktop()) setNotesOpen(false); };

  const cls = ["lx", notesOpen ? "notes-open" : "", sheet === "outline" ? "sheet-outline" : "", sheet === "notes" ? "sheet-notes" : "", tutorOpen ? "tutor-open" : "", done ? "is-complete" : "", punch ? "is-punching" : ""].filter(Boolean).join(" ");
  const N = (v: ReactNode) => <span className="num">{v}</span>;
  const mc = (
    <button className={`btn mc ${done ? "" : "btn-primary"}`} onClick={markComplete} aria-pressed={done}>
      <span className="mc-a">Mark complete<kbd>⌘↵</kbd></span>
      <span className="mc-b"><Icon name="check" />Completed</span>
    </button>
  );
  const navBtn = (l: typeof prev, dir: "left" | "right") => l
    ? <Link className="btn btn-ghost btn-icon" href={href(l.id)} aria-label={dir === "left" ? "Previous lesson" : "Next lesson"} title={`${dir === "left" ? "Previous" : "Next"} · ${l.title}`}><Icon name={dir} /></Link>
    : <span className="btn btn-ghost btn-icon" aria-disabled="true" aria-label={dir === "left" ? "Previous lesson" : "Next lesson"}><Icon name={dir} /></span>;

  return (
    <LessonActions.Provider value={{ courseId, lessonId, done, markComplete }}>
    <ScreenTransition of="lesson">
    <div className={cls} id="app">
      <Outline view={view} current={current} reward={reward} onClose={() => setSheet(null)} />
      <div className="lm">
        <header className="lbar">
          <ReadingProgress lessonId={lessonId} />
          <OutlineToggle className="ol-show" />
          <Link className="btn btn-ghost btn-icon show-m" href={`/courses/${courseId}`} prefetch transitionTypes={TO_COURSE} aria-label={`Back to ${meta.title}`}><Icon name="left" /></Link>
          <span className="lbar-pos">Lesson {N(current.n)} of {N(view.total)}<span className="sep">·</span>Section {N(sec.index + 1)}</span>
          <span className="lbar-nav">{navBtn(prev, "left")}{navBtn(next, "right")}</span>
          <button className="lbar-pill" onClick={() => setSheet("outline")} aria-label="Open course outline">Section {sec.index + 1}<span className="sep">·</span>{N(`${current.inSection + 1} of ${sec.count}`)}<Icon name="down" className="ic-sm" /></button>
          <span className="lbar-sp" />
          <button className="btn btn-ghost notes-t" onClick={toggleNotes} aria-pressed={notesOpen} aria-label="Notes"><Icon name="note" /><span className="lbl">Notes</span>{hydrated && notes.length ? N(notes.length) : null}</button>
          {mc}
        </header>
        <main className="lc">
          <div className={`lc-in ${current.type === "video" ? "wide" : current.type === "check" ? "quiz" : current.type === "exercise" ? "ex" : ""}`}>
            {children}
            <nav className="pager" aria-label="Lesson navigation">
              {prev ? <Link href={href(prev.id)}><small><Icon name="left" className="ic-sm" />Previous</small><b>{prev.title}</b></Link> : <span />}
              {next ? <Link className="nx" href={href(next.id)}><small>Next<Icon name="right" className="ic-sm" /></small><b>{next.title}</b></Link> : null}
            </nav>
          </div>
        </main>
      </div>
      <NotesPanel notes={hydrated ? notes : []} courseId={courseId} lessonId={lessonId} n={current.n} onClose={closeNotes} />
      <div className="lx-scrim" onClick={() => { setSheet(null); setTutorOpen(false); }} />
      <Tutor courseId={courseId} lessonId={lessonId} lessonTitle={current.title} open={tutorOpen} chatKey={tutorChat}
        onOpen={() => { if (!desktop()) setSheet(null); setTutorOpen(true); }} onClose={() => setTutorOpen(false)} />
      <div className="lact">
        {mc}
        {next ? <Link className="btn nx" href={href(next.id)}>Next<Icon name="arrowRight" /></Link> : <span className="btn nx" aria-disabled="true">Next<Icon name="arrowRight" /></span>}
      </div>
    </div>
    </ScreenTransition>
    </LessonActions.Provider>
  );
}
