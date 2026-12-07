import { describe, it, expect } from "vitest";
import { milestoneEvents } from "./milestones";
import { deriveCourse } from "./derive";
import { fixture } from "./test-fixtures";
const v = (...ids: string[]) => deriveCourse(fixture, new Set(ids));

describe("milestoneEvents", () => {
  it("emits section when a section becomes complete", () => {
    expect(milestoneEvents(v("a"), v("a", "b"), new Set())).toEqual([{ kind: "section", sectionId: "s1", sectionIndex: 0 }]);
  });
  it("emits halfway once when crossing 50%", () => {
    const e = milestoneEvents(v("a", "b"), v("a", "b", "c"), new Set());
    expect(e.some(x => x.kind === "halfway")).toBe(true);
    expect(milestoneEvents(v("a", "b"), v("a", "b", "c"), new Set(["halfway"])).some(x => x.kind === "halfway")).toBe(false);
  });
  it("emits course (and not section) when the last lesson completes", () => {
    expect(milestoneEvents(v("a", "b", "c", "d", "e"), v("a", "b", "c", "d", "e", "f"), new Set(["halfway"]))).toEqual([{ kind: "course" }]);
  });
  it("emits section before halfway when both happen at once", () => {
    expect(milestoneEvents(v("c", "d"), v("c", "d", "e"), new Set())).toEqual([{ kind: "section", sectionId: "s2", sectionIndex: 1 }, { kind: "halfway" }]);
  });
  it("does not re-emit already celebrated keys", () => {
    expect(milestoneEvents(v("a"), v("a", "b"), new Set(["section:s1"]))).toEqual([]);
  });
});
