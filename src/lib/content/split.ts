/** In an exercise, whatever follows this line is shown after the steps: answer keys, further parts. */
const MARKER = /^\{\/\* after-steps \*\/\}[ \t]*$/m;

export function splitAfterSteps(source: string): [string, string] {
  const [before, ...rest] = source.split(MARKER);
  return [before.trim(), rest.join("\n").trim()];
}
