// The app's own photographs under the designs (no disaster on them): each scene in the terrain view and in the plain
// map view (the plain one tells land from sea), and where places fall on the picture (px per km, the middle).
//   OUT_DIR=<folder> node backgrounds.mjs <port>
import { open, OUT } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const a = await open(process.argv[2]);
export const scenes = {
  site: { lon: 4.9, lat: 45.2, km: 160 },        // one strike, close in
  region: { lon: 10, lat: 49, km: 1500 },        // several side by side
  europe: { lon: 22, lat: 52, km: 5200 },        // a war, middle distance
  world: { lon: 20, lat: 42, km: 30000 },        // a war, far out
  close: { lon: 13, lat: 51.5, km: 900 },        // a war, close in
  italy: { lon: 12.5, lat: 42, km: 3200 },       // a drought and the coast
  iberia: { lon: -4.5, lat: 40.3, km: 1500 },    // fire, flood, quake: the sheet of kinds
};
const info = {};
const zoomOf = (lat, km) => Math.log2((40075 * Math.cos(lat * Math.PI / 180)) / (0.96 * km));
for (const view of ['terrain', 'map']) {
  await a.terrain(view === 'terrain');
  for (const [name, sc] of Object.entries(scenes)) {
    await a.view(sc.lon, sc.lat, sc.km, -1, 5000);
    info[name] = await a.p.evaluate(({ sc, zoom }) => {
      const m = window.__mapmaker, s = m.store, c = document.querySelector('canvas');
      const v = m.bench.makeView({ ...s.camera, lon: sc.lon, lat: sc.lat, zoom, rotation: 0, projection: 'equirectangular' }, c.clientWidth, c.clientHeight);
      const pr = (q) => { const x = v.projection(q); return x ? [x[0], x[1]] : null; };
      const p0 = pr([sc.lon - 0.05, sc.lat]), p1 = pr([sc.lon + 0.05, sc.lat]), km = 0.1 * 111.32 * Math.cos(sc.lat * Math.PI / 180);
      return { centre: pr([sc.lon, sc.lat]), pxPerKm: Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / km, size: [c.clientWidth, c.clientHeight], lon: sc.lon, lat: sc.lat, degX: Math.abs(p1[0] - p0[0]) / 0.1, degY: Math.abs(pr([sc.lon, sc.lat + 0.05])[1] - pr([sc.lon, sc.lat - 0.05])[1]) / 0.1 };
    }, { sc, zoom: zoomOf(sc.lat, sc.km) });
    await a.shoot(`bg-${name}-${view}`);
  }
}
writeFileSync(OUT + 'info.json', JSON.stringify(info, null, 1));
console.log(JSON.stringify(info));
await a.b.close();
