// A country's land as a band of a timeline (D677): how high it stands through the years shown, its slopes, its signs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian, NEG_INF, type Instant } from '../src/core-time/index.ts';
import { landLedger, type LandChange, type LandLine } from '../src/domain/land-ledger.ts';
import { bandOf, endOf, levelOf, signsOf } from '../src/ui/time/bands.ts';
import { ring } from './helpers.ts';

const Y = (y: number) => gregorian.fromCivil({ year: y });
const box = (x0: number, y0: number, x1: number, y1: number): Array<[number, number]> => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const round = (l: Array<[number, number]>) => l.map(([x, y]) => [Math.round(x), Math.round(y)]);
/** A line made by hand: at each moment, how much it holds from then on (over `to`, where it takes a while). */
function line(...at: Array<[from: Instant, area: number, to?: Instant]>): LandLine {
  let was = 0;
  const l: LandLine = { id: 'x', marks: [], most: Math.max(...at.map((a) => a[1])), slow: at.some((a) => !!a[2]) };
  for (const [t, area, to] of at) { l.marks.push({ t, end: to ?? t, change: {} as LandChange, gained: Math.max(0, area - was), lost: Math.max(0, was - area), area, parcels: area ? 1 : 0 }); was = area; }
  return l;
}

test('level between its changes, a step at each; the same height whatever years are shown', () => {
  const l = line([NEG_INF, 50], [Y(1900), 100], [Y(1950), 0]);
  assert.deepEqual(round(bandOf(l, { start: 1800, end: 2000, w: 200 }, 20)), [[0, 10], [100, 10], [100, 20], [150, 20], [150, 0], [200, 0]]);
  assert.deepEqual(round(bandOf(l, { start: 1910, end: 1940, w: 200 }, 20)), [[0, 20], [200, 20]]);
  assert.deepEqual(round(bandOf(l, { start: 1960, end: 1980, w: 200 }, 20)), [[0, 0], [200, 0]]);
  assert.equal(levelOf(l, 0.1, 20), 3, 'a little land is seen'); assert.equal(levelOf(l, 0, 20), 0);
  assert.equal(Math.round(endOf(l)!), 1950); assert.equal(endOf(line([NEG_INF, 5], [Y(1900), 9])), null);
});

test('a change that takes years is a slope, also where only its middle is shown', () => {
  const l = line([NEG_INF, 100], [Y(1900), 0, Y(1920)]);
  assert.deepEqual(round(bandOf(l, { start: 1880, end: 1940, w: 60 }, 20)), [[0, 20], [20, 20], [20, 20], [40, 3], [40, 0], [60, 0]], 'the last of it is seen until it is gone');
  assert.deepEqual(round(bandOf(l, { start: 1905, end: 1915, w: 100 }, 20)), [[0, 15], [100, 5]]);
});

test('its signs: gained and lost; those too near to tell apart are one, by the largest of them', () => {
  const l = line([NEG_INF, 50], [Y(1900), 100], [Y(1903), 90], [Y(1950), 10]);
  const far = signsOf(l, { start: 1800, end: 2000, w: 200 }, 20), near = signsOf(l, { start: 1895, end: 1905, w: 200 }, 20);
  assert.deepEqual(far.map((s) => [Math.round(s.x), Math.sign(s.net), s.marks.length]), [[100, 1, 2], [150, -1, 1]], 'none for the starting map');
  assert.deepEqual(near.map((s) => [Math.sign(s.net), s.marks.length]), [[1, 1], [-1, 1]]);
});

test('from a real history', () => {
  const world = new World(), space = cmd.seedProject(world, 'Bands').result.spaceId, layer = world.all('layer').find((l) => l.kind === 'partition')!.id, engine = new Engine(world);
  const a = cmd.createEntity(world, { type_id: 'polity', name: 'A' }).result, b = cmd.createEntity(world, { type_id: 'polity', name: 'B' }).result;
  const paint = (value: string, r: Array<[number, number]>, t: Instant) => cmd.paintTerritory(world, engine, { spaceId: space, layerId: layer, ring: ring(r), value, snap: 1e-9, mode: t.day === -Infinity ? { kind: 'correct', t } : { kind: 'change', t } });
  paint(a, box(0, 0, 10, 10), NEG_INF); paint(b, box(0, 0, 10, 10), Y(1900));
  const L = landLedger(world, engine, space, layer), s = { start: 1800, end: 2000, w: 200 };
  assert.deepEqual(round(bandOf(L.lines.get(a)!, s, 20)), [[0, 20], [100, 20], [100, 0], [200, 0]]);
  assert.deepEqual(round(bandOf(L.lines.get(b)!, s, 20)), [[0, 0], [100, 0], [100, 20], [200, 20]]);
});
