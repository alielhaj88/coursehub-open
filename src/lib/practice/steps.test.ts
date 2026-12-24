import { describe, expect, it } from "vitest";
import { stepAsks, stepperView } from "./steps";

const ask = { ask: "Flow rate?", answer: 1.3 };
const plain = {};

describe("stepperView", () => {
  it("asks the last step's question before opening its working", () => {
    const steps = [plain, ask, ask];
    expect(stepperView(steps, 1)).toEqual({ at: 1, asking: true, done: false });
    // "See the working" on the step before the last moves on to the last question, it does not answer it
    expect(stepperView(steps, 2)).toEqual({ at: 2, asking: true, done: false });
    expect(stepperView(steps, 3)).toEqual({ at: 2, asking: false, done: true });
  });
  it("is done on arriving at a last step that asks nothing", () => {
    expect(stepperView([ask, plain], 1)).toEqual({ at: 1, asking: false, done: true });
  });
  it("asks in an example with a single step", () => {
    expect(stepperView([ask], 0)).toEqual({ at: 0, asking: true, done: false });
    expect(stepperView([ask], 1)).toEqual({ at: 0, asking: false, done: true });
  });
  it("keeps a saved position inside the example", () => {
    expect(stepperView([ask, ask], 9)).toEqual({ at: 1, asking: false, done: true });
    expect(stepperView([ask, ask], -1)).toEqual({ at: 0, asking: true, done: false });
  });
  it("only asks when there is a number to check against", () => {
    expect(stepAsks({ ask: "How much?" })).toBe(false);
    expect(stepAsks({ ask: "How much?", answer: 0 })).toBe(true);
  });
});
