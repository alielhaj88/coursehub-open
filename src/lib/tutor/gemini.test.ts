import { describe, expect, it } from "vitest";
import { geminiChunks, geminiRequestBody, GEMINI_MAX_TOKENS } from "./gemini";

const stream = (...parts: string[]) => new ReadableStream<Uint8Array>({
  start(c) { const e = new TextEncoder(); for (const p of parts) c.enqueue(e.encode(p)); c.close(); },
});
const collect = async (s: ReadableStream<Uint8Array>) => { const out = []; for await (const c of geminiChunks(s)) out.push(c); return out; };
const ev = (o: unknown) => `data: ${JSON.stringify(o)}\r\n\r\n`;

describe("geminiRequestBody", () => {
  it("maps the history and keeps the lesson in the system instruction", () => {
    const b = geminiRequestBody("SYS", [{ role: "user", content: "hi" }, { role: "assistant", content: "yo" }, { role: "user", content: "q" }]);
    expect(b.systemInstruction.parts[0].text).toBe("SYS");
    expect(b.contents.map(c => c.role)).toEqual(["user", "model", "user"]);
    expect(b.generationConfig.maxOutputTokens).toBe(GEMINI_MAX_TOKENS);
  });
});

describe("geminiChunks", () => {
  it("yields text and the finish reason", async () => {
    const out = await collect(stream(
      ev({ candidates: [{ content: { parts: [{ text: "Hel" }] } }] }),
      ev({ candidates: [{ content: { parts: [{ text: "lo" }] }, finishReason: "STOP" }] }),
    ));
    expect(out.map(c => c.text).join("")).toBe("Hello");
    expect(out.at(-1)!.finish).toBe("STOP");
  });

  it("copes with an event split across reads and with LF-only separators", async () => {
    const e = JSON.stringify({ candidates: [{ content: { parts: [{ text: "split" }] } }] });
    const out = await collect(stream(`data: ${e.slice(0, 20)}`, `${e.slice(20)}\n\n`, `data: ${e}\n\n`));
    expect(out.map(c => c.text)).toEqual(["split", "split"]);
  });

  it("drops thinking parts and junk, and flags a blocked prompt", async () => {
    const out = await collect(stream(
      ev({ candidates: [{ content: { parts: [{ text: "secret thoughts", thought: true }, { text: "answer" }] } }] }),
      "data: not json\n\n", ": comment\n\n",
      ev({ promptFeedback: { blockReason: "SAFETY" } }),
    ));
    expect(out.map(c => c.text).join("")).toBe("answer");
    expect(out.at(-1)!.blocked).toBe(true);
  });

  it("reads a last event that has no blank line after it", async () => {
    const out = await collect(stream(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: "tail" }] } }] })}`));
    expect(out[0].text).toBe("tail");
  });
});
