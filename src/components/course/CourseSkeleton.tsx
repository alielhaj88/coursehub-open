import { Sk } from "@/components/shell/Skeleton";

/** Loading frame for the hero and syllabus until the store has hydrated. */
export function CourseSkeleton() {
  return (
    <>
      <div className="hero" aria-hidden="true">
        <section className="panel map-panel">
          <header className="panel-head"><Sk w={160} h={14} /></header>
          <div className="map-body"><Sk w="100%" h={330} style={{ borderRadius: 12 }} /></div>
        </section>
        <section className="panel finish">
          <header className="panel-head"><Sk w={90} h={14} /></header>
          <div className="reward-blk"><Sk w={120} h={12} /><Sk w="80%" h={16} style={{ marginTop: 12 }} /></div>
          <div className="cert-blk"><Sk w="100%" h={150} style={{ borderRadius: 8 }} /></div>
        </section>
      </div>
      <section className="syl" aria-label="Syllabus">
        <div className="syl-h"><h2>Syllabus</h2></div>
        <div className="panel syl-list" aria-hidden="true">
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className="sec"><div className="sec-row" style={{ display: "flex" }}><Sk w={`${40 + (i % 3) * 12}%`} h={14} /></div></div>
          ))}
        </div>
      </section>
    </>
  );
}
