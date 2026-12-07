"use client";
import { useState, type ReactNode } from "react";
import { useApp } from "@/lib/store/hooks";
import { lessonKey } from "@/lib/store/types";
import { useLessonActions } from "./LessonActions";

const SCORES = ["Covered the main points", "Covered some", "Missed the main points"];

/** A key that stays shut until the learner writes down a diagnosis or choice, then asks them to score it. */
export function Commit({ id, children }: { id: string; children: ReactNode }) {
  const { courseId, lessonId } = useLessonActions();
  const saved = useApp(s => s.records.work[lessonKey(courseId, lessonId)]?.commits?.[id]);
  const saveWork = useApp(s => s.saveWork);
  const commits = useApp(s => s.records.work[lessonKey(courseId, lessonId)]?.commits);
  const [draft, setDraft] = useState("");
  const put = (next: { text: string; score?: string }) => saveWork(courseId, lessonId, { commits: { ...commits, [id]: next } });
  if (!saved) {
    return (
      <form className="commit" onSubmit={e => { e.preventDefault(); if (draft.trim()) put({ text: draft.trim() }); }}>
        <label htmlFor={`commit-${id}`}>Your diagnosis or choice, with one sentence of reasoning. The key opens after you commit.</label>
        <textarea id={`commit-${id}`} className="textarea" rows={3} value={draft} onChange={e => setDraft(e.target.value)} />
        <button type="submit" className="btn btn-primary btn-sm" disabled={!draft.trim()}>Commit and show the key</button>
      </form>
    );
  }
  return (
    <div className="commit">
      <p><b>You committed:</b> {saved.text}</p>
      {children}
      <fieldset>
        <legend>Compare your reasoning with the points above. How did it do?</legend>
        {SCORES.map(s => <label key={s}><input type="radio" name={`score-${id}`} checked={saved.score === s} onChange={() => put({ ...saved, score: s })} /> {s}</label>)}
      </fieldset>
    </div>
  );
}
