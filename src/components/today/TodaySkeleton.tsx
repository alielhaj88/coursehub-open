import { Sk } from "@/components/shell/Skeleton";

const ROWS = [62, 48, 70, 54, 40, 34, 44];

/** states.html "Loading": main column skeleton. */
export function TodaySkeletonHead() {
  return <header className="page-head" style={{ alignItems: "center" }}><Sk w={220} h={22} /><Sk w={250} h={11} /></header>;
}

export function TodaySkeletonMain() {
  return (
    <>
      <section className="panel sk-up" aria-busy="true">
        <div>
          <Sk w="64%" h={28} />
          <Sk w="78%" h={13} style={{ marginTop: 14 }} />
          <div style={{ display: "flex", gap: 18, marginTop: 22 }}><Sk w={62} /><Sk w={104} /><Sk w={88} /></div>
        </div>
        <div className="act"><Sk w={164} h={40} style={{ borderRadius: "var(--r-md)" }} /><Sk w={146} h={10} /></div>
      </section>
      <section className="panel sk-course" aria-busy="true">
        <header className="panel-head">
          <div style={{ display: "flex", gap: 14, alignItems: "center" }}><Sk w={116} h={14} /><Sk w={80} h={11} /></div>
          <Sk w={210} h={11} />
        </header>
        <div className="sk-body">
          <i className="sk sk-map" />
          <div className="sk-rows hide-m">
            <div><Sk w={10} h={10} /><Sk w={52} h={10} /><span className="grow" /><Sk w={46} h={10} /></div>
            {ROWS.map((w, i) => <div key={i}><Sk w={10} h={12} /><Sk w={w * 2.4} /><span className="grow" /><Sk w={26} /><Sk w={58} /></div>)}
          </div>
        </div>
      </section>
    </>
  );
}

/** states.html "Loading": rail skeleton (hidden on the iPhone). */
export function TodaySkeletonRail() {
  return (
    <div aria-busy="true">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", paddingBottom: 18 }}>
        <div><Sk w={76} h={52} style={{ borderRadius: "var(--r-md)" }} /><Sk w={70} h={11} style={{ marginTop: 12 }} /></div>
        <div style={{ display: "grid", justifyItems: "end", gap: 6 }}><Sk w={22} h={14} /><Sk w={64} h={10} /></div>
      </div>
      <Sk w="100%" h={58} style={{ borderRadius: "var(--r-md)" }} />
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 32 }}><Sk w={56} h={12} /><Sk w={76} h={11} /></div>
      <div className="sk-heat" style={{ marginTop: 14 }}>{Array.from({ length: 140 }, (_, i) => <i key={i} className="sk" />)}</div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 32, marginBottom: 10 }}><Sk w={96} h={12} /><Sk w={72} h={11} /></div>
      <div className="sk-facts"><div><Sk w={150} /><Sk w={18} /></div><div><Sk w={118} /><Sk w={18} /></div><div><Sk w={132} /><Sk w={18} /></div></div>
    </div>
  );
}
