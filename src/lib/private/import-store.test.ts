import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CACHE_KEY, deleteImportedCourse, importCourse, privateStore, startPrivateCourses } from "./store";
import { parseCourseRow, type PrivateCourse } from "./row";

const meta = (id: string, url?: string) => ({ id, title: "Mine", subtitle: "", code: "MI", reward: { title: "r" },
  sections: [{ id: "s1", title: "S", lessons: [{ id: "a", title: "A", type: "reading", source: { name: "x", ...(url ? { url } : {}) }, sectionId: "s1" }] }] });
const course = (id: string) => ({ meta: meta(id) as unknown as PrivateCourse["meta"], bodies: { a: "text" } });

type Err = { code?: string; message: string } | null;
/** Remembers what was inserted and deleted; `insertErrors` are returned one per attempt. */
function fake(opts: { insertErrors?: Err[]; selectError?: (cols: string) => Err; rows?: () => unknown[] } = {}) {
  let cb: (e: string, s: unknown) => void = () => {};
  const inserts: Record<string, unknown>[] = [], deletes: string[] = [], selects: string[] = [];
  const errors = [...(opts.insertErrors ?? [])];
  const db = {
    auth: { onAuthStateChange: (f: typeof cb) => { cb = f; return { data: { subscription: { unsubscribe() {} } } }; } },
    from: () => ({
      select: (cols: string) => { selects.push(cols); const e = opts.selectError?.(cols) ?? null; return Promise.resolve(e ? { data: null, error: e } : { data: opts.rows?.() ?? [], error: null }); },
      insert: async (row: Record<string, unknown>) => { inserts.push(row); return { error: errors.shift() ?? null }; },
      delete: () => ({ eq: (_: string, id: string) => ({ select: async () => { deletes.push(id); return { data: [{ id }], error: null }; } }) }),
    }),
  } as unknown as SupabaseClient;
  return { db, inserts, deletes, selects, emit: async (uid: string | null) => { cb("INITIAL_SESSION", uid ? { user: { id: uid } } : null); await vi.runAllTimersAsync(); } };
}

beforeEach(() => {
  vi.useFakeTimers();
  const disk = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k) });
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal("window", { addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal("document", { addEventListener() {}, removeEventListener() {}, visibilityState: "visible" });
  privateStore.setState({ status: "pending", userId: null, items: [] });
  disk.delete(CACHE_KEY);
});

describe("importing", () => {
  it("asks to sign in when nobody is", async () => {
    const f = fake(); const stop = startPrivateCourses(f.db);
    expect(await importCourse(course("x"))).toMatchObject({ ok: false, reason: "signin" });
    expect(f.inserts).toEqual([]); stop();
  });
  it("inserts an imported, owned row under a fresh id and then reloads", async () => {
    const f = fake(); const stop = startPrivateCourses(f.db);
    await f.emit("u1");
    const p = importCourse(course("whatever"));
    await vi.runAllTimersAsync();
    const out = await p;
    expect(out.ok).toBe(true);
    const row = f.inserts[0] as { id: string; owner: string; imported: boolean; data: { meta: { id: string; private?: boolean } } };
    expect(row).toMatchObject({ owner: "u1", imported: true });
    expect(row.id).toMatch(/^mine-[a-z2-9]{6}$/);
    expect(row.data.meta.id).toBe(row.id);
    expect(row.data.meta.private).toBeUndefined();
    expect(f.selects.length).toBe(2); // first load, then the reload after the insert
    stop();
  });
  it("tries another id when one is taken", async () => {
    const f = fake({ insertErrors: [{ code: "23505", message: "dup" }, null] }); const stop = startPrivateCourses(f.db);
    await f.emit("u1");
    const p = importCourse(course("x")); await vi.runAllTimersAsync();
    expect((await p).ok).toBe(true);
    expect(f.inserts.map(r => r.id).length).toBe(2);
    expect(new Set(f.inserts.map(r => r.id)).size).toBe(2);
    stop();
  });
  it.each([
    [{ code: "42501", message: "permission denied for table courses" }, "setup"],
    [{ code: "23514", message: "You can keep up to 30 imported courses. Delete one first." }, "limit"],
    [{ code: "23514", message: 'new row violates check constraint "courses_imported_limits"' }, "limit"],
    [{ code: "XX000", message: "boom" }, "error"],
  ] as const)("explains %j as %s", async (error, reason) => {
    const f = fake({ insertErrors: [error] }); const stop = startPrivateCourses(f.db);
    await f.emit("u1");
    const p = importCourse(course("x")); await vi.runAllTimersAsync();
    const out = await p;
    expect(out).toMatchObject({ ok: false, reason });
    expect(!out.ok && out.message.length).toBeGreaterThan(10);
    stop();
  });
  it("reports being offline", async () => {
    const f = fake(); const stop = startPrivateCourses(f.db);
    await f.emit("u1");
    vi.stubGlobal("navigator", { onLine: false });
    expect(await importCourse(course("x"))).toMatchObject({ ok: false, reason: "offline" });
    stop();
  });
});

describe("loading before the database has the imported column", () => {
  it("asks again without it, so existing private courses keep working", async () => {
    const f = fake({ selectError: c => (c.includes("imported") ? { code: "42703", message: "column courses.imported does not exist" } : null),
      rows: () => [{ data: course("old"), is_public: false, owner: "u1" }] });
    const stop = startPrivateCourses(f.db);
    await f.emit("u1");
    expect(f.selects).toEqual(["data,is_public,owner,imported", "data,is_public,owner"]);
    expect(privateStore.getState().items.map(i => [i.meta.id, i.imported])).toEqual([["old", false]]);
    stop();
  });
});

describe("deleting", () => {
  it("only deletes your own imported courses", async () => {
    const rows = [{ data: course("mine-abc"), is_public: false, owner: "u1", imported: true }, { data: course("pub"), is_public: false, owner: "u1", imported: false }];
    const f = fake({ rows: () => rows }); const stop = startPrivateCourses(f.db);
    await f.emit("u1");
    expect(await deleteImportedCourse("pub")).toBe(false);
    expect(await deleteImportedCourse("nope")).toBe(false);
    const p = deleteImportedCourse("mine-abc"); await vi.runAllTimersAsync();
    expect(await p).toBe(true);
    expect(f.deletes).toEqual(["mine-abc"]);
    stop();
  });
});

describe("imported rows", () => {
  it("are dropped if they carry an address that isn't a web link", () => {
    expect(parseCourseRow({ meta: meta("a", "https://x.com/y"), bodies: { a: "t" } }, true)).not.toBeNull();
    expect(parseCourseRow({ meta: meta("a", "javascript:alert(1)"), bodies: { a: "t" } }, true)).toBeNull();
    // courses published from the SQL editor are trusted as before
    expect(parseCourseRow({ meta: meta("a", "javascript:alert(1)"), bodies: { a: "t" } }, false)).not.toBeNull();
  });
});
