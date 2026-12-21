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
    vi.stubGlobal("fetch", vi.fn(async () => new Response("high demand", { status: 503 })));
    const overloaded = await post(ask);
    expect([overloaded.status, (await overloaded.json()).error]).toEqual([429, "busy"]);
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

describe("reading the rest of the course", () => {
  const meta = loadCourse(courseId).meta;
  const firstOfSection1 = meta.sections[0].lessons[0];
  const lastLesson = meta.sections.at(-1)!.lessons.at(-1)!;
  const summarize = { courseId, lessonId: lastLesson.id, messages: [{ role: "user", content: "Summarize section 1" }] };
  const MARK = "\u001e";

  it("lets the guest tutor read a section once, then answer without tools", async () => {
    const call = `data: ${JSON.stringify({ candidates: [{ content: { role: "model", parts: [{ functionCall: { name: "read_section", args: { section: 1 } }, thoughtSignature: "sig-1" }] }, finishReason: "STOP" }] })}\n\n`;
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(call, { status: 200 }))
      .mockResolvedValueOnce(new Response(sse("Section 1 ", "covers feedback."), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await post(summarize);
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain(`${MARK}{"reading":"Reading section 1: ${meta.sections[0].title}"}${MARK}`);
    expect(text.split(MARK).at(-1)).toBe("Section 1 covers feedback.");

    const first = JSON.parse(String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body));
    expect(first.tools[0].functionDeclarations.map((f: { name: string }) => f.name)).toEqual(["read_section", "read_lessons"]);
    expect(first.systemInstruction.parts[0].text).toContain("<course_outline>");
    const second = JSON.parse(String((fetchMock.mock.calls[1] as unknown as [string, RequestInit])[1].body));
    expect(second.tools).toBeUndefined();
    expect(second.contents.at(-2)).toEqual({ role: "model", parts: [{ functionCall: { name: "read_section", args: { section: 1 } }, thoughtSignature: "sig-1" }] });
    const reply = second.contents.at(-1).parts[0].functionResponse;
    expect(reply.name).toBe("read_section");
    expect(reply.response.content).toContain(`<lesson id="${firstOfSection1.id}"`);
  });

  it("answers ordinary questions in one request, with no status line", async () => {
    const fetchMock = vi.fn(async () => new Response(sse("Just this lesson."), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await post(ask);
    expect(await res.text()).toBe("Just this lesson.");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("Claude tutor", () => {
  const meta = loadCourse(courseId).meta;
  const target = meta.sections[0].lessons.at(-1)!;
  const here = meta.sections.at(-1)!.lessons.at(-1)!;
  const anthropicSse = (blocks: ({ type: "text"; text: string } | { type: "tool_use"; id: string; name: string; input: unknown })[], stop: string) => {
    const ev = (type: string, data: object) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
    let out = ev("message_start", { message: { id: "msg_1", type: "message", role: "assistant", model: "claude-haiku-5-5", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 0 } } });
    blocks.forEach((b, index) => {
      if (b.type === "text") {
        out += ev("content_block_start", { index, content_block: { type: "text", text: "" } });
        out += ev("content_block_delta", { index, delta: { type: "text_delta", text: b.text } });
      } else {
        out += ev("content_block_start", { index, content_block: { type: "tool_use", id: b.id, name: b.name, input: {} } });
        out += ev("content_block_delta", { index, delta: { type: "input_json_delta", partial_json: JSON.stringify(b.input) } });
      }
      out += ev("content_block_stop", { index });
    });
    out += ev("message_delta", { delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 5 } });
    out += ev("message_stop", {});
    return new Response(out, { status: 200, headers: { "content-type": "text/event-stream" } });
  };

  beforeEach(() => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-ant-test");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.example.test");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "pk-test");
    vi.doMock("@supabase/supabase-js", () => ({
      createClient: () => ({ auth: { getUser: async () => ({ data: { user: { id: "user-1", email: "learner@example.test" } }, error: null }) } }),
    }));
  });
  afterEach(() => { vi.doUnmock("@supabase/supabase-js"); });

  it("reads another lesson with a tool, then answers, passing the whole assistant turn back", async () => {
    const bodies: { tools?: { name: string }[]; tool_choice?: { type: string }; messages: { role: string; content: unknown }[]; system: { text: string }[] }[] = [];
    const fetchMock = vi.fn(async (_url: unknown, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)));
      return bodies.length === 1
        ? anthropicSse([{ type: "tool_use", id: "tu_1", name: "read_lessons", input: { lesson_ids: [target.id] } }], "tool_use")
        : anthropicSse([{ type: "text", text: "That lesson explains it." }], "end_turn");
    });
    vi.stubGlobal("fetch", fetchMock);
    const res = await post({ courseId, lessonId: here.id, messages: [{ role: "user", content: `What did ${target.title} say?` }] }, { authorization: "Bearer token" });
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain(`"reading":"Reading ${target.title}"`);
    expect(text.split("\u001e").at(-1)).toBe("That lesson explains it.");
    expect(bodies).toHaveLength(2);
    expect(bodies[0].tools!.map(t => t.name)).toEqual(["read_section", "read_lessons"]);
    expect(bodies[0].tool_choice).toEqual({ type: "auto" });
    expect(bodies[0].system[0].text).toContain("<course_outline>");
    const [, assistant, results] = bodies[1].messages;
    expect(assistant).toEqual({ role: "assistant", content: [{ type: "tool_use", id: "tu_1", name: "read_lessons", input: { lesson_ids: [target.id] } }] });
    expect(results.role).toBe("user");
    expect(JSON.stringify(results.content)).toContain(`<lesson id=\\"${target.id}\\"`);
  });

  it("has to answer after three rounds of reading", async () => {
    const bodies: { tool_choice?: { type: string } }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_url: unknown, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)));
      return bodies.length <= 3
        ? anthropicSse([{ type: "tool_use", id: `tu_${bodies.length}`, name: "read_section", input: { section: 1 } }], "tool_use")
        : anthropicSse([{ type: "text", text: "Done reading." }], "end_turn");
    }));
    const res = await post({ courseId, lessonId: here.id, messages: [{ role: "user", content: "Everything please" }] }, { authorization: "Bearer token" });
    expect((await res.text()).split("\u001e").at(-1)).toBe("Done reading.");
    expect(bodies.map(b => b.tool_choice?.type)).toEqual(["auto", "auto", "auto", "none"]);
  });
});
