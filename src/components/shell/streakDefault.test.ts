import { afterEach, describe, expect, it, vi } from "vitest";
import { themeScript } from "@/app/theme-script";
import { STREAK_KEY, streakHidden, type StreakChoice } from "./streakDefault";

const SESSION = "a=b; sb-abcd-auth-token.0=base64-eyJ";

/** Runs the real before-paint script and says whether it left the panel hidden. */
function beforePaint(choice: StreakChoice, cookie: string): boolean {
  const dataset: Record<string, string> = {};
  vi.stubGlobal("document", { documentElement: { dataset }, cookie, querySelectorAll: () => [{ setAttribute() {} }] });
  vi.stubGlobal("window", { addEventListener() {} });
  vi.stubGlobal("location", { search: "" });
  vi.stubGlobal("localStorage", { getItem: (k: string) => (k === STREAK_KEY ? choice : null) });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {} }));
  (0, eval)(themeScript);
  return dataset.streak === "hidden";
}
afterEach(() => vi.unstubAllGlobals());

describe("the streak panel's starting state", () => {
  it("is hidden for visitors and shown with an account", () => {
    expect(streakHidden(null, true)).toBe(true);
    expect(streakHidden(null, false)).toBe(false);
  });
  it("follows the person's own choice either way", () => {
    expect(streakHidden("shown", true)).toBe(false);
    expect(streakHidden("hidden", false)).toBe(true);
  });
  it("is the same before paint as after", () => {
    for (const choice of [null, "shown", "hidden"] as const) {
      expect(beforePaint(choice, "")).toBe(streakHidden(choice, true));
      expect(beforePaint(choice, SESSION)).toBe(streakHidden(choice, false));
    }
  });
});
