import { describe, it, expect } from "vitest";
import { shortTopic } from "./Flow";

describe("shortTopic", () => {
  it("lowercases common opening words mid-sentence", () => {
    expect(shortTopic("Personal finance from scratch")).toBe("personal finance from scratch");
    expect(shortTopic("How jet engines work, from the Brayton cycle")).toBe("how jet engines work");
  });
  it("keeps proper nouns and acronyms", () => {
    expect(shortTopic("Python for data analysis")).toBe("Python for data analysis");
    expect(shortTopic("HVAC load calculations")).toBe("HVAC load calculations");
  });
});
