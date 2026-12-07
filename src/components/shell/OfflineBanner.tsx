"use client";
import { useSyncExternalStore } from "react";
import { Icon } from "@/components/icons";
import { useApp, useHydrated } from "@/lib/store/hooks";
import { useSyncStatus, isPaused, syncNow } from "@/lib/sync/engine";

/** The dashboard of the project the app is pointed at (derived from the public URL, never hard-coded). */
const DASHBOARD = (() => {
  try {
    const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname.split(".")[0];
    return ref ? `https://supabase.com/dashboard/project/${ref}` : "https://supabase.com/dashboard";
  } catch { return "https://supabase.com/dashboard"; }
})();

const subscribe = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => { window.removeEventListener("online", cb); window.removeEventListener("offline", cb); };
};
export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine !== false, () => true);

const fmtDay = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** Shows the "Offline" banner (states.html) when the browser is offline or the sync engine reports offline. */
export function OfflineBanner() {
  const hydrated = useHydrated();
  const online = useOnline();
  const state = useSyncStatus(s => s.state);
  const pending = useApp(s => s.dirty.length);
  if (!hydrated || (online && state !== "offline")) return null;
  return (
    <div className="banner" role="status">
      <Icon name="wifiOff" />
      <span><b>Offline</b> · progress is saved on this device and syncs when you’re back</span>
      {pending > 0 && state !== "local" && <span className="q"><span className="num">{pending}</span> to sync</span>}
    </div>
  );
}

/**
 * The "Can't reach your data" panel (states.html "Database paused"): shown after repeated sync failures,
 * which on the Supabase free tier usually means the database is paused. Hidden while offline (the banner covers that).
 */
export function PausedPanel() {
  const hydrated = useHydrated();
  const online = useOnline();
  const state = useSyncStatus(s => s.state);
  const paused = useSyncStatus(isPaused);
  const lastSyncedAt = useSyncStatus(s => s.lastSyncedAt);
  if (!hydrated || !paused || !online || state === "offline") return null;
  return (
    <section className="panel err" role="alert">
      <div className="err-ic"><Icon name="database" /></div>
      <h2>Can’t reach your data</h2>
      <p>The free database pauses after a week of inactivity. Wake it from the Supabase dashboard, then retry.</p>
      <div className="btns">
        <a className="btn btn-primary" href={DASHBOARD} target="_blank" rel="noopener noreferrer">Open dashboard<Icon name="external" className="ic-sm" /></a>
        <button type="button" className="btn" onClick={syncNow}><Icon name="refresh" />Retry</button>
      </div>
      <div className="foot">
        <span><Icon name="check" className="ic-sm" />Progress on this device is safe</span>
        {lastSyncedAt && <span>Last synced <span className="tnum">{fmtDay(lastSyncedAt)}</span></span>}
      </div>
    </section>
  );
}
