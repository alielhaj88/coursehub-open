"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import { activeFromPath } from "./active";

const ROOT = new Set(["today", "library", "practice", "trophies", "settings"]);

/** iPhone tab bar: port of `tabbar(active)` from design/ch.js. Search lives in each page's m-head (SearchAction), not here. */
export function Tabbar({ active }: { active?: string }) {
  const pathname = usePathname();
  const a = active ?? activeFromPath(pathname);
  // A course page lives under Library (course.html uses tabbar("library")).
  const current = a && !ROOT.has(a) ? "library" : a;

  const t = (id: string, label: string, ic: IconName, href: string) => (
    <Link href={href} aria-current={current === id ? "page" : undefined}>
      <Icon name={ic} />
      {label}
    </Link>
  );
  return (
    <nav className="tabbar" aria-label="Tabs">
      {t("today", "Today", "today", "/")}
      {t("library", "Library", "library", "/library")}
      {t("practice", "Practice", "practice", "/practice")}
      {t("trophies", "Trophies", "trophy", "/trophies")}
    </nav>
  );
}
