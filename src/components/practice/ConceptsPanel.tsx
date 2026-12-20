"use client";
import "@/styles/screens/practice.css";
import Link from "next/link";
import type { CourseMeta } from "@/lib/content/schema";
import { band, bandLabel } from "@/lib/practice/mastery";
import { useMastery } from "@/lib/practice/hooks";
import { ConceptRing } from "./ConceptRing";

/** The course page's concept table: one control ring per concept, grouped by section, weakest flagged. */
export function ConceptsPanel({ meta }: { meta: CourseMeta }) {
  const m = useMastery(meta);
  if (!m) return null;
  const declared = (meta.concepts?.length ?? 0) > 0;
  if (!declared && !m.attempts.length) return null;
  const list = [...m.concepts.values()].filter(c => declared ? meta.concepts!.some(d => d.id === c.id) || m.mastery.has(c.id) : m.mastery.has(c.id));
  const practised = list.filter(c => m.mastery.get(c.id)?.score != null).length;
  const weak = new Set(m.weak);
  const bySection = meta.sections.map(s => ({ s, items: list.filter(c => c.section === s.id) })).filter(x => x.items.length);
  const loose = list.filter(c => !c.section || !meta.sections.some(s => s.id === c.section));
  return (
    <section className="cx" aria-label="Concepts">
      <div className="syl-h"><h2>Concepts</h2><span><span className="num">{practised}</span> of <span className="num">{list.length}</span> practised{m.weak.length > 0 && <> · <Link href={`/practice?course=${meta.id}`}>Practise weak spots</Link></>}</span></div>
      <div className="panel cx-grid">
        {[...bySection, ...(loose.length ? [{ s: null, items: loose }] : [])].map(({ s, items }) => (
          <div key={s?.id ?? "other"} className="cx-sec">
            <h3>{s ? s.title : "Other"}</h3>
            <ul>
              {items.map(c => {
                const v = m.mastery.get(c.id);
                const score = v?.score ?? null;
                return (
                  <li key={c.id} className={weak.has(c.id) ? "is-weak" : undefined}>
                    <Link href={`/practice?course=${meta.id}&concept=${c.id}`} title={score === null ? "Not practised yet" : `${score} percent`}>
                      <ConceptRing score={score} peak={v?.peak} />
                      <span className="cx-t">{c.title}</span>
                      <span className="cx-b">{score === null ? "" : <>{bandLabel(band(score))} <span className="num">{score}</span></>}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
