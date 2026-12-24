import { describe, expect, it } from "vitest";
import { hasSessionCookie } from "./session-cookie";
import { isVisitor } from "./visitor";

const session = "theme=dark; sb-abcd-auth-token.0=base64-eyJ; sb-abcd-auth-token.1=xyz";

describe("hasSessionCookie", () => {
  it("finds a whole or split session", () => {
    expect(hasSessionCookie(session)).toBe(true);
    expect(hasSessionCookie("sb-abcd-auth-token=base64-eyJ")).toBe(true);
  });
  it("ignores other cookies, a cleared session and a sign-in that never finished", () => {
    expect(hasSessionCookie("")).toBe(false);
    expect(hasSessionCookie("sb-abcd-auth-token=; a=b")).toBe(false);
    expect(hasSessionCookie("sb-abcd-auth-token-code-verifier=base64-x")).toBe(false);
  });
});

describe("isVisitor", () => {
  const base = { state: "local" as const, userId: null, cookie: "" };
  it("is true at once without a saved session", () => expect(isVisitor(base)).toBe(true));
  it("waits while a saved session loads, then follows it", () => {
    expect(isVisitor({ ...base, cookie: session })).toBe(false);
    expect(isVisitor({ ...base, state: "syncing", email: "a@x.com", cookie: session })).toBe(false);
    expect(isVisitor({ ...base, state: "signed-out", cookie: session })).toBe(true);
  });
  it("is false for a known account", () => expect(isVisitor({ ...base, state: "offline", userId: "u1" })).toBe(false));
});
