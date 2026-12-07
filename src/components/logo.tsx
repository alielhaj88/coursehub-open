/*
 * The CourseHub mark: an open control ring with the "here" dot in its gap. The ring is the course line
 * run so far, the dot is you at its leading end, the gap is what's left. Drawn on a 48-unit grid;
 * scripts/make-icons.mjs and design/ch.js repeat the same geometry for the app icons and the prototype.
 */
export const MARK = {
  /** three quarters of the ring, from 3 o'clock clockwise round to 12 */
  ring: "M35.6 24A11.6 11.6 0 1 1 24 12.4",
  stroke: 4.8,
  dot: { cx: 32.2, cy: 15.8, r: 3.9 },
} as const;

/** The mark in white on a rounded tile in the current colour (indigo by default, via CSS). */
export function LogoMark({ size = 20, className = "brand-mark" }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="13.5" fill="currentColor" />
      <path d={MARK.ring} fill="none" stroke="#fff" strokeWidth={MARK.stroke} strokeLinecap="round" />
      <circle {...MARK.dot} fill="#fff" />
    </svg>
  );
}

export function Brand() {
  return (
    <div className="brand">
      <LogoMark />
      CourseHub
    </div>
  );
}
