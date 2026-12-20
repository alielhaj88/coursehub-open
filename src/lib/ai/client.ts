"use client";
import { supabase } from "@/lib/sync/supabase";

/** The signed-in person's access token, or null (guests are served by the free tier). */
export async function accessToken(): Promise<string | null> {
  const db = supabase();
  if (!db) return null;
  const { data } = await db.auth.getSession();
  return data.session?.access_token ?? null;
}

export type AiError = { status: number; code?: string };

/** POSTs JSON to one of the app's AI routes with the session, and returns the parsed JSON or an error. */
export async function postAi<T>(path: string, body: unknown, signal?: AbortSignal): Promise<{ ok: true; data: T } | { ok: false; error: AiError }> {
  try {
    const token = await accessToken();
    const res = await fetch(path, {
      method: "POST", signal,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => null) as (T & { error?: string }) | null;
    if (!res.ok || !json) return { ok: false, error: { status: res.status, code: json?.error } };
    return { ok: true, data: json };
  } catch {
    return { ok: false, error: { status: 0 } };
  }
}

const LIMITS: Record<string, string> = {
  "daily-limit": "You’ve used today’s free AI allowance for this. It comes back tomorrow.",
  "daily-limit-all": "The free AI allowance for everyone is used up for today. Try again tomorrow.",
  "rate-limited": "That’s a lot in a short time. Wait a minute, then try again.",
  busy: "The AI is busy right now. Try again in a minute.",
};

export function aiErrorText(e: AiError): string {
  if (e.code && LIMITS[e.code]) return LIMITS[e.code];
  if (e.status === 0) return typeof navigator !== "undefined" && !navigator.onLine ? "You’re offline. Connect to use the AI grader." : "Couldn’t reach the AI. Check your connection and try again.";
  if (e.status === 401) return "Your session has ended. Sign in again from Settings.";
  if (e.status === 503) return "The AI isn’t set up yet.";
  return "The AI couldn’t answer just now. Try again.";
}
