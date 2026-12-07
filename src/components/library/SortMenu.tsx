"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import type { Sort } from "./useLibrary";

const OPTIONS: { id: Sort; label: string }[] = [
  { id: "recent", label: "Recent activity" },
  { id: "title", label: "Title" },
];

/** The Sort control: a labelled button on the Mac page head, an icon button in the iPhone m-head. */
export function SortMenu({ sort, onSort, compact = false }: { sort: Sort; onSort: (s: Sort) => void; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const at = useRef<HTMLSpanElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const label = OPTIONS.find(o => o.id === sort)!.label;

  useEffect(() => {
    if (!open) return;
    at.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
    const away = (e: PointerEvent) => { if (!at.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); btn.current?.focus(); return; }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const items = [...(at.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? [])];
      const i = items.indexOf(document.activeElement as HTMLButtonElement);
      items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [open]);

  return (
    <span className="sort-at" ref={at}>
      {compact ? (
        <button ref={btn} type="button" className="btn btn-ghost btn-icon" aria-label={`Sort: ${label.toLowerCase()}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)}>
          <Icon name="sort" />
        </button>
      ) : (
        <button ref={btn} type="button" className="btn btn-sm sort" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)}>
          <span className="faint">Sort</span>{label}<Icon name="down" className="ic-sm" />
        </button>
      )}
      {open && (
        <span className="popover sort-pop" role="menu" aria-label="Sort courses">
          {OPTIONS.map(o => (
            <button key={o.id} type="button" role="menuitemradio" aria-checked={o.id === sort}
              onClick={() => { onSort(o.id); setOpen(false); btn.current?.focus(); }}>
              {o.label}{o.id === sort && <Icon name="check" className="ic-sm" />}
            </button>
          ))}
        </span>
      )}
    </span>
  );
}
