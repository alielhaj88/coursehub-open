import type { ReactNode } from "react";
import type { LessonMeta } from "@/lib/content/schema";
import { ReadingLesson } from "./ReadingLesson";
import { VideoLesson } from "./VideoLesson";
import { CheckLesson } from "./CheckLesson";
import { ExerciseLesson } from "./ExerciseLesson";
import { LessonSources } from "./LessonSources";
import { Deck } from "@/components/practice/Deck";

/** A lesson of any type, with its further reading and sources at the end. */
export function LessonBody(props: { lesson: LessonMeta; children: ReactNode; after?: ReactNode }) {
  return <><Lesson {...props} /><LessonSources lesson={props.lesson} /></>;
}

/** Picks the renderer for a lesson type. */
function Lesson({ lesson, children, after }: { lesson: LessonMeta; children: ReactNode; after?: ReactNode }) {
  switch (lesson.type) {
    case "video": return <><VideoLesson lesson={lesson}>{children}</VideoLesson><Deck lesson={lesson} /></>;
    case "reading":
    case "mixed": return <ReadingLesson lesson={lesson} after={<Deck lesson={lesson} />}>{children}</ReadingLesson>;
    case "check": return <CheckLesson key={lesson.id} lesson={lesson} />;
    case "exercise": return <ExerciseLesson key={lesson.id} lesson={lesson} after={after}>{children}</ExerciseLesson>;
  }
}
