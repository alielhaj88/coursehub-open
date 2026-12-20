import { describe, it, expect } from "vitest";
import { lessonMetaText, lessonPlainText } from "./plain";
import type { LessonMeta } from "@/lib/content/schema";

describe("lessonPlainText", () => {
  it("keeps the words and drops Markdown marks, link addresses and frontmatter", () => {
    const src = `---\ntitle: "x"\n---\n## Feedback and **PID**\n\nSee [the guide](https://example.com/a) and ![a loop](https://x.org/i.png).\n\n| Term | Effect |\n| --- | --- |\n| P | Fast |\n`;
    expect(lessonPlainText(src)).toBe("Feedback and PID See the guide and a loop. Term Effect P Fast");
  });
  it("drops exported labs, however many lines and braces they hold", () => {
    const src = `Before the lab.\n\nexport const lab1 = {\n  id: "lab1",\n  run(v) { const s = "a } b"; return { rows: [[1, 2]] }; },\n  note: 'it\\'s fine',\n};\n\nAfter the lab.\n\n<Lab spec={lab1} />\n`;
    expect(lessonPlainText(src)).toBe("Before the lab. After the lab.");
  });
  it("keeps the shown text of components: their children and title-like attributes", () => {
    const src = `<Stepper id="cop" title="Worked example: COP 6" concepts={["chillers-cop"]}>\nDivide the load by the COP.\n</Stepper>\n\n<details>\n<summary>Answer key</summary>\n\nCheck B first.\n</details>`;
    expect(lessonPlainText(src)).toBe("Worked example: COP 6 Divide the load by the COP. Answer key Check B first.");
  });
  it("keeps code in fences and plain words in maths", () => {
    const src = "Run:\n\n```python\ndf.resample(\"1h\")\n```\n\nThe rate $\\dot{m} c_p \\Delta T$ is heat.";
    expect(lessonPlainText(src)).toContain('df.resample("1h")');
    expect(lessonPlainText(src)).toContain("is heat");
    expect(lessonPlainText(src)).not.toContain("\\Delta");
  });
  it("an export that never closes drops only up to the next heading", () => {
    const src = "Intro.\n\nexport const broken = {\n  a: 1,\n\n## Next part\n\nStill here.";
    expect(lessonPlainText(src)).toBe("Intro. Next part Still here.");
  });
  it("a less-than sign in prose stays prose", () => {
    expect(lessonPlainText("When x < 5 and y<3 the loop is stable.")).toBe("When x < 5 and y<3 the loop is stable.");
  });
});

describe("lessonMetaText", () => {
  it("collects the lede, goal, steps, question prompts and options, and card fronts but not their answers", () => {
    const l = {
      id: "c", title: "Check", type: "check", source: { name: "s" }, sectionId: "s1",
      questions: [{ id: "q1", concepts: [], prompt: "What does **P** react to?", options: ["The error now", "The past"], answer: 0, explanation: "Secret reason" }],
      cards: [{ id: "k", front: "What is windup?", back: "Hidden answer", concepts: [] }],
    } as unknown as LessonMeta;
    const t = lessonMetaText(l);
    expect(t).toContain("What does P react to?");
    expect(t).toContain("The error now");
    expect(t).toContain("What is windup?");
    expect(t).not.toContain("Secret reason");
    expect(t).not.toContain("Hidden answer");
  });
});
