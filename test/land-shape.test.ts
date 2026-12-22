// (D677) The outline of parcels taken together, and the borders of before that are gone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian, NEG_INF, type Instant } from '../src/core-time/index.ts';
import { bordersGone, outlineOf } from '../src/domain/land-shape.ts';
import { ring } from './helpers.ts';

const Y = (y: number) => gregorian.fromCivil({ year: y });
const box = (x0: number, y0: number, x1: number, y1: number): Array<[number, number]> => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

test('one ring round what is taken together, one more round a hole in it; borders that are gone, in one piece', () => {
  const world = new World(), space = cmd.seedProject(world, 'Shapes').result.spaceId, layer = world.all('layer').find((l) => l.kind === 'partition')!.id, engine = new Engine(world);
  const [a, b, c] = ['A', 'B', 'C'].map((name) => cmd.createEntity(world, { type_id: 'polity', name }).result);
  const paint = (value: string, pts: Array<[number, number]>, t: Instant) => cmd.paintTerritory(world, engine, { spaceId: space, layerId: layer, ring: ring(pts), value, snap: 1e-9, mode: t.day === -Infinity ? { kind: 'correct', t } : { kind: 'change', t } });
  paint(a, box(0, 0, 10, 10), NEG_INF); paint(b, box(10, 0, 20, 10), NEG_INF); paint(c, box(3, 3, 6, 6), NEG_INF); paint(a, box(10, 0, 20, 10), Y(1900));
  const arr = world.arrangement(space), at = (t: Instant) => { const st = engine.partitionState(space, layer, t); return (f: number) => st.get(f)?.value ?? null; };
  const held = (id: string, t: Instant) => [...engine.partitionState(space, layer, t)].filter(([, s]) => s.value === id).map(([f]) => f);
  const closed = (l: Array<[number, number]>) => l[0][0] === l[l.length - 1][0] && l[0][1] === l[l.length - 1][1];
  const one = outlineOf(arr, held(b, NEG_INF)), all = outlineOf(arr, held(a, Y(1950)));
  assert.equal(one.length, 1); assert.ok(closed(one[0]));
  assert.equal(all.length, 2, 'the outside, and round C'); assert.ok(all.every(closed));
  const xs = all.flat().map((p) => p[0]); assert.ok(Math.abs(Math.min(...xs)) < 1e-6 && Math.abs(Math.max(...xs) - 20) < 1e-6);
  const gone = bordersGone(arr, at(Y(1899)), at(Y(1950)));
  assert.equal(gone.length, 1, 'that between A and B, whole'); assert.ok(gone[0].every((p) => Math.abs(p[0] - 10) < 1e-6)); assert.ok(Math.abs(Math.abs(gone[0][0][1] - gone[0][gone[0].length - 1][1]) - 10) < 1e-6);
  assert.deepEqual(bordersGone(arr, at(Y(1950)), at(Y(1950))), []);
  assert.deepEqual(outlineOf(arr, []), []);
});
