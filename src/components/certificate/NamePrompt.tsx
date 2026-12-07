"use client";
import { useId, useState, type FormEvent } from "react";
import { useApp } from "@/lib/store/hooks";

/** Shown while an earned certificate has no name. Saving sets the profile name, which fills the empty
    certificate (and its public copy on the next sync). Sharing and downloading wait for it. */
export function NamePrompt({ className, primary = true }: { className?: string; primary?: boolean }) {
  const setName = useApp(s => s.setRecipientName);
  const [draft, setDraft] = useState("");
  const id = useId();
  const ok = draft.trim().length > 0;
  const save = (e: FormEvent) => { e.preventDefault(); if (ok) setName(draft.trim()); };
  return (
    <form className={`namep${className ? ` ${className}` : ""}`} onSubmit={save} aria-labelledby={`${id}-l`}>
      <label id={`${id}-l`} htmlFor={id}>Name on your certificate</label>
      <div className="namep-row">
        <input id={id} className="input" value={draft} maxLength={80} autoComplete="name" placeholder="Your full name" aria-describedby={`${id}-d`}
          onChange={e => setDraft(e.target.value)} />
        <button type="submit" className={primary ? "btn btn-primary" : "btn"} disabled={!ok}>Save name</button>
      </div>
      <p id={`${id}-d`}>Add your name to share or download the certificate. It stays on this device unless you sign in.</p>
    </form>
  );
}
