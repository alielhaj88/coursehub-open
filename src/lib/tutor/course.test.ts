import { describe, expect, it } from "vitest";
import { listCourseIds, loadCourse } from "@/lib/content/load";
import { courseOutline, dropStatements, firstSentence, MAX_READ_LESSONS, plainText, READ_CHARS, runTool, statusLine, STATUS_MARK } from "./course";
import { systemPrompt } from "./prompt";

const course = loadCourse(listCourseIds()[0]);
const { meta } = course;

describe("plainText and firstSentence", () => {
  it("drops lab definitions, components with props, code and math", () => {
    const body = [
      "export const lab = {", "  id: \"lab1\",", "  run(v) { return v > 1 ? { a: 1 } : null; },", "};", "",
      "<Lab spec={{ check: (v) => v.x > 2 }} />", "",
      "```python\nprint(1)\n```", "$$a = b$$",
      "A **pump** adds head to the water. It does it with an [impeller](https://x.test).",
    ].join("\n");
    expect(plainText(body)).toBe("A pump adds head to the water. It does it with an impeller.");
    expect(firstSentence(body)).toBe("A pump adds head to the water.");
  });

  it("keeps the text inside a component", () => {
    expect(plainText("<Callout kind=\"tip\">\nKeep the loop closed.\n</Callout>")).toBe("Keep the loop closed.");
  });

  it("leaves prose alone in dropStatements", () => {
    expect(dropStatements("export const x = [\n 1,\n 2,\n];\nText here.")).toBe("Text here.");
  });
});

describe("courseOutline", () => {
  it("lists every section and lesson with its number and id", () => {
    const o = courseOutline(course);
    meta.sections.forEach((s, i) => {
      expect(o).toContain(`Section ${i + 1}: ${s.title}`);
      s.lessons.forEach((l, j) => expect(o).toContain(`${i + 1}.${j + 1} ${l.title} [${l.id}]`));
    });
  });

  it("goes in the system prompt, before the current lesson", () => {
    const l = meta.sections.at(-1)!.lessons[0];
    const p = systemPrompt(meta, l.id, course.bodies[l.id] ?? "", course)!;
    const outline = p.indexOf("\n<course_outline>\nCourse:"), lesson = p.indexOf("\n<lesson>\nCourse:");
    expect(outline).toBeGreaterThan(0);
    expect(outline).toBeLessThan(lesson);
    expect(p).toContain(`Section: ${meta.sections.length}. `);
  });
});

describe("runTool", () => {
  it("reads a whole section by number", () => {
    const r = runTool(course, "read_section", { section: 1 });
    expect(r.ok).toBe(true);
    expect(r.label).toBe(`Reading section 1: ${meta.sections[0].title}`);
    for (const l of meta.sections[0].lessons) expect(r.text).toContain(`<lesson id="${l.id}"`);
  });

  it("says which sections exist when the number is wrong", () => {
    const r = runTool(course, "read_section", { section: 99 });
    expect(r.ok).toBe(false);
    expect(r.text).toContain(`from 1 to ${meta.sections.length}`);
  });

  it("reads lessons by id, notes unknown ones, and caps how many", () => {
    const ids = meta.sections.flatMap(s => s.lessons).map(l => l.id);
    const r = runTool(course, "read_lessons", { lesson_ids: [ids[0], "nope"] });
    expect(r.ok).toBe(true);
    expect(r.text).toContain(`<lesson id="${ids[0]}" where="1.1"`);
    expect(r.text).toContain("Not found: nope");
    const many = runTool(course, "read_lessons", { lesson_ids: ids });
    expect(many.text.match(/<lesson id=/g)!.length).toBe(Math.min(ids.length, MAX_READ_LESSONS));
    expect(runTool(course, "read_lessons", { lesson_ids: ["nope"] }).ok).toBe(false);
  });

  it("keeps a long read within its budget", () => {
    const l = meta.sections[0].lessons[0];
    const big = { meta, bodies: { ...course.bodies, [l.id]: "z".repeat(READ_CHARS * 3) } };
    const r = runTool(big, "read_lessons", { lesson_ids: [l.id] });
    expect(r.text.length).toBeLessThan(READ_CHARS + 2000);
    expect(r.text).toContain("cut for length");
  });

  it("refuses unknown tools", () => {
    expect(runTool(course, "delete_everything", {}).ok).toBe(false);
  });
});

it("frames status lines so they can't be mistaken for answer text", () => {
  const s = statusLine("Reading section 1: Basics");
  expect(s.startsWith(STATUS_MARK) && s.endsWith(STATUS_MARK)).toBe(true);
  expect(JSON.parse(s.slice(1, -1))).toEqual({ reading: "Reading section 1: Basics" });
});
