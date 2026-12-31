// The Atlas (D3070): its index says in which square of the sheet a place lies, or in which sector where a grid of those is laid;
// its key and its figures tell what the galaxy has and nothing else; what stands beside the print follows its control.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ATLAS } from '../src/space/galaxy-map-atlas.ts';
import type { GalaxyFacts } from '../src/space/galaxy-map-facts.ts';
import { codeOf, sectorOf, type SectorGrid } from '../src/space/galaxy-map-sectors.ts';
import { type Ctx, squares } from '../src/space/galaxy-map-sheet.ts';

/** A canvas that only notes what is written, and where. */
function noting(words: Array<[string, number, number]>): Ctx {
  const stops = () => ({ addColorStop() { /* nothing */ } }), own: Record<string, unknown> = { measureText: (s: string) => ({ width: 6 * s.length }), fillText: (s: string, x: number, y: number) => { words.push([s, x, y]); }, createLinearGradient: stops, createRadialGradient: stops };
  return new Proxy(own, { get: (o, k) => o[k as string] ?? (() => undefined) }) as unknown as Ctx;
}
const W = 1916, H = 1118, S = 0.00857, places = [['Alpha', 0, 0], ['Beta', 30000, 0], ['Gamma', 0, 40000], ['Delta', -45000, 20000], ['Eta', 20000, -20000], ['Zeta', -10000, -50000], ['Off it', 4e5, 0]].map(([name, x, y]) => ({ name: name as string, x: x as number, y: y as number }));
const facts = (has: string[]): GalaxyFacts => ({ has, light: 2.1e10, half: 20200, rim: 53800, bar: { half: 14700, turn: 2.6 }, arms: [{ name: 'Long Arm', line: [], from: 16700, to: 52500, pitch: 12, great: true }], most: [1, 1, 1, 1], at: () => [0, 0, 0, 0] }) as unknown as GalaxyFacts;
const said = { title: 'Oruun', under: '', date: '3 May 2210', powers: [{ name: 'Karaz League', colour: [80, 120, 220] as [number, number, number], held: 64, seat: { name: 'Aerael', x: 30000, y: 0 } }], lanes: true, places, counts: { systems: 1601, lanes: 35 }, at: [0, 0] as const, radius: 60000, turn: 0 };
const placed = (more = {}): Array<[string, number, number]> => { const words: Array<[string, number, number]> = []; ATLAS.sheet!(noting(words), ATLAS, { ...said, ...more }, { x: 0, y: 0, w: W, h: H, scale: S, size: 1, free: { left: 32, right: 116 } })!.draw(); return words; };
const written = (more = {}): string => placed(more).map((w) => w[0]).join(' | ');
/** What the index says of a place: the next that is written on its line, to the right of it. */
const foundAt = (words: Array<[string, number, number]>, name: string): string | undefined => { const at = words.find((w) => w[0] === name); return at && words.filter((w) => w[2] === at[2] && w[1] > at[1]).sort((a, b) => a[1] - b[1])[0]?.[0]; };

test('the index says in which square of the sheet each place lies, however the map is turned; what is not on it is not in it', () => {
  const q = squares(W - 44, H - 44); for (const turn of [0, 1.1]) { const words = placed({ facts: facts(['old']), turn }); for (const p of places.slice(0, 6)) { const x = W / 2 + S * (p.x * Math.cos(turn) + p.y * Math.sin(turn)), y = H / 2 + S * (p.x * Math.sin(turn) - p.y * Math.cos(turn)), want = `${String.fromCharCode(65 + Math.floor(((x - 22) / (W - 44)) * q.across))} ${Math.floor(((y - 22) / (H - 44)) * q.down) + 1}`; assert.equal(foundAt(words, p.name), want, `${p.name}, turned ${turn}`); } assert.ok(!words.some((w) => w[0] === 'Off it')); }
  assert.equal(foundAt(placed(), 'Aerael'), ', Karaz League', 'a capital with whose it is');
});

test('with a grid of sectors the index tells the sector, and the frame has no squares of its own', () => {
  const grid: SectorGrid = { kind: 'squares', size: 10000 }, words = placed({ sectors: grid, facts: facts(['old']) }); for (const p of places.slice(0, 6)) assert.equal(foundAt(words, p.name), codeOf(grid, sectorOf(grid, p.x, p.y), 60000), p.name); assert.ok(!words.some((w) => w[0] === 'A' || w[0] === '1'));
});

test('its key and its figures tell what the galaxy has; what stands beside the print follows its control, and gives way when the view is near', () => {
  const all = written({ facts: facts(['old', 'young', 'dust', 'glow']) }); for (const q of ['ORUUN', '3 May 2210', '1,601 systems, 1 power, 35 lanes', 'Fig. 1. Old stars', 'Fig. 2. Young stars', 'Fig. 3. Dust', 'Fig. 4. Glowing gas', 'Dust', 'Glowing gas', '21 billion Suns', 'Long Arm', '16,700 to 52,500', 'INDEX OF PLACES', '20,000 light-years']) assert.ok(all.includes(q), q);
  const old = written({ facts: facts(['old']) }); assert.ok(old.includes('Fig. 1. Old stars') && !old.includes('Fig. 2') && !old.includes('Dust')); assert.ok(!written({ has: null }).includes('Few stars to many'), 'nothing told of a galaxy that is not drawn');
  const beside = [0, 1, 2, 3].map((v) => written({ facts: facts(['old']), look: { beside: v } })); assert.ok(beside[0].includes('ORUUN') && !beside[0].includes('KEY')); assert.ok(beside[1].includes('KEY') && !beside[1].includes('CAPITALS')); assert.ok(beside[2].includes('CAPITALS') && !beside[2].includes('Fig. 1')); assert.ok(beside[3].includes('Fig. 1'));
  const words: Array<[string, number, number]> = []; ATLAS.sheet!(noting(words), ATLAS, { ...said, facts: facts(['old']) }, { x: 0, y: 0, w: W, h: H, scale: 0.037, size: 1 })!.draw(); const near = words.map((w) => w[0]); assert.ok(near.includes('ORUUN') && near.includes('KEY') && !near.includes('CAPITALS') && !near.some((w) => w.startsWith('Fig.')));
});
