"use client";
import Link from "next/link";
import { Icon } from "@/components/icons";
import type { CourseMeta } from "@/lib/content/schema";

/** Opens a Teach me session: for one concept, or (without one) the weakest concept in the course. */
export function TeachLauncher({ meta, concept, compact }: { meta: CourseMeta; concept?: string; compact?: boolean }) {
  const href = `/practice?course=${meta.id}&teach=${concept ?? "auto"}`;
  return compact
    ? <Link className="btn btn-sm btn-ghost" href={href} title="The tutor quizzes you on this concept">Teach me</Link>
    : <Link className="btn btn-lg tm-start" href={href}><Icon name="bot" />Start Teach me</Link>;
}
