/* Canvas confetti: a verbatim port of makeConfetti() from design/screens/celebrate-*.html.
   Quadratic drag, gravity, terminal velocity, drift, spin, a scaleY flip with a darker back face, fade-out.
   Colours come from the CSS tokens. Does nothing under prefers-reduced-motion. */

export type BurstOptions = {
  x: number; y: number; count: number;
  /** launch power in px/s */ power: number;
  /** degrees; -90 is straight up */ angle?: number;
  /** degrees either side of the angle */ spread: number;
  /** seconds [min, max] */ life: [number, number];
  /** seconds before the burst starts */ delay?: number;
  gravity?: number;
  /** the milestone and course mockups differ by a hair in piece size and fade */
  variant?: "milestone" | "course";
};

type Part = {
  x: number; y: number; vx: number; vy: number; w: number; h: number; strip: boolean; col: string; back: string;
  rot: number; vr: number; tilt: number; vt: number; wob: number; vw: number; wa: number;
  drag: number; term: number; age: number; life: number; G: number; fade: number;
};

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const hex = (s: string) => {
  let h = s.replace("#", "").trim();
  if (h.length === 3) h = [...h].map(x => x + x).join("");
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
};
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgb = (a: number[]) => `rgb(${a[0]},${a[1]},${a[2]})`;
const css = (n: string) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

function palette() {
  const co = hex(css("--course")), ink = hex(css("--ink")), ink2 = hex(css("--ink-2")), ok = hex(css("--success"));
  const W = [255, 255, 255], K = [0, 0, 0];
  const bag: [string, string][] = [];
  ([[co, 26], [mix(co, W, 0.28), 14], [mix(co, W, 0.55), 9], [mix(co, K, 0.22), 12], [ink, 14], [ink2, 9], [mix(ink, ink2, 0.5), 6], [ok, 7]] as [number[], number][])
    .forEach(([col, n]) => { for (let i = 0; i < n; i++) bag.push([rgb(col), rgb(mix(col, K, 0.3))]); });
  return bag;
}

function make(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  let parts: Part[] = [], raf = 0, last = 0, dpr = 1;
  const size = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
    if (canvas.width === W && canvas.height === H) return;
    canvas.width = W; canvas.height = H;
    if (parts.length) frame(0); // resizing clears a canvas: repaint the held frame
  };
  size(); addEventListener("resize", size);

  function burst(o: BurstOptions) {
    size();
    const c = o.variant === "course";
    const bag = palette(), angle = o.angle ?? -90;
    for (let i = 0; i < o.count; i++) {
      const g = ((Math.random() + Math.random() + Math.random()) / 3) * 2 - 1;
      const a = (angle + g * o.spread) * Math.PI / 180;
      const sp = o.power * (0.28 + 0.72 * Math.pow(Math.random(), 0.65));
      const strip = Math.random() < 0.3, tiny = Math.random() < 0.2;
      let w = strip ? rnd(1.6, 2.8) : rnd(5, c ? 10 : 9.5), h = strip ? rnd(9, c ? 17 : 16) : rnd(3.5, 7.5);
      if (tiny) { w *= 0.6; h *= 0.6; }
      const [col, back] = bag[(Math.random() * bag.length) | 0];
      const j = c ? 5 : 4;
      parts.push({
        x: o.x + rnd(-j, j), y: o.y + rnd(-j, j), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, w, h, strip, col, back,
        rot: rnd(0, 6.28), vr: rnd(-9, 9), tilt: rnd(0, 6.28), vt: rnd(7, 15) * (Math.random() < 0.5 ? -1 : 1),
        wob: rnd(0, 6.28), vw: rnd(3, 6.5), wa: strip ? rnd(45, c ? 85 : 80) : rnd(20, c ? 50 : 45),
        drag: (strip ? 0.0068 : 0.0046) * rnd(0.85, 1.2), term: strip ? rnd(130, 190) : rnd(170, 260),
        age: -rnd(0, c ? 0.08 : 0.07) - (o.delay || 0), life: rnd(o.life[0], o.life[1]), G: o.gravity || 1100, fade: c ? 0.4 : 0.38,
      });
    }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }
  function tick(now: number) {
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    frame(dt);
    if (parts.length) raf = requestAnimationFrame(tick); else stop();
  }
  function frame(dt: number) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    parts = parts.filter(p => p.age < p.life);
    for (const p of parts) {
      p.age += dt; if (p.age < 0) continue;
      const v = Math.hypot(p.vx, p.vy), k = Math.min(0.5, p.drag * v * dt);
      p.vx -= p.vx * k; p.vy -= p.vy * k; p.vy += p.G * dt;
      if (p.vy > p.term) p.vy += (p.term - p.vy) * Math.min(1, 5 * dt);
      p.wob += p.vw * dt;
      const falling = Math.max(0, Math.min(1, p.vy / p.term));
      p.x += (p.vx + Math.sin(p.wob) * p.wa * falling) * dt; p.y += p.vy * dt;
      p.vr *= Math.exp(-0.5 * dt); p.rot += (p.vr + (p.strip ? Math.cos(p.wob) * 2.2 * falling : 0)) * dt; p.tilt += p.vt * dt;
      const a = Math.min(1, p.age / 0.05, (p.life - p.age) / p.fade); if (a <= 0) continue;
      const sy = Math.cos(p.tilt);
      ctx.globalAlpha = a; ctx.fillStyle = sy >= 0 ? p.col : p.back;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.abs(sy) < 0.06 ? 0.06 : sy);
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
    }
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; parts = []; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); }
  return { burst, stop };
}

let inst: ReturnType<typeof make> | null = null;
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function instance() {
  if (inst && document.getElementById("confetti")) return inst;
  const canvas = document.createElement("canvas");
  canvas.id = "confetti"; canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, { position: "fixed", inset: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "50" });
  document.body.appendChild(canvas);
  return (inst = make(canvas));
}

export const confetti = {
  burst(o: BurstOptions) { if (typeof document === "undefined" || reduced()) return; instance().burst(o); },
  stop() { inst?.stop(); },
};
