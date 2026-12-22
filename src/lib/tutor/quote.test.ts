import { describe, expect, it } from "vitest";
import { MAX_TURN_CHARS } from "./prompt";
import { MAX_QUOTE_CHARS, questionRoom, splitQuote, tidyQuote, withQuote } from "./quote";

describe("tidyQuote", () => {
  it("trims, and drops runs of blank lines but keeps code indentation", () => {
    expect(tidyQuote("\n  def f():  \n    return 1\n\n\n\nnext \n")).toBe("  def f():\n    return 1\n\nnext");
  });
  it("is empty for spaces and punctuation alone", () => {
    expect(tidyQuote("  \n ")).toBe("");
    expect(tidyQuote(" . ")).toBe("");
  });
  it("cuts a long selection at a word", () => {
    const q = tidyQuote("coolant ".repeat(500));
    expect(q.length).toBeLessThanOrEqual(MAX_QUOTE_CHARS);
    expect(q.endsWith("coolant…")).toBe(true);
  });
});

describe("withQuote and splitQuote", () => {
  it("round-trips, blank lines included", () => {
    const quote = "A cold plate\n\n$Q = m c_p \\Delta T$", question = "Why?\n\nIn steps.";
    expect(splitQuote(withQuote(quote, question))).toEqual({ quote, question });
  });
  it("leaves a plain question alone", () => {
    expect(withQuote(null, "Why?")).toBe("Why?");
    expect(splitQuote("Is 3 > 2?\n> yes")).toEqual({ quote: null, question: "Is 3 > 2?\n> yes" });
    expect(splitQuote("> only a quote")).toEqual({ quote: null, question: "> only a quote" });
  });
  it("leaves room so quote and question fit in one turn, even with many short lines", () => {
    const quote = tidyQuote("a\n".repeat(5000));
    const room = questionRoom(quote);
    expect(room).toBeGreaterThan(500);
    expect(withQuote(quote, "x".repeat(room)).length).toBeLessThanOrEqual(MAX_TURN_CHARS);
    expect(questionRoom(null)).toBe(MAX_TURN_CHARS);
  });
});
