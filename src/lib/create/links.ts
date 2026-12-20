/* Checks that the outside links a writer gave actually exist. Server only. */

const TIMEOUT_MS = 4000;

/** Only public web addresses are ever fetched: https, a named host, no port, no IP literals. */
export function checkable(url: string): boolean {
  try {
    const u = new URL(url);
    const h = u.hostname.toLowerCase();
    return u.protocol === "https:" && !u.port && !u.username && h.includes(".") && !/^[\d.]+$/.test(h) && !h.includes(":") && !/(^|\.)(localhost|local|internal|lan|home|corp)$/.test(h);
  } catch { return false; }
}

/** "dead" for a page that's missing or a host that doesn't answer; anything else (even 403) counts as there. */
async function probe(url: string): Promise<boolean> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    // redirects aren't followed (a redirect could point anywhere): a page that redirects counts as there
    let res = await fetch(url, { method: "HEAD", redirect: "manual", signal: ctrl.signal, headers: { "User-Agent": "CourseHub link check" } });
    if (res.status === 405 || res.status === 501) res = await fetch(url, { method: "GET", redirect: "manual", signal: ctrl.signal, headers: { "User-Agent": "CourseHub link check" } });
    return !(res.status === 404 || res.status === 410 || res.status >= 500);
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
}

/** The links among `urls` that don't resolve. */
export async function deadLinks(urls: string[]): Promise<Set<string>> {
  const results = await Promise.all(urls.map(async u => [u, checkable(u) && await probe(u)] as const));
  return new Set(results.filter(([, live]) => !live).map(([u]) => u));
}
