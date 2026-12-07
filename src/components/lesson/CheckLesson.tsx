"use client";
import "@/styles/screens/lesson-practice.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon, typeIcon, typeLabel } from "@/components/icons";
import type { LessonMeta } from "@/lib/content/schema";
import { newRun, optionForKey, optionLetter, recordFirstTry, score } from "@/lib/quiz";
import { figures } from "./figures";
import { useCourse } from "@/components/providers";
import { useApp } from "@/lib/store/hooks";
import { passed } from "@/lib/domain/rule";
import { useLessonActions } from "./LessonActions";

type Check = Extract<LessonMeta, { type: "check" }>;
const typing = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

/** design/screens/lesson-quiz.html: one question at a time, instant feedback, summary at the end. State is local to the component. */
export function CheckLesson({ lesson }: { lesson: Check }) {
  const { questions } = lesson;
  const { courseId, lessonId, done, markComplete } = useLessonActions();
  const course = useCourse(courseId);
  const saveWork = useApp(s => s.saveWork);
  const [q, setQ] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [run, setRun] = useState(() => newRun(questions.length));
  const [finished, setFinished] = useState(false);
  const top = useRef<HTMLHeadingElement>(null);

  const cur = questions[Math.min(q, questions.length - 1)];
  const answered = picked !== null;
  const right = answered && picked === cur.answer;
  const Fig = cur.figure ? figures[cur.figure] : undefined;

  const pick = useCallback((i: number) => {
    if (finished || picked !== null) return;
    setPicked(i);
    setRun(r => recordFirstTry(r, q, i === cur.answer));
  }, [finished, picked, q, cur.answer]);
  const retry = useCallback(() => setPicked(null), []);
  const advance = useCallback(() => {
    if (q + 1 < questions.length) { setQ(q + 1); setPicked(null); } else setFinished(true);
  }, [q, questions.length]);
  const restart = () => { setQ(0); setPicked(null); setRun(newRun(questions.length)); setFinished(false); };

  // 1-4 / A-D to choose, Enter for Continue or Try again.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target) || finished) return;
      const t = e.target as HTMLElement | null;
      if (e.key === "Enter") {
        if (!answered || t?.closest(".q-foot .btn, a")) return; // a focused button handles its own Enter
        e.preventDefault();
        if (right) advance(); else retry();
        return;
      }
      const i = optionForKey(e.key, cur.options.length);
      if (i !== null) { e.preventDefault(); pick(i); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [finished, answered, right, advance, retry, pick, cur.options.length]);

  const n = questions.length, total = score(run);
  // courses with a pass mark remember that this check was passed; a later weaker run doesn't take it away
  const mark = course?.passPercent;
  useEffect(() => {
    if (finished && mark && passed(total, n, mark)) saveWork(courseId, lessonId, { passed: true });
  }, [finished, mark, total, n, saveWork, courseId, lessonId]);
  const segOn = (i: number) => finished || i < q || (i === q && right);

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
          <p>{total === n ? "Every answer landed first time." : "Retries are free. What counts is that the ideas make sense, so read back over any you missed."}</p>
          <div className="q-foot">
            <button className="btn" onClick={restart}><Icon name="refresh" />Go through again</button>
            <span className="acts">
              <button className={`btn btn-lg ${done ? "" : "btn-primary"}`} onClick={markComplete}>{done ? <><Icon name="check" />Completed</> : <>Mark complete</>}</button>
            </span>
          </div>
        </section>
      ) : (
        <section className="q" aria-label={`Question ${q + 1}`} key={q}>
          <p className="q-text">{cur.prompt}</p>
          {Fig && <div className="q-plot"><Fig /></div>}
          <div className="opts" role="radiogroup" aria-label="Answers">
            {cur.options.map((o, i) => {
              const state = !answered ? "" : i === picked ? (right ? "right" : "wrong") : right ? "dim" : "";
              return (
                <button key={i} className={`opt ${state ? `is-${state}` : ""}`} role="radio" aria-checked={state === "right" || state === "wrong"} aria-disabled={answered || undefined} onClick={() => pick(i)}>
                  <kbd>{optionLetter(i)}</kbd>
                  <span>{o}</span>
                  <span className="mark">{state === "right" ? <Icon name="check" /> : state === "wrong" ? <Icon name="x" /> : null}</span>
                </button>
              );
            })}
          </div>
          {answered && (
            <div className={`fb ${right ? "ok" : "no"}`} role="status">
              <Icon name={right ? "check" : "x"} />
              <div><b>{right ? "Correct" : "Not quite"}</b><p>{cur.explanation}</p></div>
            </div>
          )}
          <div className="q-foot">
            {!answered
              ? <span className="hint"><kbd>A</kbd>–<kbd>{optionLetter(cur.options.length - 1)}</kbd> to answer</span>
              : right ? <span className="hint"><kbd>↵</kbd> to continue</span> : <span className="hint">Retries are free. Only the idea counts.</span>}
            {answered && (right
              ? <button className="btn btn-primary btn-lg" onClick={advance} autoFocus>{q + 1 < n ? "Continue" : "See your score"}<kbd>↵</kbd></button>
              : <button className="btn btn-lg" onClick={retry} autoFocus><Icon name="refresh" />Try again</button>)}
          </div>
        </section>
      )}
    </>
  );
}
