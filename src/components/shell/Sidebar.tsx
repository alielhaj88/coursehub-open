"use client";
import Link from "next/link";
import { useMemo } from "react";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import { LogoMark } from "@/components/logo";
import { useCourses } from "@/components/providers";
import { usePalette } from "@/components/palette/usePalette";
import { useApp, useHydrated } from "@/lib/store/hooks";
import { deriveCourse } from "@/lib/domain/derive";
import { activeFromPath } from "./active";
import { useMe } from "./useMe";
import { Sk } from "./Skeleton";

const SK_WIDTHS = [108, 92, 100];

/** Desktop sidebar: port of `nav(active)` from design/ch.js. */
export function Sidebar({ active }: { active?: string }) {
  const pathname = usePathname();
  const current = active ?? activeFromPath(pathname);
  const hydrated = useHydrated();
  const courses = useCourses();
  const completion = useApp(s => s.records.completion);
  const openPalette = usePalette(s => s.open);
  const me = useMe();

  const inProgress = useMemo(() => {
    const done = new Map<string, Set<string>>();
    for (const c of Object.values(completion)) {
      if (c.deleted) continue;
      if (!done.has(c.courseId)) done.set(c.courseId, new Set());
      done.get(c.courseId)!.add(c.lessonId);
    }
    return courses.map(c => deriveCourse(c, done.get(c.id) ?? new Set())).filter(v => v.started && !v.complete);
  }, [courses, completion]);

  const item = (id: string, label: string, ic: IconName, href: string) => (
    <Link className="nav-item" href={href} aria-current={current === id ? "page" : undefined}>
      <Icon name={ic} />
      {label}
    </Link>
  );

  return (
    <nav className="nav" aria-label="Primary">
      <div className="brand"><LogoMark />CourseHub</div>
      <button type="button" className="nav-item nav-search" onClick={openPalette}>
        <Icon name="search" />Search<kbd>⌘K</kbd>
      </button>
      {item("today", "Today", "today", "/")}
      {item("library", "Library", "library", "/library")}
      {item("practice", "Practice", "practice", "/practice")}
      {item("trophies", "Trophies", "trophy", "/trophies")}
      {!hydrated ? (
        courses.length > 0 && (
          <>
            <div className="nav-group">In progress</div>
            {SK_WIDTHS.slice(0, Math.min(courses.length, 3)).map(w => (
              <div className="sk-nav" key={w}><Sk w={w} /><Sk w={22} h={10} /></div>
            ))}
          </>
        )
      ) : (
        inProgress.length > 0 && (
          <>
            <div className="nav-group">In progress</div>
            {inProgress.map(v => (
              <Link key={v.meta.id} className="nav-item nav-course" href={`/courses/${v.meta.id}`} aria-current={current === v.meta.id ? "page" : undefined}>
                <span>{v.meta.title}</span>
                <span className="num">{v.pct}%</span>
              </Link>
            ))}
          </>
        )
      )}
      <div className="nav-spacer" />
      {item("settings", "Settings", "settings", "/settings")}
      <div className="nav-me">
        <span className="avatar">{me.initials || "G"}</span>
        {me.name || "Guest"}
      </div>
    </nav>
  );
}
