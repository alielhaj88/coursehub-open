"use client";
import Link from "next/link";
import { useEffect, useState, ViewTransition, type ComponentProps, type ReactNode } from "react";

/*
 * The move between a course's page and its lessons: the course name glides between the outline and the page title,
 * the sidebar's edge glides to its new width, and the rest fades with a short slide (deeper is to the right).
 * It plays only for links that carry one of these types. The animations are in styles/app.css, "course and lesson",
 * and so are the names that pair up the two shared parts: Next keeps recent screens mounted but hidden, and React's own
 * pairing (<ViewTransition name>) can pick a hidden one, while CSS only ever sees what is on screen.
 */
export const TO_LESSON = ["to-lesson"], TO_COURSE = ["to-course"];

const screen = { "to-lesson": "vt-deeper", "to-course": "vt-back", default: "none" };

/** Wraps a whole course or lesson screen, its loading state included. */
export function ScreenTransition({ children }: { children: ReactNode }) {
  return <ViewTransition enter={screen} exit={screen} default="none">{children}</ViewTransition>;
}
/** A link into a lesson from a list of them. It loads the lesson when the pointer, finger or focus reaches it,
    so the screen is ready on click without fetching the whole list. */
export function LessonLink(props: Omit<ComponentProps<typeof Link>, "prefetch" | "transitionTypes">) {
  const [near, setNear] = useState(false);
  const warm = () => setNear(true);
  return <Link {...props} transitionTypes={TO_LESSON} prefetch={near ? true : null} onPointerEnter={warm} onTouchStart={warm} onFocus={warm} />;
}

let inLesson = false;
/** Marks a lesson as the screen being shown. */
export function useLessonOnScreen() {
  useEffect(() => { inLesson = true; return () => { inLesson = false; }; }, []);
}
/** Whether this screen replaced a lesson, read once when it first renders (the lesson is still up at that point). */
export function useCameFromLesson() {
  return useState(() => inLesson)[0];
}
