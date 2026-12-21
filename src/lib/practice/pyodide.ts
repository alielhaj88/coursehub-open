"use client";
import { FILES_JS, MAX_DEPTH, MAX_ENTRIES, MAX_FILE_BYTES, MAX_FILES, type RunFile } from "./files";

/*
 * Python in the browser: Pyodide in a worker made from a blob, so the page never freezes and no build step is
 * needed. One worker per lesson page; cells on the page share its globals and files, like a notebook.
 * Packages load from the imports a cell uses (numpy, pandas, matplotlib, scikit-learn are in the distribution).
 * Files a run creates or changes in the working directory come back with the result, so a cell can offer them as
 * downloads (lib/practice/files).
 */

export const PYODIDE_VERSION = "0.29.5";
const BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
/** A run that hasn't finished by then is stopped and the session restarted. */
export const RUN_LIMIT_MS = 45_000;

export type CheckResult = { label: string; ok: boolean; error?: string };
export type { RunFile } from "./files";
/** `files`: what the run wrote (new or changed), even when it ended in an error. `filesOmitted`: changed files left out for size or count. */
export type RunResult = { stdout: string; error?: string; figures: string[]; checks: CheckResult[]; files: RunFile[]; filesOmitted: number };

const WORKER = `
importScripts("${BASE}pyodide.js");
let py = null, out = [];
${FILES_JS}
const ready = (async () => {
  py = await loadPyodide({ indexURL: "${BASE}" });
  py.setStdout({ batched: s => out.push(s) });
  py.setStderr({ batched: s => out.push(s) });
  postMessage({ type: "ready" });
})().catch(e => postMessage({ type: "fatal", error: String(e && e.message || e) }));
const FIGS = \`
import sys, io, base64
_ch_figs = []
if "matplotlib.pyplot" in sys.modules:
    import matplotlib.pyplot as _plt
    for _n in _plt.get_fignums():
        _b = io.BytesIO(); _plt.figure(_n).savefig(_b, format="png", dpi=110, bbox_inches="tight"); _ch_figs.append(base64.b64encode(_b.getvalue()).decode())
    _plt.close("all")
\`;
onmessage = async (e) => {
  const { id, code, checks } = e.data;
  await ready;
  out = [];
  let error, figures = [], results = [], files = [], filesOmitted = 0, transfer = [], root = null, before = {};
  try { root = py.FS.cwd(); before = snapshotFiles(py.FS, root, ${MAX_ENTRIES}, ${MAX_DEPTH}); } catch (_) { root = null; }
  try {
    await py.loadPackagesFromImports(code);
    if (/matplotlib/.test(code)) await py.runPythonAsync("import matplotlib\\nmatplotlib.use('Agg')");
    await py.runPythonAsync(code);
  } catch (err) {
    const msg = String(err && err.message || err);
    const lines = msg.trim().split("\\n");
    const at = lines.findIndex(l => l.includes('File "<exec>"'));
    error = (at >= 0 ? lines.slice(at) : lines.slice(-6)).join("\\n");
  }
  try { await py.runPythonAsync(FIGS); figures = py.globals.get("_ch_figs").toJs(); } catch (_) {}
  for (const [label, expr] of checks || []) {
    if (error) { results.push({ label, ok: false }); continue; }
    try { const v = await py.runPythonAsync("bool(" + expr + ")"); results.push({ label, ok: v === true }); }
    catch (err) { results.push({ label, ok: false, error: String(err && err.message || err).trim().split("\\n").pop() }); }
  }
  if (root) {
    try {
      const pick = changedFiles(before, snapshotFiles(py.FS, root, ${MAX_ENTRIES}, ${MAX_DEPTH}), ${MAX_FILE_BYTES}, ${MAX_FILES});
      filesOmitted = pick.omitted;
      for (const f of pick.files) {
        try {
          const b = py.FS.readFile(root + "/" + f.path);
          const own = b.byteOffset === 0 && b.byteLength === b.buffer.byteLength ? b : b.slice();
          files.push({ name: f.path, size: own.byteLength, data: own }); transfer.push(own.buffer);
        } catch (_) { filesOmitted++; }
      }
    } catch (_) {}
  }
  postMessage({ type: "done", id, result: { stdout: out.join("\\n"), error, figures, checks: results, files, filesOmitted } }, transfer);
};
`;

type Pending = { resolve: (r: RunResult) => void; timer: ReturnType<typeof setTimeout> };
type Session = { worker: Worker; ready: Promise<void>; pending: Map<number, Pending>; seq: number };
const sessions = new Map<string, Session>();
export type PyStatus = "loading" | "ready" | "failed";
const listeners = new Set<() => void>();
const status = new Map<string, PyStatus>();
export const pyStatus = (key: string) => status.get(key);
export function onPyStatus(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }
const setStatus = (key: string, s: PyStatus) => { status.set(key, s); listeners.forEach(f => f()); };

function start(key: string): Session {
  const url = URL.createObjectURL(new Blob([WORKER], { type: "text/javascript" }));
  const worker = new Worker(url);
  URL.revokeObjectURL(url);
  const pending = new Map<number, Pending>();
  setStatus(key, "loading");
  const ready = new Promise<void>((resolve, reject) => {
    worker.addEventListener("message", e => {
      if (e.data.type === "ready") { setStatus(key, "ready"); resolve(); }
      else if (e.data.type === "fatal") { setStatus(key, "failed"); reject(new Error(e.data.error)); }
      else if (e.data.type === "done") {
        const p = pending.get(e.data.id);
        if (p) { clearTimeout(p.timer); pending.delete(e.data.id); p.resolve(e.data.result); }
      }
    });
    worker.addEventListener("error", () => { setStatus(key, "failed"); reject(new Error("worker")); });
  });
  ready.catch(() => {});
  const s = { worker, ready, pending, seq: 0 };
  sessions.set(key, s);
  return s;
}

/** Warm up the session for a lesson (downloads Pyodide the first time). */
export function warm(key: string) { if (!sessions.has(key)) start(key); }

/** Runs code in the lesson's session, then the checks (Python expressions that should be true). */
export async function runPython(key: string, code: string, checks: [string, string][] = []): Promise<RunResult> {
  const s = sessions.get(key) ?? start(key);
  try { await s.ready; } catch {
    sessions.delete(key);
    return { stdout: "", error: "Python couldn’t load. Check your connection, then run again.", figures: [], checks: checks.map(([label]) => ({ label, ok: false })), files: [], filesOmitted: 0 };
  }
  const id = ++s.seq;
  return new Promise<RunResult>(resolve => {
    const timer = setTimeout(() => {
      s.worker.terminate(); sessions.delete(key); setStatus(key, "loading"); status.delete(key);
      resolve({ stdout: "", error: "The run went on too long and was stopped. The Python session restarted, so run earlier cells again first.", figures: [], checks: checks.map(([label]) => ({ label, ok: false })), files: [], filesOmitted: 0 });
    }, RUN_LIMIT_MS);
    s.pending.set(id, { resolve, timer });
    s.worker.postMessage({ id, code, checks });
  });
}

/** Restart a lesson's session: clears variables and files. */
export function restart(key: string) { const s = sessions.get(key); if (s) { s.worker.terminate(); sessions.delete(key); status.delete(key); } }

/** Score from check results: the share that passed. */
export const checkScore = (r: CheckResult[]) => (r.length ? Math.round((r.filter(c => c.ok).length / r.length) * 100) / 100 : 0);
