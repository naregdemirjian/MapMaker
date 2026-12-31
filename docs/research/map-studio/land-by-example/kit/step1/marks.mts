// The marks of step 1 (D4040; the plan's page 13), one command, some minutes (after a build: it starts the app's service):
//   node --disable-warning=ExperimentalWarning marks.mts tiles=<folder> [regions=alps,norway] [own=<.mmr> real=<.mmr>] [out=<file.json>] [lines=<earth-lines.json>]
// lines= (step 4A, D4045): the Earth's own plate lines (../step4a/earth-lines.mts), told to the builder as a planet's are, so that the regions are rebuilt with ranges along them.
// 1. The truth test: eight regions of the real Earth rebuilt by the app's own builder from pieces of the Earth none of which
//    comes from within 2,600 km, and measured beside the real ones: coast and islands on 2,400 km squares at 10 km cells;
//    slopes, pools and valleys with no way out on 640 km squares at 1 km cells, from the Earth map's tiles.
// 2. With own= and real=, a planet's kept reliefs (the project's reliefs folder): its own land and the one built from the
//    real Earth, beside the Earth: whole at 10 km cells, and 640 km squares spread over its land at 2.5 km cells.
// Two of these at once with half the regions each take half the time.
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { decodeRelief, reliefAt, type ReliefMap } from '../../../../../../src/planet/detail/relief-map.ts';
import { cellA, cellB, faceDir, type V3 } from '../../../../../../src/planet/detail/cube.ts';
import { choosePieces, libraryOf } from '../../../../../../src/planet/real-land/choose.ts';
import type { PlanetCauses } from '../../../../../../src/planet/real-land/causes.ts';
import { evenPlaces } from '../../../../../../src/planet/real-land/describe.ts';
import { finder, gridRaster, layHeights, type Cells, type Finder } from '../../../../../../src/planet/real-land/lay.ts';
import { smoothOwn } from '../../../../../../src/planet/real-land/maker.ts';
import { EARTH_KM, FACTOR_N, kmBetween, OWN_N, type Piece } from '../../../../../../src/planet/real-land/pieces.ts';
import { earthGrid, readerOf, shape, squareAt } from './common.mts';
import { coastKm, hollows, islands, landShare, middleAndTenth, pools, slopesOf } from './measure.mts';
import { layFromTiles, serveTiles } from './tiles-node.mts';

const arg = Object.fromEntries(process.argv.slice(2).map((a) => a.split('=') as [string, string])), t0 = performance.now();
const said = (s: string) => console.log(`${((performance.now() - t0) / 1000).toFixed(0).padStart(4)} s  ${s}`);
/** name, the 2,400 km square's middle, the 640 km square's. */
const REGIONS: Array<[string, [number, number], [number, number], string]> = [
  ['alps', [12, 44.5], [10.5, 46.3], 'mountains by a sea'], ['norway', [13, 62], [9.5, 62], 'fjords'], ['zagros', [52, 32], [50, 33.2], 'folded mountains'], ['philippines', [120, 8], [125, 8], 'islands'],
  ['westafrica', [2, 10], [2, 11], 'lowland'], ['rockies', [-118, 44], [-115, 45], 'mountains and basins'], ['amazon', [-57, -3], [-61, -5], 'river lowland'], ['andes', [-69, -31], [-69.5, -31], 'a great range'],
];
const causes: PlanetCauses | undefined = arg.lines ? (() => {
  const all = JSON.parse(readFileSync(arg.lines, 'utf8')) as Array<{ kind: number; rate: number; side: number; pts: Array<[number, number]> }>, start = [0], xyz: number[] = [];
  for (const l of all) { for (const [lon, lat] of l.pts) { const lo = (lon * Math.PI) / 180, la = (lat * Math.PI) / 180; xyz.push(Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)); } start.push(xyz.length / 3); }
  return { lineStart: Int32Array.from(start), lineXyz: Float32Array.from(xyz), lineKind: Uint8Array.from(all.map((l) => l.kind)), lineRate: Float32Array.from(all.map((l) => l.rate)), lineSide: Int8Array.from(all.map((l) => l.side)) };
})() : undefined;
const NEAR = 2600, wanted = arg.regions ? arg.regions.split(',') : REGIONS.map((r) => r[0]);
const earth = await earthGrid(), raster = gridRaster(earth), earthRead = readerOf(earth), served = await serveTiles(arg.tiles ?? '.tmp/marks-tiles', Number(arg.port ?? 4490));
/** The real Earth at a square's cells, from its tiles: one piece that is the place itself. */
const itself = (lon: number, lat: number): Finder => finder({ radiusKm: EARTH_KM, pieces: [{ at: [lon, lat], from: [lon, lat], turn: 0, mirror: false, own: new Uint8Array(OWN_N * OWN_N).fill(255), land: new Float32Array(FACTOR_N * FACTOR_N).fill(1), sea: new Float32Array(FACTOR_N * FACTOR_N).fill(1) } satisfies Piece] });
const far = (find: Finder | null, cells: Cells): Float32Array => {
  const h = new Float32Array(cells.width * cells.height), p: V3 = [0, 0, 0];
  if (find) layHeights(find, cells, raster, h, { own: earthRead }); else for (let j = 0, k = 0; j < cells.height; j++) for (let i = 0; i < cells.width; i++, k++) { cells.dir(i, j, p); h[k] = earthRead(p); }
  return h;
};
const close = (h: Float32Array, n: number, km: number) => { const [m, t] = middleAndTenth(slopesOf(h, n, km)), [count, share] = pools(h, n, km); return { land: 100 * landShare(h), middle: m, tenth: t, pools: count, poolShare: share, hollows: hollows(h, n) }; };
type Far = { coast: number; islands: number; land: number; pools: number };
const out: { regions: Record<string, { kind: string; pieces: number; seconds: number; far: { truth: Far; built: Far }; near: { truth: ReturnType<typeof close>; built: ReturnType<typeof close> }; tiles: number; lost: number }>; planet?: unknown } = { regions: {} };
const f1 = (v: number) => v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0);

const planned = REGIONS.filter((r) => wanted.includes(r[0]));
if (planned.length) {
  const es = shape(earth, EARTH_KM), lib = libraryOf(es, raster);
  said(`the Earth described: ${lib.places.length} real places`);
  for (const [name, mid, near, kind] of planned) {
    const t = performance.now(), { recipe } = await choosePieces(es, earthRead, es, raster, lib, { seed: 1, without: (lon, lat) => kmBetween([lon, lat], mid, EARTH_KM) < NEAR, only: (lon, lat) => kmBetween([lon, lat], mid, EARTH_KM) < 2300, ...(causes ? { causes } : {}) });
    const seconds = (performance.now() - t) / 1000, find = finder(recipe), F = squareAt(mid[0], mid[1], 1200, 10, EARTH_KM), N = squareAt(near[0], near[1], 320, 1, EARTH_KM);
    const farOf = (h: Float32Array): Far => ({ coast: coastKm(h, 240, 10), islands: islands(h, 240, 10), land: 100 * landShare(h), pools: pools(h, 240, 10)[1] });
    const a = farOf(far(null, F)), b = farOf(far(find, F));
    const ta = await layFromTiles(itself(near[0], near[1]), N, earth, earthRead), tb = await layFromTiles(find, N, earth, earthRead);
    const r = (out.regions[name] = { kind, pieces: recipe.pieces.length, seconds, far: { truth: a, built: b }, near: { truth: close(ta.h, 640, 1), built: close(tb.h, 640, 1) }, tiles: ta.tiles + tb.tiles, lost: ta.lost + tb.lost });
    said(`${name}: ${r.pieces} pieces in ${seconds.toFixed(0)} s; coast ${a.coast} → ${b.coast} km, islands ${a.islands} → ${b.islands}, land ${a.land.toFixed(0)} → ${b.land.toFixed(0)} %; slopes ${f1(r.near.truth.middle)}° ${f1(r.near.truth.tenth)}° → ${f1(r.near.built.middle)}° ${f1(r.near.built.tenth)}°, pools ${r.near.truth.poolShare.toFixed(3)} → ${r.near.built.poolShare.toFixed(3)} %, no way out ${f1(r.near.truth.hollows)} → ${f1(r.near.built.hollows)} %; ${r.tiles} tiles${r.lost ? `, ${r.lost} not had` : ''}`);
  }
}

if (arg.own && arg.real) {
  const read = async (path: string) => (await decodeRelief(new Uint8Array(readFileSync(path)), (b) => new Uint8Array(inflateSync(b))))!;
  const own = await read(arg.own), real = await read(arg.real), M = 1024;
  said('the planet\'s two lands read');
  /** A face of the cube at cells of about 10 km, each the mean of the relief's cells in it. */
  const face = (m: ReliefMap, f: number) => { const k = m.N / M, h = new Float32Array(M * M); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { let s = 0; for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) s += m.data[(f * m.N + j * k + b) * m.N + i * k + a]; h[j * M + i] = s / (k * k); } return h; };
  const earthFace = (f: number) => { const h = new Float32Array(M * M), p: V3 = [0, 0, 0]; for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { faceDir(f, cellA(i, M), cellB(j, M), p); h[j * M + i] = earthRead(p); } return h; };
  const wholeOf = (faces: (f: number) => Float32Array) => { let coast = 0, isl = 0, land = 0, shut = 0; const slopes: Float32Array[] = []; for (let f = 0; f < 6; f++) { const h = faces(f), s = landShare(h); coast += coastKm(h, M, 10); isl += islands(h, M, 10); land += s / 6; shut += (pools(h, M, 10)[1] * s) / 6; slopes.push(slopesOf(h, M, 10)); } const all = new Float32Array(slopes.reduce((n, s) => n + s.length, 0)); let o = 0; for (const s of slopes) { all.set(s, o); o += s.length; } const area = land * 510.1, [m, t] = middleAndTenth(all); return { land: 100 * land, coast: coast / area, islands: isl / area, pools: shut / land, middle: m, tenth: t }; };
  const whole = { earth: wholeOf(earthFace), own: wholeOf((f) => face(own, f)), real: wholeOf((f) => face(real, f)) };
  // Squares of 640 km spread over all the land (never two that overlap by much).
  const n = 256, km = 2.5, landAt = (readAt: (p: ArrayLike<number>) => number, lon: number, lat: number) => { const c = squareAt(lon, lat, 320, 40, EARTH_KM), p: V3 = [0, 0, 0]; let s = 0; for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { c.dir(i, j, p); if (readAt(p) > 0) s++; } return s / 256; };
  const spread = evenPlaces(EARTH_KM, 1100, 0.9), pick = (reads: Array<(p: ArrayLike<number>) => number>) => { const all = spread.filter(([lon, lat]) => Math.abs(lat) < 72 && reads.every((r) => landAt(r, lon, lat) > 0.6)), some = Math.min(24, all.length); return Array.from({ length: some }, (_, i) => all[Math.floor(((i + 0.5) * all.length) / some)]); };
  const together = (list: Float32Array[]) => { const slopes = list.map((h) => slopesOf(h, n, km)), all = new Float32Array(slopes.reduce((a, s) => a + s.length, 0)); let o = 0, poolS = 0, holl = 0, land = 0; for (const s of slopes) { all.set(s, o); o += s.length; } for (const h of list) { const s = landShare(h); poolS += pools(h, n, km)[1] * s; holl += hollows(h, n) * s; land += s; } const [m, t] = middleAndTenth(all); return { squares: list.length, middle: m, tenth: t, pools: poolS / land, hollows: holl / land }; };
  const square = (lon: number, lat: number) => squareAt(lon, lat, 320, km, EARTH_KM), readOwn = (p: ArrayLike<number>) => reliefAt(own, p), readReal = (p: ArrayLike<number>) => reliefAt(real, p);
  const planetPlaces = pick([readOwn, readReal]), earthPlaces = pick([earthRead]), find = finder(real.land!), under = smoothOwn(real);
  const onEarth: Float32Array[] = [], onOwn: Float32Array[] = [], onReal: Float32Array[] = [];
  let lost = 0;
  for (const [lon, lat] of earthPlaces) { const r = await layFromTiles(itself(lon, lat), square(lon, lat), earth, earthRead); lost += r.lost; onEarth.push(r.h); }
  for (const [lon, lat] of planetPlaces) {
    const c = square(lon, lat), h = new Float32Array(n * n), p: V3 = [0, 0, 0];
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { c.dir(i, j, p); h[k] = readOwn(p); }
    onOwn.push(h);
    const r = await layFromTiles(find, c, earth, under);
    lost += r.lost; onReal.push(r.h);
  }
  const near = { earth: together(onEarth), own: together(onOwn), real: together(onReal) };
  out.planet = { whole, near };
  said(`the planet beside the Earth${lost ? ` (${lost} tiles not had)` : ''}`);
  const row = (what: string, f: (k: 'earth' | 'own' | 'real') => string) => console.log(`| ${what} | ${f('earth')} | ${f('own')} | ${f('real')} |`);
  console.log('\n| | the Earth | the planet\'s own land | built from the real Earth |\n|---|---|---|---|');
  row('land (%)', (k) => whole[k].land.toFixed(1)); row('coast, km to a million km² of land', (k) => whole[k].coast.toFixed(0)); row('islands to a million km² of land', (k) => whole[k].islands.toFixed(1));
  row('pools by the sea, % of land (10 km)', (k) => whole[k].pools.toFixed(3)); row('slopes at 10 km: middle, steepest tenth', (k) => `${whole[k].middle.toFixed(2)}°, ${whole[k].tenth.toFixed(2)}°`);
  row(`slopes at 2.5 km (${near.earth.squares} and ${near.own.squares} squares)`, (k) => `${near[k].middle.toFixed(2)}°, ${near[k].tenth.toFixed(2)}°`); row('pools by the sea, % (2.5 km)', (k) => near[k].pools.toFixed(3)); row('valleys with no way out, % (2.5 km)', (k) => near[k].hollows.toFixed(1));
}
if (arg.out) writeFileSync(arg.out, JSON.stringify(out, null, 1));
await served.stop();
said('done');
process.exit(0);
