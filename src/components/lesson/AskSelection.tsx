"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { tidyQuote, type QuoteAction } from "@/lib/tutor/quote";
import { lessonRange, rangeText } from "./selection";

type Spot = { x: number; y: number; below: boolean; off: boolean };

/** Half the toolbar's width plus a margin, its height plus the gap, and the lesson's top bar. */
const HALF = 148, TALL = 48, BAR = 60;

/** Above the selection; below it when the top bar is in the way; under the bar when the selection fills the screen. */
function spotFor(range: Range): Spot {
  const r = range.getBoundingClientRect(), w = window.innerWidth, h = window.innerHeight;
  const x = Math.min(Math.max(r.left + r.width / 2, HALF), w - HALF);
  const off = r.bottom < BAR || r.top > h;
  if (r.top - TALL >= BAR) return { x, y: r.top - 8, below: false, off };
  if (r.bottom + TALL <= h) return { x, y: r.bottom + 8, below: true, off };
  return { x, y: BAR + 8, below: true, off };
}

/**
 * The small toolbar over text selected in a lesson: explain it, quiz me on it, or take it to the tutor to ask about.
 * On a phone it sits at the bottom, clear of the system's own copy menu (tutor.css).
 */
export function AskSelection({ onPick }: { onPick: (quote: string, action: QuoteAction) => void }) {
  const [at, setAt] = useState<{ quote: string; spot: Spot } | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const range = useRef<Range | null>(null);
  /** a press on the toolbar: touch browsers drop the selection before the click arrives */
  const pressing = useRef(false);

  useEffect(() => {
    let dragging = false, dismissed = false, t: ReturnType<typeof setTimeout> | undefined;
    const read = () => {
      if (pressing.current || dragging || dismissed) return;
      const r = lessonRange(), quote = r ? tidyQuote(rangeText(r)) : "";
      range.current = quote ? r : null;
      setAt(r && quote ? { quote, spot: spotFor(r) } : null);
    };
    const later = (ms: number) => { clearTimeout(t); t = setTimeout(read, ms); };
    const onChange = () => { dismissed = false; later(180); };
    const inBar = (e: Event) => e.target instanceof Node && !!bar.current?.contains(e.target);
    const down = (e: PointerEvent) => {
      pressing.current = inBar(e);
      // hidden while the mouse is choosing text, shown when it lets go
      if (!pressing.current && e.pointerType === "mouse" && e.button === 0) { dragging = true; setAt(null); }
    };
    const up = () => { dragging = false; later(pressing.current ? 400 : 10); if (pressing.current) setTimeout(() => { pressing.current = false; }, 350); };
    const key = (e: KeyboardEvent) => {
      if (!bar.current) return;
      if (e.key === "Escape") { dismissed = true; setAt(null); }
      // Tab goes from the selected text to the toolbar
      else if (e.key === "Tab" && !e.shiftKey && !bar.current.contains(document.activeElement)) { e.preventDefault(); bar.current.querySelector("button")?.focus(); }
    };
    const move = () => { const r = range.current; if (r) setAt(a => a && { ...a, spot: spotFor(r) }); };
    document.addEventListener("selectionchange", onChange);
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("pointerup", up, true);
    document.addEventListener("pointercancel", up, true);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", move, { capture: true, passive: true });
    window.addEventListener("resize", move);
    return () => {
      clearTimeout(t);
      document.removeEventListener("selectionchange", onChange);
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("pointerup", up, true);
      document.removeEventListener("pointercancel", up, true);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", move, { capture: true });
      window.removeEventListener("resize", move);
    };
  }, []);

  if (!at) return null;
  const pick = (action: QuoteAction) => {
    window.getSelection()?.removeAllRanges();
    range.current = null;
    setAt(null);
    onPick(at.quote, action);
  };
  const { x, y, below, off } = at.spot;
  return (
    <div ref={bar} className="popover ask-sel" role="group" aria-label="Ask the tutor about the selected text"
      data-below={below || undefined} data-off={off || undefined} style={{ left: x, top: y }}
      onMouseDown={e => e.preventDefault()}>
      <button type="button" onClick={() => pick("explain")}>Explain</button>
      <button type="button" onClick={() => pick("quiz")}>Quiz me</button>
      <button type="button" onClick={() => pick("ask")}><Icon name="bot" />Ask tutor</button>
    </div>
  );
}
