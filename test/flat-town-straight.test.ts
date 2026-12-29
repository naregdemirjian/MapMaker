// Side streets that go straight on across a main road (D8047): where they may meet it is worked out from the road
// alone, so that two quarters agree without knowing each other. Counted on one quarter's edge against the other's.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTown, fromMark, streetMark, townDefaults, type TownAsk, type TownLine } from '../src/domain/flat-town.ts';
import { fillTemplate } from '../src/domain/flat-fill.ts';
import { bayFor } from '../src/domain/flat-town-plan.ts';

const NONE = { x0: 0, y0: 0, cell: 1, cols: 0, rows: 0, h: null, sea: 0, waters: [] };
/** Two quarters with a main road between them (x = 0), each built by itself, and a road that ends on it from the east. */
function two(a: string, b: string, o: { bay?: boolean; tee?: boolean } = {}) {
  const bay = bayFor([fillTemplate(a).recipe, fillTemplate(b).recipe]), main = (geom: number[], own = false): TownLine => ({ geom, cls: 'main', width: 12, main: true, join: 40, ...(own && o.bay !== false ? { bay } : {}) });
  const lines = [main([0, -900, 0, 900], true), main([-2000, 450, 2000, 450]), main([-2000, -450, 2000, -450]), main([-900, -900, -900, 900]), main([700, -900, 700, 900]), ...(o.tee ? [main([0, 130, 700, 130])] : [])];
  const ask = (way: string, outline: number[], sides: number[]): TownAsk => ({ outline, recipe: fillTemplate(way).recipe, numbers: { ...townDefaults(way), mainEvery: 0 }, seed: 5, ground: NONE as TownAsk['ground'], lines, sides, stage: 'streets' });
  const west = buildTown(ask(a, [-900, -450, 0, -450, 0, 450, -900, 450], [2, 0, 1, 3]));
  const east = o.tee ? [buildTown(ask(b, [0, -450, 700, -450, 700, 130, 0, 130], [2, 4, 5, 0])), buildTown(ask(b, [0, 130, 700, 130, 700, 450, 0, 450], [5, 4, 1, 0]))] : [buildTown(ask(b, [0, -450, 700, -450, 700, 450, 0, 450], [2, 4, 1, 0]))];
  const ends = (made: ReturnType<typeof buildTown>[]) => made.flatMap((m) => m.streets).flatMap((s) => [0, s.geom.length - 2].filter((i) => Math.abs(s.geom[i]) < 0.05 && Math.abs(s.geom[i + 1]) < 449).map((i) => s.geom[i + 1])).sort((p, q) => p - q);
  const W = ends([west]), E = ends(east), on = W.filter((y) => E.some((z) => Math.abs(z - y) < 0.05)).length;
  return { W, E, on, staggered: W.filter((y) => E.some((z) => Math.abs(z - y) >= 0.05 && Math.abs(z - y) < 15)).length };
}

test('the same way on both sides of a main road: every street goes straight on, also where a road ends on it', () => {
  for (const way of ['towers', 'courts', 'rows', 'lots', 'lanes', 'slabs']) for (const tee of [false, true]) {
    const r = two(way, way, { tee }), what = `${way}${tee ? ' with a road that ends there' : ''}: ${r.W.map(Math.round)} | ${r.E.map(Math.round)}`;
    assert.ok(r.W.length >= 3 && r.on >= Math.min(r.W.length, r.E.length) - 1 && r.staggered === 0, what);
    // (The road that ends on it goes on as a street of the other side.)
    if (tee) assert.ok(r.W.some((y) => Math.abs(y - 130) < 0.05), what);
  }
});

test('two ways of building: about half and more go on, and none is staggered', () => {
  for (const [a, b] of [['courts', 'rows'], ['towers', 'rows'], ['lots', 'courts'], ['slabs', 'lanes']]) {
    const r = two(a, b), what = `${a} | ${b}: ${r.W.map(Math.round)} | ${r.E.map(Math.round)}`;
    assert.ok(r.on >= 0.45 * Math.min(r.W.length, r.E.length) && r.staggered === 0, what);
  }
});

test('the road keeps its numbers with it', () => {
  assert.deepEqual(fromMark(streetMark('r', 32.5, [58, 150])), { join: 32.5, bay: [58, 150] });
  assert.deepEqual(fromMark('m:s:40'), { join: 40 });
  assert.deepEqual(fromMark('m:2'), {});
  assert.deepEqual(fromMark('s:q1_2:3_4'), {});
  assert.deepEqual(bayFor([{ short: 110, long: 140 }, { short: 58, long: 150 }] as never), [56.5, 144.9]);
});
