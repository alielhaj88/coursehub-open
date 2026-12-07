"use client";
import { useApp, useHydrated } from "@/lib/store/hooks";
import { DEFAULT_NAME } from "@/lib/store/store";
import { initials } from "./active";

/** The profile name and its initials. Empty until a name is set (and until the store has hydrated). */
export function useMe() {
  const hydrated = useHydrated();
  const stored = useApp(s => s.records.profile.me);
  const name = (hydrated && stored && !stored.deleted && stored.recipientName.trim()) || DEFAULT_NAME;
  return { name, initials: initials(name) };
}
