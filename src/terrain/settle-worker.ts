// The worker that finds where people would live on a planet's land (Map Studio, D4032; settle.ts), built to
// dist/ui/settle-worker.js by scripts/build.mjs: some two seconds of work, off the interface's thread. It keeps the
// last two lands' towns, and finds the ways between the user's own cities along their roads.
import { settle, waysBetween, type SettleLand, type Settled } from './settle.ts';

/** What is asked: a land settled (`key` names it), or the ways between places (directions, three numbers each) on a land it still has. */
export type SettleAsk = { id: number; key: string; land: SettleLand } | { id: number; key: string; places: Float32Array };
export type SettleSaid = { id: number; settled?: Settled; ways?: number[][]; none?: true };

const scope = self as unknown as { postMessage(m: SettleSaid, transfer?: Transferable[]): void; onmessage: ((e: MessageEvent<SettleAsk>) => void) | null };
let kept: Array<{ key: string; settled: Settled }> = [];
scope.onmessage = ({ data }) => {
  if ('land' in data) {
    const settled = settle(data.land);
    kept = [{ key: data.key, settled }, ...kept.filter((k) => k.key !== data.key)].slice(0, 2);
    scope.postMessage({ id: data.id, settled });
  } else { const k = kept.find((x) => x.key === data.key); scope.postMessage(k ? { id: data.id, ways: waysBetween(k.settled, data.places) } : { id: data.id, none: true }); }
};
