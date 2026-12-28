// The worker that finds where people would live on a planet's land (Map Studio, D4032; settle.ts), built to
// dist/ui/settle-worker.js by scripts/build.mjs: some two seconds of work, off the interface's thread. It keeps the
// last land's towns, and finds the ways between the user's own cities along its roads.
import { settle, waysBetween, type SettleLand, type Settled } from './settle.ts';

/** What is asked: a land settled (`key` names it), or the ways between places (directions, three numbers each) on the land settled last. */
export type SettleAsk = { id: number; key: string; land: SettleLand } | { id: number; key: string; places: Float32Array };
export type SettleSaid = { id: number; settled?: Settled; ways?: number[][]; none?: true };

const scope = self as unknown as { postMessage(m: SettleSaid, transfer?: Transferable[]): void; onmessage: ((e: MessageEvent<SettleAsk>) => void) | null };
let last: { key: string; settled: Settled } | null = null;
scope.onmessage = ({ data }) => {
  if ('land' in data) {
    const settled = settle(data.land);
    last = { key: data.key, settled };
    scope.postMessage({ id: data.id, settled });
  } else scope.postMessage(last?.key === data.key ? { id: data.id, ways: waysBetween(last.settled, data.places) } : { id: data.id, none: true });
};
