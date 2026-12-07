"use client";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** A modal confirm on the app.css `.scrim` + `.popover`. Traps focus; Esc and the scrim cancel. */
export function ConfirmDialog({ title, body, confirm, onConfirm, onCancel }: {
  title: string; body: ReactNode; confirm: string; onConfirm: () => void; onCancel: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const act = useRef(onCancel);
  useLayoutEffect(() => { act.current = onCancel; });

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const app = document.querySelector(".app");
    app?.setAttribute("inert", "");
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); act.current(); }
      else if (e.key === "Tab" && ref.current) {
        const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      app?.removeAttribute("inert");
      document.body.style.overflow = prev;
      opener?.focus?.();
    };
  }, []);

  // Outside `.app`: the app is made inert while the dialog is open, and an inert ancestor would disable the dialog too.
  return createPortal(
    <div className="dlg-wrap">
      <div className="scrim" onClick={onCancel} />
      <div className="popover dlg" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-b" ref={ref}>
        <h3 id="dlg-t">{title}</h3>
        <p id="dlg-b">{body}</p>
        <div className="dlg-actions">
          <button type="button" className="btn" ref={cancelRef} onClick={onCancel}>Cancel</button>
          <button type="button" className="btn btn-danger" onClick={onConfirm}>{confirm}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
