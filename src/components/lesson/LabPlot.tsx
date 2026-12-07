export type Plot = { title: string; x: [number, number]; y: [number, number]; xLabel: string; yLabel: string; lines: [string, [number, number][], string?][]; points?: [number, number, string][] };

const W = 340, H = 220, L = 40, R = 8, T = 8, B = 30;
const nice = (n: number) => (Math.abs(n) >= 100 ? Math.round(n) : Math.round(n * 100) / 100);

/** A small line chart drawn from a lab's own numbers. Lines differ by dash pattern, so they read without colour. */
export function LabPlot({ plot }: { plot: Plot }) {
  const { x, y } = plot;
  const px = (v: number) => L + ((v - x[0]) / (x[1] - x[0] || 1)) * (W - L - R);
  const py = (v: number) => H - B - ((v - y[0]) / (y[1] - y[0] || 1)) * (H - T - B);
  const ticks = (r: [number, number]) => [0, 0.25, 0.5, 0.75, 1].map(k => r[0] + k * (r[1] - r[0]));
  const id = `clip-${plot.title.replace(/\W+/g, "-")}`;
  return (
    <figure className="lab-plot">
      <figcaption>{plot.title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${plot.title}: ${plot.yLabel} against ${plot.xLabel}`}>
        <clipPath id={id}><rect x={L} y={T} width={W - L - R} height={H - T - B} /></clipPath>
        {ticks(y).map(v => <g key={v}><line className="g" x1={L} x2={W - R} y1={py(v)} y2={py(v)} /><text x={L - 5} y={py(v) + 3} textAnchor="end">{nice(v)}</text></g>)}
        {ticks(x).map(v => <text key={v} x={px(v)} y={H - B + 12} textAnchor="middle">{nice(v)}</text>)}
        <text x={(L + W) / 2} y={H - 3} textAnchor="middle">{plot.xLabel}</text>
        <text x={9} y={(H - B) / 2} textAnchor="middle" transform={`rotate(-90 9 ${(H - B) / 2})`}>{plot.yLabel}</text>
        <g clipPath={`url(#${id})`}>
          {plot.lines.map(([name, pts, dash]) => <polyline key={name} className="l" strokeDasharray={dash} points={pts.map(([a, b]) => `${px(a).toFixed(1)},${py(b).toFixed(1)}`).join(" ")} />)}
          {plot.points?.map(([a, b, label], k) => <g key={k}><circle className="p" cx={px(a)} cy={py(b)} r={label ? 3.5 : 1.8} />{label && <text className="pl" x={px(a) + 5} y={py(b) - 5}>{label}</text>}</g>)}
        </g>
      </svg>
      {plot.lines.length > 1 && <p className="lab-key">{plot.lines.map(([n, , d]) => `${n} (${!d ? "solid" : d === "4 4" ? "dashed" : "dotted"})`).join(" · ")}</p>}
    </figure>
  );
}
