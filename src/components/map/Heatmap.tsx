import type { ReactNode } from "react";
import { HEAT_OPACITY, heatLevel, heatmapGrid } from "@/lib/domain/streak";

/* Study-activity heatmap: the layout of heatmap() in design/ch.js, filled from real study dates. */

const CELL = 10, GAP = 3, TOP = 16, LABEL_W = 22; // LABEL_W: room for a 10px month abbreviation
// rounded so server and client markup agree across JS engines (see CourseMap)
const f = (v: number) => +v.toFixed(2);

type Props = { dates: Date[]; today: Date; weeks?: number; fluid?: boolean };

export function Heatmap({ dates, today, weeks = 20, fluid = false }: Props) {
  const grid = heatmapGrid(dates, today, weeks);
  const W = weeks * (CELL + GAP) - GAP, H = 7 * (CELL + GAP) - GAP + TOP;
  return (
    <svg className="heat" width={fluid ? "100%" : W} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Study activity, last ${weeks} weeks`}>
      {grid.months.map(m => {
        // a month starting in one of the last columns would run off the edge: right-align it to the grid
        const x = m.week * (CELL + GAP), edge = x + LABEL_W > W;
        return <text key={`${m.label}-${m.week}`} x={edge ? W : x} y={9} fontSize={10} textAnchor={edge ? "end" : undefined} style={{ fontFamily: "var(--font-ui)", fill: "var(--ink-3)" }}>{m.label}</text>;
      })}
      {grid.weeks.map((col, wk) => col.map((day, d) => {
        if (!day) return null;
        const x = wk * (CELL + GAP), y = TOP + d * (CELL + GAP);
        if (day.today) {
          return <rect key={day.key} x={f(x + 0.75)} y={f(y + 0.75)} width={f(CELL - 1.5)} height={f(CELL - 1.5)} rx={2} strokeWidth={1.5} style={{ fill: "none", stroke: "var(--course)" }} />;
        }
        return <rect key={day.key} x={x} y={y} width={CELL} height={CELL} rx={2} fillOpacity={HEAT_OPACITY[heatLevel(day.count)]} style={{ fill: "var(--ink)" }} />;
      }))}
    </svg>
  );
}

/** "Less ▢▢▢▢▢ More" scale, with an optional note on the right (e.g. the Today swatch). */
export function HeatLegend({ right }: { right?: ReactNode }) {
  return (
    <div className="heat-legend">
      <span>
        Less
        {HEAT_OPACITY.map((op, i) => (
          <i key={i} style={{ opacity: op, ...(i === 0 ? { marginLeft: 4 } : i === HEAT_OPACITY.length - 1 ? { marginRight: 4 } : {}) }} />
        ))}
        More
      </span>
      <span>{right}</span>
    </div>
  );
}
