/* CourseHub lesson shell renderer (window.LX). Depends on ch.js.
   LX.render({ n, content, notes, notesOpen, notesLabel }) draws the focused lesson layout into #app.
   Each lesson screen is shown at the moment the learner is on it, so lessons before n are done. */
(function () {
  const { icon, byId, typeIcon, typeLabel } = CH;
  const c = byId["control-systems"];
  const q = new URLSearchParams(location.search);
  const N = v => `<span class="num">${v}</span>`;
  const files = { 20: "lesson-reading.html", 23: "lesson-quiz.html", 24: "lesson-video.html", 25: "lesson-exercise.html" };
  const href = n => files[n] || "#";

  // ---- leg strip: control (k) punched, the leg's lesson ticks, control (k+1) ----
  function strip(sec, done, view) {
    const W = 248, H = 48, cy = 24, R = 8, x1 = 12, x2 = W - 16;
    const a = x1 + R, b = x2 - R, here = done - (sec.first - 1); // index of the next lesson in this leg
    const tx = t => a + (b - a) * (t + 1) / (sec.count + 1);
    const hx = here < sec.count ? tx(here) : b;
    let s = `<path class="stub" d="M-6 ${cy}H${x1 - R}"/><path class="stub ahead" d="M${x2 + R} ${cy}H${W + 8}"/>`;
    s += `<path class="leg" d="M${a} ${cy}H${hx}"/><path class="leg ahead" d="M${hx} ${cy}H${b}"/>`;
    for (let t = 0; t < sec.count; t++) {
      const x = tx(t);
      if (t === here) {
        s += `<g class="strip-here"><circle class="here-ring" cx="${x}" cy="${cy}" r="5.5"/><circle class="here" cx="${x}" cy="${cy}" r="2.25"/></g>`;
        s += `<path class="tick strip-tick" d="M${x} ${cy - 4}V${cy + 4}" pathLength="1"/>`;
        s += `<text class="label" x="${x}" y="${cy - 11}" text-anchor="middle">L${sec.first + t}</text>`;
      } else s += `<path class="tick ${t < here ? "" : "ahead"}" d="M${x} ${cy - 4}V${cy + 4}"/>`;
    }
    s += `<circle class="control" cx="${x1}" cy="${cy}" r="${R}"/><circle class="dot" cx="${x1}" cy="${cy}" r="2.7"/>`;
    s += `<circle class="halo" cx="${x2}" cy="${cy}" r="${R + 5}"/><circle class="control current" cx="${x2}" cy="${cy}" r="${R}"/>`;
    s += `<text class="numeral" x="${x1}" y="${cy + 24}" text-anchor="middle">${sec.index}</text><text class="numeral on" x="${x2}" y="${cy + 24}" text-anchor="middle">${sec.index + 1}</text>`;
    return `<svg class="map" viewBox="0 0 ${W} ${H + 6}" role="img" aria-label="Leg from control ${sec.index} to control ${sec.index + 1}: ${here} of ${sec.count} lessons done">${s}</svg>`;
  }

  const mark = st => st === "done" ? `<span class="st st-done">${icon("check", "ic-sm")}</span>`
    : st === "here" ? `<span class="st st-here" aria-label="Current"><i></i></span>` : `<span class="st st-ahead"><i></i></span>`;

  function outline(view, done) {
    const L = c.flat[view - 1], cur = c.sec[L.section];
    const secDone = s => Math.max(0, Math.min(s.count, done - (s.first - 1)));
    const rows = c.sec.map(s => {
      const d = secDone(s), st = d === s.count ? "done" : s === cur ? "open" : "ahead";
      if (s !== cur) return `<a class="lo-sec is-${st}" href="#"><span class="k">${s.index + 1}</span><span class="t">${s.title}</span><span class="r">${N(d + "/" + s.count)}</span></a>`;
      const ls = c.flat.filter(f => f.section === s.index);
      return `<a class="lo-sec is-open" href="#" aria-expanded="true"><span class="k">${s.index + 1}</span><span class="t">${s.title}</span><span class="r">${N(`<span class="cnt">${d}</span>/${s.count}`)}${icon("down", "ic-sm")}</span></a>
      <div class="lo-lessons">${ls.map(f => {
        const st = f.n <= done ? "done" : f.n === done + 1 ? "here" : "ahead";
        const swap = f.n === view && st === "here" ? `<span class="st-swap">${mark("done")}</span>` : "";
        return `<a class="lo-l ${f.n === view ? "is-viewing" : ""}" href="${href(f.n)}" ${f.n === view ? 'aria-current="page"' : ""} title="${typeLabel[f.type]} · Lesson ${f.n}">${icon(typeIcon[f.type])}<span>${f.title}</span>${mark(st)}${swap}</a>`;
      }).join("")}</div>`;
    }).join("");
    const left = cur.count - secDone(cur);
    return `<aside class="lo" aria-label="Course outline">
      <span class="lo-grab" aria-hidden="true"></span>
      <div class="lo-head"><a class="lo-back" href="course.html">${icon("left")}${c.title}</a><span class="lo-count">${N(done + "/" + c.total)}</span><button class="btn btn-ghost btn-icon lo-close" data-close aria-label="Close outline">${icon("x")}</button></div>
      <div class="strip">${strip(cur, done, view)}</div>
      <p class="strip-cap"><span class="cap-a">${N(left)} ${left === 1 ? "lesson" : "lessons"} to punch control ${N(cur.index + 1)}</span><span class="cap-b" hidden>${left - 1 === 0 ? "Ready to punch control " + N(cur.index + 1) : N(left - 1) + (left - 1 === 1 ? " lesson" : " lessons") + " to punch control " + N(cur.index + 1)}</span></p>
      <nav class="lo-list" aria-label="Sections">${rows}
        <a class="lo-sec lo-fin is-ahead" href="#"><span class="k">F</span><span class="t">Finish · ${c.reward}</span><span class="r">${icon("lock", "ic-sm")}</span></a>
      </nav>
    </aside>`;
  }

  function notesPanel(notes, view) {
    const list = notes.length ? notes.map(nt => `<article class="note">${nt.body}<div class="note-meta">${nt.meta}<button class="btn btn-ghost btn-icon" aria-label="Note options">${icon("more")}</button></div></article>`).join("")
      : `<p class="ln-empty">Nothing here yet. Notes stay with this lesson.</p>`;
    return `<aside class="ln" aria-label="Notes">
      <div class="ln-head"><h2>Notes</h2>${N(notes.length)}<button class="btn btn-ghost btn-icon" data-notes aria-label="Close notes">${icon("x")}</button></div>
      <div class="ln-body"><p class="ln-sub">Private to you · Lesson ${N(view)}</p>${list}</div>
      <div class="ln-compose"><textarea class="textarea" rows="3" placeholder="Write a note for this lesson" aria-label="New note"></textarea><div class="ln-compose-f"><span>Markdown and math are fine</span><button class="btn btn-sm">Add note</button></div></div>
    </aside>`;
  }

  function render(o) {
    const view = o.n, done = view - 1, L = c.flat[view - 1], cur = c.sec[L.section];
    const prev = c.flat[view - 2], next = c.flat[view];
    const notes = o.notes || [];
    const desktop = matchMedia("(min-width: 761px)").matches;
    const sheet = q.get("sheet");
    const cls = ["lx", o.notesOpen && desktop ? "notes-open" : "", sheet === "outline" ? "sheet-outline" : "", sheet === "notes" ? "sheet-notes notes-open" : ""].join(" ");
    const mcBtn = (extra = "") => `<button class="btn btn-primary mc ${extra}" data-complete><span class="mc-a">Mark complete<kbd>⌘↵</kbd></span><span class="mc-b">${icon("check")}Completed</span></button>`;

    document.getElementById("app").outerHTML = `<div class="${cls}" id="app">
      ${outline(view, done)}
      <div class="lm">
        <header class="lbar">
          <a class="btn btn-ghost btn-icon show-m" href="course.html" aria-label="Back to ${c.title}">${icon("left")}</a>
          <span class="lbar-pos">Lesson ${N(view)} of ${N(c.total)}<span class="sep">·</span>Section ${N(cur.index + 1)}</span>
          <span class="lbar-nav">
            <a class="btn btn-ghost btn-icon" href="${prev ? href(prev.n) : "#"}" aria-label="Previous lesson" title="Previous · ${prev ? prev.title : ""}">${icon("left")}</a>
            <a class="btn btn-ghost btn-icon" href="${next ? href(next.n) : "#"}" aria-label="Next lesson" title="Next · ${next ? next.title : ""}">${icon("right")}</a>
          </span>
          <button class="lbar-pill" data-outline aria-label="Open course outline">Section ${cur.index + 1}<span class="sep">·</span>${N(L.inSection + 1)} of ${N(cur.count)}${icon("down", "ic-sm")}</button>
          <span class="lbar-sp"></span>
          <button class="btn btn-ghost notes-t" data-notes aria-pressed="${cls.includes("notes-open")}" aria-label="Notes">${icon("note")}<span class="lbl">Notes</span>${notes.length ? N(notes.length) : ""}</button>
          ${mcBtn()}
        </header>
        <main class="lc"><div class="lc-in ${o.inner || ""}">
          ${o.content}
          <nav class="pager" aria-label="Lesson navigation">
            ${prev ? `<a href="${href(prev.n)}"><small>${icon("left", "ic-sm")}Previous</small><b>${prev.title}</b></a>` : "<span></span>"}
            ${next ? `<a class="nx" href="${href(next.n)}"><small>Next${icon("right", "ic-sm")}</small><b>${next.title}</b></a>` : ""}
          </nav>
        </div></main>
      </div>
      ${notesPanel(notes, view)}
      <div class="lx-scrim" data-close></div>
      <div class="lact">${mcBtn()}<a class="btn nx" href="${next ? href(next.n) : "#"}">Next${icon("arrowRight")}</a></div>
    </div>`;

    const app = document.getElementById("app");
    const complete = () => {
      app.classList.toggle("is-complete");
      const on = app.classList.contains("is-complete");
      app.querySelectorAll("[data-complete]").forEach(b => b.classList.toggle("btn-primary", !on));
      app.querySelector(".cap-a").hidden = on; app.querySelector(".cap-b").hidden = !on;
      const cnt = app.querySelector(".lo-sec.is-open .cnt"); if (cnt) cnt.textContent = done - (cur.first - 1) + (on ? 1 : 0);
    };
    app.addEventListener("click", e => {
      const t = e.target.closest("[data-complete],[data-notes],[data-outline],[data-close]");
      if (!t) return;
      if (t.matches("[data-complete]")) complete();
      else if (t.matches("[data-outline]")) app.classList.add("sheet-outline");
      else if (t.matches("[data-close]")) app.classList.remove("sheet-outline", "sheet-notes");
      else if (t.matches("[data-notes]")) {
        const mobile = !matchMedia("(min-width: 761px)").matches;
        if (mobile) { app.classList.toggle("sheet-notes"); app.classList.add("notes-open"); }
        else app.classList.toggle("notes-open");
        app.querySelector(".notes-t").setAttribute("aria-pressed", app.classList.contains("notes-open"));
      }
    });
    addEventListener("keydown", e => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !e.target.closest(".ln")) { e.preventDefault(); complete(); }
      if (e.key === "Escape") app.classList.remove("sheet-outline", "sheet-notes");
    });
    return app;
  }

  window.LX = { render, course: c, N, href };
})();
