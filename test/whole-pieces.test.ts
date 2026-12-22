// (D676) The land a country is given where its row is let go on the map: the piece there, however many parcels it is drawn in, and
// no more; the chapter a shot tells.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian, NEG_INF } from '../src/core-time/index.ts';
import { lonLatToVec } from '../src/geo-kernel/vec.ts';
import { wholePieces } from '../src/ui/map-select.ts';
import { ring } from './helpers.ts';

const box = (x0: number, y0: number, x1: number, y1: number): Array<[number, number]> => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

test('a piece of land is all that touches, in one hand', () => {
  const w = new World(), spaceId = cmd.seedProject(w, 'Pieces').result.spaceId, layerId = w.all('layer').find((l) => l.kind === 'partition')!.id, e = new Engine(w);
  const [a, b] = ['A', 'B'].map((name) => cmd.createEntity(w, { type_id: 'polity', name }).result);
  const paint = (who: string, pts: Array<[number, number]>) => cmd.paintTerritory(w, e, { spaceId, layerId, ring: ring(pts), value: who, snap: 1e-9, mode: { kind: 'correct', t: NEG_INF } } as never);
  // A: two boxes side by side (once B's), and an island; B beside them.
  paint(a, box(0, 0, 10, 10)); paint(b, box(10, 0, 20, 10)); paint(b, box(20, 0, 30, 10)); paint(a, box(10, 0, 20, 10)); paint(a, box(50, 0, 60, 10));
  const t = gregorian.fromCivil({ year: 1900 }), arr = w.arrangement(spaceId), states = e.partitionState(spaceId, layerId, t), owner = (f: number) => states.get(f)?.value ?? null;
  const at = (lon: number, lat: number) => arr.locate(lonLatToVec(lon, lat)), held = (id: string) => [...states].filter(([, s]) => s.value === id).map(([f]) => f);
  const piece = wholePieces(arr, owner, [at(5, 5)]);
  assert.ok(piece.has(at(15, 5)), 'the parcel beside it');
  assert.ok(!piece.has(at(55, 5)), 'not the island');
  assert.ok(!piece.has(at(25, 5)), 'not the neighbour');
  assert.ok(piece.size < held(a).length);
  // Given away: the island stays.
  cmd.assignFaces(w, e, { spaceId, layerId, leaves: [...piece], value: b, mode: { kind: 'change', t } });
  const after = (lon: number) => e.valueAtPoint(spaceId, layerId, lonLatToVec(lon, 5), t);
  assert.deepEqual([after(5), after(15), after(25), after(55)], [b, b, b, a]);
});
