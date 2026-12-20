"use client";
import "@/styles/screens/practice.css";
import { useContext, useEffect, useRef, useState } from "react";
import { LabPlot, type Plot } from "./LabPlot";
import { LessonActions } from "./LessonActions";
import { Icon } from "@/components/icons";
import { useApp } from "@/lib/store/hooks";
import { numericRight, parseNumber } from "@/lib/practice/attempts";
import { recordAnswer } from "@/lib/practice/record";

type Input = { id: string; label: string; unit: string; min: number; max: number; step?: number; def: number; options?: [number, string][]; group?: string; index?: number };
type Result = { message?: string; warnings?: string[]; rows?: [string, string, string][]; bars?: [string, number][]; cells?: [string, string, boolean][]; table?: { head: string[]; rows: string[][] }; plots?: Plot[] };
/** A goal to reach by changing the inputs. Reaching it is saved and counts toward the task's concepts. */
type Task = { id: string; text: string; check: (v: Record<string, number>, r: Result) => boolean; concepts?: string[] };
/** A number to predict before the results show, scored within `tolerance` (a fraction, default 10 percent). */
type Predict = { id: string; text: string; unit?: string; tolerance?: number; value: (r: Result) => number; concepts?: string[] };
export type LabSpec = {
  /** with an id, the lab keeps your inputs, saved runs and finished tasks */
  id?: string;
  inputs: Input[];
  presets?: [string, Record<string, number>][];
  assumptions: string[];
  run: (v: Record<string, number>) => Result;
  tasks?: Task[];
  predict?: Predict;
  concepts?: string[];
};
type SavedRun = { at: string; inputs: Record<string, number>; out: [string, string][] };
type LabState = { inputs?: Record<string, string>; runs?: SavedRun[]; tasks?: string[]; predicted?: string };

const MAX_RUNS = 10;
const show = (n: number) => String(Math.round(n * 10000) / 10000);
const defaults = (lab: LabSpec) => Object.fromEntries(lab.inputs.map(i => [i.id, show(i.def)]));
/** Keeps the exact default while the field still shows it, otherwise the typed value inside the input's range. */
function read(i: Input, text: string | undefined): { value: number; note?: string } {
  if (text === undefined || text === show(i.def)) return { value: i.def };
  const n = Number(text);
  if (!text.trim() || !Number.isFinite(n)) return { value: i.def, note: "Enter a number. Using the default." };
  if (n < i.min) return { value: i.min, note: `Lowest allowed is ${i.min}. Using ${i.min}.` };
  if (n > i.max) return { value: i.max, note: `Highest allowed is ${i.max}. Using ${i.max}.` };
  return { value: n };
}

/** An interactive calculator inside a lesson: inputs with ranges, results with the numbers substituted. With an id it saves inputs, runs and tasks. */
export function Lab({ spec }: { spec: LabSpec }) {
  const ctx = useContext(LessonActions);
  const key = ctx && spec.id ? `${ctx.courseId}/${ctx.lessonId}/lab-${spec.id}` : null;
  const stored = useApp(s => (key ? (s.records.saved[key]?.data as LabState | undefined) : undefined));
  const saveState = useApp(s => s.saveState);
  const [text, setText] = useState<Record<string, string>>(() => ({ ...defaults(spec), ...(stored?.inputs ?? {}) }));
  const fields = spec.inputs.map(i => ({ i, ...read(i, text[i.id]) }));
  const values = Object.fromEntries(fields.map(f => [f.i.id, f.value]));
  const r = spec.run(values);
  const total = r.bars?.reduce((a, [, v]) => a + v, 0) ?? 0;
  const set = (patch: Record<string, string>) => setText(t => ({ ...t, ...patch }));

  // keep inputs (debounced) when the lab has an id
  const latest = useRef(stored);
  useEffect(() => { latest.current = stored; }, [stored]);
  useEffect(() => {
    if (!key || !ctx || !spec.id) return;
    const t = setTimeout(() => saveState(ctx.courseId, ctx.lessonId, `lab-${spec.id}`, { ...(latest.current ?? {}), inputs: text }), 600);
    return () => clearTimeout(t);
  }, [text, key, ctx, spec.id, saveState]);
  const put = (patch: Partial<LabState>) => { if (ctx && spec.id) saveState(ctx.courseId, ctx.lessonId, `lab-${spec.id}`, { ...(latest.current ?? {}), inputs: text, ...patch }); };

  // tasks: first time a check passes, save it and count it
  const doneTasks = stored?.tasks ?? [];
  const reached = !r.message ? (spec.tasks ?? []).filter(t => { try { return t.check(values, r); } catch { return false; } }).map(t => t.id) : [];
  const newly = reached.filter(id => !doneTasks.includes(id));
  useEffect(() => {
    if (!newly.length || !ctx || !spec.id) return;
    for (const id of newly) {
      const t = spec.tasks!.find(x => x.id === id)!;
      recordAnswer({ courseId: ctx.courseId, lessonId: ctx.lessonId, itemId: `${ctx.lessonId}-lab-${spec.id}-${id}`, kind: "lab", concepts: t.concepts ?? spec.concepts ?? [`lesson-${ctx.lessonId}`], score: 1, first: true, source: "lesson", reviewable: false });
    }
    saveState(ctx.courseId, ctx.lessonId, `lab-${spec.id}`, { ...(latest.current ?? {}), inputs: text, tasks: [...doneTasks, ...newly] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newly.join("|")]);

  const saveRun = () => {
    const runs = [...(stored?.runs ?? []), { at: new Date().toISOString(), inputs: values, out: (r.rows ?? []).slice(0, 4).map(([l, v]) => [l, v] as [string, string]) }].slice(-MAX_RUNS);
    put({ runs });
  };

  const [predText, setPredText] = useState("");
  const predicted = stored?.predicted ?? null;
  const [skipped, setSkipped] = useState(false);
  const hideResults = !!spec.predict && predicted === null && !skipped;
  const submitPrediction = () => {
    if (!spec.predict) return;
    const v = parseNumber(predText);
    if (!Number.isFinite(v)) return;
    let truth = NaN; try { truth = spec.predict.value(r); } catch { /* lab error */ }
    const ok = Number.isFinite(truth) && numericRight(v, { answer: truth, tolerance: spec.predict.tolerance ?? 0.1 });
    if (ctx && spec.id) recordAnswer({ courseId: ctx.courseId, lessonId: ctx.lessonId, itemId: `${ctx.lessonId}-lab-${spec.id}-${spec.predict.id}`, kind: "predict", concepts: spec.predict.concepts ?? spec.concepts ?? [`lesson-${ctx.lessonId}`], score: ok ? 1 : 0, first: true, source: "lesson", answer: predText, reviewable: false });
    if (spec.id && ctx) put({ predicted: predText }); else setSkipped(true);
  };

  return (
    <section className="lab" aria-label="Interactive lab">
      <div className="lab-in">
        {fields.filter(({ i }) => !i.group || (i.index ?? 0) <= values[i.group]).map(({ i, note }) => (
          <label key={i.id}>
            <span>{i.label}{i.unit && ` (${i.unit})`}</span>
            {i.options ? (
              <select className="input" value={text[i.id]} onChange={e => set({ [i.id]: e.target.value })}>{i.options.map(([v, l]) => <option key={v} value={String(v)}>{l}</option>)}</select>
            ) : (
              <>
                <input className="input" type="number" inputMode="decimal" min={i.min} max={i.max} step={i.step ?? 1} value={text[i.id]} onChange={e => set({ [i.id]: e.target.value })} />
                <small aria-live="polite">{note ?? `${i.min} to ${i.max}`}</small>
              </>
            )}
          </label>
        ))}
      </div>
      <div className="lab-btns">
        {spec.presets?.map(([name, patch]) => <button key={name} type="button" className="btn btn-sm" onClick={() => set(Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, show(v)])))}>{name}</button>)}
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setText(defaults(spec))}>Reset</button>
        {key && !hideResults && !r.message && <button type="button" className="btn btn-sm btn-ghost" onClick={saveRun}><Icon name="plus" />Save run</button>}
      </div>
      {spec.predict && hideResults && (
        <div className="lab-predict">
          <span>{spec.predict.text}</span>
          <form onSubmit={e => { e.preventDefault(); submitPrediction(); }}>
            <input className="input" inputMode="decimal" value={predText} onChange={e => setPredText(e.target.value)} placeholder="Your prediction" aria-label="Your prediction" />
            {spec.predict.unit && <span className="res">{spec.predict.unit}</span>}
            <button type="submit" className="btn btn-sm" disabled={!Number.isFinite(parseNumber(predText))}>Predict and show results</button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSkipped(true)}>Skip</button>
          </form>
        </div>
      )}
      {spec.predict && predicted !== null && (() => {
        let truth = NaN; try { truth = spec.predict!.value(r); } catch { /* */ }
        return <p className="lab-predict res">You predicted {predicted}{spec.predict.unit ? ` ${spec.predict.unit}` : ""}. With these inputs the lab gives {Number.isFinite(truth) ? show(truth) : "no value"}{spec.predict.unit ? ` ${spec.predict.unit}` : ""}.</p>;
      })()}
      {!hideResults && (
        <div aria-live="polite">
          {r.message ? <p className="lab-msg" role="alert">{r.message}</p> : (
            <>
              {r.warnings?.map(w => <p key={w} className="lab-warn" role="alert">{w}</p>)}
              {r.cells && <ul className="lab-cells">{r.cells.map(([n, v, bad]) => <li key={n} data-bad={bad || undefined}><span>{n}</span><b>{v}</b>{bad && <small>too hot</small>}</li>)}</ul>}
              <dl className="lab-out">{r.rows?.map(([label, value, how], k) => <div key={k}><dt>{label}</dt><dd><b>{value}</b><small>{how}</small></dd></div>)}</dl>
              {r.table && <table><thead><tr>{r.table.head.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{r.table.rows.map((row, k) => <tr key={k}>{row.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table>}
              {r.plots?.map(p => <LabPlot key={p.title} plot={p} />)}
              {r.bars && total > 0 && (
                <>
                  <div className="lab-bar" aria-hidden="true">{r.bars.map(([n, v], k) => <i key={n} style={{ width: `${(100 * v) / total}%`, opacity: 1 - k * 0.22 }} />)}</div>
                  <p className="lab-key">{r.bars.map(([n, v]) => `${n} ${Math.round(v).toLocaleString("en-US")} kW`).join(" · ")}</p>
                </>
              )}
            </>
          )}
        </div>
      )}
      {spec.tasks && spec.tasks.length > 0 && (
        <div className="lab-tasks" role="group" aria-label="Tasks">
          <h4>Tasks · <span className="num">{new Set([...doneTasks, ...reached]).size}</span> of <span className="num">{spec.tasks.length}</span> done</h4>
          {spec.tasks.map(t => {
            const ok = doneTasks.includes(t.id) || reached.includes(t.id);
            return <div key={t.id} className="lab-task" data-done={ok || undefined}><span className="cb"><svg viewBox="0 0 12 12"><path d="M2.5 6.25 5 8.5l4.5-5" /></svg></span><span>{t.text}</span></div>;
          })}
        </div>
      )}
      {stored?.runs && stored.runs.length > 0 && (
        <div className="lab-saved">
          <h4>Saved runs</h4>
          <table>
            <thead><tr>{spec.inputs.slice(0, 3).map(i => <th key={i.id}>{i.label}</th>)}{stored.runs[0].out.slice(0, 3).map(([l]) => <th key={l}>{l}</th>)}<th aria-label="Actions" /></tr></thead>
            <tbody>
              {stored.runs.map((run, k) => (
                <tr key={run.at}>
                  {spec.inputs.slice(0, 3).map(i => <td key={i.id} className="num">{show(run.inputs[i.id] ?? i.def)}</td>)}
                  {run.out.slice(0, 3).map(([l, v]) => <td key={l}>{v}</td>)}
                  <td><span style={{ display: "flex", gap: 4, justifyContent: "flex-end" }}>
                    <button type="button" className="btn btn-sm btn-ghost" onClick={() => setText(Object.fromEntries(Object.entries(run.inputs).map(([a, b]) => [a, show(b)])))}>Load</button>
                    <button type="button" className="btn btn-sm btn-ghost" aria-label="Remove this run" onClick={() => put({ runs: stored.runs!.filter((_, j) => j !== k) })}><Icon name="x" /></button>
                  </span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <details><summary>Show assumptions</summary><ul>{spec.assumptions.map(a => <li key={a}>{a}</li>)}</ul></details>
    </section>
  );
}
