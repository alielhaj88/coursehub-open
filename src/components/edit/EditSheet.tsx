"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/shell/Toasts";
import { useApp } from "@/lib/store/hooks";
import { useSyncStatus } from "@/lib/sync/engine";
import type { CourseView, FlatLesson } from "@/lib/domain/derive";
import { ReorderList } from "./ReorderList";
import { NotesPart } from "./NotesPart";
import "@/styles/screens/edit.css";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * The edit sheet (design/screens/edit.html): a right side sheet on Mac, a bottom sheet on iPhone.
 * Reward and lesson order are drafts applied by Save; notes save as you go. Traps focus; Esc closes.
 */
export function EditSheet({ view, reward, why, focus, onClose }: {
  view: CourseView; reward: string; why: string; focus: "reward" | "close"; onClose: () => void;
}) {
  const { meta } = view;
  const setReward = useApp(s => s.setReward);
  const setLessonOrder = useApp(s => s.setLessonOrder);
  const syncState = useSyncStatus(s => s.state);
  const ref = useRef<HTMLElement>(null);
  const rewardRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const [rewardDraft, setRewardDraft] = useState(reward);
  const [whyDraft, setWhyDraft] = useState(why);
  const savedOrder = useMemo(() => Object.fromEntries(view.sections.map(s => [s.id, s.lessons.map(l => l.id)])), [view.sections]);
  const courseOrder = useMemo(() => Object.fromEntries(meta.sections.map(s => [s.id, s.lessons.map(l => l.id)])), [meta.sections]);
  const [draft, setDraft] = useState<Record<string, string[]>>(savedOrder);
  const [sectionId, setSectionId] = useState((view.currentSection ?? view.sections[0]).id);
  const byId = useMemo(() => new Map<string, FlatLesson>(view.flat.map(l => [l.id, l])), [view.flat]);
  const section = view.sections.find(s => s.id === sectionId)!;

  const changedSections = view.sections.filter(s => !same(draft[s.id], savedOrder[s.id]));
  const canSave = rewardDraft.trim().length > 0;

  const save = () => {
    if (!canSave) return;
    const r = rewardDraft.trim(), w = whyDraft.trim();
    const rewardChanged = r !== reward || w !== why.trim();
    if (rewardChanged) setReward(meta.id, r, w || undefined);
    for (const s of changedSections) setLessonOrder(meta.id, s.id, same(draft[s.id], courseOrder[s.id]) ? null : draft[s.id]);
    if (rewardChanged || changedSections.length) {
      const prevOrders = changedSections.map(s => [s.id, savedOrder[s.id]] as const);
      toast({
        title: "Changes saved",
        sub: changedSections.length && rewardChanged ? "Reward and lesson order" : changedSections.length ? "Lesson order" : "Reward",
        action: {
          label: "Undo", undo: true,
          onClick: () => {
            if (rewardChanged) setReward(meta.id, reward, why.trim() || undefined);
            for (const [sid, order] of prevOrders) setLessonOrder(meta.id, sid, same(order, courseOrder[sid]) ? null : order);
          },
        },
      });
    }
    onClose();
  };

  // latest handlers for the document-level key listener
  const act = useRef({ save, onClose });
  useLayoutEffect(() => { act.current = { save, onClose }; });

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const app = document.querySelector(".app");
    app?.setAttribute("inert", "");
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    (focus === "reward" ? rewardRef : closeRef).current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); act.current.onClose(); }
      else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); act.current.save(); }
      else if (e.key === "Tab" && ref.current) {
        const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => el.offsetParent !== null || el === document.activeElement);
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1], at = document.activeElement;
        if (!ref.current.contains(at)) { e.preventDefault(); first.focus(); }
        else if (e.shiftKey && at === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      app?.removeAttribute("inert");
      document.body.style.overflow = prevOverflow;
      opener?.focus?.();
    };
  }, [focus]);

  const sync = syncState === "synced" ? { icon: "check", text: "Synced" } : syncState === "needs-setup" ? { icon: "database", text: "Sync needs setup" } : syncState === "syncing" ? { icon: "refresh", text: "Syncing" } : { icon: "database", text: "Saved on this device" };

  return (
    <div className="edit-sheet">
      <div className="scrim" aria-hidden="true" onClick={onClose} />
      <aside className="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t" ref={ref}>
        <div className="grab" aria-hidden="true" />
        <header className="sh-head">
          <div><h2 id="sh-t">Edit {meta.title}</h2><p>Edits sit on top of the course file, which never changes.</p></div>
          <button type="button" className="btn btn-ghost btn-icon" aria-label="Close" ref={closeRef} onClick={onClose}><Icon name="x" /></button>
        </header>

        <div className="sh-body">
          <section className="part" aria-labelledby="p-reward">
            <div className="part-h"><h3 id="p-reward">Reward</h3><span>Shown at the finish and on your certificate</span></div>
            <div className="with-ic"><Icon name="gift" /><input className="input" id="reward" aria-label="Reward" ref={rewardRef} value={rewardDraft} onChange={e => setRewardDraft(e.target.value)} /></div>
            <div className="field">
              <label htmlFor="why">Why it matters <i>Optional</i></label>
              <textarea className="textarea why" id="why" rows={2} value={whyDraft} onChange={e => setWhyDraft(e.target.value)} />
            </div>
          </section>

          <section className="part" aria-labelledby="p-order">
            <div className="part-h"><h3 id="p-order">Lesson order</h3>
              <label className="btn btn-sm picker pick-l">
                <span>Section&nbsp;<span className="num">{section.index + 1}</span> · {section.title}</span><Icon name="down" className="ic-sm" />
                <select className="pick-native" aria-label="Section" value={sectionId} onChange={e => setSectionId(e.target.value)}>
                  {view.sections.map(s => <option key={s.id} value={s.id}>{s.index + 1} · {s.title}</option>)}
                </select>
              </label>
            </div>
            <ReorderList
              key={sectionId} ids={draft[sectionId]} lessons={byId}
              label={`Section ${section.index + 1} lessons, drag to reorder`}
              onChange={ids => setDraft(d => ({ ...d, [sectionId]: ids }))}
            />
            <div className="ord-foot">
              <p>The course file’s order is always kept.</p>
              <button type="button" className="btn btn-ghost btn-sm" disabled={same(draft[sectionId], courseOrder[sectionId])} onClick={() => setDraft(d => ({ ...d, [sectionId]: courseOrder[sectionId] }))}>
                <Icon name="refresh" className="ic-sm" />Reset to course order
              </button>
            </div>
          </section>

          <NotesPart view={view} initialLessonId={view.next?.id ?? view.flat[0].id} />
        </div>

        <footer className="sh-foot">
          <span className="sync" role="status"><Icon name={sync.icon as "check"} className="ic-sm" />{sync.text}</span>
          <div className="acts">
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button type="button" className="btn btn-primary" disabled={!canSave} onClick={save}>Save changes<kbd className="hide-m">⌘↵</kbd></button>
          </div>
        </footer>
      </aside>
    </div>
  );
}
