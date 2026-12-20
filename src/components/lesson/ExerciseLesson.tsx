"use client";
import { MathText } from "@/components/MathText";
import "@/styles/screens/lesson-practice.css";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, typeIcon, typeLabel } from "@/components/icons";
import type { LessonMeta } from "@/lib/content/schema";
import { courseStore, useApp } from "@/lib/store/hooks";
import { lessonKey, type Completion } from "@/lib/store/types";
import { useLessonActions } from "./LessonActions";
import { PhotoAttach } from "./PhotoAttach";

type Exercise = Extract<LessonMeta, { type: "exercise" }>;
const ratings: { id: NonNullable<Completion["rating"]>; label: string }[] = [
  { id: "nailed", label: "Nailed it" }, { id: "mostly", label: "Mostly" }, { id: "revisit", label: "Need to revisit" },
];
const SAVE_DELAY = 500;

/** design/screens/lesson-exercise.html: goal, given, steps, hints, your work, self-check. */
export function ExerciseLesson({ lesson, children, after }: { lesson: Exercise; children: ReactNode; after?: ReactNode }) {
  const { courseId, lessonId, done, markComplete } = useLessonActions();
  const k = lessonKey(courseId, lessonId);
  const work = useApp(s => s.records.work[k]);
  const completion = useApp(s => s.records.completion[k]);
  const saveWork = useApp(s => s.saveWork), setRating = useApp(s => s.setRating);

  const checked = work?.steps ?? [];
  const toggle = (i: number) => {
    const cur = courseStore.getState().records.work[k]?.steps ?? [];
    saveWork(courseId, lessonId, { steps: cur.includes(i) ? cur.filter(x => x !== i) : [...cur, i].sort((a, b) => a - b) });
  };

  // Autosaving textarea: local text wins while typing, the store value otherwise.
  const [text, setText] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const unsaved = useRef<string | null>(null);
  const save = useCallback(() => {
    clearTimeout(timer.current);
    if (unsaved.current !== null) { saveWork(courseId, lessonId, { text: unsaved.current }); unsaved.current = null; }
    setPending(false);
  }, [saveWork, courseId, lessonId]);
  const onText = (v: string) => {
    setText(v); unsaved.current = v; setPending(true);
    clearTimeout(timer.current); timer.current = setTimeout(save, SAVE_DELAY);
  };
  useEffect(() => () => {
    clearTimeout(timer.current);
    if (unsaved.current !== null) saveWork(courseId, lessonId, { text: unsaved.current });
  }, [saveWork, courseId, lessonId]);

  // The self-check lives in the work record until the lesson is complete, then moves onto the completion.
  const rating = work?.rating ?? completion?.rating;
  useEffect(() => {
    if (done && work?.rating && completion && completion.rating !== work.rating) setRating(courseId, lessonId, work.rating);
  }, [done, work?.rating, completion, setRating, courseId, lessonId]);
  const rate = (r: NonNullable<Completion["rating"]>) => saveWork(courseId, lessonId, { rating: r });

  return (
    <>
      <h1 className="l-title">{lesson.title}</h1>
      <div className="meta l-meta">
        <span><Icon name={typeIcon.exercise} />{typeLabel.exercise}</span>
        <span><Icon name="user" />{lesson.source.name}</span>
      </div>
      <p className="goal"><MathText text={lesson.goal} /></p>

      <section className="blk" aria-labelledby="g-h">
        <div className="blk-h"><h2 className="l-h" id="g-h">Given</h2></div>
        <div className="given"><div className="prose">{children}</div></div>
      </section>

      <section className="blk" aria-labelledby="s-h">
        <div className="blk-h"><h2 className="l-h" id="s-h">Steps</h2><span><span className="num">{checked.filter(i => i < lesson.steps.length).length}</span> of <span className="num">{lesson.steps.length}</span> done</span></div>
        <div className="steps" role="group" aria-label="Steps">
          {lesson.steps.map((t, i) => (
            <button key={i} className="step" role="checkbox" aria-checked={checked.includes(i)} onClick={() => toggle(i)}>
              <span className="cb"><svg viewBox="0 0 12 12"><path d="M2.5 6.25 5 8.5l4.5-5" /></svg></span>
              <span className="st-t"><MathText text={t} /></span>
            </button>
          ))}
        </div>
        {lesson.hints.length > 0 && (
          <details className="hints">
            <summary><Icon name="right" className="chev" />Hints<span className="num">{lesson.hints.length}</span><span className="r">Open only if you are stuck</span></summary>
            <ol>{lesson.hints.map((h, i) => <li key={i}><MathText text={h} /></li>)}</ol>
          </details>
        )}
      </section>

      {after && <div className="blk prose">{after}</div>}

      <section className="blk work" aria-labelledby="w-h">
        <div className="blk-h"><h2 className="l-h" id="w-h">Your work</h2><span aria-live="polite">{pending ? "Saving" : "Saved"}</span></div>
        <textarea className="textarea" aria-label="Your work" placeholder="Working, observations, anything you want to remember" value={text ?? work?.text ?? ""} onChange={e => onText(e.target.value)} onBlur={save} />
        <PhotoAttach courseId={courseId} lessonId={lessonId} />
      </section>

      <section className="assess" aria-labelledby="a-h">
        <div className="l"><h2 id="a-h">How did it go?</h2>
          <div className="rate" role="radiogroup" aria-labelledby="a-h">
            {ratings.map(r => <button key={r.id} role="radio" aria-checked={rating === r.id} onClick={() => rate(r.id)}>{r.label}</button>)}
          </div>
        </div>
        <button className={`btn mc ${done ? "" : "btn-primary"}`} onClick={markComplete} aria-pressed={done}>
          <span className="mc-a">Mark complete<kbd>⌘↵</kbd></span>
          <span className="mc-b"><Icon name="check" />Completed</span>
        </button>
      </section>
    </>
  );
}
