// Disasters (Stage 9, D104): templates of conditions sized by yield, magnitude, explosivity, depth or
// size; one click places a whole disaster as an event, its layers made where missing, an impact's
// crater kept in the terrain, all undone in one step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planDisaster, DISASTERS } from '../src/domain/disasters.ts';
import { activeSources, fieldLayerStyleOf } from '../src/domain/fields.ts';
import { gregorian, compare } from '../src/core-time/index.ts';

test('each template is sized by its own measure, within its range', () => {
  const blast = (y: number) => planDisaster('nuclear', y).sources.find((s) => s.type === 'damage')!.source.radiusKm!;
  assert.ok(Math.abs(blast(1000) - 9) < 0.01, `a megaton flattens about 9 km around (${blast(1000).toFixed(1)})`);
  assert.ok(blast(20) < blast(1000) && blast(1000) < blast(50000));
  assert.deepEqual(planDisaster('nuclear', 1000).sources.map((s) => s.type), ['damage', 'fire', 'radiation']);
  assert.equal(planDisaster('nuclear', 1000, 45).sources.find((s) => s.type === 'radiation')!.source.windDeg, 45, 'fallout carried by the wind given');
  assert.ok(Math.abs(planDisaster('earthquake', 7).sources[0].source.radiusKm! - 50.1) < 0.1, 'magnitude 7: about 50 km');
  assert.ok(planDisaster('earthquake', 9).sources[0].source.radiusKm! > 400);
  const meteor = planDisaster('meteor', 500);
  assert.deepEqual(meteor.crater, { radiusKm: 5, depthM: 2000 }, 'a crater twenty times as wide as the meteor');
  assert.equal(planDisaster('volcano', 4).sources.find((s) => s.type === 'fire')!.source.spread, 'lava');
  assert.equal(planDisaster('flood', 5).sources[0].source.intensity, 5, 'the water rises by the depth given');
  assert.equal(planDisaster('earthquake', 20).name, 'Earthquake (magnitude 9.5)', 'held within its range');
  for (const d of DISASTERS) assert.ok(planDisaster(d.id, d.size.value).sources.length > 0, d.id);
});

test('a disaster placed with one command: an event from its moment, its layers, its conditions, an impact\'s crater; undone in one step', async () => {
  const { World } = await import('../src/world-model/world.ts');
  const { Engine } = await import('../src/temporal-engine/engine.ts');
  const cmd = await import('../src/domain/commands.ts');
  const { invertDiffs } = await import('../src/world-model/schema.ts');
  const { sculptOf } = await import('../src/world-model/world-settings.ts');
  const world = new World(), engine = new Engine(world);
  const { spaceId } = cmd.seedProject(world, 'Disasters').result;
  const t = gregorian.fromCivil({ year: 1962, month: 10 }), later = { day: t.day + 1, ms: 0 }, before = { day: t.day - 1, ms: 0 };
  const layersBefore = world.all('layer').length;
  const strike = cmd.addDisaster(world, { spaceId, disaster: 'nuclear', size: 1000, windDeg: 90, at: [-80.2, 25.8], t });
  const ev = world.get('event', strike.result)!;
  assert.equal(ev.name, 'Nuclear strike (1 Mt)');
  assert.equal(compare({ day: ev.start_day, ms: ev.start_ms }, t), 0, 'the event starts at the moment viewed');
  const fieldLayers = () => world.all('layer').filter((l) => l.kind === 'field');
  assert.deepEqual(fieldLayers().map((l) => fieldLayerStyleOf(l.style).type).sort(), ['damage', 'fire', 'radiation'], 'a layer for each kind of condition');
  const inForce = (when: { day: number; ms: number }) => fieldLayers().reduce((n, l) => n + activeSources(world, engine, l.id, when, compare).length, 0);
  assert.equal(inForce(before), 0, 'nothing before');
  assert.equal(inForce(later), 3, 'blast, fire and fallout the day after');
  // A second disaster of the same kinds goes onto the same layers.
  cmd.addDisaster(world, { spaceId, disaster: 'nuclear', size: 20, at: [-77, 39], t });
  assert.equal(fieldLayers().length, 3);
  assert.equal(inForce(later), 6);
  // An impact: its crater in the terrain, from its moment on.
  const impact = cmd.addDisaster(world, { spaceId, disaster: 'meteor', size: 500, at: [10, 50], t });
  const stamps = sculptOf(world.get('map_space', spaceId));
  assert.equal(stamps.length, 1);
  assert.equal(stamps[0].tool, 'crater');
  assert.deepEqual(stamps[0].from, { day: t.day, ms: t.ms }, 'the crater from the impact on');
  assert.ok(fieldLayers().some((l) => fieldLayerStyleOf(l.style).type === 'smoke'), 'its dust on a new layer of smoke and ash');
  // One undo takes the whole impact back: crater, conditions, event and the layer it made.
  world.applyDiffs(invertDiffs(impact.diffs));
  assert.equal(sculptOf(world.get('map_space', spaceId)).length, 0);
  assert.ok(!fieldLayers().some((l) => fieldLayerStyleOf(l.style).type === 'smoke'));
  assert.equal(world.get('event', impact.result), undefined);
  // In the event being recorded: no new event.
  const events = world.all('event').length;
  cmd.addDisaster(world, { spaceId, disaster: 'earthquake', size: 7, at: [139.7, 35.7], t: later, eventId: strike.result });
  assert.equal(world.all('event').length, events);
  // Errors.
  assert.throws(() => cmd.addDisaster(world, { spaceId, disaster: 'tsunami' as never, size: 1, at: [0, 0], t }), /Unknown kind/);
  assert.throws(() => cmd.addDisaster(world, { spaceId, disaster: 'flood', size: 5, at: [0, 99], t }), /not on the map/);
  const town = cmd.createFlatMap(world, 'Town', 5).result;
  // (D647: a flat map takes the disasters it offers, sized in metres; not the others.)
  assert.throws(() => cmd.addDisaster(world, { spaceId: town, disaster: 'volcano', size: 5, at: [0, 0], t }), /not offered on flat maps/);
  // A blank world has no terrain: an impact leaves its conditions, not a crater.
  const blank = cmd.createWorld(world, 'Blank', 3000).result;
  cmd.addDisaster(world, { spaceId: blank, disaster: 'meteor', size: 500, at: [0, 0], t });
  assert.equal(sculptOf(world.get('map_space', blank)).length, 0);
  assert.ok(world.all('layer').some((l) => l.space_id === blank && l.kind === 'field'));
  assert.ok(world.all('layer').length > layersBefore);
});

test('many disasters at once (D233): a brush scatters them along its stroke, of sizes between a least and a most, over a span of time; kept as a recipe, laid out the same every time; undone in one step', async () => {
  const { World } = await import('../src/world-model/world.ts');
  const { Engine } = await import('../src/temporal-engine/engine.ts');
  const cmd = await import('../src/domain/commands.ts');
  const { invertDiffs } = await import('../src/world-model/schema.ts');
  const { scatterItems, scatterOf, sizeFactors, SIZE_STEPS } = await import('../src/domain/scatter.ts');
  const { distanceBearing } = await import('../src/domain/fields.ts');
  const world = new World(), engine = new Engine(world);
  const { spaceId } = cmd.seedProject(world, 'Scatter').result;
  const t = gregorian.fromCivil({ year: 1983, month: 9, day: 26 });
  const path: Array<[number, number]> = [[-100, 40], [-80, 40]];
  const r = cmd.addDisasterScatter(world, { spaceId, disaster: 'nuclear', least: 100, most: 5000, windDeg: 90, path, widthKm: 150, count: 20000, spreadDays: 2, t, seed: 7 });
  const ev = world.get('event', r.result)!;
  assert.equal(ev.name, '20,000 × nuclear strike (100 kt to 5 Mt)');
  const feats = world.all('feature');
  assert.equal(feats.length, 3, 'one source for each condition, not twenty thousand');
  assert.ok(feats.every((f) => f.style.length < 2000), 'kept small: the recipe, not every strike');
  // Laid out the same every time, along the stroke and within the brush's reach of it.
  const sc = scatterOf(JSON.parse(feats[0].style).source.scatter)!;
  const items = scatterItems(sc), again = scatterItems(scatterOf(JSON.parse(feats[0].style).source.scatter)!);
  assert.equal(items.length, 20000);
  assert.deepEqual(items.slice(0, 50), again.slice(0, 50), 'the same layout from the same recipe');
  const offStroke = (it: { lon: number; lat: number }) => Math.min(...Array.from({ length: 41 }, (_, k) => distanceBearing([-100 + k * 0.5, 40], [it.lon, it.lat])[0]));
  assert.ok(items.slice(0, 400).every((it) => offStroke(it) <= 151), 'within 150 km of the stroke');
  assert.ok(items.some((it) => it.lon < -97) && items.some((it) => it.lon > -83), 'all along it');
  // Over the span: none before, about half after a day, all after two.
  const layers = world.all('layer').filter((l) => l.kind === 'field');
  const blast = layers.find((l) => fieldLayerStyleOf(l.style).type === 'damage')!;
  const at = (days: number) => activeSources(world, engine, blast.id, { day: t.day + Math.floor(days), ms: Math.round((days % 1) * 86_400_000) }, compare);
  assert.equal(at(-0.5).length, 0);
  const half = at(1).length;
  assert.ok(half > 8000 && half < 12000, `about half after a day (${half})`);
  assert.equal(at(2.01).length, 20000, 'all after two days');
  // Sizes between the least and the most: a 100 kt blast reaches about a third as far as a 5 Mt one, as single strikes do.
  const one = (y: number) => planDisaster('nuclear', y).sources.find((s) => s.type === 'damage')!.source.radiusKm!;
  const radii = at(3).map((a) => a.source.radiusKm);
  assert.ok(Math.abs(Math.min(...radii) - one(100)) / one(100) < 0.02 && Math.abs(Math.max(...radii) - one(5000)) / one(5000) < 0.02, `from ${Math.min(...radii).toFixed(2)} to ${Math.max(...radii).toFixed(2)} km`);
  assert.ok(sizeFactors(sc, 0).reach < 1 && sizeFactors(sc, SIZE_STEPS - 1).reach > 1);
  // Refused: too many, nowhere; undone in one step.
  assert.throws(() => cmd.addDisasterScatter(world, { spaceId, disaster: 'nuclear', least: 1, most: 1, path, widthKm: 1, count: 1e6, spreadDays: 0, t }), /100,000/);
  assert.throws(() => cmd.addDisasterScatter(world, { spaceId, disaster: 'nuclear', least: 1, most: 1, path: [], widthKm: 1, count: 1, spreadDays: 0, t }), /not on the map/);
  world.applyDiffs(invertDiffs(r.diffs));
  assert.equal(world.all('feature').length, 0);
  assert.equal(world.get('event', r.result), undefined);
});

test('drawn as some of them when there are too many (D233): each standing for several, the total the same on the whole', async () => {
  const { World } = await import('../src/world-model/world.ts');
  const { Engine } = await import('../src/temporal-engine/engine.ts');
  const cmd = await import('../src/domain/commands.ts');
  const { fieldValueAt } = await import('../src/domain/fields.ts');
  const world = new World(), engine = new Engine(world);
  const { spaceId } = cmd.seedProject(world, 'Scatter').result;
  const t = gregorian.fromCivil({ year: 1983 });
  cmd.addDisasterScatter(world, { spaceId, disaster: 'earthquake', least: 6, most: 6, path: [[10, 45]], widthKm: 400, count: 30000, spreadDays: 0, t, seed: 3 });
  const layer = world.all('layer').find((l) => l.kind === 'field')!;
  const when = { day: t.day + 1, ms: 0 };
  const all = activeSources(world, engine, layer.id, when, compare), some = activeSources(world, engine, layer.id, when, compare, 3000);
  assert.equal(all.length, 30000);
  assert.equal(some.length, 3000);
  assert.ok(some.every((a) => a.weight === 10), 'each standing for ten');
  // The value over the area, on the whole, about the same (within a tenth).
  let a = 0, b = 0;
  for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) { const lon = 6 + i * 0.2, lat = 42 + j * 0.15; a += fieldValueAt(all, lon, lat); b += fieldValueAt(some, lon, lat); }
  assert.ok(Math.abs(a - b) / a < 0.1, `the same on the whole (${a.toFixed(0)} and ${b.toFixed(0)})`);
});

test('a disaster\'s look (D362): its wind, where it lies, a shape of its own, another shape; without one, the look before', async () => {
  const { defaultLook: lookNow, lookBefore: defaultLook } = await import('../src/domain/disasters.ts');
  // (D13005) The usual look of a new one: as before, but each part where its nature puts it, by the new ways.
  for (const id of ['nuclear', 'volcano', 'meteor', 'drought', 'earthquake'] as const) assert.deepEqual(lookNow(id), { ...defaultLook(id), ground: 'nature', ways: 4 });
  // The user's choice: no wind, but for fallout and volcanic ash; droughts, earthquakes and wildfires on land.
  assert.deepEqual(defaultLook('nuclear'), { wind: 'changing', ground: 'all', burst: 'air', rings: false, zones: false, air: false });
  assert.deepEqual(defaultLook('volcano'), { wind: 'changing', ground: 'all', stages: true });
  assert.deepEqual(defaultLook('meteor'), { wind: 'none', ground: 'all', stages: true, tsunami: false });
  assert.deepEqual(defaultLook('drought'), { wind: 'none', ground: 'land' });
  assert.deepEqual(defaultLook('earthquake'), { wind: 'none', ground: 'land', stages: true, tsunami: false });
  const of = (id: Parameters<typeof planDisaster>[0], look?: Parameters<typeof planDisaster>[3]) => planDisaster(id, DISASTERS.find((d) => d.id === id)!.size.value, 45, look).sources;
  // Without a look: as before (the examples, missile salvos, and what callers placed before).
  assert.ok(of('nuclear').every((s) => s.source.form === undefined && s.source.ground === undefined));
  // Changing: the fallout's path bends; steady: straight; none: a cloud round the place, three times as wide.
  const fallout = (wind: 'none' | 'steady' | 'changing') => of('nuclear', { wind, ground: 'land' }).find((s) => s.type === 'radiation')!.source;
  assert.equal(fallout('changing').shape, 'plume');
  assert.ok(fallout('changing').bend! > 0 && fallout('changing').form === 2);
  assert.equal(fallout('steady').bend, undefined);
  assert.equal(fallout('none').shape, 'circle');
  assert.ok(Math.abs(fallout('none').radiusKm! - 3 * of('nuclear').find((s) => s.type === 'radiation')!.source.radiusKm!) < 1e-9);
  // Land only: what lies on the ground; the fallout in the air goes over both.
  const strike = of('nuclear', { wind: 'changing', ground: 'land' });
  assert.equal(strike.find((s) => s.type === 'damage')!.source.ground, 'land');
  assert.equal(strike.find((s) => s.type === 'fire')!.source.ground, 'land');
  assert.equal(strike.find((s) => s.type === 'radiation')!.source.ground, undefined);
  assert.equal(of('drought', defaultLook('drought'))[0].source.ground, 'land', 'a drought does not go into the sea');
  assert.equal(of('wildfire', { wind: 'none', ground: 'all' }).find((s) => s.type === 'fire')!.source.windKmPerDay, 0, 'a fire without wind spreads alike every way');

  // Placed and kept; another shape in one undoable step.
  const { World } = await import('../src/world-model/world.ts');
  const cmd = await import('../src/domain/commands.ts');
  const { invertDiffs } = await import('../src/world-model/schema.ts');
  const world = new World();
  const { spaceId } = cmd.seedProject(world, 'Looks').result;
  const t = gregorian.fromCivil({ year: 2000 });
  cmd.addDisaster(world, { spaceId, disaster: 'drought', size: 500, at: [-8, 39.5], t, seed: 4, look: { wind: 'none', ground: 'land' } });
  const drought = world.all('feature')[0], stored = JSON.parse(drought.style).source;
  assert.deepEqual([stored.form, stored.ground, stored.seed], [2, 'land', 4]);
  cmd.addDisaster(world, { spaceId, disaster: 'drought', size: 500, at: [20, 39.5], t, seed: 4, look: { wind: 'gale', ground: 'land' } as never });
  assert.equal(JSON.parse(world.all('feature')[1].style).source.form, undefined, 'an unknown look: the look before');
  const r = cmd.reshapeSources(world, [drought.id], 777);
  assert.equal(r.label, 'Another shape');
  assert.equal(JSON.parse(world.get('feature', drought.id)!.style).source.seed, 777);
  world.applyDiffs(invertDiffs(r.diffs));
  assert.equal(JSON.parse(world.get('feature', drought.id)!.style).source.seed, 4, 'undone');
  assert.throws(() => cmd.reshapeSources(world, ['nothing'], 1), /no longer exists/);
  // Many with a brush: the look for each.
  cmd.addDisasterScatter(world, { spaceId, disaster: 'earthquake', least: 6, most: 7, path: [[30, 39]], widthKm: 200, count: 50, spreadDays: 0, t, seed: 2, look: { wind: 'none', ground: 'land' } });
  const quake = JSON.parse(world.all('feature').at(-1)!.style).source;
  assert.deepEqual([quake.form, quake.ground, !!quake.scatter], [2, 'land', true]);
});

test('a disaster as one thing (D363): found again, changed, moved, moved in time, shown part by part, removed; each one undoable step', async () => {
  const { World } = await import('../src/world-model/world.ts');
  const cmd = await import('../src/domain/commands.ts');
  const { Engine } = await import('../src/temporal-engine/engine.ts');
  const { invertDiffs } = await import('../src/world-model/schema.ts');
  const { sculptOf } = await import('../src/world-model/world-settings.ts');
  const { disasterThings, disasterAt, disasterStages, disasterOfFeature, disasterTagOf, spanText } = await import('../src/domain/disaster-things.ts');
  const world = new World(), engine = new Engine(world);
  const { spaceId } = cmd.seedProject(world, 'Things').result;
  const t = gregorian.fromCivil({ year: 1962, month: 10 }), day = (n: number) => ({ day: t.day + n, ms: 0 });
  const one = () => [...disasterThings(world).values()];
  const ev = cmd.addDisaster(world, { spaceId, disaster: 'nuclear', size: 1000, windDeg: 90, at: [30, 50], t, seed: 5, look: { wind: 'changing', ground: 'all' } }).result;
  // One thing: its kind, size, place, moment, its own event and its three conditions in order.
  assert.equal(one().length, 1);
  const th = one()[0];
  assert.deepEqual([th.kind, th.size, th.windDeg, th.look, th.name, th.at, th.eventId, th.ownEvent], ['nuclear', 1000, 90, { wind: 'changing', ground: 'all' }, 'Nuclear strike (1 Mt)', [30, 50], ev, true]);
  assert.equal(compare(th.t!, t), 0);
  assert.deepEqual(th.parts.map((p) => [p.part, p.type, p.name]), [[0, 'damage', 'blast'], [1, 'fire', 'firestorm'], [2, 'radiation', 'fallout']]);
  assert.equal(disasterOfFeature(world, th.parts[0].featureId)?.id, th.id);
  assert.equal(disasterTagOf('{"source":{}}'), null, 'a loose source');
  // Found on the map: under its fallout downwind a day later, at its place, not far upwind, not before it strikes.
  assert.equal(disasterAt(world, spaceId, day(1), 31.5, 50, 5, undefined, compare), th.id, 'under its fallout');
  assert.equal(disasterAt(world, spaceId, day(1), 30.01, 50, 5, undefined, compare), th.id, 'at its place');
  assert.equal(disasterAt(world, spaceId, day(1), 27, 50, 5, undefined, compare), null, 'not upwind');
  assert.equal(disasterAt(world, spaceId, day(-1), 30, 50, 5, undefined, compare), null, 'not before it strikes');
  // Its stages: it strikes, each condition at its height and gone, in order.
  const stages = disasterStages(th);
  assert.equal(stages[0].name, 'It strikes');
  assert.ok(stages.some((s) => s.name === 'Fallout gone') && stages.some((s) => s.name === 'Firestorm at its height'));
  assert.ok(stages.every((s, i) => i === 0 || s.days >= stages[i - 1].days), 'in order');
  assert.deepEqual([spanText(1 / 24), spanText(1.5), spanText(10), spanText(90), spanText(1e6)], ['1 hour', '36 hours', '10 days', '3 months', 'for good']);
  // Changed: larger, a steady wind to the south: every condition planned afresh, its shape kept, its event renamed.
  const seed = th.parts[0].source.seed;
  const ch = cmd.updateDisaster(world, th.id, { size: 5000, wind: 'steady', windDeg: 180 });
  let now = one()[0];
  assert.deepEqual([now.size, now.windDeg, now.look, now.name], [5000, 180, { wind: 'steady', ground: 'all' }, 'Nuclear strike (5 Mt)']);
  assert.equal(world.get('event', ev)!.name, 'Nuclear strike (5 Mt)');
  assert.ok(Math.abs(now.parts[0].source.radiusKm - planDisaster('nuclear', 5000).sources[0].source.radiusKm!) < 1e-9);
  assert.deepEqual([now.parts[2].source.windDeg, now.parts[2].source.bend, now.parts[2].source.seed], [180, undefined, seed]);
  world.applyDiffs(invertDiffs(ch.diffs));
  assert.equal(one()[0].size, 1000, 'undone');
  assert.equal(world.get('event', ev)!.name, 'Nuclear strike (1 Mt)');
  cmd.updateDisaster(world, th.id, { size: 1e9 });
  assert.equal(one()[0].size, 100000, 'held within its range');
  // Without wind its fallout is a cloud round it; with one again, a plume.
  cmd.updateDisaster(world, th.id, { wind: 'none' });
  assert.equal(one()[0].parts[2].source.shape, 'circle');
  cmd.updateDisaster(world, th.id, { wind: 'changing', size: 1000 });
  assert.equal(one()[0].parts[2].source.shape, 'plume');
  // Moved: all of it; where it was, nothing.
  const mv = cmd.moveDisaster(world, th.id, [10, 45]);
  assert.deepEqual(one()[0].at, [10, 45]);
  const layers = world.all('layer').filter((l) => l.kind === 'field');
  const places = layers.flatMap((l) => activeSources(world, engine, l.id, day(1), compare).map((a) => [a.lon, a.lat]));
  assert.deepEqual(places, [[10, 45], [10, 45], [10, 45]]);
  world.applyDiffs(invertDiffs(mv.diffs));
  assert.deepEqual(one()[0].at, [30, 50]);
  assert.throws(() => cmd.moveDisaster(world, th.id, [0, 99]), /not on the map/);
  // Moved in time: its own event starts then.
  cmd.retimeDisaster(world, th.id, day(10));
  assert.equal(compare(one()[0].t!, day(10)), 0);
  assert.equal(world.get('event', ev)!.start_day, t.day + 10);
  assert.equal(layers.reduce((n, l) => n + activeSources(world, engine, l.id, day(5), compare).length, 0), 0, 'nothing before its new moment');
  assert.equal(layers.reduce((n, l) => n + activeSources(world, engine, l.id, day(11), compare).length, 0), 3);
  // One condition hidden, the others shown; shown again.
  cmd.showDisasterPart(world, th.id, 2, false);
  assert.equal(layers.reduce((n, l) => n + activeSources(world, engine, l.id, day(11), compare).length, 0), 2, 'its fallout not shown');
  assert.equal(one()[0].parts[2].source.hidden, true, 'kept');
  cmd.updateDisaster(world, th.id, { size: 2000 });
  assert.equal(one()[0].parts[2].source.hidden, true, 'still hidden after a change');
  cmd.showDisasterPart(world, th.id, 2, true);
  assert.equal(one()[0].parts[2].source.hidden, undefined);
  // An impact: its crater moves, is resized and is removed with it.
  const impact = cmd.addDisaster(world, { spaceId, disaster: 'meteor', size: 500, at: [10, 50], t, look: { wind: 'none', ground: 'all' } }).result;
  const meteor = one().find((x) => x.kind === 'meteor')!;
  const crater = () => sculptOf(world.get('map_space', spaceId)).find((st) => st.id === meteor.crater);
  assert.deepEqual([crater()!.path, crater()!.radiusKm], [[[10, 50]], 5]);
  cmd.moveDisaster(world, meteor.id, [12, 51]);
  cmd.updateDisaster(world, meteor.id, { size: 1000 });
  cmd.retimeDisaster(world, meteor.id, day(3));
  assert.deepEqual([crater()!.path, crater()!.radiusKm, crater()!.from], [[[12, 51]], 10, { day: t.day + 3, ms: 0 }]);
  const rm = cmd.removeDisaster(world, meteor.id);
  assert.equal(crater(), undefined);
  assert.equal(world.get('event', impact), undefined, 'its own event goes with it');
  assert.equal(one().length, 1);
  world.applyDiffs(invertDiffs(rm.diffs));
  assert.ok(crater() && world.get('event', impact) && one().length === 2, 'undone: all of it back');
  cmd.removeDisaster(world, meteor.id);
  // In an event it shares (being recorded): the event stays when it is removed, and it strikes only within it.
  const war = cmd.createEvent(world, { name: 'The war', start: t, end: day(30) }).result;
  cmd.addDisaster(world, { spaceId, disaster: 'earthquake', size: 7, at: [35, 39], t: day(2), eventId: war, look: { wind: 'none', ground: 'land' } });
  const quake = one().find((x) => x.kind === 'earthquake')!;
  assert.deepEqual([quake.eventId, quake.ownEvent], [war, false]);
  assert.equal(compare(quake.t!, day(2)), 0);
  cmd.retimeDisaster(world, quake.id, day(20));
  assert.equal(compare(one().find((x) => x.kind === 'earthquake')!.t!, day(20)), 0);
  assert.equal(world.get('event', war)!.start_day, t.day, 'the event stays where it is');
  assert.throws(() => cmd.retimeDisaster(world, quake.id, day(40)), /only while that event lasts/);
  cmd.removeDisaster(world, quake.id);
  assert.ok(world.get('event', war), 'the shared event stays');
  // Placed the way before (no look): one thing too; a look chosen gives it the shapes of D362.
  cmd.addDisaster(world, { spaceId, disaster: 'drought', size: 300, at: [0, 20], t });
  const drought = one().find((x) => x.kind === 'drought')!;
  assert.equal(drought.look, null);
  cmd.updateDisaster(world, drought.id, { size: 400 });
  assert.equal(one().find((x) => x.kind === 'drought')!.parts[0].source.form, undefined, 'its size changed, its look kept');
  cmd.updateDisaster(world, drought.id, { ground: 'land' });
  assert.deepEqual([one().find((x) => x.kind === 'drought')!.parts[0].source.form, one().find((x) => x.kind === 'drought')!.parts[0].source.ground], [2, 'land']);
  assert.throws(() => cmd.updateDisaster(world, 'nothing', { size: 1 }), /no longer exists/);
  // Many with a brush stay loose sources.
  cmd.addDisasterScatter(world, { spaceId, disaster: 'earthquake', least: 6, most: 7, path: [[30, 39]], widthKm: 200, count: 50, spreadDays: 0, t, seed: 2 });
  assert.equal(one().filter((x) => x.kind === 'earthquake').length, 0);
});

test('disasters placed before D363 (no tags): gathered into things from their sources, their size and wind read back; tagged by the first change, the same thing after', async () => {
  const { World } = await import('../src/world-model/world.ts');
  const cmd = await import('../src/domain/commands.ts');
  const { disasterThings, disasterTagOf } = await import('../src/domain/disaster-things.ts');
  const { sculptOf } = await import('../src/world-model/world-settings.ts');
  const world = new World();
  const { spaceId } = cmd.seedProject(world, 'Old').result;
  const t = gregorian.fromCivil({ year: 1980 });
  const placed: Array<[Parameters<typeof planDisaster>[0], number, number]> = [['nuclear', 1000, 45], ['earthquake', 7.3, 90], ['volcano', 5, 120], ['flood', 7.5, 90], ['wildfire', 85, 200], ['meteor', 800, 60], ['drought', 450, 90]];
  placed.forEach(([kind, size, windDeg], i) => cmd.addDisaster(world, { spaceId, disaster: kind, size, windDeg, at: [10 * i, 40], t, seed: 3 + i }));
  // As they were kept before D363: no tags.
  const strip = () => { for (const f of world.all('feature')) { const o = JSON.parse(f.style); if (o.disaster) { delete o.disaster; world.applyDiffs([{ table: 'feature', before: f, after: { ...f, style: JSON.stringify(o) } }]); } } };
  strip();
  assert.ok(world.all('feature').every((f) => !disasterTagOf(f.style)));
  const things = [...disasterThings(world).values()];
  assert.equal(things.length, 7, 'each gathered into one thing');
  for (const [i, [kind, size, windDeg]] of placed.entries()) {
    const th = things.find((x) => x.kind === kind)!;
    assert.ok(th.id.startsWith('old:'));
    assert.ok(Math.abs(th.size - size) < 1e-6 * size + 1e-9, `${kind}: its size read back (${th.size} for ${size})`);
    assert.deepEqual([th.at, th.look, th.ownEvent, th.parts.length], [[10 * i, 40], null, true, planDisaster(kind, size).sources.length], kind);
    if (DISASTERS.find((d) => d.id === kind)!.wind) assert.equal(th.windDeg, windDeg, `${kind}: its wind read back`);
    assert.equal(th.name, planDisaster(kind, size).name);
  }
  const meteor = things.find((x) => x.kind === 'meteor')!;
  assert.equal(meteor.crater, sculptOf(world.get('map_space', spaceId))[0].id, 'its crater found');
  // The first change tags it: the same thing (the same id) by its tags from then on, in the look it had.
  const nuke = things.find((x) => x.kind === 'nuclear')!;
  cmd.moveDisaster(world, nuke.id, [3, 41]);
  const after = disasterThings(world).get(nuke.id)!;
  assert.deepEqual([after.at, after.size, after.windDeg, after.look, after.ownEvent], [[3, 41], 1000, 45, null, true]);
  assert.equal(disasterTagOf(world.get('feature', after.parts[0].featureId)!.style)?.id, nuke.id, 'tagged');
  assert.equal(after.parts[2].source.form, undefined, 'its look as it was');
  assert.equal([...disasterThings(world).values()].length, 7, 'not gathered twice');
  cmd.removeDisaster(world, meteor.id);
  assert.equal(sculptOf(world.get('map_space', spaceId)).length, 0, 'removed with its crater');
  assert.equal([...disasterThings(world).values()].length, 6);
  // Loose sources placed with the Conditions tool, and those of a brush's scatter, are not gathered.
  const layer = world.all('layer').find((l) => l.kind === 'field')!;
  cmd.addFieldSource(world, { layerId: layer.id, name: 'A fire', at: [50, 10], mode: { kind: 'change', t } });
  assert.equal([...disasterThings(world).values()].length, 6);
});

test('a nuclear strike in stages (D364): flash, fireball, shock wave, mushroom cloud and its shadow, fires, smoke, ruins, fallout; in the air or on the ground; map rings', async () => {
  const { nuclearRings } = await import('../src/domain/disasters.ts');
  const { ringAt, sourcePlace, sourceValue, lifespan, fieldSourceOf, distanceBearing } = await import('../src/domain/fields.ts');
  const SEC = 1 / 86400;
  // The rings' distances: rough published figures (a megaton in the air: windows break 16 km out; Hiroshima's 4 km).
  const air = (kt: number) => Object.fromEntries(nuclearRings(kt, 'air').map((r) => [r.key, r.km]));
  assert.ok(Math.abs(air(1000).light - 15.6) < 0.1 && Math.abs(air(1000).houses - 5.9) < 0.1 && Math.abs(air(1000).burns - 11.2) < 0.2);
  assert.ok(Math.abs(air(15).light - 3.85) < 0.1 && Math.abs(air(15).fireball - 0.21) < 0.02);
  assert.ok(Math.abs(air(50000).light - 57) < 1);
  assert.ok(nuclearRings(1000, 'ground').every((r, i) => r.km <= nuclearRings(1000, 'air')[i].km), 'a ground burst reaches less far');
  const plan = (burst: 'air' | 'ground', more: object = {}) => planDisaster('nuclear', 1000, 60, { wind: 'changing', ground: 'all', burst, rings: false, ...more });
  const p = plan('air');
  assert.deepEqual(p.sources.map((s) => s.name), ['Blast', 'Firestorm', 'Fallout', 'Smoke', 'Cloud shadow', 'Mushroom cloud', 'Shock wave', 'Fireball', 'Flash', 'Radiation in the air'], 'the three of before first, the same names');
  assert.deepEqual(p.sources.map((s) => s.type), ['damage', 'fire', 'radiation', 'smoke', 'shadow', 'cloud', 'shock', 'fireball', 'flash', 'airborne']);
  assert.equal(p.crater, null, 'an air burst leaves no crater');
  const g = plan('ground');
  assert.ok(g.crater && g.crater.radiusKm > 0.2 && g.crater.radiusKm < 0.4, 'a ground burst a crater');
  assert.ok(Math.abs(g.sources[2].source.intensity! / p.sources[2].source.intensity! - 5) < 1e-9, 'its fallout five times an air burst\'s');
  // Each in its time: the flash gone within seconds, the fireball within a minute, the shock wave out at the rings' edge.
  const src = (i: number) => fieldSourceOf({ ...p.sources[i].source, seed: 1 }, p.sources[i].type);
  assert.ok(lifespan(src(8)) < 10 * SEC, `the flash: ${(lifespan(src(8)) / SEC).toFixed(1)} s`);
  assert.ok(lifespan(src(7)) < 60 * SEC && lifespan(src(7)) > 5 * SEC, `the fireball: ${(lifespan(src(7)) / SEC).toFixed(1)} s`);
  const shock = src(6);
  assert.equal(shock.shape, 'ring');
  assert.ok(Math.abs(ringAt(shock, shock.grow).at - air(1000).light) < 1e-9, 'the shock wave at the windows-broken ring when it has spread');
  assert.ok(shock.grow > 30 * SEC && shock.grow < 60 * SEC, `in ${(shock.grow / SEC).toFixed(0)} s`);
  assert.ok(ringAt(shock, shock.grow / 4).at < ringAt(shock, shock.grow / 2).at, 'spreading out');
  const half = ringAt(shock, shock.grow / 2);
  assert.ok(sourceValue(shock, half.at, 0, shock.grow / 2) > 5 * sourceValue(shock, half.at / 2, 0, shock.grow / 2), 'a ring, not a disc');
  // The ruins spread with the shock wave; the cloud forms in minutes, drifts with the wind, its shadow beside it.
  assert.ok(src(0).grow > 0 && src(0).grow < shock.grow);
  const cloud = src(5), shadow = src(4);
  assert.ok(cloud.grow > 5 * 60 * SEC && cloud.grow < 20 * 60 * SEC && lifespan(cloud) < 1);
  const [lon1, lat1] = sourcePlace(cloud, -116, 37, 1 / 24);
  const [d, b] = distanceBearing([-116, 37], [lon1, lat1]);
  assert.ok(Math.abs(d - 25) < 0.5 && Math.abs(b - Math.PI / 3) < 0.01, `an hour on, 25 km downwind (${d.toFixed(1)} km)`);
  assert.ok(shadow.shift && shadow.shift[0] > 0 && shadow.shift[1] < 0, 'its shadow to the south-east');
  assert.deepEqual(sourcePlace(src(0), -116, 37, 1), [-116, 37], 'what does not drift stays');
  // Without wind the cloud stays; as map rings, only the fallout and smoke are shown.
  assert.equal(plan('air', { wind: 'none' }).sources[5].source.drift, undefined);
  assert.deepEqual(plan('air', { rings: true }).sources.map((s) => !!s.source.hidden), [true, true, false, false, true, true, true, true, true, true]);
  // Without a burst: the strike of D362, three conditions.
  assert.equal(planDisaster('nuclear', 1000, 60, { wind: 'changing', ground: 'all' }).sources.length, 3);

  // Placed, changed: a strike of D362 given a burst takes its stages; air to ground and back makes and takes its crater.
  const { World } = await import('../src/world-model/world.ts');
  const cmd = await import('../src/domain/commands.ts');
  const { invertDiffs } = await import('../src/world-model/schema.ts');
  const { sculptOf } = await import('../src/world-model/world-settings.ts');
  const { disasterThings, disasterStages, spanText, disasterAt } = await import('../src/domain/disaster-things.ts');
  const world = new World();
  const { spaceId } = cmd.seedProject(world, 'Strikes').result;
  const t = gregorian.fromCivil({ year: 1983, month: 9, day: 26 });
  cmd.addDisaster(world, { spaceId, disaster: 'nuclear', size: 1000, windDeg: 60, at: [-116, 37], t, seed: 5, look: { wind: 'changing', ground: 'all' } });
  const th = () => [...disasterThings(world).values()][0];
  assert.equal(th().parts.length, 3);
  const up = cmd.updateDisaster(world, th().id, { burst: 'ground' });
  assert.equal(th().parts.length, 10, 'its stages added');
  assert.deepEqual(th().look, { wind: 'changing', ground: 'all', burst: 'ground', rings: false });
  assert.ok(th().parts.every((x) => x.source.seed === 5), 'in its shape');
  assert.equal(sculptOf(world.get('map_space', spaceId)).length, 1, 'its crater');
  assert.equal(sculptOf(world.get('map_space', spaceId))[0].id, th().crater);
  assert.ok(world.all('layer').filter((l) => l.kind === 'field').length === 10, 'a layer for each kind');
  cmd.updateDisaster(world, th().id, { burst: 'air' });
  assert.deepEqual([th().parts.length, sculptOf(world.get('map_space', spaceId)).length, th().crater], [10, 0, null], 'its crater gone with the ground burst');
  cmd.updateDisaster(world, th().id, { rings: true });
  assert.deepEqual(th().parts.map((x) => !!x.source.hidden), [true, true, false, false, true, true, true, true, true, true]);
  // (Found by a click within its outer ring, drawn as rings.)
  assert.equal(disasterAt(world, spaceId, { day: t.day + 2, ms: 0 }, -116, 37.12, 1, undefined, compare), th().id);
  cmd.updateDisaster(world, th().id, { rings: false, size: 50000 });
  assert.ok(th().parts.every((x) => !x.source.hidden || x.type === 'airborne'), 'shown again (but the radiation in the air, not chosen)');
  assert.equal(th().name, 'Nuclear strike (50 Mt)');
  // Its stages: the flash, fireball, shock wave and cloud first, in seconds and minutes.
  const stages = disasterStages(th());
  const names = stages.map((s) => s.name);
  for (const n of ['It strikes', 'Flash', 'Fireball', 'Shock wave', 'Mushroom cloud', 'Firestorm at its height', 'Fallout gone']) assert.ok(names.includes(n), `${n} (${names.join(', ')})`);
  assert.ok(names.indexOf('Flash') < names.indexOf('Fireball') && names.indexOf('Fireball') < names.indexOf('Shock wave') && names.indexOf('Shock wave') < names.indexOf('Mushroom cloud'));
  assert.ok(!names.includes('Cloud shadow'), 'the shadow goes with its cloud');
  assert.deepEqual([spanText(0.4 * SEC), spanText(20 * SEC), spanText(600 * SEC)], ['0.4 seconds', '20 seconds', '10 minutes']);
  // Undone in one step each, back to the three of before.
  const r = cmd.updateDisaster(world, th().id, { size: 100 });
  world.applyDiffs(invertDiffs(r.diffs));
  assert.equal(th().size, 50000);
});

test('radiation (D365): an accident released over days in tongues that stay for decades; patchy fallout; danger zones; radiation in the air only when chosen', async () => {
  const { dangerZones, lookBefore: defaultLook } = await import('../src/domain/disasters.ts');
  const { fieldSourceOf, lifespan, sourceValue, sourceReach, plumeLength, strengthAt } = await import('../src/domain/fields.ts');
  assert.deepEqual(defaultLook('accident'), { wind: 'changing', ground: 'all', zones: true, air: false }, 'zones unless chosen; the air only when chosen');
  const look = defaultLook('accident'), plan = planDisaster('accident', 5200, 300, look);
  assert.equal(plan.name, 'Nuclear accident (5.2 thousand PBq)');
  assert.deepEqual(plan.sources.map((s) => s.name), ['Fallout', 'Contamination', 'Contamination, second wind', 'Contamination, third wind', 'Radiation in the air']);
  const src = (i: number) => fieldSourceOf({ ...plan.sources[i].source, seed: 3 }, plan.sources[i].type);
  // Released over ten days; fallout gone in months, contamination for decades.
  assert.ok(src(0).hold === 10 && lifespan(src(0)) < 120, `fallout ${lifespan(src(0)).toFixed(0)} days`);
  assert.ok(strengthAt(src(1), 30 * 365.25) > 0.4, 'contamination after thirty years: about half');
  // Three tongues, each its own way, reaching no farther than they fell.
  assert.deepEqual([src(1).windDeg, src(2).windDeg, src(3).windDeg], [300, 55, 175]);
  assert.equal(plumeLength(src(1), 3650), 280, 'it stays where it fell');
  assert.ok(sourceReach(src(1), 3650) < 600);
  assert.ok(src(1).patchy === 1 && src(1).widen! < 0.2, 'patchy and narrow');
  // Patchy: along a tongue, hot spots and gaps.
  const along = Array.from({ length: 40 }, (_, i) => sourceValue(src(1), 20 + i * 6, (300 * Math.PI) / 180, 20));
  assert.ok(Math.max(...along) > 3 * Math.min(...along.slice(0, 30)), `hot spots and gaps (${Math.min(...along).toFixed(1)} to ${Math.max(...along).toFixed(1)})`);
  // The radiation in the air: hidden unless chosen.
  assert.equal(src(4).hidden, true);
  assert.equal(planDisaster('accident', 5200, 300, { ...look, air: true }).sources[4].source.hidden, undefined);
  assert.equal(planDisaster('nuclear', 1000, 60, { wind: 'changing', ground: 'all', burst: 'ground', rings: true, air: true }).sources[9].source.hidden, undefined, 'shown with the rings too');
  // A strike's fallout patchy too.
  assert.equal(planDisaster('nuclear', 1000, 60, defaultLook('nuclear')).sources[2].source.patchy, 0.7);
  // Danger zones: Chernobyl's 10 and 30 km for fifty years; a strike's from its rings.
  assert.deepEqual(dangerZones('accident', 5200, look), { closed: 10, nogo: 30, years: 50 });
  const z = dangerZones('nuclear', 1000, { wind: 'none', ground: 'all', burst: 'ground' })!;
  assert.ok(z.nogo > z.closed && z.years === 10);
  assert.equal(dangerZones('drought', 100, null), null);

  // Placed and changed: zones off and on, the air shown and hidden; chosen within its zones.
  const { World } = await import('../src/world-model/world.ts');
  const cmd = await import('../src/domain/commands.ts');
  const { disasterThings, disasterAt } = await import('../src/domain/disaster-things.ts');
  const world = new World();
  const { spaceId } = cmd.seedProject(world, 'Accident').result;
  const t = gregorian.fromCivil({ year: 1986, month: 4, day: 26 });
  cmd.addDisaster(world, { spaceId, disaster: 'accident', size: 5200, windDeg: 300, at: [30.1, 51.39], t, seed: 86, look });
  const th = () => [...disasterThings(world).values()][0];
  assert.deepEqual([th().kind, th().parts.length, th().look], ['accident', 5, look]);
  const later = (days: number) => ({ day: t.day + days, ms: 0 });
  assert.equal(disasterAt(world, spaceId, later(3650), 30.1, 51.6, 1, undefined, compare), th().id, 'within its no-go zone, ten years on');
  assert.equal(disasterAt(world, spaceId, later(3650), 30.1, 50.6, 1, undefined, compare), null, 'not outside it');
  cmd.updateDisaster(world, th().id, { air: true });
  assert.equal(th().parts[4].source.hidden, undefined, 'its air shown');
  cmd.showDisasterPart(world, th().id, 0, false);
  cmd.updateDisaster(world, th().id, { air: false, zones: false });
  assert.deepEqual([th().parts[4].source.hidden, th().parts[0].source.hidden, th().look?.zones], [true, true, false], 'the air hidden again; the fallout the user hid stays hidden');
  // A strike of D364 given the air: its tenth condition added.
  cmd.addDisaster(world, { spaceId, disaster: 'nuclear', size: 1000, windDeg: 60, at: [10, 50], t, look: { wind: 'changing', ground: 'all', burst: 'air', rings: false } });
  const strike = () => [...disasterThings(world).values()].find((x) => x.kind === 'nuclear')!;
  assert.equal(strike().parts.length, 10);
  cmd.updateDisaster(world, strike().id, { air: true, zones: true });
  assert.ok(strike().parts.some((p) => p.type === 'airborne' && !p.source.hidden) && strike().look?.zones === true);
});

test('earthquakes and waves (D366): a fault, shaking along it, seismic waves, aftershocks; a tsunami at sea when chosen; an impact\'s shock wave and the wave round the world', async () => {
  const { faultLength, aftershocks, defaultLook } = await import('../src/domain/disasters.ts');
  const { fieldSourceOf, sourceValue, ringAt, ringValue, sourceReach, lifespan } = await import('../src/domain/fields.ts');
  const SEC = 1 / 86400, H = 1 / 24;
  // A fault as long as its magnitude makes it (rough): 7 about 50 km, 9 about 750.
  assert.ok(Math.abs(faultLength(7) - 49) < 2 && faultLength(9) > 600 && faultLength(9) < 900);
  const look = defaultLook('earthquake'), p = planDisaster('earthquake', 7.8, 60, look);
  assert.deepEqual(p.sources.map((s) => s.name), ['Destruction', 'Shaking', 'Seismic waves', 'Tsunami']);
  const src = (i: number) => fieldSourceOf({ ...p.sources[i].source, seed: 4 }, p.sources[i].type);
  // Along the fault: the shaking reaches as far at its ends as across its middle; less far off its ends.
  const sh = src(1), atEnd = faultLength(7.8) / 2, bear = (60 * Math.PI) / 180;
  assert.equal(sh.shape, 'line');
  const v = (d: number, b: number) => sourceValue({ ...sh, noise: 0 }, d, b, 0.1);
  assert.ok(v(atEnd, bear) > 0.9 * v(0, 0), 'as strong at its end as at its middle');
  assert.ok(v(atEnd + 100, bear) > v(100, bear + Math.PI / 2), 'farther along the fault than across it');
  assert.ok(sourceReach(sh, 0.1) >= atEnd + sh.radiusKm, 'its reach takes in the fault');
  assert.equal(src(0).ground, 'land', 'the ruins and the shaking on land unless chosen');
  assert.ok(lifespan(sh) < 2 && lifespan(src(0)) > 365, 'the shaking gone within days, the ruins for years');
  // Seismic waves out in minutes; a tsunami at sea, its crests at about 720 km an hour, hidden unless chosen.
  assert.ok(src(2).grow < 15 * 60 * SEC);
  const ts = src(3);
  assert.deepEqual([ts.hidden, ts.ground, ts.crests, ts.even], [true, 'sea', 3, true]);
  assert.equal(planDisaster('earthquake', 7.8, 60, { ...look, tsunami: true }).sources[3].source.hidden, undefined);
  const g = ringAt(ts, 2 * H);
  assert.ok(Math.abs(g.at - 1440) < 1e-6, `two hours on, 1,440 km out (${g.at})`);
  assert.ok(ringValue(ts, g, g.at - g.spacing) > 0.5 && ringValue(ts, g, g.at - g.spacing / 2) < 0.3, 'crests one behind another');
  // Aftershocks: more for a larger quake, most in the first days, along the fault; the same from the same seed.
  const a = aftershocks(7.8, 4), big = aftershocks(9, 4);
  assert.ok(big.length > a.length && a.length >= 10);
  assert.deepEqual(a, aftershocks(7.8, 4));
  assert.ok(a.filter((x) => x.days < 10).length > a.length / 2, 'most in the first ten days');
  assert.ok(a.every((x) => Math.abs(x.along) <= 1.1 * faultLength(7.8) / 2 + 1e-9 && x.magnitude < 7.8));
  // An impact: its shock wave; from a kilometre across, the wave round the world, reaching the far side in about 18 hours.
  const m = planDisaster('meteor', 1500, 90, defaultLook('meteor'));
  assert.deepEqual(m.sources.map((s) => s.name), ['Blast', 'Fires', 'Dust', 'Shock wave', 'Tsunami', 'Wave round the world']);
  assert.equal(planDisaster('meteor', 500, 90, defaultLook('meteor')).sources.length, 5, 'a small one: no wave round the world');
  const ww = fieldSourceOf({ ...m.sources[5].source, seed: 1 }, 'shock');
  assert.ok(Math.abs(ringAt(ww, 18.2 * H).at - 20000) < 1 && Math.abs(ringAt(ww, 9.1 * H).at - 10000) < 1, 'to the far side of the planet');
  assert.equal(planDisaster('volcano', 7, 90, defaultLook('volcano')).sources.at(-1)!.name, 'Wave round the world', 'a great eruption too');
  assert.equal(planDisaster('volcano', 4, 90, defaultLook('volcano')).sources.length, 6, 'a smaller one: no wave round the world (D367: its cloud, shadow and ash on the ground)');
  // Placed the way before (no stages): given them later, its destruction drawn along the fault; a tsunami chosen.
  const { World } = await import('../src/world-model/world.ts');
  const cmd = await import('../src/domain/commands.ts');
  const { disasterThings, disasterStages } = await import('../src/domain/disaster-things.ts');
  const world = new World();
  const { spaceId } = cmd.seedProject(world, 'Quakes').result;
  const t = gregorian.fromCivil({ year: 2023, month: 2, day: 6 });
  cmd.addDisaster(world, { spaceId, disaster: 'earthquake', size: 7.8, windDeg: 60, at: [37, 37.3], t, look: { wind: 'none', ground: 'land' } });
  const th = () => [...disasterThings(world).values()][0];
  assert.equal(th().parts.length, 1);
  cmd.updateDisaster(world, th().id, { stages: true });
  assert.deepEqual([th().parts.length, th().parts[0].source.shape, th().look?.stages], [4, 'line', true]);
  cmd.updateDisaster(world, th().id, { tsunami: true });
  assert.equal(th().parts[3].source.hidden, undefined, 'its tsunami shown');
  const names = disasterStages(th()).map((s) => s.name);
  for (const n of ['Shaking', 'Seismic waves', 'Tsunami', 'Destruction gone']) assert.ok(names.includes(n), `${n} (${names.join(', ')})`);
  cmd.updateDisaster(world, th().id, { windDeg: 150 });
  assert.equal(th().parts[1].source.windDeg, 150, 'its fault turned');
});

test('the others brought level (D367): an eruption\'s cloud and ash on the ground, a wildfire\'s burnt land, a flood stopping along the lie of the land; famous disasters to start from', async () => {
  const { defaultLook, DISASTER_PRESETS, DISASTERS: all } = await import('../src/domain/disasters.ts');
  const { fieldSourceOf, lifespan } = await import('../src/domain/fields.ts');
  const v = planDisaster('volcano', 5, 70, defaultLook('volcano'));
  assert.deepEqual(v.sources.map((s) => s.name), ['Lava', 'Ash', 'Pyroclastic flows', 'Ash on the ground', 'Cloud shadow', 'Eruption cloud']);
  const ash = fieldSourceOf({ ...v.sources[3].source, seed: 1 }, 'smoke');
  assert.ok(lifespan(ash) > 365 && ash.patchy && ash.most, 'ash on the ground for months, patchy, where it fell');
  assert.ok(v.sources[5].source.drift && !planDisaster('volcano', 5, 70, { ...defaultLook('volcano'), wind: 'none' }).sources[5].source.drift, 'the cloud drifts with the wind; without wind, stays');
  const w = planDisaster('wildfire', 80, 90, defaultLook('wildfire'));
  assert.deepEqual(w.sources.map((s) => [s.name, s.type]), [['Fire', 'fire'], ['Smoke', 'smoke'], ['Burnt land', 'damage']]);
  assert.equal(w.sources[2].source.spread, 'fire', 'burnt where the fire spread');
  assert.ok(lifespan(fieldSourceOf({ ...w.sources[2].source, seed: 1 }, 'damage')) > 365 * 2, 'for years');
  assert.equal(planDisaster('flood', 5, 90, defaultLook('flood')).sources[0].source.slope, true);
  assert.equal(planDisaster('flood', 5, 90).sources[0].source.slope, undefined, 'placed the way before: as before');
  // The flood: its water stops along the land, not on the circle of its reach (a flat land: no water at the reach).
  const { spreadRaster } = await import('../src/domain/spread.ts');
  const flat = { width: 720, height: 360, step: 1, data: new Int16Array(720 * 360).fill(10) } as never;
  const src = (slope: boolean) => fieldSourceOf({ shape: 'spread', spread: 'flood', radiusKm: 300, intensity: 5, ...(slope ? { slope: true } : {}) }, 'flood');
  const edgeWet = (slope: boolean) => { const g = spreadRaster('flood', src(slope), [10, 10], flat, 'flat', 6371); let wet = 0; for (let j = 0; j < g.height; j++) for (let i = 0; i < g.width; i++) { const k = j * g.width + i, u = Math.hypot(i - g.width / 2, j - g.height / 2) / (g.width / 2); if (u > 0.75 && u < 0.98 && g.data[2 * k] <= 5 - 1e-6 && 5 - g.data[2 * k + 1] > 0.5) wet++; } return wet; };
  assert.ok(edgeWet(false) > 0, 'before: deep water out to near its reach on flat land');
  assert.equal(edgeWet(true), 0, 'now: its surface slopes down, it thins out before its reach');
  // Famous disasters: each of a kind there is, its size within its range, its place on the Earth and a date.
  assert.ok(DISASTER_PRESETS.length >= 15);
  for (const p of DISASTER_PRESETS) {
    const t = all.find((d) => d.id === p.kind)!;
    assert.ok(p.size >= t.size.min && p.size <= t.size.max, p.name);
    assert.ok(Math.abs(p.at[1]) <= 90 && Math.abs(p.at[0]) <= 180 && p.when.month >= 1 && p.when.month <= 12, p.name);
    assert.ok(planDisaster(p.kind, p.size, p.windDeg, { ...defaultLook(p.kind), ...p.look }).sources.length > 0, p.name);
  }
  assert.deepEqual(['hiroshima', 'chernobyl', 'tohoku', 'krakatoa'].map((id) => DISASTER_PRESETS.find((p) => p.id === id)!.kind), ['nuclear', 'accident', 'earthquake', 'volcano']);
});
