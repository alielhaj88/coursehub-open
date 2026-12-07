"use client";
import Link from "next/link";
import { CertThumb } from "@/components/certificate/CertThumb";
import { useCertData } from "@/components/certificate/useCertData";
import type { CourseView } from "@/lib/domain/derive";
import { plural } from "@/lib/domain/format";

/** Nothing earned yet: one quiet panel with the focus course's locked certificate. */
export function TrophiesEmpty({ view }: { view: CourseView }) {
  const { data } = useCertData(view.meta);
  const n = view.toFinish;
  return (
    <section className="t-empty" aria-label="Certificates">
      <div className="t-thumb"><CertThumb data={data} locked /></div>
      <div className="t-copy">
        <h2>Your first certificate is <span className="num">{n}</span> {plural(n, "lesson")} away.</h2>
        <p>Finish {view.meta.title} and it appears here, ready to share.</p>
        <Link className="btn btn-primary" href={`/courses/${view.meta.id}`}>{view.started ? "Continue course" : "Start course"}</Link>
      </div>
    </section>
  );
}
