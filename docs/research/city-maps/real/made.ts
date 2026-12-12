// What the app's fill templates make, written as the real samples are kept, for `made.py` to measure with the tool
// that measured the real places (D400): a square of 1.4 km filled, the middle kilometre measured.
//   node --experimental-strip-types docs/research/city-maps/real/made.ts <out folder>
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FILL_TEMPLATES, fillArea } from '../../../../src/domain/flat-fill.ts';
import { roadClass } from '../../../../src/domain/flat-kinds.ts';

const out = process.argv[2];
if (!out) throw new Error('Give the folder to write to.');
mkdirSync(out, { recursive: true });
const KX = 111320, KY = 110574, H = 500, R = 700;
const geo = (g: number[]) => { const p = []; for (let i = 0; i < g.length; i += 2) p.push({ lat: g[i + 1] / KY, lon: g[i] / KX }); return p; };
for (const t of FILL_TEMPLATES) {
  // (The square a whole number of blocks each way, as near 1.4 km as that allows: no block is stretched to fit.)
  const RU = (Math.max(1, Math.round((2 * R) / t.recipe.long)) * t.recipe.long) / 2, RV = (Math.max(1, Math.round((2 * R) / t.recipe.short)) * t.recipe.short) / 2;
  const made = fillArea([-RV, -RU, RV, -RU, RV, RU, -RV, RU], { ...t.recipe, turn: 0 }, 1);
  const elements = [
    ...made.buildings.map((b) => ({ type: 'way', tags: { building: 'yes' }, geometry: geo([...b.geom, b.geom[0], b.geom[1]]) })),
    ...made.streets.map((s) => ({ type: 'way', tags: { highway: 'residential' }, geometry: geo(s.geom) })),
  ];
  writeFileSync(join(out, `${t.id}.json`), JSON.stringify({ bbox: [-H / KY, -H / KX, H / KY, H / KX], family: t.family, name: t.name, elements }));
  console.log(t.id, 'streets', made.streets.length, 'buildings', made.buildings.length, 'built on', ((100 * made.covered) / made.area).toFixed(1), '%', 'a hectare', (made.buildings.length / (made.area / 1e4)).toFixed(1), 'usual', Math.round(made.usual), 'm²');
}
