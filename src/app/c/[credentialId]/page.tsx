import "@/styles/screens/cert.css";
import { PublicRecord } from "@/components/certificate/PublicRecord";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, cache, type ReactNode } from "react";
import { createClient } from "@supabase/supabase-js";
import { Brand } from "@/components/logo";
import { Icon } from "@/components/icons";
import { CertThumb } from "@/components/certificate/CertThumb";
import { completeView, type CertData } from "@/components/certificate/formats";
import { hasCourse, loadCourse } from "@/lib/content/load";
import { CREDENTIAL_RE } from "@/lib/domain/credential";
import { atLocalNoon, fmtDate } from "@/lib/domain/format";
import { parsePublicCertificate, publicCourseMeta, type PublicCertificate } from "@/lib/sync/merge";

/* The public, read-only certificate behind "Copy link". It reads one row through the get_public_certificate RPC with the
   publishable key on the server (no session) and renders certificate A centred on a minimal page. */

type Lookup = { ok: false } | { ok: true; cert: (PublicCertificate & { serial?: number }) | null };

/** The completer's calendar days, formatted the same on this server and in the viewer's browser.
    Rows published before completedOn existed fall back to the UTC day. */
const days = (c: PublicCertificate) => ({
  completed: atLocalNoon(c.completedOn ?? c.completedAt.slice(0, 10)),
  started: atLocalNoon(c.startedOn ?? c.startedAt.slice(0, 10)),
});

const lookup = cache(async (id: string): Promise<Lookup> => {
  if (!CREDENTIAL_RE.test(id)) return { ok: true, cert: null };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return { ok: false };
  try {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    const { data, error } = await db.rpc("get_public_certificate", { cid: id });
    if (error) return { ok: false };
    if (data == null) return { ok: true, cert: null };
    // a malformed row can't be rendered or verified: treat it as unverifiable, never crash
    const cert = parsePublicCertificate(data);
    return cert ? { ok: true, cert } : { ok: false };
  } catch {
    return { ok: false };
  }
});

export async function generateMetadata({ params }: PageProps<"/c/[credentialId]">): Promise<Metadata> {
  const { credentialId } = await params;
  const r = await lookup(credentialId);
  if (!r.ok) return { title: "Certificate", robots: { index: false } };
  if (!r.cert) return { title: "Certificate not found", robots: { index: false } };
  const c = r.cert;
  const title = `${c.recipientName} completed ${c.courseTitle}`;
  const description = `${c.lessons} lessons across ${c.sections.length} sections, completed ${fmtDate(days(c).completed)}. Credential ${credentialId}.`;
  return {
    title: { absolute: title }, description,
    openGraph: { title, description, type: "article", siteName: "CourseHub" },
    twitter: { card: "summary", title, description },
  };
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="pub">
      <header className="pub-top"><Brand /><span>Personal course record</span></header>
      <main className="pub-main">{children}</main>
    </div>
  );
}

async function PublicCertificate({ params }: { params: PageProps<"/c/[credentialId]">["params"] }) {
  const { credentialId } = await params;
  const r = await lookup(credentialId);
  if (!r.ok) {
    return (
      <Shell>
        <div className="pub-msg">
          <h1>Can&apos;t verify this certificate right now</h1>
          <p>The record couldn&apos;t be reached. Try the link again in a moment.</p>
          <p className="num">{credentialId}</p>
        </div>
      </Shell>
    );
  }
  if (!r.cert) notFound();
  const c = r.cert;
  const verified = (
    <p className="pub-ver">
      <span className="chip chip-success"><Icon name="check" />On record</span>
      <span>{c.recipientName} completed {c.courseTitle} on <span className="tnum">{fmtDate(days(c).completed)}</span></span>
    </p>
  );
  // a private course isn't in the build: its public copy carries enough to draw the sheet
  const meta = hasCourse(c.courseId) ? loadCourse(c.courseId).meta : publicCourseMeta(c);
  const sizes = meta?.sections.length === c.sections.length ? meta.sections.map(s => s.lessons.length) : [];
  const record = <PublicRecord name={c.recipientName} course={c.courseTitle} lessons={c.lessons} sections={c.sections.map((title, i) => ({ title, lessons: sizes[i] }))} />;
  if (!meta) {
    return <Shell><div className="pub-msg">{verified}<p className="num">{credentialId}</p></div>{record}</Shell>;
  }
  const data: CertData = {
    recipientName: c.recipientName, courseTitle: c.courseTitle, courseSubtitle: meta.subtitle, code: c.code, credentialId,
    completedAt: days(c).completed, startedAt: days(c).started, sections: c.sections, lessons: c.lessons, courseId: c.courseId,
    view: completeView(meta), serial: c.serial,
  };
  return (
    <Shell>
      <div className="pub-sheet"><CertThumb data={data} /></div>
      {verified}
      {record}
    </Shell>
  );
}

export default function PublicCertificatePage({ params }: PageProps<"/c/[credentialId]">) {
  return (
    <Suspense fallback={<Shell><div className="pub-sheet" aria-busy="true" /></Shell>}>
      <PublicCertificate params={params} />
    </Suspense>
  );
}
