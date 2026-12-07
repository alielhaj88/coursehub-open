import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CACHE_KEY, privateStore, setCoursePublic, startPrivateCourses } from "./store";

const course = (id: string) => ({ meta: { id, title: id, subtitle: "", code: "MI", reward: { title: "r" },
  sections: [{ id: "s", title: "S", lessons: [{ id: "a", title: "A", type: "reading", source: { name: "x" }, sectionId: "s" }] }] }, bodies: { a: "text" } });
const secret = { data: course("secret"), is_public: false, owner: "u1" };
const shown = { data: course("shown"), is_public: true, owner: "u1" };

type Cb = (event: string, session: unknown) => void;
type Result = { data: unknown; error: unknown };
/** `signedIn` answers the account's query, `visitor` the public-only one. */
function fake(signedIn: () => Result | Promise<Result>, visitor: () => Result = () => ({ data: [{ data: shown.data, is_public: true }], error: null })) {
  let cb: Cb = () => {};
  const updates: unknown[] = [];
  const db = {
    auth: { onAuthStateChange: (f: Cb) => { cb = f; return { data: { subscription: { unsubscribe() {} } } }; } },
    from: () => ({
      select: (cols: string) => cols.includes("owner") ? Promise.resolve(signedIn()) : { eq: async () => visitor() },
      update: (v: unknown) => ({ eq: (_: string, id: string) => ({ select: async () => { updates.push([id, v]); return { data: [{ id }], error: null }; } }) }),
    }),
  } as unknown as SupabaseClient;
  return { db, updates, emit: async (e: string, uid: string | null) => { cb(e, uid ? { user: { id: uid } } : null); await vi.runAllTimersAsync(); } };
}
const mineRows = () => ({ data: [secret, shown], error: null });

let disk: Map<string, string>, online: boolean;
const cached = () => JSON.parse(disk.get(CACHE_KEY) ?? "null");
const ids = () => privateStore.getState().items.map(i => i.meta.id);
const seed = (userId: string | null) => disk.set(CACHE_KEY, JSON.stringify({ userId, rows: [{ ...secret, mine: true }] }));

beforeEach(() => {
  vi.useFakeTimers();
  disk = new Map(); online = true;
  vi.stubGlobal("localStorage", { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k) });
  vi.stubGlobal("navigator", { get onLine() { return online; } });
  vi.stubGlobal("window", { addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal("document", { addEventListener() {}, removeEventListener() {}, visibilityState: "visible" });
  privateStore.setState({ status: "pending", userId: null, items: [] });
});

describe("database courses", () => {
  it("fetches everything the owner has after sign-in, and caches it", async () => {
    const f = fake(mineRows), changed = vi.fn();
    const stop = startPrivateCourses(f.db, changed);
    expect(privateStore.getState().status).toBe("pending");
    await f.emit("INITIAL_SESSION", "u1");
    expect(ids()).toEqual(["secret", "shown"]);
    expect(privateStore.getState().items.map(i => [i.mine, i.isPublic])).toEqual([[true, false], [true, true]]);
    expect(privateStore.getState().status).toBe("ready");
    expect(cached().userId).toBe("u1");
    expect(changed).toHaveBeenCalled();
    stop();
  });
  it("shows a visitor only the public ones, none of them theirs", async () => {
    const f = fake(mineRows);
    startPrivateCourses(f.db);
    await f.emit("INITIAL_SESSION", null);
    expect(ids()).toEqual(["shown"]);
    expect(privateStore.getState().items[0].mine).toBe(false);
  });
  it("drops the owner's courses on sign-out, leaving the public ones", async () => {
    const f = fake(mineRows);
    startPrivateCourses(f.db);
    await f.emit("SIGNED_IN", "u1");
    await f.emit("SIGNED_OUT", null);
    expect(ids()).toEqual(["shown"]);
    expect(JSON.stringify(cached())).not.toContain("secret");
  });
  it("keeps the cache offline, and when a fetch fails", async () => {
    seed("u1"); online = false;
    const f = fake(() => ({ data: null, error: { message: "down" } }));
    startPrivateCourses(f.db);
    expect(ids()).toEqual(["secret"]);
    await f.emit("INITIAL_SESSION", null);
    expect(ids()).toEqual(["secret"]);
    await f.emit("SIGNED_IN", "u1");
    expect(ids()).toEqual(["secret"]);
    expect(privateStore.getState().status).toBe("ready");
  });
  it("drops an owner's cache when online with no session, even if the public fetch fails", async () => {
    seed("u1");
    const f = fake(mineRows, () => ({ data: null, error: { message: "down" } }));
    startPrivateCourses(f.db);
    await f.emit("INITIAL_SESSION", null);
    expect(ids()).toEqual([]);
    expect(cached()).toBeNull();
  });
  it("never shows one account another's cache", async () => {
    seed("u1");
    const f = fake(() => ({ data: null, error: { message: "down" } }));
    startPrivateCourses(f.db);
    await f.emit("SIGNED_IN", "u2");
    expect(ids()).toEqual([]);
    expect(cached()).toBeNull();
  });
  it("ignores a fetch that finishes after sign-out", async () => {
    let release!: (v: Result) => void;
    const f = fake(() => new Promise<Result>(r => { release = r; }), () => ({ data: [], error: null }));
    startPrivateCourses(f.db);
    await f.emit("SIGNED_IN", "u1");
    await f.emit("SIGNED_OUT", null);
    release({ data: [secret], error: null });
    await vi.runAllTimersAsync();
    expect(ids()).toEqual([]);
  });
  it("lets the owner change who sees a course", async () => {
    const f = fake(mineRows);
    startPrivateCourses(f.db);
    await f.emit("SIGNED_IN", "u1");
    expect(await setCoursePublic("secret", true)).toBe(true);
    expect(f.updates).toEqual([["secret", { is_public: true }]]);
  });
  it("refuses a change from anyone who doesn't own the course", async () => {
    const f = fake(mineRows);
    startPrivateCourses(f.db);
    await f.emit("INITIAL_SESSION", null);
    expect(await setCoursePublic("shown", false)).toBe(false);
    expect(f.updates).toEqual([]);
  });
});
