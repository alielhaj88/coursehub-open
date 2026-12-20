import type { CourseMeta, LessonMeta } from "@/lib/content/schema";
import { lessonMetaText, lessonPlainText } from "./plain";
import { makeDoc, type Doc } from "./fulltext";

/** Plain text of the built-in courses' lessons, by course then lesson. Served once per deploy by /api/lesson-text. */
export type PublicText = Record<string, Record<string, string>>;

let publicText: Promise<PublicText> | null = null;
/** Fetched once per page load; a failed fetch (offline) is tried again next time. */
export function loadPublicText(): Promise<PublicText> {
  publicText ??= fetch("/api/lesson-text")
    .then(r => (r.ok ? (r.json() as Promise<PublicText>) : Promise.reject(new Error(String(r.status)))))
    .catch(() => { publicText = null; return {}; });
  return publicText;
}

export type LessonDoc = Doc & { courseId: string; lessonId: string };

/** One entry per lesson, reused while its source text is unchanged (so reopening search costs nothing). */
const cache = new Map<string, { src: string; doc: LessonDoc }>();

function lessonDoc(courseId: string, lesson: LessonMeta, src: string, plain: boolean): LessonDoc {
  const key = `${courseId}/${lesson.id}`;
  const hit = cache.get(key);
  const meta = lessonMetaText(lesson);
  const full = `${meta}\n${src}`;
  if (hit && hit.src === full) return hit.doc;
  const text = [meta, plain ? src : lessonPlainText(src)].filter(Boolean).join(" ");
  const doc = { ...makeDoc(text), courseId, lessonId: lesson.id };
  cache.set(key, { src: full, doc });
  return doc;
}

/**
 * The lesson documents for these courses. Database courses carry their bodies (MDX or Markdown);
 * built-in courses use the served plain text. A lesson whose text isn't here yet is indexed by its
 * metadata alone.
 */
export function lessonDocs(courses: CourseMeta[], bodies: (courseId: string) => Record<string, string> | undefined, served: PublicText): LessonDoc[] {
  const out: LessonDoc[] = [];
  for (const c of courses) {
    const own = bodies(c.id), pub = served[c.id];
    for (const s of c.sections) for (const l of s.lessons) {
      if (own) out.push(lessonDoc(c.id, l, own[l.id] ?? "", false));
      else out.push(lessonDoc(c.id, l, pub?.[l.id] ?? "", true));
    }
  }
  return out;
}
