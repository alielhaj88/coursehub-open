"use client";
import "@/styles/screens/palette.css";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Icon, typeIcon } from "@/components/icons";
import { useCourses } from "@/components/providers";
import { useApp } from "@/lib/store/hooks";
import { deriveCourse, type CourseView } from "@/lib/domain/derive";
import { score, highlight } from "@/lib/domain/search";
import { plural } from "@/lib/domain/format";
import { usePrivate } from "@/lib/private/store";
import { countHits, fulltextQuery, makeDoc, snippet, type Doc } from "@/lib/search/fulltext";
import { lessonDocs, loadPublicText, type LessonDoc, type PublicText } from "@/lib/search/lessons";
import { lessonPlainText } from "@/lib/search/plain";
import { usePalette } from "./usePalette";

const THEME_KEY = "coursehub:theme";
const SEARCH_IC = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="black" stroke-width="1.5" stroke-linecap="round"><circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3 3"/></svg>')}")`;

type Mode = "system" | "light" | "dark";
const NEXT_MODE: Record<Mode, Mode> = { system: "light", light: "dark", dark: "system" };
const MODE_LABEL: Record<Mode, string> = { system: "System", light: "Light", dark: "Dark" };

function themeMode(): Mode {
  try { const v = localStorage.getItem(THEME_KEY); if (v === "light" || v === "dark") return v; } catch { /* storage blocked */ }
  return "system";
}
/** system -> light -> dark -> system; writes the override and re-applies the theme. */
function cycleTheme() {
  const next = NEXT_MODE[themeMode()];
  try { if (next === "system") localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, next); } catch { /* storage blocked */ }
  (window as unknown as { __applyTheme?: () => void }).__applyTheme?.();
  window.dispatchEvent(new Event("coursehub:theme"));
}

type Item = {
  id: string;
  icon: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  state?: ReactNode;
  keys?: string[];
  run: () => void;
  keepOpen?: boolean;
  /** two lines on desktop too: a title over an excerpt */
  two?: boolean;
};
type Group = { label: string; more?: string; expand?: string; items: Item[] };

/** How many full-text results each group shows before "more". */
const SHOWN = { text: 5, notes: 3, chats: 3 } as const;
const EXPANDED = 25;

/** Where a search result opens: the lesson, with the matched words found and marked there. */
const findHref = (courseId: string, lessonId: string, q: string, extra?: Record<string, string>) =>
  `/courses/${courseId}/${lessonId}?${new URLSearchParams({ ...extra, find: q.trim() })}`;

/** Wraps the matched ranges of `text` in <b class="m">. */
function Hl({ q, text }: { q: string; text: string }) {
  const ranges = q ? highlight(q, text) : [];
  if (!ranges.length) return <>{text}</>;
  const out: ReactNode[] = []; let at = 0;
  ranges.forEach(([a, b], i) => {
    if (a > at) out.push(text.slice(at, a));
    out.push(<b className="hl" key={i}>{text.slice(a, b)}</b>);
    at = b;
  });
  if (at < text.length) out.push(text.slice(at));
  return <>{out}</>;
}

const Keys = ({ keys, go }: { keys: string[]; go?: boolean }) => (
  <span className={go ? "keys go" : "keys"}>
    {go && <span>Open</span>}
    {keys.map((k, i) => <kbd key={i} className={/^[⌘⇧↵↑↓]$/.test(k) ? "sym" : undefined}>{k}</kbd>)}
  </span>
);

/** Global shortcuts (always mounted) and the dialog (mounted only while open, so its state resets on every open). */
export function Palette() {
  const isOpen = usePalette(s => s.isOpen);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") { e.preventDefault(); usePalette.getState().toggle(); }
      else if (mod && e.shiftKey && !e.altKey && e.key.toLowerCase() === "l") { e.preventDefault(); cycleTheme(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return isOpen ? <PaletteDialog /> : null;
}

function PaletteDialog() {
  const router = useRouter();
  const pathname = usePathname();
  const close = usePalette(s => s.close);
  const courses = useCourses();
  const completion = useApp(s => s.records.completion);
  const overrides = useApp(s => s.records.override);
  const noteRecs = useApp(s => s.records.note);
  const chatRecs = useApp(s => s.records.chat);
  const owned = usePrivate(s => s.items);

  const [q, setQ] = useState("");
  const dq = useDeferredValue(q);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [served, setServed] = useState<PublicText | null>(null);
  const [indexReady, setIndexReady] = useState(false);
  const [sel, setSel] = useState(0);
  const [, bump] = useState(0);
  const [mac] = useState(() => /Mac|iPhone|iPad/.test(navigator.platform));
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const mirrorRef = useRef<HTMLSpanElement>(null);
  const caretRef = useRef<HTMLElement>(null);
  const mod = mac ? "⌘" : "Ctrl";

  const views = useMemo(() => {
    const done = new Map<string, Set<string>>();
    for (const c of Object.values(completion)) {
      if (c.deleted) continue;
      if (!done.has(c.courseId)) done.set(c.courseId, new Set());
      done.get(c.courseId)!.add(c.lessonId);
    }
    return courses.map(c => deriveCourse(c, done.get(c.id) ?? new Set(), overrides[c.id]?.lessonOrder));
  }, [courses, completion, overrides]);

  /** The course you're in the middle of, else the first course that still has a lesson to do. */
  const current: CourseView | undefined = useMemo(
    () => views.find(v => v.started && !v.complete) ?? views.find(v => v.next),
    [views],
  );

  // The built-in courses' lesson text comes from the server once per page load; database courses carry their own.
  useEffect(() => {
    let on = true;
    void loadPublicText().then(t => { if (on) setServed(t); });
    // index after the palette has painted, so opening it never waits on the first build
    const t = setTimeout(() => { if (on) setIndexReady(true); }, 60);
    return () => { on = false; clearTimeout(t); };
  }, []);
  const lessonIndex: LessonDoc[] = useMemo(() => {
    if (!indexReady) return [];
    const bodies = new Map(owned.map(o => [o.meta.id, o.bodies]));
    return lessonDocs(views.map(v => v.meta), id => bodies.get(id), served ?? {});
  }, [indexReady, owned, views, served]);
  const visible = useMemo(() => new Set(views.map(v => v.meta.id)), [views]);
  const noteIndex = useMemo(() => Object.values(noteRecs)
    .filter(n => !n.deleted && visible.has(n.courseId))
    .map(n => ({ ...makeDoc(lessonPlainText(n.body)), note: n })), [noteRecs, visible]);
  const chatIndex = useMemo(() => Object.entries(chatRecs)
    .filter(([, c]) => !c.deleted && visible.has(c.courseId))
    .flatMap(([key, c]) => c.messages.map((m, i) => ({ ...makeDoc(m.role === "user" ? m.content : lessonPlainText(m.content)), key, chat: c, role: m.role, i }))), [chatRecs, visible]);

  const go = useCallback((href: string) => {
    close();
    const to = new URL(href, window.location.href);
    // a search result in the lesson already open: show the match without reloading the page
    if (to.pathname === window.location.pathname && to.searchParams.has("find")) {
      window.history.replaceState(window.history.state, "", to.pathname + to.search);
      window.dispatchEvent(new Event("coursehub:find"));
      return;
    }
    router.push(href);
  }, [close, router]);
  const lessonHref = (courseId: string, lessonId: string) => `/courses/${courseId}/${lessonId}`;

  const mode = typeof window === "undefined" ? "system" : themeMode();
  const resolved = typeof document === "undefined" ? "dark" : document.documentElement.dataset.theme;

  const groups: Group[] = useMemo(() => {
    const query = q.trim();
    const lessonOf = new Map(views.flatMap(v => v.flat.map(l => [`${v.meta.id}/${l.id}`, { v, l }] as const)));
    const ref = (v: CourseView, l: CourseView["flat"][number]) => <span className="opt-ref num">{v.meta.code} L{l.n}</span>;
    const lessonItem = (v: CourseView, l: CourseView["flat"][number]): Item => {
      const sec = v.sections[l.sectionIndex];
      const isNext = v.next?.id === l.id;
      return {
        id: `l:${v.meta.id}:${l.id}`,
        icon: <Icon name={typeIcon[l.type]} />,
        title: <Hl q={query} text={l.title} />,
        sub: `${v.meta.title} · ${sec.title}`,
        state: isNext ? <span className="chip chip-course">Up next</span> : l.done ? <span className="done"><Icon name="check" className="ic-sm" />Done</span> : undefined,
        run: () => go(lessonHref(v.meta.id, l.id)),
      };
    };

    const actions: Item[] = [];
    if (current?.next) {
      const n = current.next;
      actions.push({
        id: "a:resume", icon: <Icon name="play" />, title: "Resume lesson",
        sub: <><Hl q={query} text={n.title} /> · Lesson <span className="num">{n.n}</span></>,
        run: () => go(lessonHref(current.meta.id, n.id)),
      });
    }
    const certCount = views.filter(v => v.complete).length;
    actions.push(
      { id: "a:today", icon: <Icon name="today" />, title: "Go to Today", sub: "Your course and streak", run: () => go("/") },
      { id: "a:create", icon: <Icon name="plus" />, title: "Create a course", sub: "Answer a few questions and AI builds it", run: () => go("/create") },
      { id: "a:library", icon: <Icon name="library" />, title: "Go to Library", sub: `${views.length} ${plural(views.length, "course")}`, run: () => go("/library") },
      { id: "a:trophies", icon: <Icon name="trophy" />, title: "Go to Trophies", sub: `${certCount} ${plural(certCount, "certificate")}`, run: () => go("/trophies") },
    );
    if (current) actions.push({
      id: "a:reward", icon: <Icon name="gift" />, title: "Edit reward…",
      sub: `${current.meta.title} · ${overrides[current.meta.id]?.reward ?? current.meta.reward.title}`,
      run: () => go(`/courses/${current.meta.id}?edit=reward`),
    });
    actions.push(
      { id: "a:settings", icon: <Icon name="settings" />, title: "Settings", sub: "Account, sync and appearance", run: () => go("/settings") },
      {
        id: "a:theme", icon: <Icon name={resolved === "dark" ? "sun" : "moon"} />, title: "Toggle theme",
        sub: `${MODE_LABEL[mode]} · switch to ${MODE_LABEL[NEXT_MODE[mode]]}`, keys: ["⌘", "⇧", "L"],
        run: () => { cycleTheme(); bump(n => n + 1); }, keepOpen: true,
      },
    );

    if (!query) {
      const out: Group[] = [];
      if (actions[0]?.id === "a:resume") out.push({ label: "Resume", items: [actions.shift()!] });
      const sec = current?.currentSection ?? undefined;
      if (current && sec) out.push({ label: sec.title, items: sec.lessons.map(l => lessonItem(current, l)) });
      out.push({ label: "Actions", items: actions });
      return out;
    }

    const out: Group[] = [];
    const lessons = views
      .flatMap(v => v.flat.map(l => ({ v, l, s: score(query, l.title) })))
      .filter(x => x.s > 0)
      .sort((a, b) => b.s - a.s || Number(b.v.next?.id === b.l.id) - Number(a.v.next?.id === a.l.id) || a.l.n - b.l.n);
    if (lessons.length) out.push({
      label: "Lessons", more: lessons.length > 4 ? `${lessons.length - 4} more` : undefined,
      items: lessons.slice(0, 4).map(x => lessonItem(x.v, x.l)),
    });

    const shownTitles = new Set(lessons.slice(0, 4).map(x => `${x.v.meta.id}/${x.l.id}`));
    // full-text results follow the deferred query, so typing stays quick while they catch up
    const fq = fulltextQuery(dq), tq = dq.trim();
    if (fq) {
      const take = <T,>(key: keyof typeof SHOWN, all: T[]) => {
        const n = open[key] ? EXPANDED : SHOWN[key];
        return { items: all.slice(0, n), more: all.length > n ? all.length - n : 0 };
      };
      const moreOf = (key: string, more: number) => (more ? { more: `${more} more`, expand: key } : {});

      const textHits = lessonIndex
        .filter(d => !shownTitles.has(`${d.courseId}/${d.lessonId}`))
        .map(d => ({ d, n: countHits(d.folded, fq), at: lessonOf.get(`${d.courseId}/${d.lessonId}`) }))
        .filter((x): x is { d: LessonDoc; n: number; at: { v: CourseView; l: CourseView["flat"][number] } } => x.n > 0 && !!x.at)
        .sort((a, b) => Number(b.at.v === current) - Number(a.at.v === current) || b.n - a.n || a.at.l.n - b.at.l.n);
      const text = take("text", textHits);
      if (text.items.length) out.push({
        label: "In lesson text", ...moreOf("text", text.more),
        items: text.items.map(({ d, at: { v, l } }) => ({
          id: `t:${v.meta.id}:${l.id}`, icon: <Icon name={typeIcon[l.type]} />, two: true,
          title: <>{l.title}{ref(v, l)}</>, sub: <Hl q={tq} text={snippet(d.text, tq)} />,
          run: () => go(findHref(v.meta.id, l.id, tq)),
        })),
      });

      const hitsIn = <T extends Doc>(docs: T[]) => docs.map(d => ({ d, n: countHits(d.folded, fq) })).filter(x => x.n > 0);
      const noteHits = hitsIn(noteIndex).sort((a, b) => b.d.note.updatedAt.localeCompare(a.d.note.updatedAt));
      const notes = take("notes", noteHits);
      if (notes.items.length) out.push({
        label: "In your notes", ...moreOf("notes", notes.more),
        items: notes.items.flatMap(({ d }) => {
          const at = lessonOf.get(`${d.note.courseId}/${d.note.lessonId}`);
          if (!at) return [];
          return [{
            id: `n:${d.note.id}`, icon: <Icon name="note" />, two: true,
            title: <>{at.l.title}{ref(at.v, at.l)}</>, sub: <Hl q={tq} text={snippet(d.text, tq)} />,
            run: () => go(findHref(at.v.meta.id, at.l.id, tq, { notes: "1" })),
          }];
        }),
      });

      // one result per chat: its first message that matches
      const seen = new Set<string>();
      const chatHits = hitsIn(chatIndex)
        .sort((a, b) => b.d.chat.updatedAt.localeCompare(a.d.chat.updatedAt) || a.d.i - b.d.i)
        .filter(x => !seen.has(x.d.key) && !!seen.add(x.d.key));
      const chats = take("chats", chatHits);
      if (chats.items.length) out.push({
        label: "In tutor chats", ...moreOf("chats", chats.more),
        items: chats.items.flatMap(({ d }) => {
          const at = lessonOf.get(`${d.chat.courseId}/${d.chat.lessonId}`);
          if (!at) return [];
          return [{
            id: `h:${d.key}`, icon: <Icon name="bot" />, two: true,
            title: <>{at.l.title}{ref(at.v, at.l)}</>,
            sub: <>{d.role === "user" ? "You" : "Tutor"}: <Hl q={tq} text={snippet(d.text, tq, 28)} /></>,
            run: () => go(findHref(at.v.meta.id, at.l.id, tq, { chat: d.key })),
          }];
        }),
      });
    }

    const crs = views
      .map(v => ({ v, s: Math.max(score(query, v.meta.title), score(query, v.meta.code)), hits: v.flat.filter(l => score(query, l.title) > 0).length }))
      .filter(x => x.s > 0 || x.hits > 0)
      .sort((a, b) => b.s - a.s || b.hits - a.hits);
    if (crs.length) out.push({
      label: "Courses",
      items: crs.map(({ v, hits }) => ({
        id: `c:${v.meta.id}`, icon: <Icon name="course" />, title: <Hl q={query} text={v.meta.title} />,
        sub: <><span className="num">{v.done}/{v.total}</span> {plural(v.total, "lesson")}{hits ? <> · {hits} matching {plural(hits, "lesson")}</> : null}</>,
        run: () => go(`/courses/${v.meta.id}`),
      })),
    });

    const acts = actions.filter(a => score(query, a.title as string) > 0 || (a.id === "a:resume" && score(query, current!.next!.title) > 0));
    if (acts.length) out.push({ label: "Actions", items: acts });
    return out;
  }, [q, dq, views, current, go, mode, resolved, overrides, lessonIndex, noteIndex, chatIndex, open]);

  const flat = useMemo(() => groups.flatMap(g => g.items), [groups]);
  const active = flat.length ? Math.min(sel, flat.length - 1) : -1;
  // Items without their own shortcut get ⌘1..⌘9 in reading order.
  const quick = useMemo(() => flat.filter(i => !i.keys).slice(0, 9), [flat]);

  const trimmed = q.trim();
  // lesson text still loading: say so rather than "no matches"
  const pending = !!fulltextQuery(trimmed) && (!indexReady || served === null || dq !== q);
  const closest = useMemo(() => {
    if (!trimmed || flat.length) return null;
    let best: { title: string; s: number } | null = null;
    for (const v of views) for (const s of v.sections) {
      const sc = score(trimmed, s.title);
      if (sc > 0 && (!best || sc > best.s)) best = { title: s.title, s: sc };
    }
    return best?.title ?? null;
  }, [trimmed, flat.length, views]);

  // Focus on open, return focus on close.
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();
    return () => { if (prev && document.contains(prev)) prev.focus(); };
  }, []);
  // A navigation (back button, link) dismisses the palette.
  const first = useRef(pathname);
  useEffect(() => { if (pathname !== first.current) close(); }, [pathname, close]);

  const placeCaret = useCallback(() => {
    const input = inputRef.current, mirror = mirrorRef.current, caret = caretRef.current;
    if (!input || !mirror || !caret) return;
    mirror.textContent = input.value.slice(0, input.selectionStart ?? input.value.length);
    const pad = parseFloat(getComputedStyle(input.parentElement!).paddingLeft) || 0;
    caret.style.left = `${pad + 1 + mirror.getBoundingClientRect().width - input.scrollLeft}px`;
    caret.style.display = input.selectionStart !== input.selectionEnd ? "none" : "";
  }, []);
  useEffect(() => {
    placeCaret();
    document.addEventListener("selectionchange", placeCaret);
    void document.fonts?.ready.then(placeCaret);
    return () => document.removeEventListener("selectionchange", placeCaret);
  }, [placeCaret]);
  useEffect(placeCaret, [q, placeCaret]);

  const move = (i: number) => {
    if (!flat.length) return;
    const n = (i + flat.length) % flat.length;
    setSel(n);
    requestAnimationFrame(() => listRef.current?.querySelector(`#opt-${n}`)?.scrollIntoView({ block: "nearest" }));
  };
  const runItem = (it: Item | undefined) => { if (!it) return; it.run(); if (!it.keepOpen) close(); };

  // Capture phase so Esc and ⌘1..9 work wherever focus is, without leaking to the page behind.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); close(); }
      else if ((e.metaKey || e.ctrlKey) && !e.shiftKey && /^[1-9]$/.test(e.key) && quick[+e.key - 1]) { e.preventDefault(); runItem(quick[+e.key - 1]); }
      else if (e.key === "Tab") { e.preventDefault(); inputRef.current?.focus(); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  let idx = -1;
  let quickN = 0;
  return (
    <>
      <div className="scrim pal-scrim" aria-hidden="true" />
      <div className="pal-wrap" style={{ ["--search-ic" as string]: SEARCH_IC }} onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
        <div className="popover pal" role="dialog" aria-modal="true" aria-label="Search CourseHub">
          <div className="pal-head">
            <Icon name="search" />
            <label className="q">
              <span className="mirror" ref={mirrorRef} aria-hidden="true" />
              <i className="caret" ref={caretRef} aria-hidden="true" />
              <input
                ref={inputRef} type="text" value={q} role="combobox" aria-expanded="true" aria-controls="pal-list"
                aria-autocomplete="list" aria-activedescendant={active >= 0 ? `opt-${active}` : undefined}
                autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="go" placeholder="Search lessons, notes, tutor chats"
                onChange={e => { setQ(e.target.value); setSel(0); setOpen({}); }}
                onKeyDown={e => {
                  if (e.key === "ArrowDown") { e.preventDefault(); move(active + 1); }
                  else if (e.key === "ArrowUp") { e.preventDefault(); move(active - 1); }
                  else if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); runItem(flat[active]); }
                }}
                onKeyUp={placeCaret} onClick={placeCaret} onSelect={placeCaret} onFocus={placeCaret}
              />
            </label>
            <kbd className="esc">esc</kbd>
            <button type="button" className="pal-cancel" onClick={close}>Cancel</button>
          </div>

          <div className="pal-list" id="pal-list" role="listbox" aria-label="Results" ref={listRef}>
            {!flat.length && trimmed && pending ? (
              <div className="none" role="status"><Icon name="search" /><h3>Searching lesson text…</h3></div>
            ) : !flat.length && trimmed ? (
              <div className="none" role="status">
                <Icon name="search" />
                <h3>No matches for “{trimmed}”</h3>
                <p>
                  {closest
                    ? <>Try a broader term, like <b style={{ fontWeight: 500, color: "var(--ink)" }}>{closest}</b>, or open a course from the Library.</>
                    : <>Try a broader term, or open a course from the Library.</>}
                </p>
              </div>
            ) : groups.map((g, gi) => (
              <div className="grp" role="group" aria-labelledby={`pal-g${gi}`} key={g.label}>
                <div className="grp-l" id={`pal-g${gi}`}>
                  {g.label}
                  {g.more && (g.expand
                    ? <button type="button" className="grp-more" onMouseDown={e => e.preventDefault()} onClick={() => { const k = g.expand!; setOpen(o => ({ ...o, [k]: true })); inputRef.current?.focus(); }}>{g.more}</button>
                    : <span>{g.more}</span>)}
                </div>
                {g.items.map(it => {
                  const i = ++idx;
                  const keys = it.keys ?? (++quickN <= 9 ? [mod, String(quickN)] : undefined);
                  return (
                    <div
                      key={it.id} id={`opt-${i}`} className={it.two ? "opt two" : "opt"} role="option" aria-selected={i === active}
                      onMouseMove={() => { if (i !== sel) setSel(i); }} onClick={() => runItem(it)}
                    >
                      {it.icon}
                      <span className="opt-main"><span className="opt-t">{it.title}</span>{it.sub != null && <span className="opt-c">{it.sub}</span>}</span>
                      <span className="opt-r">
                        {it.state}
                        {keys && <Keys keys={keys} />}
                        <Keys keys={["↵"]} go />
                        {!it.state && <span className="opt-m"><Icon name="right" /></span>}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <footer className="pal-foot">
            <div className="hints">
              <span><kbd className="sym">↑</kbd><kbd className="sym">↓</kbd>to navigate</span>
              <span><kbd className="sym">↵</kbd>to open</span>
              <span><kbd>esc</kbd>to close</span>
            </div>
            <span aria-live="polite">{trimmed ? (flat.length ? <><span className="num">{flat.length}</span> {plural(flat.length, "result")}</> : "No results") : ""}</span>
          </footer>
        </div>
      </div>
    </>
  );
}
