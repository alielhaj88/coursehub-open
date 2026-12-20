import { createStore, type StoreApi } from "zustand/vanilla";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";
import type { CourseMeta } from "@/lib/content/schema";
import { deriveCourse } from "@/lib/domain/derive";
import { blocker } from "@/lib/domain/rule";
import { milestoneEvents, milestoneKey, type Milestone } from "@/lib/domain/milestones";
import { credentialId, privateCredentialId } from "@/lib/domain/credential";
import { lessonKey, type Records, type Kind, type Completion, type Note, type CourseOverride, type ExerciseWork, type Attempt, type Review, type GenItem, type ChatMessage } from "./types";
import { capAnswer } from "@/lib/practice/attempts";

const now = () => new Date().toISOString();
export const emptyRecords = (): Records => ({ completion: {}, note: {}, override: {}, certificate: {}, work: {}, profile: {}, attempt: {}, review: {}, saved: {}, item: {}, chat: {} });
const empty = emptyRecords;
const KINDS = Object.keys(empty()) as Kind[];

/** Persisted state from an older build (or a partial write) may lack buckets: fill every one so selectors
    like `records.profile.me` never read through undefined. */
export function withAllBuckets(records: Partial<Records> | null | undefined): Records {
  const out = empty();
  if (records && typeof records === "object") {
    for (const k of KINDS) {
      const b = (records as Record<string, unknown>)[k];
      if (b && typeof b === "object" && !Array.isArray(b)) (out as Record<Kind, unknown>)[k] = b;
    }
  }
  return out;
}
/** Nobody's name until they enter it: a visitor's certificate must never carry the owner's. */
export const DEFAULT_NAME = "";

export type StoreState = {
  records: Records;
  /** keys changed locally since last successful push: "kind|key" */
  dirty: string[];
  lastPulledAt: string | null;
  complete: (course: CourseMeta, lessonId: string, rating?: Completion["rating"]) => Milestone[];
  uncomplete: (courseId: string, lessonId: string) => void;
  setRating: (courseId: string, lessonId: string, rating: Completion["rating"]) => void;
  saveNote: (n: { id?: string; courseId: string; lessonId: string; body: string }) => string;
  deleteNote: (id: string) => void;
  setReward: (courseId: string, reward: string, why?: string) => void;
  claimReward: (courseId: string, claimed: boolean) => void;
  setLessonOrder: (courseId: string, sectionId: string, order: string[] | null) => void;
  /** hide a course from the library (or bring it back) */
  setArchived: (courseId: string, archived: boolean) => void;
  saveWork: (courseId: string, lessonId: string, patch: Partial<Pick<ExerciseWork, "text" | "photos" | "steps" | "rating" | "passed" | "commits">>) => void;
  setRecipientName: (name: string) => void;
  /** record one answer; returns the stored attempt */
  logAttempt: (a: Omit<Attempt, "id" | "at" | "updatedAt">) => Attempt;
  /** write an item's review schedule (null removes it from the queue) */
  putReview: (courseId: string, itemId: string, r: Omit<Review, "courseId" | "itemId" | "updatedAt"> | null) => void;
  /** save a lesson component's state under courseId/lessonId/part */
  saveState: (courseId: string, lessonId: string, part: string, data: Record<string, unknown>) => void;
  /** keep a generated question so it can come back in review */
  putItem: (item: Omit<GenItem, "updatedAt">) => void;
  /** save a tutor chat (created on its first message); returns its key */
  saveChat: (c: { key?: string; courseId: string; lessonId: string; messages: ChatMessage[] }) => string;
  /** turn a private course certificate's public link on or off */
  setPublicLink: (courseId: string, on: boolean) => void;
  /** merge remote rows (sync) without marking them dirty */
  applyRemote: (rows: { kind: Kind; key: string; data: Records[Kind][string] }[], pulledAt: string) => void;
  /** Clear dirty keys ("kind|key") after a push, but only where the record still has the pushed updatedAt. */
  markClean: (entries: { key: string; updatedAt: string }[]) => void;
};

/** Plain helper (not state): a selector returning a new Set each call would loop zustand. */
export const completedLessons = (records: Records, courseId: string) =>
  new Set(Object.values(records.completion).filter(c => c.courseId === courseId && !c.deleted).map(c => c.lessonId));

/**
 * A record's next updatedAt: max(t, prev + 1ms). Strictly increasing per record, so two edits
 * in the same millisecond (or after a clock step back) still order under last-write-wins.
 */
export function nextStamp(t: string, prev?: string): string {
  const p = prev ? Date.parse(prev) : NaN;
  return Number.isNaN(p) || Date.parse(t) > p ? t : new Date(p + 1).toISOString();
}

type Set_ = StoreApi<StoreState>["setState"];
type Get_ = StoreApi<StoreState>["getState"];

/** Past this many attempts on the device, old ones drop their answer text locally (the synced copy keeps it). */
export const TRIM_AFTER = 3000;
const TRIM_AGE_MS = 60 * 86_400_000;
function trimOldAnswers(set: Set_, get: Get_) {
  const all = get().records.attempt;
  const keys = Object.keys(all);
  if (keys.length <= TRIM_AFTER || keys.length % 100 !== 0) return;
  const cutoff = new Date(Date.now() - TRIM_AGE_MS).toISOString();
  let changed = false;
  const next = { ...all };
  for (const k of keys) {
    const a = next[k];
    if (a.at < cutoff && (a.answer !== undefined || a.note !== undefined)) {
      const { answer: _a, note: _n, ...rest } = a; void _a; void _n;
      next[k] = rest; changed = true;
    }
  }
  if (changed) set(s => ({ records: { ...s.records, attempt: next } }));
}

/** A chat keeps its newest messages, each capped, so one long chat can't fill the device or the sync. */
export const CHAT_MAX_MESSAGES = 60;
export const CHAT_MAX_CHARS = 8000;
export function capChat(messages: ChatMessage[]): ChatMessage[] {
  return messages
    .filter(m => m.content.trim())
    .slice(-CHAT_MAX_MESSAGES)
    .map(m => ({ role: m.role, content: m.content.length > CHAT_MAX_CHARS ? `${m.content.slice(0, CHAT_MAX_CHARS)}…` : m.content }));
}

/** `storage` is omitted on the server, so SSR never touches localStorage. */
export function createCourseStore(storage?: () => StateStorage) {
  const init = (set: Set_, get: Get_): StoreState => {
    const put = <K extends Kind>(kind: K, key: string, value: Records[K][string]) =>
      set(s => {
        const v = { ...value, updatedAt: nextStamp(value.updatedAt, s.records[kind][key]?.updatedAt) };
        return { records: { ...s.records, [kind]: { ...s.records[kind], [key]: v } }, dirty: [...new Set([...s.dirty, `${kind}|${key}`])] };
      });
    const override = (courseId: string): CourseOverride => get().records.override[courseId] ?? { courseId, updatedAt: now() };
    const completedSet = (courseId: string) => completedLessons(get().records, courseId);
    return {
      records: empty(), dirty: [], lastPulledAt: null,
      complete(course, lessonId, rating) {
        const existing = get().records.completion[lessonKey(course.id, lessonId)];
        if (existing && !existing.deleted) {
          if (rating) get().setRating(course.id, lessonId, rating);
          return [];
        }
        if (blocker(course, lessonId, get().records.work[lessonKey(course.id, lessonId)])) return [];
        const ov = override(course.id);
        const before = deriveCourse(course, completedSet(course.id), ov.lessonOrder);
        const t = now();
        put("completion", lessonKey(course.id, lessonId), { courseId: course.id, lessonId, completedAt: t, updatedAt: t, rating });
        const after = deriveCourse(course, completedSet(course.id), ov.lessonOrder);
        const celebrated = new Set(ov.celebrated ?? []);
        const events = milestoneEvents(before, after, celebrated);
        if (events.length || !ov.startedAt) {
          const next: CourseOverride = { ...ov, updatedAt: t, startedAt: ov.startedAt ?? t, celebrated: [...celebrated, ...events.map(milestoneKey)] };
          put("override", course.id, next);
        }
        const cert = get().records.certificate[course.id];
        if (after.complete && (!cert || cert.deleted)) {
          const name = get().records.profile.me?.recipientName ?? DEFAULT_NAME;
          put("certificate", course.id, { courseId: course.id, credentialId: cert?.credentialId ?? (course.private ? privateCredentialId(course.code, t) : credentialId(course.code, course.id, t)), recipientName: name, completedAt: cert?.completedAt ?? t, issuedAt: t, updatedAt: t, publicLink: cert?.publicLink });
        }
        return events;
      },
      uncomplete(courseId, lessonId) {
        const k = lessonKey(courseId, lessonId); const c = get().records.completion[k]; if (!c) return;
        put("completion", k, { ...c, deleted: true, updatedAt: now() });
      },
      setRating(courseId, lessonId, rating) {
        const k = lessonKey(courseId, lessonId); const c = get().records.completion[k]; if (!c || c.deleted) return;
        put("completion", k, { ...c, rating, updatedAt: now() });
      },
      saveNote({ id, courseId, lessonId, body }) {
        const t = now(); const nid = id ?? `${courseId}/${lessonId}/${crypto.randomUUID()}`;
        const prev = get().records.note[nid] as Note | undefined;
        put("note", nid, { id: nid, courseId, lessonId, body, createdAt: prev?.createdAt ?? t, updatedAt: t });
        return nid;
      },
      deleteNote(id) { const n = get().records.note[id]; if (n) put("note", id, { ...n, deleted: true, updatedAt: now() }); },
      setReward(courseId, reward, why) { const t = now(); put("override", courseId, { ...override(courseId), reward, rewardWhy: why, rewardSetAt: t, updatedAt: t }); },
      claimReward(courseId, claimed) { put("override", courseId, { ...override(courseId), rewardClaimedAt: claimed ? now() : null, updatedAt: now() }); },
      setArchived(courseId, archived) { const t = now(); put("override", courseId, { ...override(courseId), archivedAt: archived ? t : null, updatedAt: t }); },
      setLessonOrder(courseId, sectionId, order) {
        const ov = override(courseId); const lessonOrder = { ...(ov.lessonOrder ?? {}) };
        if (order) lessonOrder[sectionId] = order; else delete lessonOrder[sectionId];
        put("override", courseId, { ...ov, lessonOrder, updatedAt: now() });
      },
      saveWork(courseId, lessonId, patch) {
        const k = lessonKey(courseId, lessonId); const prev = get().records.work[k] ?? { courseId, lessonId, text: "", photos: [], steps: [], updatedAt: now() };
        put("work", k, { ...prev, ...patch, updatedAt: now() });
      },
      logAttempt(a) {
        const t = now();
        const id = `a-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
        const rec: Attempt = { ...a, answer: capAnswer(a.answer), note: capAnswer(a.note), id, at: t, updatedAt: t };
        if (rec.answer === undefined) delete rec.answer;
        if (rec.note === undefined) delete rec.note;
        put("attempt", id, rec);
        trimOldAnswers(set, get);
        return get().records.attempt[id];
      },
      putReview(courseId, itemId, r) {
        const k = `${courseId}/${itemId}`; const prev = get().records.review[k];
        if (!r) { if (prev) put("review", k, { ...prev, deleted: true, updatedAt: now() }); return; }
        put("review", k, { ...r, courseId, itemId, updatedAt: now() });
      },
      saveState(courseId, lessonId, part, data) {
        put("saved", `${courseId}/${lessonId}/${part}`, { courseId, lessonId, part, data, updatedAt: now() });
      },
      saveChat({ key, courseId, lessonId, messages }) {
        const t = now();
        const k = key ?? `${courseId}/${lessonId}/${t.replace(/\D/g, "").slice(0, 14)}${Math.random().toString(36).slice(2, 6)}`;
        const prev = get().records.chat[k];
        put("chat", k, { id: k.slice(courseId.length + lessonId.length + 2), courseId, lessonId, messages: capChat(messages), createdAt: prev?.createdAt ?? t, updatedAt: t });
        return k;
      },
      putItem(item) { put("item", `${item.courseId}/${item.id}`, { ...item, updatedAt: now() }); },
      setPublicLink(courseId, on) {
        const c = get().records.certificate[courseId]; if (!c || c.deleted) return;
        put("certificate", courseId, { ...c, publicLink: on, updatedAt: now() });
      },
      setRecipientName(name) {
        put("profile", "me", { recipientName: name, updatedAt: now() });
        // certificates earned before a name was set take it; ones issued with a name keep theirs
        const t = now();
        for (const c of Object.values(get().records.certificate)) {
          if (!c.deleted && !c.recipientName.trim() && name.trim()) put("certificate", c.courseId, { ...c, recipientName: name, updatedAt: t });
        }
      },
      applyRemote(rows, pulledAt) {
        set(s => {
          const records: Records = { ...s.records };
          // rows are heterogeneous by kind; the sync layer guarantees data matches kind
          const bucket = records as unknown as Record<Kind, Record<string, { updatedAt: string }>>;
          let dirty = s.dirty;
          for (const { kind, key, data } of rows) {
            if (!KINDS.includes(kind)) continue; // a kind this build doesn't know: leave it for newer clients
            const local = bucket[kind]?.[key];
            const dk = `${kind}|${key}`;
            const wins = !local || local.updatedAt < data.updatedAt || (local.updatedAt === data.updatedAt && !dirty.includes(dk));
            if (!wins) continue;
            bucket[kind] = { ...(bucket[kind] ?? {}), [key]: data };
            if (dirty.includes(dk)) dirty = dirty.filter(k => k !== dk);
          }
          return { records, dirty, lastPulledAt: pulledAt };
        });
      },
      markClean(entries) {
        set(s => {
          const bucket = s.records as unknown as Record<string, Record<string, { updatedAt: string }>>;
          const pushed = new Map(entries.map(e => [e.key, e.updatedAt]));
          return {
            dirty: s.dirty.filter(dk => {
              const [kind, ...rest] = dk.split("|");
              const rec = bucket[kind]?.[rest.join("|")];
              if (!rec) return false; // record no longer exists: nothing left to push
              const at = pushed.get(dk);
              return at === undefined || rec.updatedAt !== at;
            }),
          };
        });
      },
    };
  };
  if (!storage) return createStore<StoreState>()((set, get) => init(set, get));
  return createStore<StoreState>()(persist((set, get) => init(set, get), {
    name: "coursehub:v1", storage: createJSONStorage(storage),
    partialize: s => ({ records: s.records, dirty: s.dirty, lastPulledAt: s.lastPulledAt }) as StoreState,
    merge: (persisted, current) => {
      const p = (persisted ?? {}) as Partial<Pick<StoreState, "records" | "dirty" | "lastPulledAt">>;
      return {
        ...current,
        records: withAllBuckets(p.records),
        dirty: Array.isArray(p.dirty) ? p.dirty : [],
        lastPulledAt: typeof p.lastPulledAt === "string" ? p.lastPulledAt : null,
      };
    },
  }));
}
