import type { Metadata } from "next";
import { Suspense } from "react";
import { Library, LibraryLoading } from "@/components/library/Library";
import { loadAllCourses } from "@/lib/content/load";
import "@/styles/screens/library.css";

export const metadata: Metadata = { title: "Library" };

export default function LibraryPage() {
  // Library reads ?f= with useSearchParams: the static shell prerenders the loading frame
  return (
    <Suspense fallback={<LibraryLoading count={loadAllCourses().length} />}>
      <Library />
    </Suspense>
  );
}
