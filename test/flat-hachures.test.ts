// Hachures (D639): strokes down the slope, heavier and closer where steeper; none on flat ground or under the sea.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Heights } from '../src/domain/flat-ground.ts';
import { contourLines } from '../src/domain/flat-ground.ts';
import { slopeField, hachuresIn, hachureSpacing, rowLines, steepness, STEEP_LEAST } from '../src/domain/flat-hachures.ts';
import { flatOf, NO_MARKS } from '../src/domain/flat.ts';

/** A ground of 200 × 200 cells of 10 m, centred on 0, 0, from a height function of plan x, y. */
function ground(fn: (x: number, y: number) => number): Heights {
  const cols = 200, rows = 200, cell = 10, h = new Float32Array(cols * rows);
  let min = Infinity, max = -Infinity;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const v = fn((c + 0.5) * cell - 1000, 1000 - (r + 0.5) * cell); h[r * cols + c] = v; min = Math.min(min, v); max = Math.max(max, v); }
  return { cols, rows, cell, x0: -1000, y0: 1000, h, min, max, key: 'test', year: null };
}
const ALL: [number, number, number, number] = [-1000, -1000, 1000, 1000];
const strokes = (hs: Heights, s: number, sea = -1e9) => {
  const o = hachuresIn(hs, slopeField(hs, sea, 2), sea, s, ALL), out = [];
  for (let i = 0; i < o.count; i++) { const a = o.strokes.subarray(i * 5, i * 5 + 5); out.push({ x0: a[0], y0: a[1], x1: a[2], y1: a[3], w: a[4] }); }
  return out;
};

test('on a cone the strokes run straight down, outwards from the top; none on the flat plain round it', () => {
  const hs = ground((x, y) => Math.max(0, 300 - 0.6 * Math.hypot(x, y)));
  const st = strokes(hs, 20);
  assert.ok(st.length > 300, `${st.length}`);
  for (const s of st) {
    const dx = s.x1 - s.x0, dy = s.y1 - s.y0, r = Math.hypot(s.x0, s.y0);
    assert.ok((dx * s.x0 + dy * s.y0) / (Math.hypot(dx, dy) * r) > 0.97, 'outwards');
    assert.ok(r < 520 && Math.hypot(s.x1, s.y1) < 540, `on the cone: ${r}`);
  }
});

test('steeper ground: heavier strokes, closer together', () => {
  // A cone steep near the top (1 in 1) and gentle lower down (1 in 4).
  const hs = ground((x, y) => { const r = Math.hypot(x, y); return r < 250 ? 600 - r : Math.max(0, 350 - (r - 250) * 0.25); });
  const st = strokes(hs, 20), inner = st.filter((s) => Math.hypot(s.x0, s.y0) < 220), outer = st.filter((s) => Math.hypot(s.x0, s.y0) > 400 && Math.hypot(s.x0, s.y0) < 1000);
  const mean = (a: typeof st) => a.reduce((n, s) => n + s.w, 0) / a.length;
  assert.ok(inner.length > 20 && outer.length > 20);
  assert.ok(mean(inner) > mean(outer) * 1.5, `${mean(inner)} ${mean(outer)}`);
  // Strokes per square metre of slope.
  const dIn = inner.length / (Math.PI * (220 ** 2 - 40 ** 2)), dOut = outer.length / (Math.PI * (1000 ** 2 - 400 ** 2) * 0.5);
  assert.ok(dIn > dOut * 1.5, `${dIn} ${dOut}`);
});

test('on a ridge running north and south the strokes run east and west, away from its crest', () => {
  const hs = ground((x) => Math.max(0, 200 - 0.5 * Math.abs(x)));
  const st = strokes(hs, 20);
  assert.ok(st.length > 200);
  for (const s of st) { const dx = s.x1 - s.x0, dy = s.y1 - s.y0; assert.ok(Math.abs(dx) > 5 * Math.abs(dy), 'across the ridge'); assert.ok(Math.sign(dx) === Math.sign(s.x0), 'away from the crest'); }
});

test('flat ground has none; under the sea none; the same ground gives the same strokes', () => {
  assert.equal(strokes(ground(() => 40), 20).length, 0);
  const hs = ground((x) => 100 - 0.2 * x); // from 300 m in the west to -100 m in the east
  const st = strokes(hs, 20, 50);
  assert.ok(st.length > 50 && st.every((s) => s.x0 < 260 && s.x1 < 260), 'only above the sea (x < 250)');
  assert.deepEqual(strokes(hs, 20, 50), st);
});

test('the gentle-all-over ground keeps light strokes; the spacing is a cell times a power of two', () => {
  assert.equal(slopeField(ground((x) => 0.01 * x), -1e9).steep, STEEP_LEAST);
  assert.equal(steepness(STEEP_LEAST / 2, STEEP_LEAST), 0.5);
  for (const mpp of [0.3, 1, 4, 30]) { const s = hachureSpacing(5, mpp), k = Math.log2(s / 5); assert.ok(Math.abs(k - Math.round(k)) < 1e-9 && s / mpp > 3 && s / mpp < 7, `${mpp}: ${s}`); }
});

test('the rows are the contours of the general routine, found in one pass', () => {
  const hs = ground((x, y) => 200 + 150 * Math.sin(x / 300) * Math.cos(y / 260));
  const a = rowLines(hs, 25, 1, -1e9), b = contourLines(hs, 25, 1).filter((l) => l.lines.length);
  assert.deepEqual(a.map((l) => l.level).sort((p, q) => p - q), b.map((l) => l.level));
  const len = (ls: number[][]) => ls.reduce((n, l) => { for (let i = 2; i < l.length; i += 2) n += Math.hypot(l[i] - l[i - 2], l[i + 1] - l[i - 1]); return n; }, 0);
  for (const l of a) { const m = b.find((q) => q.level === l.level)!; assert.ok(Math.abs(len(l.lines) - len(m.lines)) < 1e-6 * len(m.lines) + 1, `${l.level}`); }
});

test('maps kept before have no hachures; rubbish reads as off', () => {
  assert.equal(NO_MARKS.hachures, false);
  assert.equal(flatOf({ kind: 'plane', name: 'x', settings: JSON.stringify({ flat: { width: 1000, height: 1000, marks: { rose: true, hachures: 'yes' } } }) } as never)?.marks.hachures, false);
});
