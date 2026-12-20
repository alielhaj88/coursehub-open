"use client";
import { useEffect, useId, useRef } from "react";
import type { Mood } from "@/lib/pip/greeting";
import { reducedMotion } from "@/components/motion/motion";
import { MARK } from "@/components/logo";
import { BEZEL, BODY, VISOR } from "./geometry";

/**
 * Pip, CourseHub's guide. A soft indigo body in the app icon's own superellipse, lit from the top left like a
 * moulded object, with a glass face screen set in a bezel. The face is light on the screen: two glowing pill
 * eyes and a mouth that change with the mood, a blush that glows through when Pip is happy, and a sheen that
 * sweeps the glass when Pip arrives or is tapped. The course ring is moulded into the belly; the "here" dot is
 * the antenna's orb. Drawn on a 120 by 128 grid (geometry.ts); every pose is CSS on these groups
 * (styles/pip.css), and under reduced motion each animation shows its resting frame.
 *
 * `mood` picks the face and the entrance pose; `boop` replays a hop. Blinks and the eyes following the pointer
 * run in script, and stop under reduced motion.
 */
export function PipCharacter({ mood, boop = 0, title }: { mood: Mood; boop?: number; title?: string }) {
  const id = useId().replace(/:/g, "");
  const root = useRef<SVGSVGElement>(null);
  const pupils = useRef<SVGGElement>(null);

  // Blinks at a resting human rate, now and then a double blink.
  useEffect(() => {
    const el = root.current;
    if (!el || reducedMotion()) return;
    let t: ReturnType<typeof setTimeout>;
    const blink = (then: () => void) => {
      el.classList.add("blink");
      t = setTimeout(() => { el.classList.remove("blink"); then(); }, 120);
    };
    const loop = () => {
      t = setTimeout(() => blink(() => (Math.random() < 0.22 ? (t = setTimeout(() => blink(loop), 160)) : loop())), 2400 + Math.random() * 2800);
    };
    loop();
    return () => { clearTimeout(t); el.classList.remove("blink"); };
  }, []);

  // The eyes follow the pointer across the screen (fine pointers only), at most 3 units off centre.
  useEffect(() => {
    const el = root.current, p = pupils.current;
    if (!el || !p || reducedMotion() || !window.matchMedia("(pointer: fine)").matches) return;
    let raf = 0, x = 0, y = 0;
    const move = (e: PointerEvent) => { x = e.clientX; y = e.clientY; if (!raf) raf = requestAnimationFrame(apply); };
    const apply = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height * 0.5);
      const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 280);
      p.style.setProperty("--px", `${((dx / d) * 3 * k).toFixed(2)}px`);
      p.style.setProperty("--py", `${((dy / d) * 2.4 * k).toFixed(2)}px`);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { window.removeEventListener("pointermove", move); cancelAnimationFrame(raf); };
  }, []);

  // Replay the hop and the sheen on each boop (restart by toggling the class across a frame).
  useEffect(() => {
    const el = root.current;
    if (!el || !boop) return;
    el.classList.remove("boop");
    void el.getBoundingClientRect();
    el.classList.add("boop");
    const t = setTimeout(() => el.classList.remove("boop"), 1000);
    return () => clearTimeout(t);
  }, [boop]);

  const g = (name: string) => `pip-${name}-${id}`;
  const u = (name: string) => `url(#${g(name)})`;
  return (
    <svg ref={root} className="pip-svg" data-mood={mood} viewBox="0 0 120 128" role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <defs>
        {/* body: the icon's indigo, a soft key light top left, occlusion at the base, a cool rim on the right */}
        <linearGradient id={g("body")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ADA9FF" /><stop offset=".5" stopColor="#7A75F7" /><stop offset="1" stopColor="#4E48DA" />
        </linearGradient>
        <radialGradient id={g("key")} cx=".3" cy=".2" r=".75">
          <stop offset="0" stopColor="#fff" stopOpacity=".5" /><stop offset=".5" stopColor="#fff" stopOpacity=".06" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={g("ao")} cx=".5" cy="1.08" r=".6">
          <stop offset="0" stopColor="#241E8C" stopOpacity=".6" /><stop offset="1" stopColor="#241E8C" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={g("edge")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset=".45" stopColor="#fff" stopOpacity=".05" /><stop offset="1" stopColor="#D9D6FF" stopOpacity=".45" />
        </linearGradient>
        <linearGradient id={g("limb")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8F8AFC" /><stop offset="1" stopColor="#4A44D2" />
        </linearGradient>
        <linearGradient id={g("foot")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6B66EE" /><stop offset="1" stopColor="#3A34BC" />
        </linearGradient>
        {/* the screen: a bezel a shade deeper than the body, dark glass, light that pools at its base */}
        <linearGradient id={g("bezel")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5650E3" /><stop offset="1" stopColor="#3832B8" />
        </linearGradient>
        <linearGradient id={g("lip")} x1="0" y1="0" x2="0" y2="1">
          <stop offset=".55" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#fff" stopOpacity=".42" />
        </linearGradient>
        <linearGradient id={g("glass")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#262259" /><stop offset=".6" stopColor="#14122F" /><stop offset="1" stopColor="#0C0B1F" />
        </linearGradient>
        <radialGradient id={g("pool")} cx=".5" cy="1" r=".7">
          <stop offset="0" stopColor="#6A64F2" stopOpacity=".38" /><stop offset="1" stopColor="#6A64F2" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={g("gloss")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".3" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={g("sheen")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".2" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        {/* light on the screen: white cores with a soft indigo bloom */}
        <linearGradient id={g("led")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#E2E0FF" />
        </linearGradient>
        <radialGradient id={g("bloom")}>
          <stop offset="0" stopColor="#C9C6FF" stopOpacity=".55" /><stop offset=".55" stopColor="#8D88FF" stopOpacity=".18" /><stop offset="1" stopColor="#8D88FF" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={g("blush")}>
          <stop offset="0" stopColor="#FF9ACB" stopOpacity=".85" /><stop offset=".5" stopColor="#FF7FB8" stopOpacity=".35" /><stop offset="1" stopColor="#FF7FB8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={g("orb")} cx=".36" cy=".32" r=".72">
          <stop offset="0" stopColor="#fff" /><stop offset=".7" stopColor="#F2F1FF" /><stop offset="1" stopColor="#C5C2FF" />
        </radialGradient>
        <radialGradient id={g("halo")}>
          <stop offset="0" stopColor="#BCB8FF" stopOpacity=".75" /><stop offset="1" stopColor="#BCB8FF" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={g("ground")}>
          <stop offset="0" stopColor="#000" stopOpacity=".5" /><stop offset=".6" stopColor="#000" stopOpacity=".18" /><stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <clipPath id={g("bodyclip")}><path d={BODY} /></clipPath>
        <clipPath id={g("visorclip")}><path d={VISOR} /></clipPath>
        <filter id={g("soft")} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2" /></filter>
        <filter id={g("softer")} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" /></filter>
      </defs>

      <ellipse className="pip-shadow" cx="60" cy="120.5" rx="35" ry="6.5" fill={u("ground")} />

      <g className="pip-bod">
        <g className="pip-arm pip-arm-l">
          <rect x="18.5" y="73" width="13" height="27" rx="6.5" fill={u("limb")} />
          <rect x="20.6" y="76" width="3.4" height="9" rx="1.7" fill="#fff" opacity=".24" />
        </g>
        <g className="pip-arm pip-arm-r">
          <rect x="88.5" y="73" width="13" height="27" rx="6.5" fill={u("limb")} />
        </g>
        <path d="M33 112a12 7 0 0 1 24 0v1a12 6.5 0 0 1-24 0z" fill={u("foot")} />
        <path d="M63 112a12 7 0 0 1 24 0v1a12 6.5 0 0 1-24 0z" fill={u("foot")} />
        <ellipse cx="42" cy="108.4" rx="5" ry="1.5" fill="#fff" opacity=".24" />
        <ellipse cx="72" cy="108.4" rx="5" ry="1.5" fill="#fff" opacity=".24" />

        <g className="pip-torso">
          <g className="pip-antenna">
            <path d="M63 36C64 27 68.5 20.5 75.5 16.5" fill="none" stroke="#5B55E6" strokeWidth="3.6" strokeLinecap="round" />
            <path d="M62.2 34C63.2 26.6 67.4 20.9 73.6 17.4" fill="none" stroke="#A9A5FF" strokeWidth="1.1" strokeLinecap="round" opacity=".7" />
            <circle className="pip-orb-glow" cx="77.5" cy="14.5" r="12.5" fill={u("halo")} />
            <g className="pip-orb">
              <circle cx="77.5" cy="14.5" r="6.4" fill={u("orb")} />
              <ellipse cx="75.5" cy="12.3" rx="2.1" ry="1.3" fill="#fff" />
            </g>
          </g>

          <path d={BODY} fill={u("body")} />
          <g clipPath={u("bodyclip")}>
            <path d={BODY} fill={u("key")} />
            <ellipse cx="60" cy="119" rx="46" ry="19" fill={u("ao")} />
            <ellipse cx="95" cy="92" rx="4.5" ry="22" fill="#CFCBFF" opacity=".42" filter={u("softer")} />
            <ellipse cx="38" cy="39" rx="12" ry="4.6" fill="#fff" opacity=".55" filter={u("soft")} transform="rotate(-20 38 39)" />
          </g>
          <path d={BODY} fill="none" stroke={u("edge")} strokeWidth="1.1" />

          {/* the course ring, moulded into the belly: a shadowed groove with a lit edge */}
          <g className="pip-badge" transform="translate(50.4 92.2) scale(0.4)" fill="none" strokeWidth={MARK.stroke} strokeLinecap="round">
            <path d={MARK.ring} stroke="#2F29A6" strokeOpacity=".55" transform="translate(0 1.6)" />
            <path d={MARK.ring} stroke="#fff" strokeOpacity=".9" />
          </g>

          {/* the face screen */}
          <path d={BEZEL} fill={u("bezel")} />
          <path d={BEZEL} fill={u("lip")} />
          <path d={VISOR} fill={u("glass")} />
          <g clipPath={u("visorclip")}>
            <ellipse cx="60" cy="92" rx="30" ry="14" fill={u("pool")} />

            <ellipse className="pip-cheek" cx="38.5" cy="77.5" rx="6.6" ry="3.8" fill={u("blush")} />
            <ellipse className="pip-cheek" cx="81.5" cy="77.5" rx="6.6" ry="3.8" fill={u("blush")} />

            <g className="pip-eyes">
              <g className="pip-eyes-open">
                <g ref={pupils} className="pip-pupils">
                  <ellipse cx="48" cy="64" rx="12.5" ry="15.5" fill={u("bloom")} />
                  <ellipse cx="72" cy="64" rx="12.5" ry="15.5" fill={u("bloom")} />
                  <rect x="43.7" y="54.6" width="8.6" height="18.8" rx="4.3" fill={u("led")} />
                  <rect x="67.7" y="54.6" width="8.6" height="18.8" rx="4.3" fill={u("led")} />
                </g>
              </g>
              <g className="pip-eyes-happy" fill="none" strokeLinecap="round">
                <path d="M40.5 67.5Q48 58 55.5 67.5M64.5 67.5Q72 58 79.5 67.5" stroke="#9C97FF" strokeOpacity=".45" strokeWidth="8" />
                <path d="M40.5 67.5Q48 58 55.5 67.5M64.5 67.5Q72 58 79.5 67.5" stroke="#fff" strokeWidth="4" />
              </g>
            </g>

            <g className="pip-smile" fill="none" strokeLinecap="round">
              <path d="M54 78.6Q60 83.6 66 78.6" stroke="#9C97FF" strokeOpacity=".45" strokeWidth="6" />
              <path d="M54 78.6Q60 83.6 66 78.6" stroke="#fff" strokeWidth="2.7" />
            </g>
            <g className="pip-grin">
              <ellipse cx="60" cy="82" rx="11" ry="7.5" fill={u("bloom")} />
              <path d="M51.5 77.2Q60 79.8 68.5 77.2Q67 88 60 88Q53 88 51.5 77.2Z" fill={u("led")} />
            </g>

            <path d="M36.5 52.5C38.6 46.6 45.6 45 60 45S81.4 46.6 83.5 52.5C72.5 50.2 47.5 50.2 36.5 52.5Z" fill={u("gloss")} />
            <g transform="rotate(18 60 66)"><rect className="pip-sheen" x="-6" y="30" width="16" height="72" fill={u("sheen")} /></g>
          </g>
        </g>
      </g>
    </svg>
  );
}
