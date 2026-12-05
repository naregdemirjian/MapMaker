// A handful of relief tiles made one after another in this thread, each timed, with the land's share in each: for
// profiling (node --cpu-prof) and for proving a change gives the same tiles (a fingerprint of all of them).
//   node tiles.ts <cache folder> <seed> [level 3|4] [every n-th tile, default 16] [first]
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { serialize, deserialize } from 'node:v8';
import { createHash } from 'node:crypto';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { reliefSourceOf } = await import(`${R0}/src/planet/detail/source.ts`);
const rel = await import(`${R0}/src/planet/detail/relief.ts`);
const { T, faceCells } = await import(`${R0}/src/planet/detail/cube.ts`);
const [dir, seedS, levelS, everyS, firstS] = process.argv.slice(2), seed = Number(seedS ?? 4), L = Number(levelS ?? 3), every = Number(everyS ?? 16), first = Number(firstS ?? 0);
mkdirSync(dir, { recursive: true });
const cache = async <V>(name: string, make: () => V | Promise<V>): Promise<V> => { const f = `${dir}/${name}-${seed}.bin`; if (existsSync(f)) return deserialize(readFileSync(f)); const v = await make(); writeFileSync(f, serialize(v)); return v; };
const def = newDefinition('earthlike', seed), P = { level: 5, durationMyr: Math.min(def.simulation.spanMyr ?? 500, def.history.ageGyr * 1000), frameEveryMyr: 25, sea: true };
const src: any = await cache('src', () => reliefSourceOf(new Pipeline(new LocalExecutor()), def, P));
const top: any = await cache('top', () => rel.reliefTop(src));
const k3 = 2 ** rel.RELIEF, N3 = faceCells(rel.RELIEF);
// (For High's tiles: the relief at 5 km whole, blended, with its water and ways, kept once made.)
const coarse: any = L === rel.HIGH ? await cache('coarse', () => {
  const raw = new Map<string, Float32Array>(), Q = new Float32Array(6 * N3 * N3), ways = new Int8Array(6 * N3 * N3), data = new Int16Array(6 * N3 * N3);
  const all: any[] = []; for (let f = 0; f < 6; f++) for (let y = 0; y < k3; y++) for (let x = 0; x < k3; x++) all.push({ face: f, x, y });
  for (const t of all) { const r = rel.reliefTile({ ...t, src, window: rel.topWindowOf(top, t.face, t.x, t.y) }); raw.set(`${t.face}/${t.x}/${t.y}`, r.h);
    for (let j = 0; j < T; j++) { const row = (t.face * N3 + t.y * T + j) * N3 + t.x * T; Q.set(r.Q.subarray(j * T, (j + 1) * T), row); ways.set(r.dir.subarray(j * T, (j + 1) * T), row); } }
  for (const t of all) { const h = rel.bakeTile(t.face, t.x, t.y, (q: any) => raw.get(`${q.face}/${q.x}/${q.y}`)); for (let j = 0; j < T; j++) { const row = (t.face * N3 + t.y * T + j) * N3 + t.x * T; for (let i = 0; i < T; i++) data[row + i] = Math.max(-32768, Math.min(32767, Math.round(h[j * T + i]))); } }
  return { data, Q, ways };
}) : null;
const k = 2 ** L, all: any[] = []; for (let f = 0; f < 6; f++) for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) all.push({ face: f, x, y });
const hash = createHash('sha256'), rows: string[] = []; let total = 0, n = 0;
for (let q = first; q < all.length; q += every) {
  const t = all[q];
  const window = L === rel.RELIEF ? rel.topWindowOf(top, t.face, t.x, t.y) : rel.parentWindowOf(L, t.face, t.x, t.y, (w: any, i: number) => { const c = (w.f[i] * N3 + w.gj[i]) * N3 + w.gi[i]; w.h[i] = coarse.data[c]; w.Q[i] = coarse.Q[c]; w.dir[i] = coarse.ways[c]; });
  const t0 = performance.now(), r = rel.reliefTile({ ...t, src, window, level: L, heightsOnly: L !== rel.RELIEF }), s = (performance.now() - t0) / 1000;
  let land = 0, lo = Infinity, hi = -Infinity; for (const v of r.h) { if (v > 0) land++; if (v < lo) lo = v; if (v > hi) hi = v; }
  hash.update(new Uint8Array(r.h.buffer, r.h.byteOffset, r.h.byteLength)); if (r.Q.length) { hash.update(new Uint8Array(r.Q.buffer, r.Q.byteOffset, r.Q.byteLength)); hash.update(new Uint8Array(r.dir.buffer, r.dir.byteOffset, r.dir.byteLength)); }
  rows.push(`${t.face}/${t.x}/${t.y} land ${(100 * land / r.h.length).toFixed(0)}% ${lo.toFixed(0)}..${hi.toFixed(0)} m: ${s.toFixed(2)} s`); total += s; n++;
}
if (!process.env.QUIET) console.log(rows.join('\n'));
console.log(`level ${L}: ${n} tiles in ${total.toFixed(1)} s (mean ${(total / n).toFixed(2)}); fingerprint ${hash.digest('hex').slice(0, 16)}`);
