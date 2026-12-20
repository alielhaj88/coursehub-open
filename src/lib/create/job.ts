"use client";
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import { del, get, set } from "idb-keyval";
import { postAi, type AiError } from "@/lib/ai/client";
import { importCourse, privateStore, refreshDeviceCourses } from "@/lib/private/store";
import { saveDeviceCourse } from "@/lib/private/device";
import { parseCourseRow } from "@/lib/private/row";
import type { LessonFrontmatter } from "@/lib/content/schema";
import { plannedLessons, type Brief, type Outline, type Ticket } from "./spec";

/*
 * The course being written, in the browser. The writers are separate requests (one per lesson), so the
 * browser is the conductor: it runs a few at a time, retries what fails, waits out busy spells, then has the
 * server seal the result and saves the course: to the account when signed in, else to this device.
 *
 * The job is kept in IndexedDB after every change, so a reload, a closed tab or a crash loses nothing:
 * it picks up where it stopped the next time the app opens. Moving around the app doesn't stop it.
 */

export type LessonState = "queued" | "writing" | "done" | "failed";
export type Piece = { lesson: { fm: LessonFrontmatter; body: string }; lsig: string };
export type JobLesson = { state: LessonState; attempts: number; error?: string; piece?: Piece; at?: number };
export type JobStatus = "writing" | "paused" | "attention" | "saving" | "done" | "failed";
export type Job = {
  id: string; createdAt: string; tier: "claude" | "gemini";
  brief: Brief; outline: Outline; ticket: Ticket; tsig: string;
  lessons: Record<string, JobLesson>;
  status: JobStatus;
  /** why it's paused or failed, in words for the person */
  note?: string;
  courseId?: string;
  /** set when the job was started on this page view: the build screen shows the finish moment */
  seen?: boolean;
};

const KEY = "coursehub:create-job";
type S = { job: Job | null; loaded: boolean };
export const jobStore = createStore<S>(() => ({ job: null, loaded: false }));
export const useJob = <T,>(sel: (s: S) => T) => useStore(jobStore, sel);

const persist = (job: Job | null) => { void (job ? set(KEY, job) : del(KEY)).catch(() => { /* private mode: the job only lives in this tab */ }); };
function update(fn: (j: Job) => Job | null) {
  const cur = jobStore.getState().job;
  if (!cur) return;
  const next = fn(cur);
  jobStore.setState({ job: next });
  persist(next);
}
const setLesson = (id: string, patch: Partial<JobLesson>) => update(j => ({ ...j, lessons: { ...j.lessons, [id]: { ...j.lessons[id], ...patch } } }));

/* ---------------- the conductor ---------------- */

let running = false;
const inflight = new Map<string, AbortController>();
const waitUntil = new Map<string, number>();
let onDone: ((title: string, courseId: string) => void) | null = null;

/** Called once from the app shell: loads a job left from before and resumes it. */
export async function startJobs(notify: (title: string, courseId: string) => void): Promise<void> {
  onDone = notify;
  if (jobStore.getState().loaded) return;
  let job: Job | null = null;
  try { job = (await get<Job>(KEY)) ?? null; } catch { /* no IndexedDB */ }
  if (job) {
    // anything that was being written when the page went away starts again
    for (const l of Object.values(job.lessons)) if (l.state === "writing") l.state = "queued";
    if (job.status === "saving") job.status = "writing";
  }
  jobStore.setState({ job, loaded: true });
  if (job?.status === "writing") pump();
  window.addEventListener("online", () => { const j = jobStore.getState().job; if (j?.status === "paused" && j.note === OFFLINE) resume(); });
}

/** Begins writing an approved outline. */
export function beginJob(init: { brief: Brief; outline: Outline; ticket: Ticket; tsig: string; tier: "claude" | "gemini" }) {
  for (const c of inflight.values()) c.abort();
  inflight.clear(); waitUntil.clear();
  const lessons: Record<string, JobLesson> = {};
  for (const l of plannedLessons(init.outline)) lessons[l.id] = { state: "queued", attempts: 0 };
  const job: Job = { id: init.ticket.job, createdAt: new Date().toISOString(), ...init, lessons, status: "writing", seen: true };
  jobStore.setState({ job });
  persist(job);
  pump();
}

export function cancelJob() {
  for (const c of inflight.values()) c.abort();
  inflight.clear(); waitUntil.clear();
  jobStore.setState({ job: null });
  persist(null);
}

/** Forgets a finished job (after its course was opened). */
export const clearJob = () => { jobStore.setState({ job: null }); persist(null); };

export function resume() {
  update(j => ({ ...j, status: "writing", note: undefined, lessons: Object.fromEntries(Object.entries(j.lessons).map(([k, l]) => [k, l.state === "failed" ? { ...l, state: "queued", attempts: 0, error: undefined } : l])) }));
  pump();
}

/** Seals and saves what was written, leaving out the lessons that failed. */
export function finishWithout() { void finish(); }

const OFFLINE = "You’re offline. Writing carries on when you’re back online.";
const concurrency = (j: Job) => (j.tier === "claude" ? 6 : 3);
const MAX_ATTEMPTS = 4;

function pump() {
  if (running) return;
  running = true;
  queueMicrotask(() => { running = false; tick(); });
}

function tick() {
  const j = jobStore.getState().job;
  if (!j || j.status !== "writing") return;
  const order = plannedLessons(j.outline).map(l => l.id);
  const now = Date.now();
  const busy = order.filter(id => j.lessons[id]?.state === "writing").length;
  let free = concurrency(j) - busy;
  let soonest = Infinity;
  for (const id of order) {
    if (free <= 0) break;
    const l = j.lessons[id];
    if (l?.state !== "queued") continue;
    const at = waitUntil.get(id) ?? 0;
    if (at > now) { soonest = Math.min(soonest, at); continue; }
    free--;
    void write(id);
  }
  if (soonest < Infinity) setTimeout(pump, soonest - now + 50);
  const after = jobStore.getState().job!;
  const states = Object.values(after.lessons).map(l => l.state);
  if (states.every(s => s === "done")) void finish();
  else if (!states.some(s => s === "queued" || s === "writing")) update(x => ({ ...x, status: "attention" }));
}

function pause(note: string) {
  for (const c of inflight.values()) c.abort();
  inflight.clear();
  update(j => ({ ...j, status: "paused", note, lessons: Object.fromEntries(Object.entries(j.lessons).map(([k, l]) => [k, l.state === "writing" ? { ...l, state: "queued" } : l])) }));
}

const PAUSE_CODES: Record<string, string> = {
  "daily-limit": "You’ve reached today’s free allowance for writing lessons. The rest of this course carries on tomorrow, right where it stopped.",
  "daily-limit-all": "The free AI allowance for everyone is used up for today. The rest of this course carries on tomorrow, right where it stopped.",
  "job-limit": "This course has used its share of retries. Retry the lessons left, or finish without them.",
  "tier-changed": "You signed in or out since this course started. Sign back in as before to carry on, or start the course again.",
};

async function write(id: string) {
  const j = jobStore.getState().job;
  if (!j) return;
  const ctrl = new AbortController();
  inflight.set(id, ctrl);
  setLesson(id, { state: "writing", at: Date.now() });
  const r = await postAi<Piece & { model: string }>("/api/create/lesson", { ticket: j.ticket, tsig: j.tsig, outline: j.outline, lessonId: id }, ctrl.signal);
  inflight.delete(id);
  const now = jobStore.getState().job;
  if (!now || now.id !== j.id || ctrl.signal.aborted) return;
  if (r.ok) { setLesson(id, { state: "done", piece: { lesson: r.data.lesson, lsig: r.data.lsig }, error: undefined }); pump(); return; }
  handle(id, r.error);
}

function handle(id: string, e: AiError) {
  const l = jobStore.getState().job!.lessons[id];
  const code = e.code ?? "";
  if (e.status === 0) {
    if (typeof navigator !== "undefined" && navigator.onLine === false) { pause(OFFLINE); return; }
    // a dropped connection or a function that ran out of time: try again shortly
  }
  if (PAUSE_CODES[code]) { pause(PAUSE_CODES[code]); return; }
  if (code === "expired" || code === "bad-ticket") { update(j => ({ ...j, status: "failed", note: "This course’s writing pass has expired. Start it again from your answers." })); return; }
  if (e.status === 429 || code === "busy" || code === "rate-limited") {
    // busy is no one's fault: wait and try again without counting it
    waitUntil.set(id, Date.now() + 12_000 + Math.random() * 12_000);
    setLesson(id, { state: "queued" });
    pump();
    return;
  }
  const attempts = l.attempts + 1;
  if (attempts >= MAX_ATTEMPTS || code === "refused" || e.status === 404) {
    setLesson(id, { state: "failed", attempts, error: code === "refused" ? "The AI declined to write this lesson." : "This lesson didn’t come out right after several tries." });
  } else {
    waitUntil.set(id, Date.now() + 3000 * attempts);
    setLesson(id, { state: "queued", attempts });
  }
  pump();
}

async function finish() {
  const j = jobStore.getState().job;
  if (!j || j.status === "saving" || j.status === "done") return;
  update(x => ({ ...x, status: "saving", note: undefined }));
  const pieces = plannedLessons(j.outline).map(l => j.lessons[l.id]?.piece).filter((p): p is Piece => !!p);
  if (!pieces.length) { update(x => ({ ...x, status: "attention" })); return; }
  const r = await postAi<{ course: { meta: Record<string, unknown>; bodies: Record<string, string> }; hashes: Record<string, string>; sig: string }>("/api/create/seal", { ticket: j.ticket, tsig: j.tsig, outline: j.outline, lessons: pieces });
  if (!r.ok) { update(x => ({ ...x, status: "attention", note: "The finished course couldn’t be put together just now. Try again." })); return; }
  const { course, hashes, sig } = r.data;
  let courseId: string;
  if (privateStore.getState().userId) {
    const parsed = parseCourseRow(course, true);
    if (!parsed) { update(x => ({ ...x, status: "attention", note: "The finished course didn’t pass its last check." })); return; }
    const out = await importCourse(parsed);
    if (!out.ok) { update(x => ({ ...x, status: "attention", note: out.message })); return; }
    courseId = out.id;
  } else {
    const out = saveDeviceCourse({ meta: course.meta, bodies: course.bodies, hashes, sig });
    if (!out.ok) { update(x => ({ ...x, status: "attention", note: out.message })); return; }
    refreshDeviceCourses();
    courseId = out.id;
  }
  update(x => ({ ...x, status: "done", courseId }));
  onDone?.(j.outline.title, courseId);
}

/** Counts for the progress screens. */
export function progressOf(j: Job) {
  const ls = Object.values(j.lessons);
  const done = ls.filter(l => l.state === "done").length;
  return { done, total: ls.length, failed: ls.filter(l => l.state === "failed").length, writing: ls.filter(l => l.state === "writing").length };
}
