"use client";
import { useMemo, useState } from "react";
import { Icon, typeIcon, typeLabel } from "@/components/icons";
import { FitMap } from "@/components/library/FitMap";
import { deriveCourse } from "@/lib/domain/derive";
import { lessonCount, PRACTICE, type Outline } from "@/lib/create/spec";
import { outlineMeta } from "@/lib/create/view";

/**
 * The course plan, before anything is written: the map, the sections and every lesson with what it will teach.
 * Build it, ask for changes in plain words (the planner revises it), or start over.
 */
export function Review({ outline, tier, signedIn, error, starting, onBuild, onRevise, onBack, onRestart }: {
  outline: Outline; tier: "claude" | "gemini"; signedIn: boolean; error: string | null; starting: boolean;
  onBuild: () => void; onRevise: (feedback: string) => void; onBack: () => void; onRestart: () => void;
}) {
  const view = useMemo(() => deriveCourse(outlineMeta(outline), new Set()), [outline]);
  const [introAt] = useState(() => performance.now());
  const [changing, setChanging] = useState(false);
  const [note, setNote] = useState("");
  const total = lessonCount(outline);
  const checks = outline.sections.reduce((n, s) => n + s.lessons.filter(l => l.type === "check").length, 0);
  const exercises = outline.sections.reduce((n, s) => n + s.lessons.filter(l => l.type === "exercise").length, 0);

  return (
    <div className="ct-review">
      <header className="ct-rv-head">
        <h2 tabIndex={-1}>{outline.title}</h2>
        {outline.subtitle && <p className="ct-rv-sub">{outline.subtitle}</p>}
        <dl className="ct-facts">
          <div><dt>Sections</dt><dd className="num">{outline.sections.length}</dd></div>
          <div><dt>Lessons</dt><dd className="num">{total}</dd></div>
          <div><dt>Checks</dt><dd className="num">{checks}</dd></div>
          {exercises > 0 && <div><dt>Exercises</dt><dd className="num">{exercises}</dd></div>}
          <div className="wide"><dt>Reward</dt><dd><Icon name="gift" />{outline.reward}</dd></div>
        </dl>
      </header>

      <FitMap className="ct-rv-map" view={view} pad={36} order={0} introAt={introAt} showHere={false} />

      <ol className="ct-secs" aria-label="Sections">
        {outline.sections.map((s, i) => (
          <li key={s.id}>
            <details className="ct-sec" open={i < 2}>
              <summary>
                <span className="ctl" aria-hidden="true">{i + 1}</span>
                <span className="ct-sec-t"><b>{s.title}</b>{s.summary && <span>{s.summary}</span>}</span>
                <span className="ct-sec-n"><span className="num">{s.lessons.length}</span> lessons</span>
                <Icon name="down" className="ct-chev" />
              </summary>
              <ol className="ct-lessons">
                {s.lessons.map(l => (
                  <li key={l.id} className={`ct-ls t-${l.type}`}>
                    <span className="ct-ls-ic" title={typeLabel[l.type]}><Icon name={typeIcon[l.type]} /></span>
                    <span className="ct-ls-t"><b>{l.title}</b></span>
                  </li>
                ))}
              </ol>
            </details>
          </li>
        ))}
      </ol>

      {outline.practice.length > 0 && (
        <p className="ct-rv-prac"><span>Practice inside the lessons:</span> {outline.practice.map((p, i) => { const l = PRACTICE[p].label; return i === 0 || /^Python/.test(l) ? l : l[0].toLowerCase() + l.slice(1); }).join(", ")}.</p>
      )}

      <div className="ct-rv-foot">
        {changing ? (
          <div className="ct-change">
            <label htmlFor="ct-change-in" className="ct-label">What should change?</label>
            <textarea id="ct-change-in" className="textarea" rows={3} maxLength={800} autoFocus value={note} onChange={e => setNote(e.target.value)}
              placeholder="For example: fewer sections on history, add a section on heat pumps, more number problems"
              onKeyDown={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && note.trim().length > 1) onRevise(note.trim()); }} />
            <div className="ct-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setChanging(false)}>Cancel</button>
              <button type="button" className="btn btn-primary" disabled={note.trim().length < 2} onClick={() => onRevise(note.trim())}>Update the plan</button>
            </div>
          </div>
        ) : (
          <>
            {error && <p className="ct-err" role="alert"><Icon name="x" className="ic-sm" />{error}</p>}
            <div className="ct-actions">
              <button type="button" className="btn btn-ghost" onClick={onBack}><Icon name="left" />Back</button>
              <span className="ct-grow" />
              <button type="button" className="btn" onClick={() => setChanging(true)}><Icon name="edit" />Change something</button>
              <button type="button" className="btn btn-lg btn-primary" disabled={starting} onClick={onBuild}>{starting ? <><span className="spin" />Starting</> : <>Build this course<Icon name="arrowRight" /></>}</button>
            </div>
            <p className="ct-fine">
              {tier === "gemini" ? "Free courses are written by Google’s Gemini. " : ""}
              {signedIn ? "The course is saved to your account." : "The course is saved in this browser."}{" "}
              <button type="button" className="ct-link" onClick={onRestart}>Start over</button>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
