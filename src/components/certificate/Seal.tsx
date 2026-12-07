/** The issuer seal: the finish symbol ringed by one tick per lesson, with long ticks at the
    section boundaries. A port of dots() in design/screens/cert-engineered.html. Not a QR code. */
export function Seal({ size, counts }: { size: number; counts: number[] }) {
  const c = size / 2, total = counts.reduce((a, n) => a + n, 0);
  const f = (v: number) => +v.toFixed(2);
  const bounds = new Set<number>();
  for (let i = 0, acc = 0; i < counts.length; i++) bounds.add(acc += counts[i]);
  const ticks = [];
  for (let i = 0; i < total; i++) {
    const a = (i / total) * Math.PI * 2 - Math.PI / 2, long = bounds.has(i) || i === 0, r1 = c - 3, r2 = r1 - (long ? 9 : 5);
    ticks.push(<line key={i} className={long ? "lg" : undefined} x1={f(c + r1 * Math.cos(a))} y1={f(c + r1 * Math.sin(a))} x2={f(c + r2 * Math.cos(a))} y2={f(c + r2 * Math.sin(a))} />);
  }
  return (
    <svg className="dots" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      {ticks}
      <circle cx={c} cy={c} r={f(c * 0.36)} />
      <circle className="o" cx={c} cy={c} r={f(c * 0.22)} />
      <circle className="f" cx={c} cy={c} r={f(c * 0.08)} />
    </svg>
  );
}
