"use client";
import { useLayoutEffect, useSyncExternalStore } from "react";
import { STREAK_KEY, streakHidden, type StreakChoice } from "./streakDefault";

/**
 * Whether Today's right panel (streak and activity) is hidden on desktop. Until someone chooses, it is shown to people
 * with an account and hidden for visitors, so the create-a-course spotlight has the page to itself. A choice is kept
 * per device. Like the sidebar's, the state lives on `<html data-streak="hidden">`: the theme script sets it before
 * first paint, so the panel never flashes, and app.css reads it.
 */
const EVENT = "coursehub:streak-panel";
const read = () => document.documentElement.dataset.streak === "hidden";

function stored(): StreakChoice {
  try { const v = localStorage.getItem(STREAK_KEY); return v === "hidden" || v === "shown" ? v : null; } catch { return null; }
}
function apply(hidden: boolean) {
  if (hidden === read()) return;
  if (hidden) document.documentElement.dataset.streak = "hidden";
  else delete document.documentElement.dataset.streak;
  window.dispatchEvent(new Event(EVENT));
}

export function setStreakHidden(hidden: boolean) {
  try { localStorage.setItem(STREAK_KEY, hidden ? "hidden" : "shown"); } catch { /* private mode: holds for this visit */ }
  apply(hidden);
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}
export const useStreakHidden = () => useSyncExternalStore(subscribe, read, () => false);

/** Follows the default when someone signs in or out and hasn't chosen for themselves. */
export function useStreakDefault(visitor: boolean) {
  useLayoutEffect(() => { apply(streakHidden(stored(), visitor)); }, [visitor]);
}
