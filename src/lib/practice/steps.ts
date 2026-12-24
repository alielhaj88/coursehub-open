/** What a worked example shows, from how many of its steps have been opened. */

/** A step asks for its number only when it has an answer to check against. */
export const stepAsks = (s: { ask?: unknown; answer?: number } | undefined) => !!s?.ask && s.answer !== undefined;

/**
 * `opened` counts the steps already worked through, so it runs from 0 to steps.length.
 * `at` is the step on screen, `asking` whether its question still hides the working, `done` whether every step is open.
 * Arriving at the last step is not finishing it: if it asks something, it is done only once its working is opened.
 */
export function stepperView(steps: { ask?: unknown; answer?: number }[], opened: number) {
  const n = Math.max(0, Math.min(steps.length, opened));
  const at = Math.max(0, Math.min(steps.length - 1, n));
  const asking = n < steps.length && stepAsks(steps[at]);
  return { at, asking, done: at === steps.length - 1 && !asking };
}
