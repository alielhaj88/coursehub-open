/* CourseHub mockup kit: theme, demo data, icons, course-map + heatmap renderers, app shell.
   Demo data is synthetic and illustrative. */
(function () {
  // ---------- theme ----------
  const qp = new URLSearchParams(location.search);
  const sys = matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  document.documentElement.dataset.theme = qp.get("theme") || sys;

  // ---------- seeded PRNG ----------
  function hash(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let a = typeof seed === "string" ? hash(seed) : seed; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ---------- icons (16px grid, 1.5 stroke) ----------
  const P = {
    today: '<rect x="2.5" y="3.25" width="11" height="10.25" rx="2"/><path d="M2.5 6.75h11M5.5 1.75v3M10.5 1.75v3"/>',
    library: '<path d="M3.5 12.5V3.25a1 1 0 0 1 1-1h8v9.25h-8a1 1 0 0 0 0 2.5h8"/>',
    trophy: '<path d="M5 2.5h6V6a3 3 0 0 1-6 0zM5 3.75H2.75v.75A2.5 2.5 0 0 0 5.1 7M11 3.75h2.25v.75A2.5 2.5 0 0 1 10.9 7M8 9v3.5M5.5 13.5h5"/>',
    search: '<circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3 3"/>',
    settings: '<path d="M2.5 5h5.5M11.5 5h2M2.5 11h2M8 11h5.5"/><circle cx="9.75" cy="5" r="1.75"/><circle cx="6.25" cy="11" r="1.75"/>',
    video: '<rect x="1.75" y="3.75" width="9" height="8.5" rx="1.5"/><path d="m10.75 7 3.5-2v6l-3.5-2"/>',
    reading: '<path d="M8 4.25c-1.4-1-3.2-1.5-5.5-1.5v9.5c2.3 0 4.1.5 5.5 1.5 1.4-1 3.2-1.5 5.5-1.5v-9.5c-2.3 0-4.1.5-5.5 1.5zM8 4.25v9.5"/>',
    quiz: '<circle cx="8" cy="8" r="5.75"/><path d="M6.4 6.3a1.7 1.7 0 0 1 3.2.6c0 1.1-1.6 1.4-1.6 2.4M8 11.1v.05"/>',
    exercise: '<path d="m9.5 3.5 3 3M3 13l.7-3.1 7.1-7.1a1.4 1.4 0 0 1 2 0l.4.4a1.4 1.4 0 0 1 0 2l-7.1 7.1z"/>',
    user: '<circle cx="8" cy="5.5" r="2.5"/><path d="M3 13.5c.8-2.4 2.7-3.5 5-3.5s4.2 1.1 5 3.5"/>',
    gift: '<rect x="2.5" y="6" width="11" height="7.5" rx="1"/><path d="M2.5 9h11M8 6v7.5M8 6C6.6 3.2 4.4 3.4 4.7 5c.2.9 3.3 1 3.3 1zm0 0c1.4-2.8 3.6-2.6 3.3-1-.2.9-3.3 1-3.3 1z"/>',
    cert: '<circle cx="8" cy="6.5" r="4"/><path d="M5.6 9.7 4.75 14 8 12.4l3.25 1.6-.85-4.3"/><circle cx="8" cy="6.5" r="1.6"/>',
    right: '<path d="m6.5 4 4 4-4 4"/>', left: '<path d="m9.5 4-4 4 4 4"/>', down: '<path d="m4 6.5 4 4 4-4"/>',
    arrowRight: '<path d="M3 8h10M9 4l4 4-4 4"/>', external: '<path d="M9.5 2.5h4v4M13.5 2.5 8 8M12 9.5v3a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3"/>',
    check: '<path d="m3.5 8.5 3 3 6-7"/>', x: '<path d="m4 4 8 8M12 4l-8 8"/>', plus: '<path d="M8 3v10M3 8h10"/>',
    lock: '<rect x="3" y="7" width="10" height="6.5" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/>',
    grip: '<circle cx="6" cy="4" r=".6"/><circle cx="10" cy="4" r=".6"/><circle cx="6" cy="8" r=".6"/><circle cx="10" cy="8" r=".6"/><circle cx="6" cy="12" r=".6"/><circle cx="10" cy="12" r=".6"/>',
    note: '<path d="M3.5 2.5h6l3 3v8h-9zM9.5 2.5v3h3M5.5 8.5h5M5.5 11h3.5"/>',
    edit: '<path d="M10 3.5 12.5 6M3 13l.6-2.9L10.9 2.8a1 1 0 0 1 1.4 0l.9.9a1 1 0 0 1 0 1.4L5.9 12.4z"/>',
    sun: '<circle cx="8" cy="8" r="2.75"/><path d="M8 1.75v1.5M8 12.75v1.5M1.75 8h1.5M12.75 8h1.5M3.6 3.6l1 1M11.4 11.4l1 1M3.6 12.4l1-1M11.4 4.6l1-1"/>',
    moon: '<path d="M13 9.6A5.5 5.5 0 0 1 6.4 3a5.5 5.5 0 1 0 6.6 6.6z"/>',
    share: '<path d="M8 2.5v8M5 5.5l3-3 3 3M3.5 9v3.5a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V9"/>',
    download: '<path d="M8 2.5v8M5 7.5l3 3 3-3M3 13.5h10"/>',
    more: '<circle cx="3.5" cy="8" r=".75"/><circle cx="8" cy="8" r=".75"/><circle cx="12.5" cy="8" r=".75"/>',
    flag: '<path d="M3.5 14V2.5M3.5 3h8l-1.5 2.75L11.5 8.5h-8"/>',
    play: '<path d="M5 3.4v9.2a.6.6 0 0 0 .9.5l7.3-4.6a.6.6 0 0 0 0-1L5.9 2.9a.6.6 0 0 0-.9.5z" fill="currentColor" stroke="none"/>',
    refresh: '<path d="M13 4v3h-3M3 12V9h3M12.3 7A4.5 4.5 0 0 0 4.1 5.5M3.7 9a4.5 4.5 0 0 0 8.2 1.5"/>',
    wifiOff: '<path d="M2 2l12 12M5.2 8.6a4 4 0 0 1 2.3-1M10.2 7.9c.4.2.7.4 1 .7M2.8 6.2a7.5 7.5 0 0 1 2-1.3M8.6 4.3c1.7.2 3.3.9 4.6 2M7 11.2a1.5 1.5 0 0 1 2 0"/>',
  };
  const icon = (n, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 16 16" aria-hidden="true">${P[n] || ""}</svg>`;
  const typeIcon = { video: "video", reading: "reading", quiz: "quiz", exercise: "exercise" };
  const typeLabel = { video: "Video", reading: "Reading", quiz: "Check", exercise: "Exercise" };

  // ---------- demo data (synthetic) ----------
  const L = (title, type, source) => ({ title, type, source });
  const controlSystems = {
    id: "control-systems", title: "Control Systems", subtitle: "Classical and modern feedback control, from models to state space.",
    reward: "CourseHub certificate", started: "Sep 2, 2026",
    sections: [
      { title: "Modeling Dynamic Systems", lessons: [L("Why feedback?", "video", "Brian Douglas"), L("Systems as differential equations", "reading", "Åström & Murray, Feedback Systems"), L("Mechanical and electrical analogies", "video", "MIT OpenCourseWare"), L("Linearization around an operating point", "video", "Steve Brunton"), L("Check: modeling basics", "quiz", "CourseHub"), L("Model a DC motor", "exercise", "CourseHub")] },
      { title: "Transfer Functions", lessons: [L("The Laplace transform, intuitively", "video", "Brian Douglas"), L("From ODE to transfer function", "reading", "Åström & Murray, Feedback Systems"), L("Poles and zeros", "video", "Brian Douglas"), L("Block diagram algebra", "reading", "Control Tutorials for MATLAB"), L("Check: transfer functions", "quiz", "CourseHub"), L("Derive G(s) for a mass–spring–damper", "exercise", "CourseHub")] },
      { title: "Time Response & Stability", lessons: [L("First- and second-order step response", "video", "Brian Douglas"), L("Damping ratio and natural frequency", "reading", "Control Tutorials for MATLAB"), L("The Routh–Hurwitz criterion", "video", "Brian Douglas"), L("Steady-state error", "reading", "Åström & Murray, Feedback Systems"), L("Check: stability", "quiz", "CourseHub"), L("Tune a second-order response", "exercise", "CourseHub")] },
      { title: "Frequency Response", lessons: [L("What frequency response means", "video", "Brian Douglas"), L("Sinusoidal steady state", "reading", "Åström & Murray, Feedback Systems"), L("Bode magnitude plots", "video", "Brian Douglas"), L("Bode phase plots", "video", "Brian Douglas"), L("Check: reading Bode plots", "quiz", "CourseHub"), L("Bode plots by hand", "video", "Brian Douglas"), L("Sketch the Bode plot of a lead compensator", "exercise", "CourseHub")] },
      { title: "Root Locus", lessons: [L("Root locus intuition", "video", "Brian Douglas"), L("The sketching rules", "reading", "Control Tutorials for MATLAB"), L("Root locus by hand", "video", "Brian Douglas"), L("Check: root locus", "quiz", "CourseHub"), L("Place poles for a target overshoot", "exercise", "CourseHub")] },
      { title: "PID Design", lessons: [L("PID control, explained", "video", "Brian Douglas"), L("Tuning: Ziegler–Nichols and beyond", "reading", "Åström & Murray, Feedback Systems"), L("Check: PID", "quiz", "CourseHub"), L("Tune a PID loop for a DC motor", "exercise", "CourseHub")] },
      { title: "State Space", lessons: [L("State-space representation", "video", "Steve Brunton"), L("Controllability and observability", "video", "Steve Brunton"), L("Pole placement and LQR", "reading", "Åström & Murray, Feedback Systems"), L("Final project: balance an inverted pendulum", "exercise", "CourseHub")] },
    ],
    done: 23,
  };
  const mk = (id, title, reward, sizes, done, titles, extra = {}) => ({ id, title, reward, done, sections: sizes.map((n, i) => ({ title: titles[i], lessons: Array.from({ length: n }, (_, j) => L(`Lesson ${j + 1}`, ["video", "reading", "video", "quiz", "exercise"][j % 5], "")) })), ...extra });
  const signals = mk("signals-and-systems", "Signals & Systems", "Course certificate", [5, 5, 5, 5, 5, 5], 9, ["Signals and Their Properties", "Convolution", "Fourier Series", "Fourier Transform", "Sampling", "The z-Transform"], { subtitle: "How signals move through linear systems, in time and frequency." });
  const rust = mk("embedded-rust", "Embedded Rust", "Weekend in Big Sur", [5, 5, 5, 5, 4], 3, ["Bare-metal Setup", "GPIO and Peripherals", "Interrupts", "Async with Embassy", "Drivers and HALs"], { subtitle: "Microcontrollers in Rust, from blinking an LED to async drivers." });
  const linalg = mk("linear-algebra", "Linear Algebra for Engineers", "Sony WH-1000XM6", [6, 6, 5, 5, 5, 5], 32, ["Vectors and Spaces", "Matrices as Maps", "Determinants", "Eigenvalues", "Orthogonality", "SVD"], { subtitle: "The geometry behind every matrix you will ever meet.", completed: "Oct 14, 2026", credential: "CH-LA-7Q2K-1014" });
  const logic = mk("digital-logic", "Digital Logic Design", "Teenage Engineering OP–1 Field", [5, 5, 4, 5, 5], 24, ["Boolean Algebra", "Combinational Logic", "Sequential Logic", "State Machines", "FPGA Basics"], { subtitle: "From gates to finite-state machines on an FPGA.", completed: "Jul 3, 2026", credential: "CH-DL-3M8P-0703" });
  const queued = mk("robotics-kinematics", "Robot Kinematics", "Lego Technic Liebherr crane", [5, 5, 5, 5], 0, ["Rigid Motions", "Forward Kinematics", "Inverse Kinematics", "Jacobians"], { subtitle: "How arms move: frames, transforms and Jacobians." });

  function derive(c) {
    const total = c.sections.reduce((a, s) => a + s.lessons.length, 0);
    let idx = 0; const flat = [];
    c.sections.forEach((s, si) => s.lessons.forEach((l, li) => { idx++; flat.push({ ...l, n: idx, section: si, inSection: li }); }));
    const sec = c.sections.map((s, si) => { const first = flat.find(f => f.section === si).n; const n = s.lessons.length; const d = Math.max(0, Math.min(n, c.done - (first - 1))); return { ...s, index: si, first, count: n, doneCount: d, state: d === n ? "done" : d > 0 || (c.done === first - 1 && c.done < total) ? "current" : "ahead" }; });
    // only one current
    let seen = false; sec.forEach(s => { if (s.state === "current") { if (seen) s.state = "ahead"; seen = true; } });
    return { ...c, total, flat, sec, pct: Math.round((c.done / total) * 100), next: flat[c.done] || null, currentSection: sec.find(s => s.state === "current") || null };
  }
  const courses = [controlSystems, signals, rust, linalg, logic, queued].map(derive);
  const byId = Object.fromEntries(courses.map(c => [c.id, c]));

  const user = { name: "Alex Rivera", initials: "AR", streak: 12, best: 19, today: "Friday, December 4", studiedToday: false };

  // ---------- course map ----------
  function layout(c, w, h, pad) {
    const r = rng(c.id + "·map"); const n = c.sections.length; const pts = [];
    const cx = w / 2, cy = h / 2, rx = w / 2 - pad, ry = h / 2 - pad;
    const start = r() * Math.PI * 2, span = Math.PI * (1.55 + r() * 0.35), dir = r() > 0.5 ? 1 : -1;
    // angular weight per leg follows its lesson count, so long sections get long legs
    const weights = [1.2, ...c.sections.map(s => 0.6 + s.lessons.length * 0.22), 1.1];
    const wsum = weights.reduce((a, b) => a + b, 0); let acc = 0;
    for (let i = 0; i <= n + 1; i++) {
      const t = acc / wsum; acc += weights[i] || 0; const a = start + dir * span * t;
      const k = i === 0 ? 0.62 : i === n + 1 ? 0.5 : 0.72 + r() * 0.28;
      pts.push({ x: cx + Math.cos(a) * rx * k, y: cy + Math.sin(a) * ry * k });
    }
    const minFor = (i, j) => j === i + 1 && i < n ? 2 * 13 + (c.sections[i].lessons.length + 1) * 9 : Math.min(w, h) * 0.2;
    for (let it = 0; it < 120; it++) for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const dx = pts[j].x - pts[i].x, dy = pts[j].y - pts[i].y, d = Math.hypot(dx, dy) || 1, min = minFor(i, j);
      if (d < min) { const m = (min - d) / 2 / d * 0.6; pts[i].x -= dx * m; pts[i].y -= dy * m; pts[j].x += dx * m; pts[j].y += dy * m; }
      pts.forEach(p => { p.x = Math.max(pad, Math.min(w - pad, p.x)); p.y = Math.max(pad, Math.min(h - pad, p.y)); });
    }
    return pts;
  }
  function contours(c, w, h) {
    const r = rng(c.id + "·terrain"); let out = "";
    const hills = 2 + Math.floor(r() * 2);
    for (let k = 0; k < hills; k++) {
      const hx = w * (0.15 + r() * 0.7), hy = h * (0.15 + r() * 0.7), base = Math.min(w, h) * (0.12 + r() * 0.08);
      const p1 = r() * 6.28, p2 = r() * 6.28, rings = 3 + Math.floor(r() * 3);
      for (let ring = 1; ring <= rings; ring++) {
        let d = ""; const R = base * ring * 0.62;
        for (let i = 0; i <= 64; i++) { const a = (i / 64) * Math.PI * 2; const rr = R * (1 + 0.16 * Math.sin(2 * a + p1) + 0.09 * Math.sin(3 * a + p2 + ring * 0.3)); d += (i ? "L" : "M") + (hx + Math.cos(a) * rr * 1.25).toFixed(1) + " " + (hy + Math.sin(a) * rr).toFixed(1); }
        out += `<path class="contour" d="${d}Z"/>`;
      }
    }
    return out;
  }
  let mapCount = 0;
  /** courseMap(course, {w,h,pad,numerals,labels,terrain,radius,showHere,complete}) -> svg string */
  function courseMap(c, o = {}) {
    const w = o.w || 400, h = o.h || 260, pad = o.pad ?? 34, R = o.radius || 13, complete = o.complete || c.done >= c.total;
    // one canonical layout per course (base space), mapped into any frame: same shape at every size
    const BW = 400, BH = 260, BP = 34; const base = layout(c, BW, BH, BP);
    const k = Math.min((w - 2 * pad) / (BW - 2 * BP), (h - 2 * pad) / (BH - 2 * BP)); // one scale: the shape never distorts
    const ox = (w - (BW - 2 * BP) * k) / 2, oy = (h - (BH - 2 * BP) * k) / 2;
    const pts = base.map(p => ({ x: ox + (p.x - BP) * k, y: oy + (p.y - BP) * k }));
    const n = c.sections.length; let s = "";
    const clipId = "clip-" + c.id + "-" + (++mapCount);
    if (o.terrain !== false) s += `<defs><clipPath id="${clipId}"><rect x="0" y="0" width="${w}" height="${h}" rx="6"/></clipPath></defs><g clip-path="url(#${clipId})">${contours(c, w, h)}</g>`;
    const trim = (a, b, ra, rb) => { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); return [a.x + dx / d * ra, a.y + dy / d * ra, b.x - dx / d * rb, b.y - dy / d * rb, d]; };
    // legs
    for (let i = 0; i <= n; i++) {
      const a = pts[i], b = pts[i + 1]; const ra = i === 0 ? R + 2 : R, rb = i === n ? R + 4 : R;
      const [x1, y1, x2, y2] = trim(a, b, ra, rb);
      if (i === n) { s += `<path class="leg final ${complete ? "" : "ahead"}" d="M${x1} ${y1}L${x2} ${y2}"/>`; continue; }
      const sec = c.sec[i]; const cls = sec.state === "ahead" ? "ahead" : "";
      if (sec.state === "current") {
        const f = sec.doneCount / sec.count; const mx = x1 + (x2 - x1) * f, my = y1 + (y2 - y1) * f;
        s += `<path class="leg" d="M${x1} ${y1}L${mx} ${my}"/><path class="leg ahead" d="M${mx} ${my}L${x2} ${y2}"/>`;
      } else s += `<path class="leg ${cls}" d="M${x1} ${y1}L${x2} ${y2}"/>`;
      // lesson ticks
      if (o.ticks !== false) {
        const ux = (x2 - x1), uy = (y2 - y1), len = Math.hypot(ux, uy), nx = -uy / len * 4, ny = ux / len * 4;
        for (let t = 0; t < sec.count; t++) {
          const f = (t + 1) / (sec.count + 1); const px = x1 + ux * f, py = y1 + uy * f; const doneT = t < sec.doneCount;
          if (sec.state === "current" && t === sec.doneCount && o.showHere !== false) { s += `<circle class="here-ring" cx="${px}" cy="${py}" r="5.5"/><circle class="here" cx="${px}" cy="${py}" r="2.25"/>`; if (o.hereLabel) { const lx = px + nx * 3.2, ly = py + ny * 3.2; s += `<text class="label" x="${lx}" y="${ly + 3}" text-anchor="middle">${o.hereLabel}</text>`; } continue; }
          s += `<path class="tick ${doneT ? "" : "ahead"}" d="M${px - nx} ${py - ny}L${px + nx} ${py + ny}"/>`;
        }
      }
    }
    // start triangle
    { const a = pts[0], b = pts[1], ang = Math.atan2(b.y - a.y, b.x - a.x), S = R + 2; const tri = [0, 1, 2].map(k => { const t = ang + k * 2.094; return `${(a.x + Math.cos(t) * S).toFixed(1)},${(a.y + Math.sin(t) * S).toFixed(1)}`; }).join(" "); s += `<polygon class="start" points="${tri}"/>`; }
    // controls
    const ccx = pts.reduce((a, p) => a + p.x, 0) / pts.length, ccy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
    for (let i = 1; i <= n; i++) {
      const p = pts[i], sec = c.sec[i - 1]; const st = sec.state;
      if (st === "current") s += `<circle class="halo" cx="${p.x}" cy="${p.y}" r="${R + 7}"/>`;
      s += `<circle class="control ${st === "ahead" ? "ahead" : ""} ${st === "current" ? "current" : ""}" cx="${p.x}" cy="${p.y}" r="${R}"/>`;
      if (st === "done") s += `<circle class="dot" cx="${p.x}" cy="${p.y}" r="${R * 0.33}"/>`;
      if (o.numerals !== false) { const dx = p.x - ccx, dy = p.y - ccy, d = Math.hypot(dx, dy) || 1; const off = R + 12; s += `<text class="numeral ${st === "ahead" ? "ahead" : ""}" x="${(p.x + dx / d * off).toFixed(1)}" y="${(p.y + dy / d * off + 5).toFixed(1)}" text-anchor="middle">${i}</text>`; }
    }
    // finish double circle
    { const p = pts[n + 1]; s += `<circle class="finish ${complete ? "" : "ahead"}" cx="${p.x}" cy="${p.y}" r="${R - 3}"/><circle class="finish ${complete ? "" : "ahead"}" cx="${p.x}" cy="${p.y}" r="${R + 3}"/>`; if (complete) s += `<circle class="dot" cx="${p.x}" cy="${p.y}" r="${R * 0.28}"/>`; }
    return `<svg class="map" viewBox="0 0 ${w} ${h}" role="img" aria-label="${c.title} course map: ${c.done} of ${c.total} lessons">${s}</svg>`;
  }

  // ---------- heatmap ----------
  function heatmap(o = {}) {
    const weeks = o.weeks || 20, cell = o.cell || 10, gap = o.gap || 3, r = rng("demo-activity");
    const W = weeks * (cell + gap) - gap, H = 7 * (cell + gap) - gap + 16; let s = "";
    const months = [["Aug", 0], ["Sep", 4], ["Oct", 9], ["Nov", 13], ["Dec", 18]].filter(m => m[1] < weeks);
    months.forEach(([m, wk]) => { s += `<text x="${wk * (cell + gap)}" y="9" font-size="10" font-family="Geist" fill="var(--ink-3)">${m}</text>`; });
    const todayW = weeks - 1, todayD = 4; let count = 0;
    for (let wk = 0; wk < weeks; wk++) for (let d = 0; d < 7; d++) {
      if (wk === todayW && d > todayD) continue;
      const x = wk * (cell + gap), y = 16 + d * (cell + gap);
      if (wk === todayW && d === todayD) { s += `<rect x="${x + 0.75}" y="${y + 0.75}" width="${cell - 1.5}" height="${cell - 1.5}" rx="2" fill="none" stroke="var(--course)" stroke-width="1.5"/>`; continue; }
      const recent = wk / weeks; const streak = wk === todayW || (wk === todayW - 1 && d >= 2);
      let v = r(); v = streak ? 0.45 + v * 0.5 : v < 0.32 - recent * 0.18 ? 0 : v * (0.5 + recent * 0.6);
      const op = v === 0 ? 0.06 : v < 0.3 ? 0.2 : v < 0.55 ? 0.38 : v < 0.8 ? 0.62 : 0.9; if (v) count++;
      s += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="var(--ink)" fill-opacity="${op}"/>`;
    }
    return `<svg class="heat" width="${o.fluid ? "100%" : W}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Study activity, last ${weeks} weeks">${s}</svg>`;
  }
  const heatLegend = (right = "") => `<div class="heat-legend"><span>Less<i style="opacity:.06;margin-left:4px"></i><i style="opacity:.2"></i><i style="opacity:.38"></i><i style="opacity:.62"></i><i style="opacity:.9;margin-right:4px"></i>More</span><span>${right}</span></div>`;

  // ---------- shell ----------
  const mark = (s, cls = "brand-mark") => `<svg class="${cls}" width="${s || 18}" height="${s || 18}" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13.5" fill="currentColor"/><path d="M35.6 24A11.6 11.6 0 1 1 24 12.4" fill="none" stroke="#fff" stroke-width="4.8" stroke-linecap="round"/><circle cx="32.2" cy="15.8" r="3.9" fill="#fff"/></svg>`;
  const brand = mark();
  function nav(active) {
    const item = (id, label, ic, href) => `<a class="nav-item" href="${href}" ${active === id ? 'aria-current="page"' : ""}>${icon(ic)}${label}</a>`;
    const active3 = courses.filter(c => c.done > 0 && c.done < c.total);
    return `<nav class="nav" aria-label="Primary">
      <div class="brand">${brand}CourseHub</div>
      <a class="nav-item nav-search" href="palette.html">${icon("search")}Search<kbd>⌘K</kbd></a>
      ${item("today", "Today", "today", "home.html")}${item("library", "Library", "library", "library.html")}${item("trophies", "Trophies", "trophy", "trophies.html")}
      <div class="nav-group">In progress</div>
      ${active3.map(c => `<a class="nav-item nav-course" href="course.html" ${active === c.id ? 'aria-current="page"' : ""}><span>${c.title}</span><span class="num">${c.pct}%</span></a>`).join("")}
      <div class="nav-spacer"></div>
      ${item("settings", "Settings", "settings", "#")}
      <div class="nav-me"><span class="avatar">${user.initials}</span>${user.name}</div>
    </nav>`;
  }
  function tabbar(active) {
    const t = (id, label, ic, href) => `<a href="${href}" ${active === id ? 'aria-current="page"' : ""}>${icon(ic)}${label}</a>`;
    return `<nav class="tabbar" aria-label="Tabs">${t("today", "Today", "today", "home.html")}${t("library", "Library", "library", "library.html")}${t("trophies", "Trophies", "trophy", "trophies.html")}${t("search", "Search", "search", "palette.html")}</nav>`;
  }

  window.CH = { icon, typeIcon, typeLabel, courses, byId, user, courseMap, heatmap, heatLegend, nav, tabbar, brand, mark, rng };
})();

/* Mono is for figures and IDs only. Normalise any .num that wraps words:
   dates -> sans with tabular figures; phrases -> only the digit runs stay mono; IDs stay whole. */
(function () {
  const MONTH = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/;
  const ID = /^(No\.\s*\d+|[A-Z0-9]+(-[A-Z0-9]+)+|[A-Z]?\d[\w.:/%×−+–-]*)$/;
  function fix(root) {
    root.querySelectorAll(".num").forEach(el => {
      if (el.children.length || el.closest("svg")) return;
      const t = el.textContent.trim();
      if (!/[a-z]/i.test(t) || ID.test(t)) return;
      if (MONTH.test(t)) { el.classList.remove("num"); el.classList.add("tnum"); return; }
      el.classList.remove("num");
      el.innerHTML = t.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]))
        .replace(/([−+]?\d[\d.,:/%×–]*)/g, '<span class="num">$1</span>');
    });
  }
  const run = () => fix(document);
  addEventListener("DOMContentLoaded", () => { run(); setTimeout(run, 0); setTimeout(run, 300); });
  addEventListener("load", run);
  addEventListener("DOMContentLoaded", () => new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && fix(n.parentNode || n)))).observe(document.body, { childList: true, subtree: true }));
  window.CH && (window.CH.fixNum = fix);
})();
