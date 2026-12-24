import { describe, expect, it } from "vitest";
import { isAnswered, nextOpen, optionForKey, optionLetter, readRun, rightOnSecond, runScore, secondTryOpen, tryPatch, type AnswerState } from "./quiz";

describe("check runs", () => {
  it("scores first tries, with part marks and open questions", () => {
    expect(runScore([{ first: 1 }, { first: 0, answer: "right on the retry" }, { first: 0.67 }, undefined])).toBe(1.7);
    expect(runScore([])).toBe(0);
  });
  it("gives half a point for a right second try, and nothing after that", () => {
    const tries = (...scores: number[]) => scores.reduce<AnswerState>((s, x) => ({ ...s, ...tryPatch(s, x) }), {});
    expect(runScore([tries(1)])).toBe(1);
    expect(runScore([tries(0, 1)])).toBe(0.5);
    expect(runScore([tries(0, 0, 1)])).toBe(0);
    expect(runScore([tries(1), tries(0, 1), tries(0)])).toBe(1.5);
    expect(rightOnSecond(tries(0, 0, 1))).toBe(false);
  });
  it("offers the half point only after one miss, and not once the answer is shown", () => {
    expect(secondTryOpen({ first: 0 })).toBe(true);
    expect(secondTryOpen({ first: 0, shown: true })).toBe(false);
    expect(secondTryOpen({ first: 0, second: 0 })).toBe(false);
    expect(secondTryOpen({ first: 1 })).toBe(false);
    expect(secondTryOpen({})).toBe(false);
  });
  it("counts a question as answered from its first try, even a wrong one", () => {
    expect(isAnswered({ first: 0, answer: null })).toBe(true);
    expect(isAnswered({ answer: "a draft" })).toBe(false);
    expect(isAnswered(undefined)).toBe(false);
  });
  it("goes to the next open question, wrapping to skipped ones", () => {
    expect(nextOpen([true, false, false], 0)).toBe(1);
    expect(nextOpen([true, true, false, true], 0)).toBe(2);
    expect(nextOpen([true, false, true], 2)).toBe(1);
  });
  it("has nowhere to go once every other question is answered", () => {
    expect(nextOpen([true, true, true], 2)).toBeNull();
    expect(nextOpen([true], 0)).toBeNull();
  });
  it("reads a saved run, and starts fresh from anything else", () => {
    const run = { id: "r1", answers: { a: { first: 1, answer: "x" } } };
    expect(readRun(run)).toEqual(run);
    expect(readRun(undefined)).toEqual({ id: "", answers: {} });
    expect(readRun({ id: 3, answers: [] })).toEqual({ id: "", answers: {} });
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
