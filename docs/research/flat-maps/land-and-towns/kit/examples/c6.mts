import { City, blob, flat, design, ss, K, type Part } from './lib.mts';
const { fbm } = await import('../../../../../../src/domain/flat-noise.ts');
// Giants of the user's own over a low dense city: one giant drawn once, set down many times; the town is built round them.
const city = blob(0, 0, 3500, 2350, 3.1, 0, 0.05);
const giants: Array<[number, number, number]> = [];
const G = 840; for (let j = -2; j <= 2; j++) for (let i = -4; i <= 4; i++) { const x = (i + (j % 2 ? 0.5 : 0)) * G, y = j * G; if ((x / 3150) ** 2 + (y / 2080) ** 2 < 1) giants.push([x, y, Math.hypot(x / 1.4, y)]); }
const start = (c: City) => {
  c.plan('City of giants', 9400, 6900);
  c.ground('mountains', 5, 260, (x, y, h) => 22 + 7 * fbm(x + 700, y + 900, 2600, 6, 4) + Math.max(0, h) * ss(3000, 4600, Math.hypot(x / 1.35, y)));
  c.save(K.addKind(c.w, 'building', 'Giant', { from: 'hall', settings: { height: 600, colour: '#cfd6dc' } as any }));
  const by = (n: string) => [...c.w.all('flat_kind')].find((k: any) => k.name === n)?.kind_id;
  const top = by('Giant'), list: any[] = [];
  const poly = (x: number, y: number, r: number, n: number, a: number) => { const g: number[] = []; for (let k = 0; k < n; k++) g.push(x + Math.cos(a + (k / n) * 2 * Math.PI) * r, y + Math.sin(a + (k / n) * 2 * Math.PI) * r); return g.map((v) => Math.round(v * 10) / 10); };
  const plus = (x: number, y: number, w: number, l: number, a: number) => { const p = [[w, l], [-w, l], [-w, w], [-l, w], [-l, -w], [-w, -w], [-w, -l], [w, -l], [w, -w], [l, -w], [l, w], [w, w]], ct = Math.cos(a), st = Math.sin(a); return p.flatMap(([u, v]) => [Math.round((x + u * ct - v * st) * 10) / 10, Math.round((y + u * st + v * ct) * 10) / 10]); };
  for (const [x, y, d] of giants) { const h = 640; void d; list.push({ kind: 'building', props: { cls: top, height: h }, geom: plus(x, y, 46, 158, Math.PI / 4) }); }
  c.add(list, 'Giants');
  c.layout('grid', city, [G / 2, G / 2], { apart: G, turn: 0, wideEvery: 2, across: 0, bends: 0 }, { steep: 0 });
};
const parts: Part[] = [
  { name: 'Lanes', way: 'lanes', ring: city, numbers: { floors: [2, 5] } },
  { name: 'Slab belt', way: 'courts', ring: blob(0, 0, 1700, 1250, 2, 0, 0.05), recipe: { short: 74, long: 118, fronts: 14, depth: 16, width: 18 }, numbers: { floors: [9, 22] } },
];
design('c6', 'City of giants', start, (c) => {
  const rim = [...city, city[0], city[1]]; c.dense(rim, 420, 55);
  c.build(c.blocks(city), parts, parts[0], 6);
  c.sketch({ id: 'c6', outline: city, parts: parts.slice(1).map((p) => ({ name: p.name, ring: p.ring })), peaks: [], giants, strokes: [], made: c.made });
});
