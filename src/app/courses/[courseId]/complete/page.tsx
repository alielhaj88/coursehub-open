import "@/styles/screens/celebrate-course.css";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Brand } from "@/components/logo";
import { hasCourse, listCourseIds } from "@/lib/content/load";
import { CourseComplete } from "@/components/celebrate/CourseComplete";
import { PrivateComplete } from "@/components/private/PrivateScreens";

export const metadata: Metadata = { title: "Course complete" };

export function generateStaticParams() {
  return listCourseIds().map(courseId => ({ courseId }));
}

export default function CompletePage({ params }: PageProps<"/courses/[courseId]/complete">) {
  // the takeover's own blank frame while the URL-specific part streams in
  return (
    <Suspense fallback={<div className="take"><header className="take-top"><Brand /></header></div>}>
      <Complete params={params} />
    </Suspense>
  );
}

async function Complete({ params }: { params: PageProps<"/courses/[courseId]/complete">["params"] }) {
  const { courseId } = await params;
  return hasCourse(courseId) ? <CourseComplete courseId={courseId} /> : <PrivateComplete courseId={courseId} />;
}
