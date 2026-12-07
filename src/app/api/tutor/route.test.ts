import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listCourseIds, loadCourse } from "@/lib/content/load";

/* The route with Gemini mocked: who gets which tutor, and that the key stays out of the URL and the reply. */

const KEY = "AIza-test-key-0123456789";
const courseId = listCourseIds()[0];
const lessonId = loadCourse(courseId).meta.sections[0].lessons[0].id;
const sse = (...texts: string[]) => texts.map((t, i) => `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] }, ...(i === texts.length - 1 ? { finishReason: "STOP" } : {}) }] })}\n\n`).join("");

let n = 0;
const post = async (body: unknown, headers: Record<string, string> = {}) => {
  const { POST } = await import("./route");
  // a new address each time so the per-minute limit doesn't interfere between tests
  return POST(new Request("http://localhost/api/tutor", { method: "POST", headers: { "Content-Type": "application/json", host: "localhost", "x-real-ip": `10.0.${Math.floor(n / 250)}.${n++ % 250}`, ...headers }, body: JSON.stringify(body) }));
};
const ask = { courseId, lessonId, messages: [{ role: "user", content: "What is this about?" }] };

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("GEMINI_API_KEY", KEY);
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("guest tutor", () => {
  it("answers a signed-out visitor from Gemini, with the key in a header only", async () => {
    const fetchMock = vi.fn(async () => new Response(sse("Hello ", "there"), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await post(ask);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("Hello there");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain(KEY);
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe(KEY);
    expect(String(init.body)).toContain("<lesson>");
  });

  it("answers the probe and says which tier", async () => {
    const res = await post({ probe: true });
    expect(res.status).toBe(204);
    expect(res.headers.get("X-Tutor-Tier")).toBe("guest");
  });

  it("refuses another site's page", async () => {
    vi.stubGlobal("fetch", vi.fn());
    expect((await post(ask, { origin: "https://evil.example" })).status).toBe(403);
  });

  it("keeps private and unknown lessons out", async () => {
    vi.stubGlobal("fetch", vi.fn());
    expect((await post({ ...ask, courseId: "some-private-course" })).status).toBe(404);
  });

  it("stops one visitor after a few questions a minute", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(sse("ok"), { status: 200 })));
    const same = { "x-real-ip": "198.51.100.7" };
    const codes: number[] = [];
    for (let i = 0; i < 7; i++) codes.push((await post(ask, same)).status);
    expect(codes).toEqual([200, 200, 200, 200, 200, 429, 429]);
  });

  it("stops everyone once the day's total is used", async () => {
    vi.stubEnv("GUEST_TUTOR_PER_DAY", "2");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(sse("ok"), { status: 200 })));
    const codes: number[] = [];
    for (let i = 0; i < 3; i++) codes.push((await post(ask)).status);
    expect(codes).toEqual([200, 200, 429]);
    const res = await post(ask);
    expect((await res.json()).error).toBe("daily-limit-all");
  });

  it("maps Gemini's quota error to a busy message and a bad key to not-configured", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("quota", { status: 429 })));
    const busy = await post(ask);
    expect([busy.status, (await busy.json()).error]).toEqual([429, "busy"]);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("API key not valid", { status: 400 })));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const bad = await post(ask);
    expect([bad.status, (await bad.json()).error]).toEqual([503, "not-configured"]);
  });
});

describe("without a Gemini key", () => {
  it("is signed-out only, as before, when only the Claude key is set", async () => {
    vi.stubEnv("GEMINI_API_KEY", ""); vi.stubEnv("ANTHROPIC_API_KEY", "sk-test");
    expect((await post({ probe: true })).status).toBe(401);
  });
  it("is off when neither key is set", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    expect((await post({ probe: true })).status).toBe(503);
  });
});
