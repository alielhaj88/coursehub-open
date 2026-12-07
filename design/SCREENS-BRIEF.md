# CourseHub mockup brief (read fully before writing anything)

You are a senior product designer at a top studio (Linear / Vercel / Stripe craft level). The user is extremely picky: every screen must read as a shipped flagship product, never as "AI-made". These are HTML MOCKUPS of an app (not the real app), but they must be pixel-perfect and realistic.

## The product
CourseHub is a personal web app (installed on the Mac Dock and iPhone Home Screen). One user, **Alex Rivera**, works through his self-designed tech and engineering courses. Courses have sections and lessons (types: video, reading, check/quiz, exercise). Progress, a daily streak and an activity heatmap keep him going. Each section finished gets a small celebration (confetti-level). Finishing a course unlocks a real-life reward he set for himself, plus a certificate. Certificates live on an in-app Trophy shelf and can be shared as images. Light in-app edits only: change a course's reward, personal notes per lesson, reorder lessons. No time tracking: never show durations, study time, or "X min" anywhere.

## The approved visual world (binding)
"Orienteering Course" grammar in a Linear/Vercel palette. A course is literally a course: sections are numbered **controls** (circles) joined by one indigo **course line**; lessons are **ticks** along each leg; finished sections are **punched** (filled center dot); the current control has a halo ring; the course starts at a **triangle** and ends at a **double-circle finish** (= reward + certificate). Faint topographic **contour lines** appear only behind maps. Every course has its own unique map shape, generated deterministically from its id. The world lends ONLY type, palette, density and this signature move. Navigation and controls are standard web UI (buttons, tabs, inputs, tables, sheets).

## Files you MUST use (already built, approved by the user)
- `design/tokens.css`: all colors, type sizes, spacing, radii, motion tokens. Both themes. Use the CSS variables, never hard-code colors.
- `design/app.css`: shell (`.app`, `.app.has-rail`, `.nav`, `.main`, `.rail`, `.m-head`, `.tabbar`), `.panel`, `.panel-head`, `.section-head`, `.btn`, `.btn-primary`, `.btn-ghost`, `.btn-lg/.btn-sm/.btn-icon`, `kbd`, `.chip`, `.chip-course`, `.chip-success`, `.meta`, `.seg`, `.tabs`, `.cd` (control-description table with `.k/.t/.r`, `tr.is-current`, `tr.is-ahead`, `.punch`), `.bar` (thin progress; secondary use only), `.row`, `dl.facts`, `.field/.input/.textarea`, `.scrim`, `.popover`, `.heat`, `.map` classes, `.hide-m/.show-m`, plus a mobile breakpoint at 760px (sidebar hides, `.m-head` + `.tabbar` appear).
- `design/ch.js` exposes `window.CH`: `icon(name, cls)` (names: today, library, trophy, search, settings, video, reading, quiz, exercise, user, gift, cert, right, left, down, arrowRight, external, check, x, plus, lock, grip, note, edit, sun, moon, share, download, more, flag, play, refresh, wifiOff), `typeIcon`, `typeLabel`, `courses` (6 demo courses), `byId[id]` (ids: control-systems, signals-and-systems, embedded-rust, linear-algebra, digital-logic, robotics-kinematics), `user`, `courseMap(course, {w,h,pad,radius,numerals,ticks,terrain,showHere,hereLabel,complete})` returns an SVG string, `heatmap({weeks,cell,gap,fluid})`, `heatLegend(rightHtml)`, `nav(activeId)` (sidebar HTML; active ids: today, library, trophies, settings, or a course id), `tabbar(activeId)` (mobile tab bar; ids: today, library, trophies, search), `brand` (logo svg), `rng(seed)`.
  Each derived course has: `title, subtitle, reward, done, total, pct, sections, sec[] (index, title, count, doneCount, state: done|current|ahead, first, lessons[]), flat[] (every lesson: n, title, type, source, section, inSection), next (next lesson), currentSection, completed (date string, finished courses only), credential (finished only)`.
- `design/screens/home.html` is the APPROVED reference screen. Open it and copy its structure and patterns exactly: head tags, how it renders through JS into `#app`, mobile handling. Match its density, type scale and spacing.

## Every screen file
- Lives in `design/screens/<name>.html`. Same `<head>` as home.html (viewport meta, tokens.css, app.css, ch.js). Page-specific CSS goes in one `<style>` block.
- Fully responsive. It must look right at 1440x900 desktop AND at 393x852 iPhone (below 760px: no sidebar, `.m-head` at top, `.tabbar` at bottom, single column, touch-sized controls of at least 40px).
- Works in both themes (theme comes from `?theme=light|dark` via ch.js). Check contrast in both.
- Uses real demo content from CH data. Control Systems is the hero course (23/38 done; next lesson 24 "Bode plots by hand", a video by Brian Douglas; Section 4 "Frequency Response" has 7 lessons with 5 done).
- Icons only via `CH.icon` (or inline SVG in the same 1.5px stroke style). No emoji. No unicode symbols as icons.

## Hard bans (impeccable craft floor)
- No eyebrow/kicker labels above headings. No decorative "01/02/03" numbering (control numerals in the map/table are real data and are fine).
- No gradient text, no decorative glassmorphism, no colored side-stripe borders, no hard offset shadows, no neon glow.
- No grids of identical icon+title+text cards as page structure. No nested cards.
- No progress rings or sparklines. Progress is shown by the course map, the `.cd` table, or (secondary) `.bar`.
- Mono (`.num`) only for numbers, IDs, data. Control numerals use the `.ctl` class / Barlow Semi Condensed.
- Do not use the indigo accent decoratively. It means: the course line, current position, or primary action.
- Theme selection, focus rings and scrollbars are already handled in app.css. Don't override them badly.
- Motion: use the tokens `--ease-out`, `--ease-spring`, `--ease-in-out`, durations `--d-*`. Honor `prefers-reduced-motion`. One authored moment per screen, not scattered effects.

## Verify before you finish
Screenshot each file with headless Chrome:
- desktop: `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars --window-size=1440,900 --virtual-time-budget=6000 --screenshot=<out.png> "file://<abs path>/design/screens/<name>.html?theme=dark"`
- iPhone: Chrome cannot go narrower than about 500px, so use the frame helper: `--window-size=600,852 --force-device-scale-factor=2 ... "file://<abs path>/design/frame.html?src=screens/<name>.html&w=393&h=852&theme=light"` (the iPhone viewport is the left 393px of the image).

Save screenshots ONLY under `.impeccable/review/board/` using your screen name as the prefix (e.g. `library-dark.png`). Never write to the shared scratchpad or tmp dirs, because other agents are working in parallel. Look at every screenshot (Read the PNG). Fix overlaps, clipping, overflow, contrast and misalignment. Check BOTH themes and BOTH sizes. Only finish when it is genuinely flagship quality.

Do NOT modify tokens.css, app.css, ch.js or home.html (they are shared). If you truly need a shared helper, put it in your own screen file. If you find a real bug in a shared file, mention it in your final report instead of editing it.

Final reply: list the files you created and one line per file describing it, plus any shared-file issues you found. Keep it short.
