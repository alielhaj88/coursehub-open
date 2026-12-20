import { describe, it, expect, beforeEach } from "vitest";
import { createCourseStore } from "./store";
import { fixture } from "@/lib/domain/test-fixtures";

let s: ReturnType<typeof createCourseStore>;
beforeEach(() => { s = createCourseStore(); });

describe("store", () => {
  it("archives and restores a course without touching progress", () => {
    s.getState().complete(fixture, "a");
    s.getState().setArchived(fixture.id, true);
    expect(s.getState().records.override[fixture.id].archivedAt).toBeTruthy();
    expect(s.getState().dirty).toContain(`override|${fixture.id}`);
    s.getState().setArchived(fixture.id, false);
    expect(s.getState().records.override[fixture.id].archivedAt).toBeNull();
    expect(Object.keys(s.getState().records.completion)).toHaveLength(1);
  });
  it("completes a lesson and reports milestone events", () => {
    s.getState().complete(fixture, "a");
    const ev = s.getState().complete(fixture, "b");
    expect(ev.map(e => e.kind)).toEqual(["section"]);
    expect(Object.keys(s.getState().records.completion)).toHaveLength(2);
  });
  it("does not replay a celebration after undo + redo", () => {
    s.getState().complete(fixture, "a"); s.getState().complete(fixture, "b");
    s.getState().uncomplete(fixture.id, "b");
    expect(s.getState().complete(fixture, "b")).toEqual([]);
  });
  it("issues a certificate exactly once when the course completes", () => {
    for (const id of ["a", "b", "c", "d", "e"]) s.getState().complete(fixture, id);
    const ev = s.getState().complete(fixture, "f");
    expect(ev).toEqual([{ kind: "course" }]);
    const cert = s.getState().records.certificate[fixture.id];
    expect(cert.credentialId).toMatch(/^CH-DM-/); expect(cert.recipientName).toBe("");
  });
  it("issues a certificate with the stored name, and a late name fills an empty one", () => {
    s.getState().setRecipientName("Sam Rivers");
    for (const id of ["a", "b", "c", "d", "e", "f"]) s.getState().complete(fixture, id);
    expect(s.getState().records.certificate[fixture.id].recipientName).toBe("Sam Rivers");
    const t = createCourseStore();
    for (const id of ["a", "b", "c", "d", "e", "f"]) t.getState().complete(fixture, id);
    expect(t.getState().records.certificate[fixture.id].recipientName).toBe("");
    t.getState().setRecipientName("Kai Moore");
    expect(t.getState().records.certificate[fixture.id].recipientName).toBe("Kai Moore");
    expect(t.getState().dirty).toContain(`certificate|${fixture.id}`);
    t.getState().setRecipientName("Someone Else");
    expect(t.getState().records.certificate[fixture.id].recipientName).toBe("Kai Moore");
  });
  it("uncomplete writes a tombstone, not a hard delete (for sync)", () => {
    s.getState().complete(fixture, "a"); s.getState().uncomplete(fixture.id, "a");
    expect(s.getState().records.completion["demo/a"].deleted).toBe(true);
  });
  it("sets reward and lesson order on the override", () => {
    s.getState().setReward(fixture.id, "New prize", "because");
    s.getState().setLessonOrder(fixture.id, "s2", ["e", "c", "d"]);
    const o = s.getState().records.override[fixture.id];
    expect(o.reward).toBe("New prize"); expect(o.lessonOrder?.s2).toEqual(["e", "c", "d"]);
  });
  it("keeps the same certificate and emits nothing when the last lesson is redone", () => {
    for (const id of ["a", "b", "c", "d", "e", "f"]) s.getState().complete(fixture, id);
    const id1 = s.getState().records.certificate[fixture.id].credentialId;
    s.getState().uncomplete(fixture.id, "f");
    expect(s.getState().complete(fixture, "f")).toEqual([]);
    expect(s.getState().records.certificate[fixture.id].credentialId).toBe(id1);
  });
  it("reissues a tombstoned certificate with the same credential id", () => {
    for (const id of ["a", "b", "c", "d", "e", "f"]) s.getState().complete(fixture, id);
    const c = s.getState().records.certificate[fixture.id];
    s.setState(st => ({ records: { ...st.records, certificate: { [fixture.id]: { ...c, deleted: true } } } }));
    s.getState().uncomplete(fixture.id, "f"); s.getState().complete(fixture, "f");
    const c2 = s.getState().records.certificate[fixture.id];
    expect(c2.completedAt).toBe(c.completedAt); expect(c2.deleted).toBeUndefined(); expect(c2.credentialId).toBe(c.credentialId);
  });
  it("re-completing is a no-op that keeps rating and the override", () => {
    s.getState().complete(fixture, "a", "nailed");
    const before = s.getState();
    const ov = before.records.override[fixture.id], at = before.records.completion["demo/a"].completedAt;
    expect(s.getState().complete(fixture, "a")).toEqual([]);
    expect(s.getState().records.completion["demo/a"].rating).toBe("nailed");
    expect(s.getState().records.completion["demo/a"].completedAt).toBe(at);
    expect(s.getState().records.override[fixture.id]).toBe(ov);
    s.getState().complete(fixture, "a", "revisit");
    expect(s.getState().records.completion["demo/a"].rating).toBe("revisit");
  });
  it("does not rewrite the override on completions without events", () => {
    s.getState().complete(fixture, "c");
    const ov = s.getState().records.override[fixture.id];
    s.getState().complete(fixture, "d");
    expect(s.getState().records.override[fixture.id]).toBe(ov);
  });
  it("applyRemote: newer remote wins and clears dirty; older loses", () => {
    s.getState().complete(fixture, "a");
    const loc = s.getState().records.completion["demo/a"];
    const mk = (updatedAt: string) => ({ ...loc, updatedAt, rating: "mostly" as const });
    s.getState().applyRemote([{ kind: "completion", key: "demo/a", data: mk("2000-01-01T00:00:00.000Z") }], "p1");
    expect(s.getState().records.completion["demo/a"].rating).toBeUndefined();
    expect(s.getState().dirty).toContain("completion|demo/a");
    s.getState().applyRemote([{ kind: "completion", key: "demo/a", data: mk("2999-01-01T00:00:00.000Z") }], "p2");
    expect(s.getState().records.completion["demo/a"].rating).toBe("mostly");
    expect(s.getState().dirty).not.toContain("completion|demo/a");
    expect(s.getState().lastPulledAt).toBe("p2");
  });
  it("applyRemote ties: dirty local is kept, clean local takes remote", () => {
    s.getState().complete(fixture, "a");
    const loc = s.getState().records.completion["demo/a"];
    const remote = { ...loc, rating: "nailed" as const };
    s.getState().applyRemote([{ kind: "completion", key: "demo/a", data: remote }], "p");
    expect(s.getState().records.completion["demo/a"].rating).toBeUndefined();
    s.getState().markClean([{ key: "completion|demo/a", updatedAt: loc.updatedAt }]);
    s.getState().applyRemote([{ kind: "completion", key: "demo/a", data: remote }], "p");
    expect(s.getState().records.completion["demo/a"].rating).toBe("nailed");
  });
  it("markClean leaves a key dirty if it changed after the push", () => {
    s.getState().complete(fixture, "a");
    const pushedAt = s.getState().records.completion["demo/a"].updatedAt;
    s.setState(st => ({ records: { ...st.records, completion: { "demo/a": { ...st.records.completion["demo/a"], updatedAt: "2999-01-01T00:00:00.000Z" } } } }));
    s.getState().markClean([{ key: "completion|demo/a", updatedAt: pushedAt }, { key: "override|demo", updatedAt: s.getState().records.override.demo.updatedAt }]);
    expect(s.getState().dirty).toEqual(["completion|demo/a"]);
  });
  it("markClean drops dirty keys whose record no longer exists", () => {
    s.setState({ dirty: ["completion|demo/ghost"] });
    s.getState().markClean([]);
    expect(s.getState().dirty).toEqual([]);
  });
});

describe("persisted state from an older build", () => {
  const storageWith = (value: unknown) => {
    const data = new Map<string, string>([["coursehub:v1", JSON.stringify({ state: value, version: 0 })]]);
    return () => ({ getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) });
  };

  it("fills buckets missing from storage, so profile reads and writes work", () => {
    const st = createCourseStore(storageWith({ records: { completion: { "x/a": { courseId: "x", lessonId: "a", completedAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" } } }, dirty: [] }));
    const r = st.getState().records;
    expect(r.profile).toEqual({});
    expect(r.profile.me).toBeUndefined();
    expect(Object.keys(r.completion)).toEqual(["x/a"]);
    st.getState().setRecipientName("Ada Lovelace");
    expect(st.getState().records.profile.me?.recipientName).toBe("Ada Lovelace");
  });

  it("survives storage with no records at all", () => {
    const st = createCourseStore(storageWith({ lastPulledAt: 5 }));
    expect(st.getState().records).toEqual({ attempt: {}, review: {}, saved: {}, item: {}, chat: {}, completion: {}, note: {}, override: {}, certificate: {}, work: {}, profile: {} });
    expect(st.getState().lastPulledAt).toBeNull();
    expect(st.getState().dirty).toEqual([]);
  });

  it("applyRemote skips kinds this build doesn't know", () => {
    const st = createCourseStore();
    st.getState().applyRemote([{ kind: "badge" as never, key: "k", data: { updatedAt: "2026-01-01T00:00:00.000Z" } as never }], "2026-01-02T00:00:00.000Z");
    expect(Object.keys(st.getState().records)).not.toContain("badge");
    expect(st.getState().lastPulledAt).toBe("2026-01-02T00:00:00.000Z");
  });
});

describe("practice records", () => {
  it("logs attempts without overwriting, and caps the answer", () => {
    const st = createCourseStore();
    const a = st.getState().logAttempt({ courseId: "c", lessonId: "l", itemId: "i", kind: "choice", concepts: ["x"], score: 1, first: true, source: "lesson", answer: "y".repeat(5000) });
    const b = st.getState().logAttempt({ courseId: "c", lessonId: "l", itemId: "i", kind: "choice", concepts: ["x"], score: 0, first: false, source: "lesson" });
    expect(a.id).not.toBe(b.id);
    expect(Object.keys(st.getState().records.attempt)).toHaveLength(2);
    expect(a.answer!.length).toBeLessThanOrEqual(600);
    expect(st.getState().dirty).toContain(`attempt|${a.id}`);
  });
  it("puts and removes review entries, and saves component state", () => {
    const st = createCourseStore();
    st.getState().putReview("c", "i", { lessonId: "l", due: "2026-01-01T00:00:00Z", stability: 1, difficulty: 5, reps: 1, lapses: 0, state: 1 });
    expect(st.getState().records.review["c/i"].due).toBe("2026-01-01T00:00:00Z");
    st.getState().putReview("c", "i", null);
    expect(st.getState().records.review["c/i"].deleted).toBe(true);
    st.getState().saveState("c", "l", "lab-1", { inputs: { a: 1 } });
    expect(st.getState().records.saved["c/l/lab-1"].data).toEqual({ inputs: { a: 1 } });
  });
  it("keeps 5,000 attempts under 2.5 MB", () => {
    const st = createCourseStore();
    for (let i = 0; i < 5_000; i++) st.getState().logAttempt({ courseId: "demo-crash-course", lessonId: "cc-rack-check", itemId: `cc-rack-check-q${i % 6}`, kind: "choice", concepts: ["airflow-mixing"], score: i % 3 ? 1 : 0, first: true, source: "review", answer: "A CRAC has its own compressor, a CRAH uses a chilled water coil." });
    expect(JSON.stringify(st.getState().records).length).toBeLessThan(2_500_000);
  }, 60_000);
});

import { CHAT_MAX_CHARS, CHAT_MAX_MESSAGES } from "./store";
describe("tutor chats", () => {
  it("saves a chat once under a lesson key, then updates the same record", () => {
    const k = s.getState().saveChat({ courseId: "c1", lessonId: "l1", messages: [{ role: "user", content: "Why?" }, { role: "assistant", content: "Because." }] });
    expect(k.startsWith("c1/l1/")).toBe(true);
    const first = s.getState().records.chat[k];
    expect(first.id).toBe(k.slice("c1/l1/".length));
    expect(s.getState().dirty).toContain(`chat|${k}`);
    const k2 = s.getState().saveChat({ key: k, courseId: "c1", lessonId: "l1", messages: [...first.messages, { role: "user", content: "And?" }] });
    expect(k2).toBe(k);
    expect(Object.keys(s.getState().records.chat)).toHaveLength(1);
    expect(s.getState().records.chat[k].messages).toHaveLength(3);
    expect(s.getState().records.chat[k].createdAt).toBe(first.createdAt);
  });
  it("keeps the newest messages, each capped, and drops empty ones", () => {
    const many = Array.from({ length: CHAT_MAX_MESSAGES + 10 }, (_, i) => ({ role: (i % 2 ? "assistant" : "user") as "user" | "assistant", content: `m${i}` }));
    many.push({ role: "assistant", content: "x".repeat(CHAT_MAX_CHARS + 50) }, { role: "user", content: "  " });
    const k = s.getState().saveChat({ courseId: "c1", lessonId: "l1", messages: many });
    const saved = s.getState().records.chat[k].messages;
    expect(saved).toHaveLength(CHAT_MAX_MESSAGES);
    expect(saved.at(-1)!.content.length).toBe(CHAT_MAX_CHARS + 1);
  });
});
