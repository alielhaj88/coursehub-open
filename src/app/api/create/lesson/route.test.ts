import { beforeEach, describe, expect, it, vi } from "vitest";
import { canonical, setSigningKeyForTests, sha256, sign } from "@/lib/create/seal";
import { normalizePlan } from "@/lib/create/build";
import { Brief, type Outline } from "@/lib/create/spec";

const askJson = vi.fn();
const dead = new Set<string>();
vi.mock("@/lib/create/models", () => ({ askJson: (o: unknown) => askJson(o) }));
vi.mock("@/lib/create/links", () => ({ deadLinks: async (urls: string[]) => new Set(urls.filter(u => dead.has(u))) }));
vi.mock("@/lib/tutor/guest", () => ({ takeJobBudget: async () => true }));
vi.mock("@/lib/create/server", async original => ({ ...(await original<object>()), caller: async () => ({ tier: "claude" }), take: async () => null }));
import { POST } from "./route";

const brief = Brief.parse({ topic: "Heat", level: "basics", size: "crash", practice: ["examples"], goals: ["work"] });
const body = "Heat moves from hot to cold, and the rate depends on the area, the material and the temperature difference between the two sides. ".repeat(12);
const reply = (sources: object[]) => ({ ok: true, model: "m", json: { lede: "l", body, examples: [], code: [], cards: [], questions: [], exercise: {}, sources } });
const gone = { name: "Gone", url: "https://gone.org/x", kind: "article" }, live = { name: "Live", url: "https://live.org/x", kind: "article" };

let outline: Outline;
const write = async () => {
  const lesson = outline.sections[0].lessons[0];
  const ticket = { job: "a".repeat(20), tier: "claude", oh: sha256(canonical(outline)), exp: Date.now() + 60_000, lessons: 5 };
  const r = await POST(new Request("http://x/api", { method: "POST", body: JSON.stringify({ ticket, tsig: sign("ticket", ticket), outline, lessonId: lesson.id }) }));
  return { status: r.status, json: await r.json() };
};

describe("a written lesson's sources", () => {
  beforeEach(() => {
    setSigningKeyForTests("k"); process.env.ANTHROPIC_API_KEY ??= "test"; vi.spyOn(console, "warn").mockImplementation(() => {});
    askJson.mockReset(); dead.clear(); dead.add(gone.url);
    outline = normalizePlan({ title: "Heat", subtitle: "s", profile: "p", reward_suggestion: "", concepts: [{ key: "q", title: "Heat rate", section: 0 }], sections: [{ title: "Basics", summary: "", lessons: [{ title: "Conduction", type: "reading", focus: "f", concepts: ["q"] }] }] }, brief, "claude")!;
  });

  it("keeps the ones that resolve, without asking again", async () => {
    askJson.mockResolvedValueOnce(reply([gone, live]));
    const r = await write();
    expect(r.status).toBe(200);
    expect(r.json.lesson.fm.sources).toEqual([live]);
    expect(askJson).toHaveBeenCalledTimes(1);
  });
  it("asks for sources alone when none resolve, naming the dead ones", async () => {
    askJson.mockResolvedValueOnce(reply([gone])).mockResolvedValueOnce({ ok: true, model: "m", json: { sources: [live] } });
    const r = await write();
    expect(r.json.lesson.fm.sources).toEqual([live]);
    expect(askJson.mock.calls[1][0].user).toContain(gone.url);
  });
  it("never hands out a reading with no source", async () => {
    askJson.mockResolvedValueOnce(reply([])).mockResolvedValueOnce({ ok: true, model: "m", json: { sources: [gone] } });
    expect((await write()).status).toBe(502);
  });
});
