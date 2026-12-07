import { hash } from "./rng";
const B32 = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // Crockford
/** A credential id as it appears in /c/ links: 4 characters for public courses, 8 for private ones. */
export const CREDENTIAL_RE = /^CH-[A-Z]{2}-(?:[0-9A-Z]{4}|[0-9A-Z]{8})-\d{4}$/;
const mmdd = (iso: string) => { const d = new Date(iso); return `${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`; };
/** Random, so a private course's public link can't be found by trying ids. */
export function privateCredentialId(code: string, completedAtIso: string): string {
  const s = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => B32[b % 32]).join("");
  return `CH-${code}-${s}-${mmdd(completedAtIso)}`;
}
export function credentialId(code: string, courseId: string, completedAtIso: string): string {
  let h = hash(`${courseId}|${completedAtIso}`); let s = "";
  for (let i = 0; i < 4; i++) { s += B32[h % 32]; h = Math.floor(h / 32); }
  return `CH-${code}-${s}-${mmdd(completedAtIso)}`;
}
