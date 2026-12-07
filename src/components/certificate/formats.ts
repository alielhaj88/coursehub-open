import type { CourseMeta } from "@/lib/content/schema";
import { deriveCourse, type CourseView } from "@/lib/domain/derive";

/** Every certificate format is its own composition at true pixel size (design/screens/cert-engineered.html). */
export const FMT = {
  a4: { W: 1400, H: 990, m: 40 },
  feed: { W: 1080, H: 1350, m: 36 },
  link: { W: 1200, H: 628, m: 24 },
  story: { W: 1080, H: 1920, m: 40 },
} as const;
export type Fmt = keyof typeof FMT;

/** Names and ratios for the share menu and the "Share formats" row. */
export const FMT_INFO: Record<Fmt, { name: string; ratio: string }> = {
  a4: { name: "Certificate", ratio: "1.41:1" },
  feed: { name: "Feed post", ratio: "4:5" },
  link: { name: "Link preview", ratio: "1.91:1" },
  story: { name: "Story", ratio: "9:16" },
};

export type CertData = {
  recipientName: string; courseTitle: string; courseSubtitle: string; code: string; credentialId: string;
  /** ISO timestamps */
  completedAt: string; startedAt: string;
  sections: string[]; lessons: number; courseId: string;
  /** The course as drawn on the sheet. A complete view for an earned certificate. */
  view: CourseView;
  /** "No. 001": the certificate's place among the recipient's certificates, when known. */
  serial?: number;
};

/** The course with every lesson done: the map an earned certificate draws. */
export function completeView(meta: CourseMeta): CourseView {
  return deriveCourse(meta, new Set(meta.sections.flatMap(s => s.lessons.map(l => l.id))));
}

/** The credential as shown on a locked certificate. */
export const maskedCredential = (code: string) => `CH-${code}-····-····`;

export const pngName = (credentialId: string, fmt: Fmt) => `CourseHub-${credentialId}-${fmt}.png`;
