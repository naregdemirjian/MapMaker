// Disasters on flat maps (D647): sized in metres, a flood rising to a height over the map's own ground, a fire, a
// bombardment in spots; what they took marked gone from their year only when asked, in one undo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { gregorian } from '../src/core-time/index.ts';
import { createFlatPlan, lonLatOfPlan, radiusOf, addThings, thingsOf, standsIn } from '../src/domain/flat.ts';
import { heightsFromPicture, heightsOf, heightAt, type Heights } from '../src/domain/flat-ground.ts';
import { flatFieldGround, buildingsTaken, markTakenGone, takesSomething } from '../src/domain/flat-disasters.ts';
import { levelRaster, spreadValue, floodLevel } from '../src/domain/spread.ts';
import { blobAt, fieldSourceOf, strengthAt } from '../src/domain/fields.ts';
import { disasterThings } from '../src/domain/disaster-things.ts';
import { planDisaster, disastersOn, DISASTERS } from '../src/domain/disasters.ts';

test('a flood to 12 m covers what lies below 12 m that the water reaches, as deep as 12 m less the ground; a hollow behind higher ground stays dry', () => {
  // A coast 2,000 x 1,000 m rising from 10 m under the sea in the south to 40 m in the north, a hollow 5 m deep in the hills.
  const cols = 200, rows = 100, cell = 10, h = new Float32Array(cols * rows);
  const ground = (x: number, y: number) => (Math.hypot(x - 600, y - 300) < 80 ? 5 : -10 + ((y + 500) / 1000) * 50);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) h[r * cols + c] = ground(-1000 + (c + 0.5) * cell, 500 - (r + 0.5) * cell);
  const hs: Heights = { cols, rows, cell, x0: -1000, y0: 500, h, key: 'test', min: -10, max: 40, year: null };
  const R = 20000, g = flatFieldGround('t', R, 2000, 1000, hs, 0);
  const start = lonLatOfPlan(0, -450, R);
  const s = fieldSourceOf({ shape: 'spread', spread: 'flood', level: true, intensity: 12, rise: 0.5, hold: 2, decay: 2 }, 'flood');
  const r = levelRaster(s, start, g.at, g.sea, g.box, g.key);
  assert.ok(Math.abs(floodLevel(r, s, 1) + (r.base ?? 0) - 12) < 1e-9, 'at its height the water stands at 12 m on the map');
  assert.ok(floodLevel(r, s, 0) + (r.base ?? 0) <= 0 + 1e-9, 'it starts at the sea\'s level');
  let wet = 0, dry = 0, wrong = 0;
  for (let x = -950; x <= 950; x += 50) for (let y = -480; y <= 480; y += 20) {
    const hh = heightAt(hs, x, y), [lon, lat] = lonLatOfPlan(x, y, R), depth = spreadValue(r, s, lon, lat, 1, strengthAt);
    if (hh <= 0.5) continue; // (the sea is never drawn flooded; the shore's cell blends)
    const hollow = Math.hypot(x - 600, y - 300) < 100;
    if (hh < 11.5 && !hollow) { wet++; if (Math.abs(depth - (12 - hh)) > 0.6) wrong++; }
    else if (hh > 12.5 || hollow) { dry++; if (depth > 0) wrong++; }
  }
  assert.ok(wet > 100 && dry > 400, `${wet} wet, ${dry} dry`);
  assert.equal(wrong, 0, 'below 12 m under water as deep as 12 m less the ground; above, and the hollow, dry');
  // Six hours on, the water is still rising: lower.
  const early = spreadValue(r, s, ...lonLatOfPlan(0, -280, R), 0.25 * 0.5, strengthAt);
  assert.ok(early < spreadValue(r, s, ...lonLatOfPlan(0, -280, R), 1, strengthAt));
});

function town() {
  const w = new World();
  cmd.seedProject(w, 'P');
  const sp = createFlatPlan(w, { name: 'Town', width: 2000, height: 1000, ground: true }).result;
  // The ground rising from 10 m under the sea in the south to 40 m in the north.
  const grey = new Float32Array(10 * 10);
  for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) grey[y * 10 + x] = 1 - y / 9;
  heightsFromPicture(w, sp, grey, 10, 10, -10, 40);
  // A row of houses every 100 m up the slope.
  const houses = [];
  for (let y = -450; y <= 450; y += 100) houses.push({ kind: 'building' as const, geom: [-20, y - 10, 20, y - 10, 20, y + 10, -20, y + 10], props: { built: 1900 } });
  addThings(w, sp, houses, 'Houses');
  return { w, sp };
}

test('on a flat map: the disasters it offers, sized in metres; a flood to a level, a fire of metres, a bombardment in spots; round maps as before', () => {
  assert.deepEqual(disastersOn(true).map((d) => d.id), ['nuclear', 'earthquake', 'flood', 'wildfire', 'bombardment']);
  assert.ok(!disastersOn(false).some((d) => d.id === 'bombardment'), 'round maps keep their list');
  assert.equal(disastersOn(false).length, DISASTERS.length - 1);
  const { w, sp } = town(), t = gregorian.fromCivil({ year: 2000 });
  const hs = heightsOf(w, sp)!;
  assert.ok(hs.min < -5 && hs.max > 35, `ground ${hs.min} to ${hs.max}`);
  const R = radiusOf(w.get('map_space', sp));
  cmd.addDisaster(w, { spaceId: sp, disaster: 'flood', size: 12, at: lonLatOfPlan(0, -480, R), t, seed: 3 });
  cmd.addDisaster(w, { spaceId: sp, disaster: 'wildfire', size: 50, windDeg: 90, at: lonLatOfPlan(500, 300, R), t, seed: 4 });
  cmd.addDisaster(w, { spaceId: sp, disaster: 'bombardment', size: 400, at: lonLatOfPlan(-600, 0, R), t, seed: 5 });
  const things = [...disasterThings(w).values()];
  const flood = things.find((x) => x.kind === 'flood')!, fire = things.find((x) => x.kind === 'wildfire')!, bomb = things.find((x) => x.kind === 'bombardment')!;
  assert.deepEqual([flood.look?.flat, flood.size, flood.name, flood.parts[0].source.level, flood.parts[0].source.intensity], [true, 12, 'Flood (to 12 m)', true, 12]);
  assert.deepEqual([fire.size, fire.name, fire.parts.map((p) => p.name)], [50, 'Fire (50 m)', ['fire', 'smoke', 'burnt land']]);
  assert.ok(Math.abs(fire.parts[0].source.radiusKm - 0.05) < 1e-9, 'its reach in metres');
  assert.ok(bomb.parts[0].source.spots && bomb.parts[0].source.radiusKm === 0.2 && !bomb.parts.some((p) => p.source.scatter));
  assert.ok(takesSomething(flood) && takesSomething(fire) && takesSomething(bomb));
  // Changed as one thing, it keeps the flat map's sizes (a fire of 30 m is below a round map's least, 2 km).
  cmd.updateDisaster(w, fire.id, { size: 30, wind: 'steady' });
  const fire2 = disasterThings(w).get(fire.id)!;
  assert.deepEqual([fire2.size, fire2.look?.flat, fire2.look?.wind], [30, true, 'steady']);
  // Kinds a flat map does not offer are refused there; a round map's are as they were.
  assert.throws(() => cmd.addDisaster(w, { spaceId: sp, disaster: 'volcano', size: 4, at: [0, 0], t }), /not offered on flat maps/);
  assert.equal(planDisaster('wildfire', 1).sources[0].source.radiusKm, 2, 'a round map\'s fire: at least 2 km, as before');
  assert.equal(planDisaster('flood', 5).sources[0].source.level, undefined);
});

test('a circle in spots: gaps between its hits, as strong all over its middle; a circle without spots unchanged', () => {
  const plain = fieldSourceOf({ shape: 'circle', form: 2, radiusKm: 1, intensity: 1, noise: 0.5, seed: 9 }, 'damage');
  const spotted = { ...plain, spots: 0.85 };
  let zero = 0, full = 0, n = 0;
  for (let x = -0.5; x <= 0.5; x += 0.02) for (let y = -0.5; y <= 0.5; y += 0.02) {
    const a = blobAt(spotted, x, y, 1); n++;
    if (a < 0.2) zero++; if (a > 0.9) full++;
  }
  assert.ok(zero > n * 0.2 && full > n * 0.2, `${zero} gaps and ${full} hits of ${n}`);
  assert.equal(blobAt({ ...plain, spots: undefined }, 0.3, 0.2, 1), blobAt(plain, 0.3, 0.2, 1));
});

test('what a disaster took is marked gone from its year only when asked, in one undo: the houses under 12 m of water deeper than 1 m', () => {
  const { w, sp } = town(), t = gregorian.fromCivil({ year: 2000, month: 6, day: 1 });
  const R = radiusOf(w.get('map_space', sp));
  cmd.addDisaster(w, { spaceId: sp, disaster: 'flood', size: 12, at: lonLatOfPlan(0, -480, R), t, seed: 3 });
  const flood = [...disasterThings(w).values()][0];
  const hs = heightsOf(w, sp)!;
  // Placing it changed no house.
  assert.ok(thingsOf(w, sp).every((h) => h.props.gone === undefined));
  const taken = buildingsTaken(w, flood.id, 1);
  const expect = thingsOf(w, sp).filter((h) => { const y = (h.geom[1] + h.geom[5]) / 2, g = heightAt(hs, 0, y); return g > 0 && g < 11; }).map((h) => h.id);
  assert.ok(taken.length >= 2, `${taken.length} taken`);
  assert.deepEqual(new Set(taken), new Set(expect), 'those whose ground lies above the sea and more than 1 m below 12 m');
  const r = markTakenGone(w, flood.id, 1);
  assert.equal(r.result.gone, taken.length);
  assert.ok(thingsOf(w, sp).filter((h) => taken.includes(h.id)).every((h) => h.props.gone === 2000 && standsIn(h, 1999) && !standsIn(h, 2000)));
  assert.ok(thingsOf(w, sp).filter((h) => !taken.includes(h.id)).every((h) => h.props.gone === undefined), 'the rest stand');
  w.applyDiffs(invertDiffs(r.diffs));
  assert.ok(thingsOf(w, sp).every((h) => h.props.gone === undefined), 'one undo takes it back');
});

test('a GeoJSON written at its real place (D643) comes back in its exact place: degrees round its middle, turned as placed, to plan metres', async () => {
  const { Engine } = await import('../src/temporal-engine/engine.ts');
  const { linkMapToNew } = await import('../src/domain/links.ts');
  const { placeMap, realPlace } = await import('../src/domain/map-place.ts');
  const { mapGeoJSON } = await import('../src/domain/data-export.ts');
  const { readGeoJSON } = await import('../src/domain/flat-bring.ts');
  const w = new World();
  const earth = cmd.seedProject(w, 'Earth').result.spaceId, engine = new Engine(w), Y = (year: number) => gregorian.fromCivil({ year });
  const town = createFlatPlan(w, { name: 'Paris', width: 6000, height: 4000 }).result;
  const city = linkMapToNew(w, { spaceId: town, on: earth, kind: 'city', name: 'Paris' }).result;
  cmd.placeCharacter(w, { spaceId: earth, entity: city, lon: 2.3522, lat: 48.8566, mode: { kind: 'change', t: Y(1000) } });
  placeMap(w, town, { lon: 2.3522, lat: 48.8566, turn: 30 });
  addThings(w, town, [{ kind: 'building', geom: [1200, -800, 1240, -800, 1240, -760, 1200, -760] }, { kind: 'road', props: { cls: 'street' }, geom: [-2500, 1500, 2700, -1900] }], 'A town');
  const real = realPlace(w, w.get('map_space', town), engine, Y(1500))!;
  const gj = mapGeoJSON(w, engine, town, Y(1500), { planet: real.planet.name, toLonLat: real.toLonLat, centre: real.centre, turn: real.turn });
  const b = readGeoJSON(JSON.stringify(gj), 'Paris.geojson');
  assert.equal(b.frame, 'plan', 'in place, as our own files in metres');
  const shapes = b.layers.flatMap((l) => l.shapes);
  const road = shapes.find((s) => s.kind === 'road')!, house = shapes.find((s) => s.kind === 'building')!;
  const off = (a: number[], e: number[]) => Math.max(...a.map((v, i) => Math.abs(v - e[i])));
  assert.ok(off(road.pts, [-2500, 1500, 2700, -1900]) < 0.05, `the street within 5 cm (${road.pts})`);
  assert.ok(off(house.pts, [1200, -800, 1240, -800, 1240, -760, 1200, -760]) < 0.05, `the house within 5 cm (${house.pts})`);
});
