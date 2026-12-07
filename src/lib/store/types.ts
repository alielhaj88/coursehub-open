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
export type Kind = "completion" | "note" | "override" | "certificate" | "work" | "profile";
export type Records = {
  completion: Record<string, Completion>; note: Record<string, Note>; override: Record<string, CourseOverride>;
  certificate: Record<string, Certificate>; work: Record<string, ExerciseWork>; profile: Record<string, Profile>;
};
export const lessonKey = (courseId: string, lessonId: string) => `${courseId}/${lessonId}`;
