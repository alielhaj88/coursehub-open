import { AppFrame } from "./AppFrame";
import { MobileHead } from "./MobileHead";
import { ScreenTransition } from "@/components/motion/RouteTransition";
import { Sk } from "./Skeleton";
import { CourseSkeleton } from "@/components/course/CourseSkeleton";

/* Suspense fallbacks for the routes that read `params`. They are the shared App Shell a client navigation shows
   while the URL-specific page streams in (cacheComponents + partial prefetching), so each one mirrors the
   screen's own loading state. They know nothing about the URL: reading it here would tie the shell to one link. */

export function CourseFallback() {
  return (
    <ScreenTransition of="course">
    <AppFrame className="course-pg" mobileHead={<MobileHead back="/library" backLabel="Library" />}>
      <nav className="crumbs" aria-hidden="true"><Sk w={150} h={12} /></nav>
      <header className="c-head" aria-busy="true">
        <div><Sk w={300} h={28} /><p className="sub"><Sk w={220} h={14} /></p><div className="meta"><i className="sk" style={{ width: 180, height: 14 }} /></div></div>
      </header>
      <CourseSkeleton />
    </AppFrame>
    </ScreenTransition>
  );
}

export function CertificateFallback() {
  return (
    <AppFrame active="trophies" className="cert-pg" mobileHead={<MobileHead back="/trophies" title="Certificate" />}>
      <span className="c-back" aria-hidden="true"><Sk w={80} h={12} /></span>
      <header className="c-top" aria-busy="true">
        <div><Sk w={280} h={26} /><p><Sk w={260} h={14} /></p></div>
      </header>
      <section className="stage viewer" aria-hidden="true"><div className="fit" style={{ aspectRatio: "1400 / 990" }}><Sk w="100%" h={0} style={{ height: "100%", borderRadius: 2 }} /></div></section>
    </AppFrame>
  );
}

export function LessonFallback() {
  return (
    <ScreenTransition of="lesson">
    <div className="lx" aria-busy="true">
      <aside className="lo" aria-hidden="true" />
      <div className="lm">
        <header className="lbar"><Sk w={180} h={12} /></header>
        <main className="lc">
          <div className="lc-in">
            <Sk w="55%" h={28} />
            <Sk w="100%" h={14} style={{ marginTop: 24 }} />
            <Sk w="92%" h={14} style={{ marginTop: 10 }} />
            <Sk w="96%" h={14} style={{ marginTop: 10 }} />
            <Sk w="70%" h={14} style={{ marginTop: 10 }} />
          </div>
        </main>
      </div>
    </div>
    </ScreenTransition>
  );
}
