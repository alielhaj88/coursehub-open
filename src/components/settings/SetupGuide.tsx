"use client";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/shell/Toasts";
import { syncNow } from "@/lib/sync/engine";

/** The SQL editor of the project the app is pointed at (the URL is public, the ref is its first label). */
function sqlEditorUrl() {
  try {
    const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname.split(".")[0];
    return ref ? `https://supabase.com/dashboard/project/${ref}/sql/new` : "https://supabase.com/dashboard";
  } catch { return "https://supabase.com/dashboard"; }
}

/** Shown when the records table doesn't exist yet. */
export function SetupGuide({ sql }: { sql: string }) {
  const [open, setOpen] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(sql); toast({ title: "SQL copied" }); }
    catch { setOpen(true); toast({ title: "Couldn't copy", sub: "Select the SQL below and copy it." }); }
  };
  return (
    <div className="set-setup">
      <p className="set-lead">One step left: your Supabase project needs the CourseHub tables.</p>
      <ol className="set-steps">
        <li><span className="set-n num">1</span><span>Copy the setup SQL. <button type="button" className="btn btn-sm" onClick={copy}>Copy SQL</button></span></li>
        <li><span className="set-n num">2</span><span>Open the <a className="set-link" href={sqlEditorUrl()} target="_blank" rel="noreferrer">Supabase SQL editor<Icon name="external" className="ic-sm" /></a>, paste it and press Run. It is safe to run twice.</span></li>
        <li><span className="set-n num">3</span><span>Come back and check again. <button type="button" className="btn btn-sm" onClick={() => syncNow()}>Check again</button></span></li>
      </ol>
      <details className="set-sql" open={open} onToggle={e => setOpen(e.currentTarget.open)}>
        <summary>Show the SQL</summary>
        <pre tabIndex={0}><code>{sql}</code></pre>
      </details>
    </div>
  );
}
