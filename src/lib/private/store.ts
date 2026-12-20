"use client";
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import type { SupabaseClient } from "@supabase/supabase-js";
import { uniqueCourseId } from "@/lib/import/parse";
import { parseCourseRow, type PrivateCourse } from "./row";
import { deleteDeviceCourse, deviceCourses } from "./device";

/** Courses that live in the database: all of the signed-in owner's, and for everyone the ones made public.
    `pending` until we know what there is to show. Starts empty so hydration matches the server. */
export type DbCourse = PrivateCourse & {
  isPublic: boolean; mine: boolean;
  /** added by the person through Import or Create: plain Markdown, never public */ imported: boolean;
  /** created in the app by a visitor: kept on this device only (see device.ts) */ device?: boolean;
};
export type PrivateState = { status: "pending" | "ready"; userId: string | null; items: DbCourse[] };

export const privateStore = createStore<PrivateState>(() => ({ status: "pending", userId: null, items: [] }));
export const usePrivate = <T,>(sel: (s: PrivateState) => T) => useStore(privateStore, sel);

export const CACHE_KEY = "coursehub:private";

/** The database's courses plus the ones created on this device. */
function withDevice(items: DbCourse[]): DbCourse[] {
  let mine: DbCourse[] = [];
  try { mine = deviceCourses().map(c => ({ meta: c.meta, bodies: c.bodies, isPublic: false, mine: true, imported: true, device: true })); } catch { /* storage blocked */ }
  const db = items.filter(i => !i.device);
  return [...db, ...mine.filter(d => !db.some(i => i.meta.id === d.meta.id))];
}
/** Re-reads this device's created courses (after one is saved or deleted). */
export function refreshDeviceCourses() {
  privateStore.setState(s => ({ items: withDevice(s.items) }));
}
type Row = { data: unknown; is_public?: unknown; mine?: unknown; imported?: unknown };
const parseAll = (rows: Row[]): DbCourse[] => rows.flatMap(r => {
  const imported = r?.imported === true;
  const c = parseCourseRow(r?.data, imported);
  return c ? [{ ...c, isPublic: r.is_public === true, mine: r.mine === true, imported }] : [];
});

function readCache(): { userId: string | null; items: DbCourse[] } | null {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null") as { userId?: unknown; rows?: unknown } | null;
    return c && (c.userId === null || typeof c.userId === "string") && Array.isArray(c.rows) ? { userId: c.userId, items: parseAll(c.rows as Row[]) } : null;
  } catch { return null; }
}
function writeCache(userId: string | null, rows: Row[]) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ userId, rows })); }
  catch (e) { console.warn("CourseHub: couldn't cache courses on this device.", e); }
}
function clear() {
  try { localStorage.removeItem(CACHE_KEY); } catch { /* storage blocked: nothing was cached either */ }
  privateStore.setState({ userId: null, items: withDevice([]) });
}

let change: ((id: string, isPublic: boolean) => Promise<boolean>) | null = null;
let adder: ((c: PrivateCourse) => Promise<ImportOutcome>) | null = null;
let remover: ((id: string) => Promise<boolean>) | null = null;

export type ImportOutcome =
  | { ok: true; id: string }
  | { ok: false; reason: "signin" | "setup" | "limit" | "offline" | "error"; message: string };
const NOT_SIGNED_IN: ImportOutcome = { ok: false, reason: "signin", message: "Sign in under Settings to import a course." };
/** Saves a checked course to the signed-in person's account under a fresh id. */
export const importCourse = (c: PrivateCourse): Promise<ImportOutcome> => adder?.(c) ?? Promise.resolve(NOT_SIGNED_IN);
/** Deletes one of the person's imported courses. Resolves to whether it happened. */
export const deleteImportedCourse = (id: string): Promise<boolean> => {
  if (privateStore.getState().items.some(i => i.meta.id === id && i.device)) {
    const done = deleteDeviceCourse(id);
    refreshDeviceCourses();
    return Promise.resolve(done);
  }
  return remover?.(id) ?? Promise.resolve(false);
};
/** Show a course to visitors, or stop. Only the signed-in owner can; resolves to whether it happened. */
export const setCoursePublic = (id: string, isPublic: boolean) => change?.(id, isPublic) ?? Promise.resolve(false);

/**
 * Follows the session: fetches what this person may see on load, sign-in, sign-out and whenever the app comes back,
 * keeps the cached copy while offline, and removes an owner's courses on sign-out. `onChange` runs after a fetch.
 */
export function startPrivateCourses(db: SupabaseClient | null, onChange: () => void = () => {}): () => void {
  const cache = readCache();
  privateStore.setState(cache ? { userId: cache.userId, items: withDevice(cache.items) } : { items: withDevice([]) });
  if (!db) { privateStore.setState({ status: "ready" }); return () => {}; }

  /** undefined until the session is known; null for a visitor */
  let uid: string | null | undefined, gen = 0, stopped = false;

  async function load() {
    const g = gen, user = uid;
    if (user === undefined) return;
    let rows: Row[] | null = null;
    try {
      const table = db!.from("courses");
      const ask = (cols: string) => (user ? table.select(cols) : table.select(cols).eq("is_public", true));
      // before migration 0004 the `imported` column doesn't exist: ask again without it so nothing else breaks
      let res = await ask(user ? "data,is_public,owner,imported" : "data,is_public");
      if (res.error && res.error.code === "42703") res = await ask(user ? "data,is_public,owner" : "data,is_public");
      const { data, error } = res;
      if (error) console.warn("CourseHub: couldn't load courses.", error.message);
      else rows = (data as unknown as (Row & { owner?: string })[]).map(({ data: d, is_public, owner, imported }) => ({ data: d, is_public, imported, mine: !!user && owner === user }));
    } catch (e) { console.warn("CourseHub: couldn't load courses.", e); }
    if (stopped || g !== gen) return;
    if (!rows) { privateStore.setState({ status: "ready" }); return; }
    writeCache(user, rows);
    privateStore.setState({ status: "ready", userId: user, items: withDevice(parseAll(rows)) });
    onChange();
  }

  const { data: { subscription } } = db.auth.onAuthStateChange((event, s) => {
    // Supabase calls must not run inside this callback (it holds the auth lock).
    setTimeout(() => {
      if (stopped) return;
      const next = s?.user.id ?? null;
      // offline, a missing session may only be a token that couldn't refresh: keep the cache
      if (!next && event !== "SIGNED_OUT" && navigator.onLine === false) { privateStore.setState({ status: "ready" }); return; }
      if (uid === next) return;
      gen++; uid = next;
      const held = privateStore.getState();
      if (held.userId && held.userId !== uid) clear();
      if (!privateStore.getState().items.some(i => !i.device)) privateStore.setState({ status: "pending" });
      void load();
    }, 0);
  });

  const mine = async (id: string, isPublic: boolean) => {
    if (!uid || !privateStore.getState().items.some(i => i.meta.id === id && i.mine)) return false;
    try {
      const { data, error } = await db!.from("courses").update({ is_public: isPublic }).eq("id", id).select("id");
      if (error || !data?.length) { console.warn("CourseHub: couldn't change who sees the course.", error?.message); return false; }
    } catch (e) { console.warn("CourseHub: couldn't change who sees the course.", e); return false; }
    await load();
    return true;
  };
  change = mine;

  const add = async (c: PrivateCourse): Promise<ImportOutcome> => {
    if (!uid) return NOT_SIGNED_IN;
    if (navigator.onLine === false) return { ok: false, reason: "offline", message: "You're offline. Connect to the internet to import." };
    for (let attempt = 0; attempt < 4; attempt++) {
      const id = uniqueCourseId(c.meta.title);
      const rest = { ...c.meta, private: undefined };
      try {
        const { error } = await db!.from("courses").insert({ id, owner: uid, imported: true, data: { meta: { ...rest, id }, bodies: c.bodies } });
        if (!error) { await load(); return { ok: true, id }; }
        if (error.code === "23505") continue; // that id exists: make another
        console.warn("CourseHub: couldn't import the course.", error.code, error.message);
        if (error.code === "23514") return { ok: false, reason: "limit", message: /imported_limits/.test(error.message) ? "That course is too large to store (2.5 MB is the limit). Ask your AI for a shorter one." : error.message };
        if (error.code === "42501" || error.code === "42703" || error.code === "PGRST204" || error.code === "PGRST205")
          return { ok: false, reason: "setup", message: "Your database needs one more update before it can store imported courses. Run supabase/migrations/0004_user_imports.sql in the Supabase SQL editor, then try again." };
        return { ok: false, reason: "error", message: `The database couldn’t save the course${error.message ? `: ${error.message}` : "."}` };
      } catch (e) {
        console.warn("CourseHub: couldn't import the course.", e);
        return { ok: false, reason: "offline", message: "Couldn't reach the database. Check your connection and try again." };
      }
    }
    return { ok: false, reason: "error", message: "Couldn't find a free course address. Try again." };
  };
  adder = add;

  const remove = async (id: string) => {
    if (!uid || !privateStore.getState().items.some(i => i.meta.id === id && i.mine && i.imported)) return false;
    try {
      const { data, error } = await db!.from("courses").delete().eq("id", id).select("id");
      if (error || !data?.length) { console.warn("CourseHub: couldn't delete the course.", error?.message); return false; }
    } catch (e) { console.warn("CourseHub: couldn't delete the course.", e); return false; }
    await load();
    return true;
  };
  remover = remove;

  const again = () => { if (document.visibilityState === "visible") void load(); };
  document.addEventListener("visibilitychange", again);
  window.addEventListener("online", again);
  return () => {
    stopped = true; gen++;
    if (change === mine) change = null;
    if (adder === add) adder = null;
    if (remover === remove) remover = null;
    subscription.unsubscribe();
    document.removeEventListener("visibilitychange", again);
    window.removeEventListener("online", again);
  };
}
