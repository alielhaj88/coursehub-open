import { listCourseIds, loadCourse } from "@/lib/content/load";
import { lessonPlainText } from "@/lib/search/plain";
import type { PublicText } from "@/lib/search/lessons";

/** The built-in courses' lesson text as plain words, for search in the browser. Built once at deploy. */
export function GET() {
  const out: PublicText = {};
  for (const id of listCourseIds()) {
    const { bodies } = loadCourse(id);
    out[id] = Object.fromEntries(Object.entries(bodies).map(([lessonId, body]) => [lessonId, lessonPlainText(body)]));
  }
  return Response.json(out);
}
