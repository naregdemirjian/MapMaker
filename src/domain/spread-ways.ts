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
/** (D13007) Eight ways more, between those: over even ground a fire is round, where eight ways alone make an octagon of it. */
const NB16: Array<[number, number]> = [...NB, [1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];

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
  if (kind === 'lava' && inTongues(s)) return lavaTongues(s, centre, at, gridKey, planetKm, cells, water);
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
  // (D13007, `lot` 2: of two sizes, each turned its own way and well off the grid's, so that a front has no straight sides along it.)
  const turned = s.lot === 2 && kind === 'fire' ? [[0.3 + 0.25 * hash(1, s.seed), cells / 8, 0.6], [0.95 + 0.3 * hash(2, s.seed), cells / 21, 0.4]] : null;
  const lumpy = (k: number): number => {
    if (turned) {
      let sum = 0;
      for (const [a, size, share] of turned) {
        const dx = ((k % W) - ci) / size, dy = (((k / W) | 0) - cj) / size, x = dx * Math.cos(a) + dy * Math.sin(a) + 40.5, y = dy * Math.cos(a) - dx * Math.sin(a) + 40.5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
        const v = (i: number, j: number) => hash(j * 4099 + i + Math.round(size), s.seed), sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
        sum += share * ((v(x0, y0) * (1 - sx) + v(x0 + 1, y0) * sx) * (1 - sy) + (v(x0, y0 + 1) * (1 - sx) + v(x0 + 1, y0 + 1) * sx) * sy);
      }
      return Math.max(0, Math.min(1, 0.5 + 1.6 * (sum - 0.5)));
    }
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
      for (const [di, dj] of turned ? NB16 : NB) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= W || b >= H) continue;
        const q = b * W + a;
        if (done[q] || !within(q)) continue;
        // (A longer step passes between two cells: not where both are water.)
        if (Math.abs(di) + Math.abs(dj) === 3) { const p1 = Math.abs(di) === 2 ? j * W + i + di / 2 : (j + dj / 2) * W + i, p2 = Math.abs(di) === 2 ? p1 + dj * W : p1 + di; if (ground[p1] <= 0 && ground[p2] <= 0) continue; }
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
  const key = `ways:${kind}:${gridKey}:${centre[0]},${centre[1]}:${planetKm}:${cells}:${s.radiusKm}:${s.grow}:${s.windDeg}:${s.windKmPerDay}:${s.seed}:${kind === 'flood' ? s.intensity : ''}${turned ? ':2' : ''}`;
  return { kind, west, north, dLon, dLat, width: W, height: H, data, key, ways: 4 };
}

/** (D13007) Whether lava runs in tongues: where it is dressed as what it is (undressed, it fills the ground below its vent as before). */
export const inTongues = (s: Pick<FieldSource, 'dress'>): boolean => s.dress === 'lava' || s.dress === 'crust';

/**
 * (D13007) Lava as it runs: a few long tongues from the vent down the slopes, each finding its own way (the steepest
 * near it, bending by lot; over even ground away from the vent), some of them forking, wider towards their ends. They
 * run fast at first and ever more slowly, and stop where they are spent or at the sea. The second number of a cell is
 * how far inside a tongue's side it lies, in cells (outside: less than nothing), which the drawing cuts sharp at any zoom.
 */
function lavaTongues(s: FieldSource, centre: [number, number], at: (lon: number, lat: number) => number, gridKey: string, planetKm: number, cells: number, water: ((lon: number, lat: number) => boolean) | null): SpreadRaster {
  const r = Math.max(0.05, s.radiusKm), rad = Math.PI / 180, W = cells, H = cells, n = W * H, days = Math.max(0.05, s.grow > 0 ? s.grow : 1);
  const cell = (2.3 * r) / cells, dLat = cell / planetKm / rad, dLon = dLat / Math.max(0.05, Math.cos(centre[1] * rad));
  const west = centre[0] - (W / 2) * dLon, north = Math.min(90, centre[1] + (H / 2) * dLat), oy = (north - centre[1]) / dLat;
  const ground = new Float32Array(n);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const lon = west + (i + 0.5) * dLon, lat = north - (j + 0.5) * dLat, h = at(lon, lat);
    ground[j * W + i] = Number.isNaN(h) ? 0 : water ? (water(lon, lat) ? 0 : Math.max(0.5, h)) : h;
  }
  const high = (x: number, y: number) => {
    const i = Math.max(0, Math.min(W - 1.001, x - 0.5)), j = Math.max(0, Math.min(H - 1.001, y - 0.5)), a = Math.floor(i), b = Math.floor(j), u = i - a, v = j - b, k = b * W + a;
    return (ground[k] * (1 - u) + ground[k + 1] * u) * (1 - v) + (ground[k + W] * (1 - u) + ground[k + W + 1] * u) * v;
  };
  const data = new Float32Array(n * 2).fill(NEVER);
  for (let k = 0; k < n; k++) data[2 * k + 1] = -4;
  const lay = (x: number, y: number, w: number, t: number, wide: number) => {
    const m = w + 3;
    for (let j = Math.max(0, Math.floor(y - m)); j <= Math.min(H - 1, Math.ceil(y + m)); j++) for (let i = Math.max(0, Math.floor(x - m)); i <= Math.min(W - 1, Math.ceil(x + m)); i++) {
      const d = Math.hypot(i + 0.5 - x, j + 0.5 - y);
      if (d > m) continue;
      const k = j * W + i, q = d / w, come = t + wide * q * q;
      if (come < data[2 * k]) data[2 * k] = come;
      if (w - d > data[2 * k + 1]) data[2 * k + 1] = w - d;
    }
  };
  let lot = 0;
  const by = () => hash(++lot * 7919, s.seed);
  const x0 = W / 2, y0 = oy, full = r / cell;
  lay(x0, y0, Math.max(1.2, 0.016 * full), 0, 0.02 * days);
  // One tongue: from a place, its heading, how far it runs (cells), how wide it is (half, cells), when it starts and how long it runs.
  const run = (px: number, py: number, dir: number, length: number, half: number, from: number, lasts: number, forks: number) => {
    const p1 = by() * 6.283, p2 = by() * 6.283, l1 = full * (0.16 + 0.12 * by()), l2 = full * (0.05 + 0.03 * by()), forkAt = length * (0.3 + 0.35 * by()), turn = by() < 0.5 ? 1 : -1;
    let x = px, y = py, head = dir, wet = 0, forked = forks <= 0;
    for (let g = 0; g < length && wet < 3; g += 0.5) {
      const f = g / length, e = 2.5, gx = (high(x + e, y) - high(x - e, y)) / (2 * e), gy = (high(x, y + e) - high(x, y - e)) / (2 * e), slope = Math.hypot(gx, gy) / (cell * 1000);
      // (Downhill as strongly as the ground slopes, and away from the vent where it hardly does.)
      const away = Math.atan2(y - y0, x - x0), pull = Math.min(1, slope / 0.02), wantX = (slope > 0 ? (-gx / (slope * cell * 1000)) * pull * 1.6 : 0) + Math.cos(away) * (g < 2 ? 0 : 0.55) + Math.cos(head) * 0.5, wantY = (slope > 0 ? (-gy / (slope * cell * 1000)) * pull * 1.6 : 0) + Math.sin(away) * (g < 2 ? 0 : 0.55) + Math.sin(head) * 0.5;
      let d = Math.atan2(wantY, wantX) - head;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      head += Math.max(-0.12, Math.min(0.12, 0.1 * d)) + 0.5 * (Math.cos(g / l1 + p1) * 0.75 / l1 + Math.cos(g / l2 + p2) * 0.75 / l2);
      x += 0.5 * Math.cos(head); y += 0.5 * Math.sin(head);
      if (high(x, y) <= 0) wet++;
      // (Narrow where it leaves the vent, wider as it slows, its end rounded; a little wider and narrower on its way.)
      const w = half * (0.55 + 0.75 * f + 0.22 * Math.sin((g / full) * 23 + p1) * Math.sin((g / full) * 9.3 + p2)) * Math.sqrt(Math.min(1, (length - g) / (2.2 * half) + 0.15));
      lay(x, y, Math.max(0.7, w), from + lasts * f ** 1.6, 0.16 * lasts);
      if (!forked && g >= forkAt) { forked = true; run(x, y, head + turn * (0.7 + 0.5 * by()), (length - g) * (0.45 + 0.4 * by()), half * (0.45 + 0.25 * by()), from + lasts * f ** 1.6, lasts * (1 - f ** 1.6), forks - 1); }
    }
  };
  // The ways it takes: of twelve directions those where the ground falls most, by lot, no two close together.
  const ways = Array.from({ length: 12 }, (_, i) => { const a = ((i + 0.8 * by()) / 12) * 2 * Math.PI, h0 = high(x0, y0), fall = (h0 - high(x0 + 0.22 * full * Math.cos(a), y0 + 0.22 * full * Math.sin(a))) / (0.22 * r * 1000); return { a, score: Math.max(-0.06, Math.min(0.12, fall)) / 0.06 + 1.2 * by() }; }).sort((a, b) => b.score - a.score);
  const taken: number[] = [], many = 3 + Math.floor(3 * by());
  for (const { a } of ways) {
    if (taken.length >= many) break;
    if (taken.some((b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 0.6)) continue;
    const first = taken.length === 0, long = first ? 0.95 : 0.35 + 0.5 * by(), start = first ? 0 : 0.25 * days * by();
    taken.push(a);
    run(x0, y0, a, long * full, full * (first ? 0.038 : 0.016 + 0.018 * by()), start, days - start, first ? 2 : by() < 0.5 ? 1 : 0);
  }
  const key = `ways:lava:tongues:${gridKey}:${centre[0]},${centre[1]}:${planetKm}:${cells}:${s.radiusKm}:${s.grow}:${s.seed}`;
  return { kind: 'lava', west, north, dLon, dLat, width: W, height: H, data, key, ways: 4, sides: true };
}

/** (D13007) The least first number of each of sixteen by sixteen parts of a spread's grid, two cells round it counted in. */
const least = new WeakMap<Float32Array, Float32Array>();
const PARTS = 16;
/**
 * (D13007) Where a spread of the new ways has come to by an age (a fire, lava) or with its water at a level (a flood):
 * boxes of longitude and latitude (west, south, east, north), none where it is nowhere yet. What the drawing need not look at beyond them.
 */
export function comeTo(g: SpreadRaster, age: number, level: number, grow: number): Array<[number, number, number, number]> {
  let m = least.get(g.data);
  const cw = g.width / PARTS, ch = g.height / PARTS;
  if (!m) {
    m = new Float32Array(PARTS * PARTS).fill(NEVER);
    for (let j = 0; j < g.height; j++) for (let i = 0; i < g.width; i++) {
      const v = g.data[2 * (j * g.width + i)];
      if (v >= NEVER) continue;
      for (let b = Math.max(0, Math.floor((j - 2) / ch)); b <= Math.min(PARTS - 1, Math.floor((j + 2) / ch)); b++) for (let a = Math.max(0, Math.floor((i - 2) / cw)); a <= Math.min(PARTS - 1, Math.floor((i + 2) / cw)); a++) if (v < m[b * PARTS + a]) m[b * PARTS + a] = v;
    }
    least.set(g.data, m);
  }
  // (Its front bends and is ragged by lot, `fields-gl.ts`: as much earlier as it can come.)
  const by = g.kind === 'flood' ? 1.05 * level : age + 0.16 * grow + (6 * grow) / g.width, out: Array<[number, number, number, number]> = [];
  if (g.kind === 'flood' ? level <= 0 : age < 0) return out;
  for (let b = 0; b < PARTS; b++) for (let a = 0; a < PARTS; a++) {
    if (m[b * PARTS + a] > by) continue;
    let e = a; while (e < PARTS - 1 && m[b * PARTS + e + 1] <= by) e++;
    out.push([g.west + a * cw * g.dLon, g.north - (b + 1) * ch * g.dLat, g.west + (e + 1) * cw * g.dLon, g.north - b * ch * g.dLat]);
    a = e;
  }
  return out;
}
