import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import { NEG_INF } from '../src/core-time/index.ts';
import { flatOf, frameOf, createFlatPlan, addThings, thingsOf, planOf, lonLatOfPlan, radiusOf, type FlatSettings } from '../src/domain/flat.ts';
import { heightsOf, heightAt, sculptGround } from '../src/domain/flat-ground.ts';
import { resizeFlat, frameSized, withRect, carriedCamera, type Frame } from '../src/domain/flat-size.ts';
import * as cmd from '../src/domain/commands.ts';
import { ring } from './helpers.ts';

const map = (width = 6000, height = 3000) => {
  const w = new World(); cmd.seedProject(w, 'Flat');
  const id = createFlatPlan(w, { name: 'Hillside', width, height }).result;
  // A hill with a house on its top, a road over its side, a wood by the edge.
  sculptGround(w, id, { brush: 'raise', radius: 500, strength: 80, points: [[800, 400]] });
  sculptGround(w, id, { brush: 'raise', radius: 400, strength: 40, points: [[2900, -1400]] });
  addThings(w, id, [{ kind: 'building', geom: [790, 390, 810, 390, 810, 410, 790, 410] }, { kind: 'road', geom: [500, 300, 900, 500, 1200, 450] }, { kind: 'area', props: { cover: 'wood' }, geom: [2600, -1450, 2990, -1450, 2990, -1100, 2600, -1100] }]);
  return { w, id };
};
const f = (w: World, id: string): FlatSettings => flatOf(w.get('map_space', id))!;
/** The height under every point of every thing. */
const under = (w: World, id: string) => { const hs = heightsOf(w, id)!; return thingsOf(w, id).flatMap((t) => { const o: number[] = []; for (let i = 0; i + 1 < t.geom.length; i += 2) o.push(heightAt(hs, t.geom[i], t.geom[i + 1])); return o; }); };
/** The ground as it is kept. */
const kept = (w: World) => w.rows('flat_tile').map((t) => `${t.id} ${t.data}`).sort().join('\n');
const all = (w: World, id: string) => JSON.stringify(thingsOf(w, id).map((t) => ({ ...t })));
const same = (a: number[], b: number[], tol: number, what: string) => { assert.equal(a.length, b.length, what); a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= tol, `${what}: ${v} and ${b[i]}`)); };

test('a house on a hilltop stays on it: grown at each side, made smaller, grown again; one Undo each', () => {
  const { w, id } = map(), first = under(w, id), things = all(w, id), tiles = kept(w);
  assert.ok(Math.max(...first) > 95, 'the house is on a hill');
  const boxes: Array<[string, Frame]> = [['west', [-5000, -1500, 3000, 1500]], ['north', [-5000, -1500, 3000, 4000]], ['east', [-5000, -1500, 4500, 4000]], ['south', [-5000, -2600, 4500, 4000]], ['smaller', [0, -500, 1500, 1000]], ['back', [-3000, -1500, 3000, 1500]]];
  const undo: Array<ReturnType<typeof resizeFlat>['diffs']> = [];
  for (const [side, box] of boxes) {
    const r = resizeFlat(w, id, box);
    undo.push(r.diffs);
    assert.deepEqual(frameOf(f(w, id)).map(Math.round), box, side);
    assert.equal(all(w, id), things, `${side}: nothing on the map moved`);
    if (side !== 'smaller') same(under(w, id), first, 0, side);
    else { const hs = heightsOf(w, id)!; assert.ok(Math.abs(heightAt(hs, 800, 400) - first[0]) < 5 && heightAt(hs, 800, 400) > 95, 'the house still on its hill'); }
  }
  while (undo.length) w.applyDiffs(invertDiffs(undo.pop()!));
  assert.ok(kept(w) === tiles, 'every Undo takes one change back whole');
  assert.equal(f(w, id).at, undefined);
  assert.equal(f(w, id).ground!.origin, undefined);
});

test('the ground outside a smaller frame is there again when it grows, worked on meanwhile or not; new ground is even', () => {
  const { w, id } = map(), first = under(w, id);
  resizeFlat(w, id, [200, -200, 1600, 1000]);
  sculptGround(w, id, { brush: 'raise', radius: 150, strength: 10, points: [[1500, 0]] });
  resizeFlat(w, id, [-3000, -1500, 7000, 1500]);
  same(under(w, id), first, 0, 'as it was');
  const hs = heightsOf(w, id)!, base = f(w, id).ground!.base;
  assert.equal(heightAt(hs, 1500, 0) > base + 5, true, 'the stroke made meanwhile is there');
  assert.equal(heightAt(hs, 3100, -1400), base, 'new ground is even, not the old edge drawn out');
  assert.equal(heightAt(hs, 6500, 0), base);
});

test('past the first size: the hidden globe grows, the plan stays: places, districts, shots and views on the same spot', () => {
  const { w, id } = map(6000, 6000), R = radiusOf(w.get('map_space', id));
  // A district of 2 by 2 km, a town in it, a wood drawn as an area, a shot that looks at them and a view saved.
  const layer = w.all('layer').find((l) => l.space_id === id)!.id, engine = new Engine(w), at = (x: number, y: number) => lonLatOfPlan(x, y, R);
  const vale = cmd.createEntity(w, { type_id: 'polity', name: 'Vale' }).result, town = cmd.createEntity(w, { type_id: 'settlement', name: 'Town' }).result;
  cmd.paintTerritory(w, engine, { spaceId: id, layerId: layer, ring: ring([at(-1000, -1000), at(1000, -1000), at(1000, 1000), at(-1000, 1000)]), value: vale, snap: 1e-7, mode: { kind: 'correct', t: NEG_INF } });
  cmd.placeCharacter(w, { spaceId: id, entity: town, lon: at(500, 250)[0], lat: at(500, 250)[1], mode: { kind: 'correct', t: NEG_INF } });
  const areas = cmd.createLayer(w, id, 'Areas', 'area').result;
  cmd.createFeature(w, { layerId: areas, name: 'Wood', parts: [[at(-2000, 1500), at(-1500, 1500), at(-1500, 2500)]], mode: { kind: 'correct', t: NEG_INF } });
  const shot = cmd.createSequence(w, 'Shot', { spaceId: id, camera: [{ frame: 0, camera: { lon: at(500, 250)[0], lat: at(500, 250)[1], zoom: 2, rotation: 0, projection: 'flat' }, ease: 'smooth' }] }).result;
  const places = () => {
    const r = radiusOf(w.get('map_space', id)), arr = w.arrangement(id), out: number[][] = [];
    for (const v of arr.rows().vertices) out.push(planOf(v.lon / 1e7, v.lat / 1e7, r));
    for (const e of w.all('effect')) { const q = JSON.parse(e.intent || '{}'); if (typeof q.lon === 'number') out.push(planOf(q.lon, q.lat, r)); for (const p of q.parts ?? []) for (let i = 0; i + 1 < p.length; i += 2) out.push(planOf(p[i], p[i + 1], r)); }
    const c = JSON.parse(w.get('sequence', shot)!.settings).camera[0].camera;
    out.push(planOf(c.lon, c.lat, r), [2 ** c.zoom / r * 1e6, 0]);
    return out;
  };
  const were = places();
  assert.ok(were.length > 10, 'something of each kind is there');
  const first = under(w, id);
  resizeFlat(w, id, [-30000, -30000, 30000, 30000]);
  const R2 = radiusOf(w.get('map_space', id));
  assert.ok(R2 > R * 9.9 && R2 < R * 10.1, 'ten times larger');
  same(under(w, id), first, 0, 'the heights under the things');
  const now = places();
  now.forEach((p, i) => assert.ok(Math.hypot(p[0] - were[i][0], p[1] - were[i][1]) < 0.02, `place ${i} of the plan: ${p} and ${were[i]}`));
  assert.deepEqual(w.arrangement(id).validate(), [], 'the districts are sound');
  const c = carriedCamera({ lon: 3, lat: -2, zoom: 1.5 }, R, R2);
  const a = planOf(3, -2, R), b = planOf(c.lon, c.lat, R2);
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01, 'the same place in the middle');
  assert.ok(Math.abs(2 ** 1.5 / R - 2 ** c.zoom / R2) < 1e-9, 'as near as before');
  resizeFlat(w, id, [-3000, -3000, 3000, 3000]);
  assert.equal(radiusOf(w.get('map_space', id)), R2, 'never smaller again');
  same(under(w, id), first, 0, 'brought back');
});

test('which side stays put; sizes refused; rectangles of ground joined', () => {
  const { w, id } = map();
  assert.deepEqual(frameSized(f(w, id), 8000, 3000), [-4000, -1500, 4000, 1500]);
  assert.deepEqual(frameSized(f(w, id), 8000, 5000, [-1, 1]), [-3000, -3500, 5000, 1500]);
  assert.throws(() => resizeFlat(w, id, [0, 0, 5, 100]), /at least/);
  assert.throws(() => resizeFlat(w, id, [-3e6, 0, 3e6, 100]), /at most/);
  assert.deepEqual(withRect([[0, 0, 9, 9]], [2, 2, 5, 5]), [[0, 0, 9, 9]]);
  assert.deepEqual(withRect([[0, 0, 9, 9]], [10, 0, 19, 9]), [[0, 0, 19, 9]]);
  assert.deepEqual(withRect([[0, 0, 9, 9], [20, 0, 29, 9]], [5, 0, 24, 9]), [[0, 0, 29, 9]]);
});
