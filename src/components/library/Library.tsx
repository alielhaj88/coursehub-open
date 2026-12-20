"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useAllCourses } from "@/components/providers";
import { AppFrame } from "@/components/shell/AppFrame";
import { MobileHead, SearchAction } from "@/components/shell/MobileHead";
import { Icon } from "@/components/icons";
import { CourseMap } from "@/components/map/CourseMap";
import { useHydrated } from "@/lib/store/hooks";
import { deriveCourse } from "@/lib/domain/derive";
import type { CourseMeta } from "@/lib/content/schema";
import { FILTERS, matches, ordered, parseFilter, useLibrary, type Entry, type Filter, type Sort } from "./useLibrary";
import { HeroTile, Tile } from "./Tiles";
import { SortMenu } from "./SortMenu";
import { CreateTile } from "./CreateTile";
import { LibrarySkeletonBody, LibrarySkeletonHead } from "./LibrarySkeleton";

const n = (k: number, one: string) => `${one}${k === 1 ? "" : "s"}`;

function Seg({ filter, counts, onFilter }: { filter: Filter; counts: Record<Filter, number>; onFilter: (f: Filter) => void }) {
  const track = useRef<HTMLDivElement>(null);
  // On iPhone the filters scroll sideways: keep the chosen one in view (a ?f= link can open on the last one).
  useEffect(() => {
    const el = track.current, on = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!el || !on || el.scrollWidth <= el.clientWidth) return;
    const pad = 16, l = on.offsetLeft - el.offsetLeft, r = l + on.offsetWidth;
    if (l - pad < el.scrollLeft) el.scrollTo({ left: l - pad, behavior: "smooth" });
    else if (r + pad > el.scrollLeft + el.clientWidth) el.scrollTo({ left: r + pad - el.clientWidth, behavior: "smooth" });
  }, [filter]);
  return (
    <div className="seg" role="group" aria-label="Filter courses" ref={track}>
      {FILTERS.filter(f => f.id !== "archived" || counts.archived > 0 || filter === "archived").map(f => (
        <button key={f.id} type="button" aria-pressed={f.id === filter} onClick={() => onFilter(f.id)}>
          {f.label}<span className="num">{counts[f.id]}</span>
        </button>
      ))}
    </div>
  );
}

const noop = () => {};

/** Opens the course generator, the main way to add a course. Importing a file lives on that page and at the foot of the library. */
const CreateLink = ({ compact }: { compact?: boolean }) => compact
  ? <Link className="btn btn-ghost btn-icon" href="/create" aria-label="Create a course"><Icon name="plus" /></Link>
  : <Link className="btn" href="/create"><Icon name="plus" className="ic-sm" />Create course</Link>;

/** Library while loading: the Suspense fallback (search params unknown) and the pre-hydration render. */
export function LibraryLoading({ count, mobileHead }: { count: number; mobileHead?: ReactNode }) {
  return (
    <AppFrame active="library" mainClassName="lib" head={<LibrarySkeletonHead />}
      mobileHead={mobileHead ?? <MobileHead title="Library" actions={<>{count > 0 && <SortMenu sort="recent" onSort={noop} compact />}<SearchAction /></>} />}>
      <LibrarySkeletonBody count={count} />
    </AppFrame>
  );
}

/**
 * Library: port of design/screens/library.html. `courses` defaults to the content on disk.
 * Reads `?f=` with useSearchParams, so the page renders it inside a Suspense boundary.
 */
export function Library({ courses: given }: { courses?: CourseMeta[] }) {
  const fromContext = useAllCourses();
  const courses = given ?? fromContext;
  const hydrated = useHydrated();
  const params = useSearchParams();
  const pathname = usePathname();
  const filter = parseFilter(params.get("f"));
  const [sort, setSort] = useState<Sort>("recent");
  const { entries, hero } = useLibrary(courses);

  const counts = useMemo(() => {
    const c = { all: 0, progress: 0, new: 0, finished: 0, archived: 0 } as Record<Filter, number>;
    for (const e of entries) { if (e.archived) c.archived++; else { c.all++; c[e.state]++; } }
    return c;
  }, [entries]);

  const setFilter = (f: Filter) => {
    const q = new URLSearchParams(window.location.search);
    if (f === "all") q.delete("f"); else q.set("f", f);
    const s = q.toString();
    window.history.replaceState(null, "", s ? `${pathname}?${s}` : pathname);
  };

  const mobileHead = <MobileHead title="Library" actions={<>{courses.length > 0 && <SortMenu sort={sort} onSort={setSort} compact />}<CreateLink compact /><SearchAction /></>} />;
  if (!hydrated) return <LibraryLoading count={courses.length} mobileHead={mobileHead} />;

  if (courses.length === 0) {
    return (
      <AppFrame active="library" mainClassName="lib" mobileHead={mobileHead}
        head={<header className="page-head"><div><h1>Library</h1><p className="sub">Nothing here yet.</p></div></header>}>
        <FirstRun />
      </AppFrame>
    );
  }

  const shown = counts.all;
  const lessons = entries.reduce((a, e) => a + (e.archived ? 0 : e.view.total), 0);
  const head = (
    <header className="page-head">
      <div>
        <h1>Library</h1>
        <p className="sub"><span className="num">{shown}</span> {n(shown, "course")}, <span className="num">{lessons}</span> {n(lessons, "lesson")}</p>
      </div>
      <div className="tools">
        <Seg filter={filter} counts={counts} onFilter={setFilter} />
        <SortMenu sort={sort} onSort={setSort} />
        <CreateLink />
      </div>
    </header>
  );

  return (
    <AppFrame active="library" mainClassName="lib" mobileHead={mobileHead} head={head}>
      <div className="filters"><Seg filter={filter} counts={counts} onFilter={setFilter} /></div>
      <Grid list={ordered(entries, hero, sort).filter(e => matches(e, filter))} hero={hero} filter={filter} />
      <p className="end">Made a course file with your own AI? <Link className="end-link" href="/import">Import it.</Link></p>
    </AppFrame>
  );
}

/** The tiles. Mounts after hydration, so `introAt` marks the first paint: maps mounted then draw in once. */
function Grid({ list, hero, filter }: { list: Entry[]; hero: Entry | null; filter: Filter }) {
  const [introAt] = useState(() => performance.now());
  // The create tile rides in the grid on All and Not started: right after the course you're on, or first.
  const make = filter === "all" || filter === "new";
  const at = make ? (list[0] && list[0] === hero ? 1 : 0) : -1;
  const tiles: ReactNode[] = list.map((e, i) =>
    e === hero
      ? <HeroTile key={e.view.meta.id} e={e} order={i} introAt={introAt} solo={list.length === 1 && !make} />
      : <Tile key={e.view.meta.id} e={e} order={i + (make && i >= at ? 1 : 0)} introAt={introAt} />,
  );
  if (make) tiles.splice(at, 0, <CreateTile key="create" order={at} introAt={introAt} />);
  return (
    <section className="grid" aria-label="Courses" aria-live="polite">
      {tiles.length ? tiles : <p className="none">{filter === "archived" ? "Nothing archived." : "No courses here yet."}</p>}
    </section>
  );
}

/* a sample course for the empty map: never studied, nothing current (states.html, first run) */
const SAMPLE = (() => {
  const sizes = [5, 4, 6, 4, 5];
  const meta = {
    id: "sample", title: "Sample course", subtitle: "", code: "SC", reward: { title: "" },
    sections: sizes.map((k, i) => ({
      id: `s${i}`, title: `Section ${i + 1}`,
      lessons: Array.from({ length: k }, (_, j) => ({ id: `s${i}-${j}`, title: "", type: "reading", source: { name: "" }, sectionId: `s${i}` })),
    })),
  } as unknown as CourseMeta;
  return deriveCourse(meta, new Set());
})();

/** No courses at all: the first-run frame of states.html. */
function FirstRun() {
  return (
    <section className="first" aria-label="No courses yet">
      <div className="first-in">
        <div className="sample"><CourseMap view={SAMPLE} w={400} h={200} numerals showHere={false} pad={30} /></div>
        <h2>Make your first course</h2>
        <p>Tell CourseHub what you want to learn. A few questions later, AI plans the sections and writes every lesson, with checks and practice built in.</p>
        <p className="first-go"><Link className="btn btn-primary btn-lg" href="/create"><Icon name="plus" className="ic-sm" />Create a course</Link></p>
        <p className="first-alt">Have a course file already? <Link className="end-link" href="/import">Import it</Link></p>
      </div>
    </section>
  );
}
