"use client";
import { createContext, useContext, useEffect, useMemo } from "react";
import type { CourseMeta } from "@/lib/content/schema";
import { requeueCerts, startSync } from "@/lib/sync/engine";
import { supabase } from "@/lib/sync/supabase";
import { useApp } from "@/lib/store/hooks";
import { privateStore, startPrivateCourses, usePrivate } from "@/lib/private/store";
import { Toasts } from "@/components/shell/Toasts";
import { Palette } from "@/components/palette/Palette";
import { SidebarShortcut } from "@/components/shell/sidebarPref";
import { CelebrationHost } from "@/components/celebrate/CelebrationHost";
import { SmoothDetails } from "@/components/motion/SmoothDetails";
import { Pip } from "@/components/pip/Pip";
import { SplashHandoff } from "@/components/shell/splashState";
import { JobHost } from "@/components/create/JobHost";

const CoursesContext = createContext<CourseMeta[]>([]);

/** Every course, archived included: only the Library (to list its Archived section) and direct links need this. */
export const useAllCourses = () => useContext(CoursesContext);
/** The courses to show: every one's metadata (no lesson bodies), minus archived ones. */
export function useCourses(): CourseMeta[] {
  const all = useAllCourses();
  const overrides = useApp(s => s.records.override);
  return useMemo(() => all.filter(c => !overrides[c.id]?.archivedAt || overrides[c.id].deleted), [all, overrides]);
}
export function useCourse(id: string): CourseMeta | undefined {
  const courses = useAllCourses();
  return useMemo(() => courses.find(c => c.id === id), [courses, id]);
}

export function Providers({ courses, children }: { courses: CourseMeta[]; children: React.ReactNode }) {
  const owned = usePrivate(s => s.items);
  const all = useMemo(() => [...courses, ...owned.map(o => o.meta).filter(m => !courses.some(c => c.id === m.id))], [courses, owned]);
  useEffect(() => {
    const stopPrivate = startPrivateCourses(supabase(), requeueCerts);
    const stopSync = startSync(id => courses.find(c => c.id === id) ?? privateStore.getState().items.find(i => i.meta.id === id)?.meta);
    return () => { stopSync(); stopPrivate(); };
  }, [courses]);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => { /* no worker yet, or blocked: the app works without it */ });
    }
  }, []);
  return (
    <CoursesContext value={all}>
      {children}
      <Palette />
      <SidebarShortcut />
      <Toasts />
      <CelebrationHost />
      <SmoothDetails />
      <SplashHandoff />
      <div className="pip-host"><Pip /></div>
      <JobHost />
    </CoursesContext>
  );
}
