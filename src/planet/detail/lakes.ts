// A planet's lakes as shapes for its map (D338). The relief's own lakes (D281: the engine's water at about 20 km; a
// cell of the relief lies under a lake where it lies more than a metre under the lake's surface, D282) were seen only
// in the look from space, as the ground's colours: the plain map and the looks coloured by height drew none, where the
// Earth's map draws its lakes. Here the same cells the ground lays as lakes are found without making the ground, and
// outlined:
//
// - `lakeCells`: the relief's cells under a lake, by the ground's own rule (ground.ts groundTile: land, not under an
//   ice sheet, in a cell of the water's that is a lake, fresh or salt, and more than a metre under its surface).
// - `lakeShapes`: their outlines as rings of longitude and latitude. The cells are laid on a grid of longitude and
//   latitude as fine as the relief (each of its squares takes the cell at its middle), every lake's shore and its
//   islands' shores are followed along the squares' edges, and each ring is then laid evenly: stepped at half a cell
//   of ground and smoothed without shrinking it (Taubin 1995), so a shore is a curve at the cells' own size at any
//   latitude and not the squares' steps. Nothing is added that the cells do not hold.
import { T, faceCells, faceDir, faceOf, faceAB, cellA, cellB, colOf, rowOf, type V3 } from './cube.ts';
import { readerOf, readAt, read, type GroundSource } from './ground.ts';
import type { ReliefWater } from './water.ts';
import { WATER } from '../water/hydrology.ts';

/** Cells between the places the foundation's ice is read at within a tile (as the ground's own reading, ground.ts SUB). */
const SUB = 8;
/** Ice thicker than this (m) is an ice sheet: no lake is laid under it (as the ground, ground.ts). */
const ICE_SHEET_M = 50;

/**
 * The relief's cells under a lake (1: fresh; 2: salt; 0: none), 6 · N² of them as the relief's heights `data` (at
 * `level`; whole metres against the sea, before any lake's surface is laid into them): exactly those the ground lays
 * as a lake.
 */
export function lakeCells(src: Pick<GroundSource, 'meshLevel' | 'iceM' | 'noSea'>, data: ArrayLike<number>, level: number, water: ReliefWater): Uint8Array {
  const N = faceCells(level), M = faceCells(water.level), shift = level - water.level, tiles = 2 ** level, S = T / SUB + 1;
  if (shift < 0) throw new Error('The water is coarser than the relief.');
  if (data.length !== 6 * N * N) throw new Error('The heights are not of the relief\'s level.');
  const out = new Uint8Array(6 * N * N), reader = readerOf(src.meshLevel), ice = new Float64Array(S * S), p: V3 = [0, 0, 0], W = T >> shift;
  for (let f = 0; f < 6; f++) for (let ty = 0; ty < tiles; ty++) for (let tx = 0; tx < tiles; tx++) {
    // (Most tiles hold no lake: nothing is read for them.)
    let any = false;
    const x0 = (tx * T) >> shift, y0 = (ty * T) >> shift;
    for (let j = 0; j < W && !any; j++) for (let i = 0; i < W; i++) {
      const wk = water.kind[(f * M + y0 + j) * M + x0 + i];
      if (wk === WATER.lake || wk === WATER.saltLake) { any = true; break; }
    }
    if (!any) continue;
    let read1 = false;
    for (let j = 0; j < T; j++) {
      const gj = ty * T + j, fy = j / SUB, j0 = Math.min(S - 2, Math.floor(fy)), wy = fy - j0;
      for (let i = 0; i < T; i++) {
        const gi = tx * T + i, c = (f * N + gj) * N + gi, h = data[c];
        if (!src.noSea && h < 0) continue;
        const q = (f * M + (gj >> shift)) * M + (gi >> shift), wk = water.kind[q];
        if ((wk !== WATER.lake && wk !== WATER.saltLake) || !(h < water.surface[q] - 1)) continue;
        // The ice here, as the ground reads it: the foundation's at every eighth cell of the tile, linear between.
        if (!read1) {
          for (let sj = 0; sj < S; sj++) for (let si = 0; si < S; si++) {
            faceDir(f, cellA(tx * T + si * SUB, N), cellB(ty * T + sj * SUB, N), p);
            readAt(reader, p);
            ice[sj * S + si] = read(reader, src.iceM);
          }
          read1 = true;
        }
        const fx = i / SUB, i0 = Math.min(S - 2, Math.floor(fx)), wx = fx - i0, a = j0 * S + i0;
        const v = ice[a] * ((1 - wx) * (1 - wy)) + ice[a + 1] * (wx * (1 - wy)) + ice[a + S] * ((1 - wx) * wy) + ice[a + S + 1] * (wx * wy);
        if (Math.max(0, v) > ICE_SHEET_M) continue;
        out[c] = wk === WATER.lake ? 1 : 2;
      }
    }
  }
  return out;
}

/**
 * A planet's lakes as its map draws them: rings of longitude and latitude (degrees), one after another in `lon` and
 * `lat` (ring k from `start[k]` to `start[k + 1]`, closed, its first point not repeated; a ring crossing the 180th
 * meridian carries its longitudes on past it). Each ring is a lake's shore or the shore of an island in it: `lake[k]`
 * says which lake's, and a lake's water lies inside an odd number of its rings. Per lake its area (km²) and whether it
 * is salt; and the planet's radius (km), by which the areas are.
 */
export interface PlanetLakes { radiusKm: number; lon: Float64Array; lat: Float64Array; start: Int32Array; lake: Int32Array; areaKm2: Float32Array; salt: Uint8Array }

/** The least area (km²) of an island in a lake that is drawn. */
const ISLAND_MIN_KM2 = 600;

/** How often a ring is smoothed (one step in, one step out, each time: Taubin's λ and μ). */
const SMOOTHINGS = 40, LAMBDA = 0.5, MU = -0.53;

/**
 * The outlines of the lakes in `cells` (`lakeCells`: 6 · N² cells of the cube, N along a face) on a planet of
 * `radiusKm`. `width`: the squares of longitude the cells are laid on (twice as many as of latitude): the relief's own
 * fineness at the equator, at most 8,192.
 */
export function lakeShapes(cells: Uint8Array, N: number, radiusKm: number, width = Math.min(8192, 4 * N)): PlanetLakes {
  const W = width, H = W / 2, grid = new Uint8Array(W * H), RAD = Math.PI / 180, dLon = 360 / W, dLat = 180 / H;
  if (cells.length !== 6 * N * N) throw new Error('The lakes\' cells are not of the cube given.');
  // The lakes' cells on squares of longitude and latitude: each square by the cell at its middle. Only the squares a
  // lake's cell can reach are asked (a cell's corners give its reach).
  const p: V3 = [0, 0, 0], ab: [number, number] = [0, 0], pixels: number[] = [];
  const ask = (x: number, y: number) => {
    const xx = ((x % W) + W) % W, k = y * W + xx;
    if (grid[k]) return;
    const lo = (-180 + (xx + 0.5) * dLon) * RAD, la = (90 - (y + 0.5) * dLat) * RAD, cl = Math.cos(la);
    p[0] = cl * Math.cos(lo); p[1] = cl * Math.sin(lo); p[2] = Math.sin(la);
    const f = faceOf(p);
    faceAB(f, p, ab);
    const gi = Math.max(0, Math.min(N - 1, Math.floor(colOf(ab[0], N) + 0.5))), gj = Math.max(0, Math.min(N - 1, Math.floor(rowOf(ab[1], N) + 0.5)));
    const v = cells[(f * N + gj) * N + gi];
    if (v) { grid[k] = v; pixels.push(k); }
  };
  for (let f = 0; f < 6; f++) for (let gj = 0; gj < N; gj++) for (let gi = 0; gi < N; gi++) {
    if (!cells[(f * N + gj) * N + gi]) continue;
    let s = Infinity, n = -Infinity, w = Infinity, e = -Infinity, lon0 = 0;
    for (let corner = 0; corner < 4; corner++) {
      faceDir(f, cellA(gi + (corner & 1 ? 0.5 : -0.5), N), cellB(gj + (corner & 2 ? 0.5 : -0.5), N), p);
      const la = Math.asin(Math.max(-1, Math.min(1, p[2]))) / RAD;
      let lo = Math.atan2(p[1], p[0]) / RAD;
      if (corner === 0) lon0 = lo; else lo += 360 * Math.round((lon0 - lo) / 360);
      s = Math.min(s, la); n = Math.max(n, la); w = Math.min(w, lo); e = Math.max(e, lo);
    }
    const y0 = Math.max(0, Math.floor((90 - n) / dLat - 0.5)), y1 = Math.min(H - 1, Math.ceil((90 - s) / dLat - 0.5));
    // (A cell at a pole reaches every longitude.)
    const round = n > 90 - 2 * dLat || s < -90 + 2 * dLat || e - w > 180;
    const x0 = round ? 0 : Math.floor((w + 180) / dLon - 0.5), x1 = round ? W - 1 : Math.ceil((e + 180) / dLon - 0.5);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) ask(x, y);
  }
  // Each lake: the squares joined side to side or corner to corner (round the planet in longitude): water in a valley
  // that runs slantwise across the squares is one lake.
  const index = new Map<number, number>();
  pixels.forEach((k, i) => index.set(k, i));
  const parent = Int32Array.from(pixels, (_, i) => i);
  const find = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (let i = 0; i < pixels.length; i++) {
    const k = pixels[i], y = Math.floor(k / W), x = k - y * W;
    const join = (other: number | undefined) => { if (other !== undefined) { const a = find(i), b = find(other); if (a !== b) parent[a] = b; } };
    join(index.get(y * W + ((x + 1) % W)));
    if (y + 1 < H) { join(index.get(k + W)); join(index.get((y + 1) * W + ((x + 1) % W))); join(index.get((y + 1) * W + ((x + W - 1) % W))); }
  }
  const lakeOf = new Int32Array(pixels.length).fill(-1), areas: number[] = [], salts: number[] = [];
  const squareKm2 = (radiusKm * dLat * RAD) * (radiusKm * dLon * RAD);
  for (let i = 0; i < pixels.length; i++) {
    const r = find(i);
    if (lakeOf[r] < 0) { lakeOf[r] = areas.length; areas.push(0); salts.push(0); }
    const id = lakeOf[r], k = pixels[i], y = Math.floor(k / W);
    lakeOf[i] = id;
    areas[id] += squareKm2 * Math.cos((90 - (y + 0.5) * dLat) * RAD);
    if (grid[k] === 2) salts[id]++; else salts[id]--;
  }
  // The shores: every side of a lake's square that has no lake beyond it, the lake on its right hand; at each corner
  // the sides that leave it (bits: east 1, south 2, west 4, north 8).
  const has = (x: number, y: number) => y >= 0 && y < H && grid[y * W + ((x % W) + W) % W] > 0;
  const out = new Map<number, number>();
  const edge = (x: number, y: number, bit: number) => { const v = y * W + ((x % W) + W) % W; out.set(v, (out.get(v) ?? 0) | bit); };
  for (const k of pixels) {
    const y = Math.floor(k / W), x = k - y * W;
    if (!has(x, y - 1)) edge(x, y, 1);
    if (!has(x + 1, y)) edge(x + 1, y, 2);
    if (!has(x, y + 1)) edge(x + 1, y + 1, 4);
    if (!has(x - 1, y)) edge(x, y + 1, 8);
  }
  const left = new Map(out), DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
  const lons: number[] = [], lats: number[] = [], start: number[] = [0], lake: number[] = [];
  const xs: number[] = [], ys: number[] = [];
  for (const [v0, bits0] of out) {
    for (let d0 = 0; d0 < 4; d0++) {
      if (!(bits0 & (1 << d0)) || !((left.get(v0) ?? 0) & (1 << d0))) continue;
      // One ring: from this side on, turning left at a corner where two of a lake's squares meet point to point (the
      // shore passes between them: one lake), until the first side comes round again.
      const vy0 = Math.floor(v0 / W), vx0 = v0 - vy0 * W;
      let x = vx0, y = vy0, d = d0;
      xs.length = 0; ys.length = 0;
      for (;;) {
        const v = y * W + ((x % W) + W) % W;
        left.set(v, (left.get(v) ?? 0) & ~(1 << d));
        xs.push(x); ys.push(y);
        x += DX[d]; y += DY[d];
        const at = out.get(y * W + ((x % W) + W) % W) ?? 0;
        const next = [(d + 3) % 4, d, (d + 1) % 4].find((q) => at & (1 << q));
        if (next === undefined) throw new Error('A lake\'s shore does not close.');
        d = next;
        if (y === vy0 && ((x - vx0) % W + W) % W === 0 && d === d0) break;
      }
      // (Which lake: the square on the first side's right hand.)
      const px = d0 === 0 || d0 === 3 ? vx0 : vx0 - 1, py = d0 === 0 || d0 === 1 ? vy0 : vy0 - 1;
      const id = lakeOf[index.get(py * W + ((px % W) + W) % W)!];
      // (An island in a lake smaller than a cell of the water's own size is where cells met corner to corner, not an
      // island: the ring that runs the other way round and holds under 600 km² is left out.)
      let twice = 0, midY = 0;
      for (let i = 0; i < xs.length; i++) { const j = (i + 1) % xs.length; twice += xs[i] * ys[j] - xs[j] * ys[i]; midY += ys[i]; }
      if (twice < 0 && (-twice / 2) * squareKm2 * Math.max(0.05, Math.cos((90 - (midY / xs.length) * dLat) * RAD)) < ISLAND_MIN_KM2) continue;
      const ring = laidEvenly(xs, ys, W, H);
      for (let i = 0; i < ring.lon.length; i++) { lons.push(ring.lon[i]); lats.push(ring.lat[i]); }
      start.push(lons.length); lake.push(id);
    }
  }
  return { radiusKm, lon: Float64Array.from(lons), lat: Float64Array.from(lats), start: Int32Array.from(start), lake: Int32Array.from(lake), areaKm2: Float32Array.from(areas), salt: Uint8Array.from(salts, (s) => (s > 0 ? 1 : 0)) };
}

/**
 * A ring along the squares' edges (its corners `xs`, `ys` in squares, the grid `W` × `H`) as a curve of longitude and
 * latitude: stepped evenly at half a square's height of ground (a square is narrower on the ground at high latitude,
 * so the same shore has as many points there as at the equator), then smoothed without shrinking.
 */
function laidEvenly(xs: number[], ys: number[], W: number, H: number): { lon: number[]; lat: number[] } {
  const n = xs.length, dLon = 360 / W, dLat = 180 / H, RAD = Math.PI / 180;
  let mid = 0;
  for (let i = 0; i < n; i++) mid += ys[i];
  // (Lengths on the ground, in squares' heights: a step along a parallel is as much shorter as the parallel is.)
  const narrow = Math.max(0.05, Math.cos((90 - (mid / n) * dLat) * RAD)) * (dLon / dLat);
  const px: number[] = [], py: number[] = [], STEP = 0.5;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ax = xs[i], ay = ys[i];
    // (The last side comes back to the first corner, a whole turn round the planet apart if the ring went round it.)
    const bx = j === 0 ? xs[0] + W * Math.round((ax - xs[0]) / W) : xs[j], by = ys[j];
    const len = Math.hypot((bx - ax) * narrow, by - ay), parts = Math.max(1, Math.round(len / STEP));
    for (let s = 0; s < parts; s++) { px.push(ax + ((bx - ax) * s) / parts); py.push(ay + ((by - ay) * s) / parts); }
  }
  const m = px.length;
  if (m >= 4) {
    const qx = new Float64Array(m), qy = new Float64Array(m);
    for (let pass = 0; pass < 2 * SMOOTHINGS; pass++) {
      const f = pass % 2 === 0 ? LAMBDA : MU;
      for (let i = 0; i < m; i++) {
        const a = (i + m - 1) % m, b = (i + 1) % m;
        qx[i] = px[i] + f * ((px[a] + px[b]) / 2 - px[i]);
        qy[i] = py[i] + f * ((py[a] + py[b]) / 2 - py[i]);
      }
      for (let i = 0; i < m; i++) { px[i] = qx[i]; py[i] = qy[i]; }
    }
  }
  const lon = px.map((x) => -180 + x * dLon), lat = py.map((y) => Math.max(-90, Math.min(90, 90 - y * dLat)));
  return { lon, lat };
}
