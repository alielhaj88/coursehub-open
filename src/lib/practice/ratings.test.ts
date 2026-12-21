import { describe, expect, it } from "vitest";
import { Rating } from "ts-fsrs";
import { RATINGS, ratingForKey, ratingScore } from "./ratings";
import { gradeOf, schedule } from "./review";

describe("flashcard answers", () => {
  it("offers three plain answers mapped to FSRS Again, Hard and Good", () => {
    expect(RATINGS.map(x => x.label)).toEqual(["Didn’t know", "Unsure", "Knew it"]);
    expect(RATINGS.map(x => x.r)).toEqual([Rating.Again, Rating.Hard, Rating.Good]);
  });
  it("picks an answer with keys 1 to 3 only", () => {
    expect(["1", "2", "3"].map(ratingForKey)).toEqual([1, 2, 3]);
    expect(ratingForKey("4")).toBeNull();
    expect(ratingForKey("0")).toBeNull();
    expect(ratingForKey("a")).toBeNull();
  });
  it("scores answers so only Knew it counts as right", () => {
    expect(ratingScore(1)).toBe(0);
    expect(ratingScore(2)).toBeLessThan(0.7);
    expect(ratingScore(3)).toBeGreaterThanOrEqual(0.7);
    expect(gradeOf(ratingScore(3))).toBe(Rating.Good);
  });
  it("still schedules cards rated Easy before, and reschedules them with the new answers", () => {
    const now = new Date("2026-12-01T09:00:00Z");
    const easy = schedule(undefined, "l", Rating.Easy, now);
    expect(new Date(easy.due).getTime()).toBeGreaterThan(now.getTime());
    const later = new Date(easy.due);
    const prev = { ...easy, courseId: "c", itemId: "i", updatedAt: later.toISOString() };
    const knew = schedule(prev, "l", Rating.Good, later), missed = schedule(prev, "l", Rating.Again, later);
    expect(new Date(knew.due).getTime()).toBeGreaterThan(new Date(missed.due).getTime());
  });
});
