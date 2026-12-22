import Link from "next/link";
import { NextStop } from "@/components/map/NextStop";
import { Icon, typeIcon, typeLabel } from "@/components/icons";
import { plural } from "@/lib/domain/format";
import type { CourseView } from "@/lib/domain/derive";

/** The Up next panel (home.html `.up`): the focus course's next lesson, or the all-finished note.
    `second`: something above it holds the page's primary action, so its button is a normal one. */
export function UpNext({ view, firstRun, second = false }: { view: CourseView | null; firstRun: boolean; second?: boolean }) {
  const next = view?.next;
  const sec = view?.currentSection;
  if (!view || !next || !sec) {
    return (
      <section className="panel up" aria-label="Up next">
        <div>
          <h2>Every course finished.</h2>
          <p className="ctx">New courses are designed with Claude and appear here.</p>
        </div>
        <div className="up-actions">
          <Link className="btn btn-lg" href="/trophies"><Icon name="trophy" />Trophies</Link>
        </div>
      </section>
    );
  }
  const k = view.toNextControl;
  return (
    <section className="panel up" aria-label="Up next">
      <div>
        <h2>{next.title}</h2>
        <p className="ctx">Up next in <b>{view.meta.title}</b>, Section {sec.index + 1}: {sec.title}</p>
        <div className="meta">
          <span><Icon name={typeIcon[next.type]} />{typeLabel[next.type]}</span>
          <span><Icon name="user" />{next.source.name}</span>
          <span>Lesson&nbsp;<span><span className="num">{next.n}</span> of <span className="num">{view.total}</span></span></span>
        </div>
      </div>
      <div className="up-actions">
        <Link className={second ? "btn btn-lg" : "btn btn-primary btn-lg"} href={`/courses/${view.meta.id}/${next.id}`}>
          <Icon name="play" />{firstRun ? "Start course" : "Resume lesson"}
        </Link>
        <span className="hint"><span className="num">{k}</span> {plural(k, "lesson")} to reach <NextStop view={view} index={sec.index} /></span>
      </div>
    </section>
  );
}
