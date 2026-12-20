import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listCourseIds, loadCourse } from "@/lib/content/load";
import { courseConcepts } from "@/lib/practice/items";

/* The Teach me route with Gemini mocked. */

const KEY = "AIza-test-key-0123456789";
const courseId = listCourseIds()[0];
const concept = [...courseConcepts(loadCourse(courseId).meta).values()][0].id;
const taught = { lead: "Heat moves from hot to cold.", kind: "choice", prompt: "Which way does heat flow?", options: ["Hot to cold", "Cold to hot", "Neither"], answer_index: 0, answer_value: 0, unit: "", tolerance: 0, rubric: [], model: "", explanation: "The second law.", lesson_id: "x" };
const gemini = (body: unknown) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(body) }] } }] }), { status: 200 });

let n = 0;
const post = async (body: unknown, headers: Record<string, string> = {}) => {
  const { POST } = await import("./route");
  return POST(new Request("http://localhost/api/teach", { method: "POST", headers: { "Content-Type": "application/json", host: "localhost", "x-real-ip": `10.8.${Math.floor(n / 250)}.${n++ % 250}`, ...headers }, body: JSON.stringify(body) }));
};
const ask = { courseId, concepts: [concept], mastery: null, asked: [] };

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("GEMINI_API_KEY", KEY);
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("guest Teach me", () => {
  it("returns a question built from the lesson text", async () => {
    const fetchMock = vi.fn(async () => gemini(taught));
    vi.stubGlobal("fetch", fetchMock);
    const res = await post(ask);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.question).toMatchObject({ kind: "choice", answer: 0, concepts: [concept] });
    expect(body.lead).toBe(taught.lead);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain(KEY);
    expect(String(init.body)).toContain("<lesson id=");
  });

  it("refuses unknown concepts, bad bodies and other sites", async () => {
    vi.stubGlobal("fetch", vi.fn());
    expect((await post({ ...ask, concepts: ["no-such-concept"] })).status).toBe(404);
    expect((await post({ ...ask, concepts: [] })).status).toBe(400);
    expect((await post(ask, { origin: "https://evil.example" })).status).toBe(403);
  });

  it("treats a broken question as a failure", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => gemini({ ...taught, answer_index: 7 })));
    expect((await post(ask)).status).toBe(502);
  });
});
