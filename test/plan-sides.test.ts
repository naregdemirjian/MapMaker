// The two sides of the window (D666): the map in Plan is Work's own, every place on the same pixel, with more of it round
// the edges; a copy of a map to try changes on never reaches the project; the key that turns the window over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeView, widerView, lonLatToScreen, screenToLonLat, panCamera, metresPerPixel, NO_ROOM, type Camera } from '../src/render-engine/camera.ts';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import { gregorian, NEG_INF } from '../src/core-time/index.ts';
import { lonLatToVec } from '../src/geo-kernel/vec.ts';
import * as cmd from '../src/domain/commands.ts';
import { makeSpaceView, widerSpace, ownFrame, turnChart } from '../src/space/space-view.ts';
import { turnsOver, mapAloneKey } from '../src/ui/plan/turn.ts';
import { atRest } from '../src/ui/plan/rest.ts';
import { ring, square } from './helpers.ts';

const CAMERAS: Array<[string, Camera]> = ([
  ['naturalEarth', 0], ['naturalEarth', 25], ['equirectangular', 0], ['mercator', -70], ['orthographic', 15], ['orthographicNorth', 0], ['starPlane', 40], ['flat', 0], ['flat', 30],
] as Array<[string, number]>).map(([projection, rotation]) => [`${projection} turned ${rotation}`, { projection, lon: projection === 'flat' || projection === 'starPlane' ? 1 : 40, lat: projection === 'flat' || projection === 'starPlane' ? 2 : 30, zoom: projection === 'flat' ? 5 : 2, rotation, tilt: projection === 'starPlane' ? 40 : 0 } as Camera]);

test('a wider view: every place stays on its own pixel, moved only by the room on the left and above', () => {
  const room = { left: 137, top: 22, right: 411, bottom: 60 };
  for (const [name, cam] of CAMERAS) {
    const v = makeView(cam, 1100, 760), w = widerView(makeView(cam, 1100, 760), room);
    assert.deepEqual([w.width, w.height, w.unit], [1648, 842, v.unit], name);
    let seen = 0;
    for (const [x, y] of [[550, 380], [100, 90], [900, 600], [30, 700], [1050, 40]]) {
      const ll = screenToLonLat(v, x, y);
      if (!ll) continue;
      seen++;
      const p = lonLatToScreen(w, ll[0], ll[1]), q = screenToLonLat(w, x + room.left, y + room.top);
      assert.ok(p && Math.hypot(p[0] - x - room.left, p[1] - y - room.top) < 1e-3, `${name}: ${p} for ${x},${y}`);
      assert.ok(q && Math.abs(q[0] - ll[0]) < 1e-6 && Math.abs(q[1] - ll[1]) < 1e-6, `${name}: read back`);
    }
    assert.ok(seen >= 2, `${name}: ${seen} places seen`);
    // Dragged by the hand and measured, it is the same map too.
    const a = panCamera(cam, v, 33, -12), b = panCamera(cam, w, 33, -12);
    assert.ok(Math.abs(a.lon - b.lon) < 1e-9 && Math.abs(a.lat - b.lat) < 1e-9, `${name}: dragged`);
    assert.ok(Math.abs(metresPerPixel(v, 6371) - metresPerPixel(w, 6371)) < 1e-6 * metresPerPixel(v, 6371) || !Number.isFinite(metresPerPixel(v, 6371)), `${name}: scale`);
  }
  const v = makeView(CAMERAS[0][1], 1100, 760);
  assert.equal(widerView(v, NO_ROOM), v, 'no room: the view itself');
});

const D = (y: number) => gregorian.fromCivil({ year: y, month: 1, day: 1 });
function lands() {
  const world = new World(), space = cmd.seedProject(world, 'Lands').result.spaceId, layer = world.all('layer')[0].id, engine = new Engine(world);
  const [A, B] = ['Aria', 'Bel'].map((name) => cmd.createEntity(world, { type_id: 'polity', name }).result);
  for (const [lon, v] of [[5, A], [15, B]] as const) cmd.paintTerritory(world, engine, { spaceId: space, layerId: layer, ring: ring(square(lon, 0, 5)), value: v, snap: 1e-7, mode: { kind: 'correct', t: NEG_INF } });
  return { world, space, layer, A, B };
}
const rowsOf = (w: World) => JSON.stringify(['entity', 'event', 'effect', 'vertex', 'segment', 'face'].map((t) => { try { return w.all(t as 'entity').map((r) => JSON.stringify(r)).sort(); } catch { return []; } }));

test('a wider view of space: every star stays on its own pixel, and a chart turns about the same middle', () => {
  const room = { left: 137, top: 22, right: 411, bottom: 60 }, cam = { projection: 'orthographic', lon: 30, lat: 35, zoom: 1.4, rotation: 12 } as unknown as Camera;
  for (const chart of [false, true]) {
    const v = makeSpaceView(cam, 1100, 760, 50, chart), w = widerSpace(v, room);
    assert.deepEqual([w.width, w.height, w.unit, w.scale], [1648, 842, v.unit, v.scale]);
    assert.deepEqual(ownFrame(w), { x: 137, y: 22, w: 1100, h: 760 });
    for (const p of [[0, 0, 0], [12, -7, 3], [-30, 18, -9], [5, 41, 20]] as Array<[number, number, number]>) {
      const a = v.project(p), b = w.project(p);
      assert.ok(a && b && Math.hypot(b[0] - a[0] - room.left, b[1] - a[1] - room.top) < 1e-9 && a[2] === b[2]);
    }
    assert.deepEqual(turnChart(cam, w, 300 + room.left, 200 + room.top, 420 + room.left, 260 + room.top), turnChart(cam, v, 300, 200, 420, 260));
  }
  assert.equal(widerSpace(makeSpaceView(cam, 1100, 760, 50), NO_ROOM).own, undefined);
});

test('a copy of a map: changed as the project is changed, with the same outcome, and the project never learns of it', () => {
  const s = lands(), before = rowsOf(s.world), rev = s.world.revision, arr = s.world.arrangement(s.space), held = [arr.segments.size, arr.faces.size, arr.vertices.size];
  const split = (w: World) => cmd.splitTerritory(w, new Engine(w), { spaceId: s.space, layerId: s.layer, line: [lonLatToVec(5, -8), lonLatToVec(5, 8)], pick: lonLatToVec(3, 0), t: D(1900), snap: 1e-7, to: { name: 'West' }, mode: { kind: 'correct', t: NEG_INF } });
  const copy = s.world.copyFor(s.space), r = split(copy).result, at = (w: World, lon: number) => { const v = new Engine(w).valueAtPoint(s.space, s.layer, lonLatToVec(lon, 0), D(1900)); return v ? w.get('entity', v)?.name ?? v : null; };
  assert.deepEqual([2, 8, 15].map((x) => at(copy, x)), ['West', 'Aria', 'Bel']);
  assert.equal(copy.get('entity', r.owner)?.name, 'West');
  // The project: as it was, to the row, and it can be changed on its own.
  assert.deepEqual([2, 8, 15].map((x) => at(s.world, x)), ['Aria', 'Aria', 'Bel']);
  assert.equal(rowsOf(s.world), before);
  assert.equal(s.world.revision, rev);
  assert.deepEqual([arr.segments.size, arr.faces.size, arr.vertices.size], held);
  split(s.world);
  assert.deepEqual([2, 8, 15].map((x) => at(s.world, x)), ['West', 'Aria', 'Bel']);
  // The two maps hold the same parcels, and the copy goes on being changed.
  const again = copy.arrangement(s.space);
  assert.deepEqual([again.segments.size, again.faces.size, again.vertices.size], [arr.segments.size, arr.faces.size, arr.vertices.size]);
  cmd.mergeTerritory(copy, new Engine(copy), { spaceId: s.space, layerId: s.layer, ids: [r.owner, s.A, s.B], into: s.B, t: D(1900), mode: { kind: 'correct', t: NEG_INF } });
  assert.deepEqual([2, 8, 15].map((x) => at(copy, x)), ['Bel', 'Bel', 'Bel']);
  assert.deepEqual([2, 8, 15].map((x) => at(s.world, x)), ['West', 'Aria', 'Bel']);
});

const K = (key: string, code: string, held: Partial<Record<'shiftKey' | 'metaKey' | 'ctrlKey' | 'altKey', boolean>> = {}) => ({ key, code, shiftKey: false, metaKey: false, ctrlKey: false, altKey: false, ...held });

test('the key that turns the window over: \\ however a keyboard writes it, and the key at its place where it writes something else', () => {
  assert.ok(turnsOver(K('\\', 'Backslash')));
  assert.ok(turnsOver(K('\\', 'Backslash'), true), 'also while writing');
  assert.ok(turnsOver(K('\\', 'Minus', { ctrlKey: true, altKey: true }), true), 'AltGr and a key (a German keyboard)');
  assert.ok(turnsOver(K('\\', 'IntlBackslash')), 'a British keyboard');
  assert.ok(turnsOver(K('#', 'Backslash')), 'the key at its place');
  assert.ok(!turnsOver(K('#', 'Backslash'), true), 'but while writing it writes its letter');
  assert.ok(!turnsOver(K('|', 'Backslash', { shiftKey: true })) && !turnsOver(K('\\', 'Backslash', { metaKey: true })) && !turnsOver(K('/', 'Slash')));
  assert.ok(mapAloneKey(K('|', 'Backslash', { shiftKey: true })) && !mapAloneKey(K('\\', 'Backslash')) && !mapAloneKey(K('\\', 'Slash', { shiftKey: true })));
});

/** A thing on the page, as `closest` finds it: what holds it, outermost last. */
function on(...chain: Array<{ rest?: true; looks?: string }>): Element {
  return { closest: (sel: string) => { const f = chain.find((c) => (sel === '.at-rest' ? c.rest : c.looks !== undefined)); return f ? { getAttribute: () => f.looks ?? null } : null; } } as unknown as Element;
}
test('what stays in sight in Plan is looked at, never changed: only what is marked as looking works there', () => {
  assert.equal(atRest(on({}), 'click'), false, 'Plan\'s own controls work');
  assert.equal(atRest(on({}, { rest: true }), 'click'), true, 'a panel of Work\'s is at rest');
  assert.equal(atRest(on({ looks: '' }, { rest: true }), 'click'), false, 'what only looks works');
  assert.equal(atRest(on({ looks: '' }, { rest: true }), 'contextmenu'), true, 'but its menu, which changes things, does not');
  assert.equal(atRest(on({ looks: '' }, { rest: true }), 'dblclick'), true);
  assert.equal(atRest(on({ looks: 'no' }, { looks: '' }, { rest: true }), 'click'), true, 'one within it that changes something');
  assert.equal(atRest(on({ looks: 'all' }, { rest: true }), 'contextmenu'), false, 'the Timeline\'s own picture knows Plan itself');
  assert.equal(atRest(null, 'click'), false);
});
