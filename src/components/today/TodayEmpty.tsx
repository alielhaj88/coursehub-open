import Link from "next/link";
import { Icon } from "@/components/icons";
import { CourseMap } from "@/components/map/CourseMap";
import type { CourseMeta, LessonMeta } from "@/lib/content/schema";
import { deriveCourse } from "@/lib/domain/derive";

/* a sample course for the first-run map: never studied, nothing current (states.html) */
const SIZES = [5, 4, 6, 4, 5];
const SAMPLE: CourseMeta = {
  id: "first-run-sample", title: "Sample course", subtitle: "", code: "SC", reward: { title: "" },
  sections: SIZES.map((k, i) => ({
    id: `s${i + 1}`, title: `Section ${i + 1}`,
    lessons: Array.from({ length: k }, (_, j) => ({ id: `s${i + 1}-${j}`, title: "", type: "reading", source: { name: "" }, sectionId: `s${i + 1}` }) as LessonMeta),
  })),
};
const SAMPLE_VIEW = (() => {
  const v = deriveCourse(SAMPLE, new Set());
  // nothing is current on the sample map: every control reads as ahead
  return { ...v, sections: v.sections.map(s => ({ ...s, state: "ahead" as const })) };
})();

/** states.html "First run": no courses on disk yet. */
export function TodayEmpty() {
  return (
    <section className="empty" aria-label="No courses yet">
      <div className="empty-in">
        <div className="sample"><CourseMap view={SAMPLE_VIEW} w={400} h={200} pad={30} showHere={false} /></div>
        <h2>Your first course will appear here</h2>
        <p>Courses are designed with Claude in Claude Code and land here automatically.</p>
        <Link className="more" href="/settings">How courses work<Icon name="arrowRight" className="ic-sm" /></Link>
      </div>
    </section>
  );
}
