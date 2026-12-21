// The Galaxy Studio's brushes (step 16a, D921; the plan D488: the Extras step's "Your own touches", Brush, what it paints,
// its size, strength and softness, Tint): strokes kept as painted, checked; a galaxy without strokes as before; strokes
// staying where painted, their knots too, whatever else changes; their pieces in light-years alone (the same at every
// size of picture); Tint's colour; the exposure without them; the changes Apply lists.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { galaxyLookOf, type GalaxySettings } from '../src/space/galaxy.ts';
import { copyDesign, designOf, designProblems, designSet, newDesign, shapeKeyOf, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import { studioShape } from '../src/space/galaxy-shape.ts';
import { applyStart, surprise, START_GROUPS } from '../src/space/galaxy-starts.ts';
import { meterBase, touchLift, TOUCH_FLOOR } from '../src/space/galaxy-volume.ts';
import { volumeParams } from '../src/space/galaxy-content.ts';
import { DEFAULT_APPEARANCE } from '../src/space/galaxy-look.ts';
import { CLOUD_FLOATS } from '../src/space/galaxy-clouds.ts';
import { galaxyDifferences } from '../src/ui/galaxy-studio-model.ts';
import { TOUCH5_FS, VOLUME4_FS, QUICK4_FS, VOLUME5W_FS, QUICK5WS_FS } from '../src/space/galaxy-glsl.ts';
import {
  addTouch, clearTouches, dropLastTouch, packTint, pointsLeft, strokePieces, strokeWith, touchesKey, touchesOf, touchPieces,
  BRUSH, MOST_ALL_POINTS, MOST_POINTS, MOST_TOUCHES, TINTS, TOUCH_KIND, TOUCH_WHAT, type Touch,
} from '../src/space/galaxy-touches.ts';

const SIX = { kind: 'invented' as const, seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
const of = (d: GalaxyDesign): GalaxySettings => ({ ...SIX, v: 2, design: d });
const fresh = () => newDesign(SIX, 1);
const arc = (r: number, a0: number, a1: number, n = 30): number[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [Math.round(r * Math.cos(a)), Math.round(r * Math.sin(a))]; }).flat();
const painted = (d = fresh()): GalaxyDesign => {
  let x = addTouch(d, { what: 'birth', size: 3000, strength: 0.6, soft: 0.5, pts: arc(25000, 0, 2) });
  x = addTouch(x, { what: 'dust', size: 1200, strength: 0.6, soft: 0.3, pts: arc(23000, 0, 2) });
  return addTouch(x, { what: 'tint', size: 8000, strength: 0.7, soft: 0.8, tint: TINTS[6].hex, pts: arc(30000, 3, 4) });
};

test('a galaxy without strokes as before: no strokes kept, its key and model unchanged, metered as before (D921)', () => {
  const d0 = fresh();
  assert.equal(d0.touches, undefined);
  assert.equal(studioShape(d0).touches, undefined);
  // (A record without strokes read back keeps none; one with an empty list neither.)
  const back = designOf(JSON.parse(JSON.stringify(d0)), SIX);
  assert.equal('touches' in back, false);
  assert.deepEqual(designProblems(JSON.parse(JSON.stringify(d0)), SIX), []);
  assert.equal('touches' in designOf({ ...JSON.parse(JSON.stringify(d0)), touches: [] }, SIX), false);
  assert.equal(shapeKeyOf(of(clearTouches(painted(d0)))), shapeKeyOf(of(d0)), 'all taken away: the key as before');
  assert.equal(meterBase(of(d0)), null);
  // (Today's galaxies, and those of today's shape, keep none.)
  const old = newDesign(SIX, 1, 0);
  assert.equal(addTouch(old, { what: 'stars', size: 1000, strength: 0.5, soft: 0.5, pts: [0, 0] }), old, 'only the studio\'s own shape takes strokes');
  assert.equal('touches' in designOf({ ...JSON.parse(JSON.stringify(old)), touches: [{ id: 1, what: 'stars', size: 100, strength: 0.5, soft: 0.5, pts: [1, 2] }] }, SIX), false);
});

test('strokes as kept, checked: known kinds, unique numbers, values on their tracks, whole light-years, within the limits (D921)', () => {
  const t = touchesOf([
    { id: 1, what: 'birth', size: 5, strength: 3, soft: -1, pts: [1.4, 2.6, 'x', 4, 5, 6] },
    { id: 1, what: 'dust', size: 100, strength: 0.5, soft: 0.5, pts: [0, 0] },
    { id: 2, what: 'paint', size: 100, strength: 0.5, soft: 0.5, pts: [0, 0] },
    { id: 3, what: 'tint', size: 100, strength: 0.5, soft: 0.5, tint: 'red', pts: [0, 0] },
    { id: 4, what: 'tint', size: 100, strength: 0.5, soft: 0.5, tint: '#AABBCC', pts: [] },
    { id: 5, what: 'old', size: 1e9, strength: 0.5, soft: 0.5, pts: [3, 4, 1e8, 0] },
    null, 'a', { id: 0, what: 'stars', pts: [0, 0] },
  ]);
  assert.deepEqual(t.map((x) => x.id), [1, 3, 5]);
  assert.deepEqual(t[0], { id: 1, what: 'birth', size: BRUSH.size[0], strength: 1, soft: 0, pts: [1, 3, 5, 6] }, 'clamped and rounded, the odd point dropped');
  assert.equal(t[1].tint, TINTS[0].hex, 'a colour not a colour: the first swatch');
  assert.equal(t[2].size, BRUSH.size[1]);
  assert.deepEqual(t[2].pts, [3, 4], 'a point too far out dropped');
  // (The limits: so many strokes, points in one and in all.)
  const many = Array.from({ length: MOST_TOUCHES + 5 }, (_, i) => ({ id: i + 1, what: 'stars', size: 100, strength: 0.5, soft: 0.5, pts: [i, i] }));
  assert.equal(touchesOf(many).length, MOST_TOUCHES);
  assert.equal(touchesOf([{ id: 1, what: 'stars', size: 100, strength: 0.5, soft: 0.5, pts: new Array(MOST_POINTS * 2 + 20).fill(1) }])[0].pts.length, MOST_POINTS * 2);
  const big = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, what: 'stars', size: 100, strength: 0.5, soft: 0.5, pts: new Array(MOST_POINTS * 2).fill(i) }));
  assert.ok(touchesOf(big).reduce((n, x) => n + x.pts.length / 2, 0) <= MOST_ALL_POINTS);
  // (A design's record keeps them through its check, and Clear, the last taken away.)
  const d = painted();
  assert.equal(d.touches!.length, 3);
  assert.deepEqual(designOf(JSON.parse(JSON.stringify(d)), SIX).touches, d.touches);
  assert.deepEqual(designProblems(JSON.parse(JSON.stringify(d)), SIX), []);
  assert.equal(dropLastTouch(d).touches!.length, 2);
  assert.equal(clearTouches(d).touches, undefined);
  assert.ok(pointsLeft(d) < MOST_ALL_POINTS && pointsLeft(fresh()) === MOST_ALL_POINTS);
  // (A slow hand keeps no more points than a quick one: a quarter of the brush's size apart.)
  let pts: number[] = [];
  for (let x = 0; x <= 1000; x += 10) pts = strokeWith(pts, x, 0, 400);
  assert.equal(pts.length / 2, 11);
});

test('strokes stay on the galaxy when it changes: the same pieces after a new winding, size, kind, start, Surprise me (D921)', () => {
  const d = painted(), pieces = touchPieces(d.touches!);
  const changed = [
    designSet(d, 'winding', 30), designSet(d, 'size', 90000), designSet(d, 'kind', 6), designSet(d, 'arms', 2), designSet(d, 'seed', 77),
    applyStart(d, START_GROUPS[0].starts[2]), surprise(d, 12345), copyDesign(d),
  ];
  for (const x of changed) {
    assert.deepEqual(x.touches, d.touches, 'kept as painted');
    const p = touchPieces(x.touches!);
    assert.deepEqual([...p.maps], [...pieces.maps]);
    assert.deepEqual([...p.tint], [...pieces.tint]);
    assert.deepEqual(studioShape(x).touches, d.touches);
  }
  // (One stroke more makes only its own: the others' pieces as they were, first in the list.)
  const more = addTouch(d, { what: 'stars', size: 2000, strength: 0.5, soft: 0.5, pts: arc(15000, 1, 2) });
  const p2 = touchPieces(more.touches!);
  assert.deepEqual([...p2.maps.slice(0, pieces.maps.length)], [...pieces.maps]);
  assert.ok(p2.maps.length > pieces.maps.length);
});

test('the pieces: in light-years alone, finite, as many as the stroke asks; each kind paints its own (D921)', () => {
  const base = { size: 2500, strength: 0.6, soft: 0.4, pts: arc(20000, 0, 1.5) };
  const kinds = (a: Float32Array) => new Set(Array.from({ length: a.length / CLOUD_FLOATS }, (_, i) => a[i * CLOUD_FLOATS + 5]));
  for (const w of TOUCH_WHAT) {
    const t: Touch = { id: 7, what: w.id, ...base, ...(w.id === 'tint' ? { tint: TINTS[3].hex } : {}) };
    const p = strokePieces(t), all = w.id === 'tint' ? p.tint : p.maps;
    assert.ok(all.length > 0 && all.every(Number.isFinite), w.id);
    assert.equal((w.id === 'tint' ? p.maps : p.tint).length, 0, `${w.id}: one map only`);
    assert.deepEqual([...strokePieces(t).maps], [...p.maps], `${w.id}: the same each time`);
    const k = kinds(all);
    if (w.id === 'birth') assert.ok(k.has(0) && k.has(1), 'young groups and pink regions');
    if (w.id === 'stars') assert.deepEqual([...k], [0]);
    if (w.id === 'dust') assert.ok(k.has(3) && k.has(4), 'a lane and dark clouds');
    if (w.id === 'clear') { assert.deepEqual([...k], [4]); for (let o = 4; o < all.length; o += CLOUD_FLOATS) assert.ok(all[o] < 0, 'dust taken away'); }
    if (w.id === 'old') assert.deepEqual([...k], [TOUCH_KIND.old]);
    if (w.id === 'tint') { assert.deepEqual([...k], [TOUCH_KIND.tint]); assert.equal(all[7], packTint(TINTS[3].hex)); }
  }
  // (A dab: one point.)
  assert.ok(strokePieces({ id: 1, what: 'birth', size: 800, strength: 0.5, soft: 0.5, pts: [100, 200] }).maps.length > 0);
  // (The colour packed exactly as the card reads it back.)
  assert.equal(packTint('#ff8000'), 255 + 256 * 128);
  // (Stronger, brighter: the young light a stroke holds grows with its strength.)
  const light = (s: number) => { const m = strokePieces({ id: 3, what: 'stars', ...base, strength: s }).maps; let L = 0; for (let o = 0; o < m.length; o += CLOUD_FLOATS) L += m[o + 4] * m[o + 2] * m[o + 3]; return L; };
  assert.ok(Math.abs(light(0.8) / light(0.4) - 2) < 1e-6);
});

test('the key: strokes in the shape\'s key (new maps), the same strokes the same key; drawn by look 5; metered without them (D921)', () => {
  const d0 = fresh(), d = painted(d0);
  assert.notEqual(shapeKeyOf(of(d)), shapeKeyOf(of(d0)));
  assert.equal(shapeKeyOf(of(designOf(JSON.parse(JSON.stringify(d)), SIX))), shapeKeyOf(of(d)));
  assert.notEqual(touchesKey(d.touches!), touchesKey(dropLastTouch(d).touches!));
  // (A smooth galaxy with strokes is drawn by look 5, whose maps lay them.)
  const smooth = designSet(d0, 'kind', -5);
  assert.equal(galaxyLookOf(of(smooth)), 4);
  assert.equal(galaxyLookOf(of(painted(smooth))), 5);
  const base = meterBase(of(d));
  assert.ok(base && base.design && base.design.touches === undefined, 'the exposure from the galaxy without its strokes');
  // (Strokes paint as painted on any galaxy: lifted by its own star birth and fades; on a spiral as before, untouched.)
  const p = touchPieces(d.touches!).maps, q0 = volumeParams(studioShape(d), DEFAULT_APPEARANCE, 5);
  assert.equal(touchLift(p, q0), p);
  const lens = applyStart(d, START_GROUPS.flatMap((x) => x.starts).find((x) => x.id === 'lens')!), ql = volumeParams(studioShape(lens), DEFAULT_APPEARANCE, 5);
  const lifted = touchLift(p, { ...ql, touched: TOUCH_FLOOR });
  const y = 1 / Math.max(ql.birth! * ql.smooth!.disc, TOUCH_FLOOR), w = 1 / Math.max(ql.smooth!.dust, TOUCH_FLOOR);
  for (let o = 0; o < p.length; o += CLOUD_FLOATS) assert.ok(Math.abs(lifted[o + 4] - p[o + 4] * (p[o + 5] < 2.5 ? y : p[o + 5] < 5.5 ? w : 1)) < 1e-3 * Math.abs(p[o + 4] * 60));
  assert.ok(y > 9, 'a lens-shaped galaxy\'s little star birth lifted');
});

test('Tint in the 3D and the quick picture; the strokes\' program; Apply lists the strokes and the little galaxies (D921)', () => {
  for (const src of [VOLUME4_FS, QUICK4_FS, VOLUME5W_FS, QUICK5WS_FS]) assert.ok(src.includes('uniform sampler2D u_tint;') && src.split('tintAt(').length >= 3);
  assert.ok(TOUCH5_FS.includes('v_kind > 5.5'));
  const d0 = fresh(), d = painted(d0);
  assert.deepEqual(galaxyDifferences(of(d0), of(d)).filter((x) => /stroke/.test(x)), ['Painted: 3 strokes']);
  assert.deepEqual(galaxyDifferences(of(d), of(dropLastTouch(d))).filter((x) => /stroke/.test(x)), ['Taken away: a stroke']);
  assert.deepEqual(galaxyDifferences(of(d), of(d)), []);
});
