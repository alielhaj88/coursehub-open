import { describe, expect, it } from "vitest";
import { boxes, choose, cover, overlap, type Target } from "./place";

// The live Library page at 1440 by 860 that showed the problem: Pip 104 by 111 in the corner, bubble 300 by 145.
const pip = { left: 1300, top: 723, right: 1404, bottom: 834 };
const size = { sideWidth: 300, aboveWidth: 300, height: 145 };
const btn = (left: number, top: number, w: number, h: number, weight = 10): Target => ({ left, top, right: left + w, bottom: top + h, weight });

describe("overlap and cover", () => {
  it("measures intersections", () => {
    expect(overlap({ left: 0, top: 0, right: 10, bottom: 10 }, { left: 5, top: 5, right: 20, bottom: 20 })).toBe(25);
    expect(overlap({ left: 0, top: 0, right: 10, bottom: 10 }, { left: 11, top: 0, right: 20, bottom: 10 })).toBe(0);
  });
  it("scores the covered fraction of each target times its weight", () => {
    const t = [btn(0, 0, 10, 10, 10)];
    expect(cover({ left: 0, top: 0, right: 5, bottom: 10 }, t, 0)).toBeCloseTo(5);
    expect(cover({ left: 50, top: 50, right: 60, bottom: 60 }, t, 0)).toBe(0);
  });
});

describe("choose", () => {
  it("keeps the default eye-level spot when nothing is underneath", () => {
    expect(choose(boxes(pip, size, false), [])).toBe("eye");
  });

  it("drops the bubble lower to clear the Library tile's Start course button", () => {
    const start = btn(1222, 633, 128, 35);
    const c = boxes(pip, size, false);
    expect(cover(c.eye, [start])).toBeGreaterThan(0);
    expect(choose(c, [start])).toBe("low");
    expect(cover(c.low, [start])).toBe(0);
  });

  it("goes above Pip when the space beside it is busy", () => {
    const row = [btn(980, 640, 300, 200, 4)];
    expect(choose(boxes(pip, size, false), row)).toBe("above");
  });

  it("weighs the primary action over a plain link", () => {
    const c = boxes(pip, size, false);
    // eye covers a primary button, low covers a plain link: low wins
    const targets = [btn(1100, 660, 100, 30, 10), btn(1100, 800, 100, 20, 2)];
    expect(choose(c, targets)).toBe("low");
  });

  it("doesn't switch for a near tie, so the bubble stays put while scrolling", () => {
    const c = boxes(pip, size, false);
    const t = [btn(1150, 690, 40, 20, 2)]; // under every spot equally
    expect(choose(c, t, "low")).toBe("low");
  });
});
