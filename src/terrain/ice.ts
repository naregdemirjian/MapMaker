// The Earth's lasting ice as it is mapped (D2000): glaciers, ice caps, the ice sheets and the floating shelves, from
// the scientists' own outlines, not from a height on the slopes. Its share and how bare it lies are shipped as
// pictures (data/terrain/mapcolour/ice-<x>-<y>.webp close in, earth-ice-4096.webp from afar; made by
// docs/research/earth-edges/kit). Here: its tone, and how it lies on a cell of land.

const hex = (s: string): [number, number, number] => [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255];
/** Fresh snow (the satellite colours' own, MAP_COLOURS.snow); a glacier's bare grey ice in summer; the blue ice the wind sweeps clean. */
export const ICE_TONES = { snow: hex('#eceff3'), grey: hex('#ccd7e1'), blue: hex('#a2c8e6') };
/** Where the grey stands on the way from snow (0) to blue ice (1). */
const GREY_AT = 0.4;

const ss = (x: number, lo: number, hi: number): number => { const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t); };

/** The ice's colour (sRGB, 0 to 1) by how bare it is (0 fresh snow, 1 blue ice), into `out`. */
export function iceTone(bare: number, out: number[]): number[] {
  const T = ICE_TONES, t = Math.min(1, Math.max(0, bare)), a = t < GREY_AT ? T.snow : T.grey, b = t < GREY_AT ? T.grey : T.blue, f = t < GREY_AT ? t / GREY_AT : (t - GREY_AT) / (1 - GREY_AT);
  for (let q = 0; q < 3; q++) out[q] = a[q] + (b[q] - a[q]) * f;
  return out;
}

/** How far a cell is ice, from the ice's share on the coarser data cells (its edge made firm) and the cell's slope (degrees: walls shed it). */
export const iceOn = (share: number, slope: number): number => ss(share, 0.3, 0.7) * (1 - 0.85 * ss(slope, 42, 58));

/**
 * How far the mapped ice stands alone at a latitude (0 to 1). In the far north and south it is all the lasting ice
 * there is; nearer the equator it joins the snow the high mountains have above their snow line (mapcolour-close.ts).
 */
export const iceAlone = (lat: number): number => ss(Math.abs(lat), 57, 60);

/** Where the shipped parts of it are (45° x 45° each; row by row from the north, by their column from 180° W): elsewhere there is none. */
export const ICE_PARTS = ['01234567', '1234567', '247', '01234567'];

/** From afar, on cells of 5 to 10 km: the ice by its share; nearer the equator from a small share on, so that glaciers read. */
export const iceFar = (share: number, lat: number): number => { const k = iceAlone(lat); return share * k + ss(share, 0.15, 0.6) * (1 - k); };
