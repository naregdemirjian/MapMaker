// The land round a fire or a lava flow, by the coast the map draws (D13006). The Earth's base heights are coarse: a strait
// or a narrow gulf often stands above the sea in them, and a fire worked out from heights alone crossed it. Here the land
// and its lakes round the source are drawn once into a small picture from the coast's own shapes, and read back:
// whether a place is water. The picture is of the ground round the source, not of the frame, so what is worked out from
// it is the same at any size of the view.
import type { Basemap, BasemapScale, Box } from './basemap.ts';

/** Points across the picture: four to each cell of a spread's grid (`WAYS_CELLS`). */
const ACROSS = 1024;
export interface WaterRound { key: string; at: (lon: number, lat: number) => boolean }

const kept = new Map<string, WaterRound>();
/** The coast's scale that suits a picture so many points a degree: the 1:50m one, the 1:10m one (where it has been loaded) for smaller ground. */
function scaleFor(basemap: Basemap, perDegree: number): BasemapScale | null {
  const s = basemap.scales;
  if (!s.length) return null;
  return perDegree > 40 ? s[s.length - 1] : s[Math.min(1, s.length - 1)];
}

/** The water round `centre`, out to `halfKm` each way (null: no coast to read, or nowhere to draw). */
export function waterRound(basemap: Basemap, centre: [number, number], halfKm: number, planetKm: number): WaterRound | null {
  if (typeof OffscreenCanvas === 'undefined') return null;
  const rad = Math.PI / 180, halfLat = halfKm / planetKm / rad, halfLon = Math.min(180, halfLat / Math.max(0.05, Math.cos(centre[1] * rad)));
  const scale = scaleFor(basemap, ACROSS / (2 * halfLat));
  if (!scale) return null;
  const key = `${basemap.version}:${scale.scale}|${centre[0]},${centre[1]}|${halfKm}|${planetKm}`, had = kept.get(key);
  if (had) return had;
  const n = ACROSS, west = centre[0] - halfLon, north = centre[1] + halfLat, kx = n / (2 * halfLon), ky = n / (2 * halfLat);
  const ctx = new OffscreenCanvas(n, n).getContext('2d', { willReadFrequently: true })!;
  const lay = (shapes: GeoJSON.MultiPolygon, boxes: Box[]) => {
    ctx.beginPath();
    shapes.coordinates.forEach((poly, i) => {
      const b = boxes[i];
      if (b[1] > north || b[3] < north - 2 * halfLat) return;
      for (const turn of [-360, 0, 360]) {
        if (b[2] + turn < west || b[0] + turn > west + 2 * halfLon) continue;
        for (const ring of poly) { ring.forEach(([x, y], j) => { const px = (x + turn - west) * kx, py = (north - y) * ky; if (j) ctx.lineTo(px, py); else ctx.moveTo(px, py); }); ctx.closePath(); }
      }
    });
    ctx.fill('evenodd');
  };
  ctx.fillStyle = '#fff';
  lay(scale.land, scale.boxes.land);
  ctx.globalCompositeOperation = 'destination-out';
  lay(scale.lakes, scale.boxes.lakes);
  const data = ctx.getImageData(0, 0, n, n).data, water = new Uint8Array(n * n);
  for (let i = 0; i < n * n; i++) water[i] = data[4 * i + 3] < 128 ? 1 : 0;
  const out: WaterRound = {
    key,
    at: (lon, lat) => { const x = Math.floor((lon - west) * kx), y = Math.floor((north - lat) * ky); return x >= 0 && y >= 0 && x < n && y < n && water[y * n + x] === 1; },
  };
  kept.set(key, out);
  while (kept.size > 24) kept.delete(kept.keys().next().value!);
  return out;
}
