"use client";

/**
 * Where you are in the question flow, drawn as a short orienteering leg: a start triangle, one numbered
 * control per step and a double-ring finish (the course plan). Done controls are punched; the current one is indigo.
 * Done steps can be revisited by clicking their control.
 */
export function StepTrack({ count, at, onGo, labels }: { count: number; at: number; onGo: (i: number) => void; labels: string[] }) {
  return (
    <nav className="ct-track" aria-label="Steps">
      <svg className="ct-start" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5 13.5 12.5h-11z" /></svg>
      {Array.from({ length: count }, (_, i) => {
        const state = i < at ? "done" : i === at ? "cur" : "ahead";
        return (
          <span key={i} className="ct-seg" data-state={state}>
            <span className="ct-leg" aria-hidden="true" />
            <button type="button" className="ct-ctl" disabled={i >= at} onClick={() => onGo(i)}
              aria-current={i === at ? "step" : undefined} aria-label={`Step ${i + 1}: ${labels[i]}${i < at ? " (done)" : ""}`} title={labels[i]}>
              <span className="num">{i + 1}</span>
            </button>
          </span>
        );
      })}
      <span className="ct-seg" data-state="ahead"><span className="ct-leg" aria-hidden="true" /></span>
      <svg className="ct-finish" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" /><circle cx="10" cy="10" r="5" /></svg>
      <span className="ct-of" aria-hidden="true"><span className="num">{at + 1}</span> of <span className="num">{count}</span></span>
    </nav>
  );
}
