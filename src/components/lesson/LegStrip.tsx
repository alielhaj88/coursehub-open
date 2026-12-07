import type { SectionView } from "@/lib/domain/derive";

/** The current section's leg: control k punched, the leg's lesson ticks, control k+1. Ported from lesson.js strip(). */
export function LegStrip({ sec, here }: { sec: SectionView; here: number }) {
  const W = 248, H = 48, cy = 24, R = 8, x1 = 12, x2 = W - 16;
  const a = x1 + R, b = x2 - R;
  const tx = (t: number) => a + ((b - a) * (t + 1)) / (sec.count + 1);
  const hx = tx(here);
  const doneCount = sec.lessons.filter(l => l.done).length;
  return (
    <svg className="map" viewBox={`0 0 ${W} ${H + 6}`} role="img" aria-label={`Progress from ${sec.index === 0 ? "the start" : `milestone ${sec.index}`} to milestone ${sec.index + 1}: ${doneCount} of ${sec.count} lessons done`}>
      <path className="stub" d={`M-6 ${cy}H${x1 - R}`} />
      <path className="stub ahead" d={`M${x2 + R} ${cy}H${W + 8}`} />
      <path className="leg" d={`M${a} ${cy}H${hx}`} />
      <path className="leg ahead" d={`M${hx} ${cy}H${b}`} />
      {sec.lessons.map((l, t) => {
        const x = tx(t);
        if (t === here) {
          return (
            <g key={l.id}>
              <g className="strip-here"><circle className="here-ring" cx={x} cy={cy} r="5.5" /><circle className="here" cx={x} cy={cy} r="2.25" /></g>
              <path className="tick strip-tick" d={`M${x} ${cy - 4}V${cy + 4}`} pathLength={1} />
              <text className="label" x={x} y={cy - 11} textAnchor="middle">L{sec.first + t}</text>
            </g>
          );
        }
        return <path key={l.id} className={`tick ${l.done ? "" : "ahead"}`} d={`M${x} ${cy - 4}V${cy + 4}`} />;
      })}
      <circle className="control" cx={x1} cy={cy} r={R} /><circle className="dot" cx={x1} cy={cy} r="2.7" />
      <circle className="halo" cx={x2} cy={cy} r={R + 5} /><circle className="control current" cx={x2} cy={cy} r={R} />
      <text className="numeral" x={x1} y={cy + 24} textAnchor="middle">{sec.index}</text>
      <text className="numeral on" x={x2} y={cy + 24} textAnchor="middle">{sec.index + 1}</text>
    </svg>
  );
}
