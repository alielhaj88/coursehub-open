import { Sk } from "@/components/shell/Skeleton";

/** The page head before the store hydrates (AppFrame `head`). */
export function LibrarySkeletonHead() {
  return (
    <header className="page-head" aria-busy="true">
      <div className="sk-col">
        <Sk w={104} h={22} />
        <Sk w={150} h={11} />
      </div>
      <div className="tools"><Sk w={360} h={30} style={{ borderRadius: "var(--r-md)" }} /></div>
    </header>
  );
}

/** Filters and tile frames before the store hydrates, shaped by how many courses exist. */
export function LibrarySkeletonBody({ count }: { count: number }) {
  const others = Math.min(Math.max(count - 1, 0), 4);
  return (
    <div className="loading" aria-busy="true" aria-label="Loading library">
      <div className="filters"><Sk w="100%" h={40} style={{ borderRadius: "var(--r-md)" }} /></div>
      {count > 0 && (
        <section className="grid" aria-hidden="true">
          <div className={count === 1 ? "tile hero solo" : "tile hero"}>
            <div className="hmap"><Sk w="100%" className="sk-fill" style={{ height: "100%" }} /></div>
            <div className="hbody">
              <div className="sk-col"><Sk w="46%" h={22} /><Sk w="70%" h={13} /></div>
              <Sk w={152} h={34} style={{ borderRadius: "var(--r-md)" }} />
            </div>
            <dl className="hfacts">
              {[72, 150, 170, 140].map(w => (
                <div key={w}><dt><Sk w={56} h={10} /></dt><dd><Sk w={w} h={13} /></dd></div>
              ))}
            </dl>
          </div>
          {Array.from({ length: others }, (_, i) => (
            <div className="tile" key={i}>
              <div className="tmap"><Sk w="100%" className="sk-fill" style={{ height: "100%" }} /></div>
              <div className="tbody"><Sk w="58%" h={14} /><Sk w="86%" h={11} style={{ marginTop: 6 }} /></div>
              <div className="tfoot"><Sk w="64%" h={11} /><Sk w="48%" h={11} /></div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
