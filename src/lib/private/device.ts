"use client";
import { parseCourseRow, type PrivateCourse } from "./row";

/*
 * Courses created in the app by someone who isn't signed in. They live on this device only (localStorage),
 * exactly as the server sealed them: the metadata, every lesson body, the hash of each body and the server's
 * signature. The AI routes (tutor, grading, Teach me) read a device course only when it comes with that
 * signature, so a page can't put its own text in front of the AI.
 */

export const DEVICE_KEY = "coursehub:device-courses";
/** About 12 full courses fit comfortably in a browser's local storage. */
export const DEVICE_MAX = 12;

export type Sealed = { meta: Record<string, unknown>; bodies: Record<string, string>; hashes: Record<string, string>; sig: string; createdAt: string };
export type DeviceCourse = PrivateCourse & { sealed: Sealed };

function readAll(): Sealed[] {
  try {
    const raw = JSON.parse(localStorage.getItem(DEVICE_KEY) ?? "[]") as unknown;
    return Array.isArray(raw) ? raw.filter((s): s is Sealed => !!s && typeof s === "object" && typeof (s as Sealed).sig === "string" && !!(s as Sealed).meta) : [];
  } catch { return []; }
}

/** The device's courses, parsed like imported ones (plain Markdown, web links only). */
export function deviceCourses(): DeviceCourse[] {
  return readAll().flatMap(s => {
    const c = parseCourseRow({ meta: s.meta, bodies: s.bodies }, true);
    return c ? [{ ...c, sealed: s }] : [];
  });
}

export type SaveOutcome = { ok: true; id: string } | { ok: false; message: string };

/** Keeps a sealed course on this device. */
export function saveDeviceCourse(s: Omit<Sealed, "createdAt">): SaveOutcome {
  const all = readAll();
  const id = String(s.meta.id ?? "");
  if (!id || !parseCourseRow({ meta: s.meta, bodies: s.bodies }, true)) return { ok: false, message: "The course didn’t pass its final check." };
  const next = [...all.filter(x => x.meta.id !== id), { ...s, createdAt: new Date().toISOString() }];
  if (next.length > DEVICE_MAX) return { ok: false, message: `This device holds up to ${DEVICE_MAX} created courses. Delete one from its course page first.` };
  try { localStorage.setItem(DEVICE_KEY, JSON.stringify(next)); }
  catch { return { ok: false, message: "This browser is out of storage for courses. Delete a course you made, then try again." }; }
  return { ok: true, id };
}

export function deleteDeviceCourse(id: string): boolean {
  const all = readAll(), next = all.filter(x => x.meta.id !== id);
  if (next.length === all.length) return false;
  try { localStorage.setItem(DEVICE_KEY, JSON.stringify(next)); return true; } catch { return false; }
}

/**
 * What the AI routes need to read a device course: its sealed metadata and hashes, plus the bodies asked for
 * (`"all"`, a list of lesson ids, or none). Undefined for any other course.
 */
export function localPayload(courseId: string, bodies: "all" | string[] = []): { meta: Record<string, unknown>; hashes: Record<string, string>; sig: string; bodies: Record<string, string> } | undefined {
  const s = readAll().find(x => x.meta.id === courseId);
  if (!s) return undefined;
  const ids = bodies === "all" ? Object.keys(s.bodies) : bodies;
  return { meta: s.meta, hashes: s.hashes, sig: s.sig, bodies: Object.fromEntries(ids.filter(id => id in s.bodies).map(id => [id, s.bodies[id]])) };
}
