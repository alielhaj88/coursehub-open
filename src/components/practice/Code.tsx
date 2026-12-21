"use client";
import "@/styles/screens/practice.css";
import { Children, isValidElement, useContext, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { LessonActions } from "@/components/lesson/LessonActions";
import { useApp } from "@/lib/store/hooks";
import { baseName, formatSize, MAX_FILE_BYTES, MAX_FILES, mimeOf } from "@/lib/practice/files";
import { checkScore, onPyStatus, pyStatus, restart, runPython, warm, type RunResult } from "@/lib/practice/pyodide";
import { recordAnswer } from "@/lib/practice/record";

/** The raw text of children: the code of a fenced block placed inside the component. */
const textOf = (n: ReactNode): string => Children.toArray(n).map(c => (typeof c === "string" ? c : isValidElement(c) ? textOf((c.props as { children?: ReactNode }).children) : "")).join("");

type Saved = { code?: string; out?: string; best?: number };
/** A file the last run wrote, ready to download from an object URL. */
type FileLink = { name: string; file: string; size: number; url: string };
type Shown = RunResult & { links: FileLink[] };

/**
 * A runnable Python cell. Starter code comes from `starter` or a fenced block inside. `checks` are
 * [description, Python expression] pairs judged after each run; their share passed is logged as an attempt.
 */
export function Code({ id, title, starter, checks, concepts, children }: { id: string; title?: string; starter?: string; checks?: [string, string][]; concepts?: string[]; children?: ReactNode }) {
  const ctx = useContext(LessonActions);
  const start = (starter ?? textOf(children)).replace(/^\n+|\s+$/g, "") + "\n";
  const sessionKey = ctx ? `${ctx.courseId}/${ctx.lessonId}` : "page";
  const savedKey = ctx ? `${ctx.courseId}/${ctx.lessonId}/code-${id}` : null;
  const saved = useApp(s => (savedKey ? (s.records.saved[savedKey]?.data as Saved | undefined) : undefined));
  const saveState = useApp(s => s.saveState);
  const [code, setCode] = useState(() => saved?.code ?? start);
  const [busy, setBusy] = useState(false);
  const [res, setShown] = useState<Shown | null>(null);
  const ran = useRef(false);
  // Object URLs for the files on show; revoked when a new result replaces them and when the cell goes away.
  const urls = useRef<string[]>([]);
  const setRes = (r: RunResult | null) => {
    urls.current.forEach(u => URL.revokeObjectURL(u));
    const links = (r?.files ?? []).map(f => ({ name: f.name, file: baseName(f.name), size: f.size, url: URL.createObjectURL(new Blob([f.data as BlobPart], { type: mimeOf(f.name) })) }));
    urls.current = links.map(l => l.url);
    setShown(r ? { ...r, links } : null);
  };
  useEffect(() => () => { urls.current.forEach(u => URL.revokeObjectURL(u)); urls.current = []; }, []);
  const st = useSyncExternalStore(onPyStatus, () => pyStatus(sessionKey), () => undefined);
  const lines = code.split("\n").length;

  useEffect(() => {
    if (!ctx || !savedKey) return;
    const t = setTimeout(() => { if (code !== (saved?.code ?? start)) saveState(ctx.courseId, ctx.lessonId, `code-${id}`, { ...(saved ?? {}), code }); }, 800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const run = async () => {
    if (busy) return;
    setBusy(true);
    const r = await runPython(sessionKey, code, checks ?? []);
    setRes(r); setBusy(false);
    if (ctx && checks?.length) {
      const score = checkScore(r.checks);
      const best = saved?.best ?? -1;
      if (!ran.current || score > best) {
        recordAnswer({ courseId: ctx.courseId, lessonId: ctx.lessonId, itemId: `${ctx.lessonId}-code-${id}`, kind: "code", concepts: concepts?.length ? concepts : [`lesson-${ctx.lessonId}`], score, first: !ran.current && best < 0, source: "lesson", reviewable: false });
      }
      ran.current = true;
      saveState(ctx.courseId, ctx.lessonId, `code-${id}`, { ...(saved ?? {}), code, out: r.stdout.slice(0, 4000), best: Math.max(best, score) });
    }
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); void run(); return; }
    if (e.key === "Tab" && !e.shiftKey) {
      e.preventDefault();
      const el = e.currentTarget, a = el.selectionStart, b = el.selectionEnd;
      const next = code.slice(0, a) + "    " + code.slice(b);
      setCode(next);
      requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = a + 4; });
    }
  };
  const passed = res?.checks.filter(c => c.ok).length ?? 0;

  return (
    <section className="cell" aria-label={title ?? "Python cell"}>
      <header className="cell-h">
        <Icon name="code" />
        <b>{title ?? "Python"}</b>
        {saved?.best !== undefined && checks?.length ? <span className="chip">Best <span className="num">{Math.round(saved.best * checks.length)}</span>/<span className="num">{checks.length}</span></span> : null}
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setCode(start); setRes(null); }} title="Put the starter code back">Reset</button>
      </header>
      <div className="cell-ed">
        <div className="cell-gut" aria-hidden="true">{Array.from({ length: lines }, (_, i) => i + 1).join("\n")}</div>
        <textarea className="cell-ta" value={code} onChange={e => setCode(e.target.value)} onKeyDown={onKey} onFocus={() => warm(sessionKey)} spellCheck={false} autoCapitalize="off" autoComplete="off" rows={Math.min(24, Math.max(6, lines + 1))} aria-label="Python code" />
      </div>
      <div className="cell-bar">
        <span className="hint">{busy ? <><span className="spin" />{st === "ready" ? "Running" : "Loading Python, first time only"}</> : <><kbd>⌘</kbd><kbd>↵</kbd> to run{st === "ready" && <> · session ready</>}</>}</span>
        <span style={{ display: "flex", gap: 6 }}>
          {st === "ready" && <button type="button" className="btn btn-sm btn-ghost" onClick={() => { restart(sessionKey); setRes(null); }} title="Clear variables and files">Restart</button>}
          <button type="button" className="btn btn-sm" onClick={() => void run()} disabled={busy}><Icon name="play" />Run</button>
        </span>
      </div>
      {res && (res.stdout || res.error || res.figures.length > 0) && (
        <div className="cell-out" aria-live="polite">
          {res.stdout && <pre>{res.stdout}</pre>}
          {res.error && <pre className="err">{res.error}</pre>}
          {/* eslint-disable-next-line @next/next/no-img-element -- data URLs from the Python run */}
          {res.figures.map((f, i) => <img key={i} src={`data:image/png;base64,${f}`} alt={`Figure ${i + 1} from this cell`} />)}
        </div>
      )}
      {res && (res.links.length > 0 || res.filesOmitted > 0) && (
        <div className="cell-files" role="group" aria-label="Files this run wrote" aria-live="polite">
          <span className="cell-files-k">Files</span>
          {res.links.map(l => (
            <a key={l.url} className="cell-file" href={l.url} download={l.file} title={`Download ${l.name}`} aria-label={`Download ${l.name}, ${formatSize(l.size)}`}>
              <Icon name="download" />
              <span className="cell-file-n">{l.name}</span>
              <span className="cell-file-s num">{formatSize(l.size)}</span>
            </a>
          ))}
          {res.filesOmitted > 0 && <span className="cell-files-more"><span className="num">{res.filesOmitted}</span> {res.links.length ? "more " : ""}{res.filesOmitted === 1 ? "file" : "files"} not offered: over <span className="num">{MAX_FILE_BYTES / (1024 * 1024)}</span> MB, or past the first <span className="num">{MAX_FILES}</span></span>}
        </div>
      )}
      {checks && checks.length > 0 && res && (
        <div className="cell-checks" aria-live="polite">
          <h4><span className="num">{passed}</span> of <span className="num">{checks.length}</span> checks pass</h4>
          {res.checks.map(c => <div key={c.label} className="cell-check" data-ok={c.ok || undefined}><Icon name={c.ok ? "check" : "x"} /><span>{c.label}{c.error && !c.ok ? ` (${c.error})` : ""}</span></div>)}
        </div>
      )}
    </section>
  );
}
