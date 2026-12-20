"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import { usePalette } from "@/components/palette/usePalette";
import { useMe } from "./useMe";

/**
 * The iPhone top bar (`.m-head`). Without `back` it leads with the way into Settings, which has no tab:
 * a settings icon, or the owner's initials once a name is set (Today, Library, Trophies, Settings);
 * with `back` it leads with a back button: icon only, or icon + `backLabel` (course.html: "‹ Library").
 */
export function MobileHead({ title, back, backLabel, actions }: { title?: ReactNode; back?: string; backLabel?: string; actions?: ReactNode }) {
  const me = useMe();
  return (
    <header className="m-head">
      {back ? (
        backLabel ? (
          <Link className="btn btn-ghost back" href={back}><Icon name="left" />{backLabel}</Link>
        ) : (
          <Link className="btn btn-ghost btn-icon" href={back} aria-label="Back"><Icon name="left" /></Link>
        )
      ) : (
        <Link className="btn btn-ghost btn-icon m-me" href="/settings" aria-label="Settings">
          {me.initials ? <span className="avatar">{me.initials}</span> : <Icon name="settings" />}
        </Link>
      )}
      {title != null && <h1>{title}</h1>}
      {/* the actions sit in their own cell, so the title stays centred however many buttons there are */}
      {actions != null && <div className="m-act">{actions}</div>}
    </header>
  );
}

/** The m-head's search button, the way into search on iPhone (the tab bar has no Search tab): opens the palette sheet. */
export function SearchAction() {
  const open = usePalette(s => s.open);
  const isOpen = usePalette(s => s.isOpen);
  return (
    <button type="button" className="btn btn-ghost btn-icon" aria-label="Search" aria-haspopup="dialog" aria-expanded={isOpen} onClick={open}>
      <Icon name="search" />
    </button>
  );
}
