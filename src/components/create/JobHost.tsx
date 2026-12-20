"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/shell/Toasts";
import { clearJob, startJobs } from "@/lib/create/job";

/**
 * Mounted once in the app shell: resumes a course that was being written when the app last closed, and says so
 * when a course finishes while you're elsewhere in the app.
 */
export function JobHost() {
  const router = useRouter();
  useEffect(() => {
    void startJobs((title, id) => {
      if (window.location.pathname.startsWith("/create")) return;
      toast({ title: "Your course is ready", sub: title, action: { label: "Open", onClick: () => { clearJob(); router.push(`/courses/${id}`); } } });
    });
  }, [router]);
  return null;
}
