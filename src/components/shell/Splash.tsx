import { MARK } from "@/components/logo";

/**
 * The load-in: the CourseHub mark draws itself once when the app opens, then dissolves into the page.
 * The tile settles in, the course ring runs from 3 o'clock round to 12, the "here" dot lands in the gap,
 * and the cover fades as the mark lifts slightly toward you.
 *
 * It costs nothing to load: plain server-rendered SVG and CSS (styles/splash.css) in the first HTML, no
 * script needed to play it, and it never waits for the app. The page renders underneath the whole time, and
 * the cover is gone about 1.3 seconds after first paint whether or not the app has finished starting.
 * Once per tab session (splashScript); under reduced motion the mark shows still and the cover leaves quickly.
 */
export function Splash() {
  return (
    <div id="splash" className="splash" aria-hidden="true">
      <svg className="splash-mark" viewBox="0 0 48 48" width="64" height="64">
        <defs>
          <linearGradient id="splash-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8A85F8" /><stop offset="1" stopColor="#5A55E6" /></linearGradient>
          <linearGradient id="splash-h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".22" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /></linearGradient>
        </defs>
        <g className="splash-tile">
          <rect width="48" height="48" rx="11" fill="url(#splash-g)" />
          <rect x=".5" y=".5" width="47" height="47" rx="10.5" fill="none" stroke="url(#splash-h)" />
        </g>
        <path className="splash-ring" d={MARK.ring} pathLength={1} fill="none" stroke="#fff" strokeWidth={MARK.stroke} strokeLinecap="round" />
        <circle className="splash-dot" {...MARK.dot} fill="#fff" />
      </svg>
    </div>
  );
}

/** Runs in <head> before paint: plays the load-in on the first load of a tab session only. */
export const splashScript = `(() => {
  const d = document.documentElement;
  try {
    if (sessionStorage.getItem("coursehub:splash")) { d.dataset.splash = "done"; return; }
    sessionStorage.setItem("coursehub:splash", "1");
  } catch (e) {}
  d.dataset.splash = "on";
})();`;
