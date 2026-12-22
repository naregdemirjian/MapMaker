// The worker that colours the Earth's finer heights for the satellite colours (Map Studio, D4004), built to
// dist/ui/mapcolour-worker.js by scripts/build.mjs: a band of a grid at a time, off the interface's thread.
import { bandColours, type BandJob } from './mapcolour-close.ts';

const scope = self as unknown as { postMessage(m: { id: number; out: Uint8Array }, transfer?: Transferable[]): void; onmessage: ((e: MessageEvent<{ id: number; job: BandJob }>) => void) | null };
scope.onmessage = (e) => {
  const out = bandColours(e.data.job);
  scope.postMessage({ id: e.data.id, out }, [out.buffer as ArrayBuffer]);
};
