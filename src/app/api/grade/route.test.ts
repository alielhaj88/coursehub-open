import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listCourseIds, loadCourse } from "@/lib/content/load";

/* The grading route with Gemini mocked: guests are graded, the key stays in a header, bad input and other sites are refused. */

const KEY = "AIza-test-key-0123456789";
const courseId = listCourseIds()[0];
const lessonId = loadCourse(courseId).meta.sections[0].lessons[0].id;
const item = { prompt: "Why does warm air rise?", rubric: ["Names lower density", "Links density to buoyancy"], model: "Warm air is less dense, so buoyancy lifts it." };
const graded = { points: [{ mark: "met", note: "Density is named." }, { mark: "partial", note: "Buoyancy is implied, not stated." }], feedback: "Good start. Say why lower density makes it rise.", misconception: null };
const gemini = (body: unknown) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(body) }] } }] }), { status: 200 });

let n = 0;
const post = async (body: unknown, headers: Record<string, string> = {}) => {
  const { POST } = await import("./route");
  return POST(new Request("http://localhost/api/grade", { method: "POST", headers: { "Content-Type": "application/json", host: "localhost", "x-real-ip": `10.9.${Math.floor(n / 250)}.${n++ % 250}`, ...headers }, body: JSON.stringify(body) }));
};
const ask = { courseId, lessonId, item, answer: "Because it is lighter." };

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("GEMINI_API_KEY", KEY);
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("guest grading", () => {
  it("grades a written answer with Gemini, key in a header only", async () => {
    const fetchMock = vi.fn(async () => gemini(graded));
    vi.stubGlobal("fetch", fetchMock);
    const res = await post(ask);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.points).toHaveLength(2);
    expect(body.score).toBeCloseTo(0.75, 2);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain(KEY);
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe(KEY);
    expect(String(init.body)).toContain("<student_answer>");
  });

  it("treats a reply with the wrong number of points as a failure", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => gemini({ ...graded, points: graded.points.slice(0, 1) })));
    expect((await post(ask)).status).toBe(502);
  });

  it("refuses another site's page and malformed bodies", async () => {
    vi.stubGlobal("fetch", vi.fn());
    expect((await post(ask, { origin: "https://evil.example" })).status).toBe(403);
    expect((await post({ ...ask, answer: "" })).status).toBe(400);
    expect((await post({ courseId, lessonId, answer: "x" })).status).toBe(400);
    expect((await post({ ...ask, itemId: "x-q1" })).status).toBe(400);
  });

  it("keeps unknown courses out", async () => {
    vi.stubGlobal("fetch", vi.fn());
    expect((await post({ ...ask, courseId: "some-private-course" })).status).toBe(404);
  });

  it("passes on Gemini being busy", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 429 })));
    expect((await post(ask)).status).toBe(429);
  });

  it("limits one visitor per minute", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => gemini(graded)));
    const same = { "x-real-ip": "198.51.100.9" };
    const codes: number[] = [];
    for (let i = 0; i < 8; i++) codes.push((await post(ask, same)).status);
    expect(codes.filter(c => c === 200).length).toBe(6);
    expect(codes.slice(-1)[0]).toBe(429);
  });
});
