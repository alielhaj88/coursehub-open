/** Pure quiz helpers. Quiz state lives in the component and is never persisted. */

/** firstTry[i]: null until question i is answered, then whether the first pick was right. */
export type FirstTry = (boolean | null)[];

export const newRun = (n: number): FirstTry => Array.from({ length: n }, () => null);

/** Record the first pick for a question; later picks (after Try again) never change it. */
export function recordFirstTry(run: FirstTry, q: number, correct: boolean): FirstTry {
  if (run[q] !== null) return run;
  const next = run.slice(); next[q] = correct; return next;
}

export const score = (run: FirstTry) => run.filter(v => v === true).length;

/** Maps a key press to an option index: 1-9 or a-i. Null when the key is not an answer for n options. */
export function optionForKey(key: string, n: number): number | null {
  if (key.length !== 1) return null;
  const k = key.toLowerCase();
  const i = /[1-9]/.test(k) ? Number(k) - 1 : /[a-i]/.test(k) ? k.charCodeAt(0) - 97 : -1;
  return i >= 0 && i < n ? i : null;
}

export const optionLetter = (i: number) => String.fromCharCode(65 + i);
