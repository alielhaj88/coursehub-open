"use client";
import { useSyncExternalStore } from "react";

/**
 * Whether the lesson outline is hidden on desktop. The choice is per device: it lives in localStorage and on
 * `<html data-outline="hidden">`, which the theme script sets before first paint (so a hidden outline never flashes)
 * and which the lesson CSS reads.
 */
const KEY = "coursehub:outline";
const EVENT = "coursehub:outline";

const read = () => document.documentElement.dataset.outline === "hidden";

export function setOutlineHidden(hidden: boolean) {
  if (hidden) document.documentElement.dataset.outline = "hidden";
  else delete document.documentElement.dataset.outline;
  try { if (hidden) localStorage.setItem(KEY, "hidden"); else localStorage.removeItem(KEY); } catch { /* private mode */ }
  window.dispatchEvent(new Event(EVENT));
}

export const toggleOutline = () => setOutlineHidden(!read());

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

export const useOutlineHidden = () => useSyncExternalStore(subscribe, read, () => false);
