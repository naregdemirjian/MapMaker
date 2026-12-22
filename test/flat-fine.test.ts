// (D8015) The smooth surface over a flat map's heights, for the view from near (`render-engine/flat-fine.ts`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { surfaceField, surfaceAt, gridLines } from '../src/render-engine/flat-fine.ts';
import type { Heights } from '../src/domain/flat-ground.ts';

function ground(cols: number, rows: number, cell: number, f: (x: number, y: number) => number): Heights {
  const h = new Float32Array(cols * rows), x0 = (-cols * cell) / 2, y0 = (rows * cell) / 2;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) h[r * cols + c] = f(x0 + (c + 0.5) * cell, y0 - (r + 0.5) * cell);
  return { cols, rows, cell, x0, y0, h, key: 'k', min: 0, max: 0, year: null };
}

test('an even slope stays an even slope: its height and its rise east and north at any place', () => {
  const hs = ground(40, 30, 500, (x, y) => 100 + 0.02 * x - 0.01 * y);
  for (const [x, y] of [[0, 0], [1234, -777], [-4321, 2500], [3999.5, 12.25]]) {
    const [v, sx, sy] = surfaceAt(hs, x, y);
    assert.ok(Math.abs(v - (100 + 0.02 * x - 0.01 * y)) < 1e-3, `height at ${x}, ${y}: ${v}`);
    assert.ok(Math.abs(sx - 0.02) < 1e-6 && Math.abs(sy + 0.01) < 1e-6, `slope at ${x}, ${y}: ${sx}, ${sy}`);
  }
});

test('at a cell\'s middle the slope is the one the far picture shades by (its neighbours\' difference, evened across)', () => {
  const hs = ground(20, 20, 10, (x, y) => Math.sin(x / 40) * 30 + Math.cos(y / 55) * 20);
  const c = 9, r = 7, n = hs.cols, H = hs.h, x = hs.x0 + (c + 0.5) * hs.cell, y = hs.y0 - (r + 0.5) * hs.cell;
  const d = (rr: number) => (H[rr * n + c + 1] - H[rr * n + c - 1]) / (2 * hs.cell);
  const [, sx] = surfaceAt(hs, x, y);
  assert.ok(Math.abs(sx - (d(r - 1) + 4 * d(r) + d(r + 1)) / 6) < 1e-6);
});

test('it makes nothing up: never above the highest nor below the lowest of the cells round a place', () => {
  const hs = ground(30, 30, 100, (x, y) => (Math.abs(x) < 300 && Math.abs(y) < 300 ? 500 : 0) + ((Math.round(x / 100) + Math.round(y / 100)) % 2 ? 40 : 0));
  const out = { v: new Float32Array(200 * 200), sx: null, sy: null };
  surfaceField(hs, hs.x0 + 7, hs.y0 - 7, 14.9, 200, 200, out);
  let lo = Infinity, hi = -Infinity;
  for (const v of out.v) { if (v < lo) lo = v; if (v > hi) hi = v; }
  assert.ok(lo >= -1e-3 && hi <= 540 + 1e-3, `${lo} to ${hi}`);
});

test('a field worked out in two parts is the same as in one (near pictures meet without a seam)', () => {
  const hs = ground(50, 40, 500, (x, y) => 300 * Math.sin(x / 3000) * Math.cos(y / 2500));
  const whole = { v: new Float32Array(64 * 32), sx: new Float32Array(64 * 32), sy: new Float32Array(64 * 32) };
  const right = { v: new Float32Array(32 * 32), sx: new Float32Array(32 * 32), sy: new Float32Array(32 * 32) };
  surfaceField(hs, -4000, 3000, 125, 64, 32, whole);
  surfaceField(hs, -4000 + 32 * 125, 3000, 125, 32, 32, right);
  for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) {
    assert.ok(Math.abs(whole.v[j * 64 + 32 + i] - right.v[j * 32 + i]) < 1e-3);
    assert.ok(Math.abs(whole.sx[j * 64 + 32 + i] - right.sx[j * 32 + i]) < 1e-6);
  }
});

test('height lines of a cone are rings at the right distance, the sea\'s level among them', () => {
  const n = 64, step = 10, v = new Float32Array((n + 1) * (n + 1));
  for (let r = 0; r <= n; r++) for (let c = 0; c <= n; c++) v[r * (n + 1) + c] = 100 - Math.hypot(c * step - 320, r * step - 320) * 0.5;
  const lines = gridLines(v, n, 0, 0, step, 25, 12);
  for (const level of [-100, 0, 12, 25, 50, 75]) assert.ok(lines.has(level), `level ${level}`);
  assert.ok(!lines.has(37.5) && !lines.has(13));
  const ring = lines.get(50)!;
  for (let i = 0; i < ring.length; i += 2) assert.ok(Math.abs(Math.hypot(ring[i] - 320, -ring[i + 1] - 320) - 100) < 1.5);
});
