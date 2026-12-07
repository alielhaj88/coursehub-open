import { describe, it, expect } from "vitest";
import { isSignupsDisabled, passwordSignInMessage, sendLinkMessage, setPasswordMessage, SIGNUPS_OFF } from "./authErrors";

describe("auth messages", () => {
  it("explains disabled sign-ups instead of showing the raw error", () => {
    expect(isSignupsDisabled({ message: "Signups not allowed for otp", status: 422 })).toBe(true);
    expect(sendLinkMessage({ message: "Signups not allowed for otp" })).toBe(SIGNUPS_OFF);
    expect(sendLinkMessage({ code: "otp_disabled", message: "x" })).toBe(SIGNUPS_OFF);
  });
  it("reads a wrong email and a wrong password the same", () => {
    const a = passwordSignInMessage({ code: "invalid_credentials", message: "Invalid login credentials", status: 400 });
    expect(a).toBe("That email or password isn't right.");
    expect(passwordSignInMessage({ code: "user_not_found", message: "User not found", status: 400 })).toBe(a);
  });
  it("names rate limits and network failures", () => {
    expect(passwordSignInMessage({ status: 429, message: "x" })).toMatch(/Too many/);
    expect(passwordSignInMessage({ name: "AuthRetryableFetchError", status: 0, message: "Failed to fetch" })).toMatch(/Can't reach/);
    expect(setPasswordMessage({ code: "weak_password", message: "x" })).toMatch(/too easy/);
  });
});
