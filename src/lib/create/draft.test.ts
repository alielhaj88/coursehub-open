import { describe, expect, it } from "vitest";
import { draftForTopic, EMPTY_DRAFT, type Draft } from "./draft";

const halfway: Draft = { ...EMPTY_DRAFT, topic: "How jet engines work", step: 4, level: "new", goals: ["curious"] };

describe("draftForTopic", () => {
  it("opens on the second question once a topic is given", () => {
    expect(draftForTopic(EMPTY_DRAFT, "  Music   theory ")).toEqual({ ...EMPTY_DRAFT, topic: "Music theory", step: 1 });
  });
  it("carries on with the saved answers when the topic is the same", () => {
    expect(draftForTopic(halfway, "how jet engines work ")).toBe(halfway);
    expect(draftForTopic({ ...halfway, step: 0 }, halfway.topic)).toEqual({ ...halfway, step: 1 });
  });
  it("starts over for a different topic", () => {
    expect(draftForTopic(halfway, "Personal finance")).toEqual({ ...EMPTY_DRAFT, topic: "Personal finance", step: 1 });
  });
  it("leaves the draft alone without a usable topic", () => {
    expect(draftForTopic(halfway, " ")).toBe(halfway);
    expect(draftForTopic(EMPTY_DRAFT, "a")).toBe(EMPTY_DRAFT);
  });
  it("keeps the topic within the flow's limit", () => {
    expect(draftForTopic(EMPTY_DRAFT, "x".repeat(300)).topic).toHaveLength(200);
  });
});
