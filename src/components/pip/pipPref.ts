"use client";
import { useSyncExternalStore } from "react";

/**
 * When Pip greets. Pip comes with the logo load-in: once each time the app is opened (a new tab session, as the
 * load-in is), right after the load-in dissolves, and again on coming back after 45 minutes or more away (Pip.tsx).
 * A reload in the same tab doesn't greet again. The off switch in Settings is per device, in localStorage. `?pip=1` on any page, or Settings' Show now, greets again.
 */
const SEEN_KEY = "coursehub:pip-seen";
const OFF_KEY = "coursehub:pip";
const EVENT = "coursehub:pip";
export const SHOW_EVENT = "coursehub:pip-show";

const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k: string, v: string | null) => {
  try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private mode */ }
};

/** Whether Pip has already greeted in this app session (this tab, since it was opened). */
export const greetedThisSession = () => { try { return sessionStorage.getItem(SEEN_KEY) === "1"; } catch { return false; } };
export const markGreeted = () => { try { sessionStorage.setItem(SEEN_KEY, "1"); } catch { /* private mode: greet once per page load */ } };

const readOff = () => get(OFF_KEY) === "off";
export function setPipOn(on: boolean) {
  put(OFF_KEY, on ? null : "off");
  window.dispatchEvent(new Event(EVENT));
}
function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => { if (e.key === OFF_KEY) cb(); };
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", onStorage); };
}
/** Whether Pip's greeting is on for this device (on unless switched off). */
export const usePipOn = () => !useSyncExternalStore(subscribe, readOff, () => false);

/** Ask Pip to greet now (Settings' Show now). */
export const showPip = () => window.dispatchEvent(new Event(SHOW_EVENT));
