/**
 * Where Pip's bubble goes so it doesn't cover what you came to press. Pip itself stays in the bottom-right
 * corner; the bubble can sit beside Pip at eye level, beside Pip lower down, or above Pip. Each spot is scored by
 * how much of the page's controls it would cover (the primary action counts most), and the least-covering spot
 * wins, in that order on a tie. Pure, so it is tested (place.test.ts); the pop-up measures the page and calls it.
 */
export type Box = { left: number; top: number; right: number; bottom: number };
export type Target = Box & { weight: number };
export type Place = "eye" | "low" | "above";
export const PLACES: Place[] = ["eye", "low", "above"];

/** Gaps in px, matching styles/pip.css: the bubble's lift beside Pip at eye level, and its gap when above. */
export const EYE_LIFT = { desktop: 40, phone: 30 };
export const ABOVE_GAP = 10;

const area = (b: Box) => Math.max(0, b.right - b.left) * Math.max(0, b.bottom - b.top);
export function overlap(a: Box, b: Box): number {
  return area({ left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom) });
}

/** How badly a bubble box covers the targets: each target's covered fraction times its weight. A small margin
    around the bubble counts too, so a button just touching its edge is still avoided. */
export function cover(bubble: Box, targets: Target[], margin = 6): number {
  const b = { left: bubble.left - margin, top: bubble.top - margin, right: bubble.right + margin, bottom: bubble.bottom + margin };
  let s = 0;
  for (const t of targets) {
    const a = area(t);
    if (a > 0) s += t.weight * (overlap(b, t) / a);
  }
  return s;
}

/**
 * The bubble's box for each spot, from Pip's box, the bubble's size and the screen's inner edges.
 * `sideWidth` is the bubble's width beside Pip; `aboveWidth` its width above Pip (wider on a phone).
 */
export function boxes(pip: Box, size: { sideWidth: number; aboveWidth: number; height: number }, phone: boolean): Record<Place, Box> {
  const lift = phone ? EYE_LIFT.phone : EYE_LIFT.desktop;
  const right = pip.left - 2;
  const side = (bottom: number): Box => ({ left: right - size.sideWidth, right, bottom, top: bottom - size.height });
  const aboveRight = pip.right - 4;
  const aboveBottom = pip.top - ABOVE_GAP;
  return {
    eye: side(pip.bottom - lift),
    low: side(pip.bottom),
    above: { left: aboveRight - size.aboveWidth, right: aboveRight, bottom: aboveBottom, top: aboveBottom - size.height },
  };
}

/** The least-covering spot. Stays on `current` unless another is clearly better, so the bubble doesn't flicker. */
export function choose(candidates: Record<Place, Box>, targets: Target[], current?: Place): Place {
  const score = (p: Place) => cover(candidates[p], targets);
  let best: Place = PLACES[0], bestScore = score(best);
  for (const p of PLACES.slice(1)) { const s = score(p); if (s < bestScore - 1e-6) { best = p; bestScore = s; } }
  if (current && current !== best && score(current) <= bestScore + 0.05) return current;
  return best;
}
