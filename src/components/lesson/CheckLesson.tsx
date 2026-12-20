"use client";
import "@/styles/screens/lesson-practice.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon, typeIcon, typeLabel } from "@/components/icons";
import type { LessonMeta } from "@/lib/content/schema";
import { newRun, recordFirstTry, score } from "@/lib/quiz";
import { useCourse } from "@/components/providers";
import { useApp } from "@/lib/store/hooks";
import { passed } from "@/lib/domain/rule";
import { itemConcepts, questionId } from "@/lib/practice/items";
import { recordAnswer } from "@/lib/practice/record";
import { QuestionItem, type AnswerResult } from "@/components/practice/QuestionItem";
import { usePunch } from "@/components/practice/Punch";
import { useLessonActions } from "./LessonActions";

type Check = Extract<LessonMeta, { type: "check" }>;

/** design/screens/lesson-quiz.html: one question at a time, instant feedback, summary at the end. Every answer is saved as an attempt. */
export function CheckLesson({ lesson }: { lesson: Check }) {
  const { questions } = lesson;
  const { courseId, lessonId, done, markComplete } = useLessonActions();
  const course = useCourse(courseId);
  const saveWork = useApp(s => s.saveWork);
  const punch = usePunch(courseId);
  const [q, setQ] = useState(0);
  const [run, setRun] = useState(() => newRun(questions.length));
  // partial credit for written answers: the run keeps right/wrong, this keeps the score
  const [scores, setScores] = useState<(number | null)[]>(() => questions.map(() => null));
  const [rightNow, setRightNow] = useState(false);
  const [finished, setFinished] = useState(false);
  const [round, setRound] = useState(0);
  const top = useRef<HTMLHeadingElement>(null);

  const cur = questions[Math.min(q, questions.length - 1)];
  const curId = questionId(lessonId, cur, q);

  const onAnswer = useCallback((r: AnswerResult) => {
    setRun(x => recordFirstTry(x, q, r.score >= 0.7));
    if (r.first) setScores(s => { const n = s.slice(); if (n[q] === null) n[q] = r.score; return n; });
    setRightNow(r.score >= 0.7 || cur.kind === "written");
    const ups = recordAnswer({
      courseId, lessonId, itemId: curId, kind: cur.kind ?? "choice", concepts: itemConcepts(lesson, cur.concepts),
      score: r.score, first: r.first, source: "lesson", answer: r.answer, note: r.note, reviewable: true,
    });
    punch(ups);
  }, [q, cur, curId, courseId, lessonId, lesson, punch]);

  const advance = useCallback(() => {
    setRightNow(false);
    if (q + 1 < questions.length) setQ(q + 1); else setFinished(true);
  }, [q, questions.length]);
  const restart = () => { setQ(0); setRun(newRun(questions.length)); setScores(questions.map(() => null)); setFinished(false); setRightNow(false); setRound(r => r + 1); };

  const n = questions.length;
  const total = scores.some((s, i) => s !== null && questions[i].kind === "written")
    ? Math.round(scores.reduce<number>((a, s) => a + (s ?? 0), 0) * 10) / 10
    : score(run);
  const mark = course?.passPercent;
  useEffect(() => {
    if (finished && mark && passed(total, n, mark)) saveWork(courseId, lessonId, { passed: true });
  }, [finished, mark, total, n, saveWork, courseId, lessonId]);
  const segOn = (i: number) => finished || i < q || (i === q && rightNow);

  return (
    <>
      <h1 className="l-title" ref={top}>{lesson.title}</h1>
      <div className="meta l-meta">
        <span><Icon name={typeIcon.check} />{typeLabel.check}</span>
        <span><Icon name="user" />{lesson.source.name}</span>
        <span><span className="num">{n}</span> {n === 1 ? "question" : "questions"}</span>
      </div>

      <div className="qprog">
        <span>{finished ? <>Done</> : <>Question <span className="num">{q + 1}</span> of <span className="num">{n}</span></>}</span>
        <span className="segs" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
          {questions.map((_, i) => <i key={i} className={segOn(i) ? "on" : ""} />)}
        </span>
      </div>

      {finished ? (
        <section className="q-sum" aria-label="Score" role="status">
          <p className="big"><span className="num">{total}</span> of <span className="num">{n}</span> on the first try</p>
          <p>{total === n ? "Every answer landed first time." : "Retries are free. Missed questions come back in your review on the Practice page, so the ideas stick."}</p>
          <div className="q-foot">
            <button className="btn" onClick={restart}><Icon name="refresh" />Go through again</button>
            <span className="acts">
              <button className={`btn btn-lg ${done ? "" : "btn-primary"}`} onClick={markComplete}>{done ? <><Icon name="check" />Completed</> : <>Mark complete</>}</button>
            </span>
          </div>
        </section>
      ) : (
        <div className="q-wrap" key={`${round}-${q}`}>
          <QuestionItem question={cur} itemId={curId} courseId={courseId} lessonId={lessonId} onAnswer={onAnswer} onNext={advance} nextLabel={q + 1 < n ? "Continue" : "See your score"} keys />
        </div>
      )}
    </>
  );
}
