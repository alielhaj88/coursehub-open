import { describe, expect, it } from "vitest";
import { splitMath } from "./MathText";

describe("splitMath", () => {
  it("finds inline and display maths", () => {
    expect(splitMath("Mach $M_0 = 0.8$ and $$a=b$$ or \\(x\\)")).toEqual([
      { math: false, text: "Mach " }, { math: true, tex: "M_0 = 0.8", display: false }, { math: false, text: " and " },
      { math: true, tex: "a=b", display: true }, { math: false, text: " or " }, { math: true, tex: "x", display: false },
    ]);
  });
  it("leaves prices alone", () => {
    expect(splitMath("Pay $5 and $10 today")).toEqual([{ math: false, text: "Pay $5 and $10 today" }]);
    expect(splitMath("It costs $ 20")).toEqual([{ math: false, text: "It costs $ 20" }]);
  });
});

describe("inline code", () => {
  it("finds backtick code", () => {
    expect(splitMath("Use `int` here")).toEqual([{ math: false, text: "Use " }, { math: false, text: "int", code: true }, { math: false, text: " here" }]);
  });
});

describe("code blocks", () => {
  it("finds a fenced block and drops the language line", () => {
    expect(splitMath("What prints?\n```python\nx = 1\nprint(x)\n```")).toEqual([
      { math: false, text: "What prints?\n" }, { math: false, text: "x = 1\nprint(x)", code: true, block: true },
    ]);
  });
});
