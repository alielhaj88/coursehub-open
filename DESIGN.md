---
name: CourseHub
description: A personal course studio drawn as an orienteering course, in a Linear/Vercel-grade neutral shell.
colors:
  bg: "#0A0A0B"
  surface-1: "#111113"
  surface-2: "#17171A"
  surface-3: "#1E1E22"
  line: "rgba(255, 255, 255, 0.075)"
  line-2: "rgba(255, 255, 255, 0.13)"
  line-3: "rgba(255, 255, 255, 0.2)"
  ink: "#EDEDED"
  ink-2: "#A1A1A6"
  ink-3: "#75757B"
  course: "#7C78F5"
  course-strong: "#6E6AF2"
  course-ink: "#FFFFFF"
  course-soft: "rgba(124, 120, 245, 0.14)"
  course-faint: "rgba(124, 120, 245, 0.42)"
  contour: "rgba(255, 255, 255, 0.05)"
  success: "#3DD68C"
  warning: "#F5B451"
  danger: "#F2555A"
  light-bg: "#FBFBFA"
  light-surface-1: "#FFFFFF"
  light-surface-2: "#F3F3F2"
  light-line: "rgba(10, 10, 12, 0.075)"
  light-line-2: "rgba(10, 10, 12, 0.13)"
  light-line-3: "rgba(10, 10, 12, 0.22)"
  light-ink: "#111113"
  light-ink-2: "#5C5C63"
  light-ink-3: "#6C6C73"
  light-course: "#5753E0"
  light-course-soft: "rgba(87, 83, 224, 0.09)"
  light-course-faint: "rgba(87, 83, 224, 0.38)"
  light-contour: "rgba(10, 10, 12, 0.055)"
  light-success: "#12A150"
  light-warning: "#B7791F"
  light-danger: "#D93036"
typography:
  hero:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "48px"
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.022em"
  title:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "\"ss01\", \"cv11\""
  label:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 500
  figure:
    fontFamily: "Geist Mono, ui-monospace, monospace"
    fontWeight: 500
    letterSpacing: "-0.01em"
    fontFeature: "\"tnum\""
  control-numeral:
    fontFamily: "Barlow Semi Condensed, Geist, sans-serif"
    fontSize: "16px"
    fontWeight: 600
    letterSpacing: "0.01em"
  cert-name:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "164px"
    fontWeight: 600
    lineHeight: 0.9
    letterSpacing: "-0.058em"
rounded:
  xs: "4px"
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
  full: "999px"
spacing:
  s-1: "4px"
  s-2: "8px"
  s-3: "12px"
  s-4: "16px"
  s-5: "20px"
  s-6: "24px"
  s-7: "28px"
  s-8: "32px"
  s-10: "40px"
  s-12: "48px"
  s-16: "64px"
components:
  button:
    backgroundColor: "{colors.surface-1}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "34px"
  button-hover:
    backgroundColor: "{colors.surface-2}"
  button-primary:
    backgroundColor: "{colors.course-strong}"
    textColor: "{colors.course-ink}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "34px"
  button-ghost:
    textColor: "{colors.ink-2}"
    rounded: "{rounded.md}"
    height: "34px"
  button-ghost-hover:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
  chip:
    textColor: "{colors.ink-2}"
    rounded: "{rounded.full}"
    padding: "0 9px"
    height: "24px"
  chip-course:
    backgroundColor: "{colors.course-soft}"
    textColor: "{colors.course}"
    rounded: "{rounded.full}"
    height: "24px"
  input:
    backgroundColor: "{colors.surface-1}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "36px"
  nav-item:
    textColor: "{colors.ink-2}"
    rounded: "{rounded.sm}"
    padding: "0 10px"
    height: "32px"
  nav-item-active:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
  panel:
    backgroundColor: "{colors.surface-1}"
    rounded: "{rounded.lg}"
  popover:
    backgroundColor: "{colors.surface-3}"
    rounded: "{rounded.xl}"
  toast:
    backgroundColor: "{colors.surface-3}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    height: "46px"
  palette:
    backgroundColor: "{colors.surface-3}"
    rounded: "{rounded.xl}"
    width: "640px"
  palette-option:
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "40px"
---

# Design System: CourseHub

## Overview

**Creative North Star: "The Orienteering Sheet"**

Every course is an orienteering course: a start triangle, numbered controls (one per section), legs between them, a double-ring finish, faint contour lines underneath. That grammar is the product's only voice. Everything around it is a quiet, precise neutral shell in the Linear/Vercel register: near-black or near-white surfaces, hairline rules drawn as inset 1px shadows, 13px Geist body, dense 32px rows. The shell recedes so the course line can lead.

One hue carries meaning. Indigo is the course line, the place you are on it, the one action that moves you forward, and the logo. Neutrals do everything else, and status colours appear only in their single sanctioned state. Figures are set in Geist Mono with tabular numerals, control numbers in Barlow Semi Condensed, the way a real control description sheet sets them. Nothing is uppercase, nothing is tracked out, and nothing is labelled above its title.

Motion is rare and authored: the course line draws itself once from the start triangle to where you are, finishing a section runs you into the next number, which lights up with a burst of confetti, and course completion gets a full-screen takeover with a larger burst from the finish. Each of these collapses to its resting state under `prefers-reduced-motion`.

**Key Characteristics:**
- Dark theme is the default token set; the light theme is a full parallel set switched by `data-theme`, never a filter.
- Hairlines over boxes: 1px `line`/`line-2` rules and inset rings, three surface steps, almost no shadow.
- Indigo is a semantic channel, not a brand wash.
- Orienteering marks (triangle, numbered ring, leg, double-ring finish, punch dot) recur from the sidebar to the certificate.
- Compact desktop density (13px body, 32px rows); iPhone switches to 14px body, 40px controls and a blurred tab bar.

## Colors

A neutral graphite (or paper) field with one indigo channel and three single-purpose status colours.

### Primary
- **Course Indigo** (`course`, light `light-course`): the course line, control rings and numerals on the map and leg strip, the current row tint (7% mix) in control tables, the "you are here" marker, the heatmap's today outline, the logo mark, the focus ring, the text caret, and the drop indicator while reordering.
- **Primary Fill** (`course-strong`, with `course-ink` text): the primary button only. Hover lifts it 12% toward white.
- **Course Soft / Faint** (`course-soft`, `course-faint`): soft is selection and the course chip background; faint is legs and controls still ahead, and sample/preview maps.

### Tertiary (status)
- **Earned Green** (`success`): the certificate-earned state and its chip. Nothing else.
- **Streak Amber** (`warning`): a streak at risk. Nothing else.
- **Error Red** (`danger`): errors, such as the paused-database panel icon. Nothing else.

### Neutral
- **Graphite / Paper** (`bg`, `light-bg`): the app field.
- **Surface 1 / 2 / 3**: panels and inputs; hover, active nav and segmented tracks; popovers, palette, toasts and sheets.
- **Hairlines** (`line`, `line-2`, `line-3`): row dividers; control rings and button outlines; strongest rules.
- **Ink 1 / 2 / 3**: primary text; secondary text (7.9:1 dark, 6.6:1 light); tertiary text and icons (4.6:1 dark, 5.1:1 light, AA for small labels).
- **Contour** (`contour`): terrain lines under the course map only.

### Named Rules
**The One Channel Rule.** Indigo means exactly four things: the course line, the current position (including keyboard focus, the caret and a drop target), the primary action, and the logo. If a new element is none of these, it is neutral.

**The Single-State Rule.** Green means earned, amber means at risk, red means error. A status colour never decorates.

**The Ink Heatmap Rule.** Activity is drawn in `ink` at five opacities (0.06, 0.2, 0.38, 0.62, 0.9), not in a colour ramp. Only today's cell is indigo, as an outline.

## Typography

**Display Font:** Geist (with system-ui)
**Body Font:** Geist (with system-ui), stylistic sets `ss01` and `cv11` on
**Label/Mono Font:** Geist Mono (with ui-monospace) for figures; Barlow Semi Condensed 600 for control numerals only

**Character:** One grotesk at every size, tightened as it grows (-0.01em at 14px down to -0.058em on the certificate name). Mono and condensed faces are instruments, not voices.

### Hierarchy
- **Hero** (600, 48px, 1.05, -0.035em): the course-complete takeover headline only.
- **Headline** (600, 22px, 1.2, -0.022em): page titles, milestone and certificate page headings. 18px/600 for empty-state headings; 16px/600 for the mobile header and error panels.
- **Title** (600, 14px, -0.01em): panel heads; 13px/600 for section heads.
- **Body** (400, 13px, 1.5): everything else on desktop; 14px on iPhone, and inputs go to 16px there to stop zoom. Readable prose in lessons is set wider in its own stylesheet.
- **Label** (500, 12px, ink-2 or ink-3): field labels, nav group names, crumbs, chip text. Sentence case, no tracking.
- **Figure** (Geist Mono, tabular numerals): percentages, counts, dates, lesson IDs (`L12`), credential numbers, keyboard keys, equation numbers, and code.
- **Control numeral** (Barlow Semi Condensed 600, 15 to 16px): the digits inside and beside control rings, in control tables and on the leg strip.

### Named Rules
**The Instrument Rule.** Geist Mono is for figures and IDs (and literal code). Never for headings, labels or prose.

**The No-Kicker Rule.** Titles come first. No eyebrow, kicker or uppercase label sits above a heading; group context goes in crumbs or the section head.

**The No-Duration Rule.** No surface shows a duration, estimated reading time, time spent, or time remaining. Progress is told in lessons, sections and percentages. Relative timestamps ("4 minutes ago" for a sync) are not durations and are allowed.

## Layout

Desktop is a three-column grid: a 280px sticky sidebar (the same width as the lesson outline; both are 224px from 761 to 1100px), a fluid main column (`30px 40px 64px` padding, 1040px max on narrow pages), and an optional 320px right rail separated by a hairline. Rows are 32px in tables and the sidebar, 56px in lists, 52px in panel heads. Spacing follows a 4px base scale (`s-1` to `s-16`); page heads sit 28px above content.

At 760px and below the sidebar is replaced by a sticky, translucent 52px mobile header and a fixed four-tab bar (22px icons, 10px labels), both blurred (`saturate(1.4) blur(16 to 20px)`) over `bg` at 84 to 88%. Main padding drops to 16px, buttons grow to 40px, and every inset respects `env(safe-area-inset-*)`. The command palette becomes a full-screen search sheet.

## Elevation & Depth

Flat by default. Depth comes from three surface steps and hairline rings (`inset 0 0 0 1px line-2`), not shadows. Shadows exist only for objects that float above the page.

### Shadow Vocabulary
- **Card** (`--shadow-card`, `0 1px 2px rgba(0,0,0,0.4)` dark): a contact shadow under buttons, segmented thumbs and small raised tiles.
- **Pop** (`--shadow-pop`, a 1px inner highlight plus `0 12px 32px -8px` and `0 2px 6px`): popovers, palette, toasts, sheets, the course-complete card, a dragged row.
- **Sheet on stage**: the certificate viewer and public page cast `0 30px 60px -24px` under the sheet, lighter in the light theme.
- **Key** (`--kbd-shadow`): keyboard hints read as physical keys.

### Named Rules
**The Float-Only Rule.** A shadow means the element sits above the page. Panels and rows never carry one.

## Shapes

Gently rounded and small: 4px for keys and focus rings, 6px for nav items and small buttons, 8px for buttons, inputs and palette options, 10px for panels and toasts, 14px for popovers, the palette and the certificate stage, full pills for chips. Circles are reserved for orienteering marks (controls, punch dots, the avatar, the seal). The logo is a rounded indigo tile with the mark in white: an open control ring with the "here" dot sitting in its gap (the course run so far, you at its leading end, the gap still to go). The installed app icons use the same mark on an indigo tile that lightens toward the top.

Icons are 16px line drawings (1.5 stroke, round caps and joins, 14/20/22px variants) and come only from `src/components/icons.tsx`.

## Components

### Buttons
- **Shape:** gently rounded (8px), 34px tall (40px large and on iPhone, 28px small at 6px radius).
- **Default:** surface-1 with an inset `line-2` ring and the card shadow; hover goes to surface-2; press scales to 0.98.
- **Primary:** indigo fill (`course-strong`), white 600 text, a top highlight and 1px self-colour ring. One per view: it is the next lesson or the committing action.
- **Ghost:** no fill, ink-2 text; hover fills surface-2.
- Inline `kbd` hints sit inside buttons; on the primary they turn translucent white.

### Chips
- **Style:** 24px pill, 12px/500 ink-2 with an inset `line-2` ring.
- **Course:** indigo text on `course-soft` with a faint indigo ring. **Success:** green text and ring, for the earned state only.

### Cards / Containers
- **Panel:** surface-1, 1px `line` border, 10px radius, 52px head with a bottom hairline. No shadow.
- **Control description table:** 32px rows, Barlow numeral column, the current row tinted with 7% indigo and its numeral and status in indigo; rows ahead drop to ink-2.

### Inputs / Fields
- **Style:** 36px, surface-1, 8px radius, inset `line-2` ring, ink-3 placeholder, indigo caret.
- **Focus:** the ring turns indigo with a 3px `course-soft` halo. Global `:focus-visible` is a 2px indigo outline, offset 2px.

### Navigation (the shell)
- **Sidebar:** brand row (indigo logo + "CourseHub" 14/600), search entry with `⌘K`, nav items 32px ink-2 with ink-3 icons; active is surface-2 with an inset `line` ring and ink icon. Course entries show a mono percentage. The account sits under a top hairline.
- **Hiding the side panels (desktop):** the sidebar and Today's streak panel each close towards their own edge in 360ms, from a 28px ghost button in their top outer corner; the same button then waits in that corner of the page to bring them back. Each choice is kept on the device. The streak panel starts hidden for visitors, so the Create Spotlight leads, and shown with an account. At 1100px and below it sits under the content and has no button.
- **iPhone:** translucent sticky header plus a four-tab bar; the active tab is ink, others ink-3.
- **Offline banner** and **paused-database panel** live in the shell; the panel's icon is the only red.

### The Course Map (signature)
An SVG orienteering course: contour lines in `contour` with non-scaling strokes, a start triangle that is section 1, a numbered ring for every later section (surface fill, 1.5px indigo stroke, Barlow numerals), solid legs trimmed to those marks, and a double-ring finish. **A number marks where its section starts, and that section's lessons are the steps to the next number**, so the map always agrees with the syllabus: each finished lesson moves you one step, and finishing section 3 lands you on 4. Finished sections carry a dot and a solid leg; legs ahead are `course-faint` with ink-3 numerals; the section you are in has a 2.5px outline. The glow (a `course-soft` halo) is always where you are: on the section's own mark when you have just reached it, then on the "here" marker, labelled in 10px mono on the outside of the course. On mount it may draw once: legs stroke in sequence (default 120ms start, 1400ms total), then ticks and the marker fade in and the halo springs. The leg strip in lessons and the course-page timeline follow the same rule. When a section is finished, its own number gets its dot, then the marker runs its last step into the next number, which lights up with the confetti: you have just hit a new section.

### The Create Spotlight (visitors only)
Someone without an account sees this first on Today, above the ready-made course: a 14px-radius panel with a 36px headline (30px on iPhone), one topic field with the primary button inside it, four topics to try, and an example course on the right (a map over its section list). Typing a topic and pressing the button opens Create a course on its second question. Choosing a topic to try fills the field and draws that example's line once; nothing moves on its own. It holds the page's one primary button, so Start course below it is a default button. While a course is being written the panel shows its progress instead. Signed-in learners never see it. It is the one panel that may carry a `course-faint` border and a `course-soft` wash behind its map: the glow marks where to start.

### The Heatmap
A 20-week by 7-day SVG grid of 10px cells (3px gap, 2px radius) with 10px month labels in ink-3. Cells are `ink` at five opacity levels; today is an indigo 1.5px outline instead of a fill. A "Less / More" legend repeats the five swatches at 11px.

### Toasts
Centred under the content column (clear of sidebar and rail), 24px from the bottom, at most three stacked. 46px tall, 10px radius on surface-3 with the pop shadow: an ink check disc, 500-weight message, ink-2 sub-text, a hairline separator, then a small action button with its key hint (`⌘Z` for undo). They auto-dismiss after five seconds, pause on hover or focus, enter by rising 8px (200ms expo-out) and leave by sinking 4px (120ms). On iPhone they stretch full width above the tab bar and wrap.

### Stepping In and Out of a Lesson
A lesson lies over the course page like two doors. Going in, the lesson slides from the right and its outline from the left, over the course page and its sidebar (both panels are 280px wide, so their edges meet); going out, they part again. Both take 580ms on `--ease-slide`: a gentle start and a slight ease at the end. The course map is already drawn when you come from a lesson. On iPhone, and with the panel hidden, the lesson slides across the full width. Moving between lessons, and the browser's Back button, switch at once.

### Moving Through a Check
The progress row sits above the question and never moves: the question number, one 4px segment per question (course colour once answered, an ink-2 ring on the current one), then Back and Next as small ghost buttons. A segment is a 28px button that jumps to its question (40px on iPhone, where the segments take their own full-width row). `←` and `→` do the same as Back and Next. Skipped questions stay unfilled, and Continue leads to the next open one, so the score only appears once every question has an answer. A run is saved with the learner's progress. A finished check opens on its score, with Review answers and Try again; Try again clears the run, with Undo in the toast. An open question has a ghost Hint button at the lower left (`H`); the hint opens in a quiet panel with an ink-2 bulb, stays open until the question is answered, and doesn't change the score. After one miss the answer stays hidden, because a right second try earns half a point: the panel says so, with Show answer (ghost) beside Try again. After the second miss the explanation appears.

### The Selection Toolbar and Tutor Quotes
Selecting text in a lesson shows a small surface-3 toolbar (10px radius, pop shadow, 30px ink buttons, no indigo) 8px above the selection, or below it when the top bar is in the way: Explain, Quiz me, Ask tutor. It fades in over 120ms and hides while the mouse is still choosing text. On iPhone it sits at the bottom beside the tutor button, clear of the system's copy menu. The selected text appears in the tutor as a quote: ink-2 13px text with a 2px `line-3` rule, above the question box until sent, then inside the question.

### The Command Palette
A 640px popover (surface-3, 14px radius, pop shadow) at 12vh over a blurred scrim. A 56px head with a 16px input whose caret is a custom 2px indigo bar that blinks; grouped 40px options with ink-3 icons, matched characters bolded in ink, and the selected row tinted 7% ink with its keys replaced by an `↵` hint; a 42px foot of key hints. On iPhone it becomes a full-screen sheet with a sticky blurred search field and 60px rows with inset dividers.

### Certificate A, "Engineered" (signature)
An engineering drawing of the finished course at 1400 by 990, with Feed (1080 by 1350), Link (1200 by 628) and Story (1080 by 1920) variants. Layers: a two-scale grid (20px and 100px) on `#0A0A0B` paper, a frame with registration marks and ticks, a header (logo, "CourseHub", divider, issuer; mono date and credential number on the right), the recipient name huge (164px, -0.058em, 0.9 line height), the course title at 52px/500, a short ink-2 description, the course map annotated with mono leader lines and dimension text, and a title block of ruled cells (labels ink-3, values ink, mono figures) listing sections with Barlow numerals and ending in the seal. Locked certificates are the same sheet greyscaled or with marks at 42% opacity, behind a lock disc.

### The Seal
The issuer mark in the title block: the finish symbol (outer indigo ring, inner ring, filled indigo dot) ringed by one tick per lesson, long ink ticks at section boundaries and short ink-3 ticks between. It encodes the course's own shape. It is not a QR code and is never decorative elsewhere.

### Named Rules
**The Dark Object Rule.** The certificate is always a dark object. It carries the dark token values locally in both themes, so the page, every thumbnail and every exported PNG show the same sheet. The light theme changes only the stage around it.

**The Authored-Motion Rule.** Under `prefers-reduced-motion: reduce`, every animation and transition is clamped to 1ms, the map draw and skeleton shimmer are removed, the palette caret stops blinking, confetti never fires, milestone and certificate sequences render their final frame, the course-complete takeover opens on its finished state, and scrolling jumps instead of gliding.

## Do's and Don'ts

### Do:
- **Do** reserve indigo for the course line, the current position (focus, caret, drop target included), the primary action, and the logo.
- **Do** set every figure and ID (percentages, counts, dates, `L12`, credential numbers) in Geist Mono with tabular numerals, and control numbers in Barlow Semi Condensed 600.
- **Do** build depth from surface-1/2/3 and inset 1px rings; keep shadows for floating objects.
- **Do** draw new progress views from the orienteering marks (triangle, ring, leg, double-ring finish) before inventing a bar; the thin 3px bar is for secondary use only.
- **Do** design both themes with the token sets; keep the certificate dark in both.
- **Do** give every motion a resting state that is shown directly under reduced motion.

### Don't:
- **Don't** use indigo for links, status, loading indicators, decoration or category colour.
- **Don't** use mono for headings, labels, buttons or prose.
- **Don't** show any duration, reading time, time spent or time remaining.
- **Don't** use emoji anywhere, or any icon not in `src/components/icons.tsx`.
- **Don't** put an eyebrow, kicker or uppercase tracked label above a title.
- **Don't** render the certificate light, or tint it with the page theme.
- **Don't** use green, amber or red outside earned, at-risk and error.
