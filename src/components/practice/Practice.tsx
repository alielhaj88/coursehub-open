"use client";
import { MathText } from "@/components/MathText";
import "@/styles/screens/practice.css";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AppFrame } from "@/components/shell/AppFrame";
import { MobileHead, SearchAction } from "@/components/shell/MobileHead";
import { Sk } from "@/components/shell/Skeleton";
import { Icon } from "@/components/icons";
import { useCourses } from "@/components/providers";
import { useApp, useHydrated } from "@/lib/store/hooks";
import type { CourseMeta } from "@/lib/content/schema";
import { band, bandLabel } from "@/lib/practice/mastery";
import { useMastery, useReview } from "@/lib/practice/hooks";
import { buildSession, mistakes } from "@/lib/practice/session";
import { findLesson, type PracticeItem } from "@/lib/practice/items";
import { fmtDate } from "@/lib/domain/format";
import { ConceptRing } from "./ConceptRing";
import { Session } from "./Session";
import { TeachLauncher } from "./TeachLauncher";
import { TeachSession } from "./TeachSession";

const mobileHead = <MobileHead title="Practice" actions={<SearchAction />} />;

export function PracticeLoading() {
  return (
    <AppFrame active="practice" mobileHead={mobileHead} head={<header className="page-head"><h1>Practice</h1><Sk w={260} /></header>}>
      <div className="px-skel"><Sk w="100%" h={120} /><Sk w="100%" h={220} /></div>
    </AppFrame>
  );
}

/** Courses with something to practise: questions or cards, or attempts already. */
function usePracticeCourses() {
  const courses = useCourses();
  const attempts = useApp(s => s.records.attempt);
  return useMemo(() => {
    const touched = new Map<string, string>();
    for (const a of Object.values(attempts)) if (!a.deleted && (touched.get(a.courseId) ?? "") < a.at) touched.set(a.courseId, a.at);
    return courses
      .filter(c => c.sections.some(s => s.lessons.some(l => l.type === "check" || l.cards?.length)))
      .sort((a, b) => (touched.get(b.id) ?? "").localeCompare(touched.get(a.id) ?? "") || Number(!!b.private) - Number(!!a.private));
  }, [courses, attempts]);
}

/** The Practice page: today's review, weak spots and past mistakes for one course, and the sessions they start. */
export function Practice() {
  const hydrated = useHydrated();
  const list = usePracticeCourses();
  const params = useSearchParams();
  const router = useRouter();
  const courseId = params.get("course") ?? list[0]?.id;
  const meta = list.find(c => c.id === courseId) ?? list[0];
  const concept = params.get("concept") ?? undefined;
  const teach = params.get("teach") ?? undefined;
  if (!hydrated) return <PracticeLoading />;
  if (!meta) {
    return (
      <AppFrame active="practice" mobileHead={mobileHead} head={<header className="page-head"><h1>Practice</h1><p>Nothing to practise yet.</p></header>}>
        <section className="panel px-empty"><h2>Practice starts with a check.</h2><p>Answer a check in any course and the questions you miss come back here for review.</p><Link className="btn btn-lg" href="/library"><Icon name="library" />Library</Link></section>
      </AppFrame>
    );
  }
  const pickCourse = (id: string) => router.replace(`/practice?course=${id}`);
  return <PracticeFor key={`${meta.id}|${concept ?? ""}|${teach ?? ""}`} meta={meta} courses={list} onCourse={pickCourse} concept={concept} teach={teach} />;
}

function PracticeFor({ meta, courses, onCourse, concept, teach }: { meta: CourseMeta; courses: CourseMeta[]; onCourse: (id: string) => void; concept?: string; teach?: string }) {
  const m = useMastery(meta)!;
  const rv = useReview(meta)!;
  const router = useRouter();
  // Teach me: a named concept, or the weakest one (then the first not yet practised)
  const [teaching, setTeaching] = useState<string | null>(() => {
    if (!teach) return null;
    if (teach !== "auto") return m.concepts.has(teach) ? teach : null;
    return m.weak[0] ?? [...m.concepts.values()].find(c => !m.mastery.get(c.id)?.attempts)?.id ?? [...m.concepts.keys()][0] ?? null;
  });
  const endTeach = () => { setTeaching(null); router.replace(`/practice?course=${meta.id}`); };
  const reviews = useApp(s => s.records.review);
  const [session, setSession] = useState<{ title: string; items: PracticeItem[]; concept?: string } | null>(() => {
    if (!concept) return null;
    const items = buildSession({ items: rv.items, due: rv.due, attempts: m.attempts, concept });
    return items.length ? { title: m.concepts.get(concept)?.title ?? "Practice", items, concept } : null;
  });
  const startReview = () => setSession({ title: "Today’s review", items: buildSession({ items: rv.items, due: rv.due, attempts: m.attempts }) });
  const startConcept = (id: string) => {
    const items = buildSession({ items: rv.items, due: rv.due, attempts: m.attempts, concept: id });
    if (items.length) setSession({ title: m.concepts.get(id)?.title ?? "Practice", items, concept: id });
  };
  const nextDue = useMemo(() => Object.values(reviews).filter(r => r.courseId === meta.id && !r.deleted && rv.items.has(r.itemId)).map(r => r.due).sort()[0], [reviews, meta.id, rv.items]);
  const miss = mistakes(m.attempts, 12);

  if (teaching) {
    return (
      <AppFrame active="practice" className="px-focus" mobileHead={<MobileHead title="Teach me" back="/practice" backLabel="Practice" />}>
        <TeachSession meta={meta} concept={teaching} onExit={endTeach} />
      </AppFrame>
    );
  }

  if (session) {
    return (
      <AppFrame active="practice" className="px-focus" mobileHead={<MobileHead title={session.title} back="/practice" backLabel="Practice" />}>
        <Session meta={meta} title={session.title} items={session.items} focus={session.concept} onExit={() => setSession(null)} />
      </AppFrame>
    );
  }

  const practisable = [...m.concepts.values()].filter(c => [...rv.items.values()].some(it => it.concepts.includes(c.id)));
  const conceptRows = (m.weak.length ? m.weak.map(id => m.concepts.get(id)!).filter(Boolean) : practisable.filter(c => !m.mastery.get(c.id)?.attempts).slice(0, 5));

  return (
    <AppFrame
      active="practice" mobileHead={mobileHead} railLabel="Concepts"
      head={
        <header className="page-head">
          <h1>Practice</h1>
          <p>{rv.due.length ? <><span className="num">{rv.due.length}</span> {rv.due.length === 1 ? "item is" : "items are"} due for review today.</> : "Nothing is due today. Weak spots and past mistakes are below."}</p>
        </header>
      }
      rail={<PracticeRail meta={meta} />}
    >
      {courses.length > 1 && (
        <div className="seg px-course" role="group" aria-label="Course">
          {courses.map(c => <button key={c.id} type="button" title={c.title} aria-pressed={c.id === meta.id} onClick={() => onCourse(c.id)}>{c.title.split(":")[0]}</button>)}
        </div>
      )}

      <section className="panel px-review" aria-label="Review">
        <div className="pr-l">
          <h2>{rv.due.length ? "Today’s review" : "You’re up to date"}</h2>
          <p>{rv.due.length
            ? <>Questions you missed and flashcards, scheduled so each comes back just before you’d forget it.</>
            : rv.queued ? <>Next review on <span className="tnum">{nextDue ? fmtDate(nextDue) : "a later day"}</span>. <span className="num">{rv.queued}</span> items are in your review queue.</> : <>Missed questions and flashcards will collect here as you study.</>}</p>
        </div>
        <div className="pr-r">
          {rv.due.length > 0 && <span className="pr-n"><span className="num">{rv.due.length}</span><small>due</small></span>}
          <button className={`btn btn-lg ${rv.due.length ? "btn-primary" : ""}`} disabled={!rv.due.length} onClick={startReview}><Icon name="practice" />Start review</button>
        </div>
      </section>

      {conceptRows.length > 0 && (
        <section className="px-blk" aria-labelledby="ws-h">
          <div className="section-head"><h3 id="ws-h">{m.weak.length ? "Weak spots" : "Not practised yet"}</h3><span>{m.weak.length ? "Lowest mastery first" : "Start anywhere"}</span></div>
          <div className="panel px-rows">
            {conceptRows.map(c => {
              const v = m.mastery.get(c.id);
              const sec = meta.sections.find(s => s.id === c.section);
              return (
                <div key={c.id} className="px-row">
                  <ConceptRing score={v?.score ?? null} peak={v?.peak} size={22} />
                  <span className="pxr-t"><b>{c.title}</b><span>{sec?.title ?? ""}{v?.score != null && <> · {bandLabel(band(v.score))} <span className="num">{v.score}</span></>}{v && v.peak != null && v.score != null && v.peak - v.score >= 5 && <> · faded <span className="num">{v.peak - v.score}</span></>}</span></span>
                  <span className="acts">
                    <TeachLauncher meta={meta} concept={c.id} compact />
                    <button className="btn btn-sm" onClick={() => startConcept(c.id)}>Practise</button>
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {miss.length > 0 && (
        <section className="px-blk" aria-labelledby="mk-h">
          <div className="section-head"><h3 id="mk-h">Mistakes</h3><span>First tries that missed, newest first</span></div>
          <div className="panel px-rows">
            {miss.map(a => {
              const it = rv.items.get(a.itemId);
              const lesson = findLesson(meta, a.lessonId);
              const q = it?.type === "question" ? it.question : null;
              if (!q) return null;
              const right = q.kind === "numeric" ? `${q.answer}${q.unit ? ` ${q.unit}` : ""}` : q.kind === "written" ? "See the model answer" : q.options[q.answer];
              return (
                <div key={a.id} className="px-row px-miss">
                  <span className="pxm-ic"><Icon name="x" /></span>
                  <span className="pxr-t">
                    <b><MathText text={q.prompt} /></b>
                    <span className="pxm-a"><span>You: {a.answer ?? "No answer kept"}</span><span>Right: {right}</span></span>
                  </span>
                  {lesson && <Link className="btn btn-sm btn-ghost" href={`/courses/${meta.id}/${lesson.id}`}>Lesson</Link>}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </AppFrame>
  );
}

/** The rail: how the course's concepts stand, by band. */
function PracticeRail({ meta }: { meta: CourseMeta }) {
  const m = useMastery(meta)!;
  const counts = { mastered: 0, solid: 0, building: 0, shaky: 0, new: 0 } as Record<ReturnType<typeof band>, number>;
  for (const c of m.concepts.values()) counts[band(m.mastery.get(c.id)?.score ?? null)]++;
  const total = m.concepts.size;
  return (
    <>
      <section className="blk">
        <div className="blk-h"><h3>Concepts</h3><span title={meta.title}>{meta.title.split(":")[0]}</span></div>
        <div className="px-bands" aria-hidden="true">
          {(["mastered", "solid", "building", "shaky", "new"] as const).map(b => counts[b] > 0 && <i key={b} className={`b-${b}`} style={{ flexGrow: counts[b] }} />)}
        </div>
        <dl className="facts">
          {(["mastered", "solid", "building", "shaky", "new"] as const).map(b => (
            <div key={b}><dt><ConceptRing score={b === "new" ? null : b === "mastered" ? 95 : b === "solid" ? 78 : b === "building" ? 55 : 25} size={16} />{bandLabel(b)}</dt><dd className="num">{counts[b]}</dd></div>
          ))}
        </dl>
        <p className="px-note">Mastery rises with right answers and falls with misses. It fades slowly when a concept goes unpractised, and less each time you come back to it.</p>
      </section>
      <section className="blk">
        <div className="blk-h"><h3>Teach me</h3><span><span className="num">{total}</span> concepts</span></div>
        <p className="px-note">The tutor quizzes you on your weakest concept, one question at a time, and grades written answers.</p>
        <TeachLauncher meta={meta} />
      </section>
    </>
  );
}
