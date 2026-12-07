"use client";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/shell/Toasts";
import { useApp } from "@/lib/store/hooks";
import type { Note } from "@/lib/store/types";
import { noteHtml } from "./noteMarkdown";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

function NoteItem({ note, courseId, lessonId }: { note: Note; courseId: string; lessonId: string }) {
  const saveNote = useApp(s => s.saveNote), deleteNote = useApp(s => s.deleteNote);
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note.body);

  if (editing) {
    const save = () => { const b = draft.trim(); if (b) saveNote({ id: note.id, courseId, lessonId, body: b }); setEditing(false); setMenu(false); };
    return (
      <article className="note note-edit">
        <textarea className="textarea" rows={3} value={draft} autoFocus aria-label="Edit note" onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); e.stopPropagation(); save(); } if (e.key === "Escape") { e.stopPropagation(); setEditing(false); setDraft(note.body); } }} />
        <div className="ln-compose-f"><span><button className="btn btn-ghost btn-sm" onClick={() => { setEditing(false); setDraft(note.body); }}>Cancel</button><button className="btn btn-sm" onClick={save} disabled={!draft.trim()}>Save</button></span></div>
      </article>
    );
  }
  return (
    <article className="note">
      <div className="note-body" dangerouslySetInnerHTML={{ __html: noteHtml(note.body) }} />
      <div className="note-meta">
        <span>{day(note.createdAt)}</span>
        {menu ? (
          <span className="note-acts">
            <button className="btn btn-ghost btn-sm" onClick={() => { setDraft(note.body); setEditing(true); }}>Edit</button>
            <button className="btn btn-ghost btn-sm" onClick={() => {
              const { body } = note; deleteNote(note.id); setMenu(false);
              toast({ title: "Note deleted", action: { label: "Undo", undo: true, onClick: () => { saveNote({ id: note.id, courseId, lessonId, body }); } } });
            }}>Delete</button>
          </span>
        ) : (
          <button className="btn btn-ghost btn-icon more" aria-label="Note options" aria-expanded="false" onClick={() => setMenu(true)}><Icon name="more" /></button>
        )}
      </div>
    </article>
  );
}

/** Right-hand notes panel (desktop column, mobile sheet). Notes belong to the lesson. */
export function NotesPanel({ notes, courseId, lessonId, n, onClose }: { notes: Note[]; courseId: string; lessonId: string; n: number; onClose: () => void }) {
  const saveNote = useApp(s => s.saveNote);
  const [text, setText] = useState("");
  const add = () => { const b = text.trim(); if (!b) return; saveNote({ courseId, lessonId, body: b }); setText(""); };
  return (
    <aside className="ln" aria-label="Notes">
      <div className="ln-head"><h2>Notes</h2><span className="num">{notes.length}</span><button className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close notes"><Icon name="x" /></button></div>
      <div className="ln-body">
        <p className="ln-sub">Private to you · Lesson <span className="num">{n}</span></p>
        {notes.length ? notes.map(nt => <NoteItem key={nt.id + nt.updatedAt} note={nt} courseId={courseId} lessonId={lessonId} />) : <p className="ln-empty">Nothing here yet. Notes stay with this lesson.</p>}
      </div>
      <div className="ln-compose">
        <textarea className="textarea" rows={3} placeholder="Write a note for this lesson" aria-label="New note" value={text} onChange={e => setText(e.target.value)}
          onKeyDown={e => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); e.stopPropagation(); add(); } }} />
        <div className="ln-compose-f"><span>Markdown and math are fine</span><button className="btn btn-sm" onClick={add} disabled={!text.trim()}>Add note</button></div>
      </div>
    </aside>
  );
}
