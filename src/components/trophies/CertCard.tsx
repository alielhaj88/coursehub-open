"use client";
import { useSyncExternalStore } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { CertThumb } from "@/components/certificate/CertThumb";
import { imageAction } from "@/components/certificate/ShareMenu";
import { useCertData } from "@/components/certificate/useCertData";
import type { CourseMeta } from "@/lib/content/schema";

const PHONE = "(max-width: 760px)";
const onPhoneChange = (cb: () => void) => { const m = matchMedia(PHONE); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); };
/** On a phone the shelf shows the 4:5 composition: a tall card like the mockup's, with type large enough to read. */
const usePhone = () => useSyncExternalStore(onPhoneChange, () => matchMedia(PHONE).matches, () => false);

/** One earned certificate: the scaled sheet (lifts on hover, opens its page) with Share image and Download below. */
export function CertCard({ meta }: { meta: CourseMeta }) {
  const { data } = useCertData(meta);
  const phone = usePhone();
  const lessons = data.lessons, sections = data.sections.length;
  return (
    <figure>
      <Link className="tcert" href={`/trophies/${meta.id}`} aria-label={`Open certificate: ${meta.title}`}>
        <CertThumb data={data} fmt={phone ? "feed" : "a4"} />
      </Link>
      <figcaption className="cap">
        <span><span className="num">{sections}</span> sections · <span className="num">{lessons}</span> lessons</span>
        <span className="acts">
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => imageAction("share", "a4", data)}><Icon name="share" className="ic-sm" />Share image</button>
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => imageAction("download", "a4", data)}><Icon name="download" className="ic-sm" />Download</button>
        </span>
      </figcaption>
    </figure>
  );
}
