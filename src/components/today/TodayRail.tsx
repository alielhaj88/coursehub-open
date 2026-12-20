import { Icon } from "@/components/icons";
import { Heatmap, HeatLegend } from "@/components/map/Heatmap";
import { plural } from "@/lib/domain/format";
import type { CourseView } from "@/lib/domain/derive";
import { railMilestones } from "./focus";
import type { TodayCourse } from "./useTodayCourses";

type Streak = { current: number; best: number; studiedToday: boolean };

const Lessons = ({ n }: { n: number }) => <><span className="num">{n}</span> {plural(n, "lesson")}</>;

/** The right rail (home.html `.rail`): streak, today's card, activity, rewards ahead, milestones. */
export function TodayRail({ streak, dates, today, items, focus, anyLeft }: {
  streak: Streak; dates: Date[]; today: Date; items: TodayCourse[]; focus: CourseView | null; anyLeft: boolean;
}) {
  const ahead = items.filter(x => !x.view.complete).sort((a, b) => a.view.toFinish - b.view.toFinish);
  return (
    <>
      <div className="streak">
        <div><div className="streak-n">{streak.current}</div><p className="streak-l">day streak</p></div>
        <div className="best"><span className="num">{streak.best}</span>best streak</div>
      </div>
      {streak.studiedToday ? (
        <div className="todo is-done"><Icon name="check" /><div><b>Studied today</b><span>The streak is safe until tomorrow.</span></div></div>
      ) : anyLeft && (
        <div className="todo">
          <Icon name="flag" />
          <div>
            <b>Not studied today</b>
            {streak.current > 0
              ? <span>Finish one lesson to make it <span className="num">{streak.current + 1}</span>.</span>
              : <span>Finish one lesson to start a streak.</span>}
          </div>
        </div>
      )}
      <section className="blk">
        <div className="blk-h"><h3>Activity</h3><span>Last 20 weeks</span></div>
        <Heatmap dates={dates} today={today} weeks={20} fluid />
        <HeatLegend right={<><i style={{ background: "none", boxShadow: "inset 0 0 0 1.5px var(--course)", marginRight: 4 }} />Today</>} />
      </section>
      {ahead.length > 0 && (
        <section className="blk">
          <div className="blk-h"><h3>Rewards ahead</h3><span>Lessons to go</span></div>
          <dl className="facts">
            {ahead.map(x => <div key={x.view.meta.id}><dt>{x.reward}</dt><dd className="num">{x.view.toFinish}</dd></div>)}
          </dl>
        </section>
      )}
      {focus && (
        <section className="blk">
          <div className="blk-h"><h3>Milestones</h3><span title={focus.meta.title}>{focus.meta.title.split(":")[0]}</span></div>
          <dl className="facts">
            {railMilestones(focus).map(m => (
              <div key={m.key}>
                <dt>{m.label}</dt>
                <dd>{m.toGo === 0 ? <Icon name="check" className="ic-sm" title={m.key === "finish" ? "Finished" : "Reached"} /> : <Lessons n={m.toGo} />}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </>
  );
}
