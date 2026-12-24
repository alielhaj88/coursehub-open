"use client";
import { useState } from "react";
import "@/styles/screens/home.css";
import { AppFrame } from "@/components/shell/AppFrame";
import { MobileHead, SearchAction } from "@/components/shell/MobileHead";
import { Sk } from "@/components/shell/Skeleton";
import { useCourses } from "@/components/providers";
import { useActivityDates, useHydrated } from "@/lib/store/hooks";
import { streaks } from "@/lib/domain/streak";
import { fmtLongDay } from "@/lib/domain/format";
import { pickFocus } from "./focus";
import { useStreakDefault } from "@/components/shell/railPref";
import { useVisitor } from "@/lib/sync/visitor";
import { useTodayCourses } from "./useTodayCourses";
import { CreateSpotlight } from "./CreateSpotlight";
import { UpNext } from "./UpNext";
import { TodayPractice } from "./TodayPractice";
import { CoursePanel } from "./CoursePanel";
import { OtherCourses } from "./OtherCourses";
import { TodayRail } from "./TodayRail";
import { TodayEmpty } from "./TodayEmpty";
import { TodaySkeletonHead, TodaySkeletonMain, TodaySkeletonRail } from "./TodaySkeleton";

const mobileHead = <MobileHead title="Today" actions={<SearchAction />} />;

/** Today (design/screens/home.html). Skeleton until the store has hydrated; first run without courses.
    Visitors (no account) get the create-a-course spotlight above everything else. */
export function Today() {
  const courses = useCourses();
  const hydrated = useHydrated();
  const visitor = useVisitor() && hydrated;

  if (!courses.length) {
    return (
      <AppFrame
        active="today" className="first" mobileHead={mobileHead}
        head={<header className="page-head">{hydrated ? <h1>{fmtLongDay(new Date())}</h1> : <Sk w={220} h={22} />}<p>Nothing to study yet.</p></header>}
      >
        {visitor ? <CreateSpotlight /> : <TodayEmpty />}
      </AppFrame>
    );
  }
  if (!hydrated) {
    return (
      <AppFrame active="today" className="loading" mobileHead={mobileHead} head={<TodaySkeletonHead />} rail={<TodaySkeletonRail />} railLabel="Streak and activity" railFolds>
        <TodaySkeletonMain />
      </AppFrame>
    );
  }
  return <TodayReady visitor={visitor} />;
}

function TodayReady({ visitor }: { visitor: boolean }) {
  useStreakDefault(visitor);
  const courses = useCourses();
  const [today] = useState(() => new Date());
  const { items, last } = useTodayCourses(courses);
  const dates = useActivityDates();
  const streak = streaks(dates, today);

  const unfinished = items.filter(x => !x.view.complete);
  // the focus course is the most recently active unfinished course; when every course is finished,
  // the most recently active one stays on show
  const focus = pickFocus(unfinished, last) ?? pickFocus(items, last)!;
  const firstRun = last.size === 0;
  const others = items.filter(x => x !== focus);

  return (
    <AppFrame
      active="today" mobileHead={mobileHead} railLabel="Streak and activity" railFolds
      rail={<TodayRail streak={streak} dates={dates} today={today} items={items} focus={focus.view} anyLeft={unfinished.length > 0} />}
      head={
        <header className="page-head">
          <h1>{fmtLongDay(today)}</h1>
          <p>{streak.studiedToday ? "Today’s lesson is done. See you tomorrow." : "One lesson today keeps the streak alive."}</p>
        </header>
      }
    >
      {visitor && <>
        <CreateSpotlight />
        <h2 className="spot-next">{firstRun ? "Or try a ready-made course first" : "Or carry on learning"}</h2>
      </>}
      <UpNext view={unfinished.length ? focus.view : null} firstRun={firstRun} second={visitor} />
      <TodayPractice focus={focus.view?.meta ?? null} />
      <CoursePanel view={focus.view} reward={focus.reward} />
      <OtherCourses items={others} />
    </AppFrame>
  );
}
