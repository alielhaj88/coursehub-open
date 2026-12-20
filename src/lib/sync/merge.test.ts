import { describe, it, expect } from "vitest";
import { dayKey } from "@/lib/domain/format";
import { rowsToPush, isMissingTable, cleanPairs, remoteToLocal, publicCertificateRow, parsePublicCertificate, backoffDelay, chunk, pullSince, keysetAfter } from "./merge";
import { createCourseStore, completedLessons, nextStamp } from "@/lib/store/store";
import { fixture } from "@/lib/domain/test-fixtures";
import type { Records } from "@/lib/store/types";

const empty = (): Records => ({ completion: {}, note: {}, override: {}, certificate: {}, work: {}, profile: {}, attempt: {}, review: {}, saved: {}, item: {}, chat: {} });
const T0 = "2026-01-01T00:00:00.000Z", T1 = "2026-01-02T00:00:00.000Z", T2 = "2026-01-03T00:00:00.000Z";

describe("sync merge helpers", () => {
  it("turns dirty keys into upsert rows", () => {
    const records = { ...empty(), completion: { "c/a": { courseId: "c", lessonId: "a", completedAt: "t", updatedAt: "2026-01-01T00:00:00Z" } } };
    expect(rowsToPush(records, ["completion|c/a", "note|gone"])).toEqual([
      { kind: "completion", key: "c/a", data: records.completion["c/a"], updated_at: "2026-01-01T00:00:00Z", deleted: false },
    ]);
  });
  it("pushes tombstones as deleted rows", () => {
    const records = { ...empty(), completion: { "c/a": { courseId: "c", lessonId: "a", completedAt: T0, updatedAt: T1, deleted: true } } };
    expect(rowsToPush(records, ["completion|c/a"])[0]).toMatchObject({ deleted: true, updated_at: T1 });
  });
  it("keeps keys with a '|' in the key intact", () => {
    const records = { ...empty(), profile: { "a|b": { recipientName: "X", updatedAt: T0 } } };
    expect(rowsToPush(records, ["profile|a|b"])[0].key).toBe("a|b");
  });
  it("recognises missing-table errors", () => {
    expect(isMissingTable({ code: "42P01" })).toBe(true);
    expect(isMissingTable({ code: "PGRST205" })).toBe(true);
    expect(isMissingTable({ code: "23505" })).toBe(false);
    expect(isMissingTable(null)).toBe(false);
  });
});

describe("cleanPairs", () => {
  it("pairs each pushed row's dirty key with the updatedAt that was sent", () => {
    const records = { ...empty(), profile: { me: { recipientName: "A", updatedAt: T0 } }, note: { n: { id: "n", courseId: "c", lessonId: "a", body: "x", createdAt: T0, updatedAt: T1 } } };
    expect(cleanPairs(rowsToPush(records, ["profile|me", "note|n", "work|gone"]))).toEqual([
      { key: "profile|me", updatedAt: T0 }, { key: "note|n", updatedAt: T1 },
    ]);
  });
});

describe("remoteToLocal", () => {
  it("keeps the client's updatedAt and tombstone, drops malformed rows", () => {
    const data = { courseId: "c", lessonId: "a", completedAt: T0, updatedAt: T1, deleted: true };
    expect(remoteToLocal([
      { kind: "completion", key: "c/a", data, synced_at: "2026-01-02T00:00:00.123456+00:00" },
      { kind: "bogus", key: "x", data, synced_at: "s" },
      { kind: "note", key: "y", data: null, synced_at: "s" },
      { kind: "note", key: "z", data: { body: "no updatedAt" }, synced_at: "s" },
    ])).toEqual([{ kind: "completion", key: "c/a", data }]);
  });
});

describe("last-write-wins through applyRemote", () => {
  it("newer remote wins, older remote loses, tombstones apply, remote rows are not dirty", () => {
    const s = createCourseStore();
    s.getState().applyRemote(remoteToLocal([
      { kind: "completion", key: "demo/a", data: { courseId: "demo", lessonId: "a", completedAt: T0, updatedAt: T0 }, synced_at: "p1" },
    ]), "p1");
    expect(s.getState().dirty).toEqual([]);
    expect(completedLessons(s.getState().records, "demo").has("a")).toBe(true);

    // remote tombstone, newer: lesson is no longer complete
    s.getState().applyRemote(remoteToLocal([
      { kind: "completion", key: "demo/a", data: { courseId: "demo", lessonId: "a", completedAt: T0, updatedAt: T2, deleted: true }, synced_at: "p2" },
    ]), "p2");
    expect(completedLessons(s.getState().records, "demo").has("a")).toBe(false);

    // older remote completion: loses to the newer tombstone
    s.getState().applyRemote(remoteToLocal([
      { kind: "completion", key: "demo/a", data: { courseId: "demo", lessonId: "a", completedAt: T0, updatedAt: T1 }, synced_at: "p3" },
    ]), "p3");
    expect(completedLessons(s.getState().records, "demo").has("a")).toBe(false);
    expect(s.getState().lastPulledAt).toBe("p3");
  });
});

describe("per-record stamps", () => {
  it("max(now, prev + 1ms)", () => {
    expect(nextStamp(T1)).toBe(T1);
    expect(nextStamp(T1, T0)).toBe(T1);
    expect(nextStamp(T0, T0)).toBe("2026-01-01T00:00:00.001Z");
    expect(nextStamp(T0, T1)).toBe("2026-01-02T00:00:00.001Z");
  });
  it("two edits of one record in the same millisecond still order", () => {
    const s = createCourseStore();
    s.getState().setRecipientName("A");
    const first = s.getState().records.profile.me.updatedAt;
    s.getState().setRecipientName("B");
    expect(s.getState().records.profile.me.updatedAt > first).toBe(true);
  });
});

describe("publicCertificateRow", () => {
  it("holds only names, course, dates and section titles", () => {
    const cert = { courseId: "demo", credentialId: "CH-DM-ABCD-0102", recipientName: "Sam Rivers", completedAt: T2, issuedAt: T2, updatedAt: T2 };
    expect(publicCertificateRow(cert, fixture, { courseId: "demo", startedAt: T0, updatedAt: T2 })).toEqual({
      credential_id: "CH-DM-ABCD-0102",
      data: { courseId: "demo", courseTitle: "Demo", code: "DM", recipientName: "Sam Rivers", completedAt: T2, startedAt: T0, sections: ["One", "Two", "Three"], lessons: 6,
        completedOn: dayKey(new Date(T2)), startedOn: dayKey(new Date(T0)) },
    });
    expect(publicCertificateRow(cert, fixture).data.startedAt).toBe(T2);
  });
});

describe("pull cursor", () => {
  it("starts two minutes before the stored cursor, or from the beginning", () => {
    expect(pullSince("2026-12-05T01:56:24.676123+00:00")).toBe("2026-12-05T01:54:24.676Z");
    expect(pullSince("2026-12-05T00:01:00+00:00")).toBe("2026-12-04T23:59:00.000Z");
    expect(pullSince(null)).toBeNull();
    expect(pullSince("garbage")).toBeNull();
  });
  it("builds a quoted keyset filter on (synced_at, kind, key)", () => {
    expect(keysetAfter({ synced_at: "2026-12-05T01:56:24.676+00:00", kind: "note", key: 'c/a/"x",y' })).toBe(
      'synced_at.gt."2026-12-05T01:56:24.676+00:00",' +
      'and(synced_at.eq."2026-12-05T01:56:24.676+00:00",kind.gt."note"),' +
      'and(synced_at.eq."2026-12-05T01:56:24.676+00:00",kind.eq."note",key.gt."c/a/\\"x\\",y")',
    );
  });
});

describe("backoff and chunking", () => {
  it("doubles from 2s and caps at 60s", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 20].map(backoffDelay)).toEqual([2000, 4000, 8000, 16000, 32000, 60000, 60000, 60000]);
  });
  it("chunks into fixed-size pieces", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 500)).toEqual([]);
  });
});

describe("parsePublicCertificate", () => {
  const good = { courseId: "demo", courseTitle: "Demo", code: "DM", recipientName: "Sam Rivers", completedAt: T2, startedAt: T0, sections: ["One"], lessons: 6, completedOn: "2026-01-02", serial: 2 };
  it("accepts a well-formed RPC row and keeps the serial", () => {
    expect(parsePublicCertificate(good)).toMatchObject({ recipientName: "Sam Rivers", lessons: 6, serial: 2, completedOn: "2026-01-02" });
    expect(parsePublicCertificate({ ...good, serial: undefined, completedOn: "yesterday" })).toMatchObject({ serial: undefined, completedOn: undefined });
  });
  it("rejects null, arrays, missing fields and wrong types instead of crashing", () => {
    for (const bad of [null, undefined, "x", 3, [], {}, { ...good, recipientName: "" }, { ...good, sections: "One" }, { ...good, sections: [1] }, { ...good, lessons: "6" }, { ...good, completedAt: undefined }]) {
      expect(parsePublicCertificate(bad)).toBeNull();
    }
  });
  it("never passes through a user id", () => {
    expect(Object.keys(parsePublicCertificate({ ...good, user_id: "u1" })!)).not.toContain("user_id");
  });
});
