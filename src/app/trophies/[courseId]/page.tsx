import "@/styles/screens/cert.css";
import type { Metadata } from "next";
import { Suspense } from "react";
import { hasCourse, listCourseIds, loadCourse } from "@/lib/content/load";
import { CertificatePage } from "@/components/certificate/CertificatePage";
import { PrivateCertificate } from "@/components/private/PrivateScreens";
import { CertificateFallback } from "@/components/shell/RouteFallbacks";

export function generateStaticParams() {
  return listCourseIds().map(courseId => ({ courseId }));
}

export async function generateMetadata({ params }: PageProps<"/trophies/[courseId]">): Promise<Metadata> {
  const { courseId } = await params;
  return hasCourse(courseId) ? { title: `Certificate · ${loadCourse(courseId).meta.title}` } : {};
}

/* params are read inside Suspense so the route keeps one App Shell shared by every certificate link. */
async function Certificate({ params }: { params: PageProps<"/trophies/[courseId]">["params"] }) {
  const { courseId } = await params;
  return hasCourse(courseId) ? <CertificatePage courseId={courseId} /> : <PrivateCertificate courseId={courseId} />;
}

export default function CertificateRoute({ params }: PageProps<"/trophies/[courseId]">) {
  return <Suspense fallback={<CertificateFallback />}><Certificate params={params} /></Suspense>;
}
