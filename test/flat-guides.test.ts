// Guides and symmetry (D399).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, updateThing, removeThings, setFlat, flatOf, thingById, thingsOf, thingCount, thingsIn, type Guide, type Thing } from '../src/domain/flat.ts';
import { snapToGuides, symmetryOf, partsOf, opThing, relOp, bearingOf } from '../src/domain/flat-guides.ts';
import { transformThings, copyThings, placeStamp, stampOf } from '../src/domain/flat-stamps.ts';

const project = () => { const w = new World(); cmd.seedProject(w, 'Guides'); const id = createFlatPlan(w, { name: 'City', width: 8000, height: 6000, ground: false }).result; return { w, id }; };
const box = (x: number, y: number, s = 20) => [x, y, x + s, y, x + s, y + s, x, y + s];
const f = (w: World, id: string) => flatOf(w.get('map_space', id))!;
const near = (a: readonly number[], b: readonly number[], tol = 0.02) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol);
const area = (g: readonly number[]) => { let s = 0; for (let i = 0; i < g.length; i += 2) { const j = (i + 2) % g.length; s += g[i] * g[j + 1] - g[j] * g[i + 1]; } return s / 2; };
const all = (w: World, id: string): Thing[] => thingsIn(w, id, [-4000, -3000, 4000, 3000]);
const symOn = (w: World, id: string, g: Guide, others: Guide[] = []) => setFlat(w, id, { guides: [g, ...others], symmetry: { guide: g.id, run: `r${Math.random().toString(36).slice(2, 7)}` } });

test('a place lands on the guides: on a line, a circle, a grid, a way; first where they cross or at a centre', () => {
  const line: Guide = { id: 'a', kind: 'line', a: [0, 0], b: [100, 100] };
  assert.deepEqual(snapToGuides([line], 52, 48, 10), [50, 50]);
  // (A line runs on beyond its two points.)
  assert.deepEqual(snapToGuides([line], 502, 498, 10), [500, 500]);
  assert.equal(snapToGuides([line], 80, 20, 10), null);
  assert.deepEqual(snapToGuides([line], 3, -2, 10), [0, 0]);
  const circle: Guide = { id: 'c', kind: 'circle', c: [0, 0], r: 200 };
  assert.deepEqual(snapToGuides([circle], 205, 0, 10), [200, 0]);
  assert.deepEqual(snapToGuides([circle], 2, 3, 10), [0, 0]);
  // Where the line crosses the circle, rather than the nearest place on either.
  const c = 200 / Math.SQRT2;
  assert.ok(near(snapToGuides([line, circle], c + 4, c - 6, 10)!, [c, c]));
  // A grid of 50 m turned 30°: its crossings, then its lines.
  const grid: Guide = { id: 'g', kind: 'grid', c: [1000, 1000], step: 50, angle: 30 };
  const u = [Math.sin(Math.PI / 6), Math.cos(Math.PI / 6)], v = [u[1], -u[0]];
  const at = (i: number, j: number) => [1000 + u[0] * 50 * i + v[0] * 50 * j, 1000 + u[1] * 50 * i + v[1] * 50 * j];
  assert.ok(near(snapToGuides([grid], at(3, -2)[0] + 3, at(3, -2)[1] - 2, 8)!, at(3, -2)));
  const mid = at(3.5, -2);
  assert.ok(near(snapToGuides([grid], mid[0] + v[0] * 4, mid[1] + v[1] * 4, 8)!, mid));
  // Six ways round a centre, the first to the north: a way is half a line.
  const ways: Guide = { id: 'w', kind: 'ways', c: [0, 0], n: 6, angle: 0 };
  assert.deepEqual(snapToGuides([ways], 3, 300, 10), [0, 300]);
  assert.equal(snapToGuides([ways], 300, 3, 10), null);
  const p = snapToGuides([ways], 300 * Math.sin(Math.PI / 3) + 3, 300 * Math.cos(Math.PI / 3) - 2, 10)!;
  assert.ok(Math.abs(bearingOf(0, 0, p[0], p[1]) - 60) < 0.01);
  assert.equal(snapToGuides([], 0, 0, 10), null);
});

test('a map keeps its guides; a kept map without them has none, and nothing else of it changes', () => {
  const { w, id } = project();
  assert.deepEqual(f(w, id).guides, []);
  assert.equal(f(w, id).snap, true);
  assert.equal(f(w, id).symmetry, null);
  const before = JSON.stringify({ ...f(w, id), guides: 0, guidesShown: 0, snap: 0, symmetry: 0 });
  const g: Guide[] = [{ id: 'a', kind: 'ways', c: [0, 0], n: 8, angle: 15, mirror: true }, { id: 'b', kind: 'grid', c: [10, 10], step: 25, angle: 0 }];
  const r = setFlat(w, id, { guides: g, snap: false });
  assert.deepEqual(f(w, id).guides, g);
  assert.equal(f(w, id).snap, false);
  assert.equal(JSON.stringify({ ...f(w, id), guides: 0, guidesShown: 0, snap: 0, symmetry: 0 }), before);
  assert.equal(partsOf(g[0]), 16);
  assert.equal(partsOf(g[1]), 1);
  // Symmetry round a guide that is not there, or round a grid, is none.
  setFlat(w, id, { symmetry: { guide: 'zz', run: 'r1' } });
  assert.equal(f(w, id).symmetry, null);
  setFlat(w, id, { symmetry: { guide: 'b', run: 'r1' } });
  assert.equal(f(w, id).symmetry, null);
  setFlat(w, id, { symmetry: { guide: 'a', run: 'r1' } });
  assert.equal(symmetryOf(f(w, id))!.ops.length, 16);
  w.applyDiffs(invertDiffs(r.diffs));
});

test('with symmetry on, what is put in one part is put in the others; one undo takes all back', () => {
  const { w, id } = project();
  symOn(w, id, { id: 'w', kind: 'ways', c: [0, 0], n: 4, angle: 0 });
  const r = addThings(w, id, [{ kind: 'building', props: { cls: 'house' }, geom: box(100, 50) }, { kind: 'symbol', props: { sym: 'marker', size: 20 }, geom: [0, 0] }]);
  // The ids returned are those of the two things given; the house is there four times, the symbol at the centre once.
  assert.equal(r.result.length, 2);
  const houses = thingsOf(w, id).filter((t) => t.kind === 'building');
  assert.equal(houses.length, 4);
  assert.equal(thingsOf(w, id).filter((t) => t.kind === 'symbol').length, 1);
  assert.equal(thingById(w, r.result[1])!.props.sym, 'marker');
  assert.equal(thingById(w, r.result[1])!.props.twin, undefined);
  // A quarter turn clockwise takes (x, y) to (y, -x).
  const turned = box(100, 50).map((_, i, g) => (i % 2 ? -g[i - 1] : g[i + 1]));
  assert.ok(houses.some((h) => near(h.geom, turned)));
  assert.ok(houses.some((h) => near(h.geom, box(100, 50).map((v) => -v))));
  assert.equal(new Set(houses.map((h) => h.props.twin)).size, 1);
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal(thingCount(w, id), 0);
  // Across a line: mirrored; an area mirrored still runs the same way round; a turned symbol points the mirrored way.
  symOn(w, id, { id: 'm', kind: 'line', a: [0, -100], b: [0, 100] });
  const [a, s] = addThings(w, id, [{ kind: 'area', props: { cover: 'wood' }, geom: [10, 0, 60, 0, 60, 30] }, { kind: 'symbol', props: { sym: 'marker', size: 20, rot: 30 }, geom: [40, 80] }]).result;
  const areas = thingsOf(w, id).filter((t) => t.kind === 'area'), other = areas.find((t) => t.id !== a)!;
  assert.equal(areas.length, 2);
  assert.deepEqual(new Set(other.geom.filter((_, i) => i % 2 === 0)), new Set([-10, -60]));
  assert.ok(Math.sign(area(other.geom)) === Math.sign(area(thingById(w, a)!.geom)));
  const sym2 = thingsOf(w, id).find((t) => t.kind === 'symbol' && t.id !== s)!;
  assert.deepEqual(sym2.geom, [-40, 80]);
  assert.equal(sym2.props.rot, -30);
  // The ways between parts: there and back is nowhere.
  const sy = symmetryOf({ guides: [{ id: 'k', kind: 'ways', c: [5, 7], n: 5, angle: 20, mirror: true }], symmetry: { guide: 'k', run: 'r' } })!;
  for (const p of sy.ops) for (const q of sy.ops) {
    const there = opThing({ kind: 'road', props: {}, geom: [30, 40, 90, 10] }, sy, relOp(p, q)), back = opThing({ kind: 'road', props: {}, geom: there.geom }, sy, relOp(q, p));
    assert.ok(near(back.geom, [30, 40, 90, 10], 0.03));
    assert.ok(near(opThing({ kind: 'road', props: {}, geom: opThing({ kind: 'road', props: {}, geom: [30, 40, 90, 10] }, sy, p).geom }, sy, relOp(p, q)).geom, opThing({ kind: 'road', props: {}, geom: [30, 40, 90, 10] }, sy, q).geom, 0.03));
  }
});

test('what is changed, moved or deleted in one part is so in the others; a locked part stays', () => {
  const { w, id } = project();
  symOn(w, id, { id: 'w', kind: 'ways', c: [0, 0], n: 3, angle: 0, mirror: true });
  const [h] = addThings(w, id, [{ kind: 'building', props: { cls: 'house' }, geom: box(200, 80) }]).result;
  assert.equal(thingCount(w, id), 6);
  // Its kind and its name change in all six.
  updateThing(w, h, { name: 'Lodge', props: { cls: 'landmark' } });
  assert.ok(thingsOf(w, id).every((t) => t.name === 'Lodge' && t.props.cls === 'landmark'));
  assert.equal(new Set(thingsOf(w, id).map((t) => t.props.twinAt)).size, 6);
  // A part that is not the first is reshaped: the first follows, and all are as if drawn so.
  const third = thingsOf(w, id).find((t) => t.props.twinAt === 4)!;
  const sy = symmetryOf(f(w, id))!;
  const want = box(300, 40, 30);
  updateThing(w, third.id, { geom: opThing({ kind: 'building', props: {}, geom: want }, sy, sy.ops[4]).geom });
  assert.ok(near(thingById(w, h)!.geom, want, 0.03) || near([...thingById(w, h)!.geom].sort((x, y) => x - y), [...want].sort((x, y) => x - y), 0.03));
  for (const t of thingsOf(w, id)) assert.ok(near([...t.geom].sort((x, y) => x - y), [...opThing({ kind: 'building', props: {}, geom: want }, sy, sy.ops[t.props.twinAt as number]).geom].sort((x, y) => x - y), 0.05));
  // Moved with others at once (a road that is in no symmetry beside it): its parts follow.
  const [h2] = addThings(w, id, [{ kind: 'building', props: { cls: 'house' }, geom: box(500, 100) }]).result;
  transformThings(w, id, [h2], { dx: 40, dy: -10 });
  const twins = thingsOf(w, id).filter((t) => t.props.twin === thingById(w, h2)!.props.twin);
  assert.equal(twins.length, 6);
  for (const t of twins) assert.ok(near([...t.geom].sort((x, y) => x - y), [...opThing({ kind: 'building', props: {}, geom: box(540, 90) }, sy, sy.ops[t.props.twinAt as number]).geom].sort((x, y) => x - y), 0.05));
  // A locked part stays as it is, and stays when the others are deleted.
  const one = twins.find((t) => t.props.twinAt === 2)!;
  updateThing(w, one.id, { props: { locked: true } });
  assert.equal(thingsOf(w, id).filter((t) => t.props.locked === true).length, 6);
  for (const t of twins) if (t.id !== one.id) updateThing(w, t.id, { props: { locked: false } });
  // (Unlocking one part unlocks them all; lock only the one, with symmetry off for a moment.)
  const on = f(w, id).symmetry;
  setFlat(w, id, { symmetry: null });
  updateThing(w, one.id, { props: { locked: true } });
  setFlat(w, id, { symmetry: on });
  assert.equal(thingsOf(w, id).filter((t) => t.props.locked === true).length, 1);
  const was = thingById(w, one.id)!.geom.slice();
  updateThing(w, h2, { geom: box(600, 100) });
  assert.deepEqual(thingById(w, one.id)!.geom, was);
  const n = thingCount(w, id);
  const r = removeThings(w, [h2]);
  assert.equal(thingCount(w, id), n - 5);
  assert.ok(thingById(w, one.id));
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal(thingCount(w, id), n);
});

test('"Make separate": each part is its own from then on, and stays so when symmetry is on again', () => {
  const { w, id } = project();
  const g: Guide = { id: 'w', kind: 'ways', c: [0, 0], n: 4, angle: 0 };
  symOn(w, id, g);
  const [h] = addThings(w, id, [{ kind: 'building', props: { cls: 'house' }, geom: box(100, 50) }]).result;
  setFlat(w, id, { symmetry: null });
  updateThing(w, h, { geom: box(150, 50) });
  assert.equal(thingsOf(w, id).filter((t) => near(t.geom, box(150, 50))).length, 1);
  assert.equal(thingsOf(w, id).filter((t) => t.geom[0] !== 150 && t.kind === 'building').length, 3);
  // Without symmetry a thing is put once.
  addThings(w, id, [{ kind: 'road', props: { cls: 'street' }, geom: [0, 10, 300, 10] }]);
  assert.equal(thingCount(w, id), 5);
  // On again: the old parts are still their own; a new thing is put four times; a copy of a part is too.
  symOn(w, id, g);
  removeThings(w, [h]);
  assert.equal(thingCount(w, id), 4);
  const [c] = copyThings(w, id, [thingsOf(w, id).find((t) => t.kind === 'road')!.id], 0, 40).result;
  assert.equal(thingCount(w, id), 8);
  removeThings(w, [c]);
  assert.equal(thingCount(w, id), 4);
  // A stamp placed is placed in every part.
  const st = stampOf(w, thingsOf(w, id).filter((t) => t.kind === 'building').map((t) => t.id).slice(0, 1));
  const n = thingCount(w, id);
  placeStamp(w, id, st, [700, 300]);
  assert.equal(thingCount(w, id), n + 4);
});

test('symmetry with a great many kept by the square kilometre: put, changed and deleted in every part', () => {
  const { w, id } = project();
  symOn(w, id, { id: 'w', kind: 'ways', c: [0, 0], n: 8, angle: 0 });
  const houses = [];
  for (let i = 0; i < 40; i++) for (let j = 0; j < 25; j++) houses.push({ kind: 'building' as const, props: { cls: 'house' }, geom: box(300 + i * 30, 60 + j * 4 + i * 10, 3) });
  const t0 = Date.now();
  const ids = addThings(w, id, houses, undefined, { packed: true }).result;
  assert.equal(ids.length, 1000);
  assert.equal(thingCount(w, id), 8000);
  // One changed: eight changed. Many moved: all their parts move.
  updateThing(w, ids[0], { props: { cls: 'landmark' } });
  assert.equal(all(w, id).filter((t) => t.props.cls === 'landmark').length, 8);
  const now = transformThings(w, id, ids.slice(0, 500), { dx: 5, dy: 5 }).result;
  assert.equal(thingCount(w, id), 8000);
  const sy = symmetryOf(f(w, id))!, moved = thingById(w, now[10])!;
  const twins = all(w, id).filter((t) => t.props.twin === moved.props.twin);
  assert.equal(twins.length, 8);
  for (const t of twins) assert.ok(near(t.geom, opThing({ kind: 'building', props: {}, geom: moved.geom }, sy, relOp(sy.ops[moved.props.twinAt as number], sy.ops[t.props.twinAt as number])).geom, 0.05));
  removeThings(w, now.slice(0, 500));
  assert.equal(thingCount(w, id), 4000);
  assert.ok(Date.now() - t0 < 8000, `took ${Date.now() - t0} ms`);
});
