"use client";
import { Icon } from "@/components/icons";
import { fmtDate } from "@/lib/domain/format";
import { useApp } from "@/lib/store/hooks";
import type { TodayCourse } from "@/components/today/useTodayCourses";

/** The rewards table: each earned reward with its course, unlock date and claim status. */
export function Ledger({ rows }: { rows: TodayCourse[] }) {
  const overrides = useApp(s => s.records.override);
  const claim = useApp(s => s.claimReward);
  return (
    <table className="cd ledger">
      <thead><tr><th>Reward</th><th>Course</th><th>Unlocked</th><th className="r">Status</th></tr></thead>
      <tbody>
        {rows.map(({ view, reward, cert }) => {
          const id = view.meta.id, title = view.meta.title, when = fmtDate(cert!.completedAt);
          const done = !!overrides[id]?.rewardClaimedAt;
          return (
            <tr key={id}>
              <td>
                <span className="rw"><Icon name="gift" /><span>{reward}<small>{title} · <span className="tnum" style={{ whiteSpace: "nowrap" }}>{when}</span></small></span></span>
              </td>
              <td className="course">{title}</td>
              <td className="date">{when}</td>
              <td className="r">
                {done
                  ? <span className="chip claimed"><Icon name="check" className="ic-sm" />Claimed</span>
                  : <button type="button" className="btn btn-ghost btn-sm" onClick={() => claim(id, true)}>Mark claimed</button>}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
