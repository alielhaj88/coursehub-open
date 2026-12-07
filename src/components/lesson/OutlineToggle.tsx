"use client";
import { Icon } from "@/components/icons";
import { toggleOutline, useOutlineHidden } from "./outlinePref";

/** Desktop only. In the outline's header it hides the outline; in the top bar (shown only while hidden) it brings it back. */
export function OutlineToggle({ className = "" }: { className?: string }) {
  const hidden = useOutlineHidden();
  const label = hidden ? "Show outline" : "Hide outline";
  return (
    <button type="button" className={`btn btn-ghost btn-icon ol-toggle ${className}`} onClick={toggleOutline}
      aria-label={label} aria-expanded={!hidden} aria-controls="lesson-outline" title={`${label} (\\)`}>
      <Icon name="sidebar" />
    </button>
  );
}
