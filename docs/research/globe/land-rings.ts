// Writes Natural Earth's 50m land and lakes as polygons (each a list of rings: the outer one first, then its holes;
// lon, lat) for the globe's water mask (pack.py, D401).
//   node docs/research/globe/land-rings.ts <land.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeBasemap } from '../../../src/render-engine/basemap.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const b = decodeBasemap(JSON.parse(readFileSync(join(root, 'data/natural-earth/ne-50m.json'), 'utf8')));
type Ring = number[][];
const polygons = (g: any): Ring[][] => {
  if (!g) return [];
  if (g.type === 'FeatureCollection') return g.features.flatMap((f: any) => polygons(f.geometry));
  if (g.type === 'Feature') return polygons(g.geometry);
  if (g.type === 'GeometryCollection') return g.geometries.flatMap(polygons);
  if (g.type === 'Polygon') return [g.coordinates];
  if (g.type === 'MultiPolygon') return g.coordinates;
  return [];
};
const land = polygons(b.land), lakes = polygons(b.lakes);
writeFileSync(process.argv[2], JSON.stringify({ land, lakes }));
console.log(`${land.length} land polygons, ${lakes.length} lakes`);
