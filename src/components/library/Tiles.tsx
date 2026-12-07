"use client";
import Link from "next/link";
import { Icon, typeIcon } from "@/components/icons";
import { fmtDate } from "@/lib/domain/format";
import { courseStore } from "@/lib/store/hooks";
import { toast } from "@/components/shell/Toasts";
import { FitMap } from "./FitMap";
import type { Entry } from "./useLibrary";

type TileProps = { e: Entry; order: number; introAt: number };

/** Archive (or restore) a course: hides it from the library without touching progress. Undo in the toast. */
function setArchived(e: Entry, archived: boolean) {
  const { id, title } = e.view.meta, { setArchived: set } = courseStore.getState();
  set(id, archived);
  toast({ title: archived ? "Course archived" : "Course restored", sub: title,
    action: { label: "Undo", undo: true, onClick: () => set(id, !archived) } });
}

function ArchiveButton({ e }: { e: Entry }) {
  const on = e.archived, title = e.view.meta.title;
  return (
    <button type="button" className="btn btn-ghost btn-icon btn-sm arch lift" title={on ? "Restore to library" : "Archive"}
      aria-label={`${on ? "Restore" : "Archive"} ${title}`} onClick={() => setArchived(e, !on)}>
      <Icon name={on ? "refresh" : "archive"} />
    </button>
  );
}

/** The course on the current leg: 2×2, big map, Resume, and the Progress / On this leg / Up next / Reward strip. */
export function HeroTile({ e, order, introAt, solo }: TileProps & { solo: boolean }) {
  const { view, reward } = e;
  const id = view.meta.id, cur = view.currentSection, next = view.next;
  return (
    <article className={solo ? "tile hero solo" : "tile hero"} aria-label={view.meta.title}>
      <FitMap className="hmap" view={view} pad={44} hereLabel={next ? `L${next.n}` : undefined} order={order} introAt={introAt} />
      <div className="hbody">
        <div>
          <h2><Link className="stretch" href={`/courses/${id}`}>{view.meta.title}</Link></h2>
          <ArchiveButton e={e} />
          <p className="desc">{view.meta.subtitle}</p>
        </div>
        {next && (
          <Link className="btn btn-primary lift" href={`/courses/${id}/${next.id}`}>
            <Icon name="play" />{view.started ? "Resume lesson" : "Start course"}
          </Link>
        )}
      </div>
      <dl className="hfacts">
        <div><dt>Progress</dt><dd><span className="num">{view.done}/{view.total}</span><span className="unit">lessons</span></dd></div>
        {cur && <div><dt>Current section</dt><dd><span className="ctl cur">{cur.index + 1}</span><span>{cur.title}</span></dd></div>}
        {next && <div><dt>Up next</dt><dd><Icon name={typeIcon[next.type]} /><span>{next.title}</span></dd></div>}
        <div><dt>Reward</dt><dd><Icon name="gift" /><span>{reward}</span></dd></div>
      </dl>
    </article>
  );
}

/** Every other course: map, title, subtitle, done/total, and a foot that depends on the course's state. */
export function Tile({ e, order, introAt }: TileProps) {
  const { view, reward, state } = e;
  const id = view.meta.id, cur = view.currentSection;
  let foot;
  if (state === "finished") {
    foot = (
      <div className="tfoot">
        <span className="tline earned"><Icon name="cert" /><span>Certificate earned <span className="tnum">{e.finishedAt ? fmtDate(e.finishedAt) : ""}</span></span></span>
        <span className="tline"><Icon name="gift" /><span><b>{reward}</b>{e.claimed && <> <span className="dim">· Claimed</span></>}</span></span>
      </div>
    );
  } else if (state === "new") {
    foot = (
      <div className="tfoot"><div className="tfoot-row">
        <div>
          <span className="tline"><Icon name="flag" /><span><span className="num">{view.sections.length}</span> {view.sections.length === 1 ? "section" : "sections"} · <span className="num">{view.total}</span> {view.total === 1 ? "lesson" : "lessons"}</span></span>
          <span className="tline"><Icon name="gift" /><span>{reward}</span></span>
        </div>
        <Link className="btn btn-sm lift" href={`/courses/${id}`}>Start course</Link>
      </div></div>
    );
  } else {
    foot = (
      <div className="tfoot">
        {cur && <span className="tline"><Icon name="flag" /><span>Section <span className="num">{cur.index + 1}</span> · <b>{cur.title}</b></span></span>}
        <span className="tline"><Icon name="gift" /><span>{reward}</span></span>
      </div>
    );
  }
  return (
    <article className={[state === "new" && "is-new", e.archived && "is-archived", "tile"].filter(Boolean).join(" ")} aria-label={view.meta.title}>
      <FitMap className="tmap" view={view} numerals={false} radius={9} pad={30} order={order} introAt={introAt} />
      <div className="tbody">
        <div className="ttop">
          <h3><Link className="stretch" href={`/courses/${id}`}>{view.meta.title}</Link></h3>
          {state === "new" ? <span className="state">Not started</span> : <span className="num">{view.done}/{view.total}</span>}
          <ArchiveButton e={e} />
        </div>
        <p className="desc">{view.meta.subtitle}</p>
      </div>
      {foot}
    </article>
  );
}
