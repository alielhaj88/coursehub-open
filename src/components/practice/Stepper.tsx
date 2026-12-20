"use client";
import { MathText } from "@/components/MathText";
import "@/styles/screens/practice.css";
import { Children, isValidElement, useContext, useState, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { LessonActions } from "@/components/lesson/LessonActions";
import { useApp } from "@/lib/store/hooks";
import { numericRight, parseNumber } from "@/lib/practice/attempts";
import { recordAnswer } from "@/lib/practice/record";

type StepProps = { title?: string; ask?: ReactNode; answer?: number; unit?: string; tolerance?: number; children?: ReactNode };

/** One step of a worked example. Only meaningful inside a Stepper. */
export function Step({ children }: StepProps) { return <>{children}</>; }

/**
 * A worked example shown one step at a time. A step may first ask for the next number ("what's the next move?");
 * the guess is saved as a light attempt. The step reached is saved, so the example opens where you left it.
 */
export function Stepper({ id, title, concepts, children }: { id: string; title?: string; concepts?: string[]; children: ReactNode }) {
  const ctx = useContext(LessonActions);
  const steps = Children.toArray(children).filter(isValidElement) as React.ReactElement<StepProps>[];
  const key = ctx ? `${ctx.courseId}/${ctx.lessonId}/step-${id}` : "";
  const saved = useApp(s => (key ? (s.records.saved[key]?.data.reached as number | undefined) : undefined));
  const saveState = useApp(s => s.saveState);
  const [local, setLocal] = useState<number | null>(null);
  const reached = Math.min(steps.length - 1, local ?? saved ?? 0);
  const go = (n: number) => {
    const v = Math.max(0, Math.min(steps.length - 1, n));
    setLocal(v);
    if (ctx && v > (saved ?? 0)) saveState(ctx.courseId, ctx.lessonId, `step-${id}`, { reached: v });
  };
  const all = reached === steps.length - 1;
  return (
    <section className="stepper" aria-label={title ?? "Worked example"}>
      <header className="stp-h">
        <b>{title ?? "Worked example"}</b>
        <span className="stp-dots" aria-hidden="true">{steps.map((_, k) => <i key={k} className={k < reached ? "on" : k === reached ? "cur" : ""} />)}</span>
      </header>
      <ol className="stp-list">
        {steps.slice(0, reached + 1).map((s, k) => (
          <li key={k} className={`stp${k === reached && !all ? " is-cur" : ""}`}>
            <span className="stp-n">{k + 1}</span>
            <div className="stp-b">
              {s.props.title && <p className="stp-t"><MathText text={s.props.title} /></p>}
              {s.props.ask && k === reached && !all && s.props.answer !== undefined
                ? <Ask step={s.props} idx={k} stepperId={id} concepts={concepts} onReveal={() => go(k + 1)} />
                : null}
              {(!s.props.ask || k < reached || all) && s.props.children}
            </div>
          </li>
        ))}
      </ol>
      <footer className="stp-foot">
        <span className="hint">Step <span className="num">{reached + 1}</span> of <span className="num">{steps.length}</span></span>
        <span style={{ display: "flex", gap: 8 }}>
          {reached > 0 && <button type="button" className="btn btn-sm btn-ghost" onClick={() => go(0)}><Icon name="refresh" />Start over</button>}
          {!all && !(steps[reached]?.props.ask && steps[reached]?.props.answer !== undefined) && <button type="button" className="btn btn-sm" onClick={() => go(reached + 1)}>Next step<Icon name="right" /></button>}
        </span>
      </footer>
    </section>
  );
}

/** The question a step asks before it opens. Right or wrong, the step then opens with its working. */
function Ask({ step, idx, stepperId, concepts, onReveal }: { step: StepProps; idx: number; stepperId: string; concepts?: string[]; onReveal: () => void }) {
  const ctx = useContext(LessonActions);
  const [text, setText] = useState("");
  const [res, setRes] = useState<null | boolean>(null);
  const v = parseNumber(text);
  const check = () => {
    if (!Number.isFinite(v) || step.answer === undefined) return;
    const ok = numericRight(v, { answer: step.answer, tolerance: step.tolerance ?? 0.03 });
    setRes(ok);
    if (ctx) recordAnswer({ courseId: ctx.courseId, lessonId: ctx.lessonId, itemId: `${ctx.lessonId}-${stepperId}-s${idx + 1}`, kind: "step", concepts: concepts?.length ? concepts : [`lesson-${ctx.lessonId}`], score: ok ? 1 : 0, first: true, source: "lesson", answer: text, reviewable: false });
  };
  return (
    <div className="stp-ask">
      {typeof step.ask === "string" ? <p><MathText text={step.ask} /></p> : step.ask}
      {res === null ? (
        <form onSubmit={e => { e.preventDefault(); check(); }}>
          <input className="input" inputMode="decimal" value={text} onChange={e => setText(e.target.value)} placeholder="Your number" aria-label="Your answer" />
          {step.unit && <span className="res">{step.unit}</span>}
          <button type="submit" className="btn btn-sm" disabled={!Number.isFinite(v)}>Check</button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onReveal}>Show the step</button>
        </form>
      ) : (
        <form onSubmit={e => { e.preventDefault(); onReveal(); }}>
          <span className="res">{res ? <><Icon name="check" className="ic-sm" /> Right, {step.answer}{step.unit ? ` ${step.unit}` : ""}.</> : <>Not quite: it is {step.answer}{step.unit ? ` ${step.unit}` : ""}.</>}</span>
          <button type="submit" className="btn btn-sm" autoFocus>See the working<Icon name="right" /></button>
        </form>
      )}
    </div>
  );
}
