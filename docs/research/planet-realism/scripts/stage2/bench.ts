// Stage 2, proof 1 (D294): the relief engine run on a source kept on disk (the Earth as a foundation, earth-src.ts; or
// a planet's), as the app runs it: the whole planet at level 0, then the relief's 384 tiles, their joins blended, and
// the whole picture of its heights (4,096 x 2,048, as the map has it).
//
//   node bench.ts top   <source.bin> <out folder>            the level-0 relief (kept as top.bin)
//   node bench.ts tiles <source.bin> <out folder> <i> <n>    every n-th tile from the i-th (run n of these at once)
//   node bench.ts bake  <source.bin> <out folder>            joins blended, the picture written (heights.i16)
// Settings tried other than as set: TRIAL='key=value,...' (relief.ts TRIAL).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { serialize, deserialize } from 'node:v8';
const R0 = '/home/user/MapMaker';
const rel = await import(`${R0}/src/planet/detail/relief.ts`);
const { reliefMapOf, reliefBase } = await import(`${R0}/src/planet/detail/relief-map.ts`);
const { T } = await import(`${R0}/src/planet/detail/cube.ts`);
const [mode, srcFile, out, a3, a4] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
if (process.env.TRIAL && rel.TRIAL) for (const kv of process.env.TRIAL.split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (!(k in rel.TRIAL)) throw new Error(`No setting ${k}`); rel.TRIAL[k] = Number(v); }
const src = deserialize(readFileSync(srcFile)), t0 = performance.now();
const k = 2 ** rel.RELIEF, all: Array<{ face: number; x: number; y: number }> = [];
for (let f = 0; f < 6; f++) for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) all.push({ face: f, x, y });
if (mode === 'top') {
  const top = rel.reliefTop(src);
  writeFileSync(`${out}/top.bin`, serialize(top));
  console.log(`level 0 in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
} else if (mode === 'tiles') {
  const top = deserialize(readFileSync(`${out}/top.bin`)), i0 = Number(a3), n = Number(a4);
  for (let q = i0; q < all.length; q += n) {
    const t = all[q], file = `${out}/t-${t.face}-${t.x}-${t.y}.f32`;
    const r = rel.reliefTile({ ...t, src, window: rel.topWindowOf(top, t.face, t.x, t.y), heightsOnly: true });
    writeFileSync(file, Buffer.from(r.h.buffer, r.h.byteOffset, r.h.byteLength));
  }
  console.log(`part ${i0} of ${n}: ${((performance.now() - t0) / 1000).toFixed(0)} s`);
} else if (mode === 'bake') {
  const raw = new Map<string, Float32Array>();
  for (const t of all) { const b = readFileSync(`${out}/t-${t.face}-${t.x}-${t.y}.f32`); raw.set(`${t.face}/${t.x}/${t.y}`, new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4)); }
  const baked = new Map<string, Float32Array>();
  for (const t of all) baked.set(`${t.face}/${t.x}/${t.y}`, rel.bakeTile(t.face, t.x, t.y, (q: { face: number; x: number; y: number }) => raw.get(`${q.face}/${q.x}/${q.y}`)));
  const map = reliefMapOf((f: number, x: number, y: number) => ({ h: baked.get(`${f}/${x}/${y}`)!, Q: new Float32Array(0), dir: new Int8Array(0) }), src.radiusKm, src.noSea);
  const base = reliefBase(map);
  writeFileSync(`${out}/heights.i16`, Buffer.from(base.data.buffer, base.data.byteOffset, base.data.byteLength));
  // (The relief itself, the cube's six faces, for making its ground: picture.ts.)
  writeFileSync(`${out}/relief.i16`, Buffer.from(map.data.buffer, map.data.byteOffset, map.data.byteLength));
  console.log(`baked in ${((performance.now() - t0) / 1000).toFixed(0)} s`);
  void T; void existsSync;
}
