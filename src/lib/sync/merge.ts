import type { CourseMeta } from "@/lib/content/schema";
import { dayKey } from "@/lib/domain/format";
import type { Certificate, CourseOverride, Kind, Records } from "@/lib/store/types";

/** Pure helpers for the sync engine: no network, no store, no clock. */

type Data = Records[Kind][string];
export type Row = { kind: Kind; key: string; data: Data; updated_at: string; deleted: boolean };
/** A row as selected from `records` during a pull. */
export type RemoteRow = { kind: string; key: string; data: unknown; synced_at: string };

export const KINDS: readonly Kind[] = ["completion", "note", "override", "certificate", "work", "profile", "attempt", "review", "saved", "item", "chat"];
const isKind = (k: string): k is Kind => (KINDS as readonly string[]).includes(k);

const split = (dirtyKey: string) => {
  const i = dirtyKey.indexOf("|");
  return { kind: dirtyKey.slice(0, i) as Kind, key: dirtyKey.slice(i + 1) };
};

/** Dirty "kind|key" entries to upsert rows. Keys whose record no longer exists are skipped. */
export function rowsToPush(records: Records, dirty: string[]): Row[] {
  const out: Row[] = [];
  for (const d of dirty) {
    const { kind, key } = split(d);
    const data = (records[kind] as Record<string, Data> | undefined)?.[key];
    if (!data) continue;
    out.push({ kind, key, data, updated_at: data.updatedAt, deleted: !!data.deleted });
  }
  return out;
}

/**
 * The (dirty key, pushed updatedAt) pairs to hand to `markClean` after a successful upsert.
 * The store only clears a key whose record still has that `updatedAt`, so edits made
 * while the push was in flight stay dirty.
 */
export const cleanPairs = (pushed: Row[]) => pushed.map(r => ({ key: `${r.kind}|${r.key}`, updatedAt: r.updated_at }));

/** How far before the stored cursor a pull starts. Re-applying a row is harmless under last-write-wins. */
export const PULL_OVERLAP_MS = 2 * 60_000;

/**
 * Lower bound (inclusive) of the next pull: the cursor minus the overlap, so a row whose
 * transaction committed after a later-stamped one was pulled is still picked up.
 * Null (or an unparseable cursor) means pull everything.
 */
export function pullSince(lastPulledAt: string | null): string | null {
  const t = lastPulledAt ? Date.parse(lastPulledAt) : NaN;
  return Number.isNaN(t) ? null : new Date(t - PULL_OVERLAP_MS).toISOString();
}

/** A PostgREST filter value, double-quoted so reserved characters (`,.:()`) in timestamps and keys are literal. */
const quote = (v: string) => `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

/**
 * Keyset condition for the page after `last`, in the pull order (synced_at, kind, key),
 * as a PostgREST `or` filter body.
 */
export function keysetAfter(last: Pick<RemoteRow, "synced_at" | "kind" | "key">): string {
  const t = quote(last.synced_at), k = quote(last.kind), key = quote(last.key);
  return `synced_at.gt.${t},and(synced_at.eq.${t},kind.gt.${k}),and(synced_at.eq.${t},kind.eq.${k},key.gt.${key})`;
}

/**
 * Pulled rows to the store's `applyRemote` input. `data` carries the client's own
 * `updatedAt` string and `deleted` tombstone, so last-write-wins compares like with like.
 * Malformed rows are dropped.
 */
export function remoteToLocal(rows: RemoteRow[]): { kind: Kind; key: string; data: Data }[] {
  const out: { kind: Kind; key: string; data: Data }[] = [];
  for (const r of rows) {
    const d = r.data as Partial<Data> | null;
    if (!isKind(r.kind) || !d || typeof d !== "object" || typeof d.updatedAt !== "string") continue;
    out.push({ kind: r.kind, key: r.key, data: d as Data });
  }
  return out;
}

/** What the public /c/[credentialId] page shows. Only names, course, dates and section titles. */
export type PublicCertificate = {
  courseId: string; courseTitle: string; code: string; recipientName: string;
  completedAt: string; startedAt: string; sections: string[]; lessons: number;
  /** The completer's calendar days ("YYYY-MM-DD" in their timezone), so the public page shows the dates they saw
      whatever the server's timezone. Missing on rows published before they were added. */
  completedOn?: string; startedOn?: string;
  /** private courses only: the public page has no copy of the course, so these let it draw the sheet */
  subtitle?: string; sectionSizes?: number[];
};

/** Validates what get_public_certificate() returned, so a malformed row can't crash the public page. Null when unusable. */
export function parsePublicCertificate(raw: unknown): (PublicCertificate & { serial?: number }) | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as Record<string, unknown>;
  const str = (k: string) => typeof d[k] === "string" && (d[k] as string).length > 0;
  if (!["courseId", "courseTitle", "code", "recipientName", "completedAt", "startedAt"].every(str)) return null;
  if (!Array.isArray(d.sections) || !d.sections.every(x => typeof x === "string")) return null;
  if (typeof d.lessons !== "number" || !Number.isFinite(d.lessons)) return null;
  const day = (k: string) => (typeof d[k] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d[k] as string) ? (d[k] as string) : undefined);
  const serial = typeof d.serial === "number" && Number.isFinite(d.serial) && d.serial > 0 ? d.serial : undefined;
  const subtitle = typeof d.subtitle === "string" ? d.subtitle : undefined;
  const sizes = d.sectionSizes, count = (x: unknown) => Number.isInteger(x) && (x as number) > 0 && (x as number) <= 200;
  const sectionSizes = Array.isArray(sizes) && sizes.length > 0 && sizes.length <= 60 && sizes.length === (d.sections as unknown[]).length && sizes.every(count) ? (sizes as number[]) : undefined;
  return {
    courseId: d.courseId as string, courseTitle: d.courseTitle as string, code: d.code as string, recipientName: d.recipientName as string,
    completedAt: d.completedAt as string, startedAt: d.startedAt as string, sections: d.sections as string[], lessons: d.lessons,
    completedOn: day("completedOn"), startedOn: day("startedOn"), serial, subtitle, sectionSizes,
  };
}

/** A stand-in course with the right shape (no lesson content) for drawing a private course's public sheet. */
export function publicCourseMeta(c: PublicCertificate): CourseMeta | null {
  if (!c.sectionSizes) return null;
  return {
    id: c.courseId, title: c.courseTitle, subtitle: c.subtitle ?? "", code: c.code, reward: { title: "" },
    sections: c.sectionSizes.map((n, i) => ({
      id: `s${i}`, title: c.sections[i],
      lessons: Array.from({ length: n }, (_, j) => ({ id: `s${i}-${j}`, title: "", type: "reading" as const, source: { name: "" }, sectionId: `s${i}` })),
    })),
  };
}

/** What sync does with a certificate's public copy. `hold`: leave the server as it is. */
export function certAction(cert: Certificate, course: CourseMeta | undefined): "publish" | "remove" | "hold" {
  if (cert.publicLink === false) return "remove";
  // A certificate without a name isn't published yet: the public page would only call it unverifiable.
  if (cert.deleted || !course || !cert.recipientName?.trim()) return "hold";
  return course.private && !cert.publicLink ? "hold" : "publish";
}

export function publicCertificateRow(cert: Certificate, course: CourseMeta, override?: CourseOverride): { credential_id: string; data: PublicCertificate } {
  return {
    credential_id: cert.credentialId,
    data: {
      courseId: course.id, courseTitle: course.title, code: course.code, recipientName: cert.recipientName,
      completedAt: cert.completedAt, startedAt: override?.startedAt ?? cert.completedAt,
      completedOn: dayKey(new Date(cert.completedAt)), startedOn: dayKey(new Date(override?.startedAt ?? cert.completedAt)),
      sections: course.sections.map(s => s.title),
      lessons: course.sections.reduce((n, s) => n + s.lessons.length, 0),
      ...(course.private ? { subtitle: course.subtitle, sectionSizes: course.sections.map(s => s.lessons.length) } : {}),
    },
  };
}

/** 42P01: undefined_table from Postgres. PGRST205: PostgREST cannot find the table in its schema cache (what Supabase returns). */
export const isMissingTable = (e: { code?: string } | null | undefined) => !!e && (e.code === "42P01" || e.code === "PGRST205");

/** Retry delay after `failures` consecutive failures: 2s, 4s, 8s … capped at 60s. */
export const backoffDelay = (failures: number) => Math.min(2000 * 2 ** Math.max(0, failures - 1), 60_000);

/** Consecutive failures after which the status reads as the paused-database state. */
export const PAUSED_AFTER = 3;

/** Split into chunks of `size` (upserts go out 500 rows at a time). */
export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
