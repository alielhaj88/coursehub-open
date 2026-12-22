import type { AskedQuestion, Goal, Level, Outline, Practice, Size, Style } from "./spec";

/*
 * The answers given so far in Create a course, kept on the device so a reload or a detour doesn't lose them.
 * Shared by the question flow and the home page's spotlight, which starts a draft from a topic.
 */

const DRAFT_KEY = "coursehub:create-draft";

export type Draft = {
  step: number;
  topic: string; goals: Goal[]; outcome: string; level: Level | null; known: string;
  asked: { key: string; questions: AskedQuestion[] } | null;
  picks: Record<string, number[]>; other: Record<string, string>;
  size: Size | null; style: Style; practice: Practice[];
  include: string; reward: string;
  plan: { outline: Outline; sig: string; tier: "claude" | "gemini" } | null;
};
export const EMPTY_DRAFT: Draft = {
  step: 0, topic: "", goals: [], outcome: "", level: null, known: "", asked: null, picks: {}, other: {},
  size: null, style: "balanced", practice: ["checks", "examples", "cards"], include: "", reward: "", plan: null,
};

export const TOPIC_MAX = 200;
/** The shortest topic the flow accepts. */
export const topicReady = (topic: string) => topic.trim().length >= 2;

export function loadDraft(): Draft {
  try { const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null") as Partial<Draft> | null; return d ? { ...EMPTY_DRAFT, ...d } : EMPTY_DRAFT; }
  catch { return EMPTY_DRAFT; }
}
export const saveDraft = (d: Draft) => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); } catch { /* full or blocked */ } };
export const clearDraft = () => { try { localStorage.removeItem(DRAFT_KEY); } catch { /* blocked */ } };

/**
 * The draft to open the flow with when a topic is given somewhere else. The topic question is answered, so it opens
 * on the next one. The same topic again (or none) carries on where the saved draft stopped; a new topic starts over.
 */
export function draftForTopic(saved: Draft, topic: string): Draft {
  const t = topic.replace(/\s+/g, " ").trim().slice(0, TOPIC_MAX);
  if (!topicReady(t)) return saved;
  if (t.toLowerCase() === saved.topic.trim().toLowerCase()) return saved.step > 0 ? saved : { ...saved, step: 1 };
  return { ...EMPTY_DRAFT, topic: t, step: 1 };
}
