"use client";
import { MathText } from "@/components/MathText";
import { localPayload } from "@/lib/private/device";
import "@/styles/screens/lesson-practice.css";
import "@/styles/screens/practice.css";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import type { ChoiceQ, NumericQ, Question, WrittenQ } from "@/lib/content/schema";
import { optionForKey, optionLetter, rightOnSecond, secondTryOpen, tryPatch, type AnswerState } from "@/lib/quiz";
import { numericRight, parseNumber } from "@/lib/practice/attempts";
import { aiErrorText, postAi } from "@/lib/ai/client";
import type { GradeResult } from "@/lib/practice/grade";
import { figures } from "@/components/lesson/figures";

export type AnswerResult = { score: number; first: boolean; answer: string; note?: string };
type Common = {
  itemId: string; courseId: string; lessonId: string;
  /** called once per answer (written answers: once the grade is final) */
  onAnswer: (r: AnswerResult) => void;
  onNext: () => void; nextLabel: string;
  /** listen for answer keys on the window (one question on screen at a time) */
  keys?: boolean;
  /** put the cursor in a number field when the question opens (defaults to `keys`) */
  focusField?: boolean;
  /** where the question stands, when the caller keeps it (checks save it). Without `onState` the question keeps its own. */
  state?: AnswerState;
  onState?: (patch: AnswerState) => void;
  /** a right second try earns half a point (checks), so the answer stays hidden until that try is used */
  halfPoint?: boolean;
  /** a question made by the tutor: the grader gets the rubric with the answer */
  inline?: boolean;
  extra?: ReactNode;
};

const typing = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

/** The question's state: the caller's when it keeps one, else local. Also whether the learner has acted since it opened:
    a question opened already answered must not pull focus to its button. */
function useAnswerState({ state, onState }: Common) {
  const [local, setLocal] = useState<AnswerState>({});
  const [touched, setTouched] = useState(false);
  const patch = useCallback((p: AnswerState) => {
    setTouched(true);
    if (onState) onState(p); else setLocal(s => ({ ...s, ...p }));
  }, [onState]);
  return { s: (onState ? state : local) ?? {}, patch, touched };
}

/** One practice question of any kind, in the check lesson's look. Used by checks, review sessions and the tutor. */
export function QuestionItem(props: Common & { question: Question }) {
  const { question: q } = props;
  const Fig = q.figure ? figures[q.figure] : undefined;
  return (
    <section className="q" aria-label="Question">
      <div className="q-text"><MathText text={q.prompt} /></div>
      {Fig && <div className="q-plot"><Fig /></div>}
      {q.kind === "numeric" ? <Numeric {...props} q={q} /> : q.kind === "written" ? <Written {...props} q={q} /> : <Choice {...props} q={q} />}
    </section>
  );
}

function Foot({ lead, hint, children }: { lead?: ReactNode; hint?: ReactNode; children?: ReactNode }) {
  return <div className="q-foot">{lead}{hint ? <span className="hint">{hint}</span> : <span />}{children}</div>;
}

/** The Hint button for an open question, and the hint once asked for. Taking one costs nothing. */
function useHint(hint: string | undefined, open: boolean, s: AnswerState, patch: (p: AnswerState) => void, key?: boolean) {
  const shown = open && !!hint && !!s.hinted;
  return {
    canHint: open && !!hint && !s.hinted,
    button: open && hint && !s.hinted ? <button type="button" className="btn btn-ghost q-hint-b" onClick={() => patch({ hinted: true })}><Icon name="hint" />Hint{key && <kbd>H</kbd>}</button> : null,
    panel: <div role="status">{shown && <div className="fb q-hint"><Icon name="hint" /><div><b>Hint</b><p><MathText text={hint} /></p></div></div>}</div>,
  };
}

function Choice(props: Common & { q: ChoiceQ }) {
  const { q, onAnswer, onNext, nextLabel, keys, halfPoint, extra } = props;
  const { s, patch, touched } = useAnswerState(props);
  // kept by text, so an answer survives its options being reordered
  const at = typeof s.answer === "string" ? q.options.indexOf(s.answer) : -1;
  const picked = at < 0 ? null : at, first = s.first;
  const answered = picked !== null, right = answered && picked === q.answer;
  const shown = answered && !right && !!s.shown, over = right || shown, again = !!halfPoint && answered && secondTryOpen(s);
  const pick = useCallback((i: number) => {
    if (picked !== null) return;
    const score = i === q.answer ? 1 : 0;
    patch({ ...tryPatch(s, score), answer: q.options[i] });
    onAnswer({ score, first: first === undefined, answer: q.options[i] });
  }, [picked, first, s, q, onAnswer, patch]);
  const retry = useCallback(() => patch({ answer: null }), [patch]);
  const { canHint, button, panel } = useHint(q.hint, !answered, s, patch, keys);
  useEffect(() => {
    if (!keys) return;
    const on = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      if (e.key === "Enter") {
        if (!answered || (e.target as HTMLElement | null)?.closest(".q-foot .btn, .qprog, a")) return;
        e.preventDefault(); if (over) onNext(); else retry(); return;
      }
      const i = optionForKey(e.key, q.options.length);
      if (i !== null) { e.preventDefault(); pick(i); }
      else if (e.key.toLowerCase() === "h" && canHint) { e.preventDefault(); patch({ hinted: true }); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [keys, answered, over, onNext, retry, pick, patch, canHint, q.options.length]);
  return (
    <>
      <div className="opts" role="radiogroup" aria-label="Answers">
        {q.options.map((o, i) => {
          const state = !answered ? "" : i === picked ? (right ? "right" : "wrong") : shown && i === q.answer ? "right" : over ? "dim" : "";
          return (
            <button key={i} className={`opt ${state ? `is-${state}` : ""}`} role="radio" aria-checked={i === picked} aria-disabled={answered || undefined} onClick={() => pick(i)}>
              <kbd>{optionLetter(i)}</kbd><span><MathText text={o} /></span>
              <span className="mark">{state === "right" ? <Icon name="check" /> : state === "wrong" ? <Icon name="x" /> : null}</span>
            </button>
          );
        })}
      </div>
      {again ? <Feedback ok={false} title="Not quite">Try once more. A right second try earns half a point.</Feedback>
        : answered && <Feedback ok={right} title={right ? correct(s, halfPoint) : shown ? `The answer is ${optionLetter(q.answer)}` : "Not quite"}>{q.explanation ? <MathText text={q.explanation} /> : null}</Feedback>}
      {panel}
      {extra}
      <Foot lead={button} hint={!answered ? (keys ? <><kbd>A</kbd>–<kbd>{optionLetter(q.options.length - 1)}</kbd> to answer</> : undefined) : over ? (keys ? <><kbd>↵</kbd> to continue</> : undefined) : again ? undefined : halfPoint ? "More tries don't change your score." : "Retries are free. Only the idea counts."}>
        {answered && (over
          ? <button className="btn btn-primary btn-lg" onClick={onNext} autoFocus={touched}>{nextLabel}{keys && <kbd>↵</kbd>}</button>
          : <span className="acts">{halfPoint && <button className="btn btn-ghost btn-lg" onClick={() => patch({ shown: true })}>Show answer</button>}<button className="btn btn-lg" onClick={retry} autoFocus={touched}><Icon name="refresh" />Try again</button></span>)}
      </Foot>
    </>
  );
}

const correct = (s: AnswerState, halfPoint?: boolean) => (halfPoint && rightOnSecond(s) ? "Correct, for half a point" : "Correct");

function Feedback({ ok, half, title, children }: { ok: boolean; half?: boolean; title: string; children?: ReactNode }) {
  return (
    <div className={`fb ${ok ? "ok" : half ? "half" : "no"}`} role="status">
      {half ? <HalfMark /> : <Icon name={ok ? "check" : "x"} />}
      <div><b>{title}</b>{children && <p>{children}</p>}</div>
    </div>
  );
}

/** A half-filled disc: partial credit. */
const HalfMark = () => <svg className="ic half-mark" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.5" /><path d="M8 2.5a5.5 5.5 0 0 1 0 11z" className="hm-fill" /></svg>;

function Numeric(props: Common & { q: NumericQ }) {
  const { q, onAnswer, onNext, nextLabel, keys, focusField = keys, halfPoint, extra } = props;
  const { s, patch, touched } = useAnswerState(props);
  const [draft, setText] = useState("");
  const text = s.answer ?? draft;
  const state = s.shown ? "shown" : typeof s.answer !== "string" ? "open" : numericRight(parseNumber(s.answer), q) ? "right" : "wrong";
  const field = useRef<HTMLInputElement>(null);
  const value = parseNumber(text);
  const { button, panel } = useHint(q.hint, state === "open", s, patch);
  const check = () => {
    if (state !== "open" || !Number.isFinite(value)) return;
    const ok = numericRight(value, q);
    patch({ ...tryPatch(s, ok ? 1 : 0), answer: text });
    onAnswer({ score: ok ? 1 : 0, first: s.first === undefined, answer: `${text}${q.unit ? ` ${q.unit}` : ""}` });
  };
  const retry = () => { patch({ answer: null }); setText(""); requestAnimationFrame(() => field.current?.focus()); };
  const shown = state === "shown";
  return (
    <>
      <form className="num-ans" onSubmit={e => { e.preventDefault(); check(); }}>
        <label className="num-field" data-state={state}>
          <input ref={field} className="input" inputMode="decimal" autoComplete="off" placeholder="Your answer" value={text} onChange={e => setText(e.target.value)} disabled={state !== "open"} aria-label="Your answer" autoFocus={focusField} />
          {q.unit && <span className="unit">{q.unit}</span>}
          {state === "right" && <Icon name="check" className="nf-mark" />}
          {state === "wrong" && <Icon name="x" className="nf-mark" />}
        </label>
        {state === "open" && <button type="submit" className="btn btn-lg" disabled={!Number.isFinite(value)}>Check{keys && <kbd>↵</kbd>}</button>}
      </form>
      {text.trim() && !Number.isFinite(value) && state === "open" && <p className="num-note">Enter a number, like 23.5 or 1.2e3.</p>}
      {state === "right" && <Feedback ok title={correct(s, halfPoint)}>{q.explanation ? <MathText text={q.explanation} /> : null}</Feedback>}
      {state === "wrong" && <Feedback ok={false} title="Not quite">{halfPoint && secondTryOpen(s) ? "Check the units and the formula, then try once more. A right second try earns half a point." : "Check the units and the formula, then try again, or show the answer."}</Feedback>}
      {shown && <Feedback ok={false} title={`The answer is ${q.answer}${q.unit ? ` ${q.unit}` : ""}`}>{q.explanation ? <MathText text={q.explanation} /> : null}</Feedback>}
      {panel}
      {extra}
      <Foot lead={button} hint={state === "open" && keys ? <><kbd>↵</kbd> to check</> : undefined}>
        {state === "wrong" && <span className="acts"><button className="btn btn-ghost btn-lg" onClick={() => patch({ shown: true })}>Show answer</button><button className="btn btn-lg" onClick={retry} autoFocus={touched}><Icon name="refresh" />Try again</button></span>}
        {(state === "right" || shown) && <button className="btn btn-primary btn-lg" onClick={onNext} autoFocus={touched}>{nextLabel}</button>}
      </Foot>
    </>
  );
}

/** The answer a written question's grade records. Its first grade counts once the learner moves on. */
export const gradedAnswer = (s: AnswerState): AnswerResult | null =>
  s.grade && s.first === undefined ? { score: s.grade.score, first: true, answer: s.answer ?? "", note: s.grade.self ? "Self-graded" : s.grade.feedback } : null;

function Written(props: Common & { q: WrittenQ }) {
  const { q, itemId, courseId, lessonId, onAnswer, onNext, nextLabel, inline, extra } = props;
  const { s, patch, touched } = useAnswerState(props);
  const [text, setText] = useState(s.answer ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selfMarks, setSelfMarks] = useState<boolean[] | null>(null);
  const [dispute, setDispute] = useState<string | null>(null);
  const { button, panel } = useHint(q.hint, !s.grade, s, patch);
  const { grade, regraded } = s, done = s.first !== undefined;
  /** keep what is typed, so leaving the question doesn't lose it */
  const keepDraft = () => { if (text !== (s.answer ?? "")) patch({ answer: text }); };

  const ask = async (note?: string) => {
    setBusy(true); setError(null); keepDraft();
    const local = localPayload(courseId);
    const body = inline ? { courseId, lessonId, item: { prompt: q.prompt, rubric: q.rubric, model: q.model }, answer: text, dispute: note, local } : { courseId, lessonId, itemId, answer: text, dispute: note, local };
    const r = await postAi<GradeResult>("/api/grade", body);
    setBusy(false);
    if (r.ok) { patch({ answer: text, grade: r.data, ...(note ? { regraded: true } : {}) }); setDispute(null); }
    else setError(aiErrorText(r.error));
  };
  const finish = (score: number, note?: string) => {
    if (done) return;
    patch({ first: score });
    onAnswer({ score, first: true, answer: s.answer ?? text, note });
  };
  const next = () => {
    const a = gradedAnswer(s);
    if (a) finish(a.score, a.note);
    onNext();
  };
  const override = (score: number) => { if (grade) patch({ grade: { ...grade, score } }); finish(score, "Grade overridden"); };

  if (!grade && selfMarks) {
    const score = Math.round((selfMarks.filter(Boolean).length / q.rubric.length) * 100) / 100;
    return (
      <>
        <AnswerEcho text={text} />
        <div className="rubric self">
          <p className="rb-h">Tick each point your answer covers.</p>
          {q.rubric.map((p, i) => (
            <button key={i} type="button" className="step" role="checkbox" aria-checked={selfMarks[i]} onClick={() => setSelfMarks(m => m!.map((v, j) => (j === i ? !v : v)))}>
              <span className="cb"><svg viewBox="0 0 12 12"><path d="M2.5 6.25 5 8.5l4.5-5" /></svg></span><span className="st-t">{p}</span>
            </button>
          ))}
        </div>
        <details className="model"><summary><Icon name="right" className="chev" />Model answer</summary><p><MathText text={q.model} /></p></details>
        {extra}
        <Foot hint={<>Score <span className="num">{Math.round(score * 100)}</span> percent</>}>
          <button className="btn btn-primary btn-lg" onClick={() => { patch({ answer: text, grade: { points: q.rubric.map((_, i) => ({ mark: selfMarks[i] ? "met" : "missed", note: "" })), feedback: "Self-graded against the rubric.", score, self: true } }); }}>Save my score</button>
        </Foot>
      </>
    );
  }

  if (!grade) {
    return (
      <>
        <textarea className="textarea w-ans" rows={5} maxLength={3000} placeholder="Write your answer in a few sentences" value={text} onChange={e => setText(e.target.value)} onBlur={keepDraft} disabled={busy} aria-label="Your answer" />
        {error && <div className="fb no" role="alert"><Icon name="x" /><div><b>{error}</b><p>You can grade yourself against the rubric instead.</p></div></div>}
        {panel}
        {extra}
        <Foot lead={button} hint={busy ? <span className="grading"><i /><i /><i />Grading</span> : <><span className="num">{q.rubric.length}</span> points to cover</>}>
          <span className="acts">
            {error && <button className="btn btn-ghost btn-lg" onClick={() => setSelfMarks(q.rubric.map(() => false))}>Grade myself</button>}
            <button className="btn btn-primary btn-lg" disabled={busy || text.trim().length < 3} onClick={() => void ask()}>Check my answer</button>
          </span>
        </Foot>
      </>
    );
  }

  const pct = Math.round(grade.score * 100);
  return (
    <>
      <AnswerEcho text={s.answer ?? text} />
      <Feedback ok={grade.score >= 0.8} half={grade.score > 0 && grade.score < 0.8} title={`${pct} percent${grade.self ? ", self-graded" : ""}`}>{grade.self ? undefined : grade.feedback}</Feedback>
      <ol className="rubric">
        {q.rubric.map((p, i) => {
          const m = grade.points[i]?.mark ?? "missed";
          return (
            <li key={i} data-mark={m}>
              <span className="rb-mark">{m === "met" ? <Icon name="check" /> : m === "partial" ? <HalfMark /> : <Icon name="x" />}</span>
              <span><b>{p}</b>{grade.points[i]?.note && <span className="rb-note">{grade.points[i].note}</span>}</span>
            </li>
          );
        })}
      </ol>
      {grade.misconception && <p className="misc"><b>Watch for:</b> {grade.misconception}</p>}
      <details className="model"><summary><Icon name="right" className="chev" />Model answer</summary><p><MathText text={q.model} /></p>{q.explanation && <p><MathText text={q.explanation} /></p>}</details>
      {dispute !== null && (
        <form className="dispute" onSubmit={e => { e.preventDefault(); void ask(dispute); }}>
          <textarea className="textarea" rows={2} maxLength={600} placeholder="What did the grade miss?" value={dispute} onChange={e => setDispute(e.target.value)} aria-label="Why you disagree" autoFocus />
          <button type="submit" className="btn btn-sm" disabled={busy || !dispute.trim()}>{busy ? "Grading" : "Ask for a second look"}</button>
        </form>
      )}
      {error && <p className="num-note" role="alert">{error}</p>}
      {extra}
      <Foot>
        <span className="acts">
          {!grade.self && !done && dispute === null && !regraded && <button className="btn btn-ghost btn-lg" onClick={() => setDispute("")}>I disagree</button>}
          {!grade.self && !done && regraded && grade.score < 1 && <button className="btn btn-ghost btn-lg" onClick={() => override(1)}>Count it as right</button>}
          <button className="btn btn-primary btn-lg" onClick={next} autoFocus={touched}>{nextLabel}</button>
        </span>
      </Foot>
    </>
  );
}

const AnswerEcho = ({ text }: { text: string }) => <blockquote className="w-echo">{text}</blockquote>;
