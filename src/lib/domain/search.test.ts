import { describe, it, expect } from "vitest";
import { score, highlight } from "./search";
describe("palette search", () => {
  it("prefers prefix and word-start matches", () => {
    expect(score("bode", "Bode plots by hand")).toBeGreaterThan(score("bode", "Sketch the Bode plot"));
    expect(score("bph", "Bode plots by hand")).toBeGreaterThan(0);
    expect(score("xyz", "Bode plots by hand")).toBe(0);
  });
  it("returns highlight ranges for matched characters", () => {
    expect(highlight("bode", "Bode plots")).toEqual([[0, 4]]);
  });
  it("ignores punctuation, hyphens and accents", () => {
    expect(score("second order", "Second-order systems")).toBeGreaterThan(0);
    expect(score("state space", "State-space representation")).toBeGreaterThan(0);
    expect(score("steady state", "Sinusoidal steady state")).toBeGreaterThan(0);
    expect(score("steady state", "Steady-state error")).toBeGreaterThan(0);
    expect(score("astrom", "Åström & Murray")).toBeGreaterThan(0);
  });
  it("ranks a fuzzy word-start match above a non-match", () => {
    expect(score("tf", "Check: transfer functions")).toBeGreaterThan(score("tf", "Tune a PID loop"));
  });
  it("prefers the word-start occurrence and maps ranges to the original text", () => {
    expect(highlight("o", "From ODE to transfer function")).toEqual([[5, 6]]);
    expect(highlight("second order", "Second-order systems")).toEqual([[0, 12]]);
  });
});

import { fold } from "./search";
describe("fold", () => {
  it("folds case, accents and runs of punctuation like the title matcher", () => {
    expect(fold("  Café — Heat-Exchanger (ε-NTU)!  ")).toBe("cafe heat exchanger ε ntu");
    expect(fold("")).toBe("");
  });
});
