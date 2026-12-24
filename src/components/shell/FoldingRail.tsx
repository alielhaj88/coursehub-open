"use client";
import { useRef, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { setStreakHidden, useStreakHidden } from "./railPref";

/** Today's right panel with the buttons that hide and show it: the sidebar's, mirrored. Desktop only (app.css). */
export function FoldingRail({ label, children }: { label?: string; children: ReactNode }) {
  const hidden = useStreakHidden();
  const hideRef = useRef<HTMLButtonElement>(null);
  const showRef = useRef<HTMLButtonElement>(null);
  // Clicking moves focus to the button that undoes it, so keyboard users never land on a hidden control.
  const hide = () => { setStreakHidden(true); showRef.current?.focus(); };
  const show = () => { setStreakHidden(false); hideRef.current?.focus(); };
  return (
    <>
      <button type="button" ref={showRef} className="btn btn-ghost btn-icon nav-toggle rail-show" onClick={show}
        aria-label="Show streak and activity" aria-controls="app-rail" aria-expanded={!hidden} title="Show streak and activity">
        <Icon name="sidebar" />
      </button>
      <aside className="rail" id="app-rail" aria-label={label}>
        <button type="button" ref={hideRef} className="btn btn-ghost btn-icon nav-toggle rail-hide" onClick={hide}
          aria-label="Hide streak and activity" aria-controls="app-rail" aria-expanded={!hidden} title="Hide streak and activity">
          <Icon name="sidebar" />
        </button>
        {children}
      </aside>
    </>
  );
}
