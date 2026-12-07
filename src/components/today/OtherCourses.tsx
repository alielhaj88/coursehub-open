import Link from "next/link";
import type { CSSProperties } from "react";
import { Icon } from "@/components/icons";
import { fmtDate } from "@/lib/domain/format";
import type { TodayCourse } from "./useTodayCourses";

/** "Other courses" (home.html `.others`): every course except the focus one. */
export function OtherCourses({ items }: { items: TodayCourse[] }) {
  if (!items.length) return null;
  return (
    <section className="others" aria-label="Other courses">
      <h3 className="section-head"><span className="h">Other courses</span><Link href="/library">Library</Link></h3>
      {items.map(({ view: v, reward, cert, lastAt }) => {
        const finishedAt = cert?.completedAt ?? lastAt;
        return (
          <Link key={v.meta.id} className="row" href={`/courses/${v.meta.id}`}>
            <div>
              <span className="row-title">{v.meta.title}</span>
              <span className="row-sub">
                {v.complete
                  ? <>Finished{finishedAt && <> <span className="tnum">{fmtDate(finishedAt)}</span></>}</>
                  : `Section ${(v.currentSection?.index ?? 0) + 1} · ${v.currentSection?.title ?? v.sections[0].title}`}
              </span>
            </div>
            <div className="bar" style={{ "--v": `${v.pct}%` } as CSSProperties}><i /><span className="num">{v.done}/{v.total}</span></div>
            <span className="reward">
              {v.complete ? <><Icon name="cert" /><span>Certificate earned</span></> : <><Icon name="gift" />{reward}</>}
            </span>
            <Icon name="right" />
          </Link>
        );
      })}
    </section>
  );
}
