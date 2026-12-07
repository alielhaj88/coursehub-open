"use client";
import { del, get, set } from "idb-keyval";
import { supabase } from "@/lib/sync/supabase";

/** Photo refs stored in work.photos: `local:<uuid>` (IndexedDB blob) or `sb:<path>` (Supabase storage, bucket `work`). */
export type PhotoRef = { kind: "local"; id: string } | { kind: "sb"; path: string };

export const MAX_EDGE = 1600;
export const QUALITY = 0.82;
export const BUCKET = "work";

export function parseRef(ref: string): PhotoRef | null {
  if (ref.startsWith("local:") && ref.length > 6) return { kind: "local", id: ref.slice(6) };
  if (ref.startsWith("sb:") && ref.length > 3) return { kind: "sb", path: ref.slice(3) };
  return null;
}
export const localRef = (id: string) => `local:${id}`;
export const sbRef = (path: string) => `sb:${path}`;
export const storagePath = (uid: string, courseId: string, lessonId: string, id: string) => `${uid}/${courseId}/${lessonId}/${id}.jpg`;

/** Size after scaling so the longer edge is at most `max`. Never upscales. */
export function fitSize(w: number, h: number, max = MAX_EDGE): { w: number; h: number } {
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

/** Downscale an image file to a JPEG blob (max 1600px, quality 0.82). */
export async function downscale(file: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const { w, h } = fitSize(bmp.width, bmp.height);
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not available");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); // JPEG has no alpha
    ctx.drawImage(bmp, 0, 0, w, h);
    return await new Promise<Blob>((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error("Could not encode the image"))), "image/jpeg", QUALITY));
  } finally { bmp.close(); }
}

const key = (id: string) => `photo:${id}`;
export const putLocal = (id: string, blob: Blob) => set(key(id), blob);
export const getLocal = (id: string) => get<Blob>(key(id));
export const delLocal = (id: string) => del(key(id));

/** Upload a local photo when signed in. Returns the new `sb:` ref, or null if signed out or the upload failed. */
export async function uploadLocal(id: string, courseId: string, lessonId: string): Promise<string | null> {
  const sb = supabase(); if (!sb) return null;
  try {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return null;
    const blob = await getLocal(id); if (!blob) return null;
    const path = storagePath(session.user.id, courseId, lessonId, id);
    const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: true });
    if (error) return null;
    await delLocal(id);
    return sbRef(path);
  } catch { return null; }
}

/** A displayable URL for a ref (object URL for local, a one-hour signed URL for sb). Null when unavailable. */
export async function resolveUrl(ref: string): Promise<{ url: string; bytes?: number; revoke: boolean } | null> {
  const r = parseRef(ref); if (!r) return null;
  if (r.kind === "local") {
    const blob = await getLocal(r.id);
    return blob ? { url: URL.createObjectURL(blob), bytes: blob.size, revoke: true } : null;
  }
  const sb = supabase(); if (!sb) return null;
  const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(r.path, 3600);
  return error || !data ? null : { url: data.signedUrl, revoke: false };
}

/** Delete the stored bytes behind a ref (best effort). */
export async function removeStored(ref: string): Promise<void> {
  const r = parseRef(ref); if (!r) return;
  if (r.kind === "local") { await delLocal(r.id); return; }
  try { await supabase()?.storage.from(BUCKET).remove([r.path]); } catch { /* the record no longer points at it */ }
}
