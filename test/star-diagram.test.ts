// (D6018) The template "Route diagram": it resolves to its own drawings, through the templates' table; every look
// before it keeps its drawings and has the new general switches off; every setting it brought is whole and shown
// only with its drawing; and the diagram's arithmetic is proved: a route's colour by the routes' own order, the
// places of lines that share a leg, where they pass a stop and how they part, a stop's disc, a leg's length and
// whether its pill has room, the key's line of a route.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIELD, fieldInUse, type LookValue } from '../src/star-look/fields.ts';
import { THEMES, THEME_BY_ID, themeProblem } from '../src/star-look/themes.ts';
import { resolveLook, withTheme, withValues, galleryGroups, themeList, EMPTY_LOOK } from '../src/star-look/look.ts';
import { frameRoomOf, hasFrame } from '../src/star-look/frame-room.ts';
import { legLengthText } from '../src/star-look/star-data.ts';
import { difference, luminance } from '../src/star-look/colour.ts';
import { legDistances, routeLength, type StopPoint } from '../src/world-model/routes.ts';
import {
  DIAGRAM_COLOURS, paletteOf, routeColours, stopKey, runsForward, bundleKey, sideBySide, bundlesOf, legOffset, leftOf, stationStep, partShare, offsetPath,
  stopKindOf, stopSizes, stopDisc, farthestPair, pillFits, pillBox, firstFree, coverCost, routeFacts, listed, type LegRef,
} from '../src/star-look/route-diagram.ts';
import { frameOf, frameRoom, framed, starsOf, starsKeyed, territoryOf, dateHand } from '../src/render-engine/star-templates.ts';
import { planOf, planWork, nameGuide, stopLift, type Travel } from '../src/render-engine/star-diagram.ts';
import { makeView, defaultStarCamera, standPoint } from '../src/render-engine/camera.ts';
import { starScene } from '../src/world-model/stars.ts';
import { routeScene } from '../src/world-model/routes.ts';
import { World } from '../src/world-model/world.ts';
import { gregorian } from '../src/core-time/index.ts';
import * as cmd from '../src/domain/commands.ts';

const NEW_KEYS = [
  'diagram.colours', 'diagram.c1', 'diagram.c2', 'diagram.c3', 'diagram.c4', 'diagram.c5', 'diagram.c6', 'diagram.c7', 'diagram.c8',
  'diagram.gap', 'diagram.part', 'diagram.casing', 'diagram.jump', 'diagram.ahead', 'diagram.pillRoom', 'diagram.depth', 'diagram.stalks',
  'diagram.stop', 'diagram.ring', 'diagram.meet', 'diagram.end', 'diagram.open', 'diagram.fill', 'diagram.ink', 'diagram.capital',
  'stops.off', 'stops.offSize', 'names.routes', 'names.meetWeight', 'names.offLines',
  'legend.routeList', 'legend.routeTime', 'legend.routeMost', 'diagram.panelRound', 'diagram.scaleBar',
];
const DIAGRAMS = ['route-diagram', 'route-diagram-dark'];
const lookOf = (theme: string, values: Record<string, LookValue> = {}) => resolveLook(withValues(withTheme(EMPTY_LOOK, theme), { level: 'map' }, values));
const near = (a: number, b: number, eps = 1e-9): void => assert.ok(Math.abs(a - b) <= eps, `${a} is not ${b}`);

test('the Route diagram chooses its own drawings; every look before it keeps its own', () => {
  for (const id of DIAGRAMS) {
    const t = THEME_BY_ID.get(id)!;
    assert.ok(t && t.builtin, id);
    assert.equal(t.family, 'template');
    assert.equal(themeProblem(t), '');
    const look = lookOf(id);
    assert.equal(look.kind('routes'), 'diagram');
    assert.equal(look.kind('stars'), 'stops');
    assert.equal(look.kind('frame'), 'diagram');
    assert.equal(look.kind('territory'), 'flat');
    assert.equal(look.kind('space'), 'plain');
    // A clear upright face from the shipped ones; no rings and no grid by default; the key lists the routes.
    assert.equal(t.values['names.font'], 'inter');
    assert.equal(t.values['names.italic'], false);
    assert.equal(t.values['grid.opacity'], 0);
    assert.equal(t.values['legend.key'], true);
    assert.equal(t.values['legend.routeList'], true);
    assert.equal(t.values['names.routes'], 'only');
    // Every kind of route is an even solid line with its stops and its lengths: told apart by colour.
    for (const kind of ['lane', 'trade', 'jump', 'patrol', 'frontier', 'journey']) {
      const rl = look.route('', kind);
      assert.equal(rl.dash, 'solid', kind);
      assert.equal(rl.width, look.route('', 'lane').width, kind);
      assert.equal(rl.stops, true, kind);
      assert.equal(rl.label, 'distance', kind);
      assert.equal(rl.glow, 0, kind);
    }
  }
  assert.equal(THEME_BY_ID.get('route-diagram')!.name, 'Route diagram');
  // In the gallery: among the templates, straight after the Command table, the dark sheet right after it (how many templates there are is not pinned).
  const ids = galleryGroups(themeList())[0].themes.map((x) => x.id);
  assert.equal(ids.indexOf('route-diagram'), ids.indexOf('command-table') + 1);
  assert.equal(ids.indexOf('route-diagram-dark'), ids.indexOf('route-diagram') + 1);
  // The pale sheet is pale and the dark one dark, and on each the discs stand out from the sheet by their ring.
  const pale = THEME_BY_ID.get('route-diagram')!.values, dark = THEME_BY_ID.get('route-diagram-dark')!.values;
  assert.ok(luminance(String(pale['background.colour'])) > 0.8 && luminance(String(dark['background.colour'])) < 0.1);
  for (const v of [pale, dark]) assert.ok(difference(String(v['diagram.ink']), String(v['background.colour'])) > 60);
  for (const t of THEMES) {
    if (DIAGRAMS.includes(t.id)) continue;
    const look = lookOf(t.id);
    assert.notEqual(look.kind('routes'), 'diagram', t.id);
    assert.notEqual(look.kind('stars'), 'stops', t.id);
    assert.notEqual(look.kind('frame'), 'diagram', t.id);
    // The general switches the diagram brought are off in every look before it.
    assert.equal(t.values['names.routes'], 'rule', t.id);
    assert.equal(t.values['names.meetWeight'], false, t.id);
    assert.equal(t.values['names.offLines'], false, t.id);
    assert.equal(t.values['legend.routeList'], false, t.id);
  }
});

test('the templates\' table gives the Route diagram its drawings', () => {
  const look = lookOf('route-diagram');
  assert.ok(starsOf(look), 'stars as stops');
  assert.equal(starsKeyed(look), false);
  assert.ok(territoryOf(look), 'flat tints');
  const frame = frameOf(look);
  assert.ok(frame?.furniture?.box && frame.furniture.scale, 'the panels and the scale in the diagram\'s hand');
  // Nothing stands round the sheet, so the furniture keeps the look's own margin; a shot's date is in the diagram's hand all the same.
  assert.equal(frameRoom(look), 0);
  assert.equal(frameRoomOf((k) => look.get(k)), 0);
  assert.equal(framed(look), true);
  assert.equal(hasFrame((k) => look.get(k)), true);
  const hand = dateHand(look);
  assert.ok(hand);
  assert.match(hand!.font(20), /^700 20\.0px /);
  assert.equal(hand!.colour, look.str('legend.titleColour'));
  // Mixed: the diagram's routes on the Atlas's plate, and the Atlas's routes with the diagram's stops.
  const mixed = lookOf('atlas-plate', { 'routes.kind': 'diagram' });
  assert.equal(mixed.kind('routes'), 'diagram');
  assert.equal(mixed.kind('stars'), 'signs');
  assert.equal(lookOf('atlas-plate', { 'stars.kind': 'stops' }).kind('routes'), 'lines');
});

test('every setting the Route diagram brought is whole, and shown only with its drawing', () => {
  const base = THEME_BY_ID.get('deep-field')!.values, mine = THEME_BY_ID.get('route-diagram')!.values;
  for (const key of NEW_KEYS) {
    const f = FIELD.get(key);
    assert.ok(f, `${key} is a setting`);
    assert.ok(f!.label.length > 2 && f!.hint.length > 12, `${key} has a label and a hint`);
    assert.ok(key in base, `${key} has a value in every theme`);
    if (f!.type === 'pick') assert.ok(f!.options!.some(([v]) => v === base[key]) && f!.options!.some(([v]) => v === mine[key]), `${key}: its values are among its options`);
    if (f!.type === 'num') assert.ok((base[key] as number) >= f!.min! && (base[key] as number) <= f!.max! && (mine[key] as number) >= f!.min! && (mine[key] as number) <= f!.max!, `${key}: its values are in range`);
  }
  const classic = (k: string) => base[k], diagram = (k: string) => mine[k];
  for (const key of NEW_KEYS.filter((k) => k.startsWith('diagram.') || k.startsWith('stops.'))) {
    assert.equal(fieldInUse(FIELD.get(key)!, classic), false, `${key} is hidden in a classic look`);
    assert.equal(fieldInUse(FIELD.get(key)!, diagram), true, `${key} shows in the Route diagram`);
  }
  // The choosers offer the new drawings.
  for (const [key, value] of [['routes.kind', 'diagram'], ['stars.kind', 'stops'], ['frame.kind', 'diagram']]) assert.ok(FIELD.get(key)!.options!.some(([v]) => v === value), key);
  // The list holds eight strong colours, each well apart from every other and from both sheets.
  for (const id of DIAGRAMS) {
    const v = THEME_BY_ID.get(id)!.values, list = paletteOf((k) => v[k]);
    assert.equal(list.length, DIAGRAM_COLOURS);
    for (let i = 0; i < list.length; i++) {
      assert.ok(difference(list[i], String(v['background.colour'])) > 30, `${id}: colour ${i + 1} reads on the sheet`);
      for (let j = i + 1; j < list.length; j++) assert.ok(difference(list[i], list[j]) > 20, `${id}: colours ${i + 1} and ${j + 1} differ`);
    }
  }
});

test('a route keeps its colour when others are added, hidden or given a colour of their own', () => {
  const list = ['#a', '#b', '#c'];
  const three = routeColours([{ id: 'r1' }, { id: 'r2' }, { id: 'r3' }], list);
  assert.deepEqual([...three], [['r1', '#a'], ['r2', '#b'], ['r3', '#c']]);
  // One added after them: the first three keep theirs; the list goes round.
  const four = routeColours([{ id: 'r1' }, { id: 'r2' }, { id: 'r3' }, { id: 'r4' }], list);
  for (const id of ['r1', 'r2', 'r3']) assert.equal(four.get(id), three.get(id));
  assert.equal(four.get('r4'), '#a');
  // Hidden or closed routes are still counted (the caller hands every route of the map), so hiding one changes no other.
  // A colour of the user's own wins, and takes no place from the others.
  const own = routeColours([{ id: 'r1' }, { id: 'r2', own: '#123456' }, { id: 'r3' }], list);
  assert.deepEqual([...own], [['r1', '#a'], ['r2', '#123456'], ['r3', '#c']]);
  assert.equal(routeColours([{ id: 'x' }], []).get('x'), '#d8343a');
  // The look's list: only whole colours count.
  assert.deepEqual(paletteOf((k) => ({ 'diagram.c1': '#112233', 'diagram.c2': 'red', 'diagram.c3': '#445566' } as Record<string, unknown>)[k]), ['#112233', '#445566']);
});

test('lines that share a leg lie side by side, the bundle centred on the true path', () => {
  assert.deepEqual(sideBySide([4], 2), [0]);
  assert.deepEqual(sideBySide([4, 4], 2), [3, -3]);
  assert.deepEqual(sideBySide([4, 4, 4], 2), [6, 0, -6]);
  // Unequal widths: edge to edge with the gap between, still centred.
  const o = sideBySide([6, 2], 1);
  near(o[0] - 3 - (o[1] + 1), 1);
  near(o[0] + 3, -(o[1] - 1));
  // Stops: a star by its id, open space by its place.
  assert.equal(stopKey({ star: { id: 'abc' }, x: 1, y: 2 }), 's:abc');
  assert.equal(stopKey({ star: null, x: 1.5, y: -2 }), 'p:1.5,-2');
  assert.equal(runsForward(0, 0, 1, 0), true);
  assert.equal(runsForward(0, 0, -1, 5), false);
  assert.equal(runsForward(0, 0, 0, 1), true);
  assert.equal(runsForward(0, 0, 0, -1), false);
  // Two routes run A to B, one of them the other way round: one bundle, each with its place, whichever way it travels.
  const leg = (route: string, order: number, seq: number, a: string, b: string, forward: boolean, path = 'hops', width = 4): LegRef => ({ route, order, seq, path, a, b, forward, width });
  const legs = [leg('r1', 0, 0, 'A', 'B', true), leg('r2', 1, 0, 'B', 'A', false), leg('r2', 1, 1, 'A', 'C', true), leg('r3', 2, 0, 'A', 'B', true, 'jump')];
  assert.equal(bundleKey(legs[0]), bundleKey(legs[1]));
  assert.notEqual(bundleKey(legs[0]), bundleKey(legs[3]), 'a jump shares no leg with a road');
  const bundles = bundlesOf(legs, 2);
  const ab = bundles.get(bundleKey(legs[0]))!;
  assert.deepEqual(ab.routes, ['r1', 'r2'], 'the order is the map\'s own order of routes');
  assert.equal(legOffset(ab, 'r1', 'A'), 3);
  // r2 travels B to A: its place seen its own way is mirrored, so on the picture it lies on r1's other side.
  assert.equal(legOffset(ab, 'r2', 'B'), 3);
  assert.equal(legOffset(ab, 'r2', 'A'), -3);
  assert.equal(bundles.get(bundleKey(legs[2]))!.routes.length, 1);
  assert.equal(legOffset(bundles.get(bundleKey(legs[2])), 'r2', 'A'), 0);
  assert.equal(legOffset(undefined, 'r9', 'A'), 0);
  // There and back on one leg: one place.
  const back = bundlesOf([leg('r1', 0, 0, 'A', 'B', true), leg('r1', 0, 1, 'B', 'A', false), leg('r2', 1, 0, 'A', 'B', true)], 2);
  assert.deepEqual(back.get('hops|A>B')!.routes, ['r1', 'r2']);
  // A third route added to the bundle: the first two keep their order, the bundle stays centred.
  const three = bundlesOf([...legs.slice(0, 2), leg('r4', 3, 0, 'A', 'B', true)], 2).get('hops|A>B')!;
  assert.deepEqual(three.routes, ['r1', 'r2', 'r4']);
  assert.deepEqual(three.routes.map((r) => three.offsets.get(r)), [6, 0, -6]);
});

test('routes that run on together keep their sides round a bend', () => {
  // Two routes run T, C, Y, S together; by the map, Y to S runs "forward" as the others do; turn the last leg back (S left of Y) and it would be counted the other way.
  const mk = (route: string, order: number, stops: string[], pos: Record<string, [number, number]>): LegRef[] => stops.slice(1).map((b, i) => {
    const a = stops[i];
    return { route, order, seq: i, path: 'hops', a, b, forward: runsForward(pos[a][0], pos[a][1], pos[b][0], pos[b][1]), width: 4 };
  });
  for (const pos of [{ T: [-24, 0], C: [-17, 5], Y: [-12, 9], S: [-5, 5], X: [9, 9] }, { T: [-24, 0], C: [-17, 5], Y: [-12, 9], S: [-20, 14], X: [9, 9] }] as Array<Record<string, [number, number]>>) {
    const legs = [...mk('one', 0, ['T', 'C', 'Y', 'S'], pos), ...mk('two', 1, ['T', 'C', 'Y', 'S', 'X'], pos)];
    const bundles = bundlesOf(legs, 2);
    const side = (route: string): number[] => legs.filter((l) => l.route === route && l.b !== 'X').map((l) => legOffset(bundles.get(bundleKey(l)), route, l.a));
    // Seen the way it travels, each route is on the same side on all three legs, and the two are on opposite sides.
    assert.deepEqual(side('one'), [3, 3, 3]);
    assert.deepEqual(side('two'), [-3, -3, -3]);
    // The leg only one of them runs is on the true path.
    assert.equal(legOffset(bundles.get(bundleKey(legs[legs.length - 1])), 'two', 'S'), 0);
  }
});

test('where a line passes a stop, and how it parts from its neighbours', () => {
  assert.deepEqual(leftOf(1, 0), [0, -1]);
  assert.deepEqual(leftOf(0, 1), [1, 0]);
  assert.deepEqual(stationStep(null, null), [0, 0]);
  // The end of a route in a bundle: beside the true place, by its place in the bundle.
  assert.deepEqual(stationStep({ size: 2, offset: 3, left: [0, -1] }, null), [0, -3]);
  // The larger bundle decides: a line coming alone into a stop where it joins two others passes it in its place among them.
  assert.deepEqual(stationStep({ size: 1, offset: 0, left: [0, -1] }, { size: 3, offset: -6, left: [1, 0] }), [-6, 0]);
  assert.deepEqual(stationStep({ size: 2, offset: 3, left: [0, -1] }, { size: 1, offset: 0, left: [1, 0] }), [0, -3]);
  // Two bundles of one size, the line on the same side: a mitre, so the lines turn the corner parallel all the way.
  const m = stationStep({ size: 2, offset: 3, left: [0, -1] }, { size: 2, offset: 3, left: [1, 0] });
  near(m[0], 3); near(m[1], -3);
  // Straight on: just beside the stop.
  const s = stationStep({ size: 2, offset: 3, left: [0, -1] }, { size: 2, offset: 3, left: [0, -1] });
  near(s[0], 0); near(s[1], -3);
  // All but turning back: no mitre (it would shoot far out); the arriving leg decides.
  assert.deepEqual(stationStep({ size: 2, offset: 3, left: [0, -1] }, { size: 2, offset: 3, left: [0.05, 0.9987] }), [0, -3]);
  // Parting: all of the step at the stop, none of it beyond the parting length, never past the middle of the leg.
  assert.deepEqual(partShare(0, 100, 30), [1, 0]);
  assert.deepEqual(partShare(100, 100, 30), [0, 1]);
  assert.deepEqual(partShare(50, 100, 30), [0, 0]);
  assert.deepEqual(partShare(50, 100, 80), [0, 0]);
  const half = partShare(15, 100, 30);
  near(half[0], 0.5); near(half[1], 0);
  // A leg in a bundle all the way: moved to its side, still two points.
  assert.deepEqual(offsetPath([[0, 0], [100, 0]], 3, [0, -3], [0, -3], 30), [[0, -3], [100, -3]]);
  // A leg alone that leaves a stop from its place in a bundle: it starts there and is back on the true path before the middle; it ends on the true path.
  const p = offsetPath([[0, 0], [100, 0]], 0, [0, -3], [0, 0], 30);
  assert.deepEqual(p[0], [0, -3]);
  near(p[p.length - 1][0], 100); near(p[p.length - 1][1], 0);
  assert.ok(p.length > 10, 'cut fine enough to bend evenly');
  for (const q of p) assert.ok(q[1] <= 1e-9 && q[1] >= -3 - 1e-9);
  assert.ok(p.filter((q) => q[0] >= 30).every((q) => Math.abs(q[1]) < 1e-9), 'on the true path after the parting length');
  // It never doubles back along the way (no kink).
  for (let i = 1; i < p.length; i++) assert.ok(p[i][0] > p[i - 1][0]);
  // The true path of a leg nothing shares is left as it is.
  const own: Array<[number, number]> = [[0, 0], [5, 5], [10, 0]];
  assert.deepEqual(offsetPath(own, 0, [0, 0], [0, 0], 30), own);
});

test('a stop\'s disc: larger where routes meet, smaller in open space, stronger at an end', () => {
  assert.equal(stopKindOf(1, false), 'stop');
  assert.equal(stopKindOf(1, true), 'end');
  assert.equal(stopKindOf(2, true), 'meet');
  const look = lookOf('route-diagram'), z = stopSizes((k) => look.get(k));
  assert.equal(z.stop, look.num('diagram.stop'));
  const plain = stopDisc('stop', false, 7.5, z, 1), meet = stopDisc('meet', false, 7.5, z, 1), end = stopDisc('end', false, 7.5, z, 1), open = stopDisc('stop', true, 7.5, z, 1);
  assert.ok(meet.r > plain.r * 1.2, 'larger where routes meet');
  assert.ok(open.r < plain.r, 'smaller in open space');
  assert.ok(end.ring > plain.ring * 1.2 && end.r === plain.r, 'the end of a route has a stronger ring');
  // Never narrower than the line through it, whatever the size chosen.
  for (const kind of ['stop', 'meet', 'end'] as const) assert.ok(stopDisc(kind, false, 12, { ...z, stop: 2 }, 1).r > 6);
  assert.ok(stopDisc('stop', true, 12, { ...z, stop: 2 }, 1).r >= 6);
  // Twice the pixels: twice the disc.
  near(stopDisc('stop', false, 15, z, 2).r, plain.r * 2);
  // The capsule across lines side by side: from the outermost line to the outermost.
  assert.equal(farthestPair([[0, 0], [0, 0]]), null);
  assert.deepEqual(farthestPair([[0, -6], [0, 0], [0, 6]]), [[0, -6], [0, 6]]);
});

test('a leg\'s length is the true one, and its pill is left out where it has no room', () => {
  // The app's own routine: in space, heights counted.
  const pts: StopPoint[] = [{ x: 0, y: 0, height: 0, star: null }, { x: 3, y: 4, height: 12, star: null }, { x: 3, y: 4, height: 12.02, star: null }];
  const d = legDistances(pts);
  near(d[0], 13);
  near(routeLength(pts), 13.02, 1e-9);
  assert.equal(legLengthText(d[0]), '13.0 ly');
  // A leg whose length rounds to 0.0 (two stars of one system) gets no pill.
  assert.equal(legLengthText(d[1]), '');
  const box = pillBox(30, 10);
  assert.ok(box.w > 30 && box.h > 10);
  assert.ok(pillBox(2, 10).w >= pillBox(2, 10).h, 'never narrower than it is tall');
  // Room on the screen: the pill, both stops and a little air.
  assert.equal(pillFits(80, box.w, 6, 6, 3), true);
  assert.equal(pillFits(box.w + 17, box.w, 6, 6, 3), false);
  assert.equal(pillFits(box.w + 18, box.w, 6, 6, 3), true);
  // Never two pills on each other: the first free place is taken, or none.
  const taken: Array<[number, number, number, number]> = [[0, 0, 10, 10]];
  assert.equal(firstFree([[5, 5, 15, 15], [12, 0, 20, 10]], taken), 1);
  assert.equal(firstFree([[5, 5, 15, 15], [9, 9, 11, 11]], taken), -1);
  assert.equal(coverCost([5, 5, 15, 15], [{ box: [0, 0, 10, 10], weight: 2 }, { box: [14, 14, 20, 20], weight: 5 }, { box: [30, 30, 40, 40], weight: 100 }]), 7);
});

test('the key\'s line of a route: its length, and its time where it has one', () => {
  assert.equal(routeFacts(34.56, null), '34.6 ly');
  assert.equal(routeFacts(34.56, '3 y 2 mo'), '34.6 ly · 3 y 2 mo');
  assert.equal(routeFacts(8, 'jump'), '8 ly · jump');
  assert.equal(routeFacts(123.4, null), '123 ly');
  assert.equal(routeFacts(0, null), '');
  assert.deepEqual(listed([1, 2, 3], 12), { rows: [1, 2, 3], more: 0 });
  assert.deepEqual(listed([1, 2, 3, 4, 5], 3), { rows: [1, 2, 3], more: 2 });
  // The key's switch is a setting of its own, usable in any look.
  assert.equal(fieldInUse(FIELD.get('legend.routeList')!, (k) => (k === 'legend.key' ? true : undefined)), true);
  assert.equal(lookOf('atlas-plate', { 'legend.routeList': true }).on('legend.routeList'), true);
});

// ---- (round 2) The plan itself, worked out in Node on a small map: kept from call to call, and the two ways of a map seen in 3D.
function network() {
  const world = new World();
  cmd.seedProject(world, 'Lines');
  const spaceId = cmd.createStarMap(world, 'Net').result;
  const ids = cmd.addStars(world, spaceId, [
    { x: 0, y: 0, z: 0, name: 'Floor' }, { x: 8, y: 0, z: 9, name: 'High' }, { x: 16, y: 4, z: -7, name: 'Under' }, { x: 8, y: 10, z: 3, name: 'Side' }, { x: -9, y: 6, z: 12, name: 'Far' },
  ]).result;
  const stop = (i: number) => ({ star: ids[i] });
  cmd.addRoute(world, spaceId, { type: 'lane', path: 'hops', name: 'One', stops: [0, 1, 2].map(stop) });
  cmd.addRoute(world, spaceId, { type: 'trade', path: 'hops', name: 'Two', stops: [4, 0, 1, 3].map(stop) });
  const scene = starScene(world, spaceId), travel: Travel = { routes: routeScene(world, spaceId).routes, t: gregorian.fromCivil({ year: 3000 }) };
  return { world, spaceId, ids, scene, travel, shown: new Set(ids) };
}
/** A drawing surface that only measures (the plan needs the width of a pill's words, nothing else). */
const paper = (): CanvasRenderingContext2D => ({ font: '', save() {}, restore() {}, measureText: (t: string) => ({ width: t.length * 6 }) }) as unknown as CanvasRenderingContext2D;

test('the plan is kept: once for the three drawings of a frame and the frames after it; the view alone lays it out anew, the date the network', () => {
  const { scene, travel, shown } = network(), look = lookOf('route-diagram'), ctx = paper();
  const home = defaultStarCamera(), flat = makeView(home, 1920, 1080);
  const before = { ...planWork };
  const one = planOf(ctx, flat, look, scene.byId, shown, travel);
  assert.deepEqual([planWork.network - before.network, planWork.layout - before.layout], [1, 1]);
  assert.equal(one.lines.length, 2);
  // The stars' drawing and the names' ask with sets of their own making, and a later frame with a view made anew.
  assert.equal(planOf(ctx, flat, look, scene.byId, new Set(shown), travel), one);
  assert.equal(nameGuide(ctx, makeView(home, 1920, 1080), [...scene.byId.values()], scene.byId, look, { ...travel })!.on(scene.stars.find((s) => s.name === 'High')!.id), 2);
  assert.deepEqual([planWork.network - before.network, planWork.layout - before.layout], [1, 1], 'worked out once');
  // The view moves: the layout anew, the network kept.
  const moved = planOf(ctx, makeView({ ...home, zoom: home.zoom + 1 }, 1920, 1080), look, scene.byId, shown, travel);
  assert.notEqual(moved, one);
  assert.deepEqual([planWork.network - before.network, planWork.layout - before.layout], [1, 2]);
  // A shot's cue is part of the layout's word; a star no longer shown too.
  planOf(ctx, flat, look, scene.byId, shown, { ...travel, reveal: new Map([[travel.routes[0].id, 0.5]]) });
  planOf(ctx, flat, look, scene.byId, new Set([...shown].slice(1)), travel);
  assert.deepEqual([planWork.network - before.network, planWork.layout - before.layout], [1, 4]);
  // A surface that measures words wider (the screen beside an export) has a plan of its own, and the two take turns without undoing each other.
  const wide = { ...paper(), measureText: (t: string) => ({ width: t.length * 6.4 }) } as unknown as CanvasRenderingContext2D;
  const other = planOf(wide, flat, look, scene.byId, shown, travel);
  assert.notEqual(other, one);
  assert.ok(other.pills[0].w > one.pills[0].w, 'its pills are as wide as its own words');
  assert.equal(planOf(ctx, flat, look, scene.byId, shown, travel).pills[0].w, one.pills[0].w);
  assert.equal(planOf(wide, flat, look, scene.byId, shown, travel), other);
  assert.deepEqual([planWork.network - before.network, planWork.layout - before.layout], [1, 6]);
  // Another date, another look: the network anew.
  planOf(ctx, flat, look, scene.byId, shown, { ...travel, t: gregorian.fromCivil({ year: 3001 }) });
  planOf(ctx, flat, lookOf('route-diagram', { 'diagram.gap': 3 }), scene.byId, shown, travel);
  assert.deepEqual([planWork.network - before.network, planWork.layout - before.layout], [3, 8]);
  // And back: the same plan as the first, point for point.
  const again = planOf(ctx, flat, look, scene.byId, shown, travel);
  assert.deepEqual(again.stops.map((s) => [s.key, s.cx, s.cy, s.r]), one.stops.map((s) => [s.key, s.cx, s.cy, s.r]));
  assert.deepEqual(again.lines.map((l) => l.legs.map((g) => g.pts)), one.lines.map((l) => l.legs.map((g) => g.pts)));
});

test('a map seen in 3D: on the map\'s plane every stop stands at its star\'s foot; between the stars at the star; from above the two are one', () => {
  const { scene, travel, shown } = network(), ctx = paper();
  const plane = lookOf('route-diagram'), stars = lookOf('route-diagram', { 'diagram.depth': 'stars' });
  assert.equal(plane.str('diagram.depth'), 'plane', 'the template\'s own way');
  const home = defaultStarCamera(), flat = makeView(home, 1920, 1080), deep = makeView({ ...home, tilt: 58, eye: 90 }, 1920, 1080), tilted = makeView({ ...home, tilt: 40 }, 1920, 1080);
  assert.ok(deep.deep && !tilted.deep && !flat.deep);
  const at = (view: typeof flat, look: typeof plane) => new Map(planOf(ctx, view, look, scene.byId, shown, travel).stops.map((s) => [s.star!.name, [s.x, s.y]]));
  // From above nothing changes, whatever the setting.
  assert.equal(stopLift(plane, flat), 1);
  assert.deepEqual([...at(flat, plane)], [...at(flat, stars)]);
  assert.equal(planOf(ctx, flat, plane, scene.byId, shown, travel).lifted, false);
  for (const view of [deep, tilted]) {
    assert.equal(stopLift(plane, view), 0);
    assert.equal(stopLift(stars, view), 1);
    const onPlane = at(view, plane), between = at(view, stars);
    for (const s of scene.stars) {
      const foot = standPoint(view, s.lon, s.lat, 0)!, own = standPoint(view, s.lon, s.lat, s.height)!;
      near(onPlane.get(s.name)![0], foot[0], 1e-6); near(onPlane.get(s.name)![1], foot[1], 1e-6);
      near(between.get(s.name)![0], own[0], 1e-6); near(between.get(s.name)![1], own[1], 1e-6);
      if (s.height !== 0) assert.ok(Math.hypot(foot[0] - own[0], foot[1] - own[1]) > 5, `${s.name} stands off its foot`);
    }
    // A stop's name stays with its stop; a leg's length is the true one either way.
    const guide = nameGuide(ctx, view, scene.stars, scene.byId, plane, travel)!, high = scene.stars.find((s) => s.name === 'High')!;
    assert.deepEqual(guide.at(high.id), onPlane.get('High'));
    assert.equal(nameGuide(ctx, view, scene.stars, scene.byId, stars, travel)!.at(high.id), null);
    const lengths = (look: typeof plane) => planOf(ctx, view, look, scene.byId, shown, travel).lines.map((l) => l.legs.map((g) => g.distance));
    assert.deepEqual(lengths(plane), lengths(stars));
    near(lengths(plane)[0][0], Math.hypot(8, 0, 9), 1e-9);
  }
  // Seen from the side the plane is a stroke: there the lines rise to the stars again, smoothly.
  const steps = [60, 78, 81, 84, 87, 90].map((tilt) => stopLift(plane, makeView({ ...home, tilt, eye: 90 }, 1920, 1080)));
  assert.equal(steps[0], 0);
  assert.equal(steps[5], 1);
  for (let i = 1; i < steps.length; i++) assert.ok(steps[i] >= steps[i - 1], `the lift never falls back (${steps})`);
  assert.ok(steps[2] > 0 && steps[2] < 1, `it rises in between (${steps})`);
  // A look that only draws its stars as stops keeps the classic lines, between the stars.
  assert.equal(stopLift(lookOf('route-diagram', { 'routes.kind': 'lines' }), deep), 1);
});
