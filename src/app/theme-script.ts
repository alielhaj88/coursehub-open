import { STREAK_KEY } from "@/components/shell/streakDefault";
import { SESSION_COOKIE } from "@/lib/sync/session-cookie";

// Runs before paint. Theme follows the system unless the user set an override
// (localStorage "coursehub:theme" = "light" | "dark"). A `?theme=light|dark` query param
// wins for the current page load only (used for QA screenshots) and is never persisted.
export const themeScript = `(() => {
  const k = "coursehub:theme";
  const q = new URLSearchParams(location.search).get("theme");
  const apply = () => {
    let o = q === "light" || q === "dark" ? q : null;
    if (!o) { try { o = localStorage.getItem(k); } catch (e) {} }
    const t = o === "light" || o === "dark" ? o : (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
    document.documentElement.dataset.theme = t;
    // every theme-color meta (the viewport export adds one per color scheme) gets the resolved theme's colour
    const ms = document.querySelectorAll('meta[name="theme-color"]');
    if (!ms.length) { const m = document.createElement("meta"); m.setAttribute("name", "theme-color"); document.head.prepend(m); }
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", t === "light" ? "#FBFBFA" : "#0A0A0B"));
  };
  apply();
  // sidebar (app sidebar and lesson outline) hidden on this device: set before paint so it never flashes
  try { if (localStorage.getItem("coursehub:outline") === "hidden") document.documentElement.dataset.outline = "hidden"; } catch (e) {}
  // Today's streak panel: the person's choice, else hidden without an account (railPref.ts keeps it in step after this)
  let streak = null;
  try { streak = localStorage.getItem("${STREAK_KEY}"); } catch (e) {}
  if (streak === "hidden" || (streak !== "shown" && !${SESSION_COOKIE}.test(document.cookie))) document.documentElement.dataset.streak = "hidden";
  matchMedia("(prefers-color-scheme: light)").addEventListener("change", apply);
  window.addEventListener("storage", (e) => { if (e.key === k) apply(); });
  window.__applyTheme = apply;
})();`;
