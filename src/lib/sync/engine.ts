"use client";
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import type { Session } from "@supabase/supabase-js";
import type { CourseMeta } from "@/lib/content/schema";
import type { Certificate, Records } from "@/lib/store/types";
import { courseStore } from "@/lib/store/hooks";
import { supabase } from "./supabase";
import {
  rowsToPush, cleanPairs, remoteToLocal, publicCertificateRow, isMissingTable, backoffDelay, chunk,
  pullSince, keysetAfter, certAction, PAUSED_AFTER, type RemoteRow, type PublicCertificate,
} from "./merge";

export type SyncState = "local" | "signed-out" | "syncing" | "synced" | "needs-setup" | "error" | "offline";
export type SyncStatus = {
  state: SyncState;
  email?: string;
  lastSyncedAt?: string;
  error?: string;
  /** consecutive failed attempts; resets on success */
  failures: number;
  /** non-fatal: the public certificate copy failed to upload (records are unaffected; retried each sync) */
  certError?: string;
};

export const syncStatus = createStore<SyncStatus>(() => ({ state: "local", failures: 0 }));
export const useSyncStatus = <T,>(sel: (s: SyncStatus) => T) => useStore(syncStatus, sel);
/** The paused-database state: shows the "Can't reach your data" banner. */
export const isPaused = (s: SyncStatus) => s.state === "error" && s.failures >= PAUSED_AFTER;

let requestFull: (() => void) | null = null;
/** Pull then push now (Settings and the banner's Retry). No-op when sync is not running. */
export const syncNow = () => requestFull?.();

let requeue: (() => void) | null = null;
/** Look at every certificate again: private courses arrive after the first sync. */
export const requeueCerts = () => requeue?.();

const PAGE = 1000, CHUNK = 500, DEBOUNCE_MS = 1500;
const USER_KEY = "coursehub:sync-user";
type Err = { code?: string; message?: string };
type CertRow = { credential_id: string; data: PublicCertificate };

/**
 * Starts the pull/push loop and returns a stop function. Never throws: any failure to
 * initialise leaves the app in local mode.
 * `findCourse` fills the public certificate rows (title, code, section titles, lesson count).
 */
export function startSync(findCourse: (id: string) => CourseMeta | undefined): () => void {
  try {
    return start(findCourse);
  } catch (e) {
    console.warn("CourseHub: sync unavailable, staying local.", e);
    syncStatus.setState({ state: "local", failures: 0, email: undefined, error: e instanceof Error ? e.message : String(e) });
    return () => {};
  }
}

function start(findCourse: (id: string) => CourseMeta | undefined): () => void {
  const sb = supabase();
  if (!sb) { syncStatus.setState({ state: "local", failures: 0, email: undefined, error: undefined }); return () => {}; }
  const db = sb;

  let session: Session | null = null;
  /** Bumped on every sign-in, sign-out and stop: work started under an older value is stale. */
  let gen = 0;
  let stopped = false, busy = false, wantPull = false, wantPush = false;
  let failures = 0;
  /** gen whose local certificates have all been queued for upload */
  let certsQueuedFor = -1;
  const pendingCerts = new Map<string, CertRow>();
  /** public copies to delete: credential id to course id */
  const pendingRemovals = new Map<string, string>();
  let retryTimer: ReturnType<typeof setTimeout> | undefined, debounceTimer: ReturnType<typeof setTimeout> | undefined;

  const live = (g: number) => !stopped && g === gen;
  const set = (g: number, p: Partial<SyncStatus>) => { if (live(g)) syncStatus.setState(p); };
  const online = () => navigator.onLine !== false;
  const clearTimers = () => { clearTimeout(retryTimer); clearTimeout(debounceTimer); retryTimer = debounceTimer = undefined; };

  const queueCert = (cert: Certificate, records: Records) => {
    const course = findCourse(cert.courseId), action = certAction(cert, course);
    pendingCerts.delete(cert.credentialId);
    pendingRemovals.delete(cert.credentialId);
    if (action === "remove") pendingRemovals.set(cert.credentialId, cert.courseId);
    else if (action === "publish") pendingCerts.set(cert.credentialId, publicCertificateRow(cert, course!, records.override[cert.courseId]));
  };

  async function pull(g: number, s: Session) {
    // A different account on this device: its cursor means nothing, so pull everything.
    const since = localStorage.getItem(USER_KEY) === s.user.id ? pullSince(courseStore.getState().lastPulledAt) : null;
    const all: RemoteRow[] = [];
    let last: RemoteRow | undefined;
    for (;;) {
      let q = db.from("records").select("kind,key,data,synced_at");
      if (since) q = q.gte("synced_at", since);
      if (last) q = q.or(keysetAfter(last));
      const { data, error } = await q.order("synced_at").order("kind").order("key").limit(PAGE);
      if (error) throw error;
      if (!live(g)) return;
      const page = data as RemoteRow[];
      all.push(...page);
      if (page.length < PAGE) break;
      last = page[page.length - 1];
    }
    // Rows come ordered by the server cursor, so the last one is the newest.
    if (all.length) courseStore.getState().applyRemote(remoteToLocal(all), all[all.length - 1].synced_at);
    localStorage.setItem(USER_KEY, s.user.id);
  }

  async function push(g: number) {
    if (!live(g)) return;
    const { records, dirty } = courseStore.getState();
    const rows = rowsToPush(records, dirty);
    for (const part of chunk(rows, CHUNK)) {
      const { error } = await db.from("records").upsert(part, { onConflict: "user_id,kind,key" });
      if (error) throw error;
      if (!live(g)) return;
    }
    // Clears only keys still at the pushed updatedAt (edits made during the push stay dirty),
    // and drops dirty keys whose record no longer exists.
    if (dirty.length) courseStore.getState().markClean(cleanPairs(rows));
    for (const r of rows) if (r.kind === "certificate") queueCert(r.data as Certificate, records);
  }

  /** Upload the public certificate copies. A failure is logged and shown, never fatal: records are already in. */
  async function pushCerts(g: number) {
    if (certsQueuedFor !== g) {
      // Once per session, so a copy that failed before a reload still gets there.
      const records = courseStore.getState().records;
      for (const c of Object.values(records.certificate)) queueCert(c, records);
      certsQueuedFor = g;
    }
    // Drop copies whose certificate was deleted (or reissued) after it was queued.
    const certs = courseStore.getState().records.certificate;
    for (const [id, row] of pendingCerts) {
      const c = certs[row.data.courseId];
      if (!c || c.deleted || c.credentialId !== id) pendingCerts.delete(id);
    }
    for (const [id, courseId] of pendingRemovals) if (certs[courseId]?.publicLink !== false) pendingRemovals.delete(id);
    if (pendingRemovals.size) {
      const ids = [...pendingRemovals.keys()];
      const { error } = await db.from("public_certificates").delete().in("credential_id", ids);
      if (!live(g)) return;
      if (error) {
        console.warn("CourseHub: couldn't remove a public certificate; will retry on the next sync.", error.message);
        set(g, { certError: error.message });
        return;
      }
      for (const id of ids) pendingRemovals.delete(id);
    }
    if (!pendingCerts.size) { set(g, { certError: undefined }); return; }
    const batch = [...pendingCerts.values()];
    const { error } = await db.from("public_certificates").upsert(batch, { onConflict: "credential_id" });
    if (!live(g)) return;
    if (error) {
      console.warn("CourseHub: public certificate upload failed; will retry on the next sync.", error.message);
      set(g, { certError: error.message });
      return;
    }
    for (const c of batch) if (pendingCerts.get(c.credential_id) === c) pendingCerts.delete(c.credential_id);
    set(g, { certError: undefined });
  }

  async function run() {
    if (busy || stopped || !session) return;
    const g = gen, s = session;
    if (!online()) { set(g, { state: "offline" }); return; }
    busy = true;
    clearTimeout(retryTimer); retryTimer = undefined;
    // While failing (or awaiting setup), keep that state visible instead of flashing "syncing".
    if (failures === 0 && syncStatus.getState().state !== "needs-setup") set(g, { state: "syncing" });
    try {
      while ((wantPull || wantPush) && live(g)) {
        const doPull = wantPull; wantPull = wantPush = false;
        if (doPull) await pull(g, s);
        await push(g);
      }
      if (!live(g)) return;
      await pushCerts(g);
      if (!live(g)) return;
      failures = 0;
      set(g, { state: "synced", failures: 0, error: undefined, lastSyncedAt: new Date().toISOString() });
    } catch (e) {
      if (!live(g)) return;
      const err = e as Err;
      if (isMissingTable(err)) set(g, { state: "needs-setup", failures: 0, error: err.message });
      else if (!online()) set(g, { state: "offline" });
      else {
        failures++;
        set(g, { state: "error", failures, error: err.message ?? String(e) });
        retryTimer = setTimeout(() => { retryTimer = undefined; if (live(g)) request(true); }, backoffDelay(failures));
      }
    } finally {
      busy = false;
      // A newer session arrived while a stale run was in flight: start its run now.
      if (!stopped && g !== gen && session && (wantPull || wantPush)) void run();
    }
  }

  function request(full: boolean) {
    if (full) wantPull = true;
    wantPush = true;
    void run();
  }
  const mine = () => request(true);

  // Subscribe first: it is the step that can throw, before any listener is attached.
  // INITIAL_SESSION delivers the stored session (or null) on subscribe.
  const { data: { subscription } } = db.auth.onAuthStateChange((event, s) => {
    // Supabase calls must not run inside this callback (it holds the auth lock).
    setTimeout(() => {
      if (stopped) return;
      if (event === "SIGNED_OUT" || !s) {
        gen++;
        session = null; failures = 0; wantPull = wantPush = false; pendingCerts.clear(); pendingRemovals.clear(); clearTimers();
        set(gen, { state: "signed-out", failures: 0, email: undefined, error: undefined, certError: undefined });
        return;
      }
      const isNewUser = session?.user.id !== s.user.id;
      session = s; // TOKEN_REFRESHED and friends: same user, same run
      if (isNewUser) {
        gen++;
        failures = 0; pendingCerts.clear(); pendingRemovals.clear(); clearTimers();
        set(gen, { email: s.user.email, failures: 0, error: undefined, certError: undefined });
        request(true);
      }
    }, 0);
  });

  // Local edits: push after a quiet moment. Not while awaiting setup or backing off.
  const unsubStore = courseStore.subscribe((s, prev) => {
    if (s.dirty === prev.dirty || !s.dirty.length || !session) return;
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = undefined;
      if (syncStatus.getState().state === "needs-setup" || retryTimer) return;
      request(false);
    }, DEBOUNCE_MS);
  });

  const onVisibility = () => {
    if (!session) return;
    if (document.visibilityState === "visible") request(true);
    // Leaving the app (the iPhone may suspend it): push pending edits now.
    else if (debounceTimer) { clearTimeout(debounceTimer); debounceTimer = undefined; request(false); }
  };
  const onOnline = () => { if (session) request(true); };
  const onOffline = () => { if (session) { clearTimers(); set(gen, { state: "offline" }); } };
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("online", onOnline);
  window.addEventListener("offline", onOffline);
  requestFull = mine;
  const again = () => { certsQueuedFor = -1; if (session) request(false); };
  requeue = again;

  return () => {
    stopped = true;
    gen++;
    clearTimers();
    unsubStore();
    subscription.unsubscribe();
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("online", onOnline);
    window.removeEventListener("offline", onOffline);
    if (requestFull === mine) requestFull = null;
    if (requeue === again) requeue = null;
  };
}
