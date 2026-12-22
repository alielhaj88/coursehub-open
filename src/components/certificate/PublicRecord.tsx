import { plural } from "@/lib/domain/format";
import { CERTIFICATE_DISCLAIMER } from "./describe";

/**
 * What a visitor reads under a public certificate: that it's unofficial, the sections the learner completed,
 * and who the course material belongs to.
 */
export function PublicRecord({ name, course, sections, lessons }: {
  name: string; course: string; lessons: number;
  /** `lessons` is missing when the public copy doesn't say how many a section has */
  sections: { title: string; lessons?: number }[];
}) {
  return (
    <div className="pub-rec">
      <section aria-labelledby="pr-about">
        <h2 id="pr-about">This is an unofficial certificate</h2>
        <p>It simply shows that {name} completed the course material listed below in CourseHub, a self-paced learning app. It is not an accredited qualification, and no university, employer or professional body issued, reviewed or endorsed it.</p>
      </section>

      <section aria-labelledby="pr-list">
        <div className="pub-rec-h">
          <h2 id="pr-list">Material completed</h2>
          <span><span className="num">{sections.length}</span> {plural(sections.length, "section")}, <span className="num">{lessons}</span> {plural(lessons, "lesson")}</span>
        </div>
        <ol aria-label={`Sections of ${course}`}>
          {sections.map((s, i) => (
            <li key={i}>
              <span className="num" aria-hidden="true">{i + 1}</span>
              <span className="t">{s.title}</span>
              {s.lessons ? <span className="n"><span className="num">{s.lessons}</span> {plural(s.lessons, "lesson")}</span> : null}
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="pr-src" className="pub-rec-foot">
        <h2 id="pr-src">About the course material</h2>
        <p>This course was designed with AI and draws on existing sources, most of them published online. CourseHub does not own that material and claims no ownership of it. All rights stay with the original authors and publishers, who are not affiliated with CourseHub and have not reviewed or endorsed this course.</p>
        <details>
          <summary>Full disclaimer</summary>
          <p>{CERTIFICATE_DISCLAIMER}</p>
        </details>
      </section>
    </div>
  );
}
