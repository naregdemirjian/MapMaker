// The app's composer beside the reference's tiles (check_tiles.py writes them and runs this): how many cells are the same to the metre, and the time a tile takes.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { decodeTerrain } from '../../../../src/terrain/grid.ts';
import { readSeaMends } from '../../../../src/terrain/sea-mends.ts';
import { beyondRow, between, coarseOf, composeTile, shoal, southCoast, trueLand, type EdgeData } from '../../../../src/terrain/edge-tiles.ts';

const [repo, dir] = process.argv.slice(2), list = JSON.parse(readFileSync(`${dir}/check.json`, 'utf8')) as { tiles: { name: string; z: number; x: number; y: number; own: boolean; parent: boolean; used: number[][]; outline: boolean }[]; beyond: number[] };
const bin = async (n: string) => decodeTerrain(readFileSync(`${repo}/data/terrain/${n}.bin`), (z) => inflateSync(z, { maxOutputLength: 1 << 28 }));
const i16 = (f: string) => { const b = readFileSync(`${dir}/${f}.i16`); return new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const f32 = (f: string) => { const b = readFileSync(`${dir}/${f}.f32`); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
let t = performance.now();
const data: EdgeData = {
  mends: readSeaMends(await bin('sea-mends')), northSea: await bin('pole-n-sea'), southSea: await bin('pole-s-sea'), southLand: await bin('pole-s-land'), southInner: await bin('pole-s-inner'),
  coast: southCoast(JSON.parse(readFileSync(`${repo}/data/natural-earth/ne-10m.json`, 'utf8'))),
};
console.log('the shipped parts read in', Math.round(performance.now() - t), 'ms');
let cells = 0, same = 0, bad = 0;
const compare = (a: ArrayLike<number>, b: ArrayLike<number>) => { let n = 0, big = 0, kind = 0; for (let i = 0; i < b.length; i++) if (a[i] !== b[i]) { n++; big = Math.max(big, Math.abs(a[i] - b[i])); if ((a[i] > 0) !== (b[i] > 0)) kind++; } return { n, big, kind }; };
const old = new Map<string, Float32Array>(), say = (c: { n: number; big: number; kind: number }, of: number) => `${c.n} differ (${((100 * c.n) / of).toFixed(3)} %), most ${c.big} m, land for sea ${c.kind}`;
for (const p of list.tiles) {
  for (const k of p.used) { const f = `old-${k.join('-')}`; if (!old.has(f)) old.set(f, f32(f)); }
  const asked = new Set<string>(), named = new Set(coarseOf(p.z, p.x, p.y).map((k) => `old-${k.join('-')}`));
  const parts = { old: old.get(`old-${p.z}-${p.x}-${p.y}`) ?? null, parent: p.own ? (p.parent ? f32(`parent-${p.z - 1}-${p.x >> 1}-${p.y >> 1}`) : 'sea' as const) : null, coarse: (z: number, x: number, y: number) => { const f = `old-${z}-${x}-${y}`; asked.add(f); return old.get(f) ?? null; } };
  let out: Int16Array | null = null; const times: number[] = [];
  for (let k = 0; k < 5; k++) { t = performance.now(); out = composeTile(p.z, p.x, p.y, parts, data); times.push(performance.now() - t); }
  const ref = i16(p.name), c = compare(out!, ref), o = p.outline ? compare(out!, i16(`${p.name}.outline`)) : c;
  cells += ref.length; same += ref.length - o.n;
  const wrong = [trueLand(p.z, p.x, p.y, data.mends) !== p.own && 'TRUE LAND DIFFERS', [...asked].some((f) => !old.has(f)) && 'ASKS FOR A TILE THE REFERENCE DOES NOT', [...asked].some((f) => !named.has(f)) && 'A TILE NOT NAMED BY coarseOf'].filter(Boolean);
  if (o.n > ref.length * 0.001 || wrong.length) bad++;
  console.log(`${p.name.padEnd(18)} ${`${p.z}/${p.x}/${p.y}`.padEnd(15)} ${times.sort((a, b) => a - b)[2].toFixed(1).padStart(5)} ms  ${say(o, ref.length)}${p.outline ? `; with Pillow's outline: ${say(c, ref.length)}` : ''} ${wrong.join('; ')}`);
}
const far = new Int16Array(720 * list.beyond.length), lon = Array.from({ length: 720 }, (_, i) => (((i + 0.5) / 2 - 180) * Math.PI) / 180), sin = lon.map(Math.sin), cos = lon.map(Math.cos);
list.beyond.forEach((lat, r) => beyondRow(data, lat, sin, cos, far, r * 720));
console.log('beyond the last row:', say(compare(far, i16('beyond')), far.length));
const step = (n: number, i: number) => (i * 255) / (n - 1);
const readAt = (m: Int16Array, basin: boolean) => {
  const read = new Int16Array(700 * 900);
  for (let j = 0; j < 700; j++) for (let i = 0; i < 900; i++) { const fy = step(700, j), fx = step(900, i), y = Math.floor(fy), x = Math.floor(fx), r = Math.min(255, y + 1) * 256, e = Math.min(255, x + 1); read[j * 900 + i] = between(m[y * 256 + x], m[y * 256 + e], m[r + x], m[r + e], fx - x, fy - y, basin); }
  return read;
};
console.log('between the pixels by a dry basin:', say(compare(readAt(i16('basin.in'), true), i16('basin')), 700 * 900));
const read = readAt(i16('cells.in'), false);
console.log('between the pixels:', say(compare(read, i16('cells')), read.length));
t = performance.now(); shoal(read, 900, 700);
console.log('by the shore:', say(compare(read, i16('shoal')), read.length), `(${(performance.now() - t).toFixed(1)} ms for ${(read.length / 1e6).toFixed(2)} million cells)`);
console.log(`the same to the metre: ${((100 * same) / cells).toFixed(4)} % of ${cells} cells in ${list.tiles.length} tiles; ${bad} below 99.9 %`);
process.exit(bad ? 1 : 0);
