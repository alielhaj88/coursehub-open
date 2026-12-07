"use client";
import { useLayoutEffect, useRef } from "react";
import { Icon } from "@/components/icons";
import { CertificateA } from "./CertificateA";
import { FMT, type CertData, type Fmt } from "./formats";

const TEXT = ".e-brand b, .e-brand span, .e-hd-r span, .e-name, .e-has, .e-course, .e-desc, .tb .l, .tb .v, .tb .s, .tb li, .map text";
const PHONE = "(max-width: 760px)";

/** Hide text that would render at 5px or smaller (iPhone only: the desktop keeps the mockup's full texture). */
function markFinePrint(art: HTMLElement, s: number) {
  const phone = matchMedia(PHONE).matches;
  for (const el of art.querySelectorAll<HTMLElement | SVGElement>(TEXT)) {
    let px = parseFloat(getComputedStyle(el).fontSize) * s;
    if (el instanceof SVGElement) {
      const svg = el.ownerSVGElement!, vb = svg.viewBox.baseVal;
      px = parseFloat(getComputedStyle(el).fontSize) * (vb.width ? svg.getBoundingClientRect().width / vb.width : 1);
    }
    el.classList.toggle("fp", phone && px <= 5.05);
  }
}

/**
 * A true-size certificate composition scaled to its box's width (the mockup's ResizeObserver fit).
 * Used on the certificate page, Trophies, the course finish panel and the course-complete page.
 */
export function CertThumb({ data, fmt = "a4", locked = false, draw = false, className }: { data: CertData; fmt?: Fmt; locked?: boolean; draw?: boolean; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const F = FMT[fmt];
  useLayoutEffect(() => {
    const el = host.current, art = el?.firstElementChild as HTMLElement | null;
    if (!el || !art) return;
    const fit = () => {
      const s = el.clientWidth / F.W;
      if (!s) return;
      art.style.transform = `scale(${s})`;
      art.style.visibility = "";
      markFinePrint(art, s);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    document.fonts?.ready.then(fit);
    return () => ro.disconnect();
  }, [F.W, data, fmt]);
  return (
    <div ref={host} className={["cthumb", locked ? "is-locked" : "", className ?? ""].filter(Boolean).join(" ")} style={{ aspectRatio: `${F.W} / ${F.H}` }}>
      <div className="art" style={{ visibility: "hidden" }}><CertificateA fmt={fmt} data={data} locked={locked} draw={draw} /></div>
      {locked && <span className="lock"><Icon name="lock" /></span>}
    </div>
  );
}
