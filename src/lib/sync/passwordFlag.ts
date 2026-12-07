/** Supabase doesn't say whether an account has a password, so this device remembers what it has seen:
    set here, or used to sign in. Cleared with "Clear this device". */
const KEY = "coursehub:password-set";

export const readPasswordFlag = (email?: string): boolean => {
  try { return !!email && localStorage.getItem(KEY)?.toLowerCase() === email.toLowerCase(); } catch { return false; }
};
export const writePasswordFlag = (email: string) => { try { localStorage.setItem(KEY, email); } catch { /* private mode */ } };
export const clearPasswordFlag = () => { try { localStorage.removeItem(KEY); } catch { /* private mode */ } };
