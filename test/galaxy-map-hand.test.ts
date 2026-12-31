// What is drawn by hand on a galaxy's 2D map (D3058): ground for a power, a place kept clear, a treaty line; how it is kept, dated
// and undone, and what of it is there at a date. And the grid of sectors (D3059). docs/research/galaxy-map-2d/PLAN.md part 6.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gregorian, NEG_INF } from '../src/core-time/index.ts';
import * as cmd from '../src/domain/commands.ts';
import { eventFacts, changesText } from '../src/domain/event-table.ts';
import { copyMap } from '../src/domain/map-ops.ts';
import { DEFAULT_GALAXY } from '../src/space/galaxy.ts';
import { newMilkyWay } from '../src/space/galaxy6-view-on.ts';
import { boxOf, farFrom, type GroundPart, groundOf, type Hand, handOf, layerAt, liesIn, lineAt, slim, touches } from '../src/space/galaxy-map-hand.ts';
import { codeOf, gridKey, gridOf, linesOf, mapSectorsOf, middleOf, outlinesOf, roundSize, type SectorGrid, sectorOf, sectorsOf, sizeLimits } from '../src/space/galaxy-map-sectors.ts';
import { sectorAt, sectorRing } from '../src/space/galaxy-map-command.ts';
import { DEFAULT_SKY } from '../src/space/sky-look.ts';
import { holdersAt } from '../src/space/system-standing.ts';
import { insideRings, ringsArea, ringSegments, unsharedSegments } from '../src/star-borders/grid.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { World } from '../src/world-model/world.ts';
import { spaceSettingsOf } from '../src/world-model/world-settings.ts';

const Y = (year: number) => gregorian.fromCivil({ year }), ALWAYS = { kind: 'correct', t: NEG_INF } as const, since = (year: number) => ({ kind: 'change', t: Y(year) }) as const;
function project() {
  const world = new World(); cmd.seedProject(world, 'By hand'); const engine = new Engine(world), power = (name: string): string => cmd.createEntity(world, { type_id: 'polity', name, color: '#4a86d6' }).result;
  const a = power('Aurel'), b = power('Bryn'), c = power('Cairn'), map = cmd.createSpaceMap(world, 'Galaxy', 'galaxy', undefined, { ...DEFAULT_GALAXY, ...newMilkyWay() }).result as string;
  const draw = (o: Omit<Parameters<typeof cmd.drawGround>[1], 'spaceId' | 'mode'>, year?: number) => cmd.drawGround(world, { spaceId: map, mode: year === undefined ? ALWAYS : since(year), ...o });
  const at = (year: number): Hand | undefined => handOf(engine.groundsAt(map, Y(year))), rows = () => world.all('effect').filter((f) => f.kind === 'ground');
  return { world, engine, a, b, c, map, draw, at, rows };
}
const stroke = (x: number, y: number, r = 1000): GroundPart => ({ p: [x, y, x + 4000, y], r }), square = (x: number, y: number, s = 3000): GroundPart => ({ ring: [x, y, x + s, y, x + s, y + s, x, y + s] });

test('ground by hand: from its date on it is there, in the order it was drawn, until it is ended; one step of Undo each', () => {
  const { world, engine, a, b, map, draw, at, rows } = project();
  const one = draw({ entity: a, parts: [stroke(0, 0)] }, 2100), two = draw({ entity: b, parts: [square(2000, -500)] }, 2200), clear = draw({ clear: true, parts: [square(-9000, -9000)] }, 2200), line = draw({ line: { a, b, points: [0, 5000, 9000, 5000] } }, 2200);
  assert.equal(at(2099), undefined); assert.deepEqual(at(2150)!.layers.map((l) => l.who), [a]); assert.deepEqual(at(2250)!.layers.map((l) => [l.id, l.who, !!l.clear]), [[one.result, a, false], [two.result, b, false], [clear.result, '', true]]); assert.deepEqual(at(2250)!.lines, [{ id: line.result, a, b, points: [0, 5000, 9000, 5000] }]);
  assert.equal(layerAt(at(2150), 2500, 200)!.who, a); assert.equal(layerAt(at(2250), 2500, 200)!.who, b, 'drawn later, it lies over what was there'); assert.equal(layerAt(at(2250), 9e4, 0), undefined);
  // (ended: there until then; the end taken back: it goes on)
  const end = cmd.endGround(world, { spaceId: map, id: two.result, mode: since(2300) }); assert.equal(at(2299)!.layers.length, 3); assert.deepEqual(at(2300)!.layers.map((l) => l.who), [a, '']); assert.throws(() => cmd.endGround(world, { spaceId: map, id: two.result, mode: since(2200) }), /later one/);
  cmd.endGround(world, { spaceId: map, id: two.result, mode: since(2400) }); assert.equal(rows().length, 5, 'one end only'); assert.equal(at(2350)!.layers.length, 3); cmd.endGround(world, { spaceId: map, id: two.result, mode: null }); assert.equal(at(2500)!.layers.length, 3); assert.equal(rows().length, 4); assert.equal(end.label, 'It ends');
  const gone = cmd.deleteGround(world, map, one.result); assert.deepEqual(at(2250)!.layers.map((l) => l.who), [b, '']); world.applyDiffs(invertDiffs(gone.diffs)); assert.equal(at(2150)!.layers[0].who, a); assert.equal(engine.groundSteps(map).length, 4);
  world.applyDiffs(invertDiffs(line.diffs)); assert.equal(at(2250)!.lines.length, 0); assert.deepEqual(engine.conflicts.filter((p) => /drawn by hand/.test(p.message)), []);
});

test('a stroke that touches what was just drawn becomes a part of it, each still one step of Undo; elsewhere, for another, at another date it is a thing of its own', () => {
  const { world, a, b, draw, at, rows } = project(), first = draw({ entity: a, parts: [stroke(0, 0)] }, 2100), more = draw({ entity: a, parts: [stroke(3000, 500)] }, 2100); assert.equal(more.result, first.result); assert.equal(rows().length, 1); assert.equal(at(2100)!.layers[0].parts.length, 2);
  world.applyDiffs(invertDiffs(more.diffs)); assert.equal(at(2100)!.layers[0].parts.length, 1); world.applyDiffs(more.diffs);
  const far = draw({ entity: a, parts: [stroke(30000, 0)] }, 2100); assert.notEqual(far.result, first.result); assert.notEqual(draw({ entity: b, parts: [stroke(30000, 0)] }, 2100).result, far.result); assert.notEqual(draw({ entity: a, parts: [stroke(30000, 0)] }, 2101).result, far.result); assert.equal(at(2101)!.layers.length, 4);
  // (whole sectors of one grid gather, each once; so does what is taken away)
  const of: SectorGrid = { kind: 'squares', size: 5000 }, cells = draw({ entity: b, parts: [{ cells: [1, 1], of }] }, 2200); assert.equal(draw({ entity: b, parts: [{ cells: [4, 4, 1, 1], of }] }, 2200).result, cells.result); assert.deepEqual(at(2200)!.layers.at(-1)!.parts, [{ cells: [1, 1, 4, 4], of }]);
  const away = draw({ parts: [stroke(0, 0)] }, 2300); assert.equal(draw({ parts: [stroke(50000, 0)] }, 2300).result, away.result); assert.equal(at(2300)!.layers.at(-1)!.who, ''); assert.equal(layerAt(at(2300), 1000, 0), undefined, 'taken away'); assert.equal(layerAt(at(2299), 1000, 0)!.who, a);
});

test('whose it is, its shape and a treaty line\'s points can be changed; what makes no sense is refused', () => {
  const { world, a, b, c, map, draw, at } = project(), id = draw({ entity: a, parts: [square(0, 0)] }, 2100).result, line = draw({ line: { a, b, points: [0, 0, 5000, 0] } }, 2100).result, change = (o: Omit<Parameters<typeof cmd.changeGround>[1], 'spaceId'>) => cmd.changeGround(world, { spaceId: map, ...o });
  change({ id, entity: b }); assert.deepEqual([at(2100)!.layers[0].who, at(2100)!.layers[0].clear], [b, undefined]); change({ id, clear: true }); assert.deepEqual([at(2100)!.layers[0].who, at(2100)!.layers[0].clear], ['', true]); change({ id, parts: [square(100, 100)] }); assert.deepEqual(at(2100)!.layers[0].parts, [square(100, 100)]); assert.equal(at(2100)!.layers[0].clear, true, 'the rest as it was');
  change({ id: line, line: { points: [0, 0, 5000, 900, 9000, 0] } }); assert.deepEqual(at(2100)!.lines[0], { id: line, a, b, points: [0, 0, 5000, 900, 9000, 0] }); change({ id: line, line: { b: c } }); assert.equal(at(2100)!.lines[0].b, c);
  for (const o of [{ entity: 'gone', parts: [square(0, 0)] }, { entity: a, parts: [] }, { entity: a, parts: [{ ring: [0, 0, 1, 1] }] }, { line: { a, b: a, points: [0, 0, 1, 1] } }, { line: { a, b, points: [0, 0] } }]) assert.throws(() => draw(o as never)); assert.throws(() => change({ id: line, line: { b: a } })); assert.throws(() => change({ id: 'none', entity: a }), /no longer/);
  assert.equal(groundOf({ op: 'ground', id: 'x', entity: 'a', parts: [{ p: [0, 0], r: 0 }, { ring: [0, 0, 1, NaN, 3, 3] }] }), null); assert.deepEqual(groundOf({ op: 'ground', id: 'x', end: true, parts: 3 }), { op: 'ground', id: 'x', end: true });
});

test('a power that is deleted takes along what was drawn for it, its treaty lines, and their ends; a map copied takes all of it over', () => {
  const { world, engine, a, b, c, map, draw, at, rows } = project(), mine = draw({ entity: b, parts: [square(0, 0)] }, 2100).result, line = draw({ line: { a, b, points: [0, 0, 5000, 0] } }, 2100).result, other = draw({ line: { a, b: c, points: [0, 0, 5000, 0] } }, 2100).result; draw({ entity: a, parts: [square(20000, 0)] }, 2100);
  for (const id of [mine, line, other]) cmd.endGround(world, { spaceId: map, id, mode: since(2200) }); const facts = eventFacts(world), all = [...facts.values()].flatMap((f) => f.changes); assert.ok(changesText(all).includes('drawn by hand')); assert.equal(rows().length, 7);
  const copy = copyMap(world, map).result, there = handOf(engine.groundsAt(copy, Y(2150)))!; assert.deepEqual(there, at(2150)); assert.equal(handOf(engine.groundsAt(copy, Y(2250)))!.lines.length, 0, 'its ends with it'); cmd.deleteGround(world, copy, mine); assert.equal(at(2150)!.layers.length, 2, 'and the first map keeps its own');
  const gone = cmd.deleteEntities(world, [b]); assert.deepEqual([at(2150)!.layers.length, at(2150)!.lines.map((l) => l.id)], [1, [other]]); assert.equal(rows().filter((f) => f.space_id === map).length, 3); assert.ok(!rows().some((f) => f.intent.includes(b))); assert.deepEqual(engine.conflicts.filter((p) => /drawn by hand/.test(p.message)), []); world.applyDiffs(invertDiffs(gone.diffs)); assert.equal(at(2150)!.layers.length, 2); assert.equal(at(2250)!.lines.length, 0);
});

test('who holds anything on the map at a date (the Cast greys the others): star systems of its own, or taken from another, or ground by hand; not a sphere of influence', () => {
  const { world, engine, a, b, c, map, draw } = project(), hold = (star: number, year: number, h: { entity: string; standing: { kind: 'occupied' | 'sphere'; other: string } | null }) => cmd.holdStars(world, { spaceId: map, stars: [star], entity: h.entity, mode: since(year), each: new Map([[star, h]]) }), who = (year: number) => [...holdersAt(engine, map, Y(year))].sort();
  assert.deepEqual(who(2100), []); hold(5, 2100, { entity: a, standing: null }); assert.deepEqual(who(2099), []); assert.deepEqual(who(2100), [a]); hold(5, 2110, { entity: a, standing: { kind: 'sphere', other: b } }); assert.deepEqual(who(2110), [a]);
  hold(5, 2120, { entity: b, standing: { kind: 'occupied', other: a } }); assert.deepEqual(who(2120), [a, b].sort()); draw({ entity: c, parts: [square(0, 0)] }, 2130); draw({ clear: true, parts: [square(9000, 0)] }, 2130); assert.deepEqual(who(2130), [a, b, c].sort());
});

test('where a piece lies: a stroke, a shape, sectors; a way made slim stays where it was', () => {
  const s = stroke(0, 0), q = square(0, 0), cells: GroundPart = { cells: [0, 0, 2, 1], of: { kind: 'hexes', size: 4000 } };
  assert.deepEqual([liesIn(s, 4900, 0), liesIn(s, 5100, 0), liesIn(q, 10, 10), liesIn(q, -10, 10), liesIn(cells, 1000, 1000), liesIn(cells, 0, 3000)], [true, false, true, false, true, false]); const [mx, my] = middleOf((cells as { of: SectorGrid }).of, [2, 1]); assert.ok(liesIn(cells, mx, my)); assert.deepEqual(boxOf(s), [-1000, -1000, 5000, 1000]);
  assert.ok(touches(stroke(0, 1900), [s]) && !touches(stroke(0, 2100), [s])); assert.ok(touches(square(500, 500, 100), [q]) && touches(q, [square(500, 500, 100)]), 'one within the other'); assert.ok(!touches(square(3100, 0), [q])); assert.ok(touches({ p: [1500, 3500], r: 800 }, [q]), 'a dab at the middle of a side, far from any corner');
  assert.equal(lineAt({ layers: [], lines: [{ id: 'l', a: 'a', b: 'b', points: [0, 0, 100, 0] }] }, 50, 8, 10)?.id, 'l'); assert.equal(lineAt({ layers: [], lines: [{ id: 'l', a: 'a', b: 'b', points: [0, 0, 100, 0] }] }, 50, 12, 10), undefined);
  const way = Array.from({ length: 400 }, (_, i) => [i * 60, 5000 * Math.sin(i / 40)]).flat(), thin = slim(way, 60); assert.ok(thin.length < way.length / 8, `${thin.length / 2} points of 400`); for (let i = 0; i < way.length; i += 2) assert.ok(farFrom(thin, way[i], way[i + 1]) <= 61); assert.ok(thin.every(Number.isInteger)); assert.deepEqual(slim([1.23456, 2], 0.05), [1.235, 2]);
});

// ---- sectors

const R = 50000, GRIDS: SectorGrid[] = [{ kind: 'rings', size: 10000, wedges: 12 }, { kind: 'rings', size: 7000, wedges: 5, turn: 20 }, { kind: 'squares', size: 10000 }, { kind: 'hexes', size: 8000 }];
test('every place lies in one sector, inside its outline; the sectors cover the galaxy, and two that meet share their edge to the last figure', () => {
  for (const g of GRIDS) {
    const all = sectorsOf(g, R), rings = new Map(all.map((c) => [String(c), outlinesOf(g, c).map((r) => Float64Array.from(r))])), name = gridKey(g); assert.equal(rings.size, all.length); let n = 0, bad = 0;
    for (let i = 0; i < 4000; i++) { const r = 0.96 * R * Math.sqrt((i + 0.5) / 4000), a = i * 2.399963, x = r * Math.cos(a), y = r * Math.sin(a), own = rings.get(String(sectorOf(g, x, y))); assert.ok(own, `${name}: a place at ${Math.round(x)}, ${Math.round(y)} is in a sector of the galaxy`); n++; if (!insideRings(own, x, y)) bad++; }
    assert.ok(bad <= n / 200, `${name}: ${bad} of ${n} beside their outline (a ring's arcs are drawn as short lines)`); for (const c of all) { const [x, y] = middleOf(g, c); assert.deepEqual(sectorOf(g, x, y), c, `${name}: its middle is its own`); }
    // (joined, only the outside is left; the same way round, so that what is within is within)
    const edge = unsharedSegments(all.flatMap((c) => rings.get(String(c))!)), whole = all.reduce((s, c) => s + ringsArea(rings.get(String(c))!), 0); assert.ok(all.every((c) => ringsArea(rings.get(String(c))!) > 0), `${name}: anticlockwise`);
    const long = (s: ArrayLike<number>): number => { let l = 0; for (let i = 0; i < s.length; i += 4) l += Math.hypot(s[i + 2] - s[i], s[i + 3] - s[i + 1]); return l; }; assert.ok(long(edge) < 1.9 * Math.PI * Math.sqrt(whole), `${name}: no edge within is left (${Math.round(long(edge))} round ${Math.round(Math.sqrt(whole))}²)`); assert.ok(long(edge) < 0.4 * long(ringSegments(all.flatMap((c) => rings.get(String(c))!))));
  }
  const ring = outlinesOf({ kind: 'rings', size: 10000, wedges: 1 }, [1, 0]).map((r) => Float64Array.from(r)); assert.deepEqual([insideRings(ring, 100, 0), insideRings(ring, 15000, 100)], [false, true], 'a whole ring has a hole');
});

test('codes: each sector its own, a letter and a number, as a reader finds them', () => {
  for (const g of GRIDS) { const all = sectorsOf(g, R).map((c) => codeOf(g, c, R)); assert.equal(new Set(all).size, all.length); assert.ok(all.every((c) => /^[A-Z]{1,2}\d{1,2}$/.test(c)), all.join(' ')); }
  const [rings, , squares, hexes] = GRIDS; assert.equal(codeOf(rings, sectorOf(rings, 25000, 100), R), 'C01'); assert.equal(codeOf(rings, sectorOf(rings, 25000, -100), R), 'C12'); assert.equal(codeOf(rings, [0, 6], R), 'A07');
  // (columns from the left, rows from above)
  const place = (x: number, y: number, g: SectorGrid): string => codeOf(g, sectorOf(g, x, y), R); assert.equal(place(0, 0, squares), 'F6'); assert.equal(place(-48000, 0, squares), 'A6'); assert.equal(place(0, 48000, squares), 'F1'); assert.equal(place(10000, -10000, squares), 'G7'); assert.ok(place(-48000, 0, hexes).startsWith('A')); assert.ok(place(0, 48000, hexes).endsWith('1')); assert.equal(codeOf(squares, [-9, 0], R), '');
  // (the Command table's own codes stay as they are; its rings are where these are at first)
  assert.equal(roundSize(R), sectorRing(R)); assert.equal(typeof sectorAt(0, 0, R, 12), 'string');
});

test('the lines of a grid: each edge once, the galaxy covered; squares as long lines', () => {
  const [rings, turned, squares, hexes] = GRIDS.map((g) => linesOf(g, R)); assert.deepEqual([rings.circles, rings.spokes.length], [[10000, 20000, 30000, 40000, 50000], 12]); assert.equal(turned.spokes.length, 5); assert.ok(Math.abs(Math.atan2(turned.spokes[0][3], turned.spokes[0][2]) - Math.PI / 9) < 1e-9);
  assert.ok(squares.ways.length < 60, `${squares.ways.length} lines`); const edges = new Set(hexes.ways.map(String)); assert.equal(edges.size, hexes.ways.length); const cells = sectorsOf(GRIDS[3], R).length; assert.ok(hexes.ways.length > 3 * cells && hexes.ways.length < 3.7 * cells, `${hexes.ways.length} edges of ${cells} hexagons`); assert.equal(linesOf({ kind: 'rings', size: 10000, wedges: 1 }, R).spokes.length, 0);
});

test('the grid as kept: with the map\'s look, only once it is set, and beside the design and the borders', () => {
  for (const no of [null, 4, {}, { kind: 'rings' }, { kind: 'circles', size: 5 }, { kind: 'hexes', size: -1 }]) assert.equal(gridOf(no), undefined);
  assert.deepEqual(gridOf({ kind: 'rings', size: 5000, turn: -30, wedges: 99, by: true, other: 1 }), { kind: 'rings', size: 5000, wedges: 12, turn: 330 }); assert.deepEqual(gridOf({ kind: 'squares', size: 5000, turn: 30, wedges: 9 }), { kind: 'squares', size: 5000 }); assert.deepEqual(mapSectorsOf({ kind: 'hexes', size: 5000, by: true }), { kind: 'hexes', size: 5000, by: true });
  const { world, map } = project(), look = () => spaceSettingsOf(world.get('map_space', map))?.look, before = world.get('map_space', map)!.settings; cmd.setSkyLook(world, map, { ...DEFAULT_SKY, galaxyMap: { sectors: { kind: 'hexes', size: 8000 } } }); assert.deepEqual(look()!.galaxyMap, { sectors: { kind: 'hexes', size: 8000 } });
  cmd.setSkyLook(world, map, { ...look()!, galaxyMap: { ...look()!.galaxyMap, design: 'atlas', borders: { all: { gap: 1 } } } }); assert.deepEqual(look()!.galaxyMap, { design: 'atlas', borders: { all: { gap: 1 } }, sectors: { kind: 'hexes', size: 8000 } }); assert.ok(!before.includes('galaxyMap'));
  assert.deepEqual(sizeLimits(50000), [2000, 50000]); assert.deepEqual(sizeLimits(3000).map((v) => v > 0), [true, true]);
});
