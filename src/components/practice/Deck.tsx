"use client";
import "@/styles/screens/practice.css";
import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import type { LessonMeta } from "@/lib/content/schema";
import { itemConcepts } from "@/lib/practice/items";
import { recordAnswer } from "@/lib/practice/record";
import { useLessonActions } from "@/components/lesson/LessonActions";
import { ratingScore, type CardRating } from "@/lib/practice/ratings";
import { CardItem } from "./CardItem";
import { usePunch } from "./Punch";

/** The lesson's flashcards, one at a time. Each rating schedules the card in the review queue. */
export function Deck({ lesson }: { lesson: LessonMeta }) {
  const cards = useMemo(() => lesson.cards ?? [], [lesson.cards]);
  const { courseId, lessonId } = useLessonActions();
  const punch = usePunch(courseId);
  const [i, setI] = useState(0);
  const [rated, setRated] = useState<Record<string, CardRating>>({});
  const rated0 = useRef(new Set<string>());
  const done = i >= cards.length;
  const rate = useCallback((r: CardRating) => {
    const c = cards[i];
    if (!c) return;
    const first = !rated0.current.has(c.id);
    rated0.current.add(c.id);
    setRated(x => ({ ...x, [c.id]: r }));
    punch(recordAnswer({ courseId, lessonId, itemId: c.id, kind: "card", concepts: itemConcepts(lesson, c.concepts), score: ratingScore(r), first, source: "lesson", reviewable: true, grade: r }));
    setI(i + 1);
  }, [cards, i, courseId, lessonId, lesson, punch]);
  if (!cards.length) return null;
  return (
    <section className="deck" aria-labelledby="deck-h">
      <div className="deck-h"><h2 className="l-h" id="deck-h">Flashcards</h2><span>{done ? <>All <span className="num">{cards.length}</span> rated</> : <>Card <span className="num">{i + 1}</span> of <span className="num">{cards.length}</span></>}</span></div>
      {done ? (
        <div className="deck-done">
          <span>These cards come back in your review, sooner for the ones you didn’t know or were unsure of.</span>
          <span className="acts" style={{ display: "flex", gap: 8 }}>
            <button className="btn btn-sm" onClick={() => setI(0)}><Icon name="refresh" />Go through again</button>
            <Link className="btn btn-sm" href={`/practice?course=${courseId}`}>Practice</Link>
          </span>
        </div>
      ) : (
        <div key={i} className="ps-item"><CardItem card={cards[i]} onRate={rate} rated={rated[cards[i].id] ?? null} /></div>
      )}
      {!done && <div className="deck-nav"><span>Turn the card over, then say whether you knew it.</span>{i > 0 && <button className="btn btn-ghost btn-sm" onClick={() => setI(i - 1)}><Icon name="left" />Back</button>}</div>}
    </section>
  );
}
