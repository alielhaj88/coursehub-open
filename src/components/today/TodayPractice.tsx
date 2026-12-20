"use client";
import "@/styles/screens/practice.css";
import Link from "next/link";
import { useCourses } from "@/components/providers";
import { Icon } from "@/components/icons";
import type { CourseMeta } from "@/lib/content/schema";
import { useMastery, useReview } from "@/lib/practice/hooks";
import { ConceptRing } from "@/components/practice/ConceptRing";

/** Today's review panel: items due and the weakest concept for the course being studied. A normal button, so Up next stays the one primary action. */
export function TodayPractice({ focus }: { focus: CourseMeta | null }) {
  const courses = useCourses();
  const meta = focus && hasPractice(focus) ? focus : courses.find(hasPractice) ?? null;
  return meta ? <Panel meta={meta} /> : null;
}

const hasPractice = (c: CourseMeta) => c.sections.some(s => s.lessons.some(l => l.type === "check" || l.cards?.length));

function Panel({ meta }: { meta: CourseMeta }) {
  const m = useMastery(meta)!;
  const rv = useReview(meta)!;
  if (!m.attempts.length && !rv.queued) return null;
  const weak = m.weak[0] ? m.concepts.get(m.weak[0]) : undefined;
  const wm = weak ? m.mastery.get(weak.id) : undefined;
  return (
    <section className="panel tp" aria-label="Practice">
      <div className="tp-l">
        <h2>{rv.due.length ? <><span className="num">{rv.due.length}</span> {rv.due.length === 1 ? "item" : "items"} to review</> : "Review is up to date"}</h2>
        {weak
          ? <p className="tp-weak"><ConceptRing score={wm?.score ?? null} peak={wm?.peak} size={16} />Weakest: {weak.title}</p>
          : <p className="tp-weak">No weak spots in {meta.title.split(":")[0]}.</p>}
      </div>
      <Link className="btn btn-lg" href={`/practice?course=${meta.id}`}><Icon name="practice" />{rv.due.length ? "Review now" : "Practice"}</Link>
    </section>
  );
}
