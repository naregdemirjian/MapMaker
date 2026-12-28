// The ground under a city, evened (D8080): the pure routine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eased, easeBand, type EaseAsk } from '../src/domain/flat-ease.ts';

const N = 160, CELL = 20;
/** A window of land by a rule of its own, a round city in its middle (900 m across the radius). */
const land = (at: (x: number, y: number) => number, o: { s?: number; r?: number; sea?: number } = {}): EaseAsk => {
  const h = new Float32Array(N * N), want = new Float32Array(N * N), wet = new Uint8Array(N * N), sea = o.sea ?? -1000;
  for (let r = 0, i = 0; r < N; r++) for (let c = 0; c < N; c++, i++) { const x = (c - N / 2) * CELL, y = (N / 2 - r) * CELL; h[i] = at(x, y); if (Math.hypot(x, y) < (o.r ?? 900)) want[i] = o.s ?? 0.08; if (h[i] < sea) wet[i] = 1; }
  return { cols: N, rows: N, cell: CELL, h, want, wet, sea };
};
const hills = (x: number, y: number) => 60 + 35 * Math.sin(x / 90) * Math.cos(y / 110) + 12 * Math.sin((x + y) / 45);
const slopes = (a: EaseAsk, d: Float32Array | null, in_ = true) => { const out: number[] = []; for (let r = 1; r < N - 1; r++) for (let c = 1; c < N - 1; c++) { const i = r * N + c, H = (k: number) => a.h[k] + (d ? d[k] : 0); if ((a.want[i] > 0) !== in_) continue; out.push(Math.hypot(H(i + 1) - H(i), H(i + N) - H(i)) / CELL); } return out; };
const share = (l: number[], over: number) => l.filter((v) => v > over).length / l.length;

test('ground gentle enough already is left to the last bit', () => {
  for (const at of [() => 12.5, (x: number, y: number) => 40 + 0.03 * x + 0.02 * y]) { const d = eased(land(at)); assert.ok(d.every((v) => v === 0)); }
  // (No city there, or one all water: nothing either.)
  assert.ok(eased(land(hills, { r: 0 })).every((v) => v === 0));
  assert.ok(eased(land(() => -5, { sea: 0 })).every((v) => v === 0));
});

test('steep hills bear streets, and are hills still', () => {
  const a = land(hills), d = eased(a), was = slopes(a, null), now = slopes(a, d);
  assert.ok(share(was, 0.1) > 0.8, 'the land is steep to begin with');
  assert.ok(share(now, 0.09) < 0.1, `${share(now, 0.09)} of the city still too steep`);
  // The hills stand where they stood, only lower: high is high still.
  let sh = 0, sH = 0, shh = 0, sHH = 0, shH = 0, n = 0;
  for (let i = 0; i < d.length; i++) if (a.want[i] > 0) { const p = a.h[i], q = p + d[i]; sh += p; sH += q; shh += p * p; sHH += q * q; shH += p * q; n++; }
  const alike = (shH - (sh * sH) / n) / Math.sqrt((shh - (sh * sh) / n) * (sHH - (sH * sH) / n));
  assert.ok(alike > 0.8, `alike ${alike}`);
  assert.ok(Math.abs(sH / n - sh / n) < 6, 'its broad level is the same');
});

test('outside it runs out: no wall, no rim, nothing beyond the band', () => {
  const a = land(hills), d = eased(a), was = slopes(a, null, false), now = slopes(a, d, false), band = easeBand(CELL, 12, 108);
  assert.ok(Math.max(...now) < Math.max(...was) + 0.05, `${Math.max(...was)} ${Math.max(...now)}`);
  for (let r = 0, i = 0; r < N; r++) for (let c = 0; c < N; c++, i++) if (Math.hypot(c - N / 2, N / 2 - r) * CELL > 900 + band * 1.1) assert.equal(d[i], 0);
});

test('a city on a long slope climbs it still', () => {
  const a = land((x) => 200 + 0.05 * x + 8 * Math.sin(x / 60)), d = eased(a), H = (x: number) => { const i = (N / 2) * N + N / 2 + Math.round(x / CELL); return a.h[i] + d[i]; };
  assert.ok(H(800) - H(-800) > 55, `${H(800) - H(-800)}`);
});

test('the sea keeps its shore, and no land sinks to it', () => {
  const a = land((x, y) => 0.12 * (x + 300) + 14 * Math.sin(y / 70) + 10 * Math.sin(x / 55), { sea: 0 }), d = eased(a);
  assert.ok(d.some((v) => Math.abs(v) > 3));
  for (let r = 2, k = 0; r < N - 2; r++) for (let c = 2; c < N - 2; c++) {
    k = r * N + c;
    let by = false;
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (a.wet[k + y * N + x]) by = true;
    if (by) assert.equal(d[k], 0);
    if (!a.wet[k]) assert.ok(a.h[k] + d[k] >= Math.min(a.h[k], 1) - 1e-3, 'land under the sea');
  }
});

test('the same land gives the same ground', () => { const a = land(hills), p = eased(a), q = eased(a); assert.deepEqual(p, q); });
