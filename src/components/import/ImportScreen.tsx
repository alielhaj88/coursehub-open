"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { AppFrame } from "@/components/shell/AppFrame";
import { MobileHead } from "@/components/shell/MobileHead";
import { Icon } from "@/components/icons";
import { toast } from "@/components/shell/Toasts";
import { parseCourse, LIMITS, type ImportIssue, type ImportResult } from "@/lib/import/parse";
import { buildPrompt, fixRequest } from "@/lib/import/prompt";
import { importCourse, usePrivate } from "@/lib/private/store";
import { supabase } from "@/lib/sync/supabase";
import { useSyncStatus } from "@/lib/sync/engine";
import "@/styles/screens/settings.css";
import "@/styles/screens/import.css";

const MAX_FILE = 3_000_000;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Copies to the clipboard, falling back to a hidden textarea where the async API is blocked. */
async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
  try {
    const t = document.createElement("textarea");
    t.value = text; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;opacity:0;top:0;left:0";
    document.body.appendChild(t); t.select();
    const ok = document.execCommand("copy");
    t.remove();
    return ok;
  } catch { return false; }
}

function Panel({ id, n, title, children }: { id: string; n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="set-sec imp-step" aria-labelledby={id}>
      <div className="set-sec-h"><h2 id={id}><span className="set-n" aria-hidden="true">{n}</span>{title}</h2></div>
      <div className="panel set-card"><div className="set-block imp-block">{children}</div></div>
    </section>
  );
}

function Problems({ errors }: { errors: ImportIssue[] }) {
  const [shown, setShown] = useState(false);
  const copy = async () => {
    const ok = await copyText(fixRequest(errors));
    toast(ok ? { title: "Message copied", sub: "Paste it to your AI, then add its reply below" } : { title: "Couldn't copy", sub: "Select the problems and copy them by hand." });
  };
  const list = shown ? errors : errors.slice(0, 8);
  return (
    <div className="imp-res bad" role="alert">
      <p className="imp-res-h"><Icon name="x" className="ic-sm" />{plural(errors.length, "problem")} to fix before this can be imported</p>
      <ul className="imp-issues">
        {list.map((e, i) => <li key={i}>{e.where && <b>{e.where} </b>}{e.message}</li>)}
      </ul>
      {errors.length > 8 && <button type="button" className="btn btn-sm btn-ghost" onClick={() => setShown(s => !s)}>{shown ? "Show fewer" : `Show all ${errors.length}`}</button>}
      <div className="imp-actions">
        <button type="button" className="btn btn-primary" onClick={() => void copy()}>Copy a message for your AI</button>
        <span className="set-help">Send it to the same chat. Its reply holds the corrected lessons: add them below the file, and they take the broken lessons’ places.</span>
      </div>
    </div>
  );
}

function Summary({ r }: { r: Extract<ImportResult, { ok: true }> }) {
  const { meta } = r.course, { byType } = r.stats;
  const parts = [byType.reading && plural(byType.reading, "reading"), byType.video && plural(byType.video, "video"), byType.mixed && plural(byType.mixed, "video and reading lesson"), byType.check && plural(byType.check, "check"), byType.exercise && plural(byType.exercise, "exercise")].filter(Boolean);
  return (
    <div className="imp-res good">
      <p className="imp-res-h"><Icon name="check" className="ic-sm" />Ready to import</p>
      <h3 className="imp-title">{meta.title}</h3>
      {meta.subtitle && <p className="set-help">{meta.subtitle}</p>}
      <p className="imp-facts"><span><b className="num">{r.stats.sections}</b> {r.stats.sections === 1 ? "section" : "sections"}</span><span><b className="num">{r.stats.lessons}</b> {r.stats.lessons === 1 ? "lesson" : "lessons"}</span><span>{parts.join(", ")}</span></p>
      <p className="set-help"><Icon name="gift" className="ic-sm" /> Reward: {meta.reward.title}{meta.passPercent ? ` · pass mark ${meta.passPercent}%` : ""}</p>
      <details className="imp-outline">
        <summary>See the outline</summary>
        <ol>{meta.sections.map(s => (
          <li key={s.id}><b>{s.title}</b><ul>{s.lessons.map(l => <li key={l.id}><span className="imp-t">{l.type}</span>{l.title}</li>)}</ul></li>
        ))}</ol>
      </details>
      {r.warnings.length > 0 && (
        <details className="imp-warn">
          <summary>{plural(r.warnings.length, "note")} from the import</summary>
          <ul className="imp-issues">{r.warnings.map((w, i) => <li key={i}>{w.where && <b>{w.where} </b>}{w.message}</li>)}</ul>
        </details>
      )}
    </div>
  );
}

export function ImportScreen() {
  const router = useRouter();
  const [topic, setTopic] = useState("");
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const prompt = useMemo(() => buildPrompt({ topic }), [topic]);
  const deferred = useDeferredValue(text);
  const result = useMemo(() => (deferred.trim() ? parseCourse(deferred) : null), [deferred]);
  const stale = deferred !== text;
  const email = useSyncStatus(s => s.email);
  const userId = usePrivate(s => s.userId);
  const signedIn = !!(email || userId);
  const configured = !!supabase();

  const copyPrompt = async () => {
    const ok = await copyText(prompt);
    toast(ok ? { title: "Prompt copied", sub: "Paste it into Claude, ChatGPT or Gemini" } : { title: "Couldn't copy", sub: "Open “Read the prompt”, select it and copy by hand." });
  };
  const downloadPrompt = () => {
    const url = URL.createObjectURL(new Blob([prompt], { type: "text/plain" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "coursehub-prompt.txt" });
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const pickFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_FILE) { toast({ title: "That file is too big", sub: "A course file is plain text, well under 3 MB." }); return; }
    try { setText(await f.text()); setFileName(f.name); setFailed(null); }
    catch { toast({ title: "Couldn't read that file" }); }
  };
  const run = async () => {
    if (!result?.ok || busy) return;
    setBusy(true); setFailed(null);
    const out = await importCourse(result.course);
    setBusy(false);
    if (out.ok) { toast({ title: "Course imported", sub: result.course.meta.title }); router.push(`/courses/${out.id}`); }
    else setFailed(out.message);
  };

  return (
    <AppFrame active="library" mainClassName="set imp" mobileHead={<MobileHead back="/library" backLabel="Library" />}
      head={<header className="page-head"><div><h1>Import a course</h1><p className="sub">Have your own AI write a course for you, then bring the file here.</p></div></header>}>
      <div className="set-stack">
        <Panel id="imp-1" n={1} title="Get the prompt">
          <p className="set-lead">Paste this into Claude, ChatGPT or Gemini. It interviews you about the topic and your level, shows you an outline, then writes the whole course in CourseHub’s format.</p>
          <div className="imp-topic">
            <label htmlFor="imp-topic-in">Topic <span className="set-help">(optional, your AI will ask anyway)</span></label>
            <input id="imp-topic-in" className="input" value={topic} maxLength={300} placeholder="For example: Thermodynamics for mechanical engineers" onChange={e => setTopic(e.target.value)} />
          </div>
          <div className="imp-actions">
            <button type="button" className="btn btn-primary" onClick={() => void copyPrompt()}>Copy prompt</button>
            <button type="button" className="btn" onClick={downloadPrompt}><Icon name="download" className="ic-sm" />Download .txt</button>
          </div>
          <details className="set-sql">
            <summary>Read the prompt</summary>
            <pre tabIndex={0}>{prompt}</pre>
          </details>
          <p className="set-help">A long course is written in several replies. Say “continue” until the AI ends with the line “=== END ===”, then copy every reply, in order, into step 2. Any AI that can write long text works; one that can browse the web can check its sources.</p>
        </Panel>

        <Panel id="imp-2" n={2} title="Add the course file">
          <p className="set-lead">Paste the AI’s reply, or choose a saved file (.md, .txt or .json).</p>
          <textarea className="textarea imp-text" aria-label="Course file" aria-describedby="imp-result" spellCheck={false} autoCapitalize="off" autoCorrect="off"
            placeholder={"=== COURSEHUB COURSE v1 ===\ntitle: …"} value={text} onChange={e => { setText(e.target.value); setFileName(""); setFailed(null); }} />
          <div className="imp-actions">
            <input ref={fileRef} type="file" hidden accept=".md,.markdown,.txt,.json,text/plain,text/markdown,application/json" onChange={e => { void pickFile(e.target.files?.[0]); e.target.value = ""; }} />
            <button type="button" className="btn" onClick={() => fileRef.current?.click()}>Choose a file</button>
            {text && <button type="button" className="btn btn-ghost" onClick={() => { setText(""); setFileName(""); setFailed(null); }}>Clear</button>}
            {fileName && <span className="set-help">{fileName}</span>}
          </div>
          <div id="imp-result" aria-live="polite" className={stale ? "imp-stale" : undefined}>
            {result && (result.ok ? <Summary r={result} /> : <Problems errors={result.errors} />)}
          </div>
          <details className="set-sql">
            <summary>Using JSON instead</summary>
            <p className="set-help">Markdown is the easiest for an AI to get right. JSON works too: the same fields as a course’s <code>course.json</code> plus a <code>lessons</code> object with each lesson’s settings and its text in <code>body</code>. LaTeX backslashes must be doubled in JSON.</p>
            <pre tabIndex={0}>{JSON_EXAMPLE}</pre>
          </details>
        </Panel>

        <Panel id="imp-3" n={3} title="Add it to your library">
          {!signedIn ? (
            <p className="set-lead">{configured
              ? <>Imported courses are saved to your account, so they follow you to your other devices and stay private. <Link className="set-link" href="/settings">Sign in under Settings</Link> first.</>
              : <>Imported courses are saved to your account, which needs sign-in. This copy of CourseHub has no database connected yet: see Settings.</>}</p>
          ) : (
            <p className="set-lead">The course is saved to your account. Only you can see it, and you can delete it any time. Limits: {LIMITS.lessons} lessons per course, 30 imported courses.</p>
          )}
          <div className="imp-actions">
            <button type="button" className="btn btn-primary btn-lg" disabled={!result?.ok || stale || busy || !signedIn} onClick={() => void run()}>{busy ? "Importing…" : "Import course"}</button>
            {!result && <span className="set-help">Add a course file first.</span>}
          </div>
          {failed && <p className="set-err" role="alert">{failed}</p>}
        </Panel>
      </div>
    </AppFrame>
  );
}

const JSON_EXAMPLE = `{
  "title": "Intro to Python",
  "subtitle": "One line.",
  "code": "IP",
  "reward": { "title": "A good coffee", "why": "Optional" },
  "passPercent": 70,
  "sections": [{ "id": "basics", "title": "Basics", "lessons": ["variables", "check-variables"] }],
  "lessons": {
    "variables": { "type": "reading", "title": "Variables", "source": { "name": "Python docs" }, "sources": [{ "name": "The Python Tutorial", "url": "https://docs.python.org/3/tutorial/" }], "body": "## Names\\n\\nText in Markdown with $x^2$ maths." },
    "check-variables": { "type": "check", "title": "Check", "source": { "name": "Me" }, "questions": [
      { "prompt": "Question?", "options": ["A", "B"], "answer": 1, "hint": "What to think about first.", "explanation": "Why." } ] }
  }
}`;
