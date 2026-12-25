// Long work on the page's own thread, a few milliseconds at a time (D1165). A routine is written once, as steps: a
// generator that stops after each small part of its work (a row of cells). It is run whole where its result is needed at
// once, or in pieces, the page drawing and answering in between: the same steps in the same order, so the same result.

/** A step's end; 'rest' asks for a rest at once, whatever time is left. */
export type Steps<T> = Generator<void | 'rest', T>;

/** The steps run whole, now. */
export function whole<T>(steps: Steps<T>): T {
  let r = steps.next();
  while (!r.done) r = steps.next();
  return r.value;
}

/** A loop over `n` as steps (D1166): `part` does those from `a` up to `b`, `by` of them to a step. */
export function* inParts(n: number, by: number, part: (a: number, b: number) => void): Steps<void> {
  for (let a = 0; a < n; a += by) { part(a, Math.min(n, a + by)); yield; }
}

/** How long a piece holds the page (ms): it ends with the first step past this. */
const PIECE_MS = 8;

/** The steps run in pieces, each after a turn of the page's (the first too: nothing is done where it is called). */
export async function inPieces<T>(steps: Steps<T>): Promise<T> {
  for (;;) {
    await turn();
    const until = performance.now() + PIECE_MS;
    let r = steps.next();
    while (!r.done && r.value !== 'rest' && performance.now() < until) r = steps.next();
    if (r.done) return r.value;
  }
}

/** The works waiting to go on, in order (several planets may be in the making at once). */
const waiting: Array<() => void> = [];
let asked = false;

/** Resolves once the page has had its turn (a frame, a click): one piece between two turns, however many works there are. */
function turn(): Promise<void> {
  return new Promise((go) => { waiting.push(go); if (!asked) ask(); });
}

/** (By a message: a timer waits 4 ms every time, and a whole second where the window is out of sight.) */
function ask(): void {
  asked = true;
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => {
    port1.close();
    waiting.shift()!();
    // (The piece runs right after this message; only then is the next turn asked for, behind what the page has waiting.)
    queueMicrotask(() => { asked = false; if (waiting.length) ask(); });
  };
  port2.postMessage(null);
}
