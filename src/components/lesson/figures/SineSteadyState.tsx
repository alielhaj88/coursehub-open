/** Figure for "Sinusoidal steady state": input sine vs output sine, transient then steady state. Ported from lesson-reading.html. */
export function SineSteadyState() {
  const W = 680, H = 222, x0 = 34, x1 = 590, cy = 128, A = 78, P = 150, M = 0.62, ph = (50 * Math.PI) / 180, tau = 42;
  const u = (x: number) => cy - A * Math.sin((2 * Math.PI * (x - x0)) / P);
  const c = M * A * Math.sin(ph);
  const y = (x: number) => cy - (M * A * Math.sin((2 * Math.PI * (x - x0)) / P - ph) + c * Math.exp(-(x - x0) / tau));
  const path = (f: (x: number) => number) => { let d = ""; for (let x = x0; x <= x1; x += 2) d += (x === x0 ? "M" : "L") + x + " " + f(x).toFixed(2); return d; };
  const tEnd = x0 + P * 1.05, xm0 = x1 + 70;
  const pk = (k: number) => x0 + P * (k + 0.25), lag = (P * ph) / (2 * Math.PI);
  const xi = pk(2), xo = xi + lag;
  const arrowV = (x: number, ya: number, yb: number) => `M${x} ${ya}V${yb}M${x - 3} ${ya + 4}L${x} ${ya}L${x + 3} ${ya + 4}M${x - 3} ${yb - 4}L${x} ${yb}L${x + 3} ${yb - 4}`;
  const yt = cy - A - 4, xa = x1 + 26, xm = x1 + 58;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Input sine and output sine. After a short transient the output has the same frequency, a smaller amplitude M times A, and lags the input by phi over omega.">
      <rect className="tr" x={x0} y={cy - A - 26} width={tEnd - x0} height={2 * A + 40} rx="4" />
      <text className="lab-s" x={x0 + 8} y={cy - A - 12}>Transient</text>
      <text className="lab-s" x={tEnd + 8} y={cy - A - 12}>Steady state</text>
      <path className="gl" d={`M${x0} ${cy - A}H${x1}M${x0} ${cy + A}H${x1}`} />
      <path className="ax" d={`M${x0} ${cy}H${xm0}`} />
      <path className="u" d={path(u)} />
      <path className="y" d={path(y)} />
      <path className="guide" d={`M${xi} ${u(xi)}V${yt + 8}M${xo} ${cy - M * A}V${yt + 8}`} />
      <path className="an" d={`M${xi} ${yt + 4}H${xo}M${xi + 4} ${yt + 1}L${xi} ${yt + 4}L${xi + 4} ${yt + 7}M${xo - 4} ${yt + 1}L${xo} ${yt + 4}L${xo - 4} ${yt + 7}`} />
      <text className="lab-m" x={(xi + xo) / 2} y={yt - 6} textAnchor="middle">φ / ω</text>
      <path className="guide" d={`M${x0} ${cy - M * A}H${xm + 4}`} />
      <path className="guide" d={`M${x1} ${cy - A}H${xa + 4}`} />
      <path className="an" d={arrowV(xa, cy - A, cy)} />
      <text className="lab-m" x={xa - 6} y={cy - A / 2 + 5} textAnchor="end">A</text>
      <path className="an" d={arrowV(xm, cy - M * A, cy)} />
      <text className="lab-m" x={xm + 6} y={cy - (M * A) / 2 + 5}>M·A</text>
      <text className="lab-m" x={xm0 + 6} y={cy + 5}>t</text>
    </svg>
  );
}
