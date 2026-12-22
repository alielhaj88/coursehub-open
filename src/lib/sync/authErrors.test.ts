import { describe, it, expect } from "vitest";
import { isSignupsDisabled, passwordSignInMessage, sendLinkMessage, setPasswordMessage, SIGNUPS_OFF } from "./authErrors";

describe("auth messages", () => {
  it("explains disabled sign-ups instead of showing the raw error", () => {
    expect(isSignupsDisabled({ message: "Signups not allowed for otp", status: 422 })).toBe(true);
    expect(sendLinkMessage({ message: "Signups not allowed for otp" })).toBe(SIGNUPS_OFF);
    expect(sendLinkMessage({ code: "otp_disabled", message: "x" })).toBe(SIGNUPS_OFF);
  });
  it("points someone with a given account to their password when the link can't be emailed", () => {
    const e = { code: "email_address_not_authorized", message: "Email address not authorized", status: 400 };
    expect(sendLinkMessage(e)).toBe("Email links don't reach this address. If you were given a password, use it instead.");
  });
  it("doesn't tell an invited person that sign-in is only for the owner", () => {
    expect(SIGNUPS_OFF).toBe("Sign-in is by invitation. Your progress is saved in this browser.");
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
