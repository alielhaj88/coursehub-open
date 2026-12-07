"use client";
import { create } from "zustand";

/** Open state of the command palette (⌘K on desktop, the Search tab's sheet on iPhone). */
type PaletteState = { isOpen: boolean; open: () => void; close: () => void; toggle: () => void };

export const usePalette = create<PaletteState>(set => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
  toggle: () => set(s => ({ isOpen: !s.isOpen })),
}));
