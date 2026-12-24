// What the parent sent back after step 5 (D13008): a drought seen from above dries the land everywhere within it at once,
// the land deciding where first (no balloon from its middle); a flood's water is muddy, never the lakes' blue; one of a
// set yet to begin lives its life with the others while they play.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planDisaster, defaultLook, strikeLook, type DisasterLook } from '../src/domain/disasters.ts';
import { slowNow, usualColour } from '../src/domain/disaster-real.ts';
import { dries, dryShare, fieldSourceOf, sourceValue, sourcesShown, waysDrawn, DEFAULT_SOURCES, DRY_FIRST, type FieldSource } from '../src/domain/fields.ts';

const real = (more: Partial<DisasterLook> = {}): DisasterLook => ({ ...strikeLook(defaultLook('drought'), 'realistic', undefined, undefined, undefined, 'drought'), ...more });
const dried = (look: DisasterLook): FieldSource => { const p = planDisaster('drought', 500, 90, look).sources.find((x) => x.type === 'drought')!; return fieldSourceOf({ ...DEFAULT_SOURCES[p.type], ...p.source, seed: 11 }, p.type); };
const at = (s: FieldSource, x: number, y: number, age: number) => sourceValue(s, Math.hypot(x, y), Math.atan2(x, y), age);

test('a drought seen from above: the same share everywhere within it at any moment, none from its middle outwards', () => {
  const s = dried(real()), full = s.grow + s.rise;
  assert.ok(dries(s), 'the dressed drought');
  assert.ok(!dries(dried({ ...defaultLook('drought'), appearance: 'symbol' })), 'a Symbol stays as it was');
  assert.ok(!dries({ ...s, ways: undefined }) && !dries({ ...s, dress: undefined }), 'and one placed before');
  // The share: 0 at first, 1 when it has come, 0 again when it has gone, without a jump.
  assert.equal(dryShare(s, 0), 0); assert.equal(dryShare(s, -3), 0);
  assert.ok(Math.abs(dryShare(s, full) - 1) < 1e-9);
  let last = 0;
  for (let a = 0; a <= full; a += full / 200) { const v = dryShare(s, a); assert.ok(v >= last - 1e-9 && v - last < 0.03, `coming at ${a.toFixed(0)}`); last = v; }
  const end = full + s.hold + 12 * s.decay;
  for (let a = full; a <= end; a += (end - full) / 2000) { const v = dryShare(s, a); assert.ok(v <= last + 1e-9 && last - v < 0.03, `leaving at ${a.toFixed(0)}`); last = v; }
  assert.ok(last < 0.02, `gone at last (${last})`);
  // Early, places far from the middle have as large a share of their own full value as places near it.
  const r = s.radiusKm, early = 0.25 * full;
  for (const [x, y] of [[0.1, 0.05], [0.4, -0.3], [-0.6, 0.2], [0.1, 0.8]] as const) {
    const whole = at(s, x * r, y * r, full), now = at(s, x * r, y * r, early);
    assert.ok(whole > 0 && Math.abs(now / whole - dryShare(s, early)) < 1e-6, `${x},${y}`);
  }
  assert.equal(at(s, 1.01 * r, 0, full), 0, 'nothing beyond its size');
  // Drawn by the sign of dried land, with that share.
  const d = waysDrawn(s, early)!;
  assert.equal(d.ways[3], -4); assert.ok(Math.abs(d.ways[0] - dryShare(s, early)) < 1e-9);
});

test('a drought from far out: a patch of straw until its dried land is wide enough to see, then that, with no jump', () => {
  const s = dried(real()), full = s.grow + s.rise;
  let before = 0, first = Infinity;
  for (let a = 0; a <= full; a += full / 400) {
    const { reach } = slowNow('drought', s, a);
    assert.ok(reach >= 0 && reach <= s.radiusKm && Math.abs(reach - before) < 0.12 * s.radiusKm, `at ${a.toFixed(0)}: ${reach}`);
    if (reach > 0 && first === Infinity) first = dryShare(s, a);
    before = reach;
  }
  assert.ok(first >= DRY_FIRST - 0.02, `nothing wide before its first tenth (${first})`);
  assert.ok(before > 0.5 * s.radiusKm, `most of its size at its height (${before})`);
});

test("a flood's water is muddy: its usual colour is no blue", () => {
  const c = usualColour('flood', 'groundColour')!, [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  assert.ok(r >= b && Math.abs(r - g) < 20, c);
});

test('one of a set yet to begin is asked how it is shown, where a life is shown on the screen', () => {
  const p = planDisaster('flood', 8, 0, { ...strikeLook(defaultLook('flood'), 'realistic', undefined, undefined, undefined, 'flood') }).sources.find((x) => x.type === 'flood')!;
  const source = fieldSourceOf({ ...DEFAULT_SOURCES.flood, ...p.source, scatter: { path: [[10, 40], [14, 40]], widthKm: 300, count: 40, seed: 3, reach: [1, 1], strength: [1, 1], spreadDays: 10 } }, 'flood');
  assert.ok(source.scatter, 'a set');
  const list = (shown?: (a: number) => number) => sourcesShown('f', 'Flood', 'flood', source, 10, 40, 4, 1000, shown ?? ((a) => a));
  const begun = list().length;
  assert.ok(begun > 5 && begun < 35, `by the date: those that have begun (${begun})`);
  assert.equal(list((a) => (a < 0 ? 2 : a)).length, 40, 'played: all of them');
  assert.equal(list(() => -1).length, 0);
});
