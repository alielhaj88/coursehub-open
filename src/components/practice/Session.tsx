"use client";
import "@/styles/screens/lesson-practice.css";
import "@/styles/screens/practice.css";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import type { CourseMeta } from "@/lib/content/schema";
import { useApp } from "@/lib/store/hooks";
import { courseAttempts } from "@/lib/practice/attempts";
import { masteryByConcept, band, bandLabel, type Mastery } from "@/lib/practice/mastery";
import { recordAnswer } from "@/lib/practice/record";
import { findLesson, type PracticeItem } from "@/lib/practice/items";
import { QuestionItem, type AnswerResult } from "./QuestionItem";
import { ratingScore, type CardRating } from "@/lib/practice/ratings";
import { CardItem } from "./CardItem";
import { ConceptRing } from "./ConceptRing";
import { usePunch } from "./Punch";

/** A focused practice run: one item at a time, the segment bar for progress, and a summary of what moved. */
export function Session({ meta, title, items, focus, onExit }: { meta: CourseMeta; title: string; items: PracticeItem[]; focus?: string; onExit: () => void }) {
  const attempts = useApp(s => s.records.attempt);
  // mastery when the session opened, to show what moved
  const [before] = useState<Map<string, Mastery>>(() => masteryByConcept(courseAttempts(attempts, meta.id)));
  const punch = usePunch(meta.id);
  const [i, setI] = useState(0);
  const [doneMap, setDone] = useState<Record<number, number>>({});
  const [finished, setFinished] = useState(items.length === 0);
  const cur = items[Math.min(i, items.length - 1)];
  const lesson = cur ? findLesson(meta, cur.lessonId) : undefined;

  const next = useCallback(() => { if (i + 1 < items.length) setI(i + 1); else setFinished(true); }, [i, items.length]);
  const onAnswer = useCallback((r: AnswerResult) => {
    if (!cur || cur.type !== "question") return;
    if (r.first) setDone(d => ({ ...d, [i]: r.score }));
    punch(recordAnswer({ courseId: meta.id, lessonId: cur.lessonId, itemId: cur.id, kind: cur.question.kind ?? "choice", concepts: cur.concepts, score: r.score, first: r.first, source: "review", answer: r.answer, note: r.note, reviewable: true }));
  }, [cur, i, meta.id, punch]);
  const onRate = useCallback((rating: CardRating) => {
    if (!cur || cur.type !== "card") return;
    const score = ratingScore(rating);
    setDone(d => ({ ...d, [i]: score }));
    punch(recordAnswer({ courseId: meta.id, lessonId: cur.lessonId, itemId: cur.id, kind: "card", concepts: cur.concepts, score, first: true, source: "review", reviewable: true, grade: rating }));
    next();
  }, [cur, i, meta.id, next, punch]);

  const after = useMemo(() => masteryByConcept(courseAttempts(attempts, meta.id)), [attempts, meta.id]);
  const n = items.length;

  if (finished) {
    const touched = [...new Set(items.flatMap(it => it.concepts))];
    const right = Object.values(doneMap).filter(s => s >= 0.7).length;
    return (
      <div className="px-sess">
        <header className="ps-head"><h1>{title}</h1><button type="button" className="btn btn-ghost btn-sm" onClick={onExit}><Icon name="x" />Close</button></header>
        <section className="ps-sum" role="status">
          <p className="big"><span className="num">{right}</span> of <span className="num">{n}</span> right first time</p>
          <p>{n === 0 ? "Nothing to practise here yet." : "Missed items come back sooner; the rest move further out."}</p>
          {touched.length > 0 && (
            <ul className="ps-moved" aria-label="Concepts practised">
              {touched.map(c => {
                const b0 = before.get(c), a0 = after.get(c);
                const d = (a0?.score ?? 0) - (b0?.score ?? 0);
                return (
                  <li key={c} className={c === focus ? "is-focus" : undefined}>
                    <ConceptRing score={a0?.score ?? null} peak={a0?.peak} size={22} focus={c === focus} punch={band(a0?.score ?? null) !== band(b0?.score ?? null) && d > 0} />
                    <span className="pm-t">{(meta.concepts?.find(x => x.id === c)?.title) ?? findLesson(meta, c.replace(/^lesson-/, ""))?.title ?? c}</span>
                    <span className="pm-b">{a0?.score != null ? bandLabel(band(a0.score)) : ""}</span>
                    <span className={`pm-d num ${d > 0 ? "up" : d < 0 ? "down" : ""}`}>{d > 0 ? `+${d}` : d < 0 ? `${d}` : "0"}</span>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="q-foot"><span /><button className="btn btn-primary btn-lg" onClick={onExit} autoFocus>Done</button></div>
        </section>
      </div>
    );
  }

  return (
    <div className="px-sess">
      <header className="ps-head">
        <h1>{title}</h1>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onExit}><Icon name="x" />End</button>
      </header>
      <div className="qprog">
        <span><span className="num">{i + 1}</span> of <span className="num">{n}</span></span>
        <span className="segs" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
          {items.map((_, k) => <i key={k} className={k < i || doneMap[k] !== undefined ? "on" : ""} />)}
        </span>
      </div>
      {lesson && <p className="ps-from">From <Link href={`/courses/${meta.id}/${lesson.id}`}>{lesson.title}</Link></p>}
      <div className="ps-item" key={`${i}-${cur.id}`}>
        {cur.type === "question"
          ? <QuestionItem question={cur.question} itemId={cur.id} courseId={meta.id} lessonId={cur.lessonId} onAnswer={onAnswer} onNext={next} nextLabel={i + 1 < n ? "Next" : "Finish"} keys inline={cur.origin === "tutor"} />
          : <CardItem card={cur.card} onRate={onRate} keys />}
      </div>
    </div>
  );
}
