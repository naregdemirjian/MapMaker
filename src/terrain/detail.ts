// Close-up terrain (Stage 8, D101). Earth's bundled heights have cells of about 10 km, soft close in.
// When a view's pixels are much smaller than that, the heights of the place in view come from the
// Terrain Tiles on AWS Open Data (the source of the bundled grid, at finer zooms): fetched through
// the local data service, which keeps them on this computer, and laid into a grid of the region in
// view (and around it, for moving the map), in the bundled grid's layout (longitude and latitude),
// which the terrain shader reads instead of the bundled grid inside the region. (D2001) The tiles laid here are
// composed ones (edge-tiles.ts): with true land and ice at the map's edges and the sea floor by every coast, and,
// beyond the tiles' last rows, the poles' own files. The bundled grid is kept where the ground was sculpted without
// its heights from before (D98), and where a tile could not be had (offline).
import { heightAt, type ElevationGrid } from './grid.ts';
import { beyondRow, between, blocksOf, byBasin, CLOSE_CELL, MISSING, shoal, type EdgeData } from './edge-tiles.ts';

/** Pixels across a tile. */
export const TILE = 256;
/**
 * The finest zoom fetched (about 38 m a pixel at the equator) and the coarsest worth fetching. (Zoom 6 and coarser
 * are smoothed by their maker, about as much as the next finer zoom averaged twice over: zoom 5 shows no more than
 * the bundled grid, D355.)
 */
export const MAX_ZOOM = 12, MIN_ZOOM = 6;
/**
 * (D358) Once the whole Earth's zoom 7 is kept (prepared on the user's asking), our own zooms 6 down to this one, made
 * from it by averaging (true heights, not their maker's smoothed ones), are drawn in place of the tiles' own: at
 * once, and offline. (Views wider than BUNDLED_M keep the bundled grid: the light exaggerates the relief by the
 * distance its slopes are measured over, and our overview reads paler there than it, D358; with the richer relief
 * still a tenth paler, D359.)
 */
export const OWN_MIN_ZOOM = 2;
/** Metres a pixel of a zoom-0 tile covers at the equator. */
const Z0 = (2 * Math.PI * 6378137) / TILE;
/**
 * (D355) From this many metres to a screen pixel the bundled grid is drawn (its cells, about 9.8 km, are then three
 * and a half pixels wide, drawn as a smooth surface): measured, where its relief reads as strongly as the
 * coarsest tiles' (which are finer but smoothed), so the change from the one to the other is not seen as a step.
 */
export const BUNDLED_M = 2800;
/**
 * (D355) How many screen pixels wide a height may be and still look as sharp as the screen. The tiles come in zooms a
 * factor two apart: the zoom taken has heights between half this and this wide, at every size of view.
 */
export const SOFTEST = 1.25;

/** (D2001) Where the tiles end, north and south. */
export const TILES_END = 85.0511;

/** Tile coordinates (fractional: the tile and where in it) of a place at zoom `z`, as the tiles are laid (Web Mercator). */
export function tileXY(lon: number, lat: number, z: number): [number, number] {
  const n = 2 ** z, phi = (Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI) / 180;
  return [((lon + 180) / 360) * n, ((1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2) * n];
}

/** The longitude and latitude of tile coordinates at zoom `z`. */
export function tileLonLat(x: number, y: number, z: number): [number, number] {
  const n = 2 ** z;
  return [(x / n) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI];
}

/** Heights (metres) from a Terrain Tile's pixels (RGBA, "terrarium": red × 256 + green + blue / 256 − 32,768). */
export function terrariumHeights(rgba: Uint8Array | Uint8ClampedArray): Float32Array {
  const out = new Float32Array(rgba.length / 4);
  for (let k = 0; k < out.length; k++) out[k] = rgba[k * 4] * 256 + rgba[k * 4 + 1] + rgba[k * 4 + 2] / 256 - 32768;
  return out;
}

/** The ice sheets (the Terrain Tiles have the rock beneath them). */
export const underIce = (lon: number, lat: number) => {
  const l = ((((lon + 180) % 360) + 360) % 360) - 180;
  return lat < -60 || (lat >= 59 && lat < 84 && l >= -74 && l < -10);
};

/**
 * The tiles a view needs: zoom `z`, columns `x0`..`x1` (they may run past the last and round again) and rows `y0`..`y1`.
 * (D358) `own`: our own coarser zooms are there (those are fetched for zooms 6 and coarser; their keys begin with "o").
 * (D2001) `north`, `south`: how far the region runs on past the tiles' end (TILES_END), where it does.
 */
export interface DetailNeed { z: number; x0: number; x1: number; y0: number; y1: number; key: string; own?: boolean; north?: number; south?: number }
/** (D358) Whether a need's tiles are our own (zooms 6 and coarser, once made). */
export const ownTiles = (need: DetailNeed) => !!need.own && need.z <= 6;
const needOf = (z: number, x0: number, x1: number, y0: number, y1: number, own: boolean, north?: number, south?: number): DetailNeed =>
  ({ z, x0, x1, y0, y1, key: `${own && z <= 6 ? 'o' : ''}${z}/${x0}-${x1}/${y0}-${y1}${north ? `n${north.toFixed(4)}` : ''}${south ? `s${south.toFixed(4)}` : ''}`, ...(own ? { own: true } : {}), ...(north ? { north } : {}), ...(south ? { south } : {}) });
/** (D2001) How far a region that reaches past the tiles' end (`lat`, degrees from the equator) runs on: by steps of a tile's height there, so that a small move asks for the same; the pole at most. */
const onward = (lat: number, z: number): number => {
  if (!(lat > TILES_END)) return 0;
  const step = (360 / 2 ** z) * Math.cos((TILES_END * Math.PI) / 180), to = TILES_END + Math.ceil((lat - TILES_END) / step) * step;
  return to > 89.5 ? 90 : to;
};

type Region = { west: number; south: number; east: number; north: number };

/**
 * The tiles for a region (`west`..`east` may cross the 180th meridian: `east` is then more than 180)
 * seen at `metresPerPixel` (at its middle; of the screen's or the picture's own pixels): the zoom whose
 * pixels are about a screen pixel or finer (D355: so the heights look as sharp at every size of view),
 * coarser when that would take more than `maxTiles`, even for `inner` (the region with less around it, if
 * given: tried before a coarser zoom). Null when the bundled grid is fine enough there, or the region is
 * too large even at the coarsest zoom worth fetching. (D358) `own`: our own coarser zooms are there: those are taken
 * for zooms 6 and coarser, and zooms down to 2 are worth fetching. (D2001) Toward the poles a view takes more tiles, a
 * column of them running over more ground than it shows: beyond 70° six tenths more are allowed.
 */
export function detailNeed(region: Region, metresPerPixel: number, maxTiles = 400, inner: Region | null = null, own = false): DetailNeed | null {
  const mid = (region.south + region.north) / 2, cos = Math.max(0.05, Math.cos((mid * Math.PI) / 180));
  if (!(metresPerPixel > 0) || metresPerPixel > BUNDLED_M) return null;
  const least = own ? OWN_MIN_ZOOM : MIN_ZOOM, most = Math.abs(mid) > 70 ? maxTiles * 1.6 : maxTiles;
  let z = Math.min(MAX_ZOOM, Math.max(least, Math.ceil(Math.log2((Z0 * cos) / (SOFTEST * metresPerPixel)))));
  for (; z >= least; z--) for (const r of inner ? [region, inner] : [region]) {
    const [ax, ay] = tileXY(r.west, r.north, z), [bx, by] = tileXY(r.east, r.south, z);
    const x0 = Math.floor(ax), x1 = Math.floor(bx - 1e-9), y0 = Math.max(0, Math.floor(ay)), y1 = Math.min(2 ** z - 1, Math.floor(by - 1e-9));
    if (x1 < x0 || y1 < y0) return null;
    if ((x1 - x0 + 1) * (y1 - y0 + 1) <= most && x1 - x0 + 1 <= 2 ** z) return needOf(z, x0, x1, y0, y1, own, onward(r.north, z), -onward(-r.south, z));
  }
  return null;
}

/**
 * The tiles of a need's region `levels` zooms coarser (a sixteenth as many, two zooms coarser: soon had, and drawn
 * while the need's own are fetched, D355); null when that is no coarser than the coarsest zoom worth fetching.
 */
export function coarserNeed(need: DetailNeed, levels = 2): DetailNeed | null {
  const z = Math.max(need.own ? OWN_MIN_ZOOM : MIN_ZOOM, need.z - levels), k = 2 ** (need.z - z);
  if (z >= need.z) return null;
  const x0 = Math.floor(need.x0 / k), x1 = Math.floor(need.x1 / k), y0 = Math.floor(need.y0 / k), y1 = Math.floor(need.y1 / k);
  return needOf(z, x0, x1, y0, y1, !!need.own, need.north, need.south);
}

/**
 * (D355) The Caspian Sea: the tiles' finer zooms have its floor in some patches and its surface (29 m below the
 * ocean's) in others, which drew as squares in the water. Where a tile has the surface and the bundled grid lies
 * well below it, the bundled grid's floor is kept.
 */
const caspian = (lon: number) => { const l = ((((lon + 180) % 360) + 360) % 360) - 180; return l >= 46.5 && l <= 55; };
const CASPIAN_SOUTH = 36.4, CASPIAN_NORTH = 47.3;

/**
 * A grid of heights over a region, in the bundled grid's layout: cells of `dLon` × `dLat` degrees
 * from the region's north-west corner (`west` may be less than −180 or `west + width × dLon` more than
 * 180: the region runs on round the planet). `key` names its content.
 */
export interface DetailGrid extends ElevationGrid {
  west: number; north: number; dLon: number; dLat: number; z: number; key: string;
  /** Every height from the tiles and the poles' own files (none kept from the bundled grid: no tile missing, nothing sculpted): fine enough to draw the coast close in (D176). */
  whole?: boolean;
  /** (D2001) Close in on the Earth: its shores lie at 0 m (shoal), and its texture says which water lies by one (markShores). */
  shores?: boolean;
  /**
   * (D279) The land's colours for the same cells (RGBA, row by row): a simulated planet's ground at 5 km, drawn in
   * place of its whole picture's colours inside the region; the alpha whether water standing there lies frozen.
   */
  colour?: Uint8Array;
  /**
   * (D357) The heights of its texture, made beforehand off the interface's thread (metres as floats, halved again and
   * again down to one cell); let go once the texture is made.
   */
  levels?: Float32Array[];
}

/** The height a grid has at a place (longitudes taken round to the grid's side of the planet); null outside it. */
export function detailHeightAt(g: DetailGrid, lon: number, lat: number): number | null {
  const l = lon + 360 * Math.round((g.west + (g.width * g.dLon) / 2 - lon) / 360);
  const i = Math.floor((l - g.west) / g.dLon), j = Math.floor((g.north - lat) / g.dLat);
  if (i < 0 || j < 0 || i >= g.width || j >= g.height) return null;
  return g.data[j * g.width + i] * g.step;
}

/** Whether a grid covers a region (longitudes compared on the grid's side of the planet). */
export function covers(g: DetailGrid, r: { west: number; south: number; east: number; north: number }): boolean {
  const shift = 360 * Math.round((g.west + (g.width * g.dLon) / 2 - (r.west + r.east) / 2) / 360);
  return g.west <= r.west + shift && g.west + g.width * g.dLon >= r.east + shift && g.north >= r.north && g.north - g.height * g.dLat <= r.south;
}

/** Whether a height is the Caspian's surface as the tiles have it. */
const flatWater = (h: number) => h >= -30 && h <= -27.5;

/** A tile's heights (metres), row by row. */
export type TileHeights = ArrayLike<number>;

/**
 * Where a need's grid lies and how fine its cells are: about as large as the tiles' pixels (square on the ground at
 * the region's middle), at most `maxCells` along each side. (D2001) Beyond 60° each way by itself: there a region is
 * many more rows of the tiles' pixels than columns, and held to so many rows its columns lost their fineness too.
 */
export function detailCells(need: DetailNeed, maxCells = 2048): { west: number; north: number; dLon: number; dLat: number; width: number; height: number } {
  const n = 2 ** need.z;
  const [west, top] = tileLonLat(need.x0, need.y0, need.z), [east, foot] = tileLonLat(need.x1 + 1, need.y1 + 1, need.z), north = need.north ?? top, south = need.south ?? foot;
  const mid = (north + south) / 2, cosMid = Math.max(0.05, Math.cos((mid * Math.PI) / 180)), own = 360 / (n * TILE);
  let dLon = Math.max(own, (east - west) / maxCells), dLat = Math.max(own * cosMid, (north - south) / maxCells);
  if (Math.abs(mid) <= 60) { dLon = Math.max(dLon, (north - south) / maxCells / cosMid); dLat = dLon * cosMid; }
  return { west, north, dLon, dLat, width: Math.max(1, Math.ceil((east - west) / dLon)), height: Math.max(1, Math.ceil((north - south) / dLat)) };
}

/**
 * (D2001) A run of a row's cells between the same two tiles (`t` and `u`, their rows from `p` and `q` on; `px`: each
 * column's pixel, `fx`: how far past it; `basin`: a tile by a dry basin, D2002), into `data` from `k` on; false where a
 * pixel could not be had: then cell by cell.
 */
function readRun(t: TileHeights, p: number, u: TileHeights, q: number, px: Int32Array, fx: Float64Array, ay: number, basin: boolean, from: number, to: number, data: Int16Array, k: number): boolean {
  for (let i = from; i < to; i++) {
    const x = px[i], a = t[p + x], b = t[p + x + 1], c = u[q + x], d = u[q + x + 1];
    if (a === MISSING || b === MISSING || c === MISSING || d === MISSING) return false;
    data[k + i] = between(a, b, c, d, fx[i], ay, basin);
  }
  return true;
}

/**
 * The grid of a need's region, made row by row (so a large one need not hold the interface up: `rows` makes the
 * rows `from`..`to − 1`, each once; then `shore` goes over them in the same way, D2001: close in the sea by the land
 * is made shallow; `grid` is whole when all are made). `tile(x, y)` gives a composed tile's heights (edge-tiles.ts:
 * whole metres; `x` within 0..2^z − 1), or null when it could not be had; `base` gives the heights kept (the bundled
 * grid, sculpted: `touched` marks its cells changed by sculpting); `edge` the poles' files, for the rows past the
 * tiles' end. At most `maxCells` cells along each side.
 */
export function detailBuilder(need: DetailNeed, tile: (x: number, y: number) => TileHeights | null, base: { grid: ElevationGrid; key: string; touched?: Uint8Array | null; under?: ElevationGrid }, maxCells = 2048, edge: EdgeData | null = null): { grid: DetailGrid; rows: (from: number, to: number) => void; shore: (from: number, to: number) => void } {
  const { z } = need, n = 2 ** z, N = n * TILE;
  const { west, north, dLon, dLat, width, height } = detailCells(need, maxCells);
  const data = new Int16Array(width * height);
  const g = base.grid, touched = base.touched ?? null, under = base.under ?? null;
  // The tiles of the region and one more all round (a height between pixels may reach into them; had if kept, not fetched).
  const tx0 = need.x0 - 1, ty0 = need.y0 - 1, tw = need.x1 - need.x0 + 3, th = need.y1 - need.y0 + 3;
  const T: Array<TileHeights | null> = new Array(tw * th), basin = new Uint8Array(tw * th);
  for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) {
    const y = ty0 + ty, x = (((tx0 + tx) % n) + n) % n;
    T[ty * tw + tx] = y < 0 || y >= n ? null : tile(x, y);
    if (y >= 0 && y < n && byBasin(z, x, y, edge?.mends ?? null)) basin[ty * tw + tx] = 1;
  }
  // Each column's place in the tiles (the two pixels a height lies between, and how far along), its longitude's sine
  // and cosine (for the poles' files), and its cell of the bundled grid (for what was sculpted).
  // (D2002: whole cells do not always end with the region: the last column's and the last row's middle may lie a little past it. They take its
  // last pixels: counted as not had, they made the coast of the whole view the coarse one, in a few views of a hundred, 15 on a large screen.)
  const lastX = (need.x1 + 1) * TILE - 1, lastY = Math.min(N, (need.y1 + 1) * TILE) - 1;
  const ca = new Int32Array(width), cb = new Int32Array(width), pa = new Int32Array(width), pb = new Int32Array(width), fx = new Float64Array(width);
  const gi = new Int32Array(width), casp = new Uint8Array(width), polar = !!need.north || !!need.south, sin = new Float64Array(polar ? width : 0), cos = new Float64Array(sin.length);
  for (let i = 0; i < width; i++) {
    const lon = west + (i + 0.5) * dLon, f = Math.min(lastX, ((lon + 180) / 360) * n * TILE - 0.5), X = Math.floor(f);
    fx[i] = f - X;
    ca[i] = Math.floor(X / TILE) - tx0; pa[i] = X - Math.floor(X / TILE) * TILE;
    cb[i] = Math.floor((X + 1) / TILE) - tx0; pb[i] = X + 1 - Math.floor((X + 1) / TILE) * TILE;
    if (polar) { sin[i] = Math.sin((lon * Math.PI) / 180); cos[i] = Math.cos((lon * Math.PI) / 180); }
    gi[i] = Math.floor(((lon + 180) / 360) * g.width - 0.5);
    casp[i] = caspian(lon) ? 1 : 0;
  }
  // (D2001) Runs of columns whose two pixels lie in one tile, nearly all of them (from, to, the tile's column): read straight through.
  const runs: number[] = [], caspianHere = casp.includes(1);
  for (let i = 0, e: number; i < width; i = e) { e = i + 1; if (ca[i] !== cb[i]) continue; while (e < width && ca[e] === ca[i] && cb[e] === ca[i]) e++; runs.push(i, e, ca[i]); }
  // Whether sculpting changed the heights at a place or beside it (the cells whose heights reach it between cells).
  const sculptedAt = (i0: number, j0: number) => {
    for (let dj = 0; dj <= 1; dj++) for (let di = 0; di <= 1; di++) {
      const i = (((i0 + di) % g.width) + g.width) % g.width, j = Math.max(0, Math.min(g.height - 1, j0 + dj));
      if (touched![j * g.width + i] === 1) return true;
    }
    return false;
  };
  const grid: DetailGrid = { width, height, step: 1, data, west, north, dLon, dLat, z, key: `detail:${need.key}:${maxCells}:${base.key}`, whole: true };
  const rows = (from: number, to: number) => {
    let whole = grid.whole!;
    for (let j = Math.max(0, from); j < Math.min(height, to); j++) {
      const lat = north - (j + 0.5) * dLat;
      const phi = (Math.max(-TILES_END, Math.min(TILES_END, lat)) * Math.PI) / 180;
      const fy = Math.max(0, Math.min(lastY, ((1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2) * n * TILE - 0.5));
      const Y = Math.floor(fy), ay = fy - Y, Y1 = Math.min(N - 1, Y + 1);
      const ra = (Math.floor(Y / TILE) - ty0) * tw, oa = (Y - Math.floor(Y / TILE) * TILE) * TILE;
      const rb = (Math.floor(Y1 / TILE) - ty0) * tw, ob = (Y1 - Math.floor(Y1 / TILE) * TILE) * TILE;
      const gj = Math.floor(((90 - lat) / 180) * g.height - 0.5), inCaspian = lat >= CASPIAN_SOUTH && lat <= CASPIAN_NORTH;
      // (D2001) Past the tiles' end: the poles' own files (in their last rows the two are the same).
      const past = polar && Math.abs(lat) > 85;
      if (past && edge) beyondRow(edge, lat, sin, cos, data, j * width);
      const plain = !past && touched === null && !(inCaspian && caspianHere);
      for (let i = 0, k = j * width, r = 0; i < width; i++, k++) {
        while (r < runs.length && runs[r] < i) r += 3;
        if (plain && r < runs.length && runs[r] === i) {
          const over = T[ra + runs[r + 2]], under = T[rb + runs[r + 2]];
          if (over && under && readRun(over, oa, under, ob, pa, fx, ay, basin[ra + runs[r + 2]] === 1, i, runs[r + 1], data, j * width)) { k += runs[r + 1] - 1 - i; i = runs[r + 1] - 1; continue; }
        }
        let v = MISSING;
        if (past) { if (edge) v = data[k]; }
        else {
          const ta = T[ra + ca[i]], tb = T[ra + cb[i]], tc = T[rb + ca[i]], td = T[rb + cb[i]];
          let a = ta ? ta[oa + pa[i]] : MISSING, b = tb ? tb[oa + pb[i]] : MISSING, c = tc ? tc[ob + pa[i]] : MISSING, d = td ? td[ob + pb[i]] : MISSING;
          if (a === MISSING || b === MISSING || c === MISSING || d === MISSING) {
            // (At the region's edge, or where a tile could not be had, a neighbour is missing: the others are used.)
            const A = a, B = b, C = c, D = d, of = (p: number, q: number, r: number, s: number) => (p !== MISSING ? p : q !== MISSING ? q : r !== MISSING ? r : s);
            a = of(A, B, C, D); b = of(B, A, D, C); c = of(C, D, A, B); d = of(D, C, B, A);
          }
          if (a !== MISSING) {
            if (inCaspian && casp[i] === 1 && (flatWater(a) || flatWater(b) || flatWater(c) || flatWater(d))) {
              const floor = heightAt(g, west + (i + 0.5) * dLon, lat);
              if (floor < -50) { if (flatWater(a)) a = floor; if (flatWater(b)) b = floor; if (flatWater(c)) c = floor; if (flatWater(d)) d = floor; }
            }
            v = between(a, b, c, d, fx[i], ay, basin[ra + ca[i]] === 1);
          }
        }
        // Where the ground was sculpted (D98): the finer heights with what sculpting did laid over them (the difference
        // it made to the map's own heights, smooth between their cells), so a valley cut or a hill raised keeps the
        // ground's own detail and no cell's outline shows (D225). Without the heights from before: the map's own, as ever.
        if (touched !== null && sculptedAt(gi[i], gj)) {
          whole = false;
          if (!under) v = MISSING;
          else if (v !== MISSING) {
            const lon = west + (i + 0.5) * dLon, was = v;
            v = Math.max(-32767, Math.min(32767, Math.round(v + heightAt(g, lon, lat) - heightAt(under, lon, lat))));
            // (D2001: below the sea the number still says what it is: what was water stays known as such, land dug down is the coastline's to say.)
            if (v < 0) v = was < 0 && (was & 1) === 1 ? v | 1 : v & ~1;
          }
        }
        if (v === MISSING) {
          whole = false;
          v = Math.max(-32767, Math.min(32767, Math.round(heightAt(g, west + (i + 0.5) * dLon, lat))));
          if (v < 0) v &= ~1;
        }
        data[k] = v;
      }
    }
    grid.whole = whole;
  };
  // (Once the rows are done: which blocks of cells have a shore near is looked up once.)
  let blocks: Uint8Array | null = null;
  const shore = (from: number, to: number) => { if (dLat * 111195 <= CLOSE_CELL) { shoal(data, width, height, from, to, blocks ??= blocksOf(data, width, height)); grid.shores = true; } };
  return { grid, rows, shore };
}

/** The grid of a need's region, whole (see `detailBuilder`). */
export function buildDetail(need: DetailNeed, tile: (x: number, y: number) => TileHeights | null, base: { grid: ElevationGrid; key: string; touched?: Uint8Array | null; under?: ElevationGrid }, maxCells = 2048, edge: EdgeData | null = null): DetailGrid {
  const { grid, rows, shore } = detailBuilder(need, tile, base, maxCells, edge);
  rows(0, grid.height);
  shore(0, grid.height);
  return grid;
}
