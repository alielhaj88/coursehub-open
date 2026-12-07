import { describe, expect, it } from "vitest";
import type { CourseMeta } from "@/lib/content/schema";
import { CERTIFICATE_DISCLAIMER, describeCourse } from "./describe";

const meta = {
  id: "x", title: "Example Course", subtitle: "A subtitle.",
  sections: [{ id: "s1", title: "One", lessons: [{ id: "l-1-1", title: "A", type: "reading" }] }],
} as unknown as CourseMeta;

describe("describeCourse", () => {
  it("ends with the disclaimer, so a pasted description always carries it", () => {
    const text = describeCourse(meta, "2026-12-01T00:00:00.000Z");
    expect(text.endsWith(CERTIFICATE_DISCLAIMER)).toBe(true);
    expect(text).toContain("not an official certificate");
    expect(text).toContain("accept no liability");
  });
  it("keeps the whole description under LinkedIn's 2,000-character limit", () => {
    const big = { ...meta, sections: Array.from({ length: 12 }, (_, i) => ({ id: `s${i}`, title: `Section title number ${i}`, lessons: [{ id: `l-${i}`, title: "A", type: "reading" }] })) } as unknown as CourseMeta;
    expect(describeCourse(big, "2026-12-01T00:00:00.000Z").length).toBeLessThan(2000);
  });
  it("counts video-and-reading lessons under their own name", () => {
    const m = { ...meta, sections: [{ id: "s1", title: "One", lessons: [{ id: "a", title: "A", type: "mixed" }, { id: "b", title: "B", type: "mixed" }, { id: "c", title: "C", type: "reading" }] }] } as unknown as CourseMeta;
    expect(describeCourse(m)).toContain("2 video and reading lessons and 1 reading");
  });
});
