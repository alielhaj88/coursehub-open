"use client";
import { useMemo } from "react";
import type { CourseMeta } from "@/lib/content/schema";
import { useApp, useCertificate, useCourseView } from "@/lib/store/hooks";
import { useMe } from "@/components/shell/useMe";
import { completeView, maskedCredential, type CertData } from "./formats";

/** The certificate data for a course from the store: earned (with its record) or the locked preview. */
export function useCertData(meta: CourseMeta): { data: CertData; earned: boolean } {
  const cert = useCertificate(meta.id);
  const { view, override } = useCourseView(meta);
  const { name } = useMe();
  const certs = useApp(s => s.records.certificate);
  const full = useMemo(() => completeView(meta), [meta]);
  return useMemo(() => {
    // "No. 001": this certificate's place among all of the recipient's certificates
    const serial = cert ? Object.values(certs).filter(c => !c.deleted && c.completedAt <= cert.completedAt).length : undefined;
    const data: CertData = {
      recipientName: cert?.recipientName ?? name, courseTitle: meta.title, courseSubtitle: meta.subtitle, code: meta.code,
      credentialId: cert?.credentialId ?? maskedCredential(meta.code),
      completedAt: cert?.completedAt ?? "", startedAt: override?.startedAt ?? cert?.completedAt ?? "",
      sections: meta.sections.map(s => s.title), lessons: view.total, courseId: meta.id,
      view: cert ? full : view, serial,
    };
    return { data, earned: !!cert };
  }, [cert, certs, name, meta, override?.startedAt, view, full]);
}
