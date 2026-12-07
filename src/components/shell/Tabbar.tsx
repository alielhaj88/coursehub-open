"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import { usePalette } from "@/components/palette/usePalette";
import { activeFromPath } from "./active";

const ROOT = new Set(["today", "library", "trophies", "settings"]);

/** iPhone tab bar: port of `tabbar(active)` from design/ch.js. Search opens the palette sheet. */
export function Tabbar({ active }: { active?: string }) {
  const pathname = usePathname();
  const paletteOpen = usePalette(s => s.isOpen);
  const openPalette = usePalette(s => s.open);
  const a = active ?? activeFromPath(pathname);
  // A course page lives under Library (course.html uses tabbar("library")).
  const current = paletteOpen ? undefined : a && !ROOT.has(a) ? "library" : a;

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
      {t("trophies", "Trophies", "trophy", "/trophies")}
      <button type="button" onClick={openPalette} aria-haspopup="dialog" aria-expanded={paletteOpen}>
        <Icon name="search" />
        Search
      </button>
    </nav>
  );
}
