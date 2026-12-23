// Look 6 of the galaxies (D3009): its numbers of chance and its slow random fields.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bellAt, gauss, hsh, pn, poisson, turningOf, uni } from '../src/space/galaxy6-lots.ts';
import { every, near, several, twoFields } from '../src/space/galaxy6-fields.ts';

const mean = (a: ArrayLike<number>): number => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s / a.length; };
const spread = (a: ArrayLike<number>): number => { const m = mean(a); let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - m) ** 2; return Math.sqrt(s / a.length); };

test('the numbers of chance are the study kit\'s, to the bit', () => {
  // (from docs/research/galaxy-look/kit5/make5.hsh and flow7.pnd)
  assert.deepEqual([hsh(0, 0, 0, 1), hsh(5, -7, 3, 42), hsh(123456, 654321, -9, 7919), hsh(-1, -1, -1, 0)], [2272185394, 2197131854, 2710680259, 2394631085]);
  assert.ok(Math.abs(pn(0.3, 1.7, -2.2, 5) - 0.6902193086106514) < 1e-9);
  assert.ok(Math.abs(pn(100.25, -33.5, 7.75, 77) - 1.8390513671744428) < 1e-9);
});

test('lots have the spread they should', () => {
  const n = 40000, u = Array.from({ length: n }, (_, i) => uni(i, 3, 0, 9)), g = Array.from({ length: n }, (_, i) => gauss(i, 4, 0, 9)), p = Array.from({ length: n }, (_, i) => poisson(3.5, uni(i, 5, 0, 9))), q = Array.from({ length: n }, (_, i) => poisson(90, uni(i, 6, 0, 9)));
  assert.ok(Math.abs(mean(u) - 0.5) < 0.006 && Math.abs(spread(u) - 0.2887) < 0.004);
  assert.ok(Math.abs(mean(g)) < 0.02 && Math.abs(spread(g) - 1) < 0.015);
  assert.ok(Math.abs(mean(p) - 3.5) < 0.04 && Math.abs(spread(p) - Math.sqrt(3.5)) < 0.03);
  assert.ok(Math.abs(mean(q) - 90) < 0.2 && Math.abs(spread(q) - Math.sqrt(90)) < 0.15);
  for (const [s, z] of [[0.5, 0], [0.8413447, 1], [0.0227501, -2]]) assert.ok(Math.abs(bellAt(s) - z) < 1e-4);
});

test('how many come grows with what is expected: a small change changes few, and by one', () => {
  let changed = 0;
  for (let i = 0; i < 5000; i++) { const u = uni(i, 1, 1, 1), a = poisson(0.8, u), b = poisson(0.82, u); assert.ok(b === a || b === a + 1); if (b !== a) changed++; }
  assert.ok(changed > 40 && changed < 170, `${changed} of 5000 changed`);
});

test('a turning in space has its rows at right angles and of length one', () => {
  const m = turningOf(3, 1, 7);
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { let s = 0; for (let k = 0; k < 3; k++) s += m[a * 3 + k] * m[b * 3 + k]; assert.ok(Math.abs(s - (a === b ? 1 : 0)) < 1e-12); }
});

test('slow fields: the spread and the size asked for, two unlike each other, the same waves on a coarser map', () => {
  const [a, b] = twoFields(256, 11, near(3), near(8)), again = twoFields(256, 11, near(3), near(8))[0], coarse = twoFields(128, 11, near(8), near(8))[0], fine = twoFields(256, 11, near(8), near(8))[0];
  assert.deepEqual(a.slice(0, 50), again.slice(0, 50));
  // (few waves of 8 units fit the map: a galaxy's own spread wanders by a tenth or two; over many lots it is 1)
  const sp = (w: () => Float32Array[]): number => Math.sqrt(mean(w().map((f) => spread(f) ** 2)));
  assert.ok(Math.abs(sp(() => Array.from({ length: 12 }, (_, i) => twoFields(64, i, near(4), near(4))).flat()) - 1) < 0.08);
  assert.ok(Math.abs(sp(() => Array.from({ length: 4 }, (_, i) => twoFields(256, i, near(1), every(3.4, 0.5, 6))[0])) - 1) < 0.03);
  assert.ok(Math.abs(sp(() => Array.from({ length: 12 }, (_, i) => twoFields(256, i, near(1), every(3.4, 0.5, 6))[1])) - 1) < 0.15);
  assert.ok(Math.abs(sp(() => Array.from({ length: 6 }, (_, i) => twoFields(256, i, several([0.8, 0.7], [0.6, 2]), several([0.3, 1], [0.4, 3]))).map((v) => v[1])) - 0.5) < 0.05);
  assert.ok(Math.abs(mean(a.map((v, i) => v * b[i]))) < 0.15, 'the two have nothing to do with each other');
  // how alike neighbours a unit apart are: more for the larger size
  const alike = (f: Float32Array): number => { let s = 0, q = 0; for (let j = 0; j < 256; j++) for (let i = 0; i < 249; i++) { s += f[j * 256 + i] * f[j * 256 + i + 6]; q += f[j * 256 + i] ** 2; } return s / q; };
  assert.ok(alike(b) > 0.7 && alike(a) < 0.45, `${alike(a)} ${alike(b)}`);
  let s = 0, q = 0; for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { s += (coarse[j * 128 + i] - fine[2 * j * 256 + 2 * i]) ** 2; q += coarse[j * 128 + i] ** 2; } assert.ok(s / q < 1e-3, `${s / q}`);
});
