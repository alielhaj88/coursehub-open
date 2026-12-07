"use client";
import "@/styles/screens/cert.css";
import "@/styles/screens/trophies.css";
import { AppFrame } from "@/components/shell/AppFrame";
import { MobileHead, SearchAction } from "@/components/shell/MobileHead";
import { Sk } from "@/components/shell/Skeleton";
import { useCourses } from "@/components/providers";
import { useApp, useHydrated } from "@/lib/store/hooks";
import { useTodayCourses } from "@/components/today/useTodayCourses";
import { pickFocus } from "@/components/today/focus";
import { plural } from "@/lib/domain/format";
import { CertCard } from "./CertCard";
import { Ledger } from "./Ledger";
import { Slot } from "./Slot";
import { TrophiesEmpty } from "./TrophiesEmpty";

const mobileHead = <MobileHead title="Trophies" actions={<SearchAction />} />;

function Skeleton() {
  return (
    <AppFrame
      active="trophies" mainClassName="tro" mobileHead={mobileHead}
      head={<header className="page-head" aria-busy="true"><h1>Trophies</h1><Sk w={300} h={12} /></header>}
    >
      <div className="certs" aria-hidden="true">
        {[0, 1].map(i => <Sk key={i} w="100%" className="sk-fill" style={{ aspectRatio: "1.414", height: "auto", borderRadius: "var(--r-lg)" }} />)}
      </div>
    </AppFrame>
  );
}

/** Trophies (design/screens/trophies.html): earned certificates, the rewards ledger and the locked slots. */
export function Trophies() {
  const hydrated = useHydrated();
  return hydrated ? <Ready /> : <Skeleton />;
}

function Ready() {
  const courses = useCourses();
  const { items, last } = useTodayCourses(courses);
  const overrides = useApp(s => s.records.override);

  const earned = items.filter(x => x.cert).sort((a, b) => b.cert!.completedAt.localeCompare(a.cert!.completedAt));
  const locked = items.filter(x => !x.cert);
  const claimed = earned.filter(x => overrides[x.view.meta.id]?.rewardClaimedAt).length;
  const lessons = items.reduce((n, x) => n + x.view.done, 0);
  const focus = pickFocus(locked, last);
  // the empty panel already shows the focus course, so its slot would only repeat it
  const slots = earned.length ? locked : locked.filter(x => x !== focus);

  return (
    <AppFrame
      active="trophies" mainClassName="tro" mobileHead={mobileHead}
      head={
        <header className="page-head">
          <h1>Trophies</h1>
          <p className="tally">
            <span><span className="num">{earned.length}</span>{plural(earned.length, "certificate")}</span>
            <span><span className="num">{claimed}</span>{plural(claimed, "reward")} claimed</span>
            <span><span className="num">{lessons}</span>{plural(lessons, "lesson")} finished</span>
          </p>
        </header>
      }
    >
      {earned.length ? (
        <>
          <section aria-label="Certificates">
            <div className="certs">{earned.map(x => <CertCard key={x.view.meta.id} meta={x.view.meta} />)}</div>
          </section>
          <section className="blk" aria-labelledby="rw-h">
            <div className="section-head blk-h"><h2 id="rw-h">Rewards unlocked</h2><span>Set by you, earned at the finish</span></div>
            <Ledger rows={earned} />
          </section>
        </>
      ) : focus ? (
        <TrophiesEmpty view={focus.view} />
      ) : null}

      {slots.length > 0 && (
        <section className="blk" aria-labelledby="ip-h">
          <div className="section-head blk-h">
            <h2 id="ip-h">In progress</h2>
            <span><span className="num">{locked.length}</span> {plural(locked.length, "certificate")} still to earn</span>
          </div>
          <div className="slots">{slots.map(x => <Slot key={x.view.meta.id} view={x.view} reward={x.reward} />)}</div>
        </section>
      )}
    </AppFrame>
  );
}
