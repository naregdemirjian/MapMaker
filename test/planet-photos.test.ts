// Planets as photographed (D191): a picture wrapped on a sphere seen straight on, the rings from their strip, the
// sizes pictures are made at; every picture shipped, and credited.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { sphereImage, ballImage, ballRows, ringImage, ringStops, photoSize, PHOTO_TEXTURES, RING_TEXTURE } from '../src/space/planet-photos.ts';
import { skyLookOf, presetLook } from '../src/space/sky-look.ts';

/** A picture 8 x 4: the left half (west of longitude 0) red, the right half blue; the top row (the north) white. */
function halves(): { data: Uint8ClampedArray; width: number; height: number } {
  const w = 8, h = 4, data = new Uint8ClampedArray(w * h * 4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const o = (j * w + i) * 4;
    if (j === 0) data.set([255, 255, 255, 255], o); else if (i < w / 2) data.set([255, 0, 0, 255], o); else data.set([0, 0, 255, 255], o);
  }
  return { data, width: w, height: h };
}

test('a picture wrapped on a sphere: its middle at longitude 0, west on the left, north at the top, clear outside', () => {
  const d = 40, img = sphereImage(halves(), d);
  const at = (i: number, j: number) => Array.from(img.slice((j * d + i) * 4, (j * d + i) * 4 + 4));
  assert.deepEqual(at(10, 22), [255, 0, 0, 255], 'west of the middle: red');
  assert.deepEqual(at(30, 22), [0, 0, 255, 255], 'east of the middle: blue');
  assert.deepEqual(at(20, 1), [255, 255, 255, 255], 'the north pole: white');
  assert.equal(at(0, 0)[3], 0, 'outside the disc: clear');
  // Turned half way round: the colours change sides.
  assert.deepEqual(Array.from(sphereImage(halves(), d, 180).slice((22 * d + 10) * 4, (22 * d + 10) * 4 + 3)), [0, 0, 255]);
});

test('rings from their strip: only between the inner and outer edges; picture sizes a fifth apart', () => {
  const strip = { data: new Uint8ClampedArray(4 * 1 * 4).fill(200), width: 4, height: 1 };
  const d = 50, img = ringImage(strip, d, 0.5, 1);
  const alpha = (i: number, j: number) => img[(j * d + i) * 4 + 3];
  assert.equal(alpha(25, 25), 0, 'the middle (the planet) clear');
  assert.equal(alpha(25 + 18, 25), 200, 'within the rings');
  assert.equal(alpha(0, 0), 0, 'beyond them');
  assert.equal(photoSize(10), photoSize(10.5), 'near sizes share a picture');
  assert.ok(photoSize(100) >= 100 && photoSize(100) < 121);
});

test('the row\'s pictures (D5000): a ball seen straight on, its colours carried past the rim; a Sun\'s edge alone, with its own grain; rings as a gradient', () => {
  const d = 40, img = ballImage(halves(), d), at = (im: Uint8ClampedArray, w: number, i: number, j: number) => Array.from(im.slice((j * w + i) * 4, (j * w + i) * 4 + 4));
  assert.deepEqual(at(img, d, 10, 22), [255, 0, 0, 255], 'west of the middle: red');
  assert.deepEqual(at(img, d, 30, 22), [0, 0, 255, 255], 'east of the middle: blue');
  assert.deepEqual(at(img, d, 20, 0), [255, 255, 255, 255], 'the north pole: white');
  assert.equal(at(img, d, 0, 0)[3], 0, 'the corner: clear');
  assert.equal(at(ballImage(halves(), d, Math.PI), d, 10, 22)[2], 255, 'turned half round: the sides changed');
  // Cut out with a sharp edge at any size: no clear or half-clear point within the disc or right beside it.
  for (let j = 0; j < d; j++) for (let i = 0; i < d; i++) if (Math.hypot(i + 0.5 - d / 2, j + 0.5 - d / 2) < d / 2 + 0.4) assert.equal(at(img, d, i, j)[3], 255, `${i}, ${j}`);
  // The edge alone, from 0.7 of the radius out: as high as the ball, as wide as that part of it; a plain colour stays plain.
  const plain = { data: new Uint8ClampedArray(64 * 32 * 4).fill(180), width: 64, height: 32 }, D = 200, W = D - Math.round((D / 2) * 1.7), rim = ballImage(plain, D, 0, 0.7);
  assert.equal(rim.length, W * D * 4);
  assert.deepEqual(at(rim, W, W - 3, D / 2), [180, 180, 180, 255]);
  // A mottled one: as bright on the whole as without its grain, and finer (more change from point to point).
  const mottled = { data: new Uint8ClampedArray(256 * 128 * 4), width: 256, height: 128 };
  for (let k = 0; k < 256 * 128; k++) { const v = 150 + 40 * Math.sin((k % 256) * 0.9) * Math.cos(Math.floor(k / 256) * 0.8); mottled.data.set([v, v * 0.6, 20, 255], k * 4); }
  const whole = ballImage(mottled, 400), part = ballImage(mottled, 400, 0, 0.6), w = 400 - Math.round(200 * 1.6);
  let sumA = 0, sumB = 0, fineA = 0, fineB = 0, n = 0;
  for (let j = 120; j < 280; j++) for (let i = 30; i < w - 24; i++) {
    const a = whole[(j * 400 + 400 - w + i) * 4], b = part[(j * w + i) * 4];
    sumA += a; sumB += b; n++;
    fineA += Math.abs(a - whole[((j + 1) * 400 + 400 - w + i) * 4]); fineB += Math.abs(b - part[((j + 1) * w + i) * 4]);
  }
  assert.ok(Math.abs(sumA - sumB) / n < 6, `as bright on the whole (${(sumA / n).toFixed(1)}, ${(sumB / n).toFixed(1)})`);
  assert.ok(fineB > fineA * 1.5, `finer (${(fineB / n).toFixed(2)} against ${(fineA / n).toFixed(2)})`);
  // Made a few rows at a time: the same picture as at once.
  for (const rim of [0, 0.6]) {
    const { wide, rows } = ballRows(mottled, 100, 0.4, rim), parts = [rows(0, 33), rows(33, 34), rows(34, 100)];
    assert.deepEqual(Uint8ClampedArray.from(parts.flatMap((p) => Array.from(p))), ballImage(mottled, 100, 0.4, rim));
    assert.equal(wide, 100 - (rim ? 80 : 0));
  }
  // Rings: clear where the strip is, its colours where it is not, from the inner edge to the outer.
  const strip = { data: new Uint8ClampedArray(100 * 4), width: 100, height: 1 };
  for (let x = 50; x < 100; x++) strip.data.set([200, 180, 150, 128], x * 4);
  const stops = ringStops(strip, 10);
  assert.deepEqual(stops.map(([f]) => Math.round(f * 100)), [5, 15, 25, 35, 45, 55, 65, 75, 85, 95]);
  assert.equal(stops[2][1], 'rgba(0,0,0,0)');
  assert.equal(stops[7][1], 'rgba(200,180,150,0.502)');
});

test('every picture shipped with its licence; the photographic look kept and found among the presets', () => {
  for (const f of [...Object.values(PHOTO_TEXTURES), RING_TEXTURE]) assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), f);
  assert.match(readFileSync(new URL('../data/solar-textures/LICENSE.txt', import.meta.url), 'utf8'), /CC BY 4\.0/);
  const datasets = JSON.parse(readFileSync(new URL('../data/datasets.json', import.meta.url), 'utf8')) as Array<{ id: string; licence: string }>;
  assert.equal(datasets.find((d) => d.id === 'solar-system-scope')?.licence, 'CC BY 4.0');
  assert.equal(presetLook('photographic').photo, true);
  assert.equal(skyLookOf({}).photo, false, 'looks made before: as they were');
});
