// A planet's relief as its map has it (the Planet Studio's overhaul, Stage 2 step 12, second part, D277): the
// relief's level (about 5 km a cell on an Earth) over the six faces of the cube in one array of whole metres, read at
// any place; the map's picture of the whole planet made from it (as the Earth's bundled heights are, 4096 × 2048
// cells) and its close-ups (a grid of the region in view, read in place of the picture there, as the Earth's are);
// and the file it is kept in with the project.
//
// File "MMR1" (little-endian): "MMR1", a uint32 length and that many bytes of JSON ({ radiusKm, N, noSea, version,
// base: [width, height] }), then the relief's faces as a terrain file ("MMT1", terrain/grid.ts: the six faces one
// under another, N wide and 6 N high), then the whole planet's picture as another.
import { T, faceCells, faceOf, faceAB, colOf, rowOf, dirOf, type V3 } from './cube.ts';
import { RELIEF } from './relief.ts';
import { terrainHeader, terrainPlanes, gridFromPlanes, readTerrainHeader, type ElevationGrid } from '../../terrain/grid.ts';
import type { DetailGrid } from '../../terrain/detail.ts';
import type { TileData } from './levels.ts';

/** The relief as its map has it. */
export interface ReliefMap {
  radiusKm: number;
  /** Cells along a face's side (the relief's level), and the heights (whole metres), face by face, row by row. */
  N: number;
  data: Int16Array;
  /** A world with no sea (its heights against its lowest ground). */
  noSea?: boolean;
  /** The whole planet's picture for its map (made once). */
  base?: ElevationGrid;
}

/** The map's picture of a planet's relief: as the Earth's bundled heights (about 10 km a cell on an Earth). */
export const BASE_WIDTH = 4096, BASE_HEIGHT = 2048;
/** How the relief's file is laid out (a change to it is read as no relief kept). */
export const RELIEF_FILE_VERSION = 1;

/** The relief as its map has it, from the relief's tiles (each T × T heights of its face's columns and rows). */
export function reliefMapOf(tile: (face: number, x: number, y: number) => TileData, radiusKm: number, noSea = false): ReliefMap {
  const N = faceCells(RELIEF), k = 2 ** RELIEF, data = new Int16Array(6 * N * N);
  for (let f = 0; f < 6; f++) for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) {
    const h = tile(f, x, y).h;
    for (let j = 0; j < T; j++) {
      const row = (f * N + y * T + j) * N + x * T;
      for (let i = 0; i < T; i++) data[row + i] = Math.max(-32768, Math.min(32767, Math.round(h[j * T + i])));
    }
  }
  return { radiusKm, N, data, ...(noSea ? { noSea: true } : {}) };
}

/** A face's cell's height, its column and row past the face's edge held to the edge. */
function cellOf(m: ReliefMap, f: number, gi: number, gj: number): number {
  const N = m.N;
  gi = gi < 0 ? 0 : gi > N - 1 ? N - 1 : gi;
  gj = gj < 0 ? 0 : gj > N - 1 ? N - 1 : gj;
  return m.data[(f * N + gj) * N + gi];
}

const ab: [number, number] = [0, 0];
/** The relief's height at a direction (m: bilinear between the four cells round it). */
export function reliefAt(m: ReliefMap, p: ArrayLike<number>): number {
  const f = faceOf(p);
  faceAB(f, p, ab);
  const N = m.N, x = colOf(ab[0], N), y = rowOf(ab[1], N), x0 = Math.floor(x), y0 = Math.floor(y), tx = x - x0, ty = y - y0;
  if (x0 >= 0 && y0 >= 0 && x0 < N - 1 && y0 < N - 1) {
    const k = (f * N + y0) * N + x0, d = m.data;
    return (d[k] * (1 - tx) + d[k + 1] * tx) * (1 - ty) + (d[k + N] * (1 - tx) + d[k + N + 1] * tx) * ty;
  }
  return (cellOf(m, f, x0, y0) * (1 - tx) + cellOf(m, f, x0 + 1, y0) * tx) * (1 - ty) + (cellOf(m, f, x0, y0 + 1) * (1 - tx) + cellOf(m, f, x0 + 1, y0 + 1) * tx) * ty;
}

/**
 * The whole planet's picture for its map: longitude-latitude cells (`width` × `height`), each the mean of the relief
 * at four places within it (so the relief's valleys, finer than the picture, are not drawn as a moiré).
 */
export function reliefBase(m: ReliefMap, width = BASE_WIDTH, height = BASE_HEIGHT): ElevationGrid {
  const data = new Int16Array(width * height), p: V3 = [0, 0, 0];
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      let s = 0;
      for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) {
        dirOf(-180 + ((i + 0.25 + 0.5 * a) * 360) / width, 90 - ((j + 0.25 + 0.5 * b) * 180) / height, p);
        s += reliefAt(m, p);
      }
      data[j * width + i] = Math.round(s / 4);
    }
  }
  return { width, height, step: 1, data, ...(m.noSea ? { noSea: true } : {}) };
}

/** Metres across a relief cell at the middle of a face. */
export const reliefCellMetres = (m: ReliefMap) => ((Math.PI / 2) * m.radiusKm * 1000) / m.N;

/**
 * The relief over a region as a close-up grid for the map (D101's layout: longitude and latitude from the region's
 * north-west corner): cells as fine as the relief's, square on the ground at the region's middle, at most `maxCells`
 * a side (coarser for a large region). `west` may be less than −180 or the region run past 180: it goes on round.
 */
export function reliefDetail(m: ReliefMap, r: { west: number; south: number; east: number; north: number }, key: string, maxCells = 2048): DetailGrid {
  const R = m.radiusKm * 1000, midLat = (r.south + r.north) / 2, cos = Math.max(0.05, Math.cos((midLat * Math.PI) / 180));
  let dLat = (reliefCellMetres(m) / R) * (180 / Math.PI);
  dLat = Math.max(dLat, (r.north - r.south) / maxCells, ((r.east - r.west) * cos) / maxCells);
  const dLon = dLat / cos;
  const width = Math.max(1, Math.ceil((r.east - r.west) / dLon)), height = Math.max(1, Math.ceil((r.north - r.south) / dLat));
  const data = new Int16Array(width * height), p: V3 = [0, 0, 0];
  for (let j = 0; j < height; j++) {
    const lat = Math.max(-90, Math.min(90, r.north - (j + 0.5) * dLat));
    for (let i = 0; i < width; i++) {
      dirOf(r.west + (i + 0.5) * dLon, lat, p);
      data[j * width + i] = Math.round(reliefAt(m, p));
    }
  }
  return { width, height, step: 1, data, west: r.west, north: r.north, dLon, dLat, z: RELIEF, key: `relief:${key}:${r.west.toFixed(4)},${r.north.toFixed(4)},${width}x${height}`, whole: true, ...(m.noSea ? { noSea: true } : {}) };
}

type Zip = (bytes: Uint8Array) => Uint8Array | Promise<Uint8Array>;

/** The relief's file (see the head of this file); its picture made first if it is not. */
export async function encodeRelief(m: ReliefMap, deflate: Zip): Promise<Uint8Array> {
  const base = m.base ?? (m.base = reliefBase(m));
  const faces: ElevationGrid = { width: m.N, height: 6 * m.N, step: 1, data: m.data };
  const part = async (g: ElevationGrid) => { const head = terrainHeader(g), z = await deflate(terrainPlanes(g)), out = new Uint8Array(head.length + z.length); out.set(head); out.set(z, head.length); return out; };
  const a = await part(faces), b = await part(base);
  const meta = new TextEncoder().encode(JSON.stringify({ radiusKm: m.radiusKm, N: m.N, noSea: !!m.noSea, version: RELIEF_FILE_VERSION, base: [base.width, base.height], faces: a.length }));
  const out = new Uint8Array(8 + meta.length + a.length + b.length), view = new DataView(out.buffer);
  out.set([77, 77, 82, 49]);
  view.setUint32(4, meta.length, true);
  out.set(meta, 8); out.set(a, 8 + meta.length); out.set(b, 8 + meta.length + a.length);
  return out;
}

/** Reads a relief's file (null for one of another layout). */
export async function decodeRelief(bytes: Uint8Array, inflate: Zip): Promise<ReliefMap | null> {
  if (bytes.length < 8 || String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== 'MMR1') throw new Error('Not a planet\'s relief');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), len = view.getUint32(4, true);
  const meta = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + len))) as { radiusKm: number; N: number; noSea: boolean; version: number; faces: number };
  if (meta.version !== RELIEF_FILE_VERSION) return null;
  const read = async (part: Uint8Array) => { const { width, height, step } = readTerrainHeader(part); return gridFromPlanes(width, height, step, await inflate(part.subarray(16))); };
  const a = bytes.subarray(8 + len, 8 + len + meta.faces), b = bytes.subarray(8 + len + meta.faces);
  const faces = await read(a), base = await read(b);
  if (faces.width !== meta.N || faces.height !== 6 * meta.N) throw new Error('Damaged relief file');
  return { radiusKm: meta.radiusKm, N: meta.N, data: faces.data, ...(meta.noSea ? { noSea: true, base: { ...base, noSea: true } } : { base }) };
}
