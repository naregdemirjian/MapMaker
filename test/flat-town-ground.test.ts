// The ground under a city (D8080 to D8085): evened before its streets are laid, kept as a layer with the city, never
// written into the land; Leave, Undo and the city taken out bring the land back to the last bit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { addThings, createFlatPlan, useYear } from '../src/domain/flat.ts';
import { applyRecipe, easesOf, heightAt, heightsOf, landUnder, sculptGround } from '../src/domain/flat-ground.ts';
import { copyMap, deleteMap } from '../src/domain/map-ops.ts';
import { createFromStart, startFrom, startOf } from '../src/domain/flat-pack.ts';
import { resizeFlat } from '../src/domain/flat-size.ts';
import { layoutDefaults } from '../src/domain/flat-layout.ts';
import { REST, ringsBox, strokeRings } from '../src/domain/flat-town-parts.ts';
import { buildTownOnMap, changeTown, newTown, nextPart, partedOf, stateOf as stateIn, takeOutTown, townById, townsOf, type Town } from '../src/domain/flat-town-plan.ts';
import { groundReady, type GroundWish } from '../src/domain/flat-town-ground.ts';
import { cityAsk, layCity, roadsKey } from '../src/domain/flat-town-city.ts';
import { beginCity, keptFrame } from '../src/domain/flat-town-line.ts';

const stateOf = (w: World, t: Town, part: string) => stateIn(w, t, part, partedOf(t));
const bits = (h: Float32Array) => Buffer.from(h.buffer, h.byteOffset, h.byteLength).toString('base64');
const now = (w: World, id: string) => bits(heightsOf(w, id)!.h);
/** Hills by the sea with a town on them. */
function hills(ground?: GroundWish, height = 6000) {
  const w = new World();
  cmd.seedProject(w, 'Hills');
  const id = createFlatPlan(w, { name: 'Hills', width: 8000, height, ground: true }).result;
  applyRecipe(w, id, 'coast-west', 7, 120);
  const land = now(w, id), town = newTown(w, id, strokeRings([[-300, 200], [900, 400]], 700), 'lots').result;
  if (ground) changeTown(w, id, town, (t) => ({ ...t, rest: { ...t.rest, ground } }), 'ground');
  return { w, id, town, land };
}
/** The steepest a step of 25 m is inside the town's ground, and how much of it is steeper than 9 %. */
function steep(w: World, id: string, town: string) {
  const hs = heightsOf(w, id)!, b = ringsBox(townById(w, id, town)!.rings);
  let n = 0, over = 0;
  for (let x = b[0] + 300; x < b[2] - 300; x += 40) for (let y = b[1] + 300; y < b[3] - 300; y += 40) { n++; if (Math.hypot(heightAt(hs, x + 12, y) - heightAt(hs, x - 12, y), heightAt(hs, x, y + 12) - heightAt(hs, x, y - 12)) / 24 > 0.09) over++; }
  return over / n;
}

test('a city on hills evens its ground when it is built, as a layer: Leave, Undo and the city taken out bring the land back to the last bit', () => {
  const { w, id, town, land } = hills(), t = townById(w, id, town)!;
  assert.equal(t.rest.ground?.way, 'ease', 'a new city starts on Ease');
  assert.equal(now(w, id), land, 'nothing before Build');
  const was = steep(w, id, town), rows = w.rows('flat_tile').length, r = buildTownOnMap(w, id, town, 'all');
  assert.ok(was > 0.3 && steep(w, id, town) < 0.05, `${was} and ${steep(w, id, town)} of the ground too steep`);
  assert.equal(bits(landUnder(w, id, town)!.h), land, 'the land under it is untouched');
  assert.equal(stateOf(w, townById(w, id, town)!, REST), 'built');
  assert.equal(groundReady(w, id, townById(w, id, town)!)!.hs.key, heightsOf(w, id)!.key, 'what it asks for is there');
  const eased = now(w, id);
  w.applyDiffs(invertDiffs(r.diffs));
  assert.deepEqual([now(w, id) === land, w.rows('flat_tile').length], [true, rows]);
  w.applyDiffs(r.diffs);
  assert.equal(now(w, id), eased);
  // Built again as it is: the same ground, no row written anew.
  const again = buildTownOnMap(w, id, town, 'all');
  assert.equal(now(w, id), eased);
  assert.ok(!again.diffs.some((d) => d.table === 'flat_tile' && String(((d.after ?? d.before) as { id?: string } | null)?.id).includes('#ground')));
  // Leave: marked as changed, the land back when it is built.
  changeTown(w, id, town, (x) => ({ ...x, rest: { ...x.rest, ground: { way: 'leave' } } }), 'leave');
  assert.equal(stateOf(w, townById(w, id, town)!, REST), 'changed');
  assert.equal(now(w, id), eased);
  buildTownOnMap(w, id, town, 'all');
  assert.deepEqual([now(w, id) === land, easesOf(w, id).length, townById(w, id, town)!.eased], [true, 0, undefined]);
  // Level: nearly flat; taken out: the land.
  changeTown(w, id, town, (x) => ({ ...x, rest: { ...x.rest, ground: { way: 'level' } } }), 'level');
  buildTownOnMap(w, id, town, 'all');
  assert.notEqual(now(w, id), land);
  takeOutTown(w, id, town, true);
  assert.deepEqual([now(w, id) === land, easesOf(w, id).length], [true, 0]);
});

test('a city built before this stays on the land as it is and is not marked as changed; its plan forgotten leaves the ground it stands on', () => {
  const { w, id, town, land } = hills({ way: 'leave' });
  // (As an old project holds it: no word of the ground.)
  changeTown(w, id, town, (t) => { const { ground: _g, ...rest } = t.rest; void _g; return { ...t, rest }; }, 'old');
  buildTownOnMap(w, id, town, 'all');
  const old = townById(w, id, town)!;
  assert.deepEqual([now(w, id) === land, stateOf(w, old, REST), old.rest.ground, old.eased], [true, 'built', undefined, undefined]);
  // The same wish said aloud is the same city.
  changeTown(w, id, town, (t) => ({ ...t, rest: { ...t.rest, ground: { way: 'leave' } } }), 'leave');
  assert.equal(stateOf(w, townById(w, id, town)!, REST), 'built');
  changeTown(w, id, town, (t) => ({ ...t, rest: { ...t.rest, ground: { way: 'ease', steep: 6 } } }), 'ease');
  buildTownOnMap(w, id, town, 'all');
  const eased = now(w, id);
  assert.notEqual(eased, land);
  takeOutTown(w, id, town, false);
  assert.deepEqual([townsOf(w, id).length, now(w, id) === eased], [0, true]);
});

test('a part has its own word: its ground levelled, the rest left, and only that part is to be built again', () => {
  const { w, id, town, land } = hills({ way: 'leave' });
  changeTown(w, id, town, (t) => ({ ...t, parts: [...t.parts, { id: nextPart(t), name: 'Centre', rings: strokeRings([[600, 400]], 350), way: 'towers', dials: t.rest.dials, seed: 1 }] }), 'part');
  buildTownOnMap(w, id, town, 'all');
  assert.equal(now(w, id), land);
  changeTown(w, id, town, (t) => ({ ...t, parts: t.parts.map((p) => ({ ...p, ground: { way: 'level' as const } })) }), 'level the centre');
  const t = townById(w, id, town)!;
  assert.deepEqual([stateOf(w, t, 'p1'), stateOf(w, t, REST)], ['changed', 'built']);
  buildTownOnMap(w, id, town, ['p1']);
  const hs = heightsOf(w, id)!, under = landUnder(w, id, town)!, d = (x: number, y: number) => Math.abs(heightAt(hs, x, y) - heightAt(under, x, y));
  assert.ok(Math.abs(heightAt(hs, 750, 400) - heightAt(hs, 450, 400)) < 7, 'the centre is level');
  assert.ok(d(600, 400) + d(750, 550) + d(450, 250) > 1 && d(-900, 200) === 0, 'and the far end of the city is as it was');
});

test('a brush over a city\'s ground changes the land under it; the layer stays on top, in every year', () => {
  const { w, id, town, land } = hills();
  buildTownOnMap(w, id, town, 'all');
  const before = heightsOf(w, id)!.h.slice(), under = landUnder(w, id, town)!.h.slice(), tiles = w.rows('flat_tile').filter((t) => t.space_id.includes('#ground@ease')).map((t) => `${t.id} ${t.data}`).join();
  const r = sculptGround(w, id, { brush: 'raise', points: [[300, 300]], radius: 200, strength: 12 });
  const hs = heightsOf(w, id)!, below = landUnder(w, id, town)!;
  let far = 0, most = 0, off = 0;
  for (let i = 0; i < hs.h.length; i++) { const up = hs.h[i] - before[i]; most = Math.max(most, up); if (up === 0 && below.h[i] !== under[i]) far++; off = Math.max(off, Math.abs(up - (below.h[i] - under[i]))); }
  assert.ok(Math.abs(most - 12) < 0.5 && off < 1e-3, `raised by ${most}, off by ${off}`);
  assert.equal(far, 0, 'where the brush did not reach the land has the very same numbers');
  assert.equal(w.rows('flat_tile').filter((t) => t.space_id.includes('#ground@ease')).map((t) => `${t.id} ${t.data}`).join(), tiles);
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal(bits(landUnder(w, id, town)!.h), land);
  // A year's own land: the layer lies on that too.
  useYear(1900);
  sculptGround(w, id, { brush: 'raise', points: [[300, 300]], radius: 200, strength: 5, from: 1900 });
  const at = (y: number | null) => heightAt(heightsOf(w, id, y)!, 300, 300);
  assert.ok(Math.abs(at(1900) - at(1800) - 5) < 0.2);
  useYear(null);
  assert.equal(now(w, id), bits(before));
});

test('the layer goes along: the map copied, deleted, saved as a start, grown to larger cells', () => {
  const { w, id, town } = hills();
  buildTownOnMap(w, id, town, 'all');
  const eased = now(w, id), points: Array<[number, number]> = [[-700, 100], [-300, 200], [200, 300], [900, 400], [1300, 700], [600, -200]], at = (m: string) => { const hs = heightsOf(w, m)!; return points.map(([x, y]) => heightAt(hs, x, y)); };
  const copy = copyMap(w, id).result;
  assert.equal(now(w, copy), eased);
  assert.equal(stateOf(w, townsOf(w, copy)[0], REST), 'built');
  const start = startFrom(JSON.parse(JSON.stringify(startOf(w, id))))!, third = createFromStart(w, { name: 'Third' }, start).result;
  assert.equal(now(w, third), eased);
  deleteMap(w, copy);
  assert.equal(w.rows('flat_tile').filter((t) => t.space_id.startsWith(`${copy}#`)).length, 0);
  const first = at(id), r = resizeFlat(w, id, [-16000, -12000, 16000, 12000]);
  at(id).forEach((v, i) => assert.ok(Math.abs(v - first[i]) < 0.6, `grown: ${v} and ${first[i]}`));
  assert.ok(heightsOf(w, id)!.cell > 10 && easesOf(w, id).length > 0);
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal(now(w, id), eased);
});

test('a city with main roads over it: the ground first, worked out aside with them; built, the same roads lie on the same ground', () => {
  const { w, id, town, land } = hills(), layout = { mains: 'layout' as const, layout: { id: 'grid' as const, numbers: { ...layoutDefaults('grid', 3000), apart: 700 }, seed: 1 } };
  changeTown(w, id, town, (t: Town) => ({ ...t, ...layout }), 'roads');
  const t = townById(w, id, town)!, ask = cityAsk(w, id, t), key = roadsKey(ask), sent = structuredClone(ask);
  assert.ok(ask.ease && ask.lie, 'the ground is still to be worked out');
  const frame = layCity(sent);
  assert.ok(frame.eased && frame.roads.length > 3 && frame.quarters.length > 1);
  assert.equal(now(w, id), land);
  const r = beginCity(w, id, town, ask, structuredClone(frame), { run: 'a' });
  assert.notEqual(now(w, id), land);
  assert.equal(ask.ease, undefined);
  const after = cityAsk(w, id, townById(w, id, town)!, { laid: keptFrame(w, id, town)!.on });
  assert.deepEqual([after.ease, after.lie, after.hs!.key], [undefined, ask.lie, heightsOf(w, id)!.key]);
  assert.equal(bits(after.hs!.h), bits(ask.hs!.h), 'what the quarters are built on is what is kept');
  assert.equal(layCity(after).roads.length, 0);
  assert.equal(key.length > 0, true);
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal(now(w, id), land);
});
