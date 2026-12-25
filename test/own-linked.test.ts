// (D5004) A planet's map linked to a planet of a solar system of the user's own, after a star, an orbit or a size is
// changed there: the map stays as it is; what the system has otherwise is offered; taken over it is one step, and with
// another light the planet's land stays.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { simOf } from '../src/world-model/world-settings.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { unlinkMap, linkMap } from '../src/domain/links.ts';
import { addOwnBody, changeOwnBody, removeOwnBody, bodyNews, takeFromSystem, createBodyMap, ownSystemOn, lightOf } from '../src/domain/own-system.ts';
import { STAR_CLASSES, periodDays } from '../src/space/own-system.ts';
import { definitionFromPreset, historyView, newDefinition } from '../src/planet/model/definition.ts';
import { Pipeline } from '../src/planet/pipeline/scheduler.ts';
import { LocalExecutor } from '../src/planet/worker/pool.ts';
import { FOUNDATION_STAGES, adoptFoundation, foundationKey, type Foundation } from '../src/planet/foundation.ts';
import { systemOfMap } from '../src/ui/globe-bodies.ts';

/** A system with a Sun-like star and an Earth-like planet with its map. */
function project() {
  const w = new World();
  cmd.seedProject(w, 'Earth');
  const sys = cmd.createSpaceMap(w, 'Home', 'solar', undefined, undefined, true).result;
  const star = addOwnBody(w, sys, { kind: 'star', name: 'Ember', star: 'G' }).result.id;
  const { id, map } = addOwnBody(w, sys, { kind: 'planet', name: 'Vesh' }, { map: true, seed: 313370 }).result;
  return { w, sys, star, id, map: map! };
}
const row = (w: World, id: string) => w.get('map_space', id)!;
const news = (w: World, id: string) => bodyNews(w, row(w, id));
const pipe = new Pipeline(new LocalExecutor()), P = { level: 4 };

test('a map just made has what the system has: nothing is offered, whatever the star, for two stars and for a moon', () => {
  for (const c of STAR_CLASSES) {
    const w = new World(), sys = cmd.createSpaceMap(w, 'Home', 'solar', undefined, undefined, true).result;
    addOwnBody(w, sys, { kind: 'star', name: 'Ember', star: c.id });
    const one = addOwnBody(w, sys, { kind: 'planet', name: 'One', orbit: { au: 1.234567891, e: 0.2, days: 500.5 }, radiusKm: 5432.16 }, { map: true, seed: 5 }).result;
    assert.equal(news(w, one.map!), null, c.id);
    addOwnBody(w, sys, { kind: 'star', name: 'Ash', star: 'K', orbit: { au: 0.2 } });
    const two = addOwnBody(w, sys, { kind: 'planet', name: 'Two', orbit: { au: 2 } }, { map: true, seed: 6 }).result;
    const moon = addOwnBody(w, sys, { kind: 'moon', name: 'Moon', around: two.id }, { map: true, seed: 7 }).result;
    assert.equal(news(w, two.map!), null, `${c.id} and a second star`);
    assert.equal(news(w, moon.map!), null, `a moon there`);
  }
});

test('its star changed: the map stays as it is; the light and the year are offered as the system says them; taken over in one step, the land stays; undone, all is as it was', () => {
  const { w, sys, star, id, map } = project();
  const before = row(w, map).settings, was = simOf(row(w, map))!;
  changeOwnBody(w, sys, star, { star: 'M' });
  assert.equal(row(w, map).settings, before, 'nothing of the map changes by itself');
  const n = news(w, map)!, s = ownSystemOn(row(w, sys))!, body = s.bodies.find((b) => b.id === id)!;
  assert.equal(n.on.id, sys);
  assert.equal(n.size, null);
  assert.deepEqual([n.climate!.light, n.climate!.year, n.climate!.problem], [true, true, null]);
  assert.ok(Math.abs(n.climate!.was.light - 1) < 0.01 && Math.abs(n.climate!.was.days - 365.25) < 1);
  assert.ok(Math.abs(n.climate!.now.light / lightOf(s, body)!.earths - 1) < 0.01, 'the light the system says it gets');
  assert.ok(Math.abs(n.climate!.now.days / periodDays(s, body) - 1) < 0.002, 'and its year');
  assert.ok(n.climate!.now.starK < 4000 && n.climate!.was.starK > 5700);
  // (The globe's sky has the star as it is now, at once; the light's strength goes with the climate, D1120.)
  assert.equal(Math.round(systemOfMap(w, row(w, map))!.stars[0].teffK), Math.round(n.climate!.now.starK));
  const taken = takeFromSystem(w, map, 'climate'), now = simOf(row(w, map))!;
  assert.equal(taken.label, 'Give "Vesh" the light and year it has in "Home"');
  assert.equal(taken.diffs.length, 1);
  assert.equal(now.star.stars[0].massSun, STAR_CLASSES.find((c) => c.id === 'M')!.massSun);
  // Its land is made from the same: all but its star and its orbit is its own.
  assert.equal(pipe.keyOf('tectonics', now, P), pipe.keyOf('tectonics', was, P));
  assert.notEqual(pipe.keyOf('climate', now, P), pipe.keyOf('climate', was, P));
  assert.deepEqual({ ...now, star: was.star }, was);
  assert.equal(news(w, map), null, 'and nothing more to take');
  assert.throws(() => takeFromSystem(w, map, 'climate'), /as its solar system has it/);
  w.applyDiffs(invertDiffs(taken.diffs));
  assert.equal(row(w, map).settings, before);
});

test('the land kept with the project stays, whichever version of the software made it; the climate does not', async () => {
  const { w, sys, star, map } = project(), was = simOf(row(w, map))!, S = { level: 4, sea: true };
  changeOwnBody(w, sys, star, { star: 'F' });
  takeFromSystem(w, map, 'climate');
  const now = simOf(row(w, map))!, p = new Pipeline(new LocalExecutor());
  // (Read as the button reads it, for the planet as it was; a land no version of today would make.)
  const products = Object.fromEntries(FOUNDATION_STAGES.map((stage) => [stage, { of: stage }])) as unknown as Foundation['products'];
  adoptFoundation(p, was, S, { of: foundationKey(was, S), level: 4, products });
  assert.equal((await p.product('tectonics', now, S)).data, products.tectonics);
  for (const stage of ['insolation', 'temperature', 'climate', 'biomes'] as const) assert.notEqual(p.keyOf(stage, now, S), p.keyOf(stage, was, S), stage);
});

test('its orbit changed: moved, stretched, its year set by hand and freed again; the planet\'s own settings are kept', () => {
  const { w, sys, id, map } = project();
  // (What the user has set in the Planet Studio is the map's own: its tilt, its day, its air, when it is nearest its star.)
  const own = simOf(row(w, map))!;
  cmd.setSimDefinition(w, map, { ...own, orbit: { ...own.orbit, perihelionDeg: 12 }, body: { ...own.body, tiltDeg: 40, dayHours: 30 }, atmosphere: { ...own.atmosphere, pressureBar: 2 } });
  const was = simOf(row(w, map))!;
  assert.equal(news(w, map), null);
  const year = (days?: number) => ({ au: 1.5, e: 0.3, ...(days ? { days } : {}) });
  changeOwnBody(w, sys, id, { orbit: year() });
  assert.deepEqual([news(w, map)!.climate!.light, news(w, map)!.climate!.year], [true, true]);
  takeFromSystem(w, map, 'climate');
  assert.deepEqual(simOf(row(w, map)), { ...was, orbit: { semiMajorAu: 1.5, eccentricity: 0.3, perihelionDeg: 12 } });
  changeOwnBody(w, sys, id, { orbit: year(100) });
  assert.deepEqual([news(w, map)!.climate!.light, news(w, map)!.climate!.year, news(w, map)!.climate!.now.days], [false, true, 100]);
  takeFromSystem(w, map, 'climate');
  assert.equal(simOf(row(w, map))!.orbit.yearDays, 100);
  changeOwnBody(w, sys, id, { orbit: year() });
  assert.deepEqual([news(w, map)!.climate!.light, news(w, map)!.climate!.year], [false, true]);
  takeFromSystem(w, map, 'climate');
  assert.equal(simOf(row(w, map))!.orbit.yearDays, undefined);
});

test('a moon\'s map has its planet\'s light and year', () => {
  const { w, sys, id } = project();
  const moon = addOwnBody(w, sys, { kind: 'moon', name: 'Sill', around: id }, { map: true, seed: 9 }).result;
  changeOwnBody(w, sys, moon.id, { orbit: { au: 0.004 } });
  assert.equal(news(w, moon.map!), null, 'its own way round its planet changes neither');
  changeOwnBody(w, sys, id, { orbit: { au: 0.8 } });
  assert.deepEqual([news(w, moon.map!)!.climate!.light, news(w, moon.map!)!.climate!.year], [true, true]);
  takeFromSystem(w, moon.map!, 'climate');
  assert.equal(simOf(row(w, moon.map!))!.orbit.semiMajorAu, 0.8);
});

test('another size is offered by itself: it makes other land, which another light never brings along', () => {
  const { w, sys, star, id, map } = project(), was = simOf(row(w, map))!;
  changeOwnBody(w, sys, id, { radiusKm: 7000 });
  changeOwnBody(w, sys, star, { star: 'K' });
  const n = news(w, map)!;
  assert.deepEqual([n.size!.was, n.size!.now, n.size!.problem, !!n.climate], [was.body.radiusKm, 7000, null, true]);
  takeFromSystem(w, map, 'climate');
  assert.equal(simOf(row(w, map))!.body.radiusKm, was.body.radiusKm);
  assert.equal(row(w, map).radius_m, was.body.radiusKm * 1000);
  assert.deepEqual([news(w, map)!.climate, news(w, map)!.size!.now], [null, 7000]);
  const taken = takeFromSystem(w, map, 'size'), now = simOf(row(w, map))!;
  assert.equal(taken.label, 'Give "Vesh" the size it has in "Home"');
  assert.deepEqual([now.body.radiusKm, row(w, map).radius_m], [7000, 7_000_000]);
  assert.notEqual(pipe.keyOf('tectonics', now, P), pipe.keyOf('tectonics', was, P));
  assert.equal(news(w, map), null);
  w.applyDiffs(invertDiffs(taken.diffs));
  assert.equal(simOf(row(w, map))!.body.radiusKm, was.body.radiusKm);
});

test('nothing is offered for what changes neither, nor where there is nothing to take; what cannot be made says why', () => {
  const { w, sys, star, id, map } = project();
  changeOwnBody(w, sys, id, { name: 'Veshara', color: '#336699', orbit: { au: 1, e: 0.0167, tilt: 20, node: 50, start: 200 } });
  changeOwnBody(w, sys, star, { name: 'Cinder' });
  assert.equal(news(w, map), null, 'its name, its colour, where it stands on its orbit, how that leans');
  // A giant: the planet maker has none.
  changeOwnBody(w, sys, id, { radiusKm: 70_000 });
  assert.match(news(w, map)!.size!.problem!, /500 to 20,000 km/);
  assert.throws(() => takeFromSystem(w, map, 'size'), /radius/i);
  changeOwnBody(w, sys, id, { radiusKm: 6371 });
  // Without a star the system says nothing of the light.
  const gone = removeOwnBody(w, sys, star);
  assert.equal(news(w, map), null);
  w.applyDiffs(invertDiffs(gone.diffs));
  changeOwnBody(w, sys, star, { star: 'F' });
  assert.ok(news(w, map));
  // Unlinked, or its planet removed: the map is a place of its own.
  const cut = unlinkMap(w, map);
  assert.equal(news(w, map), null);
  w.applyDiffs(invertDiffs(cut.diffs));
  removeOwnBody(w, sys, id);
  assert.equal(news(w, map), null);
  // The Earth's map as a planet there: it is no planet of the planet maker's.
  const earth = w.all('map_space').find((m) => m.name === 'Earth')!, two = addOwnBody(w, sys, { kind: 'planet', name: 'Two', orbit: { au: 3 }, radiusKm: 9000 }).result.id;
  linkMap(w, { spaceId: earth.id, on: sys, link: { kind: 'body', body: two, name: 'Two' } });
  assert.equal(news(w, earth.id), null);
  assert.equal(bodyNews(w, null), null);
});

test('a planet of the first calculation keeps the climate its history was made under, and so its land', () => {
  const { w, sys, star, id, map } = project();
  const old = { ...definitionFromPreset('earthlike', 4, 'Vesh'), orbit: { ...newDefinition('earthlike', 4).orbit } };
  cmd.setSimDefinition(w, map, old);
  const was = simOf(row(w, map))!;
  assert.equal(was.engine, undefined);
  changeOwnBody(w, sys, star, { star: 'F' });
  changeOwnBody(w, sys, id, { orbit: { au: 2 } });
  takeFromSystem(w, map, 'climate');
  const now = simOf(row(w, map))!, { climate: _a, ...h } = historyView(now).history;
  assert.equal(now.orbit.semiMajorAu, 2);
  assert.deepEqual({ ...historyView(now), history: h, preset: was.preset }, was, 'its history sees the star and the orbit it was made with');
  assert.equal(pipe.keyOf('tectonics', now, P), pipe.keyOf('tectonics', was, P));
  // A second change: the history keeps the first climate.
  changeOwnBody(w, sys, id, { orbit: { au: 3 } });
  takeFromSystem(w, map, 'climate');
  assert.equal(pipe.keyOf('tectonics', simOf(row(w, map))!, P), pipe.keyOf('tectonics', was, P));
  assert.equal(createBodyMap(w, sys, id, 1).diffs.length > 0, true);
});
