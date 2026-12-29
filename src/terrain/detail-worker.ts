// The worker that makes the Earth's finer heights (D357), built to dist/ui/detail-worker.js by scripts/build.mjs:
// tiles fetched and decoded, grids built and their textures' heights made here, off the interface's thread; the
// interface (detail-cache.ts) says what is wanted and what no longer is, and is handed each grid whole.
import { make, makeBest, wantTiles, pump, loadShipped, type Base, type Wish, type ToMaker, type FromMaker } from './detail-maker.ts';

const scope = self as unknown as { postMessage(m: FromMaker, transfer?: Transferable[]): void; onmessage: ((e: MessageEvent<ToMaker>) => void) | null };
/** The heights kept that grids are built over (the last few given). */
const bases = new Map<string, Base>();
const wishes = new Map<number, Wish & { told: string }>();
const wishOf = (id: number) => {
  let w = wishes.get(id);
  if (!w) { w = { alive: true, done: 0, total: 0, told: '' }; wishes.set(id, w); }
  return w;
};

// (D2001) The sea floor's mends are needed by every tile: read while the first are on their way.
void loadShipped('mends');

// How far each wish has come, told as it changes.
setInterval(() => {
  for (const [id, w] of wishes) {
    const now = `${w.done}/${w.total}`;
    if (now !== w.told) { w.told = now; scope.postMessage({ type: 'progress', wish: id, done: w.done, total: w.total }); }
    if (!w.alive) wishes.delete(id);
  }
}, 100);

scope.onmessage = (e) => {
  const m = e.data;
  if (m.type === 'base') {
    bases.set(m.base.key, m.base);
    while (bases.size > 3) bases.delete(bases.keys().next().value!);
  } else if (m.type === 'drop') {
    const w = wishes.get(m.wish);
    if (w) { w.alive = false; pump(); }
  } else if (m.type === 'tiles') wantTiles(m.needs, wishOf(m.wish), m.prio, m.mid);
  else if (m.type === 'make') {
    const base = bases.get(m.baseKey);
    if (!base) { scope.postMessage({ type: 'made', id: m.id, made: undefined }); return; }
    (m.best ? makeBest : make)(m.need, base, m.maxCells, m.slice, wishOf(m.wish), m.prio, m.mid, m.levels).then((made) => {
      const transfer: Transferable[] = made ? [made.grid.data.buffer as ArrayBuffer, ...(made.grid.levels ?? []).map((l) => l.buffer as ArrayBuffer)] : [];
      scope.postMessage({ type: 'made', id: m.id, made }, transfer);
    }, () => scope.postMessage({ type: 'made', id: m.id, made: undefined }));
  }
};
