import "server-only";
import path from "node:path";
import { cache } from "react";
import { readCourse, readCourseIds } from "./read";
import type { CourseMeta } from "./schema";

/* The public courses, built into the app. content/private is never read here: see lib/private. */
const ROOT = path.join(process.cwd(), "content", "courses");

export const loadCourse = cache((courseId: string) => readCourse(ROOT, courseId));
export const listCourseIds = cache((): string[] => readCourseIds(ROOT));
export const hasCourse = (courseId: string): boolean => listCourseIds().includes(courseId);
export const loadAllCourses = cache((): CourseMeta[] => listCourseIds().map(id => loadCourse(id).meta));
