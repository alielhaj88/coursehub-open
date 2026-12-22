import { describe, expect, it } from "vitest";
import { parseCourse, parseJsonCourse, parseMarkdownCourse, uniqueCourseId, youtubeId, safeUrl, cleanPaste, AFTER_STEPS } from "./parse";
import { parseCourseRow } from "@/lib/private/row";
import { EXAMPLE_COURSE, buildPrompt, FORMAT_SPEC } from "./prompt";

const ok = (text: string) => { const r = parseMarkdownCourse(text); if (!r.ok) throw new Error(JSON.stringify(r.errors)); return r; };
const errs = (text: string) => { const r = parseMarkdownCourse(text); expect(r.ok).toBe(false); return r.ok ? [] : r.errors.map(e => `${e.where ?? ""} ${e.message}`); };

const head = "=== COURSEHUB COURSE v1 ===\ntitle: Test course\nsubtitle: s\n\n=== SECTION: One ===\n\n";
const reading = "=== LESSON ===\ntype: reading\ntitle: A\nsource: A textbook\n---\nHello.\n\n";
const end = "=== END ===";

describe("the example in the prompt", () => {
  const r = ok(EXAMPLE_COURSE);
  it("parses without warnings and has all the parts", () => {
    expect(r.warnings).toEqual([]);
    expect(r.stats).toEqual({ sections: 1, lessons: 3, byType: { video: 0, mixed: 0, reading: 1, check: 1, exercise: 1 } });
    expect(r.course.meta).toMatchObject({ title: "Intro to Python for Data Work", code: "IP", passPercent: 70, reward: { title: "A new notebook and a good coffee" } });
  });
  it("keeps LaTeX backslashes, code fences and the answer key", () => {
    const body = r.course.bodies["what-a-variable-is"];
    expect(body).toContain("$\\bar{x} = \\frac{1}{n}");
    expect(body).toContain("```python");
    const ex = r.course.bodies["price-list"];
    expect(ex).toContain(AFTER_STEPS);
    expect(ex.split(AFTER_STEPS)[1]).toContain("round(total / 3, 2)");
  });
  it("reads the questions", () => {
    const check = r.course.meta.sections[0].lessons[1];
    expect(check.type === "check" && check.questions.map(q => (q.kind === "written" ? null : q.answer))).toEqual([1, 2]);
  });
  it("survives the shape a stored course row takes", () => {
    const row = parseCourseRow({ meta: r.course.meta, bodies: r.course.bodies });
    expect(row?.meta.title).toBe("Intro to Python for Data Work");
  });
  it("matches the prompt text", () => {
    const p = buildPrompt({ topic: "Thermodynamics for engineers" });
    expect(p).toContain("MY TOPIC: Thermodynamics for engineers");
    expect(p).toContain(FORMAT_SPEC);
    expect(p).toContain(EXAMPLE_COURSE);
    expect(buildPrompt()).toContain("Ask me for it first");
  });
});

describe("pasted text", () => {
  it("ignores chat around the file and four-backtick fences, and keeps code fences inside", () => {
    const wrapped = `Sure! Here it is:\n\n\`\`\`\`markdown\n${EXAMPLE_COURSE}\n\`\`\`\`\n\nLet me know!`;
    expect(ok(wrapped).stats.lessons).toBe(3);
    expect(cleanPaste(wrapped)).toContain("```python");
  });
  it("joins parts that end with TO BE CONTINUED", () => {
    const a = `${head}${reading}=== TO BE CONTINUED ===\n`;
    const b = `\`\`\`\`\n\nGreat, continuing.\n\n\`\`\`\`markdown\n=== LESSON ===\ntype: reading\ntitle: B\n---\nSecond.\n\n${end}`;
    const r = ok(a + "\n" + b);
    expect(r.stats.lessons).toBe(2);
    expect(r.course.bodies.b).toBe("Second.");
  });
  it("asks to continue when the file is cut off", () => {
    expect(errs(`${head}${reading}`).join()).toMatch(/no “=== END ===” line/);
    expect(errs(`${head}${reading}=== TO BE CONTINUED ===`).join()).toMatch(/TO BE CONTINUED/);
  });
  it("needs the header line", () => { expect(errs("just some text").join()).toMatch(/COURSEHUB COURSE v1/); });
  it("has a clear message for an empty box", () => { expect(parseCourse("  ").ok).toBe(false); });
});

describe("lessons", () => {
  it("derives ids, dedupes them and drops non-web links with a warning", () => {
    const r = ok(`${head}${reading}${reading}=== LESSON ===\ntype: reading\ntitle: C\nsource: X | javascript:alert(1)\n---\nBody\n\n${end}`);
    expect(r.course.meta.sections[0].lessons.map(l => l.id)).toEqual(["a", "a-2", "c"]);
    expect(r.warnings.map(w => w.message).join()).toMatch(/isn't a web link/);
    expect(r.course.meta.sections[0].lessons[2].source).toEqual({ name: "X" });
  });
  it("replaces a lesson re-sent with the same id", () => {
    const first = "=== LESSON ===\nid: a\ntype: reading\ntitle: A\n---\nOld\n\n";
    const fixed = "=== LESSON ===\nid: a\ntype: reading\ntitle: A\n---\nNew\n\n";
    const r = ok(`${head}${first}${fixed}${end}`);
    expect(r.course.meta.sections[0].lessons).toHaveLength(1);
    expect(r.course.bodies.a).toBe("New");
    expect(r.warnings.map(w => w.message).join()).toMatch(/appears twice/);
  });
  it("lets a corrected lesson pasted after the file fill the broken one's place", () => {
    const broken = "=== LESSON ===\ntype: check\ntitle: Quiz\n---\n### Question\nQ?\n- [ ] a\n- [ ] b\n\n";
    const fixed = "=== LESSON ===\ntype: check\ntitle: Quiz\n---\n### Question\nQ?\n- [ ] a\n- [x] b\nExplanation: e\n";
    const file = `${head}${reading}${broken}=== LESSON ===\ntype: reading\ntitle: After\nsource: A textbook\n---\nz\n\n${end}\n\nHere are the fixes:\n\n${fixed}`;
    expect(parseMarkdownCourse(file.replace(fixed, "")).ok).toBe(false);
    const r = ok(file);
    expect(r.course.meta.sections[0].lessons.map(l => l.title)).toEqual(["A", "Quiz", "After"]);
    expect(r.warnings).toEqual([]);
  });
  it("reads a lesson's sources, and names the lessons that credit nothing", () => {
    const sourced = "=== LESSON ===\ntype: reading\ntitle: B\nsources:\n- NumPy: Broadcasting | https://numpy.org/doc/stable/user/basics.broadcasting.html\n- [Wikipedia: Array](https://en.wikipedia.org/wiki/Array)\n- Knuth, The Art of Computer Programming\n- Bad | javascript:alert(1)\n---\nx\n\n";
    const r = ok(`${head}${sourced}=== LESSON ===\ntype: reading\ntitle: Bare\n---\ny\n\n${end}`);
    expect(r.course.meta.sections[0].lessons[0].sources).toEqual([
      { name: "NumPy: Broadcasting", url: "https://numpy.org/doc/stable/user/basics.broadcasting.html" },
      { name: "Wikipedia: Array", url: "https://en.wikipedia.org/wiki/Array" }, { name: "Knuth, The Art of Computer Programming" }, { name: "Bad" },
    ]);
    expect(r.warnings.map(w => w.message).join()).toMatch(/1 lesson names no source: “Bare”/);
  });
  it("keeps two lessons that merely share a title", () => {
    const r = ok(`${head}${reading}=== SECTION: Two ===\n\n${reading}${end}`);
    expect(r.course.meta.sections.map(s => s.lessons.map(l => l.id))).toEqual([["a"], ["a-2"]]);
  });
  it("reports every problem with where it is", () => {
    const bad = `${head}=== LESSON ===\ntype: quiz\ntitle: X\n---\nb\n\n=== LESSON ===\ntype: check\ntitle: Q\n---\n### Question\nWhy?\n- [ ] a\n- [ ] b\n\n=== LESSON ===\ntype: video\ntitle: V\nyoutube: nope\n---\nn\n\n=== LESSON ===\ntype: exercise\ntitle: E\ngoal: g\n---\nx\n\n=== LESSON ===\ntype: reading\ntitle: NoDashes\nbody here\n\n${end}`;
    const e = errs(bad);
    expect(e.length).toBe(5);
    expect(e[0]).toMatch(/Lesson 1 “X” \(line \d+\).*type/);
    expect(e[1]).toMatch(/Lesson 2.*question 1.*no correct option/);
    expect(e[2]).toMatch(/Lesson 3.*youtube/);
    expect(e[3]).toMatch(/steps/);
    expect(e[4]).toMatch(/three dashes/);
  });
  it("rejects two correct answers and a bad option count", () => {
    expect(errs(`${head}=== LESSON ===\ntype: check\ntitle: Q\n---\n### Question\nQ?\n- [x] a\n- [x] b\n${end}`).join()).toMatch(/more than one correct/);
    expect(errs(`${head}=== LESSON ===\ntype: check\ntitle: Q\n---\n### Question\nQ?\n- [x] a\n${end}`).join()).toMatch(/2 to 5 options/);
  });
  it("reads a question's hint, before or after its explanation", () => {
    for (const tail of ["Hint: Think\nfirst.\nExplanation: Because.", "Explanation: Because.\n**Hint:** Think first."]) {
      const l = ok(`${head}=== LESSON ===\ntype: check\ntitle: Q\n---\n### Question\nQ?\n- [ ] a\n- [x] b\n${tail}\n${end}`).course.meta.sections[0].lessons[0];
      expect(l.type === "check" && l.questions[0]).toMatchObject({ hint: "Think first.", explanation: "Because.", answer: 1 });
    }
  });
  it("accepts a check with no dashes, and a missing explanation with a warning", () => {
    const r = ok(`${head}=== LESSON ===\ntype: check\ntitle: Q\n### Question 1\nQ?\n- [ ] a\n- [x] b\n${end}`);
    expect(r.warnings.map(w => w.message).join()).toMatch(/no explanation/);
  });
  it("reads video ids from ids and links, with focus lines and start", () => {
    expect(youtubeId("dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://example.com/dQw4w9WgXcQ")).toBeUndefined();
    const r = ok(`${head}=== LESSON ===\ntype: video\ntitle: V\nyoutube: https://youtu.be/dQw4w9WgXcQ\nstart: 30\nfocus:\n- First: thing\n- Second\nsource: Chan | https://www.youtube.com/@chan\n---\nNotes\n${end}`);
    const v = r.course.meta.sections[0].lessons[0];
    expect(v).toMatchObject({ type: "video", youtubeId: "dQw4w9WgXcQ", start: 30, focus: ["First: thing", "Second"], source: { name: "Chan", url: "https://www.youtube.com/@chan" } });
  });
  it("derives a code and a default reward", () => {
    const r = ok(`${head}${reading}${end}`);
    expect(r.course.meta.code).toBe("TC");
    expect(r.course.meta.reward.title).toBe("Course certificate");
  });
  it("keeps titles with colons and multi-word keys", () => {
    const r = ok(`${head}=== LESSON ===\ntype: reading\ntitle: Check: PID tuning\n---\nx\n${end}`);
    expect(r.course.meta.sections[0].lessons[0].title).toBe("Check: PID tuning");
  });
});

describe("JSON", () => {
  const json = {
    title: "J", subtitle: "s", code: "JJ", reward: { title: "r" },
    sections: [{ id: "a", title: "A", lessons: ["one", "q"] }],
    lessons: {
      one: { title: "One", type: "reading", source: { name: "S", url: "javascript:x" }, body: "Text $\\alpha$" },
      q: { title: "Q", type: "check", source: { name: "S" }, questions: [{ prompt: "p", options: ["a", "b"], answer: 1, explanation: "e" }] },
    },
  };
  it("imports the course.json shape with bodies", () => {
    const r = parseCourse(JSON.stringify(json));
    expect(r.ok && r.course.bodies.one).toBe("Text $\\alpha$");
    expect(r.ok && r.course.meta.sections[0].lessons[0].source).toEqual({ name: "S" });
  });
  it("explains broken JSON and missing lessons", () => {
    expect(parseJsonCourse("{ nope").ok).toBe(false);
    const r = parseJsonCourse(JSON.stringify({ ...json, sections: [{ id: "a", title: "A", lessons: ["ghost"] }] }));
    expect(!r.ok && r.errors[0].message).toMatch(/ghost/);
  });
});

describe("helpers", () => {
  it("keeps only web links", () => {
    expect(safeUrl("https://a.com/x")).toBe("https://a.com/x");
    for (const u of ["javascript:alert(1)", "data:text/html,x", "file:///etc/passwd", "ftp://x", "not a url", ""]) expect(safeUrl(u)).toBeUndefined();
  });
  it("makes ids that are unique and valid", () => {
    const a = uniqueCourseId("Intro to Python!"), b = uniqueCourseId("Intro to Python!");
    expect(a).toMatch(/^intro-to-python-[a-z2-9]{6}$/);
    expect(a).not.toBe(b);
    expect(uniqueCourseId("日本語")).toMatch(/^course-/);
  });
});
