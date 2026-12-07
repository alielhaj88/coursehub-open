import { describe, it, expect } from "vitest";
import { streaks, heatmapGrid, heatLevel } from "./streak";
const at = (s: string) => new Date(s + "T12:00:00");

describe("streaks", () => {
  it("is 0 with no activity", () => expect(streaks([], at("2026-12-04"))).toEqual({ current: 0, best: 0, studiedToday: false }));
  it("counts back from today when today has activity", () => {
    const r = streaks([at("2026-12-02"), at("2026-12-03"), at("2026-12-04")], at("2026-12-04"));
    expect(r).toEqual({ current: 3, best: 3, studiedToday: true });
  });
  it("keeps the streak alive from yesterday when today is empty", () => {
    const r = streaks([at("2026-12-02"), at("2026-12-03")], at("2026-12-04"));
    expect(r.current).toBe(2); expect(r.studiedToday).toBe(false);
  });
  it("breaks after a missed day and tracks best", () => {
    const r = streaks([at("2026-11-01"), at("2026-11-02"), at("2026-11-03"), at("2026-12-03")], at("2026-12-05"));
    expect(r.current).toBe(0); expect(r.best).toBe(3);
  });
  it("counts multiple completions on one day once", () => {
    expect(streaks([at("2026-12-04"), at("2026-12-04")], at("2026-12-04")).current).toBe(1);
  });
});

describe("heatmapGrid", () => {
  it("returns 20 Monday-first weeks ending in the week of today, with future days null", () => {
    const g = heatmapGrid([at("2026-12-04"), at("2026-12-04"), at("2026-12-01")], at("2026-12-04"), 20);
    expect(g.weeks.length).toBe(20);
    const last = g.weeks[19];
    expect(last.map(d => d && d.key)).toEqual(["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", null, null]);
    expect(last[4]!.count).toBe(2); expect(last[4]!.today).toBe(true);
    expect(last[1]!.count).toBe(1);
    expect(g.months).toEqual([
      { label: "Aug", week: 1 }, { label: "Sep", week: 6 }, { label: "Oct", week: 10 }, { label: "Nov", week: 14 }, { label: "Dec", week: 19 },
    ]);
  });
  it("labels each month on the week containing its 1st, whatever the weekday", () => {
    const g = heatmapGrid([], at("2026-12-07"), 20);
    expect(g.months).toEqual([
      { label: "Aug", week: 0 }, { label: "Sep", week: 5 }, { label: "Oct", week: 9 }, { label: "Nov", week: 13 }, { label: "Dec", week: 18 },
    ]);
  });
  it("maps counts to 5 levels", () => {
    expect([0, 1, 2, 3, 4, 5, 9].map(heatLevel)).toEqual([0, 1, 2, 3, 3, 4, 4]);
  });
});
