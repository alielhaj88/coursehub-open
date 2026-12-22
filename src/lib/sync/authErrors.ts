/** Plain-words messages for Supabase auth errors. None of them reveals whether an account exists. */
export type AuthErr = { message?: string; status?: number; code?: string; name?: string } | null | undefined;

const text = (e: AuthErr) => `${e?.message ?? ""}`;

export const isNetwork = (e: AuthErr) =>
  !!e && (e.name === "AuthRetryableFetchError" || e.status === 0 || /failed to fetch|network|load failed|fetch/i.test(text(e)));
export const isRateLimit = (e: AuthErr) => !!e && (e.status === 429 || /^over_.*rate_limit$/.test(e.code ?? "") || /rate limit|too many/i.test(text(e)));
/** Sign-ups are switched off in the project: the email-link flow can only sign in an existing account. */
export const isSignupsDisabled = (e: AuthErr) =>
  !!e && (e.code === "signup_disabled" || e.code === "otp_disabled" || /signups? not allowed|signups? (are )?disabled|not allowed for otp/i.test(text(e)));

const NETWORK = "Can't reach the server. Check your connection and try again.";
const RATE = "Too many attempts. Wait a minute and try again.";

export const SIGNUPS_OFF = "Sign-in is by invitation. Your progress is saved in this browser.";

/** Sending the sign-in link. */
export function sendLinkMessage(e: AuthErr): string {
  if (isSignupsDisabled(e)) return SIGNUPS_OFF;
  if (isRateLimit(e)) return RATE;
  if (isNetwork(e)) return NETWORK;
  if (e?.code === "email_address_not_authorized" || /address not authorized/i.test(text(e))) return "Email links don't reach this address. If you were given a password, use it instead.";
  return "Couldn't send the link. Try again in a moment.";
}

/** Email and password. Wrong email and wrong password read the same. */
export function passwordSignInMessage(e: AuthErr): string {
  if (isRateLimit(e)) return RATE;
  if (isNetwork(e)) return NETWORK;
  if (isSignupsDisabled(e)) return SIGNUPS_OFF;
  return "That email or password isn't right.";
}

/** Setting a new password while signed in. */
export function setPasswordMessage(e: AuthErr): string {
  if (isRateLimit(e)) return RATE;
  if (isNetwork(e)) return NETWORK;
  if (e?.code === "same_password") return "That's already your password. Choose a different one.";
  if (e?.code === "weak_password") return "That password is too easy to guess. Try a longer one.";
  if (e?.code === "reauthentication_needed" || e?.code === "reauthentication_not_valid") return "For safety, sign in again with an email link, then try once more.";
  return "Couldn't save the password. Try again in a moment.";
}
