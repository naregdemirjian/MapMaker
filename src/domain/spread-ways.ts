// How a fire, lava and a flood spread by the new ways (D13005, the disasters overhaul's step 4), beside those of D103
// (`spread.ts`), which stay as they are for what was placed before. Each is worked out once on a finer grid of the
// ground round its source and drawn at any moment from it:
//
// - a fire: when it comes to each place, as before (faster uphill and downwind, in tongues and lobes), and one cell into
//   any water it meets, so that the coast the map draws cuts it and not the grid's cells. What a place does from then
//   (a thin bright front, embers, burnt land that greens again in patches) is the drawing's, from that one number;
// - lava: downhill as before, the same one cell into the sea;
// - a flood: the water runs from its source along the lowest ground, never deeper than its strength over the lowest
//   ground it has passed (a valley's floor), losing height steadily on its way, a little more here and less there by
//   lot. It stops where it has no height left or the ground stands above it: along the lie of the land, never on a
//   circle. As its source rises the nearer and lower places flood first; it drains back the same way.
import { heightAt } from '../terrain/grid.ts';
import type { FieldSource } from './fields.ts';
import { Heap, hash, NEVER, type SpreadGround, type SpreadKind, type SpreadRaster } from './spread.ts';

/** Cells along each side of a grid of the new ways. */
export const WAYS_CELLS = 256;
/** The share of its reach a flood's water would run over even ground before it has lost its height. */
export const FLOOD_RUN = 0.8;

/** (D13006) Water wider than this stops a fire and lava: a river does not, a strait or a gulf does, km. */
export const RIVER_KM = 1.2;

const NB: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/**
 * Works out how a source spreads from `centre` over `grid` by the new ways. A cell's two numbers: a fire's or lava's
 * arrival (days; NEVER where it does not come) and nothing; a flood's need (how high the water must stand at the source
 * before the place floods, metres) and how far below the source's water its own stands there plus its ground over the
 * valley's floor (its depth is the source's water less that). NEVER where no water can come.
 * `water` (D13006): where the map draws water, whatever the heights say (they are coarse beside a coast): a fire and lava
 * keep to the land by it, and cross no water wider than a river.
 */
export function spreadWays(kind: SpreadKind, s: FieldSource, centre: [number, number], grid: SpreadGround, gridKey: string, planetKm: number, cells = WAYS_CELLS, water: ((lon: number, lat: number) => boolean) | null = null): SpreadRaster {
  const at = typeof grid === 'function' ? grid : (lon: number, lat: number) => heightAt(grid, lon, lat);
  const r = Math.max(0.05, s.radiusKm), rad = Math.PI / 180, span = kind === 'flood' ? r : 2 * r;
  const dLat = (2 * span / planetKm) / rad / cells, dLon = dLat / Math.max(0.05, Math.cos(centre[1] * rad));
  const west = centre[0] - (cells / 2) * dLon, north = Math.min(90, centre[1] + (cells / 2) * dLat);
  const W = cells, H = cells, n = W * H;
  const ground = new Float32Array(n);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const h = at(west + (i + 0.5) * dLon, north - (j + 0.5) * dLat); ground[j * W + i] = Number.isNaN(h) ? 0 : h; }
  if (water && kind !== 'flood') for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; ground[k] = water(west + (i + 0.5) * dLon, north - (j + 0.5) * dLat) ? 0 : Math.max(0.5, ground[k]); }
  const ci = Math.max(0, Math.min(W - 1, Math.floor((centre[0] - west) / dLon))), cj = Math.max(0, Math.min(H - 1, Math.floor((north - centre[1]) / dLat)));
  const c0 = cj * W + ci;
  const stepKm = (k: number, di: number, dj: number) => Math.hypot(di * dLon * rad * planetKm * Math.max(0.05, Math.cos((north - ((k / W | 0) + 0.5) * dLat) * rad)), dj * dLat * rad * planetKm);
  // (From a cell of land to the next: whether open water wider than a river lies between their middles. Read at eight
  // places on the way; a cell smaller than a river's width can hide none.)
  const parted = (i: number, j: number, di: number, dj: number, km: number): boolean => {
    if (!water || km <= RIVER_KM) return false;
    let run = 0;
    for (let e = 1; e < 8; e++) {
      run = water(west + (i + 0.5 + (di * e) / 8) * dLon, north - (j + 0.5 + (dj * e) / 8) * dLat) ? run + km / 8 : 0;
      if (run > RIVER_KM) return true;
    }
    return false;
  };
  // (D13006) A fire running before the wind slows near the grid's rim and dies there by lot, never along the rim itself.
  const rim = (k: number) => { const d = Math.hypot((k % W) - ci, ((k / W) | 0) - cj) / (cells / 2), x = Math.max(0, Math.min(1, (0.97 - d - 0.18 * lumpy(k)) / 0.3)); return x * x * (3 - 2 * x); };
  const within = (k: number) => Math.hypot((k % W) - ci, ((k / W) | 0) - cj) <= cells / 2;
  // (By lot, smoothly from place to place: lobes about an eleventh of the grid across.)
  const lumpy = (k: number) => {
    const x = (k % W) / (cells / 23), y = ((k / W) | 0) / (cells / 23), x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const v = (a: number, b: number) => hash(b * 4099 + a, s.seed);
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return (v(x0, y0) * (1 - sx) + v(x0 + 1, y0) * sx) * (1 - sy) + (v(x0, y0 + 1) * (1 - sx) + v(x0 + 1, y0 + 1) * sx) * sy;
  };
  const data = new Float32Array(n * 2).fill(NEVER), heap = new Heap(n), done = new Uint8Array(n);
  if (kind === 'flood') {
    // (The sea carries the water at its own level.)
    const g = (k: number) => Math.max(0, ground[k]);
    const loss = Math.max(0.5, s.intensity) / (FLOOD_RUN * r); // metres a km on even ground
    const need = new Float64Array(n).fill(Infinity), lost = new Float64Array(n), floor = new Float64Array(n);
    need[c0] = 0; floor[c0] = g(c0);
    heap.push(0, c0);
    while (heap.size) {
      const [, k] = heap.pop();
      if (done[k]) continue;
      done[k] = 1;
      const i = k % W, j = (k / W) | 0;
      for (const [di, dj] of NB) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= W || b >= H) continue;
        const q = b * W + a;
        if (done[q] || !within(q)) continue;
        const l = lost[k] + stepKm(k, di, dj) * loss * (0.5 + lumpy(q)), f = Math.min(floor[k], g(q)), v = Math.max(need[k], l + g(q) - f);
        if (v < need[q] - 1e-9 || (v < need[q] + 1e-9 && l < lost[q])) { need[q] = v; lost[q] = l; floor[q] = f; heap.push(v + 1e-6 * l, q); }
      }
    }
    for (let k = 0; k < n; k++) if (Number.isFinite(need[k])) { data[2 * k] = need[k]; data[2 * k + 1] = lost[k] + g(k) - floor[k]; }
  } else {
    const days = Math.max(0.05, s.grow > 0 ? s.grow : 1), pace = r / days;
    const wind = (s.windDeg * Math.PI) / 180, windPull = Math.min(1, s.windKmPerDay / 300);
    const arrival = new Float64Array(n).fill(Infinity);
    arrival[c0] = 0;
    heap.push(0, c0);
    while (heap.size) {
      const [t, k] = heap.pop();
      if (done[k]) continue;
      done[k] = 1;
      const gk = ground[k];
      // (Water takes it, but carries it no farther.)
      if (gk <= 0 && k !== c0) continue;
      const i = k % W, j = (k / W) | 0;
      // Lava runs down the steepest ways: only to the three lowest of the cells around (in tongues).
      let lowest = Infinity;
      if (kind === 'lava') {
        const hs: number[] = [];
        for (const [di, dj] of NB) { const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < W && b < H) hs.push(ground[b * W + a]); }
        hs.sort((x, y) => x - y);
        lowest = hs[Math.min(2, hs.length - 1)];
      }
      for (const [di, dj] of NB) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= W || b >= H) continue;
        const q = b * W + a;
        if (done[q] || !within(q)) continue;
        const gq = ground[q];
        if (kind === 'lava' && gq > lowest) continue;
        if (gq > 0 && gk > 0 && parted(i, j, di, dj, stepKm(k, di, dj))) continue;
        const dist = stepKm(k, di, dj), slope = (Math.max(0, gq) - gk) / (dist * 1000);
        let speed: number;
        if (kind === 'fire') {
          if (gq > 4500) continue; // bare rock and ice: nothing to burn
          const along = Math.cos(Math.atan2(di, -dj) - wind);
          speed = pace * Math.max(0.3, Math.min(4, 1 + 3 * slope)) * Math.max(0.15, 1 + 2 * windPull * along) * (0.25 + 1.5 * lumpy(q)) * (0.85 + 0.3 * hash(q, s.seed)) * rim(q);
          if (!(speed > 0.01 * pace)) continue;
        } else {
          if (gq > gk + 15) continue; // lava does not climb (beyond filling small hollows)
          speed = pace * (0.4 + Math.min(4, 6 * Math.max(0, -slope))) * (0.5 + lumpy(q)) * (0.85 + 0.3 * hash(q, s.seed));
        }
        const tq = t + dist / speed;
        if (tq <= days && tq < arrival[q]) { arrival[q] = tq; heap.push(tq, q); }
      }
    }
    for (let k = 0; k < n; k++) if (Number.isFinite(arrival[k])) { data[2 * k] = arrival[k]; data[2 * k + 1] = 0; }
  }
  const key = `ways:${kind}:${gridKey}:${centre[0]},${centre[1]}:${planetKm}:${cells}:${s.radiusKm}:${s.grow}:${s.windDeg}:${s.windKmPerDay}:${s.seed}:${kind === 'flood' ? s.intensity : ''}`;
  return { kind, west, north, dLon, dLat, width: W, height: H, data, key, ways: 4 };
}
