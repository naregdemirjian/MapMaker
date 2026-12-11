// Stage 2, proof 1 (D294): the real Earth as a planet's foundation would hold it, for the relief engine: its heights
// as the means of the foundation's cells (about 240 km), its rock (GLiM, 0.5 degrees), its crust, the water running
// off it and its ice by the engine's own climate over it, and its real plate boundaries (Bird 2003, PB2002). No
// volcanoes (no list of them here). Kept on disk once made.
//
//   node --disable-warning=ExperimentalWarning earth-src.ts <out.bin> <pb2002 steps.json> <cache with glim-0point5deg.zip>
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync, inflateRawSync } from 'node:zlib';
import { serialize } from 'node:v8';
const R0 = '/home/user/MapMaker';
const { decodeTerrain } = await import(`${R0}/src/terrain/grid.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { walkNearest } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { LINE } = await import(`${R0}/src/planet/tectonics/features.ts`);
const { ROCK } = await import(`${R0}/src/planet/tectonics/rocks.ts`);
const { dirOf } = await import(`${R0}/src/planet/detail/cube.ts`);
const [out, stepsFile, cache] = process.argv.slice(2);
const MESH = 5, W = 4096, H = 2048;
const grid = await decodeTerrain(new Uint8Array(readFileSync(`${R0}/data/terrain/earth-4096.bin`)), (b: Uint8Array) => new Uint8Array(inflateSync(b)));
const mesh = meshAt(MESH), n = mesh.n, all = new Float64Array(n), sumH = new Float64Array(n);
let cell = 0, rowStart = 0;
for (let j = 0; j < H; j++) {
  const lat = Math.PI / 2 - ((j + 0.5) / H) * Math.PI, cl = Math.cos(lat), sl = Math.sin(lat);
  cell = rowStart;
  for (let i = 0; i < W; i++) {
    const lon = ((i + 0.5) / W) * 2 * Math.PI - Math.PI;
    cell = walkNearest(mesh, cl * Math.cos(lon), cl * Math.sin(lon), sl, cell);
    if (i === 0) rowStart = cell;
    all[cell] += cl; sumH[cell] += grid.data[j * W + i] * grid.step * cl;
  }
}
const heights = new Int16Array(n), kinds = new Uint8Array(n), continental = new Uint8Array(n);
for (let c = 0; c < n; c++) {
  const h = all[c] > 0 ? sumH[c] / all[c] : 0;
  heights[c] = Math.max(-32_000, Math.min(32_000, Math.round(h)));
  kinds[c] = h > -2000 ? 2 : 1; continental[c] = h > -2000 ? 1 : 0;
}
// The engine's climate and water over the Earth's land, as the harness for the ground does it (scripts/measure-ground.ts).
const def = newDefinition('earthlike', 1);
const params = { level: MESH, durationMyr: Math.min(def.simulation.spanMyr ?? 500, def.history.ageGyr * 1000), frameEveryMyr: 25, sea: true };
const pipe = new Pipeline(new LocalExecutor());
pipe.adopt('the Earth', [{ key: pipe.keyOf('tectonics', def, params), data: { times: Float64Array.of(0), heights, frameSea: Float64Array.of(0), kinds } }]);
const raster = async (layer: string) => (await pipe.product('raster', def, { ...params, width: 1024, height: 512, layer })).data.raster as Float32Array;
const runoff = await raster('runoff'), ice = await raster('iceThickness');
const seaHeights = (await pipe.product('sea', def, params)).data.heights as Int16Array;
// Rock: the Earth's own (GLiM's classes, the most common under each cell), as the engine's kinds of rock.
function unzip(buf: Buffer, name: string): Buffer {
  for (let o = 0; o + 30 <= buf.length && buf.readUInt32LE(o) === 0x04034b50;) {
    const method = buf.readUInt16LE(o + 8), size = buf.readUInt32LE(o + 18), nameLen = buf.readUInt16LE(o + 26), extra = buf.readUInt16LE(o + 28);
    const fname = buf.subarray(o + 30, o + 30 + nameLen).toString('utf8'), start = o + 30 + nameLen + extra;
    if (fname === name) { const data = buf.subarray(start, start + size); return method === 8 ? inflateRawSync(data) : Buffer.from(data); }
    o = start + size;
  }
  throw new Error(`${name} is not in the archive`);
}
const asc = unzip(readFileSync(`${cache}/glim-0point5deg.zip`), 'glim_wgs84_0point5deg.txt.asc').toString('latin1').split(/\r?\n/);
const GW = Number(asc[0].trim().split(/\s+/)[1]), GH = Number(asc[1].trim().split(/\s+/)[1]), names = ['', 'su', 'vb', 'ss', 'pb', 'sm', 'sc', 'va', 'mt', 'pa', 'vi', 'wb', 'py', 'pi', 'ev', 'nd', 'ig'];
const AS: Record<string, number> = { su: ROCK.platform, ss: ROCK.sandstone, sm: ROCK.shale, sc: ROCK.limestone, ev: ROCK.limestone, mt: ROCK.metamorphic, pa: ROCK.shield, pi: ROCK.shield, pb: ROCK.shield, vb: ROCK.floodBasalt, va: ROCK.arcVolcanic, vi: ROCK.arcVolcanic, py: ROCK.arcVolcanic };
const votes = new Map<number, Map<number, number>>(), p3 = [0, 0, 0];
let hint = 0;
for (let j = 0; j < GH; j++) {
  const row = asc[6 + j].trim().split(/\s+/), lat = 90 - (j + 0.5) * (180 / GH), cl = Math.cos((lat * Math.PI) / 180);
  for (let i = 0; i < GW; i++) {
    const r = AS[names[Number(row[i])] ?? ''];
    if (r === undefined) continue;
    dirOf(-180 + (i + 0.5) * (360 / GW), lat, p3);
    hint = walkNearest(mesh, p3[0], p3[1], p3[2], hint);
    const v = votes.get(hint) ?? new Map<number, number>();
    v.set(r, (v.get(r) ?? 0) + cl); votes.set(hint, v);
  }
}
const rock = new Uint8Array(n);
for (let c = 0; c < n; c++) {
  const v = votes.get(c);
  rock[c] = seaHeights[c] < 0 && !continental[c] ? ROCK.oceanFloor : v ? [...v].sort((a, b) => b[1] - a[1])[0][0] : seaHeights[c] < 0 ? ROCK.oceanFloor : ROCK.platform;
}
// Plate boundaries: PB2002's steps joined into lines where one ends where the next of its kind begins. A trench's
// upper plate is as Bird writes it (checked against the side that stands higher 150 km from it).
const steps = (JSON.parse(readFileSync(stepsFile, 'utf8')) as { features: Array<{ properties: Record<string, unknown>; geometry: { coordinates: number[][] } }> }).features;
const KIND: Record<string, number> = { OSR: LINE.ridge, CRB: LINE.rift, SUB: LINE.trench, CCB: LINE.collision, OTF: LINE.transform, CTF: LINE.transform, OCB: LINE.transform };
const hAt = (p: number[]) => { hint = walkNearest(mesh, p[0], p[1], p[2], hint); return seaHeights[hint]; };
const lines: Array<{ kind: number; pts: number[][]; age: number; bound: string }> = [];
for (const s of steps) {
  const kind = KIND[String(s.properties.STEPCLASS)], c = s.geometry.coordinates, a = c[0], b = c[c.length - 1], bound = String(s.properties.PLATEBOUND);
  if (!kind) continue;
  const last = lines[lines.length - 1], end = last?.pts[last.pts.length - 1];
  if (last && last.kind === kind && last.bound === bound && Math.abs(end[0] - a[0]) < 1e-3 && Math.abs(end[1] - a[1]) < 1e-3) { last.pts.push(b); last.age = Math.max(last.age, Number(s.properties.SEAFLOORAG) || 0); }
  else lines.push({ kind, pts: [a, b], age: Number(s.properties.SEAFLOORAG) || 0, bound });
}
const start: number[] = [], xyz: number[] = [], lkind: number[] = [], side: number[] = [], slabAge: number[] = [];
let agree = 0, subs = 0;
for (const l of lines) {
  start.push(xyz.length / 3); lkind.push(l.kind); slabAge.push(l.age > 0 ? l.age : 80);
  for (const [lon, lat] of l.pts) { const d = dirOf(lon, lat); xyz.push(d[0], d[1], d[2]); }
  let sd = 0;
  if (l.kind === LINE.trench) {
    // (Left of the way along: the side a × b points to, as relief.ts takes it.)
    let left = 0, right = 0;
    for (let k = 0; k + 1 < l.pts.length; k++) {
      const a = dirOf(l.pts[k][0], l.pts[k][1]), b = dirOf(l.pts[k + 1][0], l.pts[k + 1][1]);
      const nx = a[1] * b[2] - a[2] * b[1], ny = a[2] * b[0] - a[0] * b[2], nz = a[0] * b[1] - a[1] * b[0], nl = Math.hypot(nx, ny, nz) || 1, off = 150 / 6371;
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      const at = (sg: number) => { const q = [mid[0] + (sg * off * nx) / nl, mid[1] + (sg * off * ny) / nl, mid[2] + (sg * off * nz) / nl], ql = Math.hypot(q[0], q[1], q[2]); return hAt([q[0] / ql, q[1] / ql, q[2] / ql]); };
      left += at(1); right += at(-1);
    }
    // (Bird writes a trench's plates with / or \\ between them: the upper plate on the left for /. Counted against the
    // side that stands higher, to see that this reading is right: 66 of 73.)
    sd = l.bound.includes('/') ? 1 : -1;
    subs++;
    if ((left >= right ? 1 : -1) === sd) agree++;
  }
  side.push(sd);
}
start.push(xyz.length / 3);
const src = {
  radiusKm: 6371, noSea: false, meshLevel: MESH, heights: seaHeights, rock, continental,
  runoff: { width: 1024, height: 512, data: Float32Array.from(runoff, (v) => Math.max(0, v) / 1000) }, ice: { width: 1024, height: 512, data: ice },
  lines: { start: Int32Array.from(start), xyz: Float32Array.from(xyz), kind: Uint8Array.from(lkind), side: Int8Array.from(side), slabAge: Float32Array.from(slabAge) },
  points: { xyz: new Float32Array(0), kind: new Uint8Array(0), age: new Float32Array(0) },
};
writeFileSync(out, serialize(src));
const count = (k: number) => lkind.filter((v) => v === k).length;
console.log(`the Earth as a foundation: ${n} cells, land ${(100 * [...seaHeights].filter((h) => h > 0).length / n).toFixed(1)} % of cells; lines ${lines.length} (ridges ${count(LINE.ridge)}, rifts ${count(LINE.rift)}, trenches ${count(LINE.trench)}, collisions ${count(LINE.collision)}, transforms ${count(LINE.transform)}); trenches whose higher side is left where Bird writes "/": ${agree} of ${subs}`);
