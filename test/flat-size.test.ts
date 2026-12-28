import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import { NEG_INF } from '../src/core-time/index.ts';
import { flatOf, frameOf, createFlatPlan, addThings, thingsOf, thingCount, planOf, lonLatOfPlan, radiusOf, type FlatSettings } from '../src/domain/flat.ts';
import { heightsOf, heightAt, sculptGround, spotHeights, waterMisfits } from '../src/domain/flat-ground.ts';
import { fineWindow } from '../src/domain/flat-grown.ts';
import { createFlatStart } from '../src/domain/flat-starts.ts';
import { startOf, startFrom, createFromStart } from '../src/domain/flat-pack.ts';
import { flatGltf } from '../src/domain/flat-3d.ts';
import { townTried } from '../src/domain/flat-town-map.ts';
import { townDefaults } from '../src/domain/flat-town.ts';
import { fillTemplate } from '../src/domain/flat-fill.ts';
import { resizeFlat, frameSized, withRect, carriedCamera, outsideOf, outsideWords, trimFlat, type Frame } from '../src/domain/flat-size.ts';
import { surfaceField } from '../src/domain/flat-surface.ts';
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
  resizeFlat(w, id, [-9000, -9000, 9000, 30000]);
  resizeFlat(w, id, [-30000, -30000, 30000, 30000]);
  const R2 = radiusOf(w.get('map_space', id));
  assert.ok(R2 > R * 9.9 && R2 < R * 10.1, 'ten times larger');
  same(under(w, id), first, 0.001, 'the heights under the things');
  const now = places();
  now.forEach((p, i) => assert.ok(Math.hypot(p[0] - were[i][0], p[1] - were[i][1]) < 0.02, `place ${i} of the plan: ${p} and ${were[i]}`));
  assert.deepEqual(w.arrangement(id).validate(), [], 'the districts are sound');
  const c = carriedCamera({ lon: 3, lat: -2, zoom: 1.5 }, R, R2);
  const a = planOf(3, -2, R), b = planOf(c.lon, c.lat, R2);
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01, 'the same place in the middle');
  assert.ok(Math.abs(2 ** 1.5 / R - 2 ** c.zoom / R2) < 1e-9, 'as near as before');
  resizeFlat(w, id, [-3000, -3000, 3000, 3000]);
  assert.equal(radiusOf(w.get('map_space', id)), R2, 'never smaller again');
  same(under(w, id), first, 0.001, 'brought back');
});

test('grown past what its cells can hold: the cells become larger, the ground made before keeps its heights and its look; one Undo', () => {
  const { w, id } = map(6000, 6000), first = under(w, id), tiles = kept(w), cell = f(w, id).ground!.cell, hs0 = heightsOf(w, id)!;
  // The surface as it is drawn from near, at places a third of a cell apart, over the hill and near the old map's edge.
  const drawn = (x: number, y: number) => { const n = 120, v = new Float32Array(n * n); surfaceField(heightsOf(w, id)!, x, y, cell / 3, n, n, { v, sx: null, sy: null }); return [...v]; };
  const hill = drawn(600, 600), corner = drawn(2500, -1300);
  const top = hs0.max;
  const t0 = performance.now(), r = resizeFlat(w, id, [-30000, -30000, 30000, 30000]);
  assert.ok(performance.now() - t0 < 20000);
  const g = f(w, id).ground!, k = g.cell / cell;
  assert.ok(k >= 2 && (60000 / g.cell) ** 2 <= 4e6, `cells of ${g.cell} m`);
  assert.deepEqual(g.finer, k > 8 ? [8, k] : [k]);
  same(under(w, id), first, 0.001, 'the heights under the things');
  same(drawn(600, 600), hill, 0.02, 'the hill as drawn');
  same(drawn(2500, -1300), corner, 0.05, 'the corner as drawn');
  assert.ok(heightsOf(w, id)!.max < top + 1);
  assert.equal(heightAt(heightsOf(w, id)!, 20000, -20000), g.base, 'new ground far off');
  // Smaller, larger, past it again, and all the way back by Undo.
  const two = resizeFlat(w, id, [-1000, -1000, 2000, 2000]), three = resizeFlat(w, id, [-3000, -3000, 3000, 3000]);
  same(under(w, id), first, 0.001, 'brought back to its first size');
  const four = resizeFlat(w, id, [-3000, -200000, 397000, 200000]);
  same(under(w, id), first, 0.001, 'and grown again, far past it');
  for (const d of [four, three, two, r]) w.applyDiffs(invertDiffs(d.diffs));
  assert.ok(kept(w) === tiles, 'four Undos bring back the ground as it was');
});

test('grown past its cells one side at a time: the same land as grown at once, no ground beyond the frame, the land outside a small frame as it was', () => {
  const make = () => { const w = new World(); cmd.seedProject(w, 'Flat'); return { w, id: createFlatStart(w, { name: 'Hills', width: 6000, height: 4000 }, 'landscape', 7).result }; };
  const a = make(), b = make(), high = (m: { w: World; id: string }, x: number, y: number) => heightAt(heightsOf(m.w, m.id)!, x, y);
  // The surface as drawn over the stretch of a map's edge: 2.5 m apart, from 80 m inside it.
  const drawn = (m: { w: World; id: string }, x: number, rows: number) => { const n = 900, v = new Float32Array(n * rows); surfaceField(heightsOf(m.w, m.id)!, x, 1921.25 + (rows - 1) * 2.5, 2.5, n, rows, { v, sx: null, sy: null }); return v; };
  // (From ten metres inside the sides that move on; the last five metres at the edge that stays are held less closely.)
  const inside = () => [-2990, 740].map((x) => [...drawn(a, x, 32)]), edge = inside();
  // The width typed first, then the height.
  resizeFlat(a.w, a.id, [-9000, -2000, 9000, 2000], { land: 'same' });
  assert.ok(f(a.w, a.id).ground!.finer, 'its cells are larger');
  assert.deepEqual(outsideOf(a.w, a.id), { things: 0, land: false }, 'nothing was made beyond the frame');
  inside().forEach((v, i) => { same(v.slice(1800), edge[i].slice(1800), 0.05, 'the old land as drawn'); same(v.slice(0, 1800), edge[i].slice(0, 1800), 1, 'and at the edge that stays'); });
  resizeFlat(a.w, a.id, [-9000, -8000, 9000, 8000], { land: 'same' });
  assert.deepEqual(outsideOf(a.w, a.id), { things: 0, land: false });
  resizeFlat(b.w, b.id, [-9000, -8000, 9000, 8000], { land: 'same' });
  let most = 0;
  for (let x = -3400; x <= 3400; x += 85) for (let y = 1900; y <= 3000; y += 55) for (const q of [y, -y]) most = Math.max(most, Math.abs(high(a, x, q) - high(b, x, q)));
  assert.ok(most < 3, `past the old edge the same land either way (within ${most.toFixed(1)} m)`);
  // Along the line where the frame ended in between, also beside the old map: no crease (how sharply the surface turns from row to row).
  for (const x of [-4200, -3000, 750, 3000]) {
    const v = drawn(a, x, 64), turns = Array.from({ length: 62 }, (_, r) => { let m = 0; for (let c = 0; c < 900; c++) m = Math.max(m, Math.abs(v[r * 900 + c] - 2 * v[(r + 1) * 900 + c] + v[(r + 2) * 900 + c])); return m; });
    assert.ok(Math.max(...turns.slice(26, 36)) < 0.3 + 1.6 * Math.max(...turns.slice(0, 20), ...turns.slice(42)), `a crease at x ${x}: ${Math.max(...turns.slice(26, 36)).toFixed(2)} against ${Math.max(...turns.slice(0, 20), ...turns.slice(42)).toFixed(2)}`);
  }
  // A frame made small, then long and thin past its cells, then large: the land that lay outside all the while.
  const { w, id } = make(), places: Array<[number, number]> = [];
  for (let x = -2900; x <= 2900; x += 145) for (let y = -1900; y <= 1900; y += 95) places.push([x, y]);
  const read = () => { const hs = heightsOf(w, id)!; return places.map(([x, y]) => heightAt(hs, x, y)); }, first = read();
  resizeFlat(w, id, [-1000, -500, 1000, 500]);
  resizeFlat(w, id, [-20000, -1000, 20000, 1000]);
  assert.ok(f(w, id).ground!.finer, 'its cells are larger');
  resizeFlat(w, id, [-20000, -20000, 20000, 20000]);
  same(read(), first, 0.002, 'the first land');
});

test('the ground of years and the ground worked from near go with a map that grows past its cells', () => {
  const { w, id } = map(6000, 6000), at = (year: number | null, x: number, y: number) => heightAt(heightsOf(w, id, year)!, x, y);
  sculptGround(w, id, { brush: 'raise', radius: 600, strength: 30, points: [[-1500, -1500]], from: 1900 });
  const before = [at(null, -1500, -1500), at(1950, -1500, -1500), at(1950, 800, 400)];
  assert.ok(before[1] > before[0] + 20);
  resizeFlat(w, id, [-30000, -30000, 30000, 30000]);
  const after = [at(null, -1500, -1500), at(1950, -1500, -1500), at(1950, 800, 400)];
  assert.ok(Math.abs(after[0] - before[0]) < 0.001 && Math.abs(after[1] - before[1]) < 1.5 && Math.abs(after[2] - before[2]) < 0.001, `${before} and ${after}`);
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

test('what lies outside a smaller frame is told, and Trim takes it out in one step: things, fills, land; locked things stay', () => {
  const { w, id } = map(6000, 6000);
  addThings(w, id, [{ kind: 'symbol', props: { icon: 'tree' }, geom: [2500, 2500] }, { kind: 'symbol', props: { icon: 'tree', locked: true }, geom: [2600, 2600] }]);
  addThings(w, id, [[-2600, -2600], [-2500, -2500], [0, 0]].map(([x, y]) => ({ kind: 'building' as const, props: { cls: 'house' }, geom: [x, y, x + 10, y, x + 10, y + 10, x, y + 10] })), undefined, { packed: true });
  assert.deepEqual(outsideOf(w, id), { things: 0, land: false });
  assert.equal(outsideWords(outsideOf(w, id)), '');
  resizeFlat(w, id, [-1000, -1000, 2000, 1000]);
  const out = outsideOf(w, id), first = under(w, id), before = thingCount(w, id);
  assert.ok(out.things >= 4 && out.land, JSON.stringify(out));
  assert.equal(outsideWords(out), `${out.things} things and some land lie outside`);
  const had = kept(w), all0 = thingCount(w, id), r = trimFlat(w, id);
  assert.equal(r.result, out.things - 1);
  assert.equal(all0, before); assert.equal(thingCount(w, id), before - r.result);
  assert.deepEqual(outsideOf(w, id), { things: 1, land: false }, 'the locked one stays');
  assert.equal(outsideWords(outsideOf(w, id)), '1 thing lies outside');
  // What is inside is as it was (the house and the road come first), and what comes anew is new ground.
  same(under(w, id).slice(0, 7), first.slice(0, 7), 1e-6, 'inside');
  const grown = resizeFlat(w, id, [-3000, -3000, 3000, 3000]);
  assert.equal(heightAt(heightsOf(w, id)!, 2900, -1400), f(w, id).ground!.base, 'the hill that lay outside is gone');
  w.applyDiffs(invertDiffs(grown.diffs)); w.applyDiffs(invertDiffs(r.diffs));
  assert.ok(kept(w) === had && thingCount(w, id) === before, 'one Undo brings all of it back');
});

test('a map grown past its cells works as before: its waters fit, a town is built the same, a start saved from it and its 3D model are the same map', () => {
  const w = new World(); cmd.seedProject(w, 'Flat');
  const id = createFlatStart(w, { name: 'Open', width: 5000, height: 4000 }, 'open', 11).result, now = () => f(w, id);
  const lake = thingsOf(w, id).find((t) => t.kind === 'river')!, waters = () => thingsOf(w, id).filter((t) => t.kind === 'river' || t.kind === 'lake').map((t) => ({ id: t.id, kind: t.kind, geom: t.geom, name: t.name, props: t.props }));
  assert.ok(lake);
  const part = [-600, 700, 300, 700, 300, 1400, -600, 1400], build = () => JSON.stringify((() => { const m = townTried(w, id, part, fillTemplate('courts').recipe, townDefaults('courts'), 3); return [m.streets, m.buildings]; })());
  const misfits = waterMisfits(w, id, waters() as never).map((m) => m.id).sort(), town = build();
  assert.ok(town.length > 20000);
  resizeFlat(w, id, [-2500, -30000, 57500, 2000], { land: 'same' });
  assert.ok(now().ground!.finer, 'its cells are larger now');
  assert.deepEqual(waterMisfits(w, id, waters() as never).map((m) => m.id).sort(), misfits, 'the waters fit as they did');
  assert.ok(build() === town, 'the same town on the same ground');
  const hs = heightsOf(w, id)!;
  const tops = spotHeights(hs, 60);
  assert.ok(tops.length > 0);
  for (const p of tops) assert.ok(Math.abs(heightAt(hs, p.x, p.y) - p.h) < 1e-6);
  // Saved as a start and made again: to one side of where it began, past the first size.
  const start = startFrom(JSON.parse(JSON.stringify(startOf(w, id))))!, id2 = createFromStart(w, { name: 'Again' }, start).result, hs2 = heightsOf(w, id2)!;
  assert.deepEqual(frameOf(f(w, id2)), frameOf(now()));
  assert.deepEqual(f(w, id2).ground, now().ground);
  assert.ok(Math.max(...frameOf(now()).map(Math.abs)) <= radiusOf(w.get('map_space', id2)) * Math.tan(5 * Math.PI / 180) * 1.001, 'the hidden globe reaches as far');
  for (let k = 0; k < 200; k++) { const x = -2400 + (k * 971) % 59000, y = 1900 - (k * 613) % 31000; assert.equal(heightAt(hs2, x, y), heightAt(hs, x, y)); }
  // The model's ground: in the frame, and for a part of the old land as fine as it was.
  const box: [number, number, number, number] = [-600, 700, 300, 1400], glb = flatGltf(w, id, null, box);
  assert.ok(glb);
  const win = fineWindow(hs, box);
  assert.ok(win.cell < hs.cell && win.cols * win.cell > 900);
  for (let k = 0; k < 100; k++) { const x = -550 + (k * 97) % 800, y = 750 + (k * 61) % 600; assert.ok(Math.abs(heightAt(win, x, y) - heightAt(hs, x, y)) < 1e-3); }
  assert.equal(fineWindow(hs, [40000, -20000, 41000, -19000]), hs, 'far from the old land: the ground itself');
});
