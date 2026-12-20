/** Shared timing for expand and collapse, matching the --d-slow and --ease-out tokens in tokens.css. */
export const EXPAND_MS = 360;
export const EXPAND_EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

export const reducedMotion = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
