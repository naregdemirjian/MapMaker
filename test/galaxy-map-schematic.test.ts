// The Schematic (D3064, D3073): its chart of what lies how far from the middle tells only what this galaxy has, its key never
// lies on a curve, and two distances close together are written one on either side of their lines. And the Route diagram's own
// grid is told as what it is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ringsOf } from '../src/space/galaxy-map-draw.ts';
import type { GalaxyFacts } from '../src/space/galaxy-map-facts.ts';
import { lookOf } from '../src/space/galaxy-map-look.ts';
import { ROUTE } from '../src/space/galaxy-map-route.ts';
import { SCHEMATIC } from '../src/space/galaxy-map-schematic.ts';
import type { Ctx } from '../src/space/galaxy-map-sheet.ts';

/** A canvas that notes what is written, and where (its place moved with it, not turned). */
function noting(): { ctx: Ctx; words: Array<[string, number, number]> } {
  const words: Array<[string, number, number]> = [], kept: Array<[number, number]> = []; let at: [number, number] = [0, 0];
  const own: Record<string, unknown> = { save: () => { kept.push([...at]); }, restore: () => { at = kept.pop() ?? [0, 0]; }, translate: (x: number, y: number) => { at = [at[0] + x, at[1] + y]; }, measureText: (s: string) => ({ width: 5 * s.length }), fillText: (s: string, x: number, y: number) => { words.push([s, at[0] + x, at[1] + y]); } };
  return { words, ctx: new Proxy(own, { get: (o, k) => o[k as string] ?? (() => undefined), set: () => true }) as unknown as Ctx };
}
/** A round galaxy of old stars, or one that has everything; half its light within 20,000 light-years. */
function facts(everything: boolean, bar: number | null, middle = 900): GalaxyFacts {
  const many = 120, step = 500, fall = (most: number) => Float32Array.from({ length: many }, (_, i) => most * Math.exp((-i * step) / 9000)), rings = { old: fall(middle), young: fall(everything ? 40 : 0.001), dust: fall(everything ? 1 : 0.0001), glow: fall(everything ? 0.01 : 0.00001) };
  return { step, rings, light: 2e10, half: 20000, falls: 9000, rim: 52000, bar: bar === null ? null : { half: bar, turn: 0 }, arms: [], levels: [], most: middle, has: everything ? ['old', 'young', 'dust', 'glow'] : ['old'], at: () => [1, 0, 0, 0] } as unknown as GalaxyFacts;
}
const drawn = (f: GalaxyFacts): Array<[string, number, number]> => {
  const c = noting(); SCHEMATIC.sheet!(c.ctx, SCHEMATIC, { title: 'Oruun', under: 'Powers and their borders, 3 May 2210', powers: [], signs: [], lanes: false, counts: { systems: 600, lanes: 0 }, radius: 60000, middle: [958, 559], at: [0, 0], turn: 0, facts: f, look: lookOf(SCHEMATIC, {}) }, { x: 0, y: 0, w: 1916, h: 1118, scale: 0.00857, size: 1, free: { left: 32, right: 116 } })!.draw(); return c.words;
};

test('its chart names what the galaxy has and nothing else: the last traces of dust and gas in a round one are not blown up into curves', () => {
  const all = drawn(facts(true, 14700)).map((w) => w[0]), old = drawn(facts(false, null)).map((w) => w[0]); for (const q of ['What lies how far from the middle', 'old stars', 'half the light', 'thousand light-years', '1,000']) assert.ok(all.includes(q) && old.includes(q), q);
  for (const q of ['young stars', 'dust', 'glowing gas', 'of the most there is', 'most', 'bar']) assert.ok(all.includes(q) && !old.includes(q), q);
  // (a middle far brighter than usual has its place on the scale too)
  assert.ok(!all.includes('10,000') && drawn(facts(false, null, 6000)).some((w) => w[0] === '10,000'));
});

test('its key stands over the charts, not on them; the bar\'s end and half the light are written apart, however close they lie', () => {
  const all = drawn(facts(true, 14700)), at = (q: string, of = all) => of.find((w) => w[0] === q)!, top = at('1,000')[2]; assert.ok(at('old stars')[2] < top - 5 && at('young stars')[2] === at('old stars')[2] && at('dust')[2] < at('most')[2] - 5 && at('dust')[2] > top + 150);
  assert.ok(at('half the light')[1] - at('bar')[1] > 12); const close = drawn(facts(true, 19400)); assert.ok(at('half the light', close)[1] - at('bar', close)[1] > 9, 'one on either side'); const over = drawn(facts(true, 20600)); assert.ok(at('bar', over)[1] - at('half the light', over)[1] > 9);
});

test('the Route diagram\'s own grid is one of squares, told by how far apart its lines are', () => {
  assert.equal(ROUTE.rings.squares, true); assert.equal(ringsOf(ROUTE, 0.00857, 60000), 10000); assert.equal(ringsOf(ROUTE, 0.0369, 60000), 5000); assert.ok(!SCHEMATIC.rings.squares);
});
