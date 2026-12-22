// (D678) What a thing's page tells of it: where a country's land came from and went, the few moments of its history, who held
// a place, its events by chapter, who else is in them, and what a chapter did to the land.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { compare, gregorian, NEG_INF, type Instant } from '../src/core-time/index.ts';
import { lonLatToVec } from '../src/geo-kernel/vec.ts';
import { landLedger } from '../src/domain/land-ledger.ts';
import { setTakesPart } from '../src/domain/takes-part.ts';
import { byChapter, castByEvent, eventsWith, flowsOf, holdersAt, keyMoments, landChangedIn, landOfEvent, whoIsIn } from '../src/domain/thing-history.ts';
import { isBaseEvent, type EventRow } from '../src/world-model/schema.ts';
import { ring } from './helpers.ts';

const Y = (y: number) => gregorian.fromCivil({ year: y });
const yearOf = (t: Instant | null) => (!t ? null : t.day === -Infinity ? 'first' : gregorian.toCivil(t).year);
const box = (x0: number, y0: number, x1: number, y1: number): Array<[number, number]> => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const near = (a: number, b: number, what?: string) => assert.ok(Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)), `${what ?? ''} ${a} is ${b}`);

function start() {
  const world = new World(), space = cmd.seedProject(world, 'Pages').result.spaceId, layer = world.all('layer').find((l) => l.kind === 'partition')!.id, engine = new Engine(world);
  const country = (name: string) => cmd.createEntity(world, { type_id: 'polity', name }).result;
  const event = (name: string, y: number) => cmd.createEvent(world, { name, type_id: 'general', start: Y(y) } as never).result;
  const paint = (owner: string | null, pts: Array<[number, number]>, t: Instant, eventId?: string) =>
    cmd.paintTerritory(world, engine, { spaceId: space, layerId: layer, ring: ring(pts), value: owner, snap: 1e-9, mode: eventId ? { kind: 'new', eventId } : t.day === -Infinity ? { kind: 'correct', t } : { kind: 'change', t } } as never);
  const events = (): EventRow[] => world.all('event').filter((e) => engine.lists(e) && !isBaseEvent(e.id)).sort((a, b) => a.start_day - b.start_day);
  const name = (id: string | null) => (id ? world.get('entity', id)!.name : '-');
  return { world, space, layer, engine, country, event, paint, events, name, read: () => landLedger(world, engine, space, layer) };
}

test('where a country\'s land came from and what became of it', () => {
  const h = start(), [a, b, c] = ['A', 'B', 'C'].map(h.country);
  h.paint(a, box(0, 0, 10, 10), NEG_INF); h.paint(b, box(20, 0, 30, 10), NEG_INF);
  h.paint(a, box(10, 0, 20, 10), Y(1900)); // from nobody
  h.paint(a, box(20, 0, 25, 10), Y(1910)); h.paint(a, box(25, 0, 30, 5), Y(1920)); // from B, twice
  h.paint(c, box(0, 0, 10, 10), Y(1930)); // to C
  const L = h.read(), { came, went } = flowsOf(L.lines.get(a)!);
  assert.deepEqual(came.map((f) => [h.name(f.id), f.times, yearOf(f.from), yearOf(f.to)]).sort(), [['-', 1, 1900, 1900], ['B', 2, 1910, 1920]], 'the starting map aside');
  assert.deepEqual(went.map((f) => [h.name(f.id), f.times, yearOf(f.from)]), [['C', 1, 1930]]);
  near(came.reduce((n, f) => n + f.area, 0), L.lines.get(a)!.marks.filter((m) => m.t.day !== -Infinity).reduce((n, m) => n + m.gained, 0), 'all it gained:');
  assert.ok(came[0].area >= came[1].area, 'the most first');
  assert.deepEqual(flowsOf(L.lines.get(b)!).went.map((f) => h.name(f.id)), ['A']);
});

test('the few moments of its history: first, last, and what changed shared evenly between', () => {
  const h = start(), [a, b] = ['A', 'B'].map(h.country);
  // Ten equal steps, a tenth of them each year; then all of it lost.
  for (let i = 0; i < 10; i++) h.paint(a, box(i * 3, 0, i * 3 + 3, 5), Y(1900 + i));
  let L = h.read();
  const at = (l = L) => keyMoments(l.lines.get(a)!).map((m) => yearOf(m.t));
  assert.deepEqual(at(), [1900, 1903, 1906, 1909]);
  near(keyMoments(L.lines.get(a)!).at(-1)!.area, L.lines.get(a)!.most);
  h.paint(b, box(-1, -1, 31, 6), Y(1950));
  L = h.read();
  // (The moment it is gone shows nothing of it: the last is the last it holds land in.)
  assert.equal(at().at(-1), 1909); assert.equal(at()[0], 1900); assert.ok(at().length <= 4);
  // One that never changes has one; one that is there from the beginning starts there.
  const d = start(), x = d.country('X'), y = d.country('Y');
  d.paint(x, box(0, 0, 10, 10), NEG_INF);
  assert.deepEqual(keyMoments(d.read().lines.get(x)!).map((m) => yearOf(m.t)), ['first']);
  assert.equal(d.read().lines.get(y), undefined, 'and one with no land has no line at all');
});

test('who held a place, from when to when, and with which event', () => {
  const h = start(), [a, b] = ['A', 'B'].map(h.country), war = h.event('War', 1910), end = h.event('The end', 1930);
  h.paint(a, box(0, 0, 10, 10), Y(1900)); h.paint(b, box(0, 0, 10, 10), Y(1910), war); h.paint(null, box(0, 0, 10, 10), Y(1930), end);
  h.paint(b, box(20, 0, 30, 10), NEG_INF); h.paint(a, box(20, 0, 30, 10), Y(1920));
  const L = h.read(), arr = h.world.arrangement(h.space), at = (lon: number, lat: number) => holdersAt(L, arr.locate(lonLatToVec(lon, lat)));
  const say = (l: ReturnType<typeof at>) => l.map((x) => [h.name(x.id), yearOf(x.from), yearOf(x.to)]);
  assert.deepEqual(say(at(5, 5)), [['-', null, 1900], ['A', 1900, 1910], ['B', 1910, 1930], ['-', 1930, null]]);
  assert.deepEqual(at(5, 5).map((x) => x.eventId).slice(2), [war, end]);
  assert.deepEqual(say(at(25, 5)), [['B', null, 1920], ['A', 1920, null]], 'held from the beginning: nobody is not said first');
  assert.equal(at(25, 5)[0].eventId, null, 'and the starting map is no event');
  assert.deepEqual(at(100, 50), [], 'a place nobody ever held');
  // As the map itself has it.
  for (const y of [1850, 1905, 1915, 1925, 1940]) for (const [lon, lat] of [[5, 5], [25, 5]] as const) {
    const now = at(lon, lat).find((x) => (!x.from || compare(x.from, Y(y)) <= 0) && (!x.to || compare(x.to, Y(y)) > 0));
    assert.equal(now?.id ?? null, h.engine.valueAtPoint(h.space, h.layer, lonLatToVec(lon, lat), Y(y)), `${lon}, ${lat} in ${y}`);
  }
});

test('its events, by chapter; who else is in them; what they did to the land', () => {
  const h = start(), [a, b, c] = ['A', 'B', 'C'].map(h.country), khan = cmd.createEntity(h.world, { type_id: 'character', name: 'Khan' } as never).result;
  h.paint(a, box(0, 0, 20, 10), NEG_INF);
  const war = h.event('War', 1900), peace = h.event('Peace', 1910), feast = h.event('A feast', 1920), other = h.event('Elsewhere', 1930);
  h.paint(b, box(0, 0, 10, 10), Y(1900), war); h.paint(c, box(40, 0, 50, 10), Y(1930), other);
  setTakesPart(h.world, peace, [{ entity: khan }, { entity: a }, { name: 'Someone else' }]);
  setTakesPart(h.world, feast, [{ entity: khan }]);
  const one = cmd.createEventGroup(h.world, 'The war').result, two = cmd.createEventGroup(h.world, 'After it').result;
  cmd.setEventGroups(h.world, war, [one]); cmd.setEventGroups(h.world, peace, [two]);
  const L = h.read(), all = h.events(), names = (l: EventRow[]) => l.map((e) => e.name);
  // A lost land in the war: it is one of its events, though the change names only who it goes to.
  assert.ok(names(eventsWith(h.world, L, all, a)).includes('War'));
  assert.deepEqual(names(eventsWith(h.world, L, all, a)), ['War', 'Peace']);
  assert.deepEqual(names(eventsWith(h.world, L, all, khan)), ['Peace', 'A feast']);
  assert.deepEqual(names(eventsWith(h.world, L, all, c)), ['Elsewhere']);
  assert.deepEqual(names(eventsWith(h.world, null, all, a)), ['Peace'], 'without the land read yet: those that name it');
  assert.deepEqual(byChapter(h.world, eventsWith(h.world, L, all, khan)).map((g) => [g.chapter, names(g.events)]), [[two, ['Peace']], [null, ['A feast']]]);
  assert.deepEqual(whoIsIn(h.world, L, eventsWith(h.world, L, all, a), a).map((x) => [h.name(x.id), x.n]), [['B', 1], ['Khan', 1]]);
  assert.deepEqual([...castByEvent(h.world).get(peace)!].map(h.name).sort(), ['A', 'Khan']);
  // What the war did: B gained what A lost.
  const did = landChangedIn(L, [h.world.get('event', war)!]);
  assert.deepEqual(did.map((x) => [h.name(x.id), x.gained > 0, x.lost > 0]).sort(), [['A', false, true], ['B', true, false]]);
  near(did.find((x) => x.id === b)!.gained, did.find((x) => x.id === a)!.lost);
  assert.equal(landOfEvent(L, war).length, 1); assert.deepEqual(landOfEvent(L, feast), []); assert.deepEqual(landOfEvent(null, war), []);
  // The answers follow a change of the project.
  setTakesPart(h.world, feast, []);
  assert.deepEqual(names(eventsWith(h.world, L, h.events(), khan)), ['Peace']);
});
