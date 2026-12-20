type Norm = { t: string; starts: number[]; ends: number[] };

/** Fold case and accents, collapse every run of non-letters/digits to one space, and map each normalized char back to the original string. */
function normalize(input: string): Norm {
  let t = ""; const starts: number[] = []; const ends: number[] = [];
  let i = 0;
  for (const cp of input) {
    const from = i, to = i + cp.length; i = to;
    const folded = cp.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    for (const ch of folded) {
      if (/[\p{L}\p{N}]/u.test(ch)) { t += ch; starts.push(from); ends.push(to); }
      else if (t && !t.endsWith(" ")) { t += " "; starts.push(from); ends.push(to); }
    }
  }
  if (t.endsWith(" ")) { t = t.slice(0, -1); starts.pop(); ends.pop(); }
  return { t, starts, ends };
}

/** The normalized form alone (what `normalize(x).t` gives), without the position maps: for indexing long texts in linear time. */
export function fold(input: string): string {
  return input.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** Subsequence match only ever scores below this; every substring match scores above it. */
const FUZZY_CAP = 399;

/** null = no match. Higher score is better. Ranges refer to the ORIGINAL text. */
export function match(q: string, text: string): { score: number; ranges: [number, number][] } | null {
  const query = normalize(q).t;
  if (!query) return { score: 1, ranges: [] };
  const { t, starts, ends } = normalize(text);
  const wordStart = (k: number) => k === 0 || t[k - 1] === " ";
  const toOrig = (a: number, b: number): [number, number] => [starts[a], ends[b - 1]];

  // Substring tier: consider every occurrence, keep the best.
  let best = -1, bestIdx = -1;
  for (let idx = t.indexOf(query); idx >= 0; idx = t.indexOf(query, idx + 1)) {
    const s = idx === 0 ? 1000 - t.length : Math.max(400, 600 - idx + (wordStart(idx) ? 200 : 0) - t.length * 0.1);
    if (s > best) { best = s; bestIdx = idx; }
  }
  if (bestIdx >= 0) return { score: best, ranges: [toOrig(bestIdx, bestIdx + query.length)] };

  // Fuzzy tier: subsequence, boosted for contiguous runs and word starts.
  let ti = 0, s = 0, run = 0;
  const norm: [number, number][] = [];
  for (const ch of query) {
    const f = t.indexOf(ch, ti); if (f < 0) return null;
    run = f === ti ? run + 1 : 0;
    s += 10 + run * 5 + (wordStart(f) ? 15 : 0);
    const last = norm[norm.length - 1];
    if (last && last[1] === f) last[1]++; else norm.push([f, f + 1]);
    ti = f + 1;
  }
  return { score: Math.min(s, FUZZY_CAP), ranges: norm.map(([a, b]) => toOrig(a, b)) };
}

/** 0 = no match. Higher is better. */
export function score(q: string, text: string): number {
  return match(q, text)?.score ?? 0;
}

export function highlight(q: string, text: string): [number, number][] {
  return match(q, text)?.ranges ?? [];
}
