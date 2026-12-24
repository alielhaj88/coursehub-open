/** Matches a saved Supabase session in document.cookie (one cookie, or numbered parts). In its own file, free of
    browser code, because the theme script (built on the server, run before paint) needs it too. */
export const SESSION_COOKIE = /(?:^|;\s*)sb-[^=;]*-auth-token(?:\.\d+)?=[^;]/;

/** Whether this browser holds a saved session. */
export const hasSessionCookie = (cookie: string) => SESSION_COOKIE.test(cookie);
