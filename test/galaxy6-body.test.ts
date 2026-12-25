// Look 6 of the galaxies (D3021): the bodies of old stars: their light is the app's own (galaxy-smooth.ts, galaxy-around.ts), told by a table, from any side.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { smoothLight, smoothParams } from '../src/space/galaxy-smooth.ts';
import { type Body6, bodyTable, lawOf, lawSum, strengthOf, TABLE } from '../src/space/galaxy6-body.ts';

const part = (sersic: number, round: number, t: number) => smoothParams({ sersic, round, t, disc: 1, dust: 1 }, 1000, 20000, 1);
const bodyOf = (sersic: number, round = 0, t = -5): { q: ReturnType<typeof part>; b: Body6 } => {
  const q = part(sersic, round, t); return { q, b: { light: 1, axes: q.axes, way: 0, size: q.rh, beta: q.mid2[0], nu: q.nu, core: q.mid2[1] / q.rh, ends: [1.3 * 20000 / q.rh, 3.2 * 20000 / q.rh] } };
};
test('a body\'s light is the app\'s along each of its axes, from its heart to where the app\'s begins to be cut off', () => {
  for (const [n, round, t] of [[4, 1, -5], [6, 3, -5], [0.6, 1.5, -5], [2.5, 1, -2], [4, 3.04, 1]] as const) {
    const { q, b } = bodyOf(n, round, t), f = lawOf(b), one = smoothLight(q, 0, 0, 0) / f(0);
    for (const s of [0.01, 0.1, 0.3, 0.6, 1, 2, 4]) for (const k of [0, 1, 2]) {
      const p = [0, 0, 0]; p[k] = s * q.rh * q.axes[k]; if (s * q.rh > 0.55 * q.mid2[2]) continue;
      const want = smoothLight(q, p[0], p[1], p[2]); assert.ok(Math.abs(one * f(s) / want - 1) < 0.01, `n ${n} axis ${k} at ${s}: ${one * f(s)} for ${want}`);
    }
  }
});
/** What the card reads from the table (between its cells in proportion). */
const read = (a: Float32Array, u: number, row: number, c: number): number => {
  const { wide: W, high: H } = TABLE, x = Math.min(Math.max(u, 0), 1) * (W - 1), y = row * (H - 1), i = Math.min(Math.floor(x), W - 2), j = Math.min(Math.floor(y), H - 2), at = (p: number, q: number): number => a[4 * (q * W + p) + c], s = x - i, t = y - j;
  return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
};
test('the table tells how much of a body\'s light lies on a ray, and how much of it before any place on that', () => {
  const NEAR = 0.004;
  for (const n of [0.6, 2.5, 6, null]) {
    const b: Body6 = n === null ? { light: 1, axes: [1, 1, 1], way: 0, size: 1, beta: 0, nu: null, core: 0, ends: [5, 15] } : { ...bodyOf(n).b }, a = bodyTable(b), f = lawOf(b), most = b.ends[1];
    for (const x of [0.02, 0.2, 1, 3]) {
      const e = Math.hypot(x, NEAR), A = Math.asinh(most / e), row = Math.asinh(x / NEAR) / Math.asinh(most / NEAR), N = 20000; let all = 0; const upTo: Array<[number, number]> = [];
      for (let i = 0; i < N; i++) { const u = (i + 0.5) / N; all += (f(Math.hypot(x, e * Math.sinh(u * A))) * e * A * Math.cosh(u * A)) / N; if (i % 2500 === 2499) upTo.push([(i + 1) / N, all]); }
      assert.ok(Math.abs(Math.exp(read(a, 0, row, 2)) / all - 1) < 0.01, `${n} at ${x}: ${Math.exp(read(a, 0, row, 2))} for ${all}`);
      for (const [u, v] of upTo) { const g = read(a, u, row, 0); assert.ok(Math.abs(g - v / all) < 0.004, `${n} at ${x}, ${u}: ${g} for ${v / all}`); if (g > 0.05 && g < 0.95) assert.ok(Math.abs(read(a, read(a, g, row, 1), row, 0) - g) < 0.01, 'and back'); }
    }
  }
});
test('all its light is what it is given', () => {
  const { b } = bodyOf(4, 3), s = strengthOf(b), f = lawOf(b); let sum = 0; const n = 4000;
  for (let i = 0; i < n; i++) { const a = Math.log(1e-6), z = Math.log(b.ends[1]), r = Math.exp(a + ((i + 0.5) * (z - a)) / n); sum += 4 * Math.PI * r ** 3 * f(r) * ((z - a) / n); }
  assert.ok(Math.abs(s * sum * b.size ** 3 * b.axes[0] * b.axes[1] * b.axes[2] - 1) < 0.01); assert.ok(lawSum(b) > 0);
});
