import type { Metadata } from "next";
import { Suspense } from "react";
import { Practice, PracticeLoading } from "@/components/practice/Practice";

export const metadata: Metadata = { title: "Practice" };

export default function PracticePage() {
  return <Suspense fallback={<PracticeLoading />}><Practice /></Suspense>;
}
