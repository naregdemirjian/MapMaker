// A planet's relief as its map has it (the Planet Studio's overhaul, Stage 2 step 12, second part, D277): read at any
// place, with no step where tiles or the cube's faces meet; the map's picture of the whole planet and its close-ups;
// the file it is kept in. And its ground's colours on the map (step 13, second part, D279); High's relief's water
// heights kept in its file (step 14, D284).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync, inflateSync } from 'node:zlib';
import { reliefMapOf, reliefAt, reliefBase, reliefDetail, encodeRelief, decodeRelief, reliefCellMetres, groundAt, groundBase, spreadColours, climateAtSea, SHORE_KM, rasterAt, RELIEF_FILE_VERSION } from '../src/planet/detail/relief-map.ts';
import { T, faceCells, faceDir, cellA, cellB, dirOf } from '../src/planet/detail/cube.ts';
import { RELIEF } from '../src/planet/detail/relief.ts';

/** A relief whose height is a smooth function of the place (so any step between cells is a fault of the reading). */
const field = (p: ArrayLike<number>) => 1000 * p[0] + 600 * p[1] * p[2] - 400 * p[2] + 300 * Math.sin(5 * p[0] + 3 * p[1]);
function smoothRelief() {
  const N = faceCells(RELIEF), q = [0, 0, 0] as [number, number, number];
  return reliefMapOf((f, x, y) => {
    const h = new Float32Array(T * T);
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { faceDir(f, cellA(x * T + i, N), cellB(y * T + j, N), q); h[j * T + i] = field(q); }
    return { h, Q: new Float32Array(0), dir: new Int8Array(0) };
  }, 6371);
}

test('the relief read at any place: as its cells say, with no step where tiles or the cube\'s faces meet', () => {
  const m = smoothRelief();
  assert.equal(m.N, faceCells(RELIEF));
  assert.equal(m.data.length, 6 * m.N * m.N);
  // Anywhere, within a metre or two of the field it was made from (bilinear between cells about 5 km apart).
  let worst = 0;
  for (let lat = -89.5; lat < 90; lat += 7.3) for (let lon = -180; lon < 180; lon += 11.7) {
    const p = dirOf(lon, lat);
    worst = Math.max(worst, Math.abs(reliefAt(m, p) - field(p)));
  }
  assert.ok(worst < 3, `read within ${worst.toFixed(2)} m`);
  // Across a face's edge (the cube's), from one side to the other in small steps: no jump.
  let jump = 0;
  for (let k = -20; k < 20; k++) {
    const a = dirOf(44.9 + k * 0.01, 10), b = dirOf(44.9 + (k + 1) * 0.01, 10);
    jump = Math.max(jump, Math.abs(reliefAt(m, a) - reliefAt(m, b)));
  }
  assert.ok(jump < 5, `${jump.toFixed(2)} m between neighbouring places across a face's edge`);
  assert.ok(reliefCellMetres(m) > 4800 && reliefCellMetres(m) < 5000);
});

test('the map\'s picture of the whole planet and its close-ups: the relief\'s heights, in the map\'s layout', () => {
  const m = smoothRelief();
  const base = reliefBase(m, 512, 256);
  assert.equal(base.data.length, 512 * 256);
  // A cell of the picture is the mean of the relief within it (to a few metres: the field is smooth).
  for (const [i, j] of [[10, 20], [300, 128], [500, 250], [256, 3]]) {
    const lon = -180 + ((i + 0.5) * 360) / 512, lat = 90 - ((j + 0.5) * 180) / 256;
    assert.ok(Math.abs(base.data[j * 512 + i] - field(dirOf(lon, lat))) < 40, `${base.data[j * 512 + i]} against ${field(dirOf(lon, lat)).toFixed(0)}`);
  }
  // A close-up of a region: cells as fine as the relief's (about 5 km), its heights the relief's.
  const g = reliefDetail(m, { west: 10, east: 14, south: -2, north: 1 }, 'test');
  assert.ok(g.width >= 85 && g.width <= 95 && g.height >= 64 && g.height <= 72, `${g.width} × ${g.height}`);
  assert.equal(g.west, 10); assert.equal(g.north, 1);
  assert.ok(g.whole && g.key.startsWith('relief:test:'));
  const k = 30 * g.width + 40, v = reliefAt(m, dirOf(g.west + 40.5 * g.dLon, g.north - 30.5 * g.dLat));
  assert.ok(Math.abs(g.data[k] - v) <= 0.5);
  // A large region: no more cells than asked for.
  const wide = reliefDetail(m, { west: -170, east: 170, south: -80, north: 80 }, 'wide', 512);
  assert.ok(wide.width <= 513 && wide.height <= 513);
});

test('the ground on the map (D279): read from its land alone at coasts; the whole picture and close-ups in its colours, the frozen sea\'s share from the cover', () => {
  const m = smoothRelief(), n = m.data.length, LAND = [100, 150, 50], COVER = [10, 20, 30, 200];
  m.ground = new Uint8Array(3 * n);
  let land = 0;
  for (let c = 0; c < n; c++) if (m.data[c] >= 0) { land++; m.ground.set(LAND, 3 * c); }
  assert.ok(land > n * 0.2 && land < n * 0.8, 'land and sea both');
  // At coasts, the land's colour only (the sea's empty cells darken nothing); none out at sea.
  const out = [0, 0, 0];
  let coasts = 0, offshore = 0;
  for (let lat = -80; lat <= 80; lat += 0.37) for (let lon = -180; lon < 180; lon += 0.53) {
    const p = dirOf(lon, lat), got = groundAt(m, p, out), h = reliefAt(m, p);
    if (got) { if (Math.abs(h) < 40) coasts++; assert.deepEqual(out.map(Math.round), LAND, `at ${lon}, ${lat}`); } else if (h > 50) assert.fail(`land with no colour at ${lon}, ${lat}`); else offshore++;
  }
  assert.ok(coasts > 50 && offshore > 1000, `${coasts} coastal places, ${offshore} offshore`);
  // The whole picture: the land's colour where it is land and (D291) carried out over the sea, nothing of the cover's
  // colours; its alpha the cover's for a relief that does not know where its sea lies frozen.
  const cover = { width: 64, height: 32, pixels: new Uint8Array(4 * 64 * 32).map((_, k) => COVER[k % 4]) };
  const base = groundBase(m, cover, 256, 128);
  let landPx = 0, seaPx = 0;
  for (let j = 0; j < 128; j++) for (let i = 0; i < 256; i++) {
    const o = 4 * (j * 256 + i), px = [base.pixels[o], base.pixels[o + 1], base.pixels[o + 2]], lon = -180 + ((i + 0.5) * 360) / 256, lat = 90 - ((j + 0.5) * 180) / 128;
    assert.equal(base.pixels[o + 3], COVER[3]);
    const h = reliefAt(m, dirOf(lon, lat));
    if (h > 200) { landPx++; assert.deepEqual(px, LAND); } else if (h < -200) { seaPx++; assert.deepEqual(px, LAND); }
  }
  assert.ok(landPx > 1000 && seaPx > 1000);
  // (D291) With the relief's own frozen sea: the alpha is that, read smoothly, whatever the cover says (or with none).
  const icy = { ...m, frozenSea: { width: 8, height: 4, data: new Uint8Array(32).map((_, k) => (k < 16 ? 255 : 0)) } };
  const iced = groundBase(icy, null, 256, 128);
  assert.equal(iced.pixels[4 * (10 * 256 + 40) + 3], 255, 'frozen in the north');
  assert.equal(iced.pixels[4 * (118 * 256 + 40) + 3], 0, 'open in the south');
  const mid = iced.pixels[4 * (63 * 256 + 40) + 3];
  assert.ok(mid > 100 && mid < 160, `the edge between them: ${mid}`);
  // Close-ups: the same colours for their own cells, given the cover; none without it (heights alone, as before).
  const g = reliefDetail(m, { west: -30, east: 30, south: -20, north: 20 }, 'test', 512, cover);
  assert.ok(g.colour && g.colour.length === 4 * g.width * g.height && g.key.includes(':ground:'));
  let checked = 0;
  for (let k = 0; k < g.width * g.height; k += 7) {
    const h = g.data[k];
    if (h > 200) { checked++; assert.deepEqual([g.colour[4 * k], g.colour[4 * k + 1], g.colour[4 * k + 2]], LAND); }
    if (h < -200) assert.deepEqual([g.colour[4 * k], g.colour[4 * k + 1], g.colour[4 * k + 2]], LAND, 'the nearest land\'s colour on the sea');
    assert.equal(g.colour[4 * k + 3], COVER[3]);
  }
  assert.ok(checked > 100);
  const plain = reliefDetail(m, { west: -30, east: 30, south: -20, north: 20 }, 'test', 512);
  assert.ok(!plain.colour && !plain.key.includes(':ground:'));
  // (D352) With the land's fine pattern, where the relief has one: added to the land's colours, marked in the key;
  // not where the map does not want it.
  const fine = { ...m, pattern: new Int8Array(3 * 4096 * 2048).fill(10) };
  const grained = reliefDetail(fine, { west: -30, east: 30, south: -20, north: 20 }, 'test', 512, cover), without = reliefDetail(fine, { west: -30, east: 30, south: -20, north: 20 }, 'test', 512, cover, false);
  assert.ok(grained.key.includes(':ground:grain:') && !without.key.includes('grain') && !g.key.includes('grain'));
  assert.deepEqual(without.colour, g.colour);
  let grains = 0;
  for (let k = 0; k < g.width * g.height; k += 7) if (g.data[k] > 200) { grains++; assert.deepEqual([grained.colour![4 * k], grained.colour![4 * k + 1], grained.colour![4 * k + 2]], LAND.map((v) => v + 10)); }
  assert.ok(grains > 100);
});

test('far from its shores the sea has the colours land there would have by its climate (D4036): the land and the alpha as they were, no hard edge', () => {
  const W = 360, H = 180, LAND = [100, 150, 50], CLIMATE = [200, 180, 120], px = new Uint8Array(4 * W * H), isLand = (k: number) => k % W < 40 && Math.floor(k / W) > 60 && Math.floor(k / W) < 120;
  for (let k = 0; k < W * H; k++) px.set([...LAND, k % 256], 4 * k);
  const cover = { width: 8, height: 4, pixels: new Uint8Array(4 * 8 * 4).map((_, k) => [...CLIMATE, 7][k % 4]) }, KM = 40;
  // (A small world: a degree of 40 km, so that the way from the shore's colour to the climate's is some four dots.)
  climateAtSea(px, isLand, { width: W, height: H, west: -180, north: 90, dLon: 1, dLat: 1 }, (KM * 180) / Math.PI, cover, true);
  const at = (i: number, j: number) => [...px.subarray(4 * (j * W + i), 4 * (j * W + i) + 3)];
  for (let k = 0; k < W * H; k++) { assert.equal(px[4 * k + 3], k % 256); if (isLand(k)) assert.deepEqual([...px.subarray(4 * k, 4 * k + 3)], LAND); }
  assert.deepEqual(at(200, 90), CLIMATE, 'far out');
  // (Across the picture's seam too: the land's west shore is at its left edge.)
  for (const side of [(d: number) => 39 + d, (d: number) => (360 - d) % 360]) {
    let was = LAND[0];
    for (let d = 1; d <= Math.ceil(SHORE_KM[1] / KM) + 1; d++) { const v = at(side(d), 90)[0]; assert.ok(v >= was && v - was < 60, `${d} dots out: ${v} after ${was}`); was = v; }
    assert.equal(was, CLIMATE[0]);
    assert.ok(at(side(1), 90)[0] < 115, 'by the shore the land\'s own');
  }
  // A picture with no land in it at all: the climate's everywhere (it had no colour).
  const open = new Uint8Array(4 * 20 * 10);
  climateAtSea(open, () => false, { width: 20, height: 10, west: 10, north: 10, dLon: 0.05, dLat: 0.05 }, 6371, cover, false);
  for (let k = 0; k < 200; k++) assert.deepEqual([...open.subarray(4 * k, 4 * k + 3)], CLIMATE);
});

test('the relief\'s file: read back as it was kept; another layout read as none kept; High\'s with the heights its water is worked out from (D284)', async () => {
  const m = smoothRelief();
  const bytes = await encodeRelief(m, (b) => deflateSync(b));
  assert.equal(String.fromCharCode(...bytes.subarray(0, 4)), 'MMR1');
  const back = (await decodeRelief(bytes, (b) => inflateSync(b)))!;
  assert.equal(back.N, m.N);
  assert.equal(back.radiusKm, 6371);
  assert.ok(back.data.every((v, i) => v === m.data[i]), 'the same heights');
  assert.ok(back.base && back.base.width === 4096 && back.base.height === 2048);
  assert.ok(back.base.data.every((v, i) => v === m.base!.data[i]), 'the same picture');
  // (A file of another version of the layout: as if none were kept, made again.)
  const meta = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + new DataView(bytes.buffer, bytes.byteOffset).getUint32(4, true))));
  assert.equal(meta.version, RELIEF_FILE_VERSION);
  const other = Uint8Array.from(bytes);
  const text = new TextEncoder().encode(JSON.stringify({ ...meta, version: RELIEF_FILE_VERSION + 1 }));
  const changed = new Uint8Array(8 + text.length + other.length - 8 - new DataView(other.buffer).getUint32(4, true));
  changed.set(other.subarray(0, 4)); new DataView(changed.buffer).setUint32(4, text.length, true); changed.set(text, 8);
  changed.set(other.subarray(8 + new DataView(other.buffer).getUint32(4, true)), 8 + text.length);
  assert.equal(await decodeRelief(changed, (b) => inflateSync(b)), null);
  await assert.rejects(decodeRelief(new Uint8Array(16), (b) => inflateSync(b)));
  // (D284) A relief carrying the heights its water is worked out from (High's): kept and read back with them; one
  // without none.
  assert.equal(back.waterBase, undefined);
  const W = faceCells(1), waterBase = Int16Array.from({ length: 6 * W * W }, (_, k) => Math.round(800 * Math.sin(k * 0.011)));
  const withWater = await encodeRelief({ ...m, waterBase }, (b) => deflateSync(b));
  const back2 = (await decodeRelief(withWater, (b) => inflateSync(b)))!;
  assert.ok(back2.data.every((v, i) => v === m.data[i]) && back2.base!.data.every((v, i) => v === m.base!.data[i]), 'the same heights and picture');
  assert.ok(back2.waterBase && back2.waterBase.length === waterBase.length && back2.waterBase.every((v, i) => v === waterBase[i]), 'the same heights for its water');
  // (D432) Read back in memory shared with the workers, as the app reads it: its heights and its water's there, the
  // same; its picture plain; none shared unless asked. The same file again from either.
  const shared = (await decodeRelief(withWater, (b) => inflateSync(b), true))!;
  assert.ok(shared.data.buffer instanceof SharedArrayBuffer && shared.waterBase!.buffer instanceof SharedArrayBuffer, 'in shared memory');
  assert.ok(!(shared.base!.data.buffer instanceof SharedArrayBuffer) && !(back2.data.buffer instanceof SharedArrayBuffer) && !(back2.waterBase!.buffer instanceof SharedArrayBuffer));
  assert.ok(shared.data.every((v, i) => v === m.data[i]) && shared.waterBase!.every((v, i) => v === waterBase[i]) && shared.base!.data.every((v, i) => v === m.base!.data[i]), 'the same heights, water\'s heights and picture');
  assert.deepEqual(await encodeRelief(shared, (b) => deflateSync(b)), withWater, 'the same file');
});

test('(D432) a relief laid in memory shared with the workers: the same heights as a plain one; its file the same', async () => {
  const plain = smoothRelief(), N = faceCells(RELIEF), q = [0, 0, 0] as [number, number, number];
  const shared = reliefMapOf((f, x, y) => {
    const h = new Float32Array(T * T);
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { faceDir(f, cellA(x * T + i, N), cellB(y * T + j, N), q); h[j * T + i] = field(q); }
    return { h, Q: new Float32Array(0), dir: new Int8Array(0) };
  }, 6371, false, true);
  assert.ok(shared.data.buffer instanceof SharedArrayBuffer && !(plain.data.buffer instanceof SharedArrayBuffer));
  assert.ok(shared.data.every((v, i) => v === plain.data[i]), 'the same heights');
  assert.deepEqual(await encodeRelief(shared, (b) => deflateSync(b)), await encodeRelief(plain, (b) => deflateSync(b)), 'the same file');
});

test('reliefs kept with a project: by their key; only relief files; the last four used', async () => {
  const { mkdtempSync, rmSync, existsSync, utimesSync, readdirSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { RELIEFS_KEPT, reliefDir, readRelief, saveRelief } = await import('../src/server/foundations.ts');
  const root = mkdtempSync(join(tmpdir(), 'mm-relief-'));
  try {
    const dir = join(root, 'P.mapmaker'), key = (i: number) => i.toString(16).padStart(32, '0');
    const file = Buffer.concat([Buffer.from('MMR1'), Buffer.alloc(60, 7)]);
    assert.equal(readRelief(dir, key(1)), null, 'none kept yet');
    assert.deepEqual(saveRelief(dir, key(1), file), { bytes: 64, kept: 1 });
    assert.ok(existsSync(join(reliefDir(dir), `${key(1)}.mmr`)));
    assert.deepEqual(readRelief(dir, key(1)), file);
    assert.throws(() => saveRelief(dir, key(2), Buffer.from('MMS1 a foundation, not a relief')), /not a planet's relief/);
    assert.throws(() => saveRelief(dir, '../../elsewhere', file), /Bad relief key/);
    assert.throws(() => readRelief(dir, 'KEY'), /Bad relief key/);
    // More than four: the ones longest unused are let go; one read lately stays.
    for (let i = 2; i <= RELIEFS_KEPT + 2; i++) {
      saveRelief(dir, key(i), file);
      const at = new Date(Date.now() - (100 - i) * 60_000);
      utimesSync(join(reliefDir(dir), `${key(i)}.mmr`), at, at);
    }
    const old = new Date(Date.now() - 200 * 60_000);
    utimesSync(join(reliefDir(dir), `${key(1)}.mmr`), old, old);
    assert.deepEqual(readRelief(dir, key(1)), file, 'read: used now');
    saveRelief(dir, key(99), file);
    const kept = readdirSync(reliefDir(dir)).sort();
    assert.equal(kept.length, RELIEFS_KEPT);
    assert.ok(kept.includes(`${key(1)}.mmr`) && kept.includes(`${key(99)}.mmr`) && !kept.includes(`${key(2)}.mmr`), kept.join(' '));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('colours carried out over the sea (D291): each pixel without one takes its nearest coloured pixel\'s, round the planet where the picture goes round; a picture of one value read smoothly', () => {
  const W = 16, H = 8, px = new Uint8Array(4 * W * H), has = new Uint8Array(W * H);
  const set = (i: number, j: number, c: number[]) => { px.set(c, 4 * (j * W + i)); has[j * W + i] = 1; };
  set(1, 3, [200, 0, 0]); set(12, 5, [0, 0, 200]);
  for (let k = 0; k < W * H; k++) px[4 * k + 3] = 77;
  const round = px.slice(), flat = px.slice();
  spreadColours(round, has, W, H, true);
  spreadColours(flat, has, W, H, false);
  const at = (p: Uint8Array, i: number, j: number) => [p[4 * (j * W + i)], p[4 * (j * W + i) + 1], p[4 * (j * W + i) + 2]];
  assert.deepEqual(at(round, 1, 3), [200, 0, 0]);
  assert.deepEqual(at(round, 3, 1), [200, 0, 0]);
  assert.deepEqual(at(round, 10, 6), [0, 0, 200]);
  // Column 15 is two columns from the red pixel round the planet, three from the blue one.
  assert.deepEqual(at(round, 15, 3), [200, 0, 0], 'across the seam');
  assert.deepEqual(at(flat, 15, 3), [0, 0, 200], 'not across it where the picture does not go round');
  for (let k = 0; k < W * H; k++) { assert.equal(round[4 * k + 3], 77, 'alpha left alone'); assert.ok(round[4 * k] + round[4 * k + 2] === 200, 'every pixel coloured'); }
  // Nothing coloured: nothing done.
  const none = new Uint8Array(4 * W * H);
  spreadColours(none, new Uint8Array(W * H), W, H, true);
  assert.ok(none.every((v) => v === 0));
  // A picture of one value: bilinear between its pixels, round the planet.
  const r = { width: 4, height: 2, data: Uint8Array.from([0, 100, 200, 100, 0, 100, 200, 100]) };
  assert.equal(rasterAt(r, -135, 45), 0);
  assert.equal(rasterAt(r, -90, 45), 50);
  assert.equal(rasterAt(r, 180, 0), 50, 'between the last and the first');
});
