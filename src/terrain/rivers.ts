// Rivers that flow downhill (Stage 8, D99): worked out from a world's heights, for generated planets
// (Earth's come from Natural Earth). Every cell of land drains to one of its eight neighbours, the one
// the water reaches the sea by; hollows are filled first (priority flood: from the coast inland, in
// order of height), so water never gets stuck and every river reaches the sea. Water gathers
// downstream (each cell adds the rain on it, by its area); where enough has gathered there is a river.
// Rivers are traced from their sources to the sea or to the river they join, and ranked by how much
// water they carry where they end (0 the greatest, as Natural Earth's scalerank).
import type { ElevationGrid } from './grid.ts';
import { inParts, whole, type Steps } from './pieces.ts';

export interface RiverLines {
  /** Each river as [longitude, latitude] points, from its source downstream. */
  lines: GeoJSON.MultiLineString;
  /** How great each river is: 0 the greatest to 9 the least (as Natural Earth's ranks). */
  ranks: number[];
  /** (D293) Where the rain is known: the water each river carries at each of its points (m³/s). */
  flows?: number[][];
}

/**
 * (D293) How wide a river's water is (m) by the water it carries (m³/s), and how deep at its banks: the world's rivers
 * measured (Moody and Troutman 2002: width 7.2 Q^0.50, depth 0.27 Q^0.39; the Amazon's 200,000 m³/s give 3.2 km, the
 * Nile's 2,800 give 380 m).
 */
export const riverWidth = (flow: number): number => 7.2 * Math.sqrt(Math.max(0, flow));
export const riverDepth = (flow: number): number => 0.27 * Math.max(0, flow) ** 0.39;
/** (D293) How wide the land a river waters is, in widths of its water: its belt of bends and wet banks. */
export const RIVER_BELT = 20;
/** (D346) How many times as fine as a planet's whole picture of its heights the picture of its rivers' belts is laid: at the cells of its relief at about 5 km. */
export const RIVER_BELT_FINE = 2;

/**
 * (D293) The land rivers water, as a picture laid like the heights and `fine` times as fine (D346): the share of each
 * of its cells (0 to 255) within a river's belt, `RIVER_BELT` times as wide as its water. Each cell takes the share of
 * it the belt covers, by how far its middle lies from the river's line itself (D346: not the whole of the cells the
 * line passes through, which drew a belt in steps); a belt wider than a cell of the heights reaches only the cells
 * round about that lie no higher over the river than its floods rise (three times its depth at its banks, five metres
 * at least). `rivers`: lines with the water they carry at each point, as `riversOf` gives where the rain is known.
 */
export function riverCorridor(grid: ElevationGrid, rivers: { lines: GeoJSON.MultiLineString; flows?: number[][] }, radiusKm: number, fine = 1): Uint8Array {
  const { width: GW, height: GH, data, step } = grid, W = GW * fine, H = GH * fine, out = new Uint8Array(W * H), flows = rivers.flows;
  if (!flows) return out;
  const dy = (Math.PI * radiusKm * 1000) / H, coarse = dy * fine;
  const heightAt = (i: number, j: number) => data[Math.min(GH - 1, Math.floor(j / fine)) * GW + Math.floor((((i % W) + W) % W) / fine)] * step;
  // One stretch of a river's line, from (x0, y0) to (x1, y1) in the picture's cells, carrying f0 to f1.
  const stretch = (x0: number, y0: number, f0: number, x1: number, y1: number, f1: number) => {
    const rMax = (RIVER_BELT * riverWidth(Math.max(f0, f1))) / 2, jm = (y0 + y1) / 2;
    const dx = dy * Math.max(0.05, Math.cos(Math.PI / 2 - (jm / H) * Math.PI)), reachJ = rMax / dy + 1, reachI = Math.min(W / 2 - 1, rMax / dx + 1);
    const vx = (x1 - x0) * dx, vy = (y1 - y0) * dy, len2 = vx * vx + vy * vy;
    // The share of a cell within the belt, by how far its middle lies from the line: across the line a cell's area is
    // spread as a trapezium (level over |a − b|, ending at a + b; a and b the cell's sides as the line's normal sees
    // them), so cells side by side share a belt between them exactly.
    const len = Math.sqrt(len2), ca = len2 > 0 ? (Math.abs(vy) * dx) / len / 2 : 0, cb = len2 > 0 ? (Math.abs(vx) * dy) / len / 2 : dy / 2;
    const flatHalf = Math.abs(ca - cb), endHalf = ca + cb, top = 1 / (flatHalf + endHalf), ramp = endHalf - flatHalf;
    const upTo = (x: number) => x <= -endHalf ? 0 : x >= endHalf ? 1 : x < -flatHalf ? (top * (x + endHalf) ** 2) / (2 * ramp) : x > flatHalf ? 1 - (top * (endHalf - x) ** 2) / (2 * ramp) : (top * ramp) / 2 + top * (x + flatHalf);
    for (let b = Math.max(0, Math.floor(Math.min(y0, y1) - reachJ)); b <= Math.min(H - 1, Math.floor(Math.max(y0, y1) + reachJ)); b++) {
      for (let a = Math.floor(Math.min(x0, x1) - reachI); a <= Math.floor(Math.max(x0, x1) + reachI); a++) {
        // The cell's middle against the stretch: how far along it the nearest point lies, and how far off.
        const px = (a + 0.5 - x0) * dx, py = (b + 0.5 - y0) * dy, t = len2 > 0 ? Math.max(0, Math.min(1, (px * vx + py * vy) / len2)) : 0;
        const d = Math.hypot(px - t * vx, py - t * vy), flow = f0 + (f1 - f0) * t, belt = RIVER_BELT * riverWidth(flow), r = belt / 2;
        const share = upTo(d + r) - upTo(d - r);
        if (share <= 0) continue;
        if (belt > coarse) {
          const h = heightAt(a, b), level = Math.max(0, heightAt(Math.floor(x0 + (x1 - x0) * t), Math.floor(y0 + (y1 - y0) * t))) + Math.max(5, 3 * riverDepth(flow));
          if (h <= 0 || h > level) continue;
        }
        const q = b * W + (((a % W) + W) % W), v = Math.round(255 * Math.min(1, share));
        if (v > out[q]) out[q] = v;
      }
    }
  };
  rivers.lines.coordinates.forEach((line, n) => {
    const f = flows[n];
    if (!f) return;
    const col = (lon: number) => ((lon + 180) / 360) * W, row = (lat: number) => ((90 - lat) / 180) * H;
    if (line.length === 1) stretch(col(line[0][0]), row(line[0][1]), f[0], col(line[0][0]), row(line[0][1]), f[0]);
    for (let k = 0; k + 1 < line.length; k++) {
      // (A stretch across the map's edge: the shorter way round.)
      let x0 = col(line[k][0]), x1 = col(line[k + 1][0]);
      if (x1 - x0 > W / 2) x1 -= W; else if (x0 - x1 > W / 2) x1 += W;
      stretch(x0, row(line[k][1]), f[k], x1, row(line[k + 1][1]), f[k + 1]);
    }
  });
  return out;
}

/** A binary heap of cells by height (a float32 key each), smallest first. */
class Heap {
  private keys: Float32Array; private items: Int32Array; size = 0;
  constructor(capacity: number) { this.keys = new Float32Array(capacity); this.items = new Int32Array(capacity); }
  push(key: number, item: number): void {
    let i = this.size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.keys[p] <= key) break;
      this.keys[i] = this.keys[p]; this.items[i] = this.items[p]; i = p;
    }
    this.keys[i] = key; this.items[i] = item;
  }
  pop(): number {
    const top = this.items[0], key = this.keys[--this.size], item = this.items[this.size];
    let i = 0;
    for (;;) {
      const l = 2 * i + 1, r = l + 1;
      if (l >= this.size) break;
      const c = r < this.size && this.keys[r] < this.keys[l] ? r : l;
      if (this.keys[c] >= key) break;
      this.keys[i] = this.keys[c]; this.items[i] = this.items[c]; i = c;
    }
    this.keys[i] = key; this.items[i] = item;
    return top;
  }
}

/**
 * The water that runs off a world's land (D271), for rivers that follow its rain: millimetres a year on a grid laid
 * like the heights (any size), with the planet's radius and the length of its year, so that the water gathered is a
 * flow in cubic metres a second.
 */
export interface RiverRain { width: number; height: number; data: Float32Array; radiusKm: number; yearSeconds: number; key: string }
/** The least flow (m³/s) drawn as a river where the rain is known (D271): about that of a middling river (the Thames carries 65, the Seine 500). */
export const RIVER_MIN_FLOW = 150;
/** (D337) How many times over a river's points are drawn towards their neighbours along it, for a line laid evenly through its cells. */
export const RIVER_LAID = 2;

/** (D337) Into how many pieces each stretch between two of a laid river's points is drawn, as a curve. */
const CURVE_PIECES = 4;
/** A curve through a line's points (Catmull and Rom's: it passes through each), `CURVE_PIECES` pieces to a stretch; the water carried, evenly between. */
function* curveThrough(pts: GeoJSON.Position[], flow: number[]): Steps<{ pts: GeoJSON.Position[]; flow: number[] }> {
  const n = pts.length, out: GeoJSON.Position[] = [], f: number[] = [];
  for (let i = 0; i + 1 < n; i++) {
    if (!(i & 63)) yield;
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n - 1, i + 2)];
    for (let k = 0; k < CURVE_PIECES; k++) {
      const t = k / CURVE_PIECES, t2 = t * t, t3 = t2 * t;
      const at = (v: 0 | 1) => 0.5 * (2 * b[v] + (c[v] - a[v]) * t + (2 * a[v] - 5 * b[v] + 4 * c[v] - d[v]) * t2 + (3 * b[v] - a[v] - 3 * c[v] + d[v]) * t3);
      out.push([at(0), at(1)]);
      f.push(flow[i] + (flow[i + 1] - flow[i]) * t);
    }
  }
  out.push(pts[n - 1]);
  f.push(flow[n - 1]);
  return { pts: out, flow: f };
}

/** How many cells of a light loop make a step (D1166). */
const CELLS = 4096;

/**
 * (D1166) Of the land's water (cells with a receiver) the `nth` smallest, from 0, and the greatest: what sorting it all gave, in
 * steps. (Its numbers' bits lie in the order of their size, none being negative: the upper halves counted, then the lower ones.)
 */
function* nthAndMost(water: Float32Array, receiver: Int32Array, nth: number): Steps<[number, number]> {
  const bits = new Uint32Array(water.buffer), upper = new Uint32Array(65536), lower = new Uint32Array(65536);
  let most = 0, u = 0, l = 0;
  yield* inParts(bits.length, CELLS, (a, b) => { for (let k = a; k < b; k++) if (receiver[k] >= 0) { const v = bits[k]; upper[v >>> 16]++; if (v > most) most = v; } });
  while (nth >= upper[u]) nth -= upper[u++];
  yield* inParts(bits.length, CELLS, (a, b) => { for (let k = a; k < b; k++) if (receiver[k] >= 0 && bits[k] >>> 16 === u) lower[bits[k] & 65535]++; });
  while (nth >= lower[l]) nth -= lower[l++];
  const [at, top] = new Float32Array(Uint32Array.of(u * 65536 + l, most).buffer);
  return [at, top];
}

/**
 * The rivers of a world. `share`: the share of the land that carries a river (by the water gathered
 * there): about 1.5% gives the main rivers of each continent and their larger branches. `rain` (D271): the water
 * that runs off each place; given, each cell adds what runs off it (not the same everywhere), and only a flow of
 * `RIVER_MIN_FLOW` or more is a river: none in a desert, none on a world where nothing rains.
 * `laid` (D337): each river's line laid evenly through its cells (`RIVER_LAID`), as a map draws it; without it the
 * line runs from the middle of each cell to the middle of the next (for what is reckoned cell by cell).
 */
export function riversOf(grid: ElevationGrid, share = 0.015, rain: RiverRain | null = null, laid = false): RiverLines {
  return whole(riverSteps(grid, share, rain, laid));
}

/** The same in small steps (D1166), for whoever runs them in pieces. */
export function* riverSteps(grid: ElevationGrid, share = 0.015, rain: RiverRain | null = null, laid = false): Steps<RiverLines> {
  const { width: W, height: H, data, step } = grid, n = W * H;
  const receiver = new Int32Array(n);
  const filled = new Float32Array(n);
  const done = new Uint8Array(n);
  const order = new Int32Array(n);
  let count = 0;
  const heap = new Heap(n);
  // The sea is where the water goes: every sea cell next to land starts the flood.
  let land = 0;
  yield* inParts(n, CELLS, (from, to) => {
    receiver.fill(-1, from, to);
    for (let k = from; k < to; k++) {
      const e = data[k] * step;
      if (e <= 0) { done[k] = 1; continue; }
      land++;
    }
  });
  if (!land || land === n) return { lines: { type: 'MultiLineString', coordinates: [] }, ranks: [] };
  const neighbours = (k: number, out: Int32Array): number => {
    const j = (k / W) | 0, i = k - j * W;
    let m = 0;
    for (let dj = -1; dj <= 1; dj++) {
      const jj = j + dj;
      if (jj < 0 || jj >= H) continue;
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        out[m++] = jj * W + ((i + di + W) % W);
      }
    }
    return m;
  };
  const nb = new Int32Array(8);
  yield* inParts(n, 1024, (from, to) => {
    for (let k = from; k < to; k++) {
      if (!done[k]) continue;
      const m = neighbours(k, nb);
      for (let q = 0; q < m; q++) if (!done[nb[q]]) { heap.push(0, k); break; }
    }
  });
  // Priority flood: the lowest cell reached so far lets the water of its unreached neighbours out.
  const flood = (cells: number): void => {
    for (; cells > 0 && heap.size; cells--) {
      const k = heap.pop();
      const m = neighbours(k, nb);
      for (let q = 0; q < m; q++) {
        const a = nb[q];
        if (done[a]) continue;
        done[a] = 1;
        receiver[a] = k;
        filled[a] = Math.max(data[a] * step, filled[k] + 1e-3);
        order[count++] = a;
        heap.push(filled[a], a);
      }
    }
  };
  while (heap.size) { flood(256); yield; }
  // Water gathers downstream: from the last cell reached (the highest) to the first.
  const water = new Float32Array(n);
  if (rain) {
    // (Each cell's own run-off as a flow: mm a year over its area, in m³/s.)
    const R = rain.radiusKm * 1000, cell = ((Math.PI / H) * R) * (((2 * Math.PI) / W) * R) / rain.yearSeconds / 1000;
    yield* inParts(n, CELLS, (from, to) => {
      for (let k = from; k < to; k++) {
        if (receiver[k] < 0) continue;
        const j = (k / W) | 0, i = k - j * W;
        const rj = Math.min(rain.height - 1, Math.floor(((j + 0.5) / H) * rain.height)), ri = Math.min(rain.width - 1, Math.floor(((i + 0.5) / W) * rain.width));
        water[k] = Math.max(0, rain.data[rj * rain.width + ri]) * cell * Math.cos(Math.PI / 2 - ((j + 0.5) / H) * Math.PI);
      }
    });
  } else yield* inParts(n, CELLS, (from, to) => { for (let k = from; k < to; k++) if (receiver[k] >= 0) water[k] = Math.cos(Math.PI / 2 - (((k / W) | 0) + 0.5) / H * Math.PI); });
  yield* inParts(count, CELLS, (from, to) => { for (let c = count - 1 - from; c >= count - to; c--) { const a = order[c], r = receiver[a]; if (r >= 0 && receiver[r] >= 0) water[r] += water[a]; } });
  // A river where the water gathered is among the most of all land.
  const [among, most] = yield* nthAndMost(water, receiver, Math.max(0, Math.min(count - 1, Math.floor((1 - share) * count))));
  const threshold = Math.max(rain ? RIVER_MIN_FLOW : 0, among);
  const isRiver = (k: number) => receiver[k] >= 0 && water[k] >= threshold;
  // Sources: river cells no river cell flows into.
  const fed = new Uint8Array(n), sources: number[] = [];
  yield* inParts(count, CELLS, (from, to) => { for (let c = from; c < to; c++) { const a = order[c]; if (isRiver(a) && receiver[a] >= 0) fed[receiver[a]] = 1; } });
  yield* inParts(count, CELLS, (from, to) => { for (let c = count - 1 - from; c >= count - to; c--) { const a = order[c]; if (isRiver(a) && !fed[a]) sources.push(a); } });
  const traced = new Uint8Array(n);
  let lonOf = (k: number) => -180 + ((k % W) + 0.5) * (360 / W), latOf = (k: number) => 90 - (((k / W) | 0) + 0.5) * (180 / H);
  if (laid) {
    // (D337) A river's line laid evenly through its cells. Which cells a river runs through is worked out; where
    // in each cell it runs is not, and a line from the middle of one cell to the middle of the next turns only by
    // eighths of a circle: corners and dead-straight slanted runs that no river has. So each river cell's point is
    // drawn towards the point before it (its greatest tributary's) and the point after it, `RIVER_LAID` times over
    // (a quarter of the way to each: within its own cell or the edge of the next); rivers that join share the point
    // where they join, and a river's mouth stays on the sea's cell.
    const at = new Map<number, number>(), cells: number[] = [];
    yield* inParts(count, CELLS, (from, to) => { for (let c = from; c < to; c++) { const a = order[c]; if (isRiver(a)) { at.set(a, cells.length); cells.push(a); } } });
    const m = cells.length, main = new Int32Array(m).fill(-1);
    yield* inParts(m, 1024, (from, to) => { for (let q = from; q < to; q++) { const d = at.get(receiver[cells[q]]); if (d !== undefined && (main[d] < 0 || water[cells[q]] > water[cells[main[d]]])) main[d] = q; } });
    let x = new Float64Array(m), y = new Float64Array(m);
    yield* inParts(m, CELLS, (from, to) => { for (let q = from; q < to; q++) { x[q] = cells[q] % W; y[q] = (cells[q] / W) | 0; } });
    // (Across the 180th meridian: the neighbour's column as it lies beside this cell's.)
    const near = (v: number, to: number) => v + W * Math.round((to - v) / W);
    for (let pass = 0; pass < RIVER_LAID; pass++) {
      const nx = new Float64Array(m), ny = new Float64Array(m);
      yield* inParts(m, 1024, (from, to) => {
        for (let q = from; q < to; q++) {
          const r = receiver[cells[q]], d = at.get(r), u = main[q];
          const dx = d !== undefined ? near(x[d], x[q]) : near(r % W, x[q]), dy = d !== undefined ? y[d] : (r / W) | 0;
          const ux = u >= 0 ? near(x[u], x[q]) : x[q], uy = u >= 0 ? y[u] : y[q];
          nx[q] = (ux + 2 * x[q] + dx) / 4; ny[q] = (uy + 2 * y[q] + dy) / 4;
        }
      });
      x = nx; y = ny;
    }
    const midLon = lonOf, midLat = latOf;
    lonOf = (k) => { const q = at.get(k); return q === undefined ? midLon(k) : -180 + ((((x[q] + 0.5) % W) + W) % W) * (360 / W); };
    latOf = (k) => { const q = at.get(k); return q === undefined ? midLat(k) : 90 - (y[q] + 0.5) * (180 / H); };
  }
  const lines: GeoJSON.Position[][] = [], ranks: number[] = [], flows: number[][] = [];
  for (const s of sources) {
    yield;
    // Down from the source, until the sea or a river already traced (which it joins).
    const pts: GeoJSON.Position[] = [], flow: number[] = [];
    // (`mouth`: its last cell of its own, before the sea or the river it joins.)
    let k = s, mouth = s, prevLon = lonOf(s);
    while (k >= 0) {
      let lon = lonOf(k);
      // (Longitudes kept continuous across the 180th meridian.)
      while (lon - prevLon > 180) lon -= 360;
      while (lon - prevLon < -180) lon += 360;
      pts.push([lon, latOf(k)]);
      // (Its last point lies on the sea or on the river it joins: there it still carries its own water.)
      flow.push(traced[k] || receiver[k] < 0 ? water[mouth] : water[k]);
      prevLon = lon;
      if (traced[k] || receiver[k] < 0) break;
      traced[k] = 1;
      mouth = k;
      k = receiver[k];
      if (!(pts.length & 127)) yield;
    }
    if (pts.length < 3) continue;
    if (laid) {
      // (And drawn as a curve through those points, a few points to each stretch: no corners close up either.)
      const c = yield* curveThrough(pts, flow);
      lines.push(c.pts);
      flows.push(c.flow);
    } else {
      lines.push(pts);
      flows.push(flow);
    }
    // Ranked by the water it carries at its mouth: the greatest 0, a tenth of that 3, a hundredth 6.
    ranks.push(Math.max(0, Math.min(9, Math.round(-3 * Math.log10(Math.max(1e-9, water[mouth] / most))))));
  }
  return { lines: { type: 'MultiLineString', coordinates: lines }, ranks, ...(rain ? { flows } : {}) };
}
