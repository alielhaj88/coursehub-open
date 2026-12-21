"use client";
import { useEffect, useSyncExternalStore } from "react";

/**
 * Whether the left sidebar is hidden on desktop: the app sidebar on most pages, the course outline in a lesson.
 * It is one choice, so hiding it in a lesson keeps it hidden on the Library and back. The choice is per device:
 * it lives in localStorage and on `<html data-outline="hidden">`, which the theme script sets before first paint
 * (so a hidden sidebar never flashes) and which app.css and lesson.css read. The key keeps its first name, "outline",
 * so a choice saved before the app sidebar could hide still counts.
 */
const KEY = "coursehub:outline";
const EVENT = "coursehub:outline";

const read = () => document.documentElement.dataset.outline === "hidden";
const desktop = () => window.matchMedia("(min-width: 761px)").matches;

export function setSidebarHidden(hidden: boolean) {
  if (hidden) document.documentElement.dataset.outline = "hidden";
  else delete document.documentElement.dataset.outline;
  try { if (hidden) localStorage.setItem(KEY, "hidden"); else localStorage.removeItem(KEY); } catch { /* private mode */ }
  window.dispatchEvent(new Event(EVENT));
}

export const toggleSidebar = () => setSidebarHidden(!read());

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

export const useSidebarHidden = () => useSyncExternalStore(subscribe, read, () => false);

/** The key hint shown beside the sidebar buttons, as ⌘K is shown on Search. */
export const SIDEBAR_KEYS = "⌘B";

/** Text fields, contenteditable areas and code editors keep ⌘B for themselves (bold, or nothing). */
export function typingIn(target: EventTarget | null): boolean {
  const el = target as Partial<HTMLElement> | null;
  if (!el || typeof el.tagName !== "string") return false;
  if (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)) return true;
  return !!el.closest?.('[contenteditable=""], [contenteditable="true"], .cm-editor, [role="textbox"]');
}

/** ⌘B (Ctrl+B off the Mac) shows or hides the sidebar on desktop. */
export function isSidebarShortcut(e: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey" | "repeat" | "target">) {
  return (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && !e.repeat && e.key.toLowerCase() === "b" && !typingIn(e.target);
}

/** Global listener (mounted once in Providers). Phones have no sidebar to hide, so the key does nothing there. */
export function SidebarShortcut() {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.defaultPrevented || !isSidebarShortcut(e) || !desktop()) return;
      e.preventDefault();
      toggleSidebar();
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
  return null;
}
