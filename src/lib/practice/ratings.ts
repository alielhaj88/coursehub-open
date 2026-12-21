/*
 * How a learner answers a flashcard. Three plain answers, sent to the review scheduler as FSRS ratings: Didn't know
 * is Again (back soon), Unsure is Hard, Knew it is Good. FSRS's fourth rating, Easy, isn't offered: next to Knew it
 * it only made the choice harder. Reviews saved with it before still load and schedule, since scheduling takes any
 * FSRS grade (lib/practice/review). Pure: shared by the card, the lesson deck, the review session and tests.
 */

/** The FSRS rating each answer sends: 1 Again, 2 Hard, 3 Good. Also the key that picks it. */
export type CardRating = 1 | 2 | 3;
export const RATINGS: { r: CardRating; label: string; score: number }[] = [
  { r: 1, label: "Didn’t know", score: 0 }, { r: 2, label: "Unsure", score: 0.5 }, { r: 3, label: "Knew it", score: 1 },
];
/** The rating a number key picks, or null for any other key. */
export const ratingForKey = (key: string): CardRating | null => (RATINGS.some(x => String(x.r) === key) ? (Number(key) as CardRating) : null);
/** The score an answer counts for in mastery. */
export const ratingScore = (r: CardRating) => RATINGS.find(x => x.r === r)?.score ?? 0;
