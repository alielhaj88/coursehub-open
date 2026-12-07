import type { Metadata } from "next";
import { Suspense } from "react";
import { hasCourse, listCourseIds, loadCourse } from "@/lib/content/load";
import { Course } from "@/components/course/Course";
import { PrivateCourse } from "@/components/private/PrivateScreens";
import { CourseFallback } from "@/components/shell/RouteFallbacks";
import "@/styles/screens/course.css";
import "@/styles/screens/edit.css";

export function generateStaticParams() {
  return listCourseIds().map(courseId => ({ courseId }));
}

export async function generateMetadata({ params }: PageProps<"/courses/[courseId]">): Promise<Metadata> {
  const { courseId } = await params;
  return hasCourse(courseId) ? { title: loadCourse(courseId).meta.title } : {};
}

/* params are read inside Suspense so the route keeps one App Shell shared by every course link. */
async function CourseRoute({ params }: { params: PageProps<"/courses/[courseId]">["params"] }) {
  const { courseId } = await params;
  // not in the build: maybe one of the owner's private courses, which only their browser knows
  return hasCourse(courseId) ? <Course courseId={courseId} /> : <PrivateCourse courseId={courseId} />;
}

export default function CoursePage({ params }: PageProps<"/courses/[courseId]">) {
  return <Suspense fallback={<CourseFallback />}><CourseRoute params={params} /></Suspense>;
}
