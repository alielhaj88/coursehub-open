"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/shell/Toasts";
import { FMT, FMT_INFO, type CertData, type Fmt } from "./formats";
import { downloadImage, preparePng, shareImage } from "./export";

const ORDER: Fmt[] = ["a4", "feed", "link", "story"];

/** Runs an image action and reports a failure as a toast. */
export async function imageAction(kind: "share" | "download", fmt: Fmt, data: CertData) {
  if (!data.recipientName.trim()) return; // a certificate without a name is never exported
  try {
    if (kind === "download") { await downloadImage(fmt, data); return; }
    const r = await shareImage(fmt, data);
    if (r === "downloaded") toast({ title: "Image downloaded", sub: `${FMT_INFO[fmt].name} · ${FMT[fmt].W} × ${FMT[fmt].H}` });
  } catch (e) {
    console.warn("CourseHub: certificate image failed.", e);
    toast({ title: "Couldn't create the image", sub: "Try again in a moment." });
  }
}

/** Share: the full sheet plus the three share formats. `up` opens the menu above the button (iPhone actions). */
export function ShareMenu({ data, up = false, disabled = false, className = "btn btn-primary" }: { data: CertData; up?: boolean; disabled?: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<Fmt | null>(null);
  const at = useRef<HTMLSpanElement>(null);
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    // render the images while the menu is open, so the share sheet opens straight from the tap
    let chain = Promise.resolve();
    for (const f of ORDER) chain = chain.then(() => preparePng(f, data).then(() => undefined, () => undefined));
    at.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
    const away = (e: PointerEvent) => { if (!at.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); btn.current?.focus(); return; }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const items = [...(at.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];
      const i = items.indexOf(document.activeElement as HTMLButtonElement);
      items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [open, data]);

  const pick = async (f: Fmt) => {
    setBusy(f);
    await imageAction("share", f, data);
    setBusy(null); setOpen(false);
  };

  return (
    <span className="share-at" ref={at}>
      <button ref={btn} type="button" className={className} aria-haspopup="menu" aria-expanded={open} disabled={disabled} onClick={() => setOpen(o => !o)}>
        <Icon name="share" />Share
      </button>
      {open && (
        <span className={up ? "popover share-pop up" : "popover share-pop"} role="menu" aria-label="Share an image">
          <span className="hd">Share as image</span>
          {ORDER.map(f => {
            const { W, H } = FMT[f], k = 16 / Math.max(W, H);
            return (
              <button key={f} type="button" role="menuitem" aria-busy={busy === f} disabled={busy !== null} onClick={() => pick(f)}>
                <span className="glyph" aria-hidden="true"><i style={{ width: Math.round(W * k), height: Math.round(H * k) }} /></span>
                {FMT_INFO[f].name}
                <span className="num">{busy === f ? "…" : `${W} × ${H}`}</span>
              </button>
            );
          })}
        </span>
      )}
    </span>
  );
}
