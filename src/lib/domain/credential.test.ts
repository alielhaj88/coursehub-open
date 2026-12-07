import { describe, it, expect } from "vitest";
import { credentialId } from "./credential";
describe("credentialId", () => {
  it("is deterministic and well formed", () => {
    const a = credentialId("LA", "linear-algebra", "2026-10-14T18:20:00.000Z");
    expect(a).toMatch(/^CH-LA-[0-9A-HJKMNP-TV-Z]{4}-1014$/);
    expect(credentialId("LA", "linear-algebra", "2026-10-14T18:20:00.000Z")).toBe(a);
  });
  it("differs for different completion moments", () => {
    expect(credentialId("CS", "control-systems", "2027-01-02T10:00:00Z")).not.toBe(credentialId("CS", "control-systems", "2027-01-03T10:00:00Z"));
  });
});
