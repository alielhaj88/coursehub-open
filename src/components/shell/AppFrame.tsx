import type { ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import { Tabbar } from "./Tabbar";
import { OfflineBanner, PausedPanel } from "./OfflineBanner";

/**
 * The app shell for every page except lessons: `.app` grid with the sidebar, the iPhone m-head,
 * `<main>`, an optional right rail and the tab bar, in the mockups' DOM order.
 * `active` overrides the item derived from the pathname ("today", "library", "trophies", "settings" or a course id).
 * `head` (the page's `.page-head`) sits between the offline banner and the paused-database panel, as in states.html.
 */
export function AppFrame({
  active, head, rail, railLabel, mobileHead, className, mainClassName, children,
}: {
  active?: string; head?: ReactNode; rail?: ReactNode; railLabel?: string; mobileHead?: ReactNode;
  className?: string; mainClassName?: string; children: ReactNode;
}) {
  const cls = ["app", rail ? "has-rail" : "", className ?? ""].filter(Boolean).join(" ");
  return (
    <div className={cls}>
      <Sidebar active={active} />
      {mobileHead}
      <main className={mainClassName ? `main ${mainClassName}` : "main"}>
        <OfflineBanner />
        {head}
        <PausedPanel />
        {children}
      </main>
      {rail && <aside className="rail" aria-label={railLabel}>{rail}</aside>}
      <Tabbar active={active} />
    </div>
  );
}
