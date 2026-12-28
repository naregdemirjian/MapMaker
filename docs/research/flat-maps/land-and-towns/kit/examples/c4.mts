import { City, blob, flat, design, ss, type Part } from './lib.mts';
const { fbm } = await import('../../../../../../src/domain/flat-noise.ts');
// A round capital, planned as one drawing: rings and spokes by numbers, a green ring kept clear, needles in the middle.
const circle = (r: number, n = 180): number[] => { const g: number[] = []; for (let i = 0; i < n; i++) g.push(Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r); return g; };
const start = (c: City) => {
  c.plan('Ring capital', 14600, 10700);
  c.ground('mountains', 77, 520, (x, y, h) => 42 + 5 * fbm(x + 700, y + 900, 4200, 2, 4) + Math.max(0, h) * ss(5300, 8200, Math.hypot(x, y * 1.12)));
  c.layout('rings', circle(4830), [0, 0], { spokes: 12, more: 1, rings: 6, apart: 500, half: 0, turn: 0, bends: 0 }, { main: 'road', wide: 'main', steep: 0 });
};
const R = { pattern: 'rings', centre: [0, 0], spokes: 12, turn: 15 };
const ring = (name: string, way: string, r: number, o: Partial<Part> = {}): Part => ({ name, way, ring: circle(r), ...o });
const parts: Part[] = [
  ring('Garden ring', 'lots', 4840, { numbers: { ...R } }),
  ring('Terraces', 'rows', 3710, { numbers: { ...R, floors: [3, 5] } }),
  ring('Court blocks', 'courts', 2730, { numbers: { ...R, floors: [6, 9] } }),
  ring('Green ring', 'courts', 1870, { park: 'park' }),
  ring('Towers', 'towers', 1130, { recipe: { short: 98, long: 150, fronts: 24, width: 34, depth: 30, unequal: 6, open: 6 }, numbers: { ...R, floors: [30, 90] } }),
  ring('Needles', 'slabs', 505, { recipe: { short: 118, long: 160, width: 44, depth: 44, cover: 26, gap: 26, unequal: 4, joined: 0, askew: 0, kind: 'hall' }, numbers: { ...R, floors: [120, 230] } }),
];
const peaks: any[] = [];
design('c4', 'Ring capital', start, (c) => {
  c.build(c.blocks(circle(4801)), parts, parts[0], 9);
  c.sketch({ id: 'c4', outline: circle(4800), parts: parts.map((p) => ({ name: p.name, ring: p.ring })), peaks, strokes: [], made: c.made, rings: true });
});
