// (D625) Countries' own lines read from the map's history (story line step 8, the reading): each country from its
// first land to its last, what it broke away from, what it joined, what split up, conquered and freed again, the
// user's "successor of" first; read again only when the history changes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian, NEG_INF, type Instant } from '../src/core-time/index.ts';
import { countryLines, type CountryLine } from '../src/domain/story-countries.ts';
import { ring } from './helpers.ts';

const Y = (y: number) => gregorian.fromCivil({ year: y });
const box = (x0: number, y0: number, x1: number, y1: number): Array<[number, number]> => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

function history() {
  const world = new World();
  const space = cmd.seedProject(world, 'Lines').result.spaceId;
  const layer = world.all('layer').find((l) => l.kind === 'partition')!.id;
  const engine = new Engine(world);
  const country = (name: string) => cmd.createEntity(world, { type_id: 'polity', name }).result;
  const paint = (owner: string | null, pts: Array<[number, number]>, t: Instant) =>
    cmd.paintTerritory(world, engine, { spaceId: space, layerId: layer, ring: ring(pts), value: owner, snap: 1e-9, mode: t.day === -Infinity ? { kind: 'correct', t } : { kind: 'change', t } });
  const [old, rebels, north, island, west, east, free, heir] = ['Old Kingdom', 'Rebels', 'Northland', 'Island', 'West', 'East', 'Free City', 'Heir'].map(country);
  paint(old, box(0, 0, 20, 20), NEG_INF);
  paint(north, box(30, 0, 40, 20), NEG_INF);
  paint(island, box(-20, 0, -10, 10), NEG_INF);
  paint(rebels, box(12, -2, 22, 22), Y(1900)); // breaks away from the Old Kingdom
  paint(free, box(50, 0, 52, 2), Y(1920)); // on nobody's land
  paint(north, box(-20, 0, -10, 10), Y(1930)); // the Island conquered...
  paint(island, box(-20, 0, -10, 10), Y(1940)); // ...and freed
  const union = cmd.createEvent(world, { name: 'Union', type_id: 'general', start: Y(1950), end: null } as never).result;
  cmd.annex(world, engine, { spaceId: space, layerId: layer, eventId: union, from: rebels, to: north, transition: null }); // the Rebels join Northland
  paint(west, box(-2, -2, 7, 22), Y(1960)); // the Old Kingdom splits in two
  paint(east, box(7, -2, 12, 22), Y(1960));
  paint(heir, box(60, 0, 62, 2), Y(1970)); // on nobody's land, but the user says: the heir of the Free City
  cmd.relate(world, { kind: 'successor', a: heir, b: free, mode: { kind: 'change', t: Y(1970) } });
  return { world, engine, space, layer, paint, ids: { old, rebels, north, island, west, east, free, heir } };
}

test('each country\'s line: its first and last land, what it broke away from and what it joined', () => {
  const h = history();
  const lines = countryLines(h.world, h.engine);
  const by = (id: string): CountryLine => lines.find((l) => l.entity === id)!;
  const { old, rebels, north, island, west, east, free, heir } = h.ids;
  assert.deepEqual(lines.map((l) => h.world.get('entity', l.entity)!.name), ['Old Kingdom', 'Northland', 'Island', 'Rebels', 'Free City', 'West', 'East', 'Heir'], 'in order of their first land');
  // From the beginning, split up into West and East (who broke away from it), not joined to anyone.
  assert.deepEqual([by(old).start, by(old).end, by(old).joined], [null, Y(1960), null]);
  assert.equal(by(old).spans[0].ends, 'split');
  assert.deepEqual(by(old).breakaways.map((m) => m.entity), [rebels, west, east]);
  // The Rebels: from the Old Kingdom's land, into Northland by the annexation.
  assert.deepEqual([by(rebels).start, by(rebels).end, by(rebels).parent, by(rebels).parentBy, by(rebels).joined], [Y(1900), Y(1950), old, 'land', north]);
  assert.deepEqual(by(north).merges, [{ t: Y(1930), entity: island }, { t: Y(1950), entity: rebels }]);
  assert.deepEqual(by(north).breakaways, [{ t: Y(1940), entity: island }], 'the Island freed from it');
  // Conquered and freed: two spans, from the beginning to the end.
  assert.deepEqual(by(island).spans, [{ start: null, end: Y(1930), from: null, into: north, ends: 'joined' }, { start: Y(1940), end: null, from: north, into: null, ends: null }]);
  assert.deepEqual([by(island).start, by(island).end, by(island).parent, by(island).joined], [null, null, null, null], 'freed: it lasts');
  // On nobody's land: no parent; unless the user says whose successor it is.
  assert.deepEqual([by(free).parent, by(free).parentBy, by(free).end], [null, null, null]);
  assert.deepEqual([by(heir).parent, by(heir).parentBy], [free, 'successor']);
  assert.deepEqual(by(free).breakaways, [{ t: Y(1970), entity: heir }]);
  assert.deepEqual([by(west).parent, by(east).parent, by(west).start], [old, old, Y(1960)]);
});

test('names over time come along; read once until the history changes; a country losing its land to nobody is gone', () => {
  const h = history();
  cmd.renameFrom(h.world, { entity: h.ids.north, name: 'Greater Northland', mode: { kind: 'change', t: Y(1955) } });
  const first = countryLines(h.world, h.engine);
  assert.equal(countryLines(h.world, h.engine), first, 'the same answer while nothing changes');
  assert.deepEqual(first.find((l) => l.entity === h.ids.north)!.names, [{ t: Y(1955), name: 'Greater Northland' }]);
  h.paint(null, box(60, 0, 62, 2), Y(1980));
  const again = countryLines(h.world, h.engine);
  assert.notEqual(again, first, 'read again after a change');
  const heir = again.find((l) => l.entity === h.ids.heir)!;
  assert.deepEqual([heir.end, heir.joined, heir.spans[0].ends], [Y(1980), null, 'gone']);
});

test('a branch reads its own history', () => {
  const h = history();
  const b = cmd.createBranch(h.world, { name: 'What if', parent: 'main', from: Y(1945) }).result;
  const be = new Engine(h.world, b);
  // In the branch the Rebels are never annexed: the union is the main timeline's event, after the split.
  const rebels = countryLines(h.world, be).find((l) => l.entity === h.ids.rebels)!;
  assert.deepEqual([rebels.end, rebels.joined], [null, null]);
  assert.equal(countryLines(h.world, h.engine).find((l) => l.entity === h.ids.rebels)!.joined, h.ids.north);
});
