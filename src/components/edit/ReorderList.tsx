"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Icon, typeIcon } from "@/components/icons";
import type { FlatLesson } from "@/lib/domain/derive";

type Lift = { id: string; over: number; mode: "key" | "ptr" };

/**
 * The lesson-order list (edit.html `.ord`). A row is lifted with Space/Enter or by dragging its grip; the lifted row
 * sits in a slot at the drop position, marked by the indigo drop line. Arrow keys move it, Space/Enter/Tab drop it,
 * Esc cancels. Moves are announced through an aria-live region.
 */
export function ReorderList({ ids, lessons, label, onChange }: {
  ids: string[]; lessons: Map<string, FlatLesson>; label: string; onChange: (ids: string[]) => void;
}) {
  const hintId = useId();
  const [lift, setLiftState] = useState<Lift | null>(null);
  const [live, setLive] = useState("");
  const liftRef = useRef<Lift | null>(null);
  const ordRef = useRef<HTMLDivElement>(null);
  const pointerY = useRef(0);
  const refocus = useRef<string | null>(null);
  const setLift = (l: Lift | null) => { liftRef.current = l; setLiftState(l); };

  const lessonOf = (id: string) => lessons.get(id)!;
  const rest = lift ? ids.filter(i => i !== lift.id) : ids;

  const say = (msg: string) => setLive(msg);
  const pos = (n: number) => `position ${n + 1} of ${ids.length}`;

  const start = (id: string, mode: Lift["mode"]) => {
    const i = ids.indexOf(id);
    setLift({ id, over: i, mode });
    if (mode === "key") { refocus.current = id; say(`Picked up lesson ${lessonOf(id).n}, ${lessonOf(id).title}, ${pos(i)}. Arrow keys move it, Space drops it, Escape cancels.`); }
  };
  const drop = () => {
    const l = liftRef.current; if (!l) return;
    const r = ids.filter(i => i !== l.id);
    const next = [...r.slice(0, l.over), l.id, ...r.slice(l.over)];
    const moved = next.some((x, i) => x !== ids[i]);
    refocus.current = l.id;
    setLift(null);
    if (moved) onChange(next);
    say(moved ? `Dropped lesson ${lessonOf(l.id).n} at ${pos(l.over)}.` : `Dropped lesson ${lessonOf(l.id).n}, order unchanged.`);
  };
  const cancel = () => {
    const l = liftRef.current; if (!l) return;
    refocus.current = l.id;
    setLift(null);
    say(`Cancelled. Lesson ${lessonOf(l.id).n} is back at ${pos(ids.indexOf(l.id))}.`);
  };
  const moveTo = (over: number) => {
    const l = liftRef.current; if (!l) return;
    const o = Math.max(0, Math.min(rest.length, over));
    if (o === l.over) return;
    setLift({ ...l, over: o });
    if (l.mode === "key") say(`Moved to ${pos(o)}.`);
  };

  // keep the lifted row under the pointer
  const place = () => {
    const ord = ordRef.current; const el = ord?.querySelector<HTMLElement>(".lifted"); const slot = el?.parentElement;
    if (!el || !slot || liftRef.current?.mode !== "ptr") return;
    const h = slot.offsetHeight;
    el.style.top = `${pointerY.current - slot.getBoundingClientRect().top - h / 2}px`;
  };
  useLayoutEffect(() => { place(); });
  useLayoutEffect(() => {
    // a lifted/dropped row is a new element: put focus back on its grip
    if (!refocus.current) return;
    ordRef.current?.querySelector<HTMLElement>(`[data-grip="${CSS.escape(refocus.current)}"]`)?.focus();
    if (!liftRef.current) refocus.current = null;
  });

  const ptr = lift?.mode === "ptr";
  useEffect(() => {
    if (!ptr) return;
    const move = (e: PointerEvent) => {
      pointerY.current = e.clientY;
      const ord = ordRef.current; if (!ord) return;
      const row = ord.querySelector<HTMLElement>("[data-row]");
      const h = row?.offsetHeight ?? 40;
      moveTo(Math.round((e.clientY - ord.getBoundingClientRect().top) / h - 0.5));
      place();
    };
    const up = () => drop();
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cancel(); } };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", esc, true);
    return () => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel); window.removeEventListener("keydown", esc, true);
    };
  });

  const onKey = (e: React.KeyboardEvent, id: string) => {
    const l = liftRef.current;
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault(); e.stopPropagation();
      if (l) drop(); else start(id, "key");
    } else if (!l) return;
    else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); moveTo(l.over + (e.key === "ArrowUp" ? -1 : 1)); }
    else if (e.key === "Home") { e.preventDefault(); moveTo(0); }
    else if (e.key === "End") { e.preventDefault(); moveTo(rest.length); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); cancel(); }
    else if (e.key === "Tab") drop();
  };

  const row = (id: string, lifted = false) => {
    const l = lessonOf(id);
    return (
      <div key={lifted ? undefined : id} className={lifted ? "o-row lifted" : "o-row"} role="listitem" data-row={lifted ? undefined : ""}>
        <button
          type="button" className="grip-b" data-grip={id} aria-describedby={hintId} aria-pressed={lifted}
          aria-label={`Reorder lesson ${l.n}, ${l.title}`}
          onKeyDown={e => onKey(e, id)}
          onPointerDown={e => {
            if (e.button !== 0 || liftRef.current) return;
            e.preventDefault(); pointerY.current = e.clientY; start(id, "ptr");
          }}
        ><Icon name="grip" className="grip" /></button>
        <span className="num">{l.n}</span>
        <Icon name={typeIcon[l.type]} className="ty" />
        <span className="tt">{l.title}</span>
      </div>
    );
  };

  const out: React.ReactNode[] = [];
  rest.forEach((id, i) => {
    if (lift && i === lift.over) out.push(<div key="slot" className="o-slot"><span className="drop" aria-hidden="true" />{row(lift.id, true)}</div>);
    out.push(row(id));
  });
  if (lift && lift.over >= rest.length) out.push(<div key="slot" className="o-slot"><span className="drop" aria-hidden="true" />{row(lift.id, true)}</div>);

  return (
    <>
      <div className="ord" role="list" aria-label={label} ref={ordRef} data-lifting={lift ? lift.mode : undefined}>{out}</div>
      <span id={hintId} className="o-hint">Press Space to lift, arrow keys to move, Space to drop, Escape to cancel.</span>
      <span className="o-live" role="status" aria-live="polite">{live}</span>
    </>
  );
}
