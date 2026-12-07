"use client";
import "@/styles/screens/cert.css";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AppFrame } from "@/components/shell/AppFrame";
import { MobileHead } from "@/components/shell/MobileHead";
import { Sk } from "@/components/shell/Skeleton";
import { toast } from "@/components/shell/Toasts";
import { Icon } from "@/components/icons";
import { useCourse } from "@/components/providers";
import { useApp, useCertificate, useCourseView, useHydrated } from "@/lib/store/hooks";
import { useSyncStatus } from "@/lib/sync/engine";
import { fmtDate, fmtMonthYear, plural } from "@/lib/domain/format";
import { CertThumb } from "./CertThumb";
import { FMT, FMT_INFO, type CertData, type Fmt } from "./formats";
import { ShareMenu, imageAction } from "./ShareMenu";
import { useCertData } from "./useCertData";
import { NamePrompt } from "./NamePrompt";
import { describeCourse } from "./describe";
import { CertNotice } from "./CertNotice";

/** Sync is configured in this build (inlined at build time, so the server and the client agree). */
const SYNC_CONFIGURED = !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

type LinkState = { ok: boolean; hint?: { text: string; cta: string } };

/** Whether a copied /c/ link will verify: only once the public copy is uploaded, which needs sync and a sign-in. */
function useLinkState(): LinkState {
  const state = useSyncStatus(s => s.state), certError = useSyncStatus(s => s.certError);
  if (!SYNC_CONFIGURED) return { ok: false, hint: { text: "Shared links verify once sync is set up.", cta: "Set up sync" } };
  if (state === "signed-out") return { ok: false, hint: { text: "A shared link needs sync, which is private to this app's owner. You can still download the image.", cta: "Settings" } };
  if (state === "needs-setup") return { ok: false, hint: { text: "Finish setting up sync so a shared link can verify.", cta: "Finish setup" } };
  // "local" here is the moment before the session is known: don't flash a warning.
  if (certError) return { ok: true, hint: { text: "The public copy hasn't uploaded yet. The link verifies after the next sync.", cta: "Open Settings" } };
  return { ok: true };
}

function LinkHint({ link, className }: { link: LinkState; className: string }) {
  if (!link.hint) return null;
  return (
    <p className={`c-linkhint ${className}`} id={`c-linkhint-${className}`}>
      <Icon name={link.ok ? "refresh" : "lock"} className="ic-sm" />
      <span>{link.hint.text} <Link href="/settings">{link.hint.cta}</Link></span>
    </p>
  );
}

function CopyLink({ id, link, hintId, off }: { id: string; link: LinkState; hintId: string; off?: boolean }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}/c/${id}`);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast({ title: "Couldn't copy the link", sub: `${location.origin}/c/${id}` });
    }
  };
  return (
    <button type="button" className="btn" onClick={copy} disabled={!link.ok || off} aria-describedby={link.hint ? `c-linkhint-${hintId}` : undefined}>
      <Icon name={copied ? "check" : "external"} /><span aria-live="polite">{copied ? "Copied" : "Copy link"}</span>
    </button>
  );
}

/** A database course's certificate has no public copy until a signed-in person asks for one. */
function PublicLink({ courseId, on }: { courseId: string; on: boolean }) {
  const set = useApp(s => s.setPublicLink);
  const state = useSyncStatus(s => s.state), certError = useSyncStatus(s => s.certError);
  // a visitor can't publish anything; without sync configured there is nowhere to publish to
  if (state === "signed-out") return null;
  return (
    <section className="c-public" aria-label="Public link">
      <p>
        <Icon name={on ? "external" : "lock"} className="ic-sm" />
        <span>{on
          ? "Public link on. Anyone who has it sees your name, the course title, section titles and dates."
          : state !== "synced" && state !== "syncing" && certError
            ? "Public link off. An earlier link stays live until the next successful sync."
            : "This certificate has no public link."}</span>
      </p>
      <button type="button" className="btn btn-sm" onClick={() => set(courseId, !on)}>{on ? "Turn off public link" : "Create public link"}</button>
    </section>
  );
}

/** A ready-to-paste course summary for a profile's certifications section (e.g. LinkedIn). */
function Description({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast({ title: "Couldn't copy the description" });
    }
  };
  return (
    <section className="c-desc" aria-label="Course description">
      <h3 className="section-head"><span style={{ color: "var(--ink)", fontSize: "var(--t-13)", fontWeight: 600 }}>Course description</span><span>For LinkedIn or a résumé</span></h3>
      <p className="c-desc-text">{text}</p>
      <button type="button" className="btn btn-sm" onClick={copy}><Icon name={copied ? "check" : "external"} /><span aria-live="polite">{copied ? "Copied" : "Copy description"}</span></button>
    </section>
  );
}

function Format({ fmt, data, off }: { fmt: Fmt; data: CertData; off?: boolean }) {
  const F = FMT[fmt], { name, ratio } = FMT_INFO[fmt];
  return (
    <figure className="fmt" style={{ "--ar": F.W / F.H } as React.CSSProperties}>
      <CertThumb fmt={fmt} data={data} className="fmt-frame" />
      <figcaption>
        <span className="fmt-l"><b>{name}</b><span className="num">{ratio} · {F.W} × {F.H}</span></span>
        <span className="fmt-acts">
          <button type="button" className="btn btn-ghost btn-icon btn-sm" aria-label={`Share ${name} image`} disabled={off} onClick={() => imageAction("share", fmt, data)}><Icon name="share" /></button>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" aria-label={`Download ${name} image`} disabled={off} onClick={() => imageAction("download", fmt, data)}><Icon name="download" /></button>
        </span>
      </figcaption>
    </figure>
  );
}

/** The certificate page (design/screens/cert-engineered.html): the A4 sheet on the Mac, the story on iPhone, share formats below. */
export function CertificatePage({ courseId }: { courseId: string }) {
  const meta = useCourse(courseId)!;
  const hydrated = useHydrated();
  const { data, earned } = useCertData(meta);
  const { view } = useCourseView(meta);
  const link = useLinkState();
  const cert = useCertificate(courseId);
  const linkOn = !meta.private || cert?.publicLink === true;
  const phone = () => matchMedia("(max-width: 760px)").matches;
  const named = data.recipientName.trim().length > 0;

  const mobileHead = (
    <MobileHead back="/trophies" title="Certificate" actions={earned && hydrated
      ? <button type="button" className="btn btn-ghost btn-icon" aria-label="Share" disabled={!named} onClick={() => imageAction("share", "story", data)}><Icon name="share" /></button>
      : undefined} />
  );

  if (!hydrated) {
    return (
      <AppFrame active="trophies" className="cert-pg" mobileHead={mobileHead}>
        <Link className="c-back" href="/trophies"><Icon name="left" />Trophies</Link>
        <header className="c-top" aria-busy="true">
          <div><h1>{meta.title}</h1><p><Sk w={260} h={14} /></p></div>
        </header>
        <section className="stage viewer" aria-label="Certificate"><div className="fit" style={{ aspectRatio: "1400 / 990" }}><Sk w="100%" h={0} style={{ height: "100%", borderRadius: 2 }} /></div></section>
      </AppFrame>
    );
  }

  if (!earned) {
    const left = view.toFinish;
    return (
      <AppFrame active="trophies" className="cert-pg" mobileHead={mobileHead}>
        <Link className="c-back" href="/trophies"><Icon name="left" />Trophies</Link>
        <header className="c-top"><div><h1>{meta.title}</h1><p><span className="chip"><Icon name="lock" />Not earned yet</span></p></div></header>
        <section className="empty" aria-label="Certificate locked"><div className="empty-in">
          <div className="cthumb-wrap"><CertThumb data={data} locked /></div>
          <h2>Not earned yet</h2>
          <p>The certificate unlocks at the finish: <span className="num">{left}</span> {plural(left, "lesson")} to go.</p>
          <Link className="btn btn-primary" href={`/courses/${courseId}`}><Icon name="play" />{view.started ? "Continue course" : "Start course"}</Link>
        </div></section>
      </AppFrame>
    );
  }

  return (
    <AppFrame active="trophies" className="cert-pg" mobileHead={mobileHead}>
      <Link className="c-back" href="/trophies"><Icon name="left" />Trophies</Link>
      <header className="c-top">
        <div>
          <h1>{meta.title}</h1>
          <p><span className="chip chip-success"><Icon name="check" />Completed</span><span className="tnum">{fmtDate(data.completedAt)}</span><span className="faint">·</span><span className="num">{data.credentialId}</span></p>
        </div>
        <div className="c-actions">
          {linkOn && <CopyLink id={data.credentialId} link={link} hintId="desk" off={!named} />}
          <button type="button" className="btn" disabled={!named} onClick={() => imageAction("download", "a4", data)}><Icon name="download" />Download image</button>
          <ShareMenu data={data} disabled={!named} className={named ? "btn btn-primary" : "btn"} />
        </div>
      </header>
      {named ? linkOn && <LinkHint link={link} className="desk" /> : <NamePrompt />}
      {meta.private && named && <PublicLink courseId={courseId} on={linkOn} />}

      <section className="stage viewer" aria-label="Certificate">
        <CertThumb fmt="a4" data={data} draw className="fit fit-desk" />
        <CertThumb fmt="story" data={data} draw className="fit fit-phone" />
      </section>
      <CertNotice />

      <div className="m-actions">
        <ShareMenu data={data} up disabled={!named} />
        <button type="button" className="btn" disabled={!named} onClick={() => imageAction("download", phone() ? "story" : "a4", data)}><Icon name="download" />Download</button>
        {linkOn && <CopyLink id={data.credentialId} link={link} hintId="phone" off={!named} />}
        {named && linkOn && <LinkHint link={link} className="phone" />}
      </div>
      <section className="m-facts" aria-label="Details">
        <dl className="facts">
          <div><dt>Recipient</dt><dd>{data.recipientName}</dd></div>
          <div><dt>Lessons</dt><dd><span className="num">{data.lessons}</span> across <span className="num">{data.sections.length}</span> sections</dd></div>
          <div><dt>Started</dt><dd className="tnum">{fmtMonthYear(data.startedAt)}</dd></div>
          <div><dt>Completed</dt><dd className="tnum">{fmtDate(data.completedAt)}</dd></div>
          <div><dt>Credential ID</dt><dd className="num">{data.credentialId}</dd></div>
        </dl>
      </section>

      <Description text={describeCourse(meta, data.completedAt)} />

      <section className="formats" aria-label="Share formats">
        <h3 className="section-head"><span style={{ color: "var(--ink)", fontSize: "var(--t-13)", fontWeight: 600 }}>Share formats</span><span>Recomposed for each size</span></h3>
        <div className="fmt-row">
          <Format fmt="feed" data={data} off={!named} />
          <Format fmt="link" data={data} off={!named} />
          <Format fmt="story" data={data} off={!named} />
        </div>
      </section>
    </AppFrame>
  );
}
