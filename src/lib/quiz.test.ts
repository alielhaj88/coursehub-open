import { describe, expect, it } from "vitest";
import { newRun, optionForKey, optionLetter, recordFirstTry, score } from "./quiz";

describe("quiz scoring", () => {
  it("counts only first-try correct answers", () => {
    let run = newRun(3);
    run = recordFirstTry(run, 0, true);
    run = recordFirstTry(run, 1, false);
    run = recordFirstTry(run, 1, true); // retry after a miss does not count
    run = recordFirstTry(run, 2, true);
    expect(run).toEqual([true, false, true]);
    expect(score(run)).toBe(2);
  });
  it("starts unanswered", () => {
    expect(score(newRun(4))).toBe(0);
    expect(newRun(2)).toEqual([null, null]);
  });
  it("does not change a recorded first try", () => {
    const run = recordFirstTry(newRun(1), 0, true);
    expect(recordFirstTry(run, 0, false)).toBe(run);
  });
});

describe("optionForKey", () => {
  it("maps digits and letters", () => {
    expect(optionForKey("1", 4)).toBe(0);
    expect(optionForKey("4", 4)).toBe(3);
    expect(optionForKey("b", 4)).toBe(1);
    expect(optionForKey("D", 4)).toBe(3);
  });
  it("rejects out-of-range and non-answer keys", () => {
    expect(optionForKey("5", 4)).toBeNull();
    expect(optionForKey("e", 4)).toBeNull();
    expect(optionForKey("Enter", 4)).toBeNull();
    expect(optionForKey("0", 4)).toBeNull();
  });
  it("letters options", () => { expect(optionLetter(2)).toBe("C"); });
});
