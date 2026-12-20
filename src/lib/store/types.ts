export type Base = { updatedAt: string; deleted?: boolean };
export type Completion = Base & { courseId: string; lessonId: string; completedAt: string; rating?: "nailed" | "mostly" | "revisit" };
export type Note = Base & { id: string; courseId: string; lessonId: string; body: string; createdAt: string };
export type CourseOverride = Base & {
  courseId: string; reward?: string; rewardWhy?: string; rewardSetAt?: string;
  lessonOrder?: Record<string, string[]>; rewardClaimedAt?: string | null; startedAt?: string; celebrated?: string[];
  /** set while the course is archived: hidden from the library until restored (null/absent = visible) */
  archivedAt?: string | null;
};
export type Certificate = Base & { courseId: string; credentialId: string; recipientName: string; completedAt: string; issuedAt: string;
  /** private courses only: true publishes the /c/ copy, false removes it. Public courses always publish. */
  publicLink?: boolean;
};
export type ExerciseWork = Base & { courseId: string; lessonId: string; text: string; photos: string[]; steps: number[]; passed?: boolean;
  /** troubleshooting cases and scenarios: what was committed before the key opened, and the self-score */
  commits?: Record<string, { text: string; score?: string }>; rating?: Completion["rating"] };
export type Profile = Base & { recipientName: string };

/** What kind of practice produced an attempt. Weights in lib/practice/mastery. */
export type ItemKind = "choice" | "numeric" | "written" | "card" | "step" | "lab" | "predict" | "code";
export type AttemptSource = "lesson" | "review" | "tutor";
/** One answer, written once and never edited (so devices can't clash). Mastery is worked out from these. */
export type Attempt = Base & {
  id: string; courseId: string; lessonId: string; itemId: string; kind: ItemKind; concepts: string[];
  /** 0 to 1, partial credit allowed */
  score: number;
  /** the first answer to this item in this sitting (retries count for less) */
  first: boolean; source: AttemptSource; at: string;
  /** a short copy of the answer, capped */
  answer?: string;
  /** AI grade summary for written answers */
  note?: string;
};
/** An item's place in the review queue (FSRS card state). Keyed courseId/itemId. */
export type Review = Base & {
  courseId: string; itemId: string; lessonId: string; due: string; stability: number; difficulty: number;
  reps: number; lapses: number; state: number; last?: string; elapsedDays?: number; scheduledDays?: number; learningSteps?: number;
};
/** Saved state of one lesson component (a lab's inputs and runs, a code cell, a stepper). Keyed courseId/lessonId/part. */
export type Saved = Base & { courseId: string; lessonId: string; part: string; data: Record<string, unknown> };
/** A question made outside the course files (the Teach me tutor), kept so it can come back in review. */
export type GenItem = Base & { id: string; courseId: string; lessonId: string; concepts: string[]; question: Record<string, unknown>; origin: "tutor" };

/** One chat with a lesson's tutor, kept so it can be read again and found by search. Keyed courseId/lessonId/id. */
export type ChatMessage = { role: "user" | "assistant"; content: string };
export type Chat = Base & { id: string; courseId: string; lessonId: string; messages: ChatMessage[]; createdAt: string };

export type Kind = "completion" | "note" | "override" | "certificate" | "work" | "profile" | "attempt" | "review" | "saved" | "item" | "chat";
export type Records = {
  completion: Record<string, Completion>; note: Record<string, Note>; override: Record<string, CourseOverride>;
  certificate: Record<string, Certificate>; work: Record<string, ExerciseWork>; profile: Record<string, Profile>;
  attempt: Record<string, Attempt>; review: Record<string, Review>; saved: Record<string, Saved>; item: Record<string, GenItem>;
  chat: Record<string, Chat>;
};
export const lessonKey = (courseId: string, lessonId: string) => `${courseId}/${lessonId}`;
