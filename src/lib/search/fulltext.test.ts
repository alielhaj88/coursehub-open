import { describe, it, expect } from "vitest";
import { countHits, fulltextQuery, makeDoc, snippet } from "./fulltext";

describe("full-text search", () => {
  it("waits for three letters or digits", () => {
    expect(fulltextQuery("pi")).toBeNull();
    expect(fulltextQuery(" P-I ")).toBeNull();
    expect(fulltextQuery("PID")).toBe("pid");
    expect(fulltextQuery("Heat-exchanger")).toBe("heat exchanger");
  });
  it("matches phrases across case, accents and punctuation", () => {
    const d = makeDoc("The Café's heat-exchanger: approach temperature.");
    expect(countHits(d.folded, fulltextQuery("cafe")!)).toBe(1);
    expect(countHits(d.folded, fulltextQuery("heat exchanger")!)).toBe(1);
    expect(countHits(d.folded, fulltextQuery("APPROACH  temperature")!)).toBe(1);
  });
  it("counts short queries only where a word starts, longer ones anywhere", () => {
    const d = makeDoc("A telescope has scope. Use COP and cop.");
    expect(countHits(d.folded, "cop")).toBe(2);
    expect(countHits(d.folded, "scope")).toBe(2);
  });
  it("cuts an excerpt around the match on word boundaries", () => {
    const text = "Lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor. The approach temperature is the gap between leaving water and entering air. More words follow here to make it long enough to cut.";
    const s = snippet(text, "approach temperature", 20, 60);
    expect(s.startsWith("…")).toBe(true);
    expect(s.endsWith("…")).toBe(true);
    expect(s).toContain("approach temperature");
    expect(s.length).toBeLessThan(90);
  });
  it("falls back to the start when the words can't be found in the original", () => {
    expect(snippet("Short text.", "missing")).toBe("Short text.");
  });
});
