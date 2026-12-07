"use client";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { FitMap } from "@/components/library/FitMap";
import type { CourseView } from "@/lib/domain/derive";
import { plural } from "@/lib/domain/format";

/** A locked certificate slot: dashed outline, a faint partial map and what is left. */
export function Slot({ view, reward }: { view: CourseView; reward: string }) {
  const left = view.toFinish;
  return (
    <Link className="slot" href={`/courses/${view.meta.id}`} aria-label={`${view.meta.title}: certificate locked, ${left} ${plural(left, "lesson")} to go`}>
      <div className="slot-h"><span><Icon name="lock" className="ic-sm" />Locked</span><span className="num">{view.done}/{view.total}</span></div>
      <FitMap className="smap" view={view} numerals={false} radius={8} pad={26} showHere={false} order={0} introAt={-1e9} />
      <div className="slot-b">
        <h3>{view.meta.title}</h3>
        <p><span className="num">{left}</span> {plural(left, "lesson")} to go · {reward}</p>
      </div>
    </Link>
  );
}
