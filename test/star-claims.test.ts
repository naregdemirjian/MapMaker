// Holding stars: claims as dated history (who owns, occupies, disputes a star, and whose sphere it is
// in), the commands that change them and that shape the borders, the borders worked out from a real
// project at a moment in time, and the file format that carries all of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { planeToLonLat } from '../src/world-model/star-map.ts';
import { starScene } from '../src/world-model/stars.ts';
import { World } from '../src/world-model/world.ts';
import { Engine, NO_CLAIM } from '../src/temporal-engine/engine.ts';
import { invertDiffs, SCHEMA_VERSION } from '../src/world-model/schema.ts';
import { ProjectRegistry } from '../src/server/projects.ts';
import { ProjectDb, readSnapshot } from '../src/server/db.ts';
import * as cmd from '../src/domain/commands.ts';
import { borderSettings, DEFAULT_SHAPE, LIMITS } from '../src/star-borders/settings.ts';
import { borderScene, territoryAt, starReach } from '../src/star-borders/scene.ts';
import { insideRings, ringsArea } from '../src/star-borders/grid.ts';
import { gregorian, NEG_INF } from '../src/core-time/index.ts';
import { lonLatToVec, type Vec3 } from '../src/geo-kernel/vec.ts';

const Y = (y: number) => gregorian.fromCivil({ year: y });
const planeVec = (x: number, y: number): Vec3 => lonLatToVec(...planeToLonLat(x, y));
const boxRing = (x: number, y: number, half: number): Vec3[] => [[x - half, y - half], [x + half, y - half], [x + half, y + half], [x - half, y + half]].map(([px, py]) => planeVec(px, py));

/** A star map with a handful of stars made by hand and three powers. */
function setup() {
  const world = new World();
  cmd.seedProject(world, 'Claims');
  const spaceId = cmd.createStarMap(world, 'The Reach').result;
  const layerId = world.all('layer').find((l) => l.space_id === spaceId)!.id;
  const engine = new Engine(world);
  const ids = cmd.addStars(world, spaceId, [
    { x: 0, y: 0, name: 'Hearth' }, { x: 5, y: 0, name: 'Anvil' }, { x: 2, y: 5, name: 'Lantern' }, { x: -4, y: 4, name: 'Mill' },
    { x: 14, y: 2, name: 'Vigil' }, { x: 18, y: -3, name: 'Tarn' }, { x: -20, y: -20, name: 'Far' }, { x: 30, y: 30, name: 'Edge', rank: 2 },
  ]).result;
  const [hearth, anvil, lantern, mill, vigil, tarn, far, edge] = ids;
  const A = cmd.createEntity(world, { type_id: 'polity', name: 'Sol Union' }).result;
  const B = cmd.createEntity(world, { type_id: 'polity', name: 'Vegan League' }).result;
  const C = cmd.createEntity(world, { type_id: 'faction', name: 'Free Miners' }).result;
  const claim = (starIds: string[], value: string | null, o: Partial<cmd.ClaimInput> = {}) =>
    cmd.claimStars(world, engine, { spaceId, layerId, starIds, value, mode: { kind: 'correct', t: NEG_INF }, ...o });
  const of = (id: string, year = 3000) => engine.claimOf(layerId, id, Y(year));
  const borders = () => borderSettings(world.get('layer', layerId));
  const scene = (year = 3000) => borderScene(world, engine, spaceId, layerId, Y(year))!;
  return { world, engine, spaceId, layerId, hearth, anvil, lantern, mill, vigil, tarn, far, edge, A, B, C, claim, of, borders, scene };
}

test('stars are given to powers as the starting state, and every step has a plain label and undoes', () => {
  const s = setup();
  assert.deepEqual(s.of(s.hearth), NO_CLAIM);
  const before = JSON.stringify([s.world.all('effect'), s.world.all('event')]);
  const one = s.claim([s.hearth], s.A);
  assert.equal(one.label, 'Give Hearth to Sol Union');
  assert.deepEqual(one.result, { changed: [s.hearth], eventId: null });
  const many = s.claim([s.hearth, s.anvil, s.lantern, s.mill], s.A);
  assert.equal(many.label, 'Give 3 stars to Sol Union', 'the star that already was theirs is left alone');
  assert.deepEqual(many.result.changed, [s.anvil, s.lantern, s.mill]);
  assert.equal(s.world.all('effect').filter((f) => f.kind === 'claim').length, 1, 'the starting state is kept in one place');
  for (const year of [-5000, 1, 3000]) assert.equal(s.of(s.anvil, year).owner, s.A, 'set up for all time');
  const none = s.claim([s.hearth], s.A);
  assert.deepEqual([none.result.changed, none.diffs.length], [[], 0], 'nothing to do is not a step');
  const release = s.claim([s.mill], null);
  assert.equal(release.label, 'Release Mill');
  assert.equal(s.of(s.mill).owner, null);
  // undo each step in turn
  for (const r of [release, many, one]) s.world.applyDiffs(invertDiffs(r.diffs));
  assert.equal(JSON.stringify([s.world.all('effect'), s.world.all('event')]), before);
  assert.deepEqual(s.of(s.hearth), NO_CLAIM);
});

test('only countries and factions hold stars, on a star map, and refusals say why', () => {
  const s = setup();
  const city = cmd.createEntity(s.world, { type_id: 'city', name: 'Port' }).result;
  const earth = s.world.all('map_space').find((m) => m.id !== s.spaceId)!;
  const earthLayer = s.world.all('layer').find((l) => l.space_id === earth.id)!.id;
  assert.throws(() => s.claim([s.hearth], city), /cannot hold stars/);
  assert.throws(() => s.claim([], s.A), /at least one star/);
  assert.throws(() => s.claim(['star_nope'], s.A), /no longer exists/);
  assert.throws(() => cmd.claimStars(s.world, s.engine, { spaceId: earth.id, layerId: earthLayer, starIds: [s.hearth], value: s.A, mode: { kind: 'correct', t: NEG_INF } }), /only be held on a star map/);
  assert.throws(() => s.claim([s.hearth], s.B, { slot: 'occupier' }), /Nobody holds this star yet/);
  assert.throws(() => s.claim([s.hearth, s.anvil], s.B, { slot: 'rival' }), /Nobody holds these stars yet/);
  s.claim([s.hearth], s.A);
  assert.throws(() => s.claim([s.hearth], s.A, { slot: 'occupier' }), /already holds this star/);
  assert.throws(() => s.claim([s.hearth], s.A, { slot: 'sphere' }), /already holds this star/);
  assert.equal(s.world.all('effect').filter((f) => f.kind === 'claim').length, 1, 'a refused change leaves nothing behind');
});

test('occupied, disputed and sphere of influence sit beside ownership, and a new owner clears the first two', () => {
  const s = setup();
  s.claim([s.hearth, s.anvil, s.lantern], s.A);
  assert.equal(s.claim([s.anvil], s.B, { slot: 'occupier' }).label, 'Vegan League occupies Anvil');
  assert.equal(s.claim([s.lantern], s.C, { slot: 'rival' }).label, 'Free Miners disputes Lantern');
  assert.equal(s.claim([s.vigil], s.A, { slot: 'sphere' }).label, 'Put Vigil in the sphere of influence of Sol Union');
  assert.deepEqual(s.of(s.anvil), { owner: s.A, occupier: s.B, rival: null, sphere: null });
  assert.deepEqual(s.of(s.lantern), { owner: s.A, occupier: null, rival: s.C, sphere: null });
  assert.deepEqual(s.of(s.vigil), { owner: null, occupier: null, rival: null, sphere: s.A });
  assert.equal(s.claim([s.anvil], null, { slot: 'occupier' }).label, 'End the occupation of Anvil');
  assert.equal(s.of(s.anvil).occupier, null);
  s.claim([s.anvil], s.B, { slot: 'occupier' });
  // the occupier takes the star outright: the occupation and any dispute end with the old ownership
  s.claim([s.anvil, s.lantern], s.B);
  assert.deepEqual(s.of(s.anvil), { owner: s.B, occupier: null, rival: null, sphere: null });
  assert.deepEqual(s.of(s.lantern), { owner: s.B, occupier: null, rival: null, sphere: null });
  assert.equal(s.claim([s.lantern], null, { slot: 'rival' }).result.changed.length, 0);
  assert.equal(s.claim([s.vigil], null, { slot: 'sphere' }).label, 'Take Vigil out of every sphere of influence');
  // a power that stops existing holds nothing, and the change that named it is flagged
  s.claim([s.tarn], s.C);
  s.claim([s.hearth], s.C, { slot: 'rival' });
  assert.equal(s.of(s.hearth).rival, s.C);
  cmd.deleteEntity(s.world, s.C);
  assert.deepEqual([s.of(s.tarn).owner, s.of(s.hearth).rival], [null, null]);
});

test('a change on a date is kept in an event made for that date, and history shows before and after', () => {
  const s = setup();
  s.claim([s.hearth, s.anvil], s.A);
  s.claim([s.vigil, s.tarn], s.B);
  const events = () => s.world.all('event').filter((e) => e.fields === '{"auto":"claims"}');
  const take = s.claim([s.anvil], s.B, { mode: { kind: 'auto', t: Y(2400) } });
  assert.equal(take.label, 'Give Anvil to Vegan League');
  assert.equal(events().length, 1);
  assert.equal(events()[0].name, 'Border changes, 1 January 2400');
  assert.equal(take.result.eventId, events()[0].id);
  assert.deepEqual([s.of(s.anvil, 2399).owner, s.of(s.anvil, 2400).owner, s.of(s.anvil, 2500).owner], [s.A, s.B, s.B]);
  // more changes on the same date join the same event and the same record
  s.claim([s.hearth], s.B, { mode: { kind: 'auto', t: Y(2400) } });
  s.claim([s.hearth], s.A, { slot: 'rival', mode: { kind: 'auto', t: Y(2400) } });
  assert.equal(events().length, 1);
  assert.equal(s.world.all('effect').filter((f) => f.event_id === events()[0].id).length, 1);
  // another date gets its own event
  s.claim([s.anvil], s.A, { mode: { kind: 'auto', t: Y(2450) } });
  assert.equal(events().length, 2);
  assert.deepEqual([2399, 2400, 2449, 2450].map((y) => s.of(s.anvil, y).owner), [s.A, s.B, s.B, s.A]);
  assert.deepEqual([s.of(s.hearth, 2399), s.of(s.hearth, 2400)], [{ owner: s.A, occupier: null, rival: null, sphere: null }, { owner: s.B, occupier: null, rival: s.A, sphere: null }]);
  // the moments things change are known to the timeline
  assert.deepEqual(s.engine.claimNextChange(s.layerId, s.anvil, Y(2000)), Y(2400));
  assert.deepEqual(s.engine.claimNextChange(s.layerId, s.anvil, Y(2400)), Y(2450));
  assert.equal(s.engine.claimNextChange(s.layerId, s.anvil, Y(2450)), null);
  assert.deepEqual(s.engine.claimHistory(s.layerId, s.anvil).map((c) => c.value), [s.A, s.B, s.A]);
  // correcting a period changes it from when it began, inside the change that began it
  s.claim([s.anvil], s.C, { mode: { kind: 'correct', t: Y(2420) } });
  assert.deepEqual([2399, 2400, 2449, 2450].map((y) => s.of(s.anvil, y).owner), [s.A, s.C, s.C, s.A]);
  assert.equal(events().length, 2);
  // recording into an event the user made, at the event's start or at a moment inside it
  const war = cmd.createEvent(s.world, { name: 'The Long War', start: Y(2500), end: Y(2510) }).result;
  assert.equal(s.claim([s.tarn], s.A, { mode: { kind: 'new', eventId: war } }).result.eventId, war);
  s.claim([s.vigil], s.A, { mode: { kind: 'new', eventId: war, at: Y(2505) } });
  assert.deepEqual([s.of(s.tarn, 2499).owner, s.of(s.tarn, 2500).owner, s.of(s.vigil, 2504).owner, s.of(s.vigil, 2505).owner], [s.B, s.A, s.B, s.A]);
  assert.equal(s.world.all('effect').filter((f) => f.event_id === war).length, 2);
  // deleting the event takes its changes with it
  cmd.deleteEvent(s.world, war);
  assert.deepEqual([s.of(s.tarn, 2600).owner, s.of(s.vigil, 2600).owner], [s.B, s.B]);
});

test('two events that change the same star at the same moment are flagged; a locked power is left alone', () => {
  const s = setup();
  s.claim([s.hearth], s.A);
  const e1 = cmd.createEvent(s.world, { name: 'Landing', start: Y(2300) }).result;
  const e2 = cmd.createEvent(s.world, { name: 'Counter-landing', start: Y(2300) }).result;
  s.claim([s.hearth], s.B, { mode: { kind: 'new', eventId: e1 } });
  assert.equal(s.engine.conflicts.filter((c) => c.kind === 'simultaneous').length, 0);
  s.claim([s.hearth], s.C, { mode: { kind: 'new', eventId: e2 } });
  const clash = s.engine.conflicts.filter((c) => c.kind === 'simultaneous');
  assert.equal(clash.length, 1);
  assert.match(clash[0].message, /same star at the same moment/);
  assert.equal(s.of(s.hearth, 2300).owner, s.C, 'the later event wins');
  // locking
  cmd.setPowerBorder(s.world, s.layerId, s.A, { locked: true });
  assert.throws(() => s.claim([s.anvil], s.A), /"Sol Union" is locked/);
  assert.throws(() => s.claim([s.hearth], s.B, { mode: { kind: 'correct', t: Y(2000) } }), /"Sol Union" is locked/);
  s.claim([s.anvil], s.B);
  // a mixed selection changes what it may and leaves the locked power's star
  const mixed = s.claim([s.hearth, s.anvil, s.lantern], s.C, { mode: { kind: 'correct', t: Y(2000) } });
  assert.deepEqual(mixed.result.changed, [s.anvil, s.lantern]);
  assert.equal(s.of(s.hearth, 2000).owner, s.A);
  cmd.setPowerBorder(s.world, s.layerId, s.A, { locked: false });
  assert.equal(s.borders().powers[s.A], undefined, 'nothing is stored for a power with nothing set');
  s.claim([s.hearth], s.B, { mode: { kind: 'correct', t: Y(2000) } });
  assert.equal(s.of(s.hearth, 2000).owner, s.B);
});

test('border settings change through commands: the map\'s values, a power\'s own, a star\'s, a pair\'s, each kept within limits', () => {
  const s = setup();
  assert.deepEqual(s.borders().defaults, DEFAULT_SHAPE);
  assert.equal(cmd.setMapBorders(s.world, s.layerId, { reach: 6 }).label, 'Change the reach of every power');
  assert.equal(cmd.setMapBorders(s.world, s.layerId, { roundness: 0.9, bridging: 0.5 }).label, 'Change how borders are drawn');
  cmd.setMapBorders(s.world, s.layerId, { reach: 6000, gap: -4, rankReach: [1, 1.5, 2], rings: false, names: false, known: 'all' });
  assert.deepEqual([s.borders().defaults.reach, s.borders().defaults.roundness, s.borders().gap, s.borders().rings, s.borders().names, s.borders().known], [LIMITS.reach[1], 0.9, 0, false, false, 'all']);
  assert.deepEqual(s.borders().rankReach, [1, 1.5, 2]);
  cmd.setMapBorders(s.world, s.layerId, { reach: 4 });
  // a power's own values, and back to the map's
  cmd.setPowerBorder(s.world, s.layerId, s.A, { reach: 7, strength: 2, sphere: 5, known: 20, hidden: true });
  assert.deepEqual(s.borders().powers[s.A], { reach: 7, strength: 2, sphere: 5, known: 20, hidden: true });
  cmd.setPowerBorder(s.world, s.layerId, s.A, { reach: null, sphere: 0, hidden: false });
  assert.deepEqual(s.borders().powers[s.A], { strength: 2, known: 20 });
  assert.throws(() => cmd.setPowerBorder(s.world, s.layerId, 'ent_nope', { reach: 3 }), /no longer exists/);
  // one star's reach and strength
  cmd.setStarBorder(s.world, s.layerId, [s.hearth, s.anvil], { reach: 9 });
  cmd.setStarBorder(s.world, s.layerId, [s.hearth], { strength: 3 });
  assert.deepEqual(s.borders().stars, { [s.hearth]: { reach: 9, strength: 3 }, [s.anvil]: { reach: 9 } });
  cmd.setStarBorder(s.world, s.layerId, [s.hearth, s.anvil], { reach: null });
  assert.deepEqual(s.borders().stars, { [s.hearth]: { strength: 3 } });
  assert.equal(starReach(s.borders(), { id: s.edge, rank: 2 }, s.A), 4 * 2, 'a capital reaches further');
  assert.equal(starReach(s.borders(), { id: s.hearth, rank: 0 }, s.A), 4);
  // a pair of powers
  cmd.setPairBorder(s.world, s.layerId, s.B, s.A, { gap: 2, neutral: true, name: ' The Quiet ' });
  const key = [s.A, s.B].sort().join('|');
  assert.deepEqual(s.borders().pairs[key], { gap: 2, neutral: true, name: 'The Quiet' });
  cmd.setPairBorder(s.world, s.layerId, s.A, s.B, { gap: null, neutral: false, name: '' });
  assert.equal(s.borders().pairs[key], undefined);
  assert.throws(() => cmd.setPairBorder(s.world, s.layerId, s.A, s.A, { gap: 1 }), /two different powers/);
  // deleting a star or a power clears what was stored for it
  cmd.setPowerBorder(s.world, s.layerId, s.C, { reach: 5 });
  cmd.setPairBorder(s.world, s.layerId, s.A, s.C, { gap: 1 });
  cmd.deleteStars(s.world, [s.hearth]);
  cmd.deleteEntity(s.world, s.C);
  assert.deepEqual([s.borders().stars, s.borders().powers[s.C], Object.keys(s.borders().pairs)], [{}, undefined, []]);
  // other things kept in the layer's style are untouched
  assert.equal(JSON.parse(s.world.get('layer', s.layerId)!.style).borders.defaults.reach, 4);
  const earthLayer = s.world.all('layer').find((l) => l.space_id !== s.spaceId)!.id;
  assert.throws(() => cmd.setMapBorders(s.world, earthLayer, { reach: 5 }), /Only a territory layer of a star map/);
});

test('how a layer\'s territory is drawn (how strongly coloured, how heavy the lines) is kept within limits and leaves the borders alone', () => {
  const { world, layerId } = setup();
  cmd.setMapBorders(world, layerId, { reach: 6 });
  const look = () => JSON.parse(world.get('layer', layerId)!.style) as { fillOpacity: number; borderWidth: number };
  // (D482) The joined line's command: its words, and borders from 0 to 20 pixels (the star screen's slider keeps to 0.3 to 6).
  assert.equal(cmd.setLayerLook(world, layerId, { fillOpacity: 0.337 }).label, 'Restyle "Political"');
  assert.equal(look().fillOpacity, 0.34);
  cmd.setLayerLook(world, layerId, { fillOpacity: 7, borderWidth: -1 });
  assert.deepEqual([look().fillOpacity, look().borderWidth], [1, 0]);
  const heavy = cmd.setLayerLook(world, layerId, { borderWidth: 99 });
  assert.equal(look().borderWidth, 20);
  assert.equal(borderSettings(world.get('layer', layerId)).defaults.reach, 6, 'the border settings kept in the same place are untouched');
  assert.throws(() => cmd.setLayerLook(world, layerId, { fillOpacity: NaN }), /must be a number/);
  assert.throws(() => cmd.setLayerLook(world, 'nope', { fillOpacity: 0.5 }), /no longer exists/);
  world.applyDiffs(invertDiffs(heavy.diffs));
  assert.equal(look().borderWidth, 0);
});

test('handles, treaty lines and alliances are added, changed, dated and removed', () => {
  const s = setup();
  const h = cmd.addHandle(s.world, s.layerId, { x: 8, y: 1, power: s.A });
  assert.equal(h.label, 'Add a handle that pulls the border of Sol Union');
  assert.deepEqual(s.borders().handles, [{ id: h.result, x: 8, y: 1, power: s.A, kind: 'pull', radius: 3, from: null, until: null }]);
  cmd.updateHandle(s.world, s.layerId, h.result, { x: 9, radius: 500, kind: 'push', power: null, from: [Y(2200).day, 0] });
  assert.deepEqual(s.borders().handles[0], { id: h.result, x: 9, y: 1, power: null, kind: 'push', radius: LIMITS.radius[1], from: [Y(2200).day, 0], until: null });
  assert.throws(() => cmd.addHandle(s.world, s.layerId, { x: Number.NaN, y: 0, power: null }), /not a place on the map/);
  assert.throws(() => cmd.addHandle(s.world, s.layerId, { x: 0, y: 0, power: null, kind: 'pull' }), /Choose the power whose border the handle pulls/);
  const l = cmd.addTreatyLine(s.world, s.layerId, { points: [[3, -9], [3, 9]] });
  assert.equal(s.borders().lines[0].name, 'Treaty line 1');
  cmd.updateTreatyLine(s.world, s.layerId, l.result, { name: ' Armistice Line ', powers: [s.A, s.B], until: [Y(2600).day, 0] });
  assert.deepEqual([s.borders().lines[0].name, s.borders().lines[0].powers, s.borders().lines[0].until], ['Armistice Line', [s.A, s.B], [Y(2600).day, 0]]);
  assert.throws(() => cmd.addTreatyLine(s.world, s.layerId, { points: [[1, 1]] }), /at least two points/);
  const al = cmd.createAlliance(s.world, s.layerId, 'The Pact', { members: [s.A, s.B] });
  assert.equal(al.label, 'Create the alliance "The Pact"');
  cmd.updateAlliance(s.world, s.layerId, al.result, { name: 'The Long Pact', members: [s.A, s.B, s.C], color: '#aabbcc' });
  assert.deepEqual([s.borders().alliances[0].name, s.borders().alliances[0].members.length, s.borders().alliances[0].color], ['The Long Pact', 3, '#aabbcc']);
  assert.throws(() => cmd.createAlliance(s.world, s.layerId, '  '), /name/);
  // a member that is deleted leaves the alliance; handles and lines that named it go or let go
  cmd.addHandle(s.world, s.layerId, { x: 1, y: 1, power: s.C });
  cmd.deleteEntity(s.world, s.C);
  assert.equal(s.borders().alliances[0].members.length, 2);
  assert.equal(s.borders().handles.length, 1, 'a pull handle belongs to its power and goes with it');
  cmd.deleteHandle(s.world, s.layerId, h.result);
  cmd.deleteTreatyLine(s.world, s.layerId, l.result);
  cmd.deleteAlliance(s.world, s.layerId, al.result);
  assert.deepEqual([s.borders().handles, s.borders().lines, s.borders().alliances], [[], [], []]);
  assert.throws(() => cmd.deleteHandle(s.world, s.layerId, 'nope'), /no longer exists/);
});

test('the borders of a project follow its claims through time, and are only worked out again when something changes', () => {
  const s = setup();
  s.claim([s.hearth, s.anvil, s.lantern, s.mill], s.A);
  s.claim([s.vigil, s.tarn], s.B);
  s.claim([s.anvil], s.B, { mode: { kind: 'auto', t: Y(2400) } });
  const early = s.scene(2300), late = s.scene(2500);
  assert.deepEqual(early.powers.map((p) => [p.name, p.stars]), [['Sol Union', 4], ['Vegan League', 2]]);
  assert.deepEqual(late.powers.map((p) => p.stars), [3, 3]);
  assert.equal(early.result.ownerAt(5, 0), s.A);
  assert.equal(late.result.ownerAt(5, 0), s.B);
  assert.equal(territoryAt(s.world, s.engine, s.spaceId, s.layerId, 5, 0, Y(2300)), s.A);
  assert.equal(territoryAt(s.world, s.engine, s.spaceId, s.layerId, 5, 0, Y(2500)), s.B);
  assert.equal(territoryAt(s.world, s.engine, s.spaceId, s.layerId, -30, 30, Y(2500)), null);
  assert.ok(early.powerById.get(s.A)!.territory.area > late.powerById.get(s.A)!.territory.area);
  // the same moment gives the same object; another moment with the same holders gives the same shapes
  assert.equal(s.scene(2300), early);
  assert.equal(s.scene(2350).key, early.key);
  assert.equal(s.scene(2350).result, early.result);
  assert.notEqual(late.key, early.key);
  // a change that has nothing to do with borders does not redo them
  cmd.updateStars(s.world, [s.far], { notes: 'unvisited' });
  assert.equal(s.scene(2300).result, early.result);
  // renaming a power redraws its name but the shape itself is what it was
  cmd.updateEntity(s.world, s.A, { name: 'Solar Union' });
  assert.equal(s.scene(2300).powerById.get(s.A)!.name, 'Solar Union');
  assert.deepEqual(s.scene(2300).powerById.get(s.A)!.territory.rings, early.powerById.get(s.A)!.territory.rings);
  // moving a held star, or changing a setting, does
  const moved = cmd.moveStars(s.world, [{ id: s.mill, x: -6, y: 6 }]);
  assert.notDeepEqual(s.scene(2300).powerById.get(s.A)!.territory.rings, early.powerById.get(s.A)!.territory.rings);
  s.world.applyDiffs(invertDiffs(moved.diffs));
  assert.deepEqual(s.scene(2300).powerById.get(s.A)!.territory.rings, early.powerById.get(s.A)!.territory.rings);
  cmd.setPowerBorder(s.world, s.layerId, s.A, { reach: 6 });
  assert.ok(s.scene(2300).powerById.get(s.A)!.territory.area > early.powerById.get(s.A)!.territory.area * 1.2);
  // a slider being dragged: settings that are not stored yet, and a quicker pass
  const preview = borderScene(s.world, s.engine, s.spaceId, s.layerId, Y(2300), { settings: { ...s.borders(), defaults: { ...DEFAULT_SHAPE, reach: 2 } }, coarse: 2 })!;
  assert.ok(preview.powerById.get(s.B)!.territory.area < early.powerById.get(s.B)!.territory.area * 0.5);
  assert.equal(s.borders().defaults.reach, 4, 'nothing was stored');
  // switched off, or not a star map: no generated borders
  cmd.setMapBorders(s.world, s.layerId, { on: false });
  assert.equal(borderScene(s.world, s.engine, s.spaceId, s.layerId, Y(2300)), null);
  assert.equal(territoryAt(s.world, s.engine, s.spaceId, s.layerId, 5, 0, Y(2300)), undefined);
  const earth = s.world.all('map_space').find((m) => m.id !== s.spaceId)!;
  assert.equal(borderScene(s.world, s.engine, earth.id, s.world.all('layer').find((l) => l.space_id === earth.id)!.id, Y(2300)), null);
});

test('the eight statuses come out of a project: held, occupied, disputed, sphere, neutral zone, alliance, sectors, known space', () => {
  const s = setup();
  s.claim([s.hearth, s.anvil, s.lantern, s.mill], s.A);
  s.claim([s.vigil, s.tarn], s.B);
  s.claim([s.anvil], s.B, { slot: 'occupier' });
  s.claim([s.lantern], s.C, { slot: 'rival' });
  s.claim([s.far], s.A, { slot: 'sphere' });
  cmd.setPowerBorder(s.world, s.layerId, s.B, { sphere: 3, known: 12 });
  cmd.setPairBorder(s.world, s.layerId, s.A, s.B, { gap: 1.5, neutral: true, name: 'The Quiet' });
  cmd.createAlliance(s.world, s.layerId, 'The Pact', { members: [s.A, s.B] });
  cmd.createStarGroup(s.world, s.spaceId, 'Core', { starIds: [s.hearth, s.anvil], sector: true });
  cmd.createStarGroup(s.world, s.spaceId, 'Marches', { starIds: [s.lantern, s.mill], sector: true });
  cmd.setMapBorders(s.world, s.layerId, { known: s.B });
  const zone = cmd.createEntity(s.world, { type_id: 'zone', name: 'The Shoals' }).result;
  cmd.paintTerritory(s.world, s.engine, { spaceId: s.spaceId, layerId: s.layerId, ring: boxRing(-2, -1, 1), value: zone, snap: 1e-9, mode: { kind: 'correct', t: NEG_INF } });
  cmd.paintTerritory(s.world, s.engine, { spaceId: s.spaceId, layerId: s.layerId, ring: boxRing(0, -12, 2), value: s.C, snap: 1e-9, mode: { kind: 'correct', t: NEG_INF } });
  const sc = s.scene();
  const a = sc.powerById.get(s.A)!.territory, b = sc.powerById.get(s.B)!.territory;
  // held
  assert.equal(sc.result.ownerAt(0, 0.5), s.A);
  assert.equal(sc.claims.stars.get(s.hearth)!.owner, s.A);
  // occupied and disputed parts of the Union
  assert.deepEqual([a.occupied.map((o) => o.by), a.disputed.map((o) => o.by)], [[s.B], [s.C]]);
  assert.ok(insideRings(a.occupied[0].rings, 5, 0) && insideRings(a.disputed[0].rings, 2, 5) && !insideRings(a.occupied[0].rings, 0, 0.5));
  // spheres of influence: the League's 3 light-years beyond its border; the Union's round the far star it was given
  const sphereB = sc.spheres.find((x) => x.power === s.B)!, sphereA = sc.spheres.find((x) => x.power === s.A)!;
  assert.ok(ringsArea(sphereB.rings) > b.area * 1.3);
  assert.ok(insideRings(sphereA.rings, -20, -20) && !insideRings(sphereA.rings, 0, 0), 'only round the star in its sphere, since it sets no distance');
  // the neutral zone between them, and the keep-clear area drawn by hand
  assert.deepEqual(sc.strips.map((x) => x.name), ['The Quiet']);
  assert.deepEqual(sc.zones.map((z) => z.name), ['The Shoals']);
  assert.equal(sc.result.ownerAt(-2, -1), null);
  assert.equal(sc.result.ownerAt(0, -12), s.C, 'an area drawn by hand for a power with no stars');
  assert.equal(sc.powerById.get(s.C)!.stars, 0);
  // the alliance: one outline round both members, outside their own borders
  assert.equal(sc.alliances.length, 1);
  assert.ok(insideRings(sc.alliances[0].rings, 0, 0.5) && insideRings(sc.alliances[0].rings, 14, 2));
  assert.ok(ringsArea(sc.alliances[0].rings) > a.area + b.area);
  assert.ok(sc.alliances[0].top);
  // sectors
  const sector = (name: string) => a.sectors.find((x) => sc.sectors.get(x.id)!.name === name)!;
  assert.deepEqual(a.sectors.map((x) => sc.sectors.get(x.id)!.name).sort(), ['Core', 'Marches']);
  assert.ok(insideRings(sector('Core').rings, 0, 0.5) && insideRings(sector('Marches').rings, -4, 4) && !insideRings(sector('Core').rings, -4, 4));
  // known space: within 12 light-years of the League's stars
  assert.ok(sc.knownStars!.has(s.vigil) && sc.knownStars!.has(s.anvil) && !sc.knownStars!.has(s.far) && !sc.knownStars!.has(s.edge));
  assert.ok(insideRings(sc.knownEdge, 14, 2) && !insideRings(sc.knownEdge, -20, -20));
  // a hidden power keeps its ground but is nobody's when asked
  cmd.setPowerBorder(s.world, s.layerId, s.B, { hidden: true });
  assert.equal(s.scene().powerById.get(s.B)!.hidden, true);
  assert.equal(territoryAt(s.world, s.engine, s.spaceId, s.layerId, 14, 2, Y(3000)), null);
  assert.equal(territoryAt(s.world, s.engine, s.spaceId, s.layerId, 0, 0.5, Y(3000)), s.A);
  // dated things come and go
  const lineId = cmd.addTreatyLine(s.world, s.layerId, { points: [[-30, 8], [30, 8]] }).result;
  cmd.updateTreatyLine(s.world, s.layerId, lineId, { from: [Y(2500).day, 0] });
  assert.equal(s.scene(2400).lines.length, 0);
  assert.equal(s.scene(2600).lines.length, 1);
  assert.equal(s.scene(2400).result.ownerAt(2, 8.5), s.A);
  assert.equal(s.scene(2600).result.ownerAt(2, 8.5), null);
});

test('claims and border settings are saved, reopened and undone like everything else', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-claims-'));
  const regs: ProjectRegistry[] = [];
  try {
    const reg = new ProjectRegistry(dir); regs.push(reg);
    const info = reg.create('Claims');
    const db = reg.get(info.id);
    const world = World.fromSnapshot(db.snapshot());
    const engine = new Engine(world);
    const save = <T,>(r: cmd.CommandResult<T>) => { db.commit(r.label, r.diffs, db.journalState().head); return r.result; };
    const spaceId = save(cmd.createStarMap(world, 'The Reach'));
    const layerId = world.all('layer').find((l) => l.space_id === spaceId)!.id;
    const [s1, s2] = save(cmd.addStars(world, spaceId, [{ x: 0, y: 0, name: 'Hearth' }, { x: 6, y: 0, name: 'Anvil' }]));
    const A = save(cmd.createEntity(world, { type_id: 'polity', name: 'Sol Union' }));
    const B = save(cmd.createEntity(world, { type_id: 'polity', name: 'Vegan League' }));
    save(cmd.claimStars(world, engine, { spaceId, layerId, starIds: [s1, s2], value: A, mode: { kind: 'correct', t: NEG_INF } }));
    save(cmd.claimStars(world, engine, { spaceId, layerId, starIds: [s2], value: B, mode: { kind: 'auto', t: Y(2400) } }));
    save(cmd.setPowerBorder(world, layerId, A, { reach: 6 }));
    reg.closeAll();

    const reg2 = new ProjectRegistry(dir); regs.push(reg2);
    const db2 = reg2.get(info.id);
    const w2 = World.fromSnapshot(db2.snapshot());
    const e2 = new Engine(w2);
    assert.equal(w2.all('entity_type').some((t) => t.id === 'zone'), true, 'a new project knows the keep-clear type');
    assert.deepEqual([e2.claimOf(layerId, s2, Y(2300)).owner, e2.claimOf(layerId, s2, Y(2500)).owner], [A, B]);
    assert.equal(borderSettings(w2.get('layer', layerId)).powers[A].reach, 6);
    assert.equal(borderScene(w2, e2, spaceId, layerId, Y(2500))!.result.ownerAt(6, 0), B);
    // undo the last two steps: the reach, then the change of 2400 (and the event made for it)
    for (let i = 0; i < 2; i++) w2.applyDiffs(db2.undo()!.diffs);
    assert.equal(borderSettings(w2.get('layer', layerId)).powers[A], undefined);
    assert.equal(e2.claimOf(layerId, s2, Y(2500)).owner, A);
    assert.equal(w2.all('event').some((e) => e.name.startsWith('Border changes')), false);
    assert.equal(starScene(w2, spaceId).stars.length, 2);
  } finally {
    for (const r of regs) r.closeAll();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a format 4 project is upgraded to hold borders made from stars, after a backup', () => {
  assert.equal(SCHEMA_VERSION, 16, 'the star maps\' format 6, in the joined numbering (D482)');
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-format5-'));
  const regs: ProjectRegistry[] = [];
  try {
    const reg = new ProjectRegistry(dir); regs.push(reg);
    const info = reg.create('Older');
    const db = reg.get(info.id);
    const world = World.fromSnapshot(db.snapshot());
    const save = <T,>(r: cmd.CommandResult<T>) => { db.commit(r.label, r.diffs, db.journalState().head); return r.result; };
    const spaceId = save(cmd.createStarMap(world, 'Nearby stars'));
    save(cmd.addStars(world, spaceId, [{ x: 1, y: 1, name: 'Hearth' }]));
    const projectDir = db.dir;
    reg.closeAll();
    // Put the file back to what the star maps' format 4 wrote: no keep-clear type, the older format number, and (D482)
    // the entity table without the column only the joined line's files have.
    const dbFile = ProjectDb.databasePath(projectDir);
    const raw = new DatabaseSync(dbFile);
    try {
      raw.exec("DELETE FROM entity_type WHERE id = 'zone'; UPDATE meta SET value = '4' WHERE key = 'schema_version'; DELETE FROM journal; ALTER TABLE entity DROP COLUMN style;");
    } finally { raw.close(); }
    for (const f of readdirSync(join(projectDir, 'backups'))) rmSync(join(projectDir, 'backups', f));
    assert.equal(readSnapshot(dbFile).entity_type!.some((t) => t.id === 'zone'), false);

    const reg2 = new ProjectRegistry(dir); regs.push(reg2);
    const db2 = reg2.get(info.id);
    assert.equal(db2.backups().length, 1, 'the file as it was is backed up before it is changed');
    const snap = db2.snapshot();
    assert.equal(snap.meta!.find((m) => m.key === 'schema_version')!.value, String(SCHEMA_VERSION));
    assert.deepEqual(snap.entity_type!.filter((t) => t.id === 'zone').map((t) => [t.name, t.builtin]), [['Neutral zone or keep-clear area', 1]]);
    assert.equal(snap.star!.length, 1, 'nothing else changed');
    reg2.closeAll();
    // opening again changes nothing more
    const reg3 = new ProjectRegistry(dir); regs.push(reg3);
    assert.equal(reg3.get(info.id).backups().length, 1);
  } finally {
    for (const r of regs) r.closeAll();
    rmSync(dir, { recursive: true, force: true });
  }
});
