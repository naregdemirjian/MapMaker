// A planet's detailed map as the map draws it (D272): the tiles a view needs at a level, and their heights laid into
// a grid of the view's region in the map's own layout for close-up heights (longitude and latitude, as the Earth's
// close-up heights are, D101), which the terrain shader reads in place of the planet's coarse heights there.
import { cellMetres, dirOf, tileAt, type V3 } from './cube.ts';
import type { DetailPlanet, TileId } from './levels.ts';
import type { DetailGrid } from '../../terrain/detail.ts';

export interface Region { west: number; south: number; east: number; north: number }

/** The level whose cells are about as fine as `metresPerPixel` (none finer than `finest`). */
export function levelFor(metresPerPixel: number, radiusKm: number, finest = 8): number {
  let level = 0;
  while (level < finest && cellMetres(level, radiusKm) > metresPerPixel * 1.05) level++;
  return level;
}

/** The tiles of a level a region needs (found by sampling the region finely enough to meet every tile). */
export function tilesFor(level: number, r: Region, radiusKm: number): TileId[] {
  const out = new Map<string, TileId>();
  const cellDeg = (cellMetres(level, radiusKm) / (radiusKm * 1000)) * (180 / Math.PI);
  const midLat = (r.south + r.north) / 2, cos = Math.max(0.05, Math.cos((midLat * Math.PI) / 180));
  const stepLat = Math.max(1e-6, Math.min(r.north - r.south, cellDeg * 64)), stepLon = Math.max(1e-6, Math.min(r.east - r.west, (cellDeg * 64) / cos));
  const p: V3 = [0, 0, 0];
  for (let lat = r.south; lat <= r.north + 1e-9; lat += stepLat / 2) {
    for (let lon = r.west; lon <= r.east + 1e-9; lon += stepLon / 2) {
      const t = tileAt(level, dirOf(lon, Math.max(-90, Math.min(90, lat)), p));
      out.set(`${t.level}/${t.face}/${t.x}/${t.y}`, t);
    }
    const t = tileAt(level, dirOf(r.east, Math.max(-90, Math.min(90, lat)), p));
    out.set(`${t.level}/${t.face}/${t.x}/${t.y}`, t);
  }
  for (let lon = r.west; lon <= r.east + 1e-9; lon += stepLon / 2) {
    const t = tileAt(level, dirOf(lon, r.north, p));
    out.set(`${t.level}/${t.face}/${t.x}/${t.y}`, t);
  }
  return [...out.values()];
}

/**
 * The heights of a level over a region, as a close-up grid for the map (cells of the level's size, square on the
 * ground at the region's middle; at most `maxCells` a side). Where the level is not made, the finest level above it
 * that is.
 */
export function detailGridOf(dp: DetailPlanet, level: number, r: Region, key: string, maxCells = 2048): DetailGrid {
  const R = dp.src.radiusKm * 1000, midLat = (r.south + r.north) / 2, cos = Math.max(0.05, Math.cos((midLat * Math.PI) / 180));
  let dLat = (cellMetres(level, dp.src.radiusKm) / R) * (180 / Math.PI);
  dLat = Math.max(dLat, (r.north - r.south) / maxCells, ((r.east - r.west) * cos) / maxCells);
  const dLon = dLat / cos;
  const width = Math.max(1, Math.ceil((r.east - r.west) / dLon)), height = Math.max(1, Math.ceil((r.north - r.south) / dLat));
  const data = new Int16Array(width * height), p: V3 = [0, 0, 0];
  for (let j = 0; j < height; j++) {
    const lat = r.north - (j + 0.5) * dLat;
    for (let i = 0; i < width; i++) {
      dirOf(r.west + (i + 0.5) * dLon, lat, p);
      let v: number | null = null;
      for (let l = level; l >= 0 && v === null; l--) v = dp.heightAt(l, p);
      data[j * width + i] = Math.max(-32768, Math.min(32767, Math.round(v ?? 0)));
    }
  }
  return { width, height, step: 1, data, west: r.west, north: r.north, dLon, dLat, z: level, key: `planet-detail:${key}:${level}:${r.west.toFixed(4)},${r.north.toFixed(4)},${width}x${height}` };
}
