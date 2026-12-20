import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/*
 * Signatures for course creation. Server only.
 *
 * The browser carries the work between calls (the outline, the job ticket, the written lessons, and for a
 * visitor the finished course itself, which lives on their device). Everything the server will later put into
 * a prompt or trust as "ours" comes back with an HMAC made here, so a page can't swap in text of its own.
 * The key is derived from CREATE_SECRET, or else from the AI keys the server already holds.
 */

/** JSON with object keys sorted at every level, so the same value always hashes the same. */
export function canonical(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).filter(k => o[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${canonical(o[k])}`).join(",")}}`;
}

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

let cached: Buffer | null | undefined;
/** The signing key, or null when the server has no secret to derive one from. */
export function signingKey(): Buffer | null {
  if (cached !== undefined) return cached;
  const base = process.env.CREATE_SECRET || process.env.ANTHROPIC_API_KEY || process.env.GEMINI_API_KEY;
  cached = base ? createHmac("sha256", base).update("coursehub:create:v1").digest() : null;
  return cached;
}
/** For tests. */
export function setSigningKeyForTests(secret: string | null) { cached = secret ? createHmac("sha256", secret).update("coursehub:create:v1").digest() : null; }

export function sign(kind: string, payload: unknown): string {
  const key = signingKey();
  if (!key) throw new Error("no signing key");
  return createHmac("sha256", key).update(`${kind}\n${canonical(payload)}`).digest("base64url");
}

export function verify(kind: string, payload: unknown, sig: unknown): boolean {
  if (typeof sig !== "string" || sig.length > 100 || !signingKey()) return false;
  const want = Buffer.from(sign(kind, payload)), got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got);
}

/** Hashes of each lesson body, keyed by lesson id: what a sealed course signs in place of the bodies. */
export const bodyHashes = (bodies: Record<string, string>) => Object.fromEntries(Object.entries(bodies).map(([k, v]) => [k, sha256(v)]));
