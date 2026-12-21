import { describe, expect, it } from "vitest";
import { isSidebarShortcut, typingIn } from "./sidebarPref";

const el = (tagName: string, opts: { editable?: boolean; inside?: string[] } = {}) => ({
  tagName,
  isContentEditable: !!opts.editable,
  closest: (sel: string) => (opts.inside ?? []).some(s => sel.includes(s)) ? {} : null,
}) as unknown as EventTarget;

const key = (k: string, mods: Partial<Record<"metaKey" | "ctrlKey" | "shiftKey" | "altKey" | "repeat", boolean>> = {}, target: EventTarget | null = el("BODY")) =>
  ({ key: k, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, repeat: false, target, ...mods });

describe("sidebar shortcut", () => {
  it("is ⌘B on the Mac and Ctrl+B elsewhere, either case", () => {
    expect(isSidebarShortcut(key("b", { metaKey: true }))).toBe(true);
    expect(isSidebarShortcut(key("b", { ctrlKey: true }))).toBe(true);
    expect(isSidebarShortcut(key("B", { metaKey: true }))).toBe(true);
  });

  it("ignores B alone, other modifiers, other keys and held-down repeats", () => {
    expect(isSidebarShortcut(key("b"))).toBe(false);
    expect(isSidebarShortcut(key("b", { metaKey: true, shiftKey: true }))).toBe(false);
    expect(isSidebarShortcut(key("b", { metaKey: true, altKey: true }))).toBe(false);
    expect(isSidebarShortcut(key("k", { metaKey: true }))).toBe(false);
    expect(isSidebarShortcut(key("b", { metaKey: true, repeat: true }))).toBe(false);
  });

  it("leaves ⌘B to text fields, editable areas and code editors", () => {
    for (const t of [el("INPUT"), el("TEXTAREA"), el("SELECT"), el("DIV", { editable: true }), el("SPAN", { inside: [".cm-editor"] }), el("DIV", { inside: ['[role="textbox"]'] })]) {
      expect(typingIn(t)).toBe(true);
      expect(isSidebarShortcut(key("b", { metaKey: true }, t))).toBe(false);
    }
  });

  it("works from buttons, links and the page itself", () => {
    for (const t of [el("BUTTON"), el("A"), el("BODY"), null]) expect(isSidebarShortcut(key("b", { metaKey: true }, t))).toBe(true);
  });
});
