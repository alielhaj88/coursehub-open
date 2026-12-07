import type { CSSProperties } from "react";

/** A shimmer block from the states.html loading frame. Width in px (number) or any CSS length. */
export function Sk({ w, h = 12, style, className }: { w: number | string; h?: number; style?: CSSProperties; className?: string }) {
  return <i className={className ? `sk ${className}` : "sk"} style={{ width: typeof w === "number" ? `${w}px` : w, height: `${h}px`, ...style }} />;
}
