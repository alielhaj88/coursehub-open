import { describe, expect, it } from "vitest";
import type { CourseMeta, LessonMeta } from "@/lib/content/schema";
import { deriveCourse } from "@/lib/domain/derive";
import { daysBetween, firstName, greet, nearLine, pickFor, shortTitle, type GreetCourse, type GreetInput } from "./greeting";

/** A course with `sizes[i]` lessons in section i; lesson ids l1, l2, ... in order. */
function course(id: string, title: string, sizes: number[]): CourseMeta {
  let n = 0;
  return {
    id, title, subtitle: "", code: "CC", reward: { title: "New headphones" },
    sections: sizes.map((size, si) => ({
      id: `s${si + 1}`, title: `Section ${si + 1}`,
      lessons: Array.from({ length: size }, () => {
        n++;
        return { id: `l${n}`, title: `Lesson title ${n}`, type: "reading", source: { name: "S" }, sectionId: `s${si + 1}` } as unknown as LessonMeta;
      }),
    })),
  };
}
const crash = course("cc", "Heat Transfer Crash Course: From Conduction to Heat Exchangers", [17, 6, 7, 5, 4, 8, 7]);
const doneUpTo = (meta: CourseMeta, k: number) => new Set(Array.from({ length: k }, (_, i) => `l${i + 1}`));
const item = (meta: CourseMeta, k: number, lastAt?: string): GreetCourse =>
  ({ view: deriveCourse(meta, doneUpTo(meta, k)), lastAt, reward: meta.reward.title });

const NOW = new Date("2026-12-13T08:30:00");
const day = (s: string) => new Date(`${s}T19:00:00`);
const run = (from: string, to: string) => {
  const out: Date[] = [];
  for (let d = new Date(`${from}T19:00:00`); d <= new Date(`${to}T19:00:00`); d.setDate(d.getDate() + 1)) out.push(new Date(d));
  return out;
};
const base = (over: Partial<GreetInput> = {}): GreetInput =>
  ({ name: "Alex Rivera", now: NOW, courses: [item(crash, 18, "2026-12-09T19:00:00Z")], activity: run("2026-12-05", "2026-12-09"), ...over });

const BANNED = /delve|leverage|unlock|robust|empower|minute|hour|streak is broken|lost|missed|failed|—/i;
const check = (g: ReturnType<typeof greet>) => {
  expect(`${g.title} ${g.body} ${g.action.label}`).not.toMatch(BANNED);
  // no emoji: nothing outside the Basic Multilingual Plane, no dingbats
  expect(`${g.title} ${g.body}`).not.toMatch(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/u);
  expect(g.title.length).toBeLessThanOrEqual(40);
  expect(g.body.length).toBeLessThanOrEqual(220);
  return g;
};

describe("helpers", () => {
  it("takes the first name and the short title", () => {
    expect(firstName("Alex Rivera")).toBe("Alex");
    expect(firstName("  ")).toBe("");
    expect(shortTitle(crash.title)).toBe("Heat Transfer Crash Course");
    expect(shortTitle("Control Systems")).toBe("Control Systems");
  });
  it("counts calendar days, not 24-hour spans", () => {
    expect(daysBetween(new Date("2026-12-12T23:50:00"), new Date("2026-12-13T00:10:00"))).toBe(1);
    expect(daysBetween(new Date("2026-12-09T19:00:00"), NOW)).toBe(4);
    expect(daysBetween(NOW, NOW)).toBe(0);
  });
  it("picks the same words all day and can differ between days", () => {
    const opts = ["a", "b", "c", "d", "e"];
    expect(pickFor(opts, "2026-12-13")).toBe(pickFor(opts, "2026-12-13"));
    const days = Array.from({ length: 10 }, (_, i) => pickFor(opts, `2026-12-${10 + i}`));
    expect(new Set(days).size).toBeGreaterThan(1);
  });
});

describe("greet", () => {
  it("welcomes someone with no courses and points to Import", () => {
    const g = check(greet(base({ courses: [], activity: [] })));
    expect(g.situation).toBe("no-courses");
    expect(g.title).toBe("Hi Alex, I’m Pip.");
    expect(g.action.href).toBe("/import");
  });

  it("tells a visitor on a first visit that they can create a course", () => {
    const g = check(greet(base({ name: "", courses: [item(crash, 0)], activity: [], visitor: true })));
    expect(g.situation).toBe("first-run");
    expect(g.action.href).toBe("/create");
    // once they've studied, Pip talks about their progress like anyone else's
    expect(greet(base({ visitor: true }))).toEqual(greet(base()));
  });

  it("introduces Pip on a first visit and starts lesson 1", () => {
    const g = check(greet(base({ courses: [item(crash, 0)], activity: [] })));
    expect(g.situation).toBe("first-run");
    expect(g.mood).toBe("wave");
    expect(g.body).toContain("“Lesson title 1”");
    expect(g.action).toEqual({ label: "Start course", href: "/courses/cc/l1" });
  });

  it("cheers a live streak and names the next lesson (studied yesterday)", () => {
    const g = check(greet(base({ now: new Date("2026-12-10T08:00:00") })));
    expect(g.situation).toBe("on-streak");
    expect(g.mood).toBe("cheer");
    expect(g.title).toBe("Welcome back, Alex!");
    expect(g.body).toContain("lesson 19, “Lesson title 19”");
    expect(g.body).toMatch(/5 days in a row/);
    expect(g.action).toEqual({ label: "Resume lesson 19", href: "/courses/cc/l19" });
  });

  it("waves (not cheers) for a one-day streak and asks for day two", () => {
    const g = check(greet(base({ now: new Date("2026-12-10T08:00:00"), activity: [day("2026-12-09")] })));
    expect(g.mood).toBe("wave");
    expect(g.body).toContain("two days in a row");
  });

  it("praises a lesson already done today", () => {
    const g = check(greet(base({ now: new Date("2026-12-09T21:00:00") })));
    expect(g.situation).toBe("done-today");
    expect(g.mood).toBe("happy");
    expect(g.body).toContain("5 days in a row");
    expect(g.action.label).toBe("Keep going");
  });

  it("is kind after a short break: progress, next lesson and the best run, never the lost streak", () => {
    const g = check(greet(base()));
    expect(g.situation).toBe("back-soon");
    expect(g.mood).toBe("warm");
    expect(g.body).toContain("18 of 54 lessons into Heat Transfer Crash Course");
    expect(g.body).toContain("lesson 19");
    expect(g.body).toContain("best run is 5 days, and today can start a new one");
    expect(g.body).not.toMatch(/streak/i);
  });

  it("welcomes back after a long break without counting the days", () => {
    const g = check(greet(base({ now: new Date("2027-01-20T08:00:00") })));
    expect(g.situation).toBe("back-later");
    expect(g.body).toContain("33% of Heat Transfer Crash Course");
    expect(g.body).not.toMatch(/\d+ days/);
  });

  it("celebrates when every course is finished", () => {
    const g = check(greet(base({ courses: [item(crash, 54, "2026-12-09T19:00:00Z")] })));
    expect(g.situation).toBe("all-done");
    expect(g.mood).toBe("proud");
    expect(g.body).toContain("all 54 lessons");
    expect(g.action.href).toBe("/trophies");
  });

  it("talks about the most recently studied unfinished course", () => {
    const other = course("cs", "Control Systems", [3, 3]);
    const g = check(greet(base({ courses: [item(other, 2, "2026-12-01T10:00:00Z"), item(crash, 18, "2026-12-09T19:00:00Z")] })));
    expect(g.action.href).toBe("/courses/cc/l19");
    const g2 = check(greet(base({ courses: [item(other, 6, "2026-12-10T10:00:00Z"), item(crash, 18, "2026-12-09T19:00:00Z")] })));
    expect(g2.action.href).toBe("/courses/cc/l19"); // the newer one is finished, so it is skipped
  });

  it("leaves the name out when none is set", () => {
    const g = check(greet(base({ name: "", now: new Date("2026-12-10T08:00:00") })));
    expect(g.title).toBe("Welcome back!");
  });

  it("stays within length limits for every day of a month in every situation", () => {
    for (let d = 1; d <= 31; d++) {
      const now = new Date(`2026-12-${String(d).padStart(2, "0")}T09:00:00`);
      for (const k of [0, 1, 18, 26, 51, 53, 54]) {
        check(greet(base({ now, courses: [item(crash, k, "2026-12-09T19:00:00Z")], activity: k ? run("2026-12-01", "2026-12-09") : [] })));
      }
    }
  });
});

describe("nearLine", () => {
  it("prefers the finish, then halfway, then a section end, then reviews", () => {
    expect(nearLine(item(crash, 53), 4)).toBe("It’s the last lesson before the finish and your reward: New headphones.");
    expect(nearLine(item(crash, 52), 0)).toMatch(/^Just 2 lessons to the finish/);
    expect(nearLine(item(crash, 26), 0)).toBe("One more lesson and you’re halfway.");
    expect(nearLine(item(crash, 21), 0)).toBe("Two more lessons finish section 2.");
    expect(nearLine(item(crash, 18), 3)).toBe("3 review items are waiting too.");
    expect(nearLine(item(crash, 18), 1)).toBe("1 review item is waiting too.");
    expect(nearLine(item(crash, 18), 0)).toBeNull();
  });
});
