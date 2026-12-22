import type { CourseMeta, LessonMeta } from "@/lib/content/schema";
import { deriveCourse, type CourseView } from "@/lib/domain/derive";

/** A topic to try in the spotlight, with the kind of plan it leads to. */
export type Idea = { topic: string; chip: string; sections: { title: string; lessons: number }[]; view: CourseView };

const idea = (topic: string, chip: string, sections: [string, number][]): Idea => {
  const id = `idea-${chip.toLowerCase().replace(/\W+/g, "-")}`;
  const meta: CourseMeta = {
    id, title: topic, subtitle: "", code: "EX", reward: { title: "" },
    sections: sections.map(([title, k], i) => ({
      id: `s${i + 1}`, title,
      lessons: Array.from({ length: k }, (_, j) => ({ id: `s${i + 1}-${j}`, title: "", type: "reading", source: { name: "" }, sectionId: `s${i + 1}` }) as LessonMeta),
    })),
  };
  return { topic, chip, sections: sections.map(([title, lessons]) => ({ title, lessons })), view: deriveCourse(meta, new Set()) };
};

export const IDEAS: Idea[] = [
  idea("How jet engines work", "Jet engines", [["Thrust from moving air", 4], ["Compressors", 5], ["Burning the fuel", 4], ["Turbines", 5], ["Turbofans and bypass", 4]]),
  idea("Python for data analysis", "Python", [["Python basics", 5], ["Tables with pandas", 5], ["Cleaning messy data", 4], ["Charts that explain", 4], ["Your own analysis", 4]]),
  idea("Personal finance from scratch", "Finance", [["Where your money goes", 4], ["Saving and debt", 5], ["Investing basics", 5], ["Tax and retirement", 4], ["Your money plan", 3]]),
  idea("Music theory for guitarists", "Music", [["Notes on the neck", 4], ["Scales and keys", 5], ["Building chords", 5], ["Progressions", 4], ["Writing a song", 4]]),
];
