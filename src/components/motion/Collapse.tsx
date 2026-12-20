"use client";
import { useEffect, useState, type ReactNode } from "react";
import { EXPAND_MS, reducedMotion } from "./motion";

/** Height-animated show and hide for content that mounts only while open (a form, a panel).
 *  It mounts in the same render it opens, so focus can move into it at once, stays mounted while it closes
 *  so the collapse can play, and is inert as soon as it starts closing. */
export function Collapse({ open, children, className = "" }: { open: boolean; children?: ReactNode; className?: string }) {
  const [mounted, setMounted] = useState(open);
  const [expanded, setExpanded] = useState(open);
  if (open && !mounted) setMounted(true);
  if (!open && expanded) setExpanded(false);

  useEffect(() => {
    if (open) {
      // two frames: the first paints the closed state, the second starts the transition
      let id = requestAnimationFrame(() => { id = requestAnimationFrame(() => setExpanded(true)); });
      return () => cancelAnimationFrame(id);
    }
    if (!mounted) return;
    const t = window.setTimeout(() => setMounted(false), reducedMotion() ? 0 : EXPAND_MS);
    return () => window.clearTimeout(t);
  }, [open, mounted]);

  if (!mounted && !open) return null;
  return (
    <div className={`collapse ${className}`.trim()} data-open={expanded && open} inert={!open}>
      <div className="collapse-in">{children}</div>
    </div>
  );
}
