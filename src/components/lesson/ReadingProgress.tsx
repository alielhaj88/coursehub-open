"use client";
import { useEffect, useRef } from "react";

/** How far down the page the reader is, 0 to 1. A page that fits the window counts as read through. */
export function readFraction(scrollY: number, scrollHeight: number, viewport: number): number {
  const room = scrollHeight - viewport;
  if (room <= 1) return 1;
  return Math.min(1, Math.max(0, scrollY / room));
}

/**
 * The thin reading bar along the bottom edge of the lesson's top bar, on every lesson. It follows the scroll
 * directly (no animation), and is re-measured when the lesson's height changes (images, labs, late MDX).
 */
export function ReadingProgress({ lessonId }: { lessonId: string }) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    let frame = 0, last = -1;
    const measure = () => {
      frame = 0;
      const doc = document.documentElement;
      const f = readFraction(window.scrollY, doc.scrollHeight, window.innerHeight);
      if (Math.abs(f - last) < 0.001) return;
      last = f;
      el.style.setProperty("--read", f.toFixed(4));
      el.setAttribute("aria-valuenow", String(Math.round(f * 100)));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const ro = new ResizeObserver(schedule);
    ro.observe(document.body);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      ro.disconnect();
    };
  }, [lessonId]);
  return <div ref={bar} className="read-bar" role="progressbar" aria-label="Reading progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0} />;
}
