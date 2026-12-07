"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import { Icon } from "@/components/icons";

export type ToastAction = {
  label: string;
  onClick: () => void;
  /** key hint shown in the button; defaults to ⌘Z for undo actions */
  kbd?: string;
  /** an undo action: ⌘Z (Ctrl+Z) runs it while this is the newest undo toast */
  undo?: boolean;
};
export type ToastInput = {
  /** bold lead, e.g. "Lesson 25 complete" */
  title: ReactNode;
  /** secondary text after a "·" (its own line on iPhone) */
  sub?: ReactNode;
  action?: ToastAction;
  /** ms before it dismisses itself; default 5000 */
  duration?: number;
};
type Toast = ToastInput & { id: number; leaving?: boolean };

const DURATION = 5000, LEAVE_MS = 160, MAX = 3;
const toasts = createStore<{ list: Toast[] }>(() => ({ list: [] }));
let seq = 0;

/** Show a toast. Returns its id (for `dismissToast`). */
export function toast(t: ToastInput): number {
  const id = ++seq;
  toasts.setState(s => ({ list: [...s.list.filter(x => !x.leaving).slice(-(MAX - 1)), { ...t, id }] }));
  return id;
}

export function dismissToast(id: number) {
  const s = toasts.getState();
  if (!s.list.some(t => t.id === id && !t.leaving)) return;
  toasts.setState({ list: s.list.map(t => (t.id === id ? { ...t, leaving: true } : t)) });
  setTimeout(() => toasts.setState(s2 => ({ list: s2.list.filter(t => t.id !== id) })), LEAVE_MS);
}

const editable = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT");

function run(t: Toast) {
  dismissToast(t.id);
  t.action?.onClick();
}

function ToastItem({ t }: { t: Toast }) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const left = useRef(t.duration ?? DURATION);
  const started = useRef(0);
  const hover = useRef(false), focus = useRef(false);

  const start = () => {
    clearTimeout(timer.current);
    started.current = Date.now();
    timer.current = setTimeout(() => dismissToast(t.id), left.current);
  };
  const stop = () => {
    if (!timer.current) return;
    clearTimeout(timer.current);
    timer.current = undefined;
    left.current = Math.max(800, left.current - (Date.now() - started.current));
  };
  // The countdown runs only while the toast is neither hovered nor holding focus.
  const sync = () => (hover.current || focus.current ? stop() : timer.current ? undefined : start());
  useEffect(() => {
    start();
    return () => clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const a = t.action;
  const kbd = a?.kbd ?? (a?.undo ? "⌘Z" : undefined);
  return (
    <div
      className={`popover toast${a ? "" : " no-action"}`}
      data-leaving={t.leaving ? "" : undefined}
      onMouseEnter={() => { hover.current = true; sync(); }}
      onMouseLeave={() => { hover.current = false; sync(); }}
      onFocus={() => { focus.current = true; sync(); }}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) { focus.current = false; sync(); } }}
    >
      <span className="ok"><Icon name="check" /></span>
      <span className="txt">
        <b>{t.title}</b>
        {t.sub != null && <> <span className="sub"><span className="hide-m">· </span>{t.sub}</span></>}
      </span>
      {a && (
        <>
          <span className="sep" />
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => run(t)}>
            {a.label}
            {kbd && <kbd className="sym">{kbd}</kbd>}
          </button>
        </>
      )}
    </div>
  );
}

/** The toast host. Mount once, app-wide (Providers). */
export function Toasts() {
  const list = useStore(toasts, s => s.list);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== "z") return;
      if (editable(e.target)) return; // native text undo wins inside fields
      const live = toasts.getState().list.filter(t => !t.leaving && t.action?.undo);
      const t = live[live.length - 1];
      if (!t) return;
      e.preventDefault();
      run(t);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="toasts" aria-live="polite">
      {list.map(t => <ToastItem key={t.id} t={t} />)}
    </div>
  );
}
