"use client";
import { usePrivate } from "@/lib/private/store";
import { useSyncStatus, type SyncState } from "./engine";

/** Whether this browser holds a saved Supabase session (its cookie, possibly in numbered parts). */
export const hasSessionCookie = (cookie: string) => /(?:^|;\s*)sb-[^=;]*-auth-token(?:\.\d+)?=[^;]/.test(cookie);

/**
 * Whether the person is using the app without an account. The session takes a moment to load, so until it has
 * (`local` is also the state sync starts in), a saved session cookie decides: someone signed in never sees
 * visitor-only content flash by, and a visitor gets it straight away.
 */
export function isVisitor(s: { state: SyncState; email?: string; userId: string | null; cookie: string }): boolean {
  if (s.email || s.userId) return false;
  return s.state === "signed-out" || !hasSessionCookie(s.cookie);
}

/** Client only: call it from components that render after hydration. */
export function useVisitor(): boolean {
  const state = useSyncStatus(s => s.state);
  const email = useSyncStatus(s => s.email);
  const userId = usePrivate(s => s.userId);
  return isVisitor({ state, email, userId, cookie: typeof document === "undefined" ? "" : document.cookie });
}
