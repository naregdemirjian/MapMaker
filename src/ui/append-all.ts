/**
 * (D606) Every item of `from` put at the end of `into`, one by one: `into.push(...from)` passes each as an argument,
 * and the hundred thousand changes of adding every country at once overflowed the stack.
 */
export function appendAll<T>(into: T[], from: readonly T[]): T[] {
  for (const x of from) into.push(x);
  return into;
}
