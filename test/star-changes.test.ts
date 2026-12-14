// Changing borders over time: the tools that write history (wave, retreat, war front, cession,
// split, merger, change of reach), accepting and re-running them, the date of one star inside an
// event, how a change looks while it happens, and the border on its way between two shapes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { ProjectRegistry } from '../src/server/projects.ts';
import * as cmd from '../src/domain/commands.ts';
import { borderSettings, eventChangeLook, parseChangeLook, lookWith, easeChange, DEFAULT_CHANGE } from '../src/star-borders/settings.ts';
import { borderScene } from '../src/star-borders/scene.ts';
import { borderFrame } from '../src/star-borders/motion.ts';
import { buildPlan, parseRecipe, planClaims, storedAt, sideOfLine, starDistances, NEW_POWER, type Recipe, type ChangePlan } from '../src/star-borders/plan.ts';
import { starScene } from '../src/world-model/stars.ts';
import { gregorian, NEG_INF, add, compare, type Instant } from '../src/core-time/index.ts';
import { planeToLonLat } from '../src/world-model/star-map.ts';
import { lonLatToVec, type Vec3 } from '../src/geo-kernel/vec.ts';

const Y = (y: number) => gregorian.fromCivil({ year: y });
const years = (a: Instant, b: Instant) => (b.day - a.day) / 365.25;
const near = (got: number, want: number, slack: number, what: string) => assert.ok(Math.abs(got - want) <= slack, `${what}: ${got} is not within ${slack} of ${want}`);

/**
 * A star map made by hand. Sol Union (A) holds Hearth and Anvil at the centre; Vegan League (B)
 * holds four stars to the east; three stars are nobody's.
 */
function setup() {
  const world = new World();
  cmd.seedProject(world, 'Changes');
  const spaceId = cmd.createStarMap(world, 'The Reach').result;
  const layerId = world.all('layer').find((l) => l.space_id === spaceId)!.id;
  const engine = new Engine(world);
  const ids = cmd.addStars(world, spaceId, [
    { x: 0, y: 0, name: 'Hearth' }, { x: 3, y: 0, name: 'Anvil' },
    { x: 6, y: 0, name: 'Near' }, { x: 10, y: 0, name: 'Middle' }, { x: 0, y: 15, name: 'North' },
    { x: 8, y: 3, name: 'Vigil' }, { x: 12, y: 3, name: 'Tarn' }, { x: 16, y: 3, name: 'Crest' }, { x: 10, y: 12, name: 'Outlier' },
    { x: 30, y: 0, name: 'Far' },
  ]).result;
  const [hearth, anvil, nearStar, middle, north, vigil, tarn, crest, outlier, far] = ids;
  const A = cmd.createEntity(world, { type_id: 'polity', name: 'Sol Union', color: '#3f8fe0' }).result;
  const B = cmd.createEntity(world, { type_id: 'polity', name: 'Vegan League', color: '#e0603f' }).result;
  cmd.claimStars(world, engine, { spaceId, layerId, starIds: [hearth, anvil], value: A, mode: { kind: 'correct', t: NEG_INF } });
  cmd.claimStars(world, engine, { spaceId, layerId, starIds: [vigil, tarn, crest, outlier], value: B, mode: { kind: 'correct', t: NEG_INF } });
  const base = { layerId, start: storedAt(Y(2300)) };
  const plan = (recipe: Recipe, replaces: string | null = null) => buildPlan(world, engine, spaceId, recipe, replaces);
  const accept = (p: ChangePlan, replaces: string | null = null) => cmd.applyPlan(world, spaceId, p, replaces);
  const owner = (id: string, t: Instant) => engine.claimOf(layerId, id, t).owner;
  const name = (id: string) => world.get('star', id)!.name;
  const wave = (o: Partial<Extract<Recipe, { kind: 'wave' }>> = {}): Recipe => ({ kind: 'wave', ...base, power: A, origin: hearth, range: 16, timing: 'speed', speed: 1, end: null, via: 'space', onlyFree: true, ...o });
  return { world, engine, spaceId, layerId, hearth, anvil, nearStar, middle, north, vigil, tarn, crest, outlier, far, A, B, base, plan, accept, owner, name, wave };
}

test('a wave takes the stars round a starting star nearest first, each on its own date, as one event', () => {
  const s = setup();
  const p = s.plan(s.wave());
  assert.equal(p.problem, '');
  assert.equal(p.name, 'Sol Union expands from Hearth');
  assert.deepEqual(p.order.map((o) => s.name(o.star)), ['Near', 'Middle', 'North'], 'nearest first; stars somebody holds are left alone');
  // The clock starts at the edge of what it already holds (Anvil, 3 light-years out), at 1 light-year a year.
  near(years(Y(2300), p.order[0].at), 3, 0.01, 'Near falls');
  near(years(Y(2300), p.order[1].at), 7, 0.01, 'Middle falls');
  near(years(Y(2300), p.order[2].at), 12, 0.01, 'North falls');
  assert.equal(compare(p.end!, p.order[2].at), 0, 'the event ends when the last star falls');
  assert.equal(s.world.all('event').length, 1, 'looking at a plan writes nothing');

  const before = JSON.stringify([s.world.all('event'), s.world.all('effect'), s.world.all('entity')]);
  const done = s.accept(p);
  assert.equal(done.label, 'Sol Union expands from Hearth');
  const ev = s.world.get('event', done.result.eventId)!;
  assert.equal(s.world.all('event').length, 2, 'one event, however many stars');
  assert.equal(s.world.all('effect').filter((f) => f.event_id === ev.id).length, 3, 'one dated change for each moment');
  assert.equal(s.owner(s.nearStar, Y(2302)), null);
  assert.equal(s.owner(s.nearStar, Y(2304)), s.A);
  assert.equal(s.owner(s.middle, Y(2306)), null);
  assert.equal(s.owner(s.north, Y(2313)), s.A);
  assert.equal(s.owner(s.vigil, Y(2400)), s.B);
  assert.deepEqual(parseRecipe(ev.fields), p.recipe, 'the event remembers the settings it was made with');
  assert.deepEqual(eventChangeLook(ev).ease, 'linear');
  assert.equal(s.engine.conflicts.length, 0);

  s.world.applyDiffs(invertDiffs(done.diffs));
  assert.equal(JSON.stringify([s.world.all('event'), s.world.all('effect'), s.world.all('entity')]), before, 'one undo takes the whole event away');
});

test('a wave can take stars from others, finish by a date, or keep to the lanes', () => {
  const s = setup();
  const all = s.plan(s.wave({ onlyFree: false }));
  assert.deepEqual(all.order.map((o) => s.name(o.star)), ['Near', 'Vigil', 'Middle', 'Tarn', 'North', 'Outlier'], 'Crest, beyond 16 light-years, is not reached');
  assert.equal(all.type, 'conquest');

  const by = s.plan(s.wave({ timing: 'end', end: storedAt(Y(2324)) }));
  assert.equal(compare(by.end!, Y(2324)), 0);
  assert.equal(compare(by.order[2].at, Y(2324)), 0, 'the furthest star falls on the closing date');
  near(years(Y(2300), by.order[0].at), 24 * 3 / 12, 0.01, 'the others in proportion to their distance');

  assert.match(s.plan(s.wave({ via: 'lanes' })).problem, /No routes lead away from Hearth/);
  cmd.toggleStarLane(s.world, s.spaceId, s.hearth, s.nearStar);
  cmd.toggleStarLane(s.world, s.spaceId, s.nearStar, s.middle);
  const lanes = s.plan(s.wave({ via: 'lanes' }));
  assert.deepEqual(lanes.order.map((o) => s.name(o.star)), ['Near', 'Middle'], 'North has no lane, so the wave never gets there');
  const d = starDistances(starScene(s.world, s.spaceId).stars, [starScene(s.world, s.spaceId).byId.get(s.hearth)!], 'lanes', [[s.hearth, s.nearStar], [s.nearStar, s.middle]]);
  assert.equal(d.get(s.middle), 10);
  assert.equal(d.has(s.north), false);
  // Only routes open on the day the wave sets out are followed.
  const later = cmd.addRoute(s.world, s.spaceId, { type: 'patrol', stops: [{ star: s.hearth }, { star: s.north }], opens: Y(2400) }).result;
  assert.deepEqual(s.plan(s.wave({ via: 'lanes' })).order.map((o) => s.name(o.star)), ['Near', 'Middle'], 'a route that opens later is not there yet');
  cmd.updateRoute(s.world, later, { opens: null });
  assert.deepEqual(s.plan(s.wave({ via: 'lanes' })).order.map((o) => s.name(o.star)), ['Near', 'Middle', 'North'], 'any kind of route counts once it is open');

  assert.match(s.plan(s.wave({ origin: '' })).problem, /Click the star/);
  assert.match(s.plan(s.wave({ range: 4 })).problem, /No unclaimed stars within 4 light-years/);
  assert.match(s.plan(s.wave({ speed: 0 })).problem, /speed above zero/);
  assert.throws(() => s.accept(s.plan(s.wave({ range: 4 }))), /No unclaimed stars/);
  cmd.setPowerBorder(s.world, s.layerId, s.A, { locked: true });
  assert.match(s.plan(s.wave()).problem, /locked/i);
});

test('a retreat lets go of the furthest stars first and keeps those near the star it falls back to', () => {
  const s = setup();
  s.accept(s.plan(s.wave({ start: storedAt(Y(2200)) })));
  const p = s.plan({ kind: 'retreat', ...s.base, power: s.A, towards: s.hearth, keep: 4, end: storedAt(Y(2320)), via: 'space', giveTo: null });
  assert.equal(p.problem, '');
  assert.equal(p.name, 'Sol Union falls back to Hearth');
  assert.deepEqual(p.order.map((o) => s.name(o.star)), ['North', 'Middle', 'Near']);
  assert.ok(p.order.every((o) => o.value === null));
  assert.ok(compare(p.order[0].at, Y(2300)) > 0, 'nothing is let go before the retreat has begun');
  assert.equal(compare(p.order[2].at, Y(2320)), 0, 'the nearest goes on the closing date');
  s.accept(p);
  assert.equal(s.owner(s.north, Y(2321)), null);
  assert.equal(s.owner(s.anvil, Y(2321)), s.A, 'within 4 light-years: kept');
  const handed = s.plan({ kind: 'retreat', ...s.base, start: storedAt(Y(2250)), power: s.A, towards: s.hearth, keep: 4, end: storedAt(Y(2260)), via: 'space', giveTo: s.B });
  assert.ok(handed.order.every((o) => o.value === s.B), 'the stars it leaves can go to another power');
});

test('a war front takes stars in the order the arrow reaches them, at once or as occupied until the peace', () => {
  const s = setup();
  const front = (o: Partial<Extract<Recipe, { kind: 'front' }>> = {}): Recipe => ({ kind: 'front', ...s.base, start: storedAt(Y(2400)), end: storedAt(Y(2412)), attacker: s.A, defender: s.B, arrows: [[5, 3, 17, 3]], via: 'space', width: 0, occupy: false, ...o });
  const p = s.plan(front());
  assert.equal(p.name, 'Sol Union advances on Vegan League');
  assert.equal(p.type, 'war');
  assert.deepEqual(p.order.map((o) => s.name(o.star)), ['Vigil', 'Outlier', 'Tarn', 'Crest']);
  near(years(Y(2400), p.order[0].at), 3, 0.01, 'Vigil, a quarter of the way along');
  near(years(Y(2400), p.order[3].at), 11, 0.01, 'Crest, eleven twelfths along');
  assert.equal(p.look.style, 'front');
  near(p.look.heading!, 0, 1e-9, 'the line sweeps the way the arrow points');
  assert.deepEqual(s.plan(front({ width: 6 })).order.map((o) => s.name(o.star)), ['Vigil', 'Tarn', 'Crest'], 'a narrow front passes Outlier by');
  assert.match(s.plan(front({ arrows: [] })).problem, /Drag an arrow/);
  assert.match(s.plan(front({ arrows: [[-20, -20, -10, -20]] })).problem, /passes no stars/);
  assert.match(s.plan(front({ end: storedAt(Y(2400)) })).problem, /must be after/);

  const occ = s.plan(front({ occupy: true }));
  const war = s.accept(occ).result.eventId;
  const mid = s.engine.claimOf(s.layerId, s.vigil, Y(2405));
  assert.deepEqual([mid.owner, mid.occupier], [s.B, s.A], 'during the war: still theirs, under occupation');
  assert.equal(s.engine.claimOf(s.layerId, s.crest, Y(2405)).occupier, null, 'the front has not got that far');
  const after = s.engine.claimOf(s.layerId, s.vigil, Y(2413));
  assert.deepEqual([after.owner, after.occupier], [s.A, null], 'at the peace it changes owner and the occupation ends');
  assert.equal(s.world.all('event').filter((e) => e.id === war).length, 1);
  const ev = s.world.get('event', war)!;
  assert.equal(gregorian.toCivil({ day: ev.end_day!, ms: 0 }).year, 2412);
});

test('a cession hands over the stars on one side of a line; a split founds a power; a merger unites two', () => {
  const s = setup();
  const line: Array<[number, number]> = [[9, -10], [9, 20]];
  const side = (v: 1 | -1) => s.plan({ kind: 'cession', ...s.base, line, from: s.B, to: s.A, side: v });
  const one = side(1), other = side(-1);
  const names = (p: ChangePlan) => p.order.map((o) => s.name(o.star)).sort();
  assert.deepEqual([names(one), names(other)].sort((a, b) => a.length - b.length), [['Vigil'], ['Crest', 'Outlier', 'Tarn']], 'each star is on exactly one side');
  assert.notEqual(sideOfLine(line, 8, 3), sideOfLine(line, 12, 3));
  assert.equal(one.name, 'Vegan League cedes stars to Sol Union');
  assert.equal(one.end, null, 'it happens on one day');

  const split = s.plan({ kind: 'split', ...s.base, from: s.B, stars: [s.crest, s.outlier, s.hearth], into: null, name: 'Crest Republic', color: '#22aa66' });
  assert.equal(split.problem, '');
  assert.deepEqual(split.newPower, { name: 'Crest Republic', color: '#22aa66' });
  assert.deepEqual(split.order.map((o) => [s.name(o.star), o.value]).sort(), [['Crest', NEW_POWER], ['Outlier', NEW_POWER]], 'Hearth is not Vegan League\'s to lose');
  // Before accepting, the map can already show it.
  const preview = borderScene(s.world, s.engine, s.spaceId, s.layerId, Y(2301), { plan: { plan: split, replaces: null } })!;
  assert.ok(preview.powerById.get(NEW_POWER), 'the new power has territory in the preview');
  assert.equal(planClaims(s.engine.claimState(s.layerId, Y(2299)), split, Y(2299)).stars.get(s.crest)?.owner, s.B, 'and not before its date');
  assert.equal(s.world.all('entity').filter((e) => e.name === 'Crest Republic').length, 0, 'and nothing is made until it is accepted');
  assert.match(s.plan({ kind: 'split', ...s.base, from: s.B, stars: [s.crest], into: null, name: ' ', color: '#fff' }).problem, /name/i);
  const made = s.accept(split);
  const republic = s.world.get('entity', made.result.powerId!)!;
  assert.equal(republic.name, 'Crest Republic');
  assert.equal(s.owner(s.crest, Y(2301)), republic.id);
  assert.equal(s.owner(s.crest, Y(2299)), s.B);
  const again = parseRecipe(s.world.get('event', made.result.eventId)!.fields)!;
  assert.equal(again.kind === 'split' && again.into, republic.id, 'a re-run gives the stars to the power that was founded, and founds no second one');

  const merge = s.plan({ kind: 'merge', ...s.base, start: storedAt(Y(2350)), a: s.A, b: s.B, into: 'new', name: 'Commonwealth', color: '#888888' });
  assert.equal(merge.name, 'Sol Union and Vegan League unite as Commonwealth');
  assert.equal(merge.order.length, 4, 'every star either of them holds');
  const cw = s.accept(merge).result.powerId!;
  assert.deepEqual([s.owner(s.hearth, Y(2351)), s.owner(s.vigil, Y(2351)), s.owner(s.crest, Y(2351))], [cw, cw, republic.id]);
  const join = s.plan({ kind: 'merge', ...s.base, start: storedAt(Y(2340)), a: s.A, b: s.B, into: 'a', name: '', color: '' });
  assert.equal(join.name, 'Vegan League joins Sol Union');
  assert.deepEqual(join.order.map((o) => s.name(o.star)).sort(), ['Tarn', 'Vigil']);
  assert.match(s.plan({ kind: 'merge', ...s.base, a: s.A, b: s.A, into: 'a', name: '', color: '' }).problem, /two/i);
});

test('a change of reach swells or shrinks a border from a date, with no star changing hands', () => {
  const s = setup();
  const p = s.plan({ kind: 'reach', ...s.base, power: s.A, reach: 8 });
  assert.equal(p.name, 'The reach of Sol Union changes');
  assert.equal(p.order.length, 0);
  const area = (y: number) => borderScene(s.world, s.engine, s.spaceId, s.layerId, Y(y))!.powerById.get(s.A)!.territory.area;
  const small = area(2301);
  const ev = s.accept(p).result.eventId;
  assert.equal(s.engine.claimState(s.layerId, Y(2299)).reach.get(s.A), undefined);
  assert.equal(s.engine.claimState(s.layerId, Y(2301)).reach.get(s.A), 8);
  assert.ok(area(2301) > small * 2, 'the border has swelled');
  assert.equal(area(2299), small, 'and only from that date');
  assert.deepEqual(s.engine.ownerCounts(s.layerId).map((r) => [...r.counts.values()].sort()), [[2, 4]], 'nobody gained or lost a star');
  assert.ok(s.engine.claimChanges(s.layerId).some((c) => c.eventId === ev), 'it is a moment the border moves');
  s.accept(s.plan({ kind: 'reach', ...s.base, start: storedAt(Y(2320)), power: s.A, reach: null }));
  assert.equal(s.engine.claimState(s.layerId, Y(2321)).reach.get(s.A), undefined, 'back to the reach its sliders give');
  assert.equal(area(2321), small);
  assert.match(s.plan({ kind: 'reach', ...s.base, start: storedAt(Y(2330)), power: s.A, reach: null }).problem, /Nothing would change/);
});

test('a tool can be run again on its event, and one star\'s date can be moved inside it', () => {
  const s = setup();
  const first = s.accept(s.plan(s.wave())).result.eventId;
  cmd.updateEvent(s.world, first, { name: 'The Long Expansion' });
  cmd.setEventChangeLook(s.world, first, { style: 'bloom' });
  // Run again with a shorter range: the plan is worked out as if the event had never happened.
  const wider = s.plan(s.wave({ range: 11, speed: 2 }), first);
  assert.deepEqual(wider.order.map((o) => s.name(o.star)), ['Near', 'Middle']);
  const again = s.accept(wider, first);
  assert.equal(again.result.eventId, first, 'the same event');
  assert.equal(s.world.all('event').length, 2);
  const ev = s.world.get('event', first)!;
  assert.equal(ev.name, 'The Long Expansion', 'its name and its look are kept');
  assert.equal(eventChangeLook(ev).style, 'bloom');
  assert.equal(s.world.all('effect').filter((f) => f.event_id === first).length, 2);
  assert.equal(s.owner(s.north, Y(2400)), null, 'what the first run took and the second does not is given back');
  near(years(Y(2300), s.engine.claimHistory(s.layerId, s.middle, 'owner')[0].t), 3.5, 0.01, 'at the new speed');
  assert.throws(() => s.accept(wider, 'no-such-event'), /no longer exists/);

  // One star's date.
  const was = s.engine.claimHistory(s.layerId, s.middle, 'owner')[0].t;
  const moved = cmd.moveClaimDate(s.world, { eventId: first, layerId: s.layerId, starId: s.middle, from: was, to: Y(2302) });
  assert.match(moved.label, /Middle/);
  assert.equal(s.owner(s.middle, add(Y(2302), 1)), s.A);
  assert.equal(compare(s.engine.claimHistory(s.layerId, s.nearStar, 'owner')[0].t, add(Y(2300), Math.round(1.5 * 365.25))) <= 1 ? 1 : 0, 1, 'the others stay where they were');
  cmd.moveClaimDate(s.world, { eventId: first, layerId: s.layerId, starId: s.middle, from: Y(2302), to: Y(2330) });
  assert.equal(s.owner(s.middle, Y(2329)), null);
  assert.equal(s.owner(s.middle, Y(2331)), s.A);
  assert.equal(gregorian.toCivil({ day: s.world.get('event', first)!.end_day!, ms: 0 }).year, 2330, 'the event grows to hold the later date');
  assert.throws(() => cmd.moveClaimDate(s.world, { eventId: first, layerId: s.layerId, starId: s.middle, from: Y(2330), to: Y(2290) }), /before/i);
  s.world.applyDiffs(invertDiffs(moved.diffs.length ? cmd.moveClaimDate(s.world, { eventId: first, layerId: s.layerId, starId: s.middle, from: Y(2330), to: Y(2310) }).diffs : []));
  assert.equal(s.owner(s.middle, Y(2331)), s.A, 'and a move undoes');
  assert.equal(s.engine.conflicts.length, 0);
});

test('how a change looks: the map\'s default, an event\'s own, and what a file may say', () => {
  const s = setup();
  assert.deepEqual(borderSettings(s.world.get('layer', s.layerId)).change, DEFAULT_CHANGE);
  assert.deepEqual(DEFAULT_CHANGE, { style: 'flow', days: 365, ease: 'smooth' });
  const set = cmd.setMapBorders(s.world, s.layerId, { change: { style: 'fade', days: 30 } });
  assert.equal(set.label, 'Change how border changes look');
  assert.deepEqual(borderSettings(s.world.get('layer', s.layerId)).change, { style: 'fade', days: 30, ease: 'smooth' });
  const e = cmd.createEvent(s.world, { name: 'Coup', type_id: 'general', start: Y(2300) }).result;
  assert.deepEqual(eventChangeLook(s.world.get('event', e)), {});
  cmd.setEventChangeLook(s.world, e, { style: 'front', days: 10, ease: 'linear' });
  assert.deepEqual(eventChangeLook(s.world.get('event', e)), { style: 'front', days: 10, ease: 'linear' });
  cmd.setEventChangeLook(s.world, e, { style: null });
  assert.deepEqual(eventChangeLook(s.world.get('event', e)), { days: 10, ease: 'linear' }, 'taking a choice away follows the map again');
  assert.deepEqual(lookWith(borderSettings(s.world.get('layer', s.layerId)).change, eventChangeLook(s.world.get('event', e))), { style: 'fade', days: 10, ease: 'linear' });
  assert.throws(() => cmd.setEventChangeLook(s.world, e, { style: 'wobble' as never }), /not a way/);
  assert.deepEqual(parseChangeLook({ style: 'wobble', days: -5, ease: 7, heading: 'north' }), {}, 'nonsense in a file is ignored');
  assert.deepEqual(parseChangeLook({ style: 'cut', days: 1e12 }).style, 'cut');
  assert.ok(parseChangeLook({ days: 1e12 }).days! <= 365250);
  assert.deepEqual([0, 0.5, 1].map((f) => easeChange('linear', f)), [0, 0.5, 1]);
  assert.ok(easeChange('smooth', 0.25) < 0.25 && easeChange('in', 0.5) < 0.5 && easeChange('out', 0.5) > 0.5);
  for (const k of ['smooth', 'linear', 'in', 'out'] as const) assert.deepEqual([easeChange(k, 0), easeChange(k, 1)], [0, 1]);
});

test('between two dates the border is on its way: it arrives exactly on the date, and flows there', () => {
  const s = setup();
  const e = cmd.createEvent(s.world, { name: 'Annexation', type_id: 'general', start: Y(2300) }).result;
  cmd.claimStars(s.world, s.engine, { spaceId: s.spaceId, layerId: s.layerId, starIds: [s.nearStar, s.middle], value: s.A, mode: { kind: 'new', eventId: e } });
  const frame = (t: Instant, o = {}) => borderFrame(s.world, s.engine, s.spaceId, s.layerId, t, o)!;
  const areaOf = (f: ReturnType<typeof frame>) => (f.motion?.between ?? f.scene).powerById.get(s.A)!.territory.area;
  const before = frame(Y(2298)), after = frame(Y(2300));
  assert.equal(before.motion, null, 'more than a year before: nothing moves yet');
  assert.equal(after.motion, null, 'on the date the change is complete');
  assert.equal(after.scene.claims.stars.get(s.middle)?.owner, s.A);
  const a0 = areaOf(before), a1 = areaOf(after);
  assert.ok(a1 > a0 * 1.5);
  const areas: number[] = [];
  for (let i = 1; i < 10; i++) {
    const f = frame(add(Y(2300), -Math.round(365 * (1 - i / 10))));
    assert.equal(f.motion?.style, 'flow');
    assert.ok(f.motion!.between, 'the shape in between is worked out');
    assert.equal(f.scene.claims.stars.get(s.middle)?.owner ?? null, null, 'who holds what does not change until the date');
    assert.deepEqual(f.motion!.stars.map((m) => [m.from, m.to]), [[null, s.A], [null, s.A]]);
    areas.push(areaOf(f));
  }
  for (let i = 1; i < areas.length; i++) assert.ok(areas[i] >= areas[i - 1] - 1e-6, `the territory only grows on its way (${areas.join(' ')})`);
  assert.ok(areas[0] >= a0 - 1e-6 && areas[areas.length - 1] <= a1 + 1e-6);
  assert.ok(areas[4] > a0 + (a1 - a0) * 0.2 && areas[4] < a0 + (a1 - a0) * 0.8, 'half-way through it is about half-way there');
  assert.equal(frame(add(Y(2300), -100), { still: true }).motion, null, 'a still picture can be asked for');
  // The same moment, asked for twice, is the same picture.
  assert.equal(frame(add(Y(2300), -100)).motion!.key, frame(add(Y(2300), -100)).motion!.key);

  // The other styles keep the two pictures and say how far along the change is.
  for (const style of ['fade', 'bloom', 'front'] as const) {
    cmd.setEventChangeLook(s.world, e, { style });
    const f = frame(add(Y(2300), -180));
    assert.equal(f.motion?.style, style);
    assert.equal(f.motion!.between, null);
    assert.ok(f.motion!.p > 0.4 && f.motion!.p < 0.6);
    assert.equal(f.motion!.to.claims.stars.get(s.middle)?.owner, s.A);
    if (style === 'bloom') assert.ok(f.motion!.radius > 0, 'the bloom has a size');
    if (style === 'front') near(f.motion!.heading[0], 1, 0.2, 'with no arrow, the line runs from the winner\'s heart towards what it takes');
  }
  cmd.setEventChangeLook(s.world, e, { style: 'cut' });
  assert.equal(frame(add(Y(2300), -1)).motion, null, 'a cut shows nothing until its date');
  cmd.setEventChangeLook(s.world, e, { style: 'flow', days: 30 });
  assert.equal(frame(add(Y(2300), -40)).motion, null, 'a change that takes 30 days starts 30 days before');
  assert.ok(frame(add(Y(2300), -20)).motion);
});

test('an area drawn by hand on a date moves the border there like any other change', () => {
  const s = setup();
  const planeVec = (x: number, y: number): Vec3 => lonLatToVec(...planeToLonLat(x, y));
  const box = [[-8, -3], [-3, -3], [-3, 3], [-8, 3]].map(([x, y]) => planeVec(x, y));
  const e = cmd.createEvent(s.world, { name: 'Western grant', type_id: 'general', start: Y(2300) }).result;
  cmd.paintTerritory(s.world, s.engine, { spaceId: s.spaceId, layerId: s.layerId, ring: box, value: s.A, snap: 1e-9, mode: { kind: 'new', eventId: e } });
  assert.ok(s.engine.claimChanges(s.layerId).some((c) => c.eventId === e), 'it is a moment the border moves');
  const area = (t: Instant) => { const f = borderFrame(s.world, s.engine, s.spaceId, s.layerId, t)!; return (f.motion?.between ?? f.scene).powerById.get(s.A)!.territory.area; };
  const a0 = area(Y(2298)), a1 = area(Y(2300)), half = area(add(Y(2300), -180));
  assert.ok(a1 > a0 + 20, 'the area is part of the territory from its date');
  assert.ok(half > a0 + 2 && half < a1 - 2, `and half a year before, the border is on its way out to it (${a0} ${half} ${a1})`);
});

test('inside a wave each star\'s change runs from the one before it, and a plan can be watched before it is written', () => {
  const s = setup();
  const p = s.plan(s.wave());
  // Looked at, not written: the frame at a later date shows the plan's stars as taken.
  const view = { plan: p, replaces: null };
  const mid = borderFrame(s.world, s.engine, s.spaceId, s.layerId, add(p.order[1].at, -200), { plan: view })!;
  assert.equal(mid.scene.claims.stars.get(s.nearStar)?.owner, s.A);
  assert.equal(mid.motion?.style, 'flow', 'and the border is moving towards the next star');
  assert.equal(s.engine.claimOf(s.layerId, s.nearStar, Y(2400)).owner, null, 'the project itself is untouched');
  assert.equal(borderFrame(s.world, s.engine, s.spaceId, s.layerId, add(Y(2300), -100), { plan: view })!.motion, null, 'nothing shows before the event starts');

  const ev = s.accept(p).result.eventId;
  const changes = s.engine.claimChanges(s.layerId).filter((c) => c.eventId === ev);
  assert.equal(changes.length, 3);
  assert.equal(compare(s.engine.claimChangeAfter(s.layerId, changes[0].t)!.t, changes[1].t), 0);
  assert.equal(compare(s.engine.claimChangeAtOrBefore(s.layerId, changes[1].t)!.t, changes[1].t), 0);
  // Just after the first star falls, the second is already on its way (no still stretch in between).
  const soon = borderFrame(s.world, s.engine, s.spaceId, s.layerId, add(changes[0].t, 30))!;
  assert.ok(soon.motion && soon.motion.raw > 0 && soon.motion.raw < 0.05);
  const late = borderFrame(s.world, s.engine, s.spaceId, s.layerId, add(changes[1].t, -30))!;
  assert.ok(late.motion!.raw > 0.95);
  // The star count through time.
  const counts = s.engine.ownerCounts(s.layerId).map((r) => r.counts.get(s.A));
  assert.deepEqual(counts, [2, 3, 4, 5]);
});

test('a written history with its looks and reaches survives saving and reopening', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mm-changes-'));
  try {
    const reg = new ProjectRegistry(dir);
    const info = reg.create('Changes');
    const db = reg.get(info.id);
    const world = World.fromSnapshot(db.snapshot());
    const engine = new Engine(world);
    const save = <T,>(r: cmd.CommandResult<T>) => { db.commit(r.label, r.diffs, db.journalState().head); return r.result; };
    const spaceId = save(cmd.createStarMap(world, 'The Reach'));
    const layerId = world.all('layer').find((l) => l.space_id === spaceId)!.id;
    const [a, b, c] = save(cmd.addStars(world, spaceId, [{ x: 0, y: 0, name: 'Hearth' }, { x: 6, y: 0, name: 'Near' }, { x: 11, y: 0, name: 'Middle' }]));
    const A = save(cmd.createEntity(world, { type_id: 'polity', name: 'Sol Union' }));
    save(cmd.claimStars(world, engine, { spaceId, layerId, starIds: [a], value: A, mode: { kind: 'correct', t: NEG_INF } }));
    const wave = buildPlan(world, engine, spaceId, { kind: 'wave', layerId, start: storedAt(Y(2300)), power: A, origin: a, range: 12, timing: 'speed', speed: 1, end: null, via: 'space', onlyFree: true });
    const ev = save(cmd.applyPlan(world, spaceId, wave)).eventId;
    save(cmd.setEventChangeLook(world, ev, { style: 'bloom' }));
    save(cmd.applyPlan(world, spaceId, buildPlan(world, engine, spaceId, { kind: 'reach', layerId, start: storedAt(Y(2350)), power: A, reach: 7.5 })));
    save(cmd.setMapBorders(world, layerId, { change: { style: 'fade', days: 90, ease: 'out' } }));
    reg.closeAll();

    const reg2 = new ProjectRegistry(dir);
    const w2 = World.fromSnapshot(reg2.get(info.id).snapshot());
    const e2 = new Engine(w2);
    assert.equal(e2.claimOf(layerId, c, Y(2320)).owner, A);
    assert.equal(e2.claimOf(layerId, b, Y(2301)).owner, null);
    assert.equal(e2.claimState(layerId, Y(2351)).reach.get(A), 7.5);
    assert.deepEqual(eventChangeLook(w2.get('event', ev)), { ease: 'linear', days: wave.look.days, style: 'bloom' });
    assert.deepEqual(borderSettings(w2.get('layer', layerId)).change, { style: 'fade', days: 90, ease: 'out' });
    assert.deepEqual(parseRecipe(w2.get('event', ev)!.fields), wave.recipe);
    assert.equal(e2.conflicts.length, 0);
    reg2.closeAll();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
