"use client";
import { useEffect, useSyncExternalStore } from "react";

/**
 * When the load-in has finished. Pip waits for it, so the mark dissolves first and Pip rises after.
 * The cover is never removed from the DOM (React owns it); once its fade has run, <html data-splash="done">
 * takes it out of layout.
 */
let done = false;
const listeners = new Set<() => void>();
const finish = () => {
  if (done) return;
  done = true;
  document.documentElement.dataset.splash = "done";
  listeners.forEach(l => l());
};
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };
const read = () => done;

export const useSplashDone = () => useSyncExternalStore(subscribe, read, () => false);

/** Mounted once (Providers): marks the load-in done when its fade ends, or at once if it isn't playing. */
export function SplashHandoff() {
  useEffect(() => {
    const el = document.getElementById("splash");
    if (!el || document.documentElement.dataset.splash !== "on") { finish(); return; }
    // the app may start after the cover has already faded (a slow device): nothing left to wait for
    const playing = el.getAnimations?.().some(a => a.playState !== "finished") ?? false;
    if (!playing || getComputedStyle(el).opacity === "0") { finish(); return; }
    const onEnd = (e: AnimationEvent) => { if (e.target === el) finish(); };
    el.addEventListener("animationend", onEnd);
    const t = setTimeout(finish, 2500); // a safety net if the end event never fires
    return () => { el.removeEventListener("animationend", onEnd); clearTimeout(t); };
  }, []);
  return null;
}
