"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import { toast } from "@/components/shell/Toasts";
import { ConfirmDialog } from "@/components/settings/ConfirmDialog";
import "@/styles/screens/settings.css"; // the confirm dialog and danger button
import { deleteImportedCourse, usePrivate } from "@/lib/private/store";

/** On a course the person imported: it's theirs alone, and they can delete it. */
export function ImportedNote({ courseId }: { courseId: string }) {
  const course = usePrivate(s => s.items.find(i => i.meta.id === courseId));
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!course?.mine || !course.imported) return null;
  const remove = async () => {
    setBusy(true);
    const ok = await deleteImportedCourse(courseId);
    setBusy(false);
    if (ok) { toast({ title: "Course deleted", sub: course.meta.title }); router.replace("/library"); }
    else { setAsking(false); toast({ title: "Couldn't delete it", sub: "Check your connection and try again." }); }
  };
  return (
    <section className="c-imp" aria-label="Imported course">
      <p><Icon name="lock" className="ic-sm" /><span>Imported by you. Only you can see this course.</span></p>
      <button type="button" className="btn btn-sm btn-danger-ghost" disabled={busy} onClick={() => setAsking(true)}>Delete course</button>
      {asking && (
        <ConfirmDialog title="Delete this course?" confirm={busy ? "Deleting…" : "Delete course"}
          body={<>“{course.meta.title}” and its lessons are removed from your account and your devices. Your progress and notes on this device are kept, in case you import it again.</>}
          onConfirm={() => void remove()} onCancel={() => setAsking(false)} />
      )}
    </section>
  );
}
