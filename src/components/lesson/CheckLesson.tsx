"use client";
import "@/styles/screens/lesson-practice.css";
import { useEffect, useRef, useState } from "react";
import { Icon, typeIcon, typeLabel } from "@/components/icons";
import type { LessonMeta } from "@/lib/content/schema";
import { isAnswered, nextOpen, readRun, rightOnSecond, runScore, RUN_PART, type AnswerState } from "@/lib/quiz";
import { useCourse } from "@/components/providers";
import { toast } from "@/components/shell/Toasts";
import { courseStore, useApp, useHydrated } from "@/lib/store/hooks";
import { lessonKey } from "@/lib/store/types";
import { passed } from "@/lib/domain/rule";
import { itemConcepts, questionId } from "@/lib/practice/items";
import { recordAnswer } from "@/lib/practice/record";
import { gradedAnswer, QuestionItem, type AnswerResult } from "@/components/practice/QuestionItem";
import { usePunch } from "@/components/practice/Punch";
import { useLessonActions } from "./LessonActions";

type Check = Extract<LessonMeta, { type: "check" }>;

const typing = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

/**
 * design/screens/lesson-quiz.html: one question at a time, instant feedback, summary at the end. Questions can be
 * skipped and gone back to. The run is saved with the learner's progress, so it opens where they left it (or on their
 * score) until they choose to try the check again. Every answer is also saved as an attempt.
 */
export function CheckLesson({ lesson }: { lesson: Check }) {
  const { questions } = lesson;
  const n = questions.length;
  const { courseId, lessonId, done, markComplete } = useLessonActions();
  const course = useCourse(courseId);
  const hydrated = useHydrated();
  const saveWork = useApp(s => s.saveWork);
  const saveState = useApp(s => s.saveState);
  const savedKey = `${courseId}/${lessonId}/${RUN_PART}`;
  const data = useApp(s => s.records.saved[savedKey]?.data);
  const wasPassed = useApp(s => !!s.records.work[lessonKey(courseId, lessonId)]?.passed);
  const run = readRun(data);
  const punch = usePunch(courseId);

  const ids = questions.map((q, i) => questionId(lessonId, q, i));
  const states = ids.map(id => run.answers[id]);
  const answered = states.map(isAnswered);
  const all = answered.every(Boolean);

  // Where the learner is; n is the score. Until they move or answer, it follows the saved run, which can still be
  // arriving from their account.
  const [moved, setMoved] = useState<{ to: number; focus: boolean } | null>(null);
  const firstOpen = answered.indexOf(false);
  const at = moved && (moved.to < n || all) ? moved.to : firstOpen < 0 ? n : firstOpen;
  const finished = at === n;
  const cur = finished ? undefined : questions[at];

  const bar = useRef<HTMLDivElement>(null);
  const patch = (id: string, p: AnswerState) => {
    // read the newest run: a grade can come back after the learner has moved on
    const now = readRun(courseStore.getState().records.saved[savedKey]?.data);
    if (now.id !== run.id) return;
    saveState(courseId, lessonId, RUN_PART, { ...now, answers: { ...now.answers, [id]: { ...now.answers[id], ...p } } });
  };

  const record = (i: number, r: AnswerResult) => {
    const q = questions[i];
    punch(recordAnswer({
      courseId, lessonId, itemId: ids[i], kind: q.kind ?? "choice", concepts: itemConcepts(lesson, q.concepts),
      score: r.score, first: r.first, source: "lesson", answer: r.answer, note: r.note, reviewable: true,
    }));
  };

  const onState = (p: AnswerState) => {
    // answering holds this question on screen; a grade that comes back late must not pull the learner back to it
    setMoved(m => m ?? { to: at, focus: false });
    patch(ids[at], p);
  };
  const onAnswer = (r: AnswerResult) => record(at, r);

  const go = (to: number, focus = false) => {
    // a graded written answer counts once the learner leaves it, however they leave
    const left = ids[at] ? readRun(courseStore.getState().records.saved[savedKey]?.data).answers[ids[at]] : undefined;
    const graded = left && gradedAnswer(left);
    if (graded) { patch(ids[at], { first: graded.score }); record(at, graded); }
    setMoved({ to, focus });
    if (bar.current && bar.current.getBoundingClientRect().top < 56) bar.current.scrollIntoView({ block: "start" });
  };

  const upNext = nextOpen(answered, at);
  const onward = () => go(upNext ?? n, true);
  const canNext = at < n - 1 || (at === n - 1 && all);

  // ← and → move between questions
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.defaultPrevented || typing(e.target)) return;
      if ((e.target as HTMLElement | null)?.closest?.("[role=dialog], [role=menu], .tutor, .ln")) return;
      if (e.key === "ArrowLeft" && at > 0) { e.preventDefault(); go(at - 1); }
      if (e.key === "ArrowRight" && canNext) { e.preventDefault(); go(at + 1); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });

  const restart = () => {
    const before = data;
    saveState(courseId, lessonId, RUN_PART, { id: crypto.randomUUID(), answers: {} });
    setMoved({ to: 0, focus: true });
    toast({
      title: "Check started again", sub: "Your last answers were cleared",
      action: { label: "Undo", undo: true, onClick: () => { if (before) saveState(courseId, lessonId, RUN_PART, before); setMoved({ to: n, focus: false }); } },
    });
  };

  const total = runScore(states);
  const seconds = states.filter(rightOnSecond).length;
  const mark = course?.passPercent;
  useEffect(() => {
    if (finished && mark && !wasPassed && passed(total, n, mark)) saveWork(courseId, lessonId, { passed: true });
  }, [finished, mark, wasPassed, total, n, saveWork, courseId, lessonId]);

  return (
    <>
      <h1 className="l-title">{lesson.title}</h1>
      <div className="meta l-meta">
        <span><Icon name={typeIcon.check} />{typeLabel.check}</span>
        <span><Icon name="user" />{lesson.source.name}</span>
        <span><span className="num">{n}</span> {n === 1 ? "question" : "questions"}</span>
      </div>

      {/* the saved run is only known in the browser: hold the space until then rather than flash question 1 */}
      <div className="chk" data-ready={hydrated || undefined}>
        <div className="qprog has-nav" ref={bar}>
          <span aria-live="polite">{finished ? <>Your score</> : <>Question <span className="num">{at + 1}</span> of <span className="num">{n}</span></>}</span>
          <div className="segs" role="group" aria-label="Go to a question" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
            {questions.map((_, i) => (
              <button key={ids[i]} type="button" className={`${answered[i] ? "on" : ""}${i === at ? " cur" : ""}`} aria-current={i === at ? "step" : undefined}
                aria-label={`Question ${i + 1}, ${answered[i] ? "answered" : "not answered"}`} title={`Question ${i + 1}`} onClick={() => go(i)}><i /></button>
            ))}
          </div>
          {n > 1 && (
            <span className="q-nav">
              <button type="button" className="btn btn-ghost btn-sm" aria-disabled={at === 0 || undefined} aria-label="Previous question" title="Previous question (←)" onClick={() => { if (at > 0) go(at - 1); }}><Icon name="left" />Back</button>
              <button type="button" className="btn btn-ghost btn-sm" aria-disabled={!canNext || undefined} aria-label={at === n - 1 ? "Your score" : "Next question"} title={at === n - 1 ? "Your score (→)" : "Next question (→)"} onClick={() => { if (canNext) go(at + 1); }}>Next<Icon name="right" /></button>
            </span>
          )}
        </div>

        {!cur ? (
          <section className="q-sum" aria-label="Score" role="status">
            <p className="big"><span className="num">{total}</span> of <span className="num">{n}</span> {n === 1 ? "point" : "points"}</p>
            <p>{seconds > 0 && <><span className="num">{seconds}</span> came right on the second try, for half a point{seconds > 1 ? " each" : ""}. </>}{total === n ? "Every answer landed first time." : "Missed questions come back in your review on the Practice page, so the ideas stick."} Your answers are saved until you try the check again.</p>
            <div className="q-foot">
              <button className="btn btn-ghost" onClick={restart}><Icon name="refresh" />Try again</button>
              <span className="acts">
                <button className="btn btn-lg" onClick={() => go(0)}>Review answers</button>
                <button className={`btn btn-lg ${done ? "" : "btn-primary"}`} onClick={markComplete}>{done ? <><Icon name="check" />Completed</> : <>Mark complete</>}</button>
              </span>
            </div>
          </section>
        ) : (
          <div className="q-wrap" key={`${run.id}-${ids[at]}`}>
            <QuestionItem question={cur} itemId={ids[at]} courseId={courseId} lessonId={lessonId} state={states[at]} onState={onState} onAnswer={onAnswer} onNext={onward}
              nextLabel={upNext === null ? "See your score" : upNext < at ? `Go to question ${upNext + 1}` : "Continue"} keys halfPoint focusField={moved ? moved.focus : true} />
          </div>
        )}
      </div>
    </>
  );
}
