"use client";
/* The route screens for private courses: the same components as public ones, picked once the course has arrived. */
import { Brand } from "@/components/logo";
import { Course } from "@/components/course/Course";
import { CertificatePage } from "@/components/certificate/CertificatePage";
import { CourseComplete } from "@/components/celebrate/CourseComplete";
import { CertificateFallback, CourseFallback } from "@/components/shell/RouteFallbacks";
import { PrivateGate } from "./PrivateGate";

export function PrivateCourse({ courseId }: { courseId: string }) {
  return <PrivateGate courseId={courseId} fallback={<CourseFallback />}>{() => <Course courseId={courseId} />}</PrivateGate>;
}
export function PrivateCertificate({ courseId }: { courseId: string }) {
  return <PrivateGate courseId={courseId} fallback={<CertificateFallback />}>{() => <CertificatePage courseId={courseId} />}</PrivateGate>;
}
export function PrivateComplete({ courseId }: { courseId: string }) {
  return <PrivateGate courseId={courseId} fallback={<div className="take"><header className="take-top"><Brand /></header></div>}>{() => <CourseComplete courseId={courseId} />}</PrivateGate>;
}
