import type { CourseView } from "@/lib/domain/derive";

/** Where finishing section `index` takes you: the next section, or the finish after the last one. */
export function NextStop({ view, index }: { view: CourseView; index: number }) {
  return index < view.sections.length - 1 ? <>section <span className="num">{index + 2}</span></> : <>the finish</>;
}
