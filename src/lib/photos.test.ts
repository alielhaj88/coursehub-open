import { describe, expect, it, vi } from "vitest";
vi.mock("idb-keyval", () => ({ get: vi.fn(), set: vi.fn(), del: vi.fn() }));
vi.mock("@/lib/sync/supabase", () => ({ supabase: () => null }));
import { fitSize, localRef, parseRef, sbRef, storagePath } from "./photos";

describe("photo refs", () => {
  it("round-trips local and sb refs", () => {
    expect(parseRef(localRef("abc"))).toEqual({ kind: "local", id: "abc" });
    expect(parseRef(sbRef("u/c/l/x.jpg"))).toEqual({ kind: "sb", path: "u/c/l/x.jpg" });
  });
  it("rejects unknown refs", () => {
    expect(parseRef("http://x")).toBeNull();
    expect(parseRef("local:")).toBeNull();
  });
  it("builds the storage path under the user id", () => {
    expect(storagePath("u1", "control-systems", "les", "id")).toBe("u1/control-systems/les/id.jpg");
  });
});

describe("fitSize", () => {
  it("scales the longer edge to 1600", () => {
    expect(fitSize(4000, 3000)).toEqual({ w: 1600, h: 1200 });
    expect(fitSize(3000, 4000)).toEqual({ w: 1200, h: 1600 });
  });
  it("never upscales", () => { expect(fitSize(800, 600)).toEqual({ w: 800, h: 600 }); });
});
