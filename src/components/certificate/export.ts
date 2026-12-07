"use client";
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { toBlob } from "html-to-image";
import { CertificateA } from "./CertificateA";
import { FMT, FMT_INFO, pngName, type CertData, type Fmt } from "./formats";

/* html-to-image copies computed styles onto HTML elements but leaves SVG children bare (default black
   fill, no stroke), so the SVG paint is written inline on our own offscreen copy before capture. */
const SVG_PROPS = ["fill", "fill-opacity", "stroke", "stroke-width", "stroke-opacity", "stroke-dasharray", "stroke-linecap", "stroke-linejoin",
  "opacity", "visibility", "display", "vector-effect", "font-family", "font-size", "font-weight", "letter-spacing", "text-anchor", "dominant-baseline"];
function inlineSvgPaint(root: Element) {
  for (const el of root.querySelectorAll<SVGElement>("svg *")) {
    const cs = getComputedStyle(el);
    for (const p of SVG_PROPS) el.style.setProperty(p, cs.getPropertyValue(p));
  }
}

const frame = () => new Promise<void>(r => requestAnimationFrame(() => r()));

/**
 * Renders one composition to a PNG at its true pixel size: mounts it offscreen, waits for the fonts,
 * then captures it with html-to-image (fonts embedded; the sheet is dark in either theme).
 */
export async function renderPng(fmt: Fmt, data: CertData): Promise<Blob> {
  const { W, H } = FMT[fmt];
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = `position:fixed;left:-99999px;top:0;width:${W}px;height:${H}px;pointer-events:none;`;
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    flushSync(() => root.render(createElement(CertificateA, { fmt, data })));
    await document.fonts.ready;
    await frame(); await frame(); // the name refits once the fonts are in
    const node = host.firstElementChild as HTMLElement;
    inlineSvgPaint(node);
    const blob = await toBlob(node, { width: W, height: H, canvasWidth: W, canvasHeight: H, pixelRatio: 1, cacheBust: true });
    if (!blob) throw new Error("The image could not be created.");
    return blob;
  } finally {
    root.unmount();
    host.remove();
  }
}

/* Images are prepared ahead (when the share menu opens) so the share sheet opens inside the tap's user activation. */
const cache = new Map<string, Promise<Blob>>();
const keyOf = (fmt: Fmt, d: CertData) => [fmt, d.credentialId, d.recipientName, d.serial].join("|");
export function preparePng(fmt: Fmt, data: CertData): Promise<Blob> {
  const k = keyOf(fmt, data);
  let p = cache.get(k);
  if (!p) {
    p = renderPng(fmt, data);
    p.catch(() => cache.delete(k));
    cache.set(k, p);
  }
  return p;
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function downloadImage(fmt: Fmt, data: CertData) {
  save(await preparePng(fmt, data), pngName(data.credentialId, fmt));
}

/** Shares the image with the Web Share API where files can be shared; otherwise downloads it. */
export async function shareImage(fmt: Fmt, data: CertData): Promise<"shared" | "downloaded" | "cancelled"> {
  const blob = await preparePng(fmt, data);
  const name = pngName(data.credentialId, fmt);
  const file = new File([blob], name, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: `${data.courseTitle} · ${FMT_INFO[fmt].name}` });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancelled";
      // NotAllowedError (activation expired) and the rest: fall back to the file
    }
  }
  save(blob, name);
  return "downloaded";
}
