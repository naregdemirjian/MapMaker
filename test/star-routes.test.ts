// Routes, places and regions on a star map (file format 6): the commands that make and change them,
// networks, kinds of route, travel and travellers, outlines of regions, the upgrade that turns the
// old lanes into routes, their looks, and saving them in a project.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { World } from '../src/world-model/world.ts';
import { invertDiffs, SCHEMA_VERSION, type MapSpaceRow } from '../src/world-model/schema.ts';
import { ProjectRegistry } from '../src/server/projects.ts';
import * as cmd from '../src/domain/commands.ts';
import { starScene } from '../src/world-model/stars.ts';
import { starMapSettings } from '../src/world-model/star-map.ts';
import {
  routeScene, stopPoints, legDistances, routeLength, travelYears, travelFraction, yearsText, openAt, withinRange, regionOutline, insideOutline,
  outlineArea, convexHull, networkPairs, routeLinks, routeTypesOf, routeTitle, distanceToRoute, BUILTIN_ROUTE_TYPES,
} from '../src/world-model/routes.ts';
import { upgradeRoutesTo6, upgradeSnapshotTo6, upgradedRouteId } from '../src/world-model/star-upgrade.ts';
import { mapLook, resolveLook, shownValue, themeLibrary } from '../src/star-look/look.ts';
import { THEMES } from '../src/star-look/themes.ts';
import { FIELD } from '../src/star-look/fields.ts';
import { passDefsFor } from '../src/presentation/export-driver.ts';
import { defaultShot } from '../src/presentation/sequence.ts';
import { defaultStarCamera } from '../src/render-engine/camera.ts';
import { gregorian } from '../src/core-time/index.ts';

const Y = (y: number) => gregorian.fromCivil({ year: y });
const tables = (w: World) => JSON.stringify(['star_route', 'star_place', 'star_region', 'map_space', 'star'].map((t) => [...w.all(t as 'star')].sort((a, b) => (a.id < b.id ? -1 : 1))));

/** A small map made by hand: five stars along a line, one high above the plane, and one far off. */
function setup() {
  const world = new World();
  const earth = cmd.seedProject(world, 'Routes').result.spaceId;
  const spaceId = cmd.createStarMap(world, 'The Reach', { radiusLy: 40 }).result;
  cmd.addStars(world, spaceId, [
    { x: 0, y: 0, name: 'Hearth' }, { x: 3, y: 0, name: 'Anvil' }, { x: 6, y: 0, name: 'Near' }, { x: 10, y: 0, name: 'Middle' },
    { x: 3, y: 4, z: 12, name: 'High' }, { x: -30, y: 0, name: 'Far' },
  ]);
  const star = (name: string) => { const s = starScene(world, spaceId).stars.find((x) => x.name === name); assert.ok(s, name); return s.id; };
  const things = () => routeScene(world, spaceId);
  const look = () => mapLook(world.get('map_space', spaceId));
  return { world, earth, spaceId, star, things, look, byId: () => starScene(world, spaceId).byId };
}

test('a route runs through many stops, stars or open space, of any kind, and every change is one step to undo', () => {
  const s = setup();
  const before = tables(s.world);
  const add = cmd.addRoute(s.world, s.spaceId, { type: 'trade', stops: [{ star: s.star('Hearth') }, { star: s.star('Anvil') }, { x: 5, y: 2 }, { star: s.star('Middle') }] });
  assert.equal(add.label, 'Add a trade lane between Hearth, 2 more and Middle');
  const r = s.things().routeById.get(add.result)!;
  assert.deepEqual([r.type, r.path, r.stops.length, r.name, r.visible, r.opens, r.travel], ['trade', 'hops', 4, '', true, null, null]);
  assert.equal(routeTitle(r, s.byId()), 'Hearth – Middle', 'a route with no name is called after its ends');
  // A kind's own way of travelling is used unless another is given.
  const jump = cmd.addRoute(s.world, s.spaceId, { type: 'jump', stops: [{ star: s.star('Hearth') }, { star: s.star('Far') }] }).result;
  const walk = cmd.addRoute(s.world, s.spaceId, { type: 'journey', stops: [{ star: s.star('Near') }, { star: s.star('Middle') }], path: 'hops', name: ' The Long Walk ' }).result;
  assert.deepEqual([s.things().routeById.get(jump)!.path, s.things().routeById.get(walk)!.path, s.things().routeById.get(walk)!.name], ['jump', 'hops', 'The Long Walk']);
  // Changes, one step each, in plain words.
  assert.equal(cmd.updateRoute(s.world, add.result, { name: 'Golden Road' }).label, 'Rename the route between Hearth, 2 more and Middle to "Golden Road"');
  assert.equal(cmd.updateRoute(s.world, add.result, { stops: [{ star: s.star('Middle') }, { star: s.star('Hearth') }] }).label, 'Change the stops of "Golden Road"');
  const dated = cmd.updateRoute(s.world, add.result, { opens: Y(2250), closes: Y(2400) });
  assert.equal(dated.label, 'Change "Golden Road"');
  const now = s.things().routeById.get(add.result)!;
  assert.deepEqual([openAt(now, Y(2249)), openAt(now, Y(2250)), openAt(now, Y(2399)), openAt(now, Y(2400))], [false, true, true, false], 'open from its opening, gone from its closing');
  assert.equal(cmd.updateRoute(s.world, add.result, { visible: false }).label, 'Hide "Golden Road"');
  // What cannot be is refused, and nothing is stored.
  const mid = tables(s.world);
  assert.throws(() => cmd.addRoute(s.world, s.spaceId, { stops: [{ star: s.star('Hearth') }] }), /at least two different stops/);
  assert.throws(() => cmd.addRoute(s.world, s.spaceId, { stops: [{ star: s.star('Hearth') }, { star: s.star('Hearth') }] }), /at least two different stops/);
  assert.throws(() => cmd.addRoute(s.world, s.spaceId, { stops: [{ star: s.star('Hearth') }, { x: 60, y: 0 }] }), /outside the map/);
  assert.throws(() => cmd.addRoute(s.world, s.spaceId, { type: 'nonsense', stops: [{ star: s.star('Hearth') }, { star: s.star('Near') }] }), /no longer exists/);
  assert.throws(() => cmd.addRoute(s.world, s.spaceId, { stops: [{ star: 'star_gone' }, { star: s.star('Near') }] }), /no longer exists/);
  assert.throws(() => cmd.updateRoute(s.world, add.result, { opens: Y(2500) }), /open before it closes/);
  assert.throws(() => cmd.updateRoute(s.world, add.result, { travel: { who: 'x', from: Y(2300), to: Y(2300) } }), /set off before arriving/);
  assert.throws(() => cmd.addRoute(s.world, s.earth, { stops: [{ x: 0, y: 0 }, { x: 1, y: 1 }] }), /no longer exists/);
  assert.equal(tables(s.world), mid);
  // Deleting several at once is one step; all of it undoes back to the start.
  const del = cmd.deleteRoutes(s.world, [add.result, jump, walk]);
  assert.equal(del.label, 'Delete 3 routes');
  assert.equal(s.things().routes.length, 0);
  s.world.applyDiffs(invertDiffs(del.diffs));
  assert.equal(tables(s.world), mid);
  // Taking the routes away again leaves the map as it was before them.
  cmd.deleteRoutes(s.world, [add.result, jump, walk]);
  assert.equal(tables(s.world), before);
});

test('deleting stars takes them out of routes (a route left with one stop goes), with the places at them, and narrows regions', () => {
  const s = setup();
  const long = cmd.addRoute(s.world, s.spaceId, { stops: [{ star: s.star('Hearth') }, { star: s.star('Anvil') }, { star: s.star('Near') }] }).result;
  const short = cmd.addRoute(s.world, s.spaceId, { stops: [{ star: s.star('Anvil') }, { star: s.star('Near') }] }).result;
  const station = cmd.addPlace(s.world, s.spaceId, { kind: 'station', starId: s.star('Anvil'), name: 'Dock' }).result;
  const free = cmd.addPlace(s.world, s.spaceId, { kind: 'marker', x: 1, y: 1 }).result;
  const wrap = cmd.addRegion(s.world, s.spaceId, { kind: 'nebula', stars: [s.star('Anvil'), s.star('Near')] }).result;
  const solo = cmd.addRegion(s.world, s.spaceId, { kind: 'rift', stars: [s.star('Anvil')] }).result;
  cmd.setLook(s.world, s.spaceId, { level: 'route', id: short }, { 'lanes.width': 4 });
  cmd.setLook(s.world, s.spaceId, { level: 'place', id: station }, { 'place.scale': 2 });
  const before = tables(s.world);
  const del = cmd.deleteStars(s.world, [s.star('Anvil')]);
  const t = s.things();
  assert.deepEqual(t.routeById.get(long)!.stops.map((x) => ('star' in x ? s.byId().get(x.star)!.name : '?')), ['Hearth', 'Near']);
  assert.equal(t.routeById.has(short), false, 'a route with one stop left is no route');
  assert.deepEqual([t.placeById.has(station), t.placeById.has(free)], [false, true]);
  assert.deepEqual([t.regionById.get(wrap)!.stars!.length, t.regionById.has(solo)], [1, false]);
  assert.deepEqual([s.look().routes, s.look().places], [{}, {}], 'their looks go with them');
  s.world.applyDiffs(invertDiffs(del.diffs));
  assert.equal(tables(s.world), before, 'undo brings everything back');
});

test('networks: every pair within a distance, the shortest web, or each to its nearest, measured in space; pairs already joined are left', () => {
  const s = setup();
  const scene = starScene(s.world, s.spaceId);
  const line = ['Hearth', 'Anvil', 'Near', 'Middle'].map((n) => scene.byId.get(s.star(n))!);
  const within = networkPairs(line, { kind: 'within', distance: 4 });
  assert.deepEqual(within.map((p) => [p.a.name, p.b.name, p.distance]), [['Hearth', 'Anvil', 3], ['Anvil', 'Near', 3], ['Near', 'Middle', 4]]);
  const web = networkPairs(scene.stars, { kind: 'web' });
  assert.equal(web.length, scene.stars.length - 1, 'a web joins n stars with n − 1 routes');
  // Every star is reached.
  const reached = new Set([web[0].a.id]);
  for (let k = 0; k < web.length; k++) for (const p of web) if (reached.has(p.a.id) || reached.has(p.b.id)) { reached.add(p.a.id); reached.add(p.b.id); }
  assert.equal(reached.size, scene.stars.length);
  // High looks close to Anvil on the map but is 12 light-years above it: the web does not join them.
  assert.ok(!web.some((p) => [p.a.name, p.b.name].sort().join() === 'Anvil,High' && p.distance < 12));
  const nearest = networkPairs(line, { kind: 'nearest', count: 1 });
  assert.deepEqual(nearest.map((p) => [p.a.name, p.b.name]).sort(), [['Anvil', 'Near'], ['Hearth', 'Anvil'], ['Near', 'Middle']].sort());
  // As a command: one step, with the pairs already joined skipped.
  cmd.toggleStarLane(s.world, s.spaceId, s.star('Hearth'), s.star('Anvil'));
  const made = cmd.addNetwork(s.world, s.spaceId, line.map((x) => x.id), { kind: 'within', distance: 4 });
  assert.equal(made.label, 'Join 4 stars with 2 lanes');
  assert.equal(made.result.length, 2);
  assert.equal(routeLinks(s.things().routes).length, 3);
  assert.throws(() => cmd.addNetwork(s.world, s.spaceId, line.map((x) => x.id), { kind: 'within', distance: 4 }), /without a route already/);
  assert.throws(() => cmd.addNetwork(s.world, s.spaceId, [line[0].id], { kind: 'web' }), /at least two stars/);
  // Of another kind, the same pairs can be joined again.
  assert.equal(cmd.addNetwork(s.world, s.spaceId, line.map((x) => x.id), { kind: 'web' }, 'patrol').result.length, 3);
  s.world.applyDiffs(invertDiffs(made.diffs));
  assert.equal(s.things().routes.filter((r) => r.type === 'lane').length, 1);
});

test('kinds of route: the built-in ones, and a map\'s own, added, renamed, kept while in use and deleted with their looks', () => {
  const s = setup();
  assert.deepEqual(routeTypesOf([]).map((t) => t.id), ['lane', 'trade', 'jump', 'patrol', 'frontier', 'journey']);
  const add = cmd.addRouteType(s.world, s.spaceId, '  Smugglers\' run ');
  assert.equal(add.label, 'Add the kind of route "Smugglers\' run"');
  const id = add.result;
  assert.ok(id.startsWith('rtype_'));
  assert.deepEqual(starMapSettings(s.world.get('map_space', s.spaceId))!.routeTypes, [{ id, name: 'Smugglers\' run' }]);
  assert.throws(() => cmd.addRouteType(s.world, s.spaceId, 'trade lane'), /already a kind of route called/);
  assert.throws(() => cmd.addRouteType(s.world, s.spaceId, '  '), /Give the kind of route a name/);
  assert.equal(cmd.renameRouteType(s.world, s.spaceId, id, 'Black run').label, 'Rename the kind of route "Smugglers\' run" to "Black run"');
  assert.throws(() => cmd.renameRouteType(s.world, s.spaceId, 'trade', 'Gold'), /keep their names/);
  assert.throws(() => cmd.deleteRouteType(s.world, s.spaceId, 'lane'), /cannot be deleted/);
  const r = cmd.addRoute(s.world, s.spaceId, { type: id, stops: [{ star: s.star('Hearth') }, { star: s.star('Far') }] }).result;
  assert.equal(s.things().routeById.get(r)!.path, 'hops', 'a kind of the map\'s own travels from stop to stop');
  cmd.setLook(s.world, s.spaceId, { level: 'routeKind', id }, { 'lanes.colour': '#123456' });
  assert.throws(() => cmd.deleteRouteType(s.world, s.spaceId, id), /A route is of the kind "Black run"/);
  cmd.updateRoute(s.world, r, { type: 'trade' });
  const del = cmd.deleteRouteType(s.world, s.spaceId, id);
  assert.equal(del.label, 'Delete the kind of route "Black run"');
  assert.deepEqual([starMapSettings(s.world.get('map_space', s.spaceId))!.routeTypes, s.look().routeKinds], [[], {}]);
  s.world.applyDiffs(invertDiffs(del.diffs));
  assert.deepEqual(s.look().routeKinds, { [id]: { 'lanes.colour': '#123456' } }, 'undo brings the kind and its look back');
});

test('places: at a star or in open space; range rings round stars; text needs words; set loose and moved', () => {
  const s = setup();
  const station = cmd.addPlace(s.world, s.spaceId, { kind: 'station', starId: s.star('Near'), name: 'Gateway' });
  assert.equal(station.label, 'Add the station "Gateway"');
  const p = s.things().placeById.get(station.result)!;
  assert.deepEqual([p.starId, p.x, p.y, p.size, p.kind], [s.star('Near'), 6, 0, 1, 'station']);
  assert.equal(cmd.addPlace(s.world, s.spaceId, { kind: 'battle', x: 2, y: -3, opens: Y(2310) }).label, 'Add a battle');
  const marker = cmd.addPlace(s.world, s.spaceId, { kind: 'marker', x: 1, y: 1 }).result;
  assert.equal(s.things().placeById.get(marker)!.symbol, 'diamond', 'a marker starts as a diamond');
  const text = cmd.addPlace(s.world, s.spaceId, { kind: 'text', x: 0, y: 5, text: 'THE DARK REACHES', angle: 400, bend: 3, size: 99 });
  assert.equal(text.label, 'Add the text "THE DARK REACHES"');
  const t = s.things().placeById.get(text.result)!;
  assert.deepEqual([t.angle, t.bend, t.size], [40, 1, 6], 'turn, bend and size are kept to what can be drawn');
  const ring = cmd.addPlace(s.world, s.spaceId, { kind: 'range', starId: s.star('Hearth'), radius: 6.5 }).result;
  const scene = starScene(s.world, s.spaceId);
  assert.deepEqual(withinRange(scene.byId.get(s.star('Hearth'))!, 6.5, scene.stars, s.star('Hearth')).map((x) => x.name), ['Anvil', 'Near'], 'measured in space: High is 12 light-years up');
  assert.throws(() => cmd.addPlace(s.world, s.spaceId, { kind: 'range', x: 1, y: 1 }), /drawn round a star/);
  assert.throws(() => cmd.addPlace(s.world, s.spaceId, { kind: 'text', x: 1, y: 1, text: '  ' }), /Write the words/);
  assert.throws(() => cmd.addPlace(s.world, s.spaceId, { kind: 'station', x: 100, y: 0 }), /outside the map/);
  assert.throws(() => cmd.addPlace(s.world, s.spaceId, { kind: 'marker', x: 0, y: 0, symbol: 'unicorn' }), /no such symbol/);
  assert.throws(() => cmd.updatePlace(s.world, ring, { starId: '' }), /drawn round a star/);
  // Set loose: it stays where it was, in open space; then moved, then put at another star.
  assert.equal(cmd.updatePlace(s.world, station.result, { starId: '' }).label, 'Move the station "Gateway"');
  assert.deepEqual([s.things().placeById.get(station.result)!.starId, s.things().placeById.get(station.result)!.x], ['', 6]);
  cmd.updatePlace(s.world, station.result, { x: 7.12345, y: -1 });
  assert.deepEqual([s.things().placeById.get(station.result)!.x, s.things().placeById.get(station.result)!.y], [7.123, -1]);
  cmd.updatePlace(s.world, station.result, { starId: s.star('Middle') });
  assert.deepEqual([s.things().placeById.get(station.result)!.starId, s.things().placeById.get(station.result)!.x], [s.star('Middle'), 10]);
  assert.equal(cmd.updatePlace(s.world, station.result, { name: 'Far Gate' }).label, 'Rename the station "Gateway" to "Far Gate"');
  const del = cmd.deletePlaces(s.world, [station.result, marker]);
  assert.equal(del.label, 'Delete 2 places');
  s.world.applyDiffs(invertDiffs(del.diffs));
  assert.equal(s.things().places.length, 5);
});

test('regions: drawn by hand or wrapped round stars, keeping a margin clear round every one', () => {
  const s = setup();
  const drawn = cmd.addRegion(s.world, s.spaceId, { kind: 'hazard', points: [[0, 0], [4, 0], [4, 4], [0, 4]], name: 'The Shoals' });
  assert.equal(drawn.label, 'Add the hazard "The Shoals"');
  const d = s.things().regionById.get(drawn.result)!;
  assert.deepEqual([d.points!.length, d.stars, outlineArea(regionOutline(d, s.byId()))], [4, null, 16]);
  assert.ok(insideOutline(2, 2, d.points!) && !insideOutline(5, 2, d.points!));
  const wrapped = cmd.addRegion(s.world, s.spaceId, { kind: 'nebula', stars: [s.star('Hearth'), s.star('Near'), s.star('High')], margin: 2 }).result;
  const w = s.things().regionById.get(wrapped)!;
  const ring = regionOutline(w, s.byId());
  for (const name of ['Hearth', 'Near', 'High']) {
    const st = s.byId().get(s.star(name))!;
    assert.ok(insideOutline(st.x, st.y, ring), `${name} is inside`);
    // Every point of the outline is at least nearly the margin away from every star (24-sided circles).
    for (const [x, y] of ring) assert.ok(Math.hypot(x - st.x, y - st.y) > 2 * Math.cos(Math.PI / 24) - 1e-9);
  }
  assert.ok(!insideOutline(10, 0, ring), 'Middle is outside');
  assert.equal(convexHull([[0, 0], [1, 1], [2, 0], [1, 0.2], [1, -1]]).length, 4);
  assert.throws(() => cmd.addRegion(s.world, s.spaceId, { kind: 'zone', points: [[0, 0], [1, 1]] }), /at least three points/);
  assert.throws(() => cmd.addRegion(s.world, s.spaceId, { kind: 'zone', stars: [] }), /Choose the stars/);
  assert.throws(() => cmd.addRegion(s.world, s.spaceId, { kind: 'zone', stars: [s.star('Hearth')], margin: 0 }), /margin/);
  assert.throws(() => cmd.addRegion(s.world, s.spaceId, { kind: 'cloud' as 'zone', stars: [s.star('Hearth')] }), /no such kind/);
  assert.equal(cmd.updateRegion(s.world, wrapped, { margin: 5 }).label, 'Change a nebula');
  assert.equal(cmd.updateRegion(s.world, drawn.result, { points: [[0, 0], [8, 0], [0, 8]] }).label, 'Reshape the hazard "The Shoals"');
  assert.equal(outlineArea(regionOutline(s.things().regionById.get(drawn.result)!, s.byId())), 32);
  const del = cmd.deleteRegions(s.world, [wrapped]);
  s.world.applyDiffs(invertDiffs(del.diffs));
  assert.equal(s.things().regionById.get(wrapped)!.margin, 5);
});

test('travel: lengths count height, a speed or a traveller gives a time, and the traveller moves between its dates', () => {
  const s = setup();
  const id = cmd.addRoute(s.world, s.spaceId, { stops: [{ star: s.star('Hearth') }, { star: s.star('Anvil') }, { star: s.star('High') }] }).result;
  let r = s.things().routeById.get(id)!;
  const pts = stopPoints(r, s.byId());
  assert.deepEqual(legDistances(pts), [3, Math.hypot(4, 12)]);
  assert.equal(routeLength(pts), 3 + Math.hypot(4, 12));
  assert.equal(travelYears(r, routeLength(pts)), null, 'no speed and no traveller: no time');
  cmd.updateRoute(s.world, id, { speed: 2 });
  r = s.things().routeById.get(id)!;
  assert.equal(travelYears(r, 10), 5);
  assert.equal(travelYears({ ...r, path: 'jump' }, 10), 0, 'a jump takes no time');
  assert.deepEqual([yearsText(0), yearsText(0.5 / 365.25), yearsText(10 / 365.25), yearsText(0.5), yearsText(3.25), yearsText(42.4)], ['at once', '12 h', '10 d', '6 mo', '3 y 3 mo', '42 y']);
  const send = cmd.updateRoute(s.world, id, { travel: { who: ' The First Fleet ', from: Y(2300), to: Y(2310) }, speed: 0 });
  assert.equal(send.label, 'Change the route between Hearth, 1 more and High');
  r = s.things().routeById.get(id)!;
  assert.equal(r.travel!.who, 'The First Fleet');
  assert.ok(Math.abs(travelYears(r, 1)! - 10) < 0.01, 'with no speed, the traveller\'s own dates give the time');
  assert.deepEqual([travelFraction(r, Y(2300)), travelFraction(r, Y(2310))], [0, 1]);
  assert.ok(Math.abs(travelFraction(r, Y(2305))! - 0.5) < 0.001);
  assert.ok(travelFraction(r, Y(2290))! < 0 && travelFraction(r, Y(2320))! > 1);
  assert.equal(cmd.updateRoute(s.world, id, { travel: null }).label, 'Take the traveller off the route between Hearth, 1 more and High');
  assert.equal(travelFraction(s.things().routeById.get(id)!, Y(2305)), null);
  assert.ok(Math.abs(distanceToRoute(1.5, 1, stopPoints(r, s.byId()))! - 1) < 1e-9, 'how far a point is from the drawn line (for picking it)');
});

test('format 6: the old lanes become routes of the kind "Lane", their switches become settings of the look, the same rows every time', () => {
  assert.equal(SCHEMA_VERSION, 16); // the star maps' format 6, in the joined numbering (D482)
  const space = (id: string, stars: Record<string, unknown>, look?: Record<string, unknown>): MapSpaceRow => ({
    id, name: id, kind: 'plane', parent_space_id: null, body_id: null, radius_m: null, unit: 'ly', root_face: 1, sort_order: 1,
    settings: JSON.stringify({ projection: 'starPlane', stars, ...(look ? { look } : {}), custom: 'kept' }),
  } as MapSpaceRow);
  const spaces = [
    space('space_a', { radiusLy: 30, lanes: [['star_2', 'star_1'], ['star_1', 'star_2'], ['star_1', 'star_gone'], ['star_3', 'star_3'], 'junk', ['star_1', 'star_3']], laneArcs: false, laneDistances: false }, { theme: 'atlas', set: { 'names.size': 2 } }),
    space('space_b', { radiusLy: 20, lanes: [], laneArcs: true, laneDistances: true }),
    space('space_c', { radiusLy: 20 }),
  ];
  const ids = new Set(['star_1', 'star_2', 'star_3']);
  const up = upgradeRoutesTo6(spaces, ids);
  assert.deepEqual(up.spaces.map((c) => c.after.id), ['space_a', 'space_b'], 'a map that never had lanes is left alone');
  assert.deepEqual(up.routes.map((r) => [r.id, r.space_id, r.type, r.path, JSON.parse(r.stops)]), [
    [upgradedRouteId('space_a', 1), 'space_a', 'lane', 'hops', [{ star: 'star_1' }, { star: 'star_2' }]],
    [upgradedRouteId('space_a', 2), 'space_a', 'lane', 'hops', [{ star: 'star_1' }, { star: 'star_3' }]],
  ], 'one route per pair, none to a star that is gone or to itself');
  const a = JSON.parse(up.spaces[0].after.settings);
  assert.deepEqual([a.stars, a.look, a.custom], [{ radiusLy: 30 }, { theme: 'atlas', set: { 'names.size': 2, 'lanes.arcs': false, 'lanes.label': 'none' } }, 'kept']);
  const b = JSON.parse(up.spaces[1].after.settings);
  assert.deepEqual([b.stars, b.look], [{ radiusLy: 20 }, undefined], 'switches left on add nothing to the look');
  assert.equal(up.lanesMoved, true);
  assert.deepEqual(upgradeRoutesTo6(spaces, ids), up, 'the same rows every time, so older backups compare cleanly');
  const snap = upgradeSnapshotTo6({ map_space: spaces, star: [...ids].map((id) => ({ id })) as never });
  assert.deepEqual([snap.star_route!.length, JSON.parse(snap.map_space![2].settings).custom], [2, 'kept']);
});

test('looks: a kind of route over every route, one route over its kind; every theme gives the kinds their own look', () => {
  const s = setup();
  const trade = cmd.addRoute(s.world, s.spaceId, { type: 'trade', stops: [{ star: s.star('Hearth') }, { star: s.star('Near') }] }).result;
  const lane = cmd.addRoute(s.world, s.spaceId, { stops: [{ star: s.star('Near') }, { star: s.star('Middle') }] }).result;
  const library = themeLibrary(s.world);
  const base = resolveLook(s.look());
  assert.notEqual(base.route(trade, 'trade').colour, base.route(lane, 'lane').colour, 'a trade lane looks different from a plain lane');
  assert.equal(base.route(lane, 'lane').label, 'distance');
  assert.equal(shownValue(s.look(), library, { level: 'route', id: trade }, 'lanes.colour', { type: 'trade' }).from, 'theme');
  assert.equal(cmd.setLook(s.world, s.spaceId, { level: 'routeKind', id: 'trade' }, { 'lanes.width': 5 }).label, 'Change "Width" in the look of every trade lane');
  cmd.setLook(s.world, s.spaceId, { level: 'route', id: trade }, { 'lanes.dash': 'dotted' });
  cmd.setLook(s.world, s.spaceId, { level: 'map' }, { 'lanes.glow': 0.9 });
  const now = resolveLook(s.look());
  assert.deepEqual([now.route(trade, 'trade').width, now.route(trade, 'trade').dash, now.route(trade, 'trade').glow], [5, 'dotted', 0.9]);
  assert.deepEqual([now.route(lane, 'lane').width === 5, now.route(lane, 'lane').dash], [false, 'solid']);
  assert.deepEqual([shownValue(s.look(), library, { level: 'route', id: trade }, 'lanes.width', { type: 'trade' }).from, shownValue(s.look(), library, { level: 'route', id: trade }, 'lanes.dash', { type: 'trade' }).own], ['routeKind', true]);
  // Places and regions take the map's settings, and their own.
  const place = cmd.addPlace(s.world, s.spaceId, { kind: 'battle', starId: s.star('Far') }).result;
  const region = cmd.addRegion(s.world, s.spaceId, { kind: 'nebula', stars: [s.star('Far')] }).result;
  cmd.setLook(s.world, s.spaceId, { level: 'place', id: place }, { 'place.scale': 2.5 });
  cmd.setLook(s.world, s.spaceId, { level: 'region', id: region }, { 'region.colour': '#ff00ff', 'region.clouds': 0.1 });
  const l = resolveLook(s.look());
  assert.deepEqual([l.place(place, 'battle').scale, l.place(place, 'battle').colour === l.str('places.battle'), l.region(region, 'nebula').colour, l.region(region, 'nebula').clouds], [2.5, true, '#ff00ff', 0.1]);
  assert.throws(() => cmd.setLook(s.world, s.spaceId, { level: 'route', id: trade }, { 'place.scale': 2 }), /cannot be set here/);
  // Every shipped theme sets a look for the kinds, with values each setting can take.
  for (const t of THEMES) {
    for (const kind of BUILTIN_ROUTE_TYPES.filter((k) => k.id !== 'lane')) assert.ok(Object.keys(t.routeKinds[kind.id] ?? {}).length > 0, `${t.name} gives ${kind.name} a look`);
    for (const values of Object.values(t.routeKinds)) for (const key of Object.keys(values)) assert.equal(FIELD.get(key)?.per, 'route', `${t.name}: ${key} is a setting of routes`);
  }
});

test('the passes of a star map include regions, routes, places and the legend; a project with all of them saves and reopens whole', () => {
  const s = setup();
  const names = passDefsFor(s.world, defaultShot(s.spaceId, defaultStarCamera(50), gregorian.fromCivil({ year: 2000 }), gregorian.fromCivil({ year: 2001 }))).map((d) => d.name);
  assert.deepEqual(['regions', 'routes', 'places', 'legend'].filter((n) => !names.includes(n)), []);
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-routes-'));
  const regs: ProjectRegistry[] = [];
  try {
    const reg = new ProjectRegistry(dir); regs.push(reg);
    const info = reg.create('With routes');
    const db = reg.get(info.id);
    const world = World.fromSnapshot(db.snapshot());
    const save = <T,>(r: cmd.CommandResult<T>) => { db.commit(r.label, r.diffs, db.journalState().head); return r.result; };
    const spaceId = save(cmd.createStarMap(world, 'Nearby stars'));
    const [a, b, c] = save(cmd.addStars(world, spaceId, [{ x: 0, y: 0, name: 'One' }, { x: 5, y: 0, name: 'Two' }, { x: 0, y: 5, name: 'Three' }]));
    const kind = save(cmd.addRouteType(world, spaceId, 'Pilgrim road'));
    const route = save(cmd.addRoute(world, spaceId, { type: kind, stops: [{ star: a }, { star: b }, { x: 3, y: 3 }, { star: c }], name: 'The Way', opens: Y(2200), travel: { who: 'Pilgrims', from: Y(2210), to: Y(2215) } }));
    save(cmd.addPlace(world, spaceId, { kind: 'text', x: 1, y: -2, text: 'Here be dragons', bend: 0.4 }));
    save(cmd.addRegion(world, spaceId, { kind: 'rift', stars: [a, b], margin: 1.5, name: 'The Gap' }));
    save(cmd.setStarMapOptions(world, spaceId, { title: 'The Pilgrim Lands', subtitle: '2215' }));
    reg.closeAll();
    const reg2 = new ProjectRegistry(dir); regs.push(reg2);
    const db2 = reg2.get(info.id);
    const w2 = World.fromSnapshot(db2.snapshot());
    const t = routeScene(w2, spaceId);
    const r = t.routeById.get(route)!;
    assert.deepEqual([r.name, r.type, r.stops.length, r.opens?.day, r.travel?.who, r.travel?.to.day], ['The Way', kind, 4, Y(2200).day, 'Pilgrims', Y(2215).day]);
    assert.deepEqual([t.places[0].text, t.places[0].bend, t.regions[0].name, t.regions[0].margin], ['Here be dragons', 0.4, 'The Gap', 1.5]);
    assert.deepEqual([starMapSettings(w2.get('map_space', spaceId))!.title, starMapSettings(w2.get('map_space', spaceId))!.routeTypes[0].name], ['The Pilgrim Lands', 'Pilgrim road']);
    // Undo walks back through the title, the region, the text and the route, one step at a time.
    for (let i = 0; i < 4; i++) w2.applyDiffs(db2.undo()!.diffs);
    assert.deepEqual([routeScene(w2, spaceId).routes.length, routeScene(w2, spaceId).places.length, routeScene(w2, spaceId).regions.length], [0, 0, 0]);
  } finally {
    for (const r of regs) r.closeAll();
    rmSync(dir, { recursive: true, force: true });
  }
});
