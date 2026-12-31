// Step 4A (D4045): the real Earth's plate lines by kind, for the test of ranges on the Earth: Bird's steps (PB2002, Bird
// 2003; fetched by ../../../planet-realism/kit/fetch-earth.sh's source, PB2002_steps.json; ODC Attribution; used for
// measuring only, not carried in the app) joined into lines as a planet's are (src/planet/tectonics/features.ts): each a
// kind (LINE), a rate (mm a year across the line) and, for a trench, the side of the plate above it, found by the heights
// (the higher side within 400 km). Also said of each: how much of the upper side (or of both, for a collision) is land.
//   node earth-lines.mts <PB2002_steps.json> <out earth-lines.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { earthGrid, readerOf } from '../step1/common.mts';
import { LINE, unit } from './common.mts';

const [src, out] = process.argv.slice(2), steps = (JSON.parse(readFileSync(src, 'utf8')) as { features: Array<{ properties: Record<string, any>; geometry: { coordinates: Array<[number, number]> } }> }).features;
const KIND: Record<string, number> = { SUB: LINE.trench, OCB: LINE.trench, CCB: LINE.collision, OSR: LINE.ridge, CRB: LINE.rift, OTF: LINE.transform, CTF: LINE.transform };
const read = readerOf(await earthGrid());
type L = { kind: number; klass: string; name: string; rate: number; len: number; pts: Array<[number, number]>; side: number; land: number; high: number };
const lines: L[] = [];
let cur: L | null = null;
for (const s of steps) {
  const p = s.properties, kind = KIND[p.STEPCLASS], a: [number, number] = [p.STARTLONG, p.STARTLAT], b: [number, number] = [p.FINALLONG, p.FINALLAT];
  const last = cur?.pts[cur.pts.length - 1];
  if (!cur || cur.kind !== kind || cur.name !== p.PLATEBOUND || !last || Math.hypot(last[0] - a[0], last[1] - a[1]) > 0.01) { cur = { kind, klass: p.STEPCLASS, name: p.PLATEBOUND, rate: 0, len: 0, pts: [a], side: 0, land: 0, high: 0 }; lines.push(cur); }
  cur.pts.push(b); cur.rate += Math.abs(p.VELOCITYDI) * p.STEPLENGTH; cur.len += p.STEPLENGTH;
}
// Each line's sides by the heights: strips from 100 to 400 km to its left and to its right.
const KM = 6371.0088;
for (const l of lines) {
  l.rate /= Math.max(1e-9, l.len);
  let hl = 0, hr = 0, ll = 0, lr = 0, n = 0;
  for (let q = 0; q + 1 < l.pts.length; q++) {
    const a = unit(...l.pts[q]), b = unit(...l.pts[q + 1]), mid = [a[0] + b[0], a[1] + b[1], a[2] + b[2]], ml = Math.hypot(mid[0], mid[1], mid[2]), m = mid.map((v) => v / ml);
    const left = [m[1] * (b[2] - a[2]) - m[2] * (b[1] - a[1]), m[2] * (b[0] - a[0]) - m[0] * (b[2] - a[2]), m[0] * (b[1] - a[1]) - m[1] * (b[0] - a[0])], k = Math.hypot(left[0], left[1], left[2]) || 1;
    for (const d of [100, 200, 300, 400]) for (const s of [1, -1]) {
      const e = (s * d) / KM, v = [m[0] * Math.cos(e) + (left[0] / k) * Math.sin(e), m[1] * Math.cos(e) + (left[1] / k) * Math.sin(e), m[2] * Math.cos(e) + (left[2] / k) * Math.sin(e)], h = read(v);
      if (s > 0) { hl += h; if (h > 0) ll++; } else { hr += h; if (h > 0) lr++; }
    }
    n += 4;
  }
  if (!n) continue;
  if (l.kind === LINE.trench) { l.side = hl >= hr ? 1 : -1; l.land = (l.side > 0 ? ll : lr) / n; l.high = (l.side > 0 ? hl : hr) / n; } else { l.land = (ll + lr) / (2 * n); l.high = (hl + hr) / (2 * n); }
}
writeFileSync(out, JSON.stringify(lines.map((l) => ({ ...l, rate: +l.rate.toFixed(1), len: Math.round(l.len), land: +l.land.toFixed(2), high: Math.round(l.high), pts: l.pts.map(([a, b]) => [+a.toFixed(3), +b.toFixed(3)]) }))));
const sum = (f: (l: L) => boolean) => Math.round(lines.filter(f).reduce((s, l) => s + l.len, 0));
console.log(`${lines.length} lines; trenches ${sum((l) => l.kind === LINE.trench)} km, of them with land above (a third or more) ${sum((l) => l.kind === LINE.trench && l.land >= 0.33)} km; collisions ${sum((l) => l.kind === LINE.collision)} km, on land (half or more) ${sum((l) => l.kind === LINE.collision && l.land >= 0.5)} km; rifts ${sum((l) => l.kind === LINE.rift)} km, on land ${sum((l) => l.kind === LINE.rift && l.land >= 0.5)} km; ridges ${sum((l) => l.kind === LINE.ridge)} km; transforms ${sum((l) => l.kind === LINE.transform)} km`);
