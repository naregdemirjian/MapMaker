// (D352) The land's fine pattern learned from the Earth's photograph (detail/pattern.ts), on small made-up worlds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { box, soft, earthPattern, encodeEarthPattern, decodeEarthPattern, finePattern, patchFeatures, patternWorld, FEATURES, PATTERN } from '../src/planet/detail/pattern.ts';
import { patternAdd } from '../src/planet/detail/relief-map.ts';
import { random } from '../src/terrain/planet.ts';

const W = 256, H = 128;
/** A made-up world: heights in smooth swells (about a third land), and colours that follow its height. */
function world(seed: number): { heights: Int16Array; colour: Uint8Array } {
  const r = random(seed), ph = Array.from({ length: 6 }, () => [r() * 6.28, r() * 6.28, 1 + Math.floor(r() * 3), 1 + Math.floor(r() * 3)]);
  const heights = new Int16Array(W * H), colour = new Uint8Array(3 * W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    let v = -0.6;
    for (const [a, b, kx, ky] of ph) v += Math.sin((kx * i * 2 * Math.PI) / W + a) * Math.cos((ky * j * Math.PI) / H + b) * 0.5;
    const k = j * W + i, h = Math.round(v * 1500);
    heights[k] = h;
    colour[3 * k] = 90 + Math.min(100, Math.max(0, h / 20)); colour[3 * k + 1] = 110; colour[3 * k + 2] = 60;
  }
  return { heights, colour };
}
/** The made-up Earth: a photograph that has, over our colours for it, a pattern of stripes 3 pixels wide and specks. */
function earth() {
  const e = world(7), r = random(11), photo = new Uint8Array(e.colour), wild = new Uint8Array(W * H).fill(1);
  for (let k = 0; k < W * H; k++) {
    const stripe = (Math.floor((k % W) / 3) + Math.floor(k / W / 3)) % 2 ? 12 : -12, speck = r() < 0.01 ? 120 : 0;
    for (let c = 0; c < 3; c++) photo[3 * k + c] = Math.max(0, Math.min(255, e.colour[3 * k + c] + stripe + speck));
  }
  return { ...e, photo, wild, pattern: earthPattern(photo, e.colour, e.heights, wild, W, H, 6) };
}

test('the box mean runs on round the world and keeps a level surface level', () => {
  const a = new Float32Array(W * H).fill(3);
  assert.ok(box(a, W, H, 4).every((v) => Math.abs(v - 3) < 1e-5));
  const b = new Float32Array(W * H); b[5 * W] = 81;
  const m = box(b, W, H, 4);
  assert.ok(Math.abs(m[5 * W + W - 1] - 1) < 1e-5 && Math.abs(m[5 * W + 4] - 1) < 1e-5 && m[5 * W + 5] === 0, 'across the edge of the picture');
});

test('the box mean down many columns at once: the same bytes as one column at a time, also written over its input (D370)', () => {
  // (As it was before D370.)
  const before = (a: Float32Array, W: number, H: number, r: number) => {
    const n = 2 * r + 1, t = new Float32Array(W * H), o = new Float32Array(W * H), col = new Float64Array(H);
    for (let y = 0; y < H; y++) {
      const row = y * W; let s = 0;
      for (let d = -r; d <= r; d++) s += a[row + ((d + W) % W)];
      for (let x = 0; x < W; x++) { t[row + x] = s / n; s += a[row + ((x + r + 1) % W)] - a[row + ((x - r + W) % W)]; }
    }
    for (let x = 0; x < W; x++) {
      for (let y = 0; y < H; y++) col[y] = t[y * W + x];
      let s = 0;
      for (let d = -r; d <= r; d++) s += col[Math.max(0, Math.min(H - 1, d))];
      for (let y = 0; y < H; y++) { o[y * W + x] = s / n; s += col[Math.min(H - 1, y + r + 1)] - col[Math.max(0, y - r)]; }
    }
    return o;
  };
  const r0 = random(5), bytes = (x: Float32Array) => Buffer.from(x.buffer, x.byteOffset, x.byteLength);
  // (Values of very different sizes, about 1e-12 to 1e12: a change in the order of the sums shows in the bytes. Values
  // of like sizes, as colours are, add up to the same in any order, and a picture of them would not see it.)
  for (const [w, h] of [[200, 37], [64, 3], [30, 1], [256, 128]]) for (const r of [1, 2, 4]) {
    const a = Float32Array.from({ length: w * h }, () => (r0() - 0.3) * 2 ** Math.floor(r0() * 80 - 40)), want = before(a, w, h, r), c = a.slice();
    assert.ok(bytes(box(a, w, h, r)).equals(bytes(want)), `${w} x ${h}, ${r} each way`);
    assert.ok(bytes(box(c, w, h, r, new Float32Array(w * h), c)).equals(bytes(want)), 'written over its input');
    let three = want;
    for (let k = 1; k < PATTERN.passes; k++) three = before(three, w, h, r);
    assert.ok(bytes(soft(a, w, h, r)).equals(bytes(three)), 'taken three times');
  }
});

test('the Earth\'s pattern: what the photograph has over our colours, on wild land only, specks held; its patches\' features; kept and read back', () => {
  const e = earth(), p = e.pattern;
  assert.ok(p.n > 50 && p.feat.length === p.n * FEATURES && p.pos.length === 2 * p.n, `${p.n} patches`);
  let offLand = 0, most = 0;
  for (let k = 0; k < W * H; k++) for (let c = 0; c < 3; c++) { const v = p.res[3 * k + c]; if (e.heights[k] <= 0 && v) offLand++; most = Math.max(most, Math.abs(v)); }
  assert.equal(offLand, 0, 'nothing on the sea');
  assert.ok(p.rms > 8 && p.rms < 16, `the stripes' strength: ${p.rms.toFixed(1)}`);
  assert.ok(most <= Math.ceil(PATTERN.clamp * 1.5 * p.rms), `specks held: ${most} against ${p.rms.toFixed(1)}`);
  // Farmland and towns are left out: with none of the land wild there is no pattern and no patch.
  const none = earthPattern(e.photo, e.colour, e.heights, new Uint8Array(W * H), W, H, 6);
  assert.ok(none.n === 0 && none.res.every((v) => v === 0));
  const back = decodeEarthPattern(encodeEarthPattern(p));
  assert.deepEqual([back.width, back.height, back.n], [W, H, p.n]);
  assert.deepEqual(back.pos, p.pos); assert.deepEqual(back.res, p.res);
  assert.ok(back.feat.every((v, k) => Math.abs(v - p.feat[k]) < 1e-3));
  assert.throws(() => decodeEarthPattern(encodeEarthPattern(p).subarray(0, 100)), /damaged/);
  assert.throws(() => decodeEarthPattern(new Uint8Array(64)), /not the Earth/);
  // A patch's features: none where it is nearly all sea.
  const w = patternWorld(e.colour, 3, e.heights, W, H), f = new Float32Array(FEATURES);
  let sea = -1;
  for (let i = 0; i < W && sea < 0; i++) { let land = 0; for (let y = 0; y < PATTERN.patch; y++) for (let x = 0; x < PATTERN.patch; x++) if (e.heights[(40 + y) * W + ((i + x) % W)] > 0) land++; if (!land) sea = i; }
  if (sea >= 0) assert.equal(patchFeatures(w, 40, sea, f, 0), false);
});

test('a planet\'s pattern: on its land only, none on its lakes, the same every time, another with another number; as strong as the Earth\'s; no coarse mean changed', () => {
  const e = earth().pattern, pl = world(3), rgba = new Uint8Array(4 * W * H);
  for (let k = 0; k < W * H; k++) { rgba[4 * k] = pl.colour[3 * k]; rgba[4 * k + 1] = pl.colour[3 * k + 1]; rgba[4 * k + 2] = pl.colour[3 * k + 2]; rgba[4 * k + 3] = 255; }
  const lakes = new Uint8Array(W * H);
  let lake = -1;
  for (let k = 0; k < W * H && lake < 0; k++) if (pl.heights[k] > 300) lake = k;
  lakes[lake] = 1;
  const a = finePattern(rgba, 4, pl.heights, e, 5, lakes), b = finePattern(rgba, 4, pl.heights, e, 5, lakes), c = finePattern(rgba, 4, pl.heights, e, 6, lakes);
  assert.deepEqual(a, b, 'the same every time');
  assert.notDeepEqual(a, c, 'another planet\'s number, another lot');
  let s2 = 0, n = 0, sea = 0;
  const lum = new Float32Array(W * H), land = new Float32Array(W * H);
  for (let k = 0; k < W * H; k++) {
    if (pl.heights[k] <= 0) { if (a[3 * k] || a[3 * k + 1] || a[3 * k + 2]) sea++; continue; }
    land[k] = 1; lum[k] = (a[3 * k] + a[3 * k + 1] + a[3 * k + 2]) / 3;
    for (let ch = 0; ch < 3; ch++) { s2 += a[3 * k + ch] ** 2; n++; }
  }
  assert.equal(sea, 0, 'nothing on the sea');
  assert.deepEqual([a[3 * lake], a[3 * lake + 1], a[3 * lake + 2]], [0, 0, 0], 'nothing on a lake');
  const rms = Math.sqrt(s2 / n);
  assert.ok(rms > 0.6 * e.rms && rms < 1.15 * e.rms, `as strong as the Earth's: ${rms.toFixed(1)} against ${e.rms.toFixed(1)}`);
  // No coarse mean changed: over the box that "fine" is measured by, the pattern's mean on land is a small part of it.
  const m = soft(lum, W, H, PATTERN.fine), lw = soft(land, W, H, PATTERN.fine);
  let coarse = 0, cn = 0;
  for (let k = 0; k < W * H; k++) if (land[k] && lw[k] > 0.9) { coarse += (m[k] / lw[k]) ** 2; cn++; }
  assert.ok(cn > 500 && Math.sqrt(coarse / cn) < 0.25 * rms, `the mean over the box: ${Math.sqrt(coarse / cn).toFixed(2)} against the pattern's ${rms.toFixed(1)}`);
});

test('the pattern read at a place: between its pixels, round the world, within a colour\'s range', () => {
  const p = new Int8Array(3 * 8 * 4);
  p[3 * (1 * 8 + 0)] = 40; p[3 * (1 * 8 + 7)] = 80;
  const at = (lon: number, lat: number, start = 100) => { const c = [start, start, start]; patternAdd(p, lon, lat, c, 8, 4); return c[0]; };
  assert.equal(at(-180 + 22.5, 90 - 67.5), 140, 'at a pixel\'s middle');
  assert.equal(at(-180, 90 - 67.5), 160, 'on the picture\'s edge: half of each side\'s');
  assert.equal(at(-180 + 22.5, 90 - 67.5, 250), 255);
  assert.equal(at(0, 0), 100, 'none where there is none');
});
