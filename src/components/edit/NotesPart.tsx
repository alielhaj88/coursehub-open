"use client";
import { useMemo, useState } from "react";
import { Icon, typeIcon } from "@/components/icons";
import { toast } from "@/components/shell/Toasts";
import { useApp } from "@/lib/store/hooks";
import type { CourseView } from "@/lib/domain/derive";

/** Notes for one lesson at a time. Notes save as you leave a field (no Save needed); delete has an Undo toast. */
export function NotesPart({ view, initialLessonId }: { view: CourseView; initialLessonId: string }) {
  const courseId = view.meta.id;
  const [lessonId, setLessonId] = useState(initialLessonId);
  const lesson = view.flat.find(l => l.id === lessonId) ?? view.flat[0];
  const all = useApp(s => s.records.note);
  const saveNote = useApp(s => s.saveNote);
  const deleteNote = useApp(s => s.deleteNote);
  const notes = useMemo(
    () => Object.values(all).filter(n => n.courseId === courseId && n.lessonId === lesson.id && !n.deleted).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [all, courseId, lesson.id],
  );
  const [fresh, setFresh] = useState("");
  const addFresh = () => {
    const body = fresh.trim();
    if (!body) return;
    saveNote({ courseId, lessonId: lesson.id, body });
    setFresh("");
  };

  return (
    <section className="part" aria-labelledby="p-notes">
      <div className="part-h"><h3 id="p-notes">Notes</h3><span>Private to you</span></div>
      <label className="select pick-l">
        <Icon name={typeIcon[lesson.type]} />
        <span className="grow">Lesson&nbsp;<span className="num">{lesson.n}</span> · {lesson.title}</span>
        <Icon name="down" className="ic-sm" />
        <select className="pick-native" aria-label="Lesson" value={lesson.id} onChange={e => { addFresh(); setLessonId(e.target.value); }}>
          {view.sections.map(s => (
            <optgroup key={s.id} label={`Section ${s.index + 1} · ${s.title}`}>
              {s.lessons.map(l => <option key={l.id} value={l.id}>{l.n} · {l.title}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      {notes.map(n => (
        <div className="note-item" key={n.id}>
          <textarea
            className="textarea notes" aria-label={`Note for lesson ${lesson.n}`} spellCheck={false} defaultValue={n.body}
            onBlur={e => { const body = e.target.value.trim(); if (!body) e.target.value = n.body; else if (body !== n.body) saveNote({ id: n.id, courseId, lessonId: lesson.id, body }); }}
          />
          <button
            type="button" className="btn btn-ghost btn-sm" aria-label={`Delete note for lesson ${lesson.n}`}
            onClick={() => {
              const prev = n; deleteNote(n.id);
              toast({ title: "Note deleted", action: { label: "Undo", undo: true, onClick: () => saveNote({ id: prev.id, courseId, lessonId: prev.lessonId, body: prev.body }) } });
            }}
          ><Icon name="x" className="ic-sm" />Delete note</button>
        </div>
      ))}
      <textarea
        className={notes.length ? "textarea add" : "textarea notes"} spellCheck={false} value={fresh} rows={notes.length ? 3 : undefined}
        aria-label={notes.length ? `Add another note for lesson ${lesson.n}` : `Note for lesson ${lesson.n}`}
        placeholder={notes.length ? "Add another note" : "Write a note for this lesson"}
        onChange={e => setFresh(e.target.value)} onBlur={addFresh}
      />
    </section>
  );
}
