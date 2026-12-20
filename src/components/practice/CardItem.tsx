"use client";
import { MathText } from "@/components/MathText";
import "@/styles/screens/practice.css";
import { useCallback, useEffect, useState } from "react";
import type { Card } from "@/lib/content/schema";

export type CardRating = 1 | 2 | 3 | 4;
export const RATINGS: { r: CardRating; label: string; score: number }[] = [
  { r: 1, label: "Again", score: 0 }, { r: 2, label: "Hard", score: 0.5 }, { r: 3, label: "Good", score: 0.85 }, { r: 4, label: "Easy", score: 1 },
];
const typing = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

/** One flashcard: Space or a click turns it over, then 1 to 4 rates how well you knew it. */
export function CardItem({ card, onRate, keys, rated }: { card: Card; onRate: (r: CardRating) => void; keys?: boolean; rated?: CardRating | null }) {
  const [flipped, setFlipped] = useState(false);
  const flip = useCallback(() => setFlipped(f => !f), []);
  useEffect(() => {
    if (!keys) return;
    const on = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      if (e.key === " " && !(e.target as HTMLElement | null)?.closest("button")) { e.preventDefault(); flip(); return; }
      if (flipped && /^[1-4]$/.test(e.key)) { e.preventDefault(); onRate(Number(e.key) as CardRating); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [keys, flipped, flip, onRate]);
  return (
    <div className="fc">
      <button type="button" className="fc-card" data-flipped={flipped || undefined} onClick={flip} aria-label={flipped ? "Show the question side" : "Show the answer"}>
        <span className="fc-face fc-front"><span className="fc-k">Question</span><span className="fc-txt"><MathText text={card.front} /></span>{keys && <span className="fc-hint"><kbd>Space</kbd> to turn over</span>}</span>
        <span className="fc-face fc-back"><span className="fc-k">Answer</span><span className="fc-txt"><MathText text={card.back} /></span></span>
      </button>
      <div className="fc-rate" role="group" aria-label="How well did you know it?" data-on={flipped || undefined} inert={!flipped}>
        {RATINGS.map(x => (
          <button key={x.r} type="button" className="btn" aria-pressed={rated === x.r} onClick={() => onRate(x.r)}>
            {keys && <kbd>{x.r}</kbd>}{x.label}
          </button>
        ))}
      </div>
    </div>
  );
}
