"use client";
import { useEffect } from "react";
import { EXPAND_EASE, EXPAND_MS, reducedMotion } from "./motion";

const running = new WeakMap<HTMLDetailsElement, Animation>();

/** Height of a details element in a given open state, measured without a paint. */
function heightWhen(d: HTMLDetailsElement, open: boolean): number {
  const was = d.open;
  d.open = open;
  const h = d.getBoundingClientRect().height;
  d.open = was;
  return h;
}

/** Plays the open or close of one details element as a height animation. Exported for tests. */
export function animateDetails(d: HTMLDetailsElement, opening: boolean) {
  const from = d.getBoundingClientRect().height; // the current height, also partway through an earlier animation
  running.get(d)?.cancel();
  d.style.height = "";
  const to = heightWhen(d, opening);
  d.open = true; // stays open while it closes, so the content can be seen shrinking
  d.style.overflow = "hidden";
  const anim = d.animate({ height: [`${from}px`, `${to}px`] }, { duration: EXPAND_MS, easing: EXPAND_EASE });
  running.set(d, anim);
  d.dataset.to = opening ? "open" : "closed";
  const done = () => { d.style.overflow = ""; running.delete(d); delete d.dataset.to; };
  anim.onfinish = () => { if (!opening) d.open = false; done(); };
  anim.oncancel = done;
}

/** One listener for the whole app: every <details> (lesson answer keys, sources, hints, settings) opens and closes smoothly.
 *  Skipped when the person asks for reduced motion, and for clicks on a link or button placed inside a summary. */
export function SmoothDetails() {
  useEffect(() => {
    if (typeof Element.prototype.animate !== "function") return;
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = e.target instanceof Element ? e.target : null;
      const summary = target?.closest("summary");
      const d = summary?.parentElement;
      if (!summary || !(d instanceof HTMLDetailsElement) || d.querySelector(":scope > summary") !== summary) return;
      const inner = target?.closest("a, button, input, select, textarea, label");
      if (inner && summary.contains(inner)) return;
      if (reducedMotion()) return;
      e.preventDefault();
      // a second click while it moves sends it back the other way
      const opening = running.has(d) ? d.dataset.to !== "open" : !d.open;
      animateDetails(d, opening);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}
