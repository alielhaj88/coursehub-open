"use client";
import { localPayload } from "@/lib/private/device";
import "@/styles/screens/lesson-practice.css";
import "@/styles/screens/practice.css";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import type { CourseMeta } from "@/lib/content/schema";
import { courseStore } from "@/lib/store/hooks";
import { aiErrorText, postAi } from "@/lib/ai/client";
import { band, bandLabel } from "@/lib/practice/mastery";
import { useMastery } from "@/lib/practice/hooks";
import { recordAnswer } from "@/lib/practice/record";
import { findLesson } from "@/lib/practice/items";
import { TEACH_SESSION, type Taught } from "@/lib/practice/teach";
import { QuestionItem, type AnswerResult } from "./QuestionItem";
import { ConceptRing } from "./ConceptRing";
import { usePunch } from "./Punch";

type Turn = { id: string; t: Taught; score?: number };
type Fetch = { status: "idle" } | { status: "loading"; p: Promise<Taught | string> } | { status: "error"; text: string };

const newId = () => `t-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/**
 * Teach me: the tutor asks about one concept, one question at a time, pitched at its mastery. A short teaching point
 * comes first while the concept is shaky. Answers count toward mastery like any other, and the questions join review.
 */
export function TeachSession({ meta, concept, onExit }: { meta: CourseMeta; concept: string; onExit: () => void }) {
  const m = useMastery(meta)!;
  const info = m.concepts.get(concept);
  const punch = usePunch(meta.id);
  const [start] = useState(() => m.mastery.get(concept)?.score ?? null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [i, setI] = useState(0);
  const [fetchState, setFetch] = useState<Fetch>({ status: "idle" });
  const [finished, setFinished] = useState(false);
  const pending = useRef<Promise<Taught | string> | null>(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  /** Asks for the next question, given what has been asked so far. Returns the question or an error text. */
  const request = useCallback((done: Turn[]): Promise<Taught | string> => {
    const last = done.at(-1);
    const shown = m.mastery.get(concept)?.score ?? null;
    return postAi<Taught>("/api/teach", {
      courseId: meta.id, concepts: [concept], mastery: shown,
      asked: done.map(d => d.t.question.prompt.slice(0, 380)),
      ...(last?.score != null ? { last: { kind: last.t.question.kind ?? "choice", score: last.score } } : {}),
      local: localPayload(meta.id, "all"),
    }).then(r => r.ok ? r.data : aiErrorText(r.error));
  }, [m.mastery, meta.id, concept]);

  const take = useCallback((p: Promise<Taught | string>) => {
    setFetch({ status: "loading", p });
    void p.then(res => {
      if (!alive.current) return;
      if (typeof res === "string") { setFetch({ status: "error", text: res }); return; }
      setTurns(ts => [...ts, { id: newId(), t: res }]);
      setFetch({ status: "idle" });
    });
  }, []);

  // the first question
  const started = useRef(false);
  useEffect(() => { if (!started.current) { started.current = true; take(request([])); } }, [request, take]);

  const cur = turns[i];
  const onAnswer = useCallback((r: AnswerResult) => {
    if (!cur) return;
    const q = cur.t.question;
    if (r.first) {
      courseStore.getState().putItem({ id: cur.id, courseId: meta.id, lessonId: cur.t.lessonId, concepts: [concept], question: q as unknown as Record<string, unknown>, origin: "tutor" });
      const done = turns.map((x, k) => k === i ? { ...x, score: r.score } : x);
      setTurns(done);
      // start writing the next question while they read the explanation
      if (i + 1 < TEACH_SESSION) pending.current = request(done.slice(0, i + 1));
    }
    punch(recordAnswer({ courseId: meta.id, lessonId: cur.t.lessonId, itemId: cur.id, kind: q.kind ?? "choice", concepts: [concept], score: r.score, first: r.first, source: "tutor", answer: r.answer, note: r.note, reviewable: true }));
  }, [cur, turns, i, meta.id, concept, punch, request]);

  const next = useCallback(() => {
    if (i + 1 >= TEACH_SESSION) { setFinished(true); return; }
    setI(i + 1);
    if (turns.length <= i + 1) take(pending.current ?? request(turns.slice(0, i + 1)));
    pending.current = null;
  }, [i, turns, take, request]);
  const retry = () => take(request(turns.slice(0, i)));

  const title = info?.title ?? "Teach me";
  const now = m.mastery.get(concept)?.score ?? null;

  if (finished) {
    const scored = turns.filter(t => t.score != null);
    const right = scored.filter(t => (t.score ?? 0) >= 0.7).length;
    const d = (now ?? 0) - (start ?? 0);
    return (
      <div className="px-sess">
        <header className="ps-head"><h1>{title}</h1><button type="button" className="btn btn-ghost btn-sm" onClick={onExit}><Icon name="x" />Close</button></header>
        <section className="ps-sum" role="status">
          <p className="big"><span className="num">{right}</span> of <span className="num">{scored.length}</span> right first time</p>
          <p>These questions now come back in your review, like any you miss in a check.</p>
          <ul className="ps-moved" aria-label="Concept practised">
            <li className="is-focus">
              <ConceptRing score={now} peak={m.mastery.get(concept)?.peak} size={22} focus punch={band(now) !== band(start) && d > 0} />
              <span className="pm-t">{title}</span>
              <span className="pm-b">{now != null ? bandLabel(band(now)) : ""}</span>
              <span className={`pm-d num ${d > 0 ? "up" : d < 0 ? "down" : ""}`}>{d > 0 ? `+${d}` : d < 0 ? `${d}` : "0"}</span>
            </li>
          </ul>
          <div className="q-foot"><span /><button className="btn btn-primary btn-lg" onClick={onExit} autoFocus>Done</button></div>
        </section>
      </div>
    );
  }

  const lesson = cur ? findLesson(meta, cur.t.lessonId) : undefined;
  return (
    <div className="px-sess">
      <header className="ps-head">
        <h1>{title}</h1>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onExit}><Icon name="x" />End</button>
      </header>
      <div className="qprog">
        <span><span className="num">{Math.min(i + 1, TEACH_SESSION)}</span> of <span className="num">{TEACH_SESSION}</span></span>
        <span className="segs" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${TEACH_SESSION}, 1fr)` }}>
          {Array.from({ length: TEACH_SESSION }, (_, k) => <i key={k} className={k < i || turns[k]?.score != null ? "on" : ""} />)}
        </span>
      </div>
      <p className="ps-from">
        <ConceptRing score={now} peak={m.mastery.get(concept)?.peak} size={16} focus />
        <span>{now != null ? <>{bandLabel(band(now))} <span className="num">{now}</span></> : "Not practised"}</span>
        {lesson && <> · from <Link href={`/courses/${meta.id}/${lesson.id}`}>{lesson.title}</Link></>}
      </p>
      {cur ? (
        <div className="ps-item" key={cur.id}>
          {cur.t.lead && <div className="tm-lead"><Icon name="bot" /><p>{cur.t.lead}</p></div>}
          <QuestionItem question={cur.t.question} itemId={cur.id} courseId={meta.id} lessonId={cur.t.lessonId} onAnswer={onAnswer} onNext={next} nextLabel={i + 1 < TEACH_SESSION ? "Next" : "Finish"} keys inline />
        </div>
      ) : fetchState.status === "error" ? (
        <div className="tm-wait tm-err" role="alert">
          <p>{fetchState.text}</p>
          <div className="tm-acts">
            <button type="button" className="btn btn-sm" onClick={retry}>Try again</button>
            {turns.some(t => t.score != null) && <button type="button" className="btn btn-sm btn-ghost" onClick={() => setFinished(true)}>Finish here</button>}
          </div>
        </div>
      ) : (
        <div className="tm-wait" aria-busy="true" aria-label="Writing the next question">
          <span className="tm-dots"><i /><i /><i /></span>
          <p>Writing a question from the lesson…</p>
        </div>
      )}
      <p className="tm-foot">Questions are written by AI from the lesson text and can be wrong. Check them against the lesson.</p>
    </div>
  );
}
