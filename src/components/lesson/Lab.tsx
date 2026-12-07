"use client";
import { useState } from "react";
import { LabPlot, type Plot } from "./LabPlot";

type Input = { id: string; label: string; unit: string; min: number; max: number; step?: number; def: number; options?: [number, string][]; group?: string; index?: number };
export type LabSpec = {
  inputs: Input[];
  presets?: [string, Record<string, number>][];
  assumptions: string[];
  run: (v: Record<string, number>) => { message?: string; warnings?: string[]; rows?: [string, string, string][]; bars?: [string, number][]; cells?: [string, string, boolean][]; table?: { head: string[]; rows: string[][] }; plots?: Plot[] };
};

const show = (n: number) => String(Math.round(n * 10000) / 10000);
const defaults = (lab: LabSpec) => Object.fromEntries(lab.inputs.map(i => [i.id, show(i.def)]));
/** Keeps the exact default while the field still shows it, otherwise the typed value inside the input's range. */
function read(i: Input, text: string): { value: number; note?: string } {
  if (text === show(i.def)) return { value: i.def };
  const n = Number(text);
  if (!text.trim() || !Number.isFinite(n)) return { value: i.def, note: "Enter a number. Using the default." };
  if (n < i.min) return { value: i.min, note: `Lowest allowed is ${i.min}. Using ${i.min}.` };
  if (n > i.max) return { value: i.max, note: `Highest allowed is ${i.max}. Using ${i.max}.` };
  return { value: n };
}

/** An interactive calculator inside a lesson: inputs with ranges, results with the numbers substituted. Nothing is stored. */
export function Lab({ spec }: { spec: LabSpec }) {
  const [text, setText] = useState(() => defaults(spec));
  const fields = spec.inputs.map(i => ({ i, ...read(i, text[i.id]) }));
  const values = Object.fromEntries(fields.map(f => [f.i.id, f.value]));
  const r = spec.run(values);
  const total = r.bars?.reduce((a, [, v]) => a + v, 0) ?? 0;
  const set = (patch: Record<string, string>) => setText(t => ({ ...t, ...patch }));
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
      </div>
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
      <details><summary>Show assumptions</summary><ul>{spec.assumptions.map(a => <li key={a}>{a}</li>)}</ul></details>
    </section>
  );
}
