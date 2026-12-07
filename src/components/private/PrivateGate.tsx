"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { useCourse } from "@/components/providers";
import { AppFrame } from "@/components/shell/AppFrame";
import { MobileHead } from "@/components/shell/MobileHead";
import { usePrivate } from "@/lib/private/store";
import type { CourseMeta } from "@/lib/content/schema";

/**
 * For a course id that isn't built into the app. It comes from the database, if this person may see it:
 * `fallback` until we know, then the screen, or the same "not available" a made-up address gets.
 */
export function PrivateGate({ courseId, fallback, children }: { courseId: string; fallback: ReactNode; children: (meta: CourseMeta) => ReactNode }) {
  const meta = useCourse(courseId);
  const status = usePrivate(s => s.status);
  if (meta) return children(meta);
  if (status === "pending") return fallback;
  return <Unavailable />;
}

export function Unavailable({ title = "This course isn’t available." }: { title?: string }) {
  return (
    <AppFrame active="library" mobileHead={<MobileHead back="/library" backLabel="Library" />}>
      <header className="page-head"><div><h1>{title}</h1><p className="sub">If it’s one of your private courses, sign in under Settings.</p></div></header>
      <p><Link className="btn btn-primary" href="/library">Open the Library</Link>{" "}<Link className="btn" href="/settings">Settings</Link></p>
    </AppFrame>
  );
}
