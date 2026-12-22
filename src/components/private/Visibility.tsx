"use client";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/shell/Toasts";
import { setCoursePublic, usePrivate } from "@/lib/private/store";

/** On the owner's own database courses: who can see it, and the switch. Going public asks first. */
export function Visibility({ courseId }: { courseId: string }) {
  const course = usePrivate(s => s.items.find(i => i.meta.id === courseId));
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!course?.mine || course.imported) return null;
  const on = course.isPublic;
  const change = async (next: boolean) => {
    setBusy(true);
    const ok = await setCoursePublic(courseId, next);
    setBusy(false); setAsking(false);
    toast(ok ? { title: next ? "Course is public" : "Course is private" } : { title: "Couldn't change it", sub: "Check your connection and try again." });
  };
  return (
    <section className="c-vis" aria-label="Who can see this course">
      <p>
        <Icon name={on ? "external" : "lock"} className="ic-sm" />
        <span>{asking
          ? "Visitors will see every lesson, the quiz answers and your reward. Your progress, notes and photos stay yours."
          : on ? "Public. Anyone with your app’s link can see this course." : "Private. Visitors can't see this course."}</span>
      </p>
      <span className="c-vis-b">
        {asking ? (
          <>
            <button type="button" className="btn btn-sm btn-ghost" disabled={busy} onClick={() => setAsking(false)}>Cancel</button>
            <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={() => void change(true)}>Yes, make public</button>
          </>
        ) : (
          <button type="button" className="btn btn-sm" disabled={busy} onClick={() => (on ? void change(false) : setAsking(true))}>{on ? "Make private" : "Make public"}</button>
        )}
      </span>
    </section>
  );
}
