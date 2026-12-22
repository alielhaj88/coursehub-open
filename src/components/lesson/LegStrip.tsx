import type { SectionView } from "@/lib/domain/derive";

/** The current section's leg, as on the course map: its own number, a step per lesson, then the next number (or the
    finish). The marker stands where the open lesson starts, and moves one step on when that lesson is done. */
export function LegStrip({ sec, here, last }: { sec: SectionView; here: number; last: boolean }) {
  const W = 248, H = 48, cy = 24, R = 8, x1 = 16, x2 = W - 16;
  const a = x1 + R, b = x2 - (last ? R + 2 : R);
  const step = here + (sec.lessons[here].done ? 1 : 0), k = step / sec.count, x = a + (b - a) * k;
  const complete = sec.doneCount === sec.count, atStart = step === 0, atEnd = step === sec.count;
  const on = (v: boolean) => ({ opacity: v ? 1 : 0 });
  return (
    <svg className="map" viewBox={`0 0 ${W} ${H + 6}`} role="img" aria-label={`Progress from section ${sec.index + 1} to ${last ? "the finish" : `section ${sec.index + 2}`}: ${sec.doneCount} of ${sec.count} lessons done`}>
      {sec.index > 0 && <path className="stub" d={`M-6 ${cy}H${x1 - R}`} />}
      {!last && <path className="stub ahead" d={`M${x2 + R} ${cy}H${W + 8}`} />}
      <path className="leg ahead" d={`M${a} ${cy}H${b}`} />
      <path className="leg strip-line" d={`M${a} ${cy}H${b}`} style={{ transform: `scaleX(${k})`, transformOrigin: `${a}px ${cy}px` }} />
      {sec.lessons.slice(0, -1).map((l, t) => {
        const tx = a + (b - a) * (t + 1) / sec.count;
        return <path key={l.id} className={`tick ${l.done ? "" : "ahead"}`} d={`M${tx} ${cy - 4}V${cy + 4}`} />;
      })}
      <circle className="halo strip-fade" cx={x1} cy={cy} r={R + 5} style={on(atStart)} />
      <circle className={`control ${complete ? "" : "current"}`} cx={x1} cy={cy} r={R} />
      {complete && <circle className="dot" cx={x1} cy={cy} r="2.7" />}
      <circle className="halo strip-fade" cx={x2} cy={cy} r={R + 5} style={on(atEnd)} />
      {last
        ? <><circle className={`finish ${atEnd ? "" : "ahead"}`} cx={x2} cy={cy} r={R + 2} /><circle className={`finish ${atEnd ? "" : "ahead"}`} cx={x2} cy={cy} r={R - 2} /></>
        : <circle className={`control ${atEnd ? "current" : "ahead"}`} cx={x2} cy={cy} r={R} />}
      <g className="strip-here" style={{ transform: `translateX(${x}px)`, ...on(!atStart && !atEnd) }}>
        <circle className="halo" cy={cy} r="9.5" /><circle className="here-ring" cy={cy} r="5.5" /><circle className="here" cy={cy} r="2.25" />
      </g>
      <text className="label" x={a + (b - a) * here / sec.count - (here ? 0 : R)} y={cy - 15} textAnchor="middle">L{sec.first + here}</text>
      <text className="numeral on" x={x1} y={cy + 26} textAnchor="middle">{sec.index + 1}</text>
      <text className={`numeral ${atEnd ? "on" : ""}`} x={x2} y={cy + 26} textAnchor="middle">{last ? "F" : sec.index + 2}</text>
    </svg>
  );
}
