"use client";
import { useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { CourseMap } from "@/components/map/CourseMap";

type MapProps = Omit<ComponentProps<typeof CourseMap>, "w" | "h" | "draw" | "drawDelay" | "drawDuration">;

// library.html: each line takes 1100ms, tiles start 120ms + 90ms apart, only on the first paint of the page
const DRAW = 1100, DELAY = 120, STAGGER = 90, INTRO_WINDOW = 500;

/**
 * A course map painted at its box's real pixel size (library.html `paint()`), so strokes stay 1.5px at every width.
 * `introAt` is when the grid first appeared: a map that mounts within the intro window draws in once;
 * maps that appear later (filter or sort changes) render still.
 */
export function FitMap({ className, order, introAt, ...map }: MapProps & { className: string; order: number; introAt: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [draw, setDraw] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const w = Math.round(r.width), h = Math.round(r.height);
      if (w && h) setSize(s => (s && s.w === w && s.h === h ? s : { w, h }));
    };
    setDraw(performance.now() - introAt < INTRO_WINDOW);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [introAt]);

  return (
    <div ref={ref} className={className}>
      {size && <CourseMap {...map} w={size.w} h={size.h} draw={draw} drawDelay={DELAY + order * STAGGER} drawDuration={DRAW} />}
    </div>
  );
}
