// (D537, history-6) The questions after drawing remember their last answer (for this session), and an answer can be
// kept "until I change the date": the next strokes at the same date then go in without the question.
import { store } from './store.ts';

export interface Answer { choice: string; target?: string; until?: string }

const answers = new Map<string, Answer>();
const dateKey = () => `${store.spaceId}|${store.time.day}:${store.time.ms}`;

/** The answer given last to a question, if any. */
export const lastAnswer = (q: string): Answer | undefined => answers.get(q);

/** Keep an answer; `keep`: until the date viewed (or the map) changes, the question is not asked again. */
export function rememberAnswer(q: string, a: Answer, keep = false): void {
  answers.set(q, { ...a, until: keep ? dateKey() : undefined });
}

/** The answer kept for the date viewed, if one is (the question is then answered without asking). */
export function keptAnswer(q: string): Answer | null {
  const a = answers.get(q);
  return a?.until && (a.until === dateKey() || a.until === 'always') ? a : null;
}

/** Whether an answer is kept now for this question (its box shows the tick). */
export const answerKept = (q: string): boolean => !!keptAnswer(q);

/** Forget the kept answer (the tick taken off). */
export function stopKeeping(q: string): void {
  const a = answers.get(q);
  if (a) answers.set(q, { ...a, until: undefined });
}

/** (words-1) An answer set on the tool's bar: it holds at every date until set back to "Ask each time". */
export function setAlways(q: string, a: Answer | null): void {
  if (a) answers.set(q, { ...a, until: 'always' }); else stopKeeping(q);
}

/** Whether the answer in force was set on the tool's bar. */
export const isAlways = (q: string): boolean => answers.get(q)?.until === 'always';
