import { describe, it, expect } from "vitest";
import { readFraction } from "./ReadingProgress";

describe("readFraction", () => {
  it("is the share of the scrollable height passed", () => {
    expect(readFraction(0, 3000, 1000)).toBe(0);
    expect(readFraction(1000, 3000, 1000)).toBe(0.5);
    expect(readFraction(2000, 3000, 1000)).toBe(1);
  });
  it("clamps overscroll", () => {
    expect(readFraction(-40, 3000, 1000)).toBe(0);
    expect(readFraction(2100, 3000, 1000)).toBe(1);
  });
  it("counts a lesson that fits the window as read through", () => {
    expect(readFraction(0, 800, 1000)).toBe(1);
    expect(readFraction(0, 1000.5, 1000)).toBe(1);
  });
});
