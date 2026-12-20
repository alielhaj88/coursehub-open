"use client";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import { CourseMap } from "@/components/map/CourseMap";
import type { CourseView } from "@/lib/domain/derive";

/** The focus course panel (home.html `.course`): the map beside the control-description table. */
export function CoursePanel({ view, reward }: { view: CourseView; reward: string }) {
  const router = useRouter();
  const go = (sectionId: string) => router.push(`/courses/${view.meta.id}#section-${sectionId}`);
  const finishGo = () => router.push(`/courses/${view.meta.id}`);
  const rowProps = (onGo: () => void, label: string) => ({
    tabIndex: 0, role: "link", "aria-label": label, onClick: onGo,
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); onGo(); } },
  });

  return (
    <section className="panel course" aria-label={view.meta.title}>
      <header className="panel-head">
        <div className="l"><h3 title={view.meta.title}>{view.meta.title}</h3><span><span className="num">{view.done}/{view.total}</span> lessons</span></div>
        <span className="reward hide-m"><Icon name="gift" />Reward<b>{reward}</b></span>
      </header>
      <div className="course-body">
        <CourseMap view={view} w={440} h={290} hereLabel={view.next ? "L" + view.next.n : undefined} />
        <table className="cd">
          <thead><tr><th>#</th><th>Section</th><th className="r">Lessons</th><th className="hide-m">Status</th></tr></thead>
          <tbody>
            {view.sections.map(s => (
              <tr key={s.id} className={s.state === "current" ? "is-current" : s.state === "ahead" ? "is-ahead" : undefined} {...rowProps(() => go(s.id), `Section ${s.index + 1}: ${s.title}`)}>
                <td className="k">{s.index + 1}</td>
                <td className="t">{s.title}</td>
                <td className="r num">{s.doneCount}/{s.count}</td>
                <td className="hide-m status">
                  {s.state === "done" ? <span className="punch"><i />Reached</span> : s.state === "current" ? "In progress" : "Ahead"}
                </td>
              </tr>
            ))}
            <tr className={view.complete ? undefined : "is-ahead"} {...rowProps(finishGo, `Finish: ${reward}`)}>
              <td className="k">F</td>
              <td className="t">Finish · {reward}</td>
              <td className="r">{view.complete ? "Finished" : <><span className="num">{view.toFinish}</span> to go</>}</td>
              <td className="hide-m status">{view.complete ? <span className="punch"><i />Reached</span> : <Icon name="lock" className="ic-sm" />}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
