// Step 5B, the sea (D4071): a planet's hot spots as its history lists them (tectonics/features.ts: each plume's volcanoes,
// where they are today and how old), chain by chain: how many volcanoes, how long the chain, how much of it lies in the
// open sea (the planet's own floor deeper than 1,500 m), and what stands there on the planet's own floor and on a built one.
//   node hotspots.mts <a kept project's folder> <planet-heights.i16> [<a built land's base.i16>]
import { lonLatOf, type V3 } from '../../../../../../src/planet/detail/cube.ts';
import { planetGrid, readerOf } from '../step1/common.mts';
import { planetOf } from '../step4a/common.mts';
import { POINT } from '../../../../../../src/planet/tectonics/features.ts';

const [keep, ownPath, builtPath] = process.argv.slice(2), R = Number(process.env.RADIUS ?? 6371);
const { features } = await planetOf(keep), own = readerOf(planetGrid(ownPath)), built = builtPath ? readerOf(planetGrid(builtPath)) : null;
const chains = new Map<number, Array<{ p: V3; age: number; kind: number }>>();
for (let i = 0; i < features.pointKind.length; i++) {
  if (features.pointKind[i] !== POINT.hotspot && features.pointKind[i] !== POINT.lesser) continue;
  const k = features.pointPlume[i];
  if (!chains.has(k)) chains.set(k, []);
  chains.get(k)!.push({ p: [features.pointXyz[3 * i], features.pointXyz[3 * i + 1], features.pointXyz[3 * i + 2]], age: features.pointAge[i], kind: features.pointKind[i] });
}
let seaChains = 0, seaKm = 0;
const rows: Array<[number, string]> = [];
for (const [k, c] of chains) {
  c.sort((a, b) => a.age - b.age);
  let km = 0, open = 0, openKm = 0, top = -Infinity, topBuilt = -Infinity;
  for (let i = 0; i < c.length; i++) {
    const sea = own(c[i].p) < -1500;
    if (sea) open++;
    top = Math.max(top, own(c[i].p)); if (built) topBuilt = Math.max(topBuilt, built(c[i].p));
    if (i) { const a = c[i - 1].p, b = c[i].p, d = R * Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))); km += d; if (sea && own(a) < -1500) openKm += d; }
  }
  if (openKm >= 500) { seaChains++; seaKm += openKm; }
  const [lon, lat] = lonLatOf(c[0].p);
  rows.push([openKm, `  plume ${String(k).padStart(3)} (${c[0].kind === POINT.lesser ? 'lesser' : 'great '}): ${String(c.length).padStart(3)} volcanoes, ${String(Math.round(c[c.length - 1].age)).padStart(3)} Myr, ${String(Math.round(km)).padStart(5)} km, ${String(Math.round(openKm)).padStart(5)} km in the open sea (${open} volcanoes); youngest at ${lon.toFixed(0)}, ${lat.toFixed(0)}; highest on the planet's own ${Math.round(top)} m${built ? `, on the built ${Math.round(topBuilt)} m` : ''}`]);
}
rows.sort((a, b) => b[0] - a[0]);
console.log(`${chains.size} chains; ${seaChains} with 500 km and more in the open sea (${Math.round(seaKm).toLocaleString('en')} km together)`);
if (process.env.LIST) for (const r of rows) console.log(r[1]);
