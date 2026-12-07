import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasCourse, listCourseIds, loadCourse } from "@/lib/content/load";
import { LessonShell } from "@/components/lesson/LessonShell";
import { LessonBody } from "@/components/lesson/LessonBody";
import { LessonMdx } from "@/components/lesson/Mdx";
import { splitAfterSteps } from "@/lib/content/split";
import { PrivateLesson } from "@/components/private/PrivateLesson";
import { LessonFallback } from "@/components/shell/RouteFallbacks";

type Params = { courseId: string; lessonId: string };

export function generateStaticParams(): Params[] {
  return listCourseIds().flatMap(courseId =>
    loadCourse(courseId).meta.sections.flatMap(s => s.lessons.map(l => ({ courseId, lessonId: l.id }))),
  );
}

function find(courseId: string, lessonId: string) {
  if (!hasCourse(courseId)) return null;
  const { meta, bodies } = loadCourse(courseId);
  const lesson = meta.sections.flatMap(s => s.lessons).find(l => l.id === lessonId);
  return lesson ? { lesson, body: bodies[lessonId] ?? "" } : null;
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { courseId, lessonId } = await params;
  return { title: find(courseId, lessonId)?.lesson.title };
}

export default function LessonPage({ params }: { params: Promise<Params> }) {
  return <Suspense fallback={<LessonFallback />}><Lesson params={params} /></Suspense>;
}

/* params are read inside Suspense so the route keeps one App Shell shared by every lesson link. */
async function Lesson({ params }: { params: Promise<Params> }) {
  const { courseId, lessonId } = await params;
  if (!hasCourse(courseId)) return <PrivateLesson courseId={courseId} lessonId={lessonId} />;
  const found = find(courseId, lessonId);
  if (!found) notFound();
  const [before, after] = found.lesson.type === "exercise" ? splitAfterSteps(found.body) : [found.body, ""];
  return (
    <LessonShell courseId={courseId} lessonId={lessonId}>
      <LessonBody lesson={found.lesson} after={after && <LessonMdx source={after} />}>
        <LessonMdx source={before} />
      </LessonBody>
    </LessonShell>
  );
}
