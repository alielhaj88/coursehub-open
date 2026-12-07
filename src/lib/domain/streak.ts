import { dayKey } from "./format";

export function streaks(dates: Date[], today: Date) {
  const days = new Set(dates.map(dayKey));
  const back = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() - n); return x; };
  const studiedToday = days.has(dayKey(today));
  let current = 0;
  const start = studiedToday ? today : back(today, 1);
  if (days.has(dayKey(start))) { let i = 0; while (days.has(dayKey(back(start, i)))) i++; current = i; }
  const sorted = [...days].sort(); let best = 0, run = 0, prev: string | null = null;
  for (const k of sorted) {
    if (prev) { const p = new Date(prev + "T12:00:00"); p.setDate(p.getDate() + 1); run = dayKey(p) === k ? run + 1 : 1; } else run = 1;
    best = Math.max(best, run); prev = k;
  }
  return { current, best: Math.max(best, current), studiedToday };
}

export type HeatDay = { key: string; count: number; today: boolean };
export function heatmapGrid(dates: Date[], today: Date, weeks = 20) {
  const counts = new Map<string, number>();
  for (const d of dates) { const k = dayKey(d); counts.set(k, (counts.get(k) ?? 0) + 1); }
  const dow = (today.getDay() + 6) % 7;                       // Monday = 0
  const monday = new Date(today); monday.setHours(12, 0, 0, 0); monday.setDate(monday.getDate() - dow - (weeks - 1) * 7);
  const out: (HeatDay | null)[][] = []; const months: { label: string; week: number }[] = [];
  const todayKey = dayKey(today);
  for (let w = 0; w < weeks; w++) {
    const col: (HeatDay | null)[] = [];
    for (let d = 0; d < 7; d++) {
      const x = new Date(monday); x.setDate(monday.getDate() + w * 7 + d);
      const k = dayKey(x);
      if (k > todayKey) { col.push(null); continue; }
      if (x.getDate() === 1 && months[months.length - 1]?.week !== w) months.push({ label: x.toLocaleDateString("en-US", { month: "short" }), week: w });
      col.push({ key: k, count: counts.get(k) ?? 0, today: k === todayKey });
    }
    out.push(col);
  }
  return { weeks: out, months };
}
export const heatLevel = (n: number) => (n <= 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : n <= 4 ? 3 : 4);
export const HEAT_OPACITY = [0.06, 0.2, 0.38, 0.62, 0.9];
