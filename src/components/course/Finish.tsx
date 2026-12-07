"use client";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { CertThumb } from "@/components/certificate/CertThumb";
import { useCertData } from "@/components/certificate/useCertData";
import type { CourseView } from "@/lib/domain/derive";

/** The Finish panel: reward with its why, and the certificate (locked and greyed until the finish). */
export function Finish({ view, reward, why, onEditReward }: { view: CourseView; reward: string; why?: string; onEditReward: () => void }) {
  const { data, earned: issued } = useCertData(view.meta);
  const earned = view.complete;
  const left = view.toFinish;

  const thumb = (
    <div className="cert-wrap" aria-label={earned ? "Certificate preview" : "Certificate preview, locked"}>
      <CertThumb data={data} locked={!issued} />
    </div>
  );

  return (
    <section className="panel finish" aria-label="Finish">
      <header className="panel-head">
        <div className="l">
          <svg className="ic" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" /><circle cx="8" cy="8" r="3.25" /></svg><h3>Finish</h3>
        </div>
        <span>{earned ? "Finished" : <><span className="num">{left}</span> {left === 1 ? "lesson" : "lessons"} to go</>}</span>
      </header>
      <div className="fin-body">
        <div className="reward-blk">
          <span className="k-label"><Icon name="gift" />Reward</span>
          <b>{reward}</b>
          {why && <p>{why}</p>}
          <button type="button" className="btn btn-ghost btn-icon btn-sm" aria-label="Edit reward" onClick={onEditReward}><Icon name="edit" /></button>
        </div>
        <div className="cert-blk">
          <span className="k-label hide-m"><Icon name="cert" />Certificate</span>
          {earned ? <Link href={`/trophies/${view.meta.id}`} aria-label="View certificate">{thumb}</Link> : thumb}
          <p className="cert-cap">
            <b className="show-m">Certificate</b>
            {earned ? <Link href={`/trophies/${view.meta.id}`}>View certificate</Link> : (
              <><Icon name="lock" className="ic-sm" /><span>Unlocks at the finish · <span className="num">{left}</span> {left === 1 ? "lesson" : "lessons"} to go</span></>
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
