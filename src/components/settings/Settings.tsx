"use client";
import { useEffect, useState } from "react";
import { AppFrame } from "@/components/shell/AppFrame";
import { MobileHead, SearchAction } from "@/components/shell/MobileHead";
import { Sk } from "@/components/shell/Skeleton";
import { Icon } from "@/components/icons";
import { toast } from "@/components/shell/Toasts";
import { courseStore, useApp, useHydrated } from "@/lib/store/hooks";
import { DEFAULT_NAME, emptyRecords } from "@/lib/store/store";
import { useSyncStatus, syncNow } from "@/lib/sync/engine";
import { supabase } from "@/lib/sync/supabase";
import { clearPasswordFlag } from "@/lib/sync/passwordFlag";
import { SignIn } from "./SignIn";
import { SetupGuide } from "./SetupGuide";
import { PasswordRow } from "./PasswordRow";
import { ConfirmDialog } from "./ConfirmDialog";
import { relativeTime } from "./relative";
import { plural } from "@/lib/domain/format";
import "@/styles/screens/settings.css";
import { setPipOn, showPip, usePipOn } from "@/components/pip/pipPref";

const THEME_KEY = "coursehub:theme";
type Theme = "system" | "light" | "dark";
const applyTheme = () => (window as unknown as { __applyTheme?: () => void }).__applyTheme?.();

/** A titled group: the label sits above one card of rows, as in Linear and Raycast settings. */
function Panel({ id, title, aside, children }: { id: string; title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="set-sec" aria-labelledby={id}>
      <div className="set-sec-h"><h2 id={id}>{title}</h2>{aside}</div>
      <div className="panel set-card">{children}</div>
    </section>
  );
}

/** One setting: name and help on the left, its control on the right (stacked on a phone). */
function Line({ label, help, children, htmlFor }: { label: React.ReactNode; help?: React.ReactNode; children?: React.ReactNode; htmlFor?: string }) {
  return (
    <div className="set-line">
      <div className="set-l">{htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <b>{label}</b>}{help && <span className="set-help">{help}</span>}</div>
      {children != null && <div className="set-c">{children}</div>}
    </div>
  );
}

function NamePanel() {
  const stored = useApp(s => s.records.profile.me);
  const setName = useApp(s => s.setRecipientName);
  const saved = (stored && !stored.deleted && stored.recipientName) || DEFAULT_NAME;
  const [draft, setDraft] = useState(saved);
  // The stored name changed (a save, a sync or another tab): show it. Adjusted during render, not in an effect.
  const [shown, setShown] = useState(saved);
  if (shown !== saved) { setShown(saved); setDraft(saved); }
  const dirty = draft.trim() !== saved && draft.trim().length > 0;
  const save = () => { if (!dirty) return; setName(draft.trim()); toast({ title: "Name saved", sub: "New certificates will use it" }); };
  return (
    <Panel id="set-name" title="Certificates">
      <form onSubmit={e => { e.preventDefault(); save(); }}>
        <Line label="Name on certificates" htmlFor="set-name-in" help="New certificates use it. Ones you already earned keep the name they were issued with.">
          <div className="set-inline">
            <input id="set-name-in" className="input" value={draft} maxLength={80} autoComplete="name" placeholder="Your full name" onChange={e => setDraft(e.target.value)}
              onKeyDown={e => { if (e.key === "Escape" && dirty) { e.preventDefault(); setDraft(saved); } }} />
            {dirty && <button type="submit" className="btn btn-primary">Save</button>}
          </div>
        </Line>
      </form>
    </Panel>
  );
}

function SyncPanel({ sql }: { sql: string }) {
  const s = useSyncStatus(x => x);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  const [out, setOut] = useState(false);

  const signedIn = !!s.email;
  const label =
    s.state === "syncing" ? "Syncing"
    : s.state === "synced" ? (s.lastSyncedAt ? `Synced ${relativeTime(s.lastSyncedAt, now)}` : "Synced")
    : s.state === "offline" ? "Offline, will sync when you reconnect" : s.state === "error" ? "Sync failed" : s.state === "needs-setup" ? "Database needs setup" : "Waiting";
  const tone = s.state === "error" || s.state === "needs-setup" ? "bad" : s.state === "synced" ? "ok" : s.state === "syncing" ? "busy" : "";

  async function signOut() {
    setOut(true);
    await supabase()?.auth.signOut();
    setOut(false);
    toast({ title: "Signed out", sub: "Your progress stays on this device" });
  }

  let body: React.ReactNode;
  if (s.state === "local") {
    body = <Line label="Sync is off in this build" help="Your progress is saved in this browser only." />;
  } else if (!signedIn) {
    body = <SignIn />;
  } else {
    body = (
      <>
        <Line label={<span className="set-email">{s.email}</span>} help={<span className={`set-status ${tone}`} role="status"><i aria-hidden="true" />{label}</span>}>
          <button type="button" className="btn" onClick={() => syncNow()} disabled={s.state === "syncing"}><Icon name="refresh" className="ic-sm" />Sync now</button>
          <button type="button" className="btn btn-ghost" onClick={signOut} disabled={out}>Sign out</button>
        </Line>
        <PasswordRow key={s.email} email={s.email!} />
        {s.state === "error" && s.error && <div className="set-block"><p className="set-err" role="alert">{s.error}</p></div>}
        {s.state === "needs-setup" && <div className="set-block"><SetupGuide sql={sql} /></div>}
        {s.certError && <div className="set-block"><p className="set-help">Public certificate links aren&apos;t updating yet: {s.certError}</p></div>}
      </>
    );
  }
  return <Panel id="set-sync" title="Sync" aside={signedIn && s.state === "synced" ? <span className="chip chip-success">On</span> : undefined}>{body}</Panel>;
}

function AppearancePanel() {
  const [theme, setTheme] = useState<Theme>("system");
  useEffect(() => {
    const read = () => {
      try { const v = localStorage.getItem(THEME_KEY); setTheme(v === "light" || v === "dark" ? v : "system"); } catch { /* private mode */ }
    };
    read();
    // ⌘⇧L in the palette, or another tab, can change it while this page is open
    const onStorage = (e: StorageEvent) => { if (e.key === THEME_KEY) read(); };
    window.addEventListener("coursehub:theme", read);
    window.addEventListener("storage", onStorage);
    return () => { window.removeEventListener("coursehub:theme", read); window.removeEventListener("storage", onStorage); };
  }, []);
  const pick = (t: Theme) => {
    setTheme(t);
    try { if (t === "system") localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, t); } catch { /* private mode */ }
    applyTheme();
  };
  return (
    <Panel id="set-look" title="Appearance">
      <Line label="Theme" help={<>System follows your device’s appearance.<span className="set-kbd"> <kbd className="sym">⌘</kbd><kbd className="sym">⇧</kbd><kbd>L</kbd> cycles through them.</span></>}>
        <div className="seg" role="group" aria-label="Theme">
          {(["system", "light", "dark"] as const).map(t => (
            <button key={t} type="button" aria-pressed={theme === t} onClick={() => pick(t)}>{t === "system" ? "System" : t === "light" ? "Light" : "Dark"}</button>
          ))}
        </div>
      </Line>
      <PipLine />
    </Panel>
  );
}

/** Pip's daily greeting: on or off for this device, and a way to see it again. */
function PipLine() {
  const on = usePipOn();
  return (
    <Line label="Greeting from Pip" help="Pip pops up each time you open CourseHub, right after the logo, with where you left off and what’s next.">
      <div className="set-inline">
        <button type="button" className="btn btn-sm btn-ghost" onClick={showPip}>Show now</button>
        <div className="seg" role="group" aria-label="Greeting from Pip">
          <button type="button" aria-pressed={on} onClick={() => setPipOn(true)}>On</button>
          <button type="button" aria-pressed={!on} onClick={() => setPipOn(false)}>Off</button>
        </div>
      </div>
    </Line>
  );
}

function DataPanel() {
  const [confirm, setConfirm] = useState(false);
  // What clearing would lose: unsynced edits when signed in, everything when not.
  const syncState = useSyncStatus(s => s.state);
  const synced = syncState === "synced" || syncState === "syncing" || syncState === "error" || syncState === "offline";
  const unsynced = useApp(s => s.dirty.length);
  const exportJson = () => {
    const { records } = courseStore.getState();
    const blob = new Blob([JSON.stringify({ app: "coursehub", exportedAt: new Date().toISOString(), records }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `coursehub-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast({ title: "Export downloaded" });
  };
  const clear = async () => {
    setConfirm(false);
    // Drop the session on this device only; the account and its cloud copy are untouched.
    await supabase()?.auth.signOut({ scope: "local" }).catch(() => {});
    courseStore.setState({ records: emptyRecords(), dirty: [], lastPulledAt: null });
    try { localStorage.removeItem("coursehub:sync-user"); } catch { /* private mode */ }
    clearPasswordFlag();
    toast({ title: "This device is clear" });
  };
  return (
    <Panel id="set-data" title="Data">
      <Line label="Export" help="Every completion, note and certificate as one JSON file.">
        <button type="button" className="btn" onClick={exportJson}><Icon name="download" className="ic-sm" />Export JSON</button>
      </Line>
      <Line label="Clear this device" help="Removes the progress stored in this browser and signs you out here. Synced progress comes back when you sign in.">
        <button type="button" className="btn btn-danger-ghost" onClick={() => setConfirm(true)}>Clear…</button>
      </Line>
      {confirm && (
        <ConfirmDialog title="Clear this device?" confirm="Clear this device" onCancel={() => setConfirm(false)} onConfirm={clear}
          body={<>Progress, notes and certificates stored in this browser are removed, and you are signed out here. {
            synced ? (unsynced > 0
              ? <><b><span className="num">{unsynced}</span> {plural(unsynced, "change")} made here {unsynced === 1 ? "hasn't" : "haven't"} synced yet and will be lost.</b> Export first to keep {unsynced === 1 ? "it" : "them"}.</>
              : "Everything here is already in your account.")
              : <b>Nothing here is synced, so it can&apos;t be brought back. Export first to keep a copy.</b>
          }</>} />
      )}
    </Panel>
  );
}

function AboutPanel({ version }: { version: string }) {
  return (
    <Panel id="set-about" title="About">
      <Line label="CourseHub" help="Courses are designed with Claude and live in the repo.">
        <span className="set-ver">Version <span className="num">{version}</span></span>
      </Line>
    </Panel>
  );
}

function Loading() {
  return (
    <div className="set-stack" aria-hidden="true">
      {[2, 1, 1].map((rows, i) => (
        <div className="set-sec" key={i}>
          <div className="set-sec-h"><Sk w={64} h={10} /></div>
          <div className="panel set-card">
            {Array.from({ length: rows }, (_, r) => (
              <div className="set-line" key={r}><div className="set-l"><Sk w={140} h={12} /><Sk w="70%" h={10} style={{ marginTop: 6 }} /></div><Sk w={120} h={30} /></div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function Settings({ setupSql, version }: { setupSql: string; version: string }) {
  const hydrated = useHydrated();
  const head = <header className="page-head"><div><h1>Settings</h1></div></header>;
  return (
    <AppFrame active="settings" mainClassName="set" head={head} mobileHead={<MobileHead title="Settings" actions={<SearchAction />} />}>
      {hydrated ? (
        <div className="set-stack">
          <SyncPanel sql={setupSql} />
          <NamePanel />
          <AppearancePanel />
          <DataPanel />
          <AboutPanel version={version} />
        </div>
      ) : <Loading />}
    </AppFrame>
  );
}
