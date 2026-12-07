"use client";
import "@/styles/screens/lesson-practice.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { courseStore, useApp } from "@/lib/store/hooks";
import { lessonKey } from "@/lib/store/types";
import { useSyncStatus } from "@/lib/sync/engine";
import { downscale, localRef, parseRef, putLocal, removeStored, resolveUrl, uploadLocal } from "@/lib/photos";

const camera = (
  <svg className="ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 5.5a1 1 0 0 1 1-1h2l1-1.75h4L11 4.5h2a1 1 0 0 1 1 1v6.75a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z" /><circle cx="8" cy="8.75" r="2.5" /></svg>
);

const mb = (bytes: number) => (bytes / 1048576).toFixed(1);

function Att({ photoRef, n, onOpen, onRemove }: { photoRef: string; n: number; onOpen: (url: string) => void; onRemove: () => void }) {
  // Tagged with the ref it resolved, so a changed ref reads as loading until its own result arrives.
  const [resolved, setResolved] = useState<{ ref: string; res: { url: string; bytes?: number } | null } | undefined>(undefined);
  const res = resolved?.ref === photoRef ? resolved.res : undefined;
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    let dead = false, made: string | null = null;
    resolveUrl(photoRef).then(r => {
      if (dead) { if (r?.revoke) URL.revokeObjectURL(r.url); return; }
      if (r?.revoke) made = r.url;
      setResolved({ ref: photoRef, res: r });
    }).catch(() => { if (!dead) setResolved({ ref: photoRef, res: null }); });
    return () => { dead = true; if (made) URL.revokeObjectURL(made); };
  }, [photoRef]);
  const kind = parseRef(photoRef)?.kind;
  const sub = res?.bytes != null ? <>On this device · <span className="num">{mb(res.bytes)}</span> MB</> : kind === "sb" ? "Saved to your account" : res === null ? "Not on this device" : "Loading";

  if (confirm) {
    return (
      <div className="att is-removing" role="alertdialog" aria-label="Remove photo">
        <div><b>Remove this photo?</b><span>This cannot be undone.</span></div>
        <span className="rm"><button className="btn btn-sm" onClick={() => setConfirm(false)}>Cancel</button><button className="btn btn-sm" onClick={onRemove}>Remove</button></span>
      </div>
    );
  }
  return (
    <div className="att">
      {res ? (
        <button className="att-thumb" onClick={() => onOpen(res.url)} aria-label={`Enlarge photo ${n}`}>
          {/* A blob: or signed URL that next/image cannot optimise. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={res.url} alt={`Photo ${n} of your work`} />
        </button>
      ) : (
        <span className="att-thumb is-empty" aria-hidden="true">{res === null ? <Icon name="x" /> : null}</span>
      )}
      <div><b>Photo <span className="num">{n}</span></b><span>{sub}</span></div>
      <button className="btn btn-ghost btn-icon" aria-label={`Remove photo ${n}`} onClick={() => setConfirm(true)}><Icon name="x" className="ic-sm" /></button>
    </div>
  );
}

/** Photos of your work: downscaled JPEGs in IndexedDB, uploaded to the Supabase `work` bucket when signed in. */
export function PhotoAttach({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const k = lessonKey(courseId, lessonId);
  const photos = useApp(s => s.records.work[k]?.photos);
  const list = photos ?? [];
  const saveWork = useApp(s => s.saveWork);
  const signedIn = useSyncStatus(s => s.state === "syncing" || s.state === "synced");
  const input = useRef<HTMLInputElement>(null);
  const inflight = useRef(new Set<string>());
  const [busy, setBusy] = useState(false), [over, setOver] = useState(false), [err, setErr] = useState<string | null>(null);
  const [big, setBig] = useState<string | null>(null);

  const latest = () => courseStore.getState().records.work[k]?.photos ?? [];
  const replace = useCallback((from: string, to: string) => {
    const cur = courseStore.getState().records.work[k]?.photos ?? [];
    if (cur.includes(from)) saveWork(courseId, lessonId, { photos: cur.map(p => (p === from ? to : p)) });
  }, [k, courseId, lessonId, saveWork]);

  // Upload any photo still only on this device once signed in.
  const key = list.join("|");
  useEffect(() => {
    if (!signedIn) return;
    for (const ref of key ? key.split("|") : []) {
      const r = parseRef(ref);
      if (r?.kind !== "local" || inflight.current.has(ref)) continue;
      inflight.current.add(ref);
      uploadLocal(r.id, courseId, lessonId).then(sb => { if (sb) replace(ref, sb); }).finally(() => inflight.current.delete(ref));
    }
  }, [key, signedIn, courseId, lessonId, replace]);

  const add = useCallback(async (files: File[]) => {
    const imgs = files.filter(f => f.type.startsWith("image/"));
    if (!imgs.length) { if (files.length) setErr("That file is not an image."); return; }
    setBusy(true); setErr(null);
    try {
      for (const f of imgs) {
        const id = crypto.randomUUID();
        await putLocal(id, await downscale(f));
        saveWork(courseId, lessonId, { photos: [...(courseStore.getState().records.work[k]?.photos ?? []), localRef(id)] });
      }
    } catch { setErr("Could not read that image. Try another."); }
    finally { setBusy(false); }
  }, [k, courseId, lessonId, saveWork]);

  // Paste an image from the clipboard.
  useEffect(() => {
    const on = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])].filter(f => f.type.startsWith("image/"));
      if (files.length) { e.preventDefault(); void add(files); }
    };
    window.addEventListener("paste", on);
    return () => window.removeEventListener("paste", on);
  }, [add]);

  useEffect(() => {
    if (!big) return;
    const on = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setBig(null); } };
    window.addEventListener("keydown", on, true);
    return () => window.removeEventListener("keydown", on, true);
  }, [big]);

  const remove = (ref: string) => {
    saveWork(courseId, lessonId, { photos: latest().filter(p => p !== ref) });
    void removeStored(ref);
  };

  return (
    <>
      <div className="atts" onDragOver={e => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }} onDragLeave={() => setOver(false)}
        onDrop={e => { e.preventDefault(); setOver(false); void add([...e.dataTransfer.files]); }}>
        {list.map((ref, i) => <Att key={ref} photoRef={ref} n={i + 1} onOpen={setBig} onRemove={() => remove(ref)} />)}
        <button className={`drop ${over ? "is-over" : ""} ${busy ? "is-busy" : ""}`} onClick={() => input.current?.click()}>
          {camera}
          <span><b>Attach a photo of your work</b><small className="hide-m">Drop an image, or press <kbd>⌘</kbd><kbd>V</kbd></small><small className="show-m">Take a photo or choose one</small></span>
          <input ref={input} type="file" accept="image/*" multiple tabIndex={-1} onChange={e => { void add([...(e.target.files ?? [])]); e.target.value = ""; }} />
        </button>
      </div>
      {err && <p className="drop-err" role="alert">{err}</p>}
      {big && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label="Photo" onClick={() => setBig(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={big} alt="Your work, enlarged" />
          <button className="btn btn-ghost btn-icon" aria-label="Close" onClick={() => setBig(null)}><Icon name="x" /></button>
        </div>
      )}
    </>
  );
}
