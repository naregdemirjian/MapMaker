// Connect (D398): a line that finds its own way between the places the user clicked: the cheapest way over the
// ground (round what is steep), over water as its kind says (a bridge or a tunnel costs, so it crosses where the
// water is narrow or goes round), off buildings. What it lays is one ordinary line.
import type { World } from '../world-model/world.ts';
import type { CommandResult } from './commands.ts';
import { flatOf, addThings, type NewThing } from './flat.ts';
import { heightsOf, heightAt, type Heights } from './flat-ground.ts';
import type { BBox } from './flat-things.ts';
import { roadClass, overWater } from './flat-kinds.ts';
import { repeatGround } from './flat-repeat.ts';

export interface ConnectAsk {
  /** What the line does at water (its kind's): a bridge or a tunnel costs; `none`: it runs on as on land. */
  water: 'bridge' | 'tunnel' | 'none';
  /** The steepest slope it likes, per cent (0: it goes anywhere). */
  steep: number;
  offBuilt: boolean;
  /** How wide the line is, metres: it keeps that and a little more off water it does not cross and off buildings. */
  width?: number;
  /** Which way: 0 the cheapest, 1 the next that keeps away from it, and so on. */
  alt: number;
  /** (D8038) How finely the ground is read: so many cells in all (absent: 50,000); a city's many short stretches need few. */
  cells?: number;
}
/** What of the map the way is found over. */
export interface ConnectGround { hs: Heights | null; wet(x: number, y: number): boolean; built(x: number, y: number): boolean; bounds: BBox }
export function connectGround(world: World, spaceId: string, box: BBox, offBuilt: boolean): ConnectGround {
  const f = flatOf(world.get('map_space', spaceId));
  if (!f) throw new Error('That is not a flat map.');
  const g = repeatGround(world, spaceId, box, { water: true, built: offBuilt, lines: false });
  return { hs: f.ground ? heightsOf(world, spaceId) : null, wet: g.water, built: (x, y) => g.built(x, y, 0.5), bounds: [-f.width / 2, -f.height / 2, f.width / 2, f.height / 2] };
}
/** The way found: its points, its length, the metres of it over water, its steepest slope (per cent), its climb (m). */
export interface ConnectWay { line: number[]; length: number; over: number; steepest: number; climb: number; cell: number }

/** The box the way is looked for in: round the places, with room to go round things, within the map. */
export function connectBox(points: readonly number[], bounds: BBox): BBox {
  const b: BBox = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i + 1 < points.length; i += 2) { b[0] = Math.min(b[0], points[i]); b[1] = Math.min(b[1], points[i + 1]); b[2] = Math.max(b[2], points[i]); b[3] = Math.max(b[3], points[i + 1]); }
  const pad = Math.max(150, 0.4 * Math.max(b[2] - b[0], b[3] - b[1]));
  return [Math.max(bounds[0], b[0] - pad), Math.max(bounds[1], b[1] - pad), Math.min(bounds[2], b[2] + pad), Math.min(bounds[3], b[3] + pad)];
}

const WATER_COST = { bridge: 6, tunnel: 9, none: 1 } as const;
/**
 * The way through the places, in their order. The ground is read on a grid over `connectBox` (some 50,000 cells:
 * 2 m cells for a street, 40 m for a road across a city); the cheapest way from cell to cell is found (A*), then
 * pulled straight wherever a straight piece costs no more, so that open flat ground gives a straight line.
 */
export function connectWay(g: ConnectGround, points: readonly number[], ask: ConnectAsk): ConnectWay | null {
  const n = points.length / 2;
  if (n < 2) return null;
  const box = connectBox(points, g.bounds), W = box[2] - box[0], H = box[3] - box[1];
  if (!(W > 0) || !(H > 0)) return null;
  const cell = Math.max(2, Math.sqrt((W * H) / (ask.cells ?? 50000))), cols = Math.max(2, Math.ceil(W / cell) + 1), rows = Math.max(2, Math.ceil(H / cell) + 1), N = cols * rows;
  const cx = (c: number) => box[0] + c * cell, cy = (r: number) => box[1] + r * cell;
  const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1], DD = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2];
  const hs = g.hs, hgt = new Float32Array(N), base = new Float32Array(N), wetc = new Uint8Array(N);
  const wm = WATER_COST[ask.water];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = r * cols + c, x = cx(c), y = cy(r);
    if (hs) hgt[i] = heightAt(hs, x, y);
    wetc[i] = g.wet(x, y) ? 1 : 0;
    base[i] = 1 + (wetc[i] ? wm - 1 : 0) + (ask.offBuilt && g.built(x, y) ? 25 : 0);
  }
  // Room: the ground beside water (that costs) and beside buildings costs a little too, the nearer the more, so
  // that the line does not run along the very edge of a lake or brush a house's corner.
  const R = Math.max(1, Math.min(4, Math.ceil(((ask.width ?? 8) + 6) / cell))), near = new Uint8Array(N).fill(255);
  for (let i = 0; i < N; i++) if (base[i] > 1) near[i] = 0;
  for (let ring = 1; ring <= R; ring++) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = r * cols + c;
    if (near[i] !== 255) continue;
    let by = false;
    for (let k = 0; k < 8 && !by; k++) { const c2 = c + DX[k], r2 = r + DY[k]; by = c2 >= 0 && r2 >= 0 && c2 < cols && r2 < rows && (near[r2 * cols + c2] === (ring === 1 ? 0 : ring - 1 + 100)); }
    if (by) near[i] = ring + 100;
  }
  for (let i = 0; i < N; i++) if (near[i] > 100 && near[i] !== 255) { base[i] += (1.5 * (R + 1 - (near[i] - 100))) / R; }
  const lim = ask.steep > 0 ? ask.steep / 100 : 0;
  const slope = (grade: number) => { if (!lim) return 0; const q = grade / lim; return q <= 1 ? 1.5 * q * q : Math.min(80, 1.5 + 14 * (q - 1)); };
  const pen = new Float32Array(N);
  const cellOf = (x: number, y: number) => Math.max(0, Math.min(rows - 1, Math.round((y - box[1]) / cell))) * cols + Math.max(0, Math.min(cols - 1, Math.round((x - box[0]) / cell)));
  // The cost of a metre at a place, going at a grade.
  const at = (x: number, y: number) => base[cellOf(x, y)] + pen[cellOf(x, y)];
  const hAt = (x: number, y: number) => (hs ? heightAt(hs, x, y) : 0);
  // The cost of a straight piece: the ground sampled every half cell, its slope read from cell to cell as the
  // search reads it (read finer, rough ground would make every straight piece dearer than the grid's stairs).
  const straight = (ax: number, ay: number, bx: number, by: number): number => {
    const d = Math.hypot(bx - ax, by - ay), k = Math.max(1, Math.ceil(d / (cell / 2))), st = d / k;
    let cost = 0;
    for (let i = 1; i <= k; i++) cost += st * at(ax + ((bx - ax) * (i - 0.5)) / k, ay + ((by - ay) * (i - 0.5)) / k);
    if (!lim) return cost;
    // (Water lies level: over it, or under it, the ground below does not count as a slope.)
    const m = Math.max(1, Math.round(d / cell)), sm = d / m;
    let h0 = hAt(ax, ay);
    for (let i = 1; i <= m; i++) { const x = ax + ((bx - ax) * i) / m, y = ay + ((by - ay) * i) / m, h1 = hAt(x, y); if (!wetc[cellOf(ax + ((bx - ax) * (i - 0.5)) / m, ay + ((by - ay) * (i - 0.5)) / m)]) cost += sm * slope(Math.abs(h1 - h0) / sm); h0 = h1; }
    return cost;
  };
  const gs = new Float64Array(N), from = new Int32Array(N), done = new Uint8Array(N);
  /** One leg: the cells from one place to the next. */
  const leg = (a: number, b: number): number[] => {
    gs.fill(Infinity); from.fill(-1); done.fill(0);
    const bc = b % cols, br = (b - bc) / cols;
    // (A heap of [f, cell] pairs.)
    const hf: number[] = [], hi: number[] = [];
    const push = (f: number, i: number) => { let k = hf.length; hf.push(f); hi.push(i); while (k > 0) { const p = (k - 1) >> 1; if (hf[p] <= f) break; hf[k] = hf[p]; hi[k] = hi[p]; k = p; } hf[k] = f; hi[k] = i; };
    const pop = (): number => {
      const top = hi[0], f = hf.pop()!, i = hi.pop()!, m = hf.length;
      if (m) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= m) break; if (c + 1 < m && hf[c + 1] < hf[c]) c++; if (hf[c] >= f) break; hf[k] = hf[c]; hi[k] = hi[c]; k = c; } hf[k] = f; hi[k] = i; }
      return top;
    };
    gs[a] = 0; push(0, a);
    while (hf.length) {
      const i = pop();
      if (done[i]) continue;
      done[i] = 1;
      if (i === b) break;
      const c = i % cols, r = (i - c) / cols;
      for (let k = 0; k < 8; k++) {
        const c2 = c + DX[k], r2 = r + DY[k];
        if (c2 < 0 || r2 < 0 || c2 >= cols || r2 >= rows) continue;
        const j = r2 * cols + c2;
        if (done[j]) continue;
        const d = DD[k] * cell, cost = gs[i] + d * (base[j] + pen[j] + (wetc[j] ? 0 : slope(Math.abs(hgt[j] - hgt[i]) / d)));
        if (cost < gs[j]) { gs[j] = cost; from[j] = i; push(cost + Math.hypot(c2 - bc, r2 - br) * cell, j); }
      }
    }
    const out: number[] = [];
    for (let i = b; i >= 0; i = from[i]) { out.push(i); if (i === a) break; }
    return out.reverse();
  };
  const route = (): number[] => {
    const line: number[] = [points[0], points[1]];
    for (let s = 0; s + 1 < n; s++) {
      const ax = points[s * 2], ay = points[s * 2 + 1], bx = points[s * 2 + 2], by = points[s * 2 + 3];
      const cells = leg(cellOf(ax, ay), cellOf(bx, by));
      // The leg's points: the places themselves at its ends, the cells' middles between.
      const px: number[] = [ax], py: number[] = [ay];
      for (let k = 1; k + 1 < cells.length; k++) { px.push(cx(cells[k] % cols)); py.push(cy(Math.floor(cells[k] / cols))); }
      px.push(bx); py.push(by);
      const cum = [0];
      for (let k = 1; k < px.length; k++) cum.push(cum[k - 1] + straight(px[k - 1], py[k - 1], px[k], py[k]));
      // Pulled straight: from each point on to the farthest one a straight piece reaches at no more cost.
      let i = 0;
      while (i < px.length - 1) {
        let j = i + 1;
        for (let gap = px.length - 1 - i; gap > 1; gap = Math.floor(gap * 0.6)) { if (straight(px[i], py[i], px[i + gap], py[i + gap]) <= (cum[i + gap] - cum[i]) * 1.02 + 1e-6) { j = i + gap; break; } }
        line.push(px[j], py[j]);
        i = j;
      }
    }
    // A corner that a straight piece replaces at no more cost is taken out (but the places themselves).
    const place = (x: number, y: number) => { for (let m = 0; m < n; m++) if (points[m * 2] === x && points[m * 2 + 1] === y) return true; return false; };
    for (let pass = 0, changed = true; changed && pass < 4; pass++) {
      changed = false;
      for (let k = 2; k + 3 < line.length; k += 2) {
        if (place(line[k], line[k + 1])) continue;
        if (straight(line[k - 2], line[k - 1], line[k + 2], line[k + 3]) <= (straight(line[k - 2], line[k - 1], line[k], line[k + 1]) + straight(line[k], line[k + 1], line[k + 2], line[k + 3])) * 1.05 + 1e-6) { line.splice(k, 2); k -= 2; changed = true; }
      }
    }
    // The grid's stairs, and bends too small for a road to make (the search turns to and fro on a slope to climb it
    // more gently, cell by cell), are taken out: what lies less than three quarters of a cell, or one and a half
    // widths, to the side. The places stay; no piece is laid across a building or new water by it.
    const keep = new Uint8Array(line.length / 2), tol = Math.max(0.75 * cell, 1.5 * (ask.width ?? 8));
    for (let k = 0; k < keep.length; k++) if (k === 0 || k === keep.length - 1 || place(line[k * 2], line[k * 2 + 1])) keep[k] = 1;
    const clear = (a: number, b: number): boolean => {
      const ax = line[a * 2], ay = line[a * 2 + 1], bx = line[b * 2], by = line[b * 2 + 1], k = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (cell / 2)));
      let was = 0;
      for (let q = a; q < b; q++) was = Math.max(was, base[cellOf(line[q * 2], line[q * 2 + 1])]);
      for (let i = 1; i < k; i++) if (base[cellOf(ax + ((bx - ax) * i) / k, ay + ((by - ay) * i) / k)] > Math.max(was, 3)) return false;
      return true;
    };
    const dp = (a: number, b: number) => {
      if (b - a < 2) return;
      let far = -1, best = tol, most = -1, mostAt = -1;
      const ax = line[a * 2], ay = line[a * 2 + 1], dx = line[b * 2] - ax, dy = line[b * 2 + 1] - ay, l = Math.hypot(dx, dy) || 1;
      for (let k = a + 1; k < b; k++) { const d = Math.abs((line[k * 2] - ax) * dy - (line[k * 2 + 1] - ay) * dx) / l; if (d > best) { best = d; far = k; } if (d > most) { most = d; mostAt = k; } }
      if (far < 0 && !clear(a, b)) far = mostAt;
      if (far >= 0) { keep[far] = 1; dp(a, far); dp(far, b); }
    };
    let last = 0;
    for (let k = 1; k < keep.length; k++) if (keep[k]) { dp(last, k); last = k; }
    const out: number[] = [];
    for (let k = 0; k < keep.length; k++) if (keep[k]) out.push(line[k * 2], line[k * 2 + 1]);
    return out;
  };
  let line = route();
  for (let v = 0; v < Math.max(0, Math.min(6, Math.round(ask.alt))); v++) {
    // Another way: the ground along the ways found so far costs more (but near the places, where every way must pass).
    const nearBy = 6 * cell;
    for (let s = 0; s + 3 < line.length; s += 2) {
      const d = Math.hypot(line[s + 2] - line[s], line[s + 3] - line[s + 1]), k = Math.max(1, Math.ceil(d / cell));
      for (let q = 0; q <= k; q++) {
        const x = line[s] + ((line[s + 2] - line[s]) * q) / k, y = line[s + 1] + ((line[s + 3] - line[s + 1]) * q) / k;
        let close = false;
        for (let m = 0; m < n && !close; m++) close = Math.hypot(points[m * 2] - x, points[m * 2 + 1] - y) < nearBy;
        if (close) continue;
        const c0 = Math.round((x - box[0]) / cell), r0 = Math.round((y - box[1]) / cell);
        for (let dr = -3; dr <= 3; dr++) for (let dc = -3; dc <= 3; dc++) { const c = c0 + dc, r = r0 + dr; if (c >= 0 && r >= 0 && c < cols && r < rows) pen[r * cols + c] = Math.max(pen[r * cols + c], 2.5); }
      }
    }
    line = route();
  }
  // What the way is like.
  let length = 0, over = 0, steepest = 0, climb = 0;
  // (Its slope is read over stretches of 25 m or more: less than that a road is cut or filled level.)
  const st = Math.max(cell, 25);
  for (let s = 0; s + 3 < line.length; s += 2) {
    const d = Math.hypot(line[s + 2] - line[s], line[s + 3] - line[s + 1]), k = Math.max(1, Math.round(d / st));
    let h0 = hAt(line[s], line[s + 1]);
    for (let q = 1; q <= k; q++) {
      const x = line[s] + ((line[s + 2] - line[s]) * q) / k, y = line[s + 1] + ((line[s + 3] - line[s + 1]) * q) / k, h1 = hAt(x, y), wet = g.wet(x, y);
      if (wet) over += d / k;
      else { steepest = Math.max(steepest, (Math.abs(h1 - h0) / (d / k)) * 100); climb += Math.max(0, h1 - h0); }
      h0 = h1;
    }
    length += d;
  }
  return { line: line.map((v) => Math.round(v * 100) / 100), length, over, steepest, climb, cell };
}

/** Lay the way as a line of a kind: one step. */
export function connectOnMap(world: World, spaceId: string, way: ConnectWay, cls: string, o: { width?: number; onto?: (things: NewThing[]) => NewThing[] } = {}): CommandResult<string[]> {
  if (way.line.length < 4) throw new Error('Click two places or more for the line to connect.');
  const k = roadClass(cls);
  const thing: NewThing = { kind: 'road', props: { cls: k.id, ...(o.width && o.width !== k.width ? { width: o.width } : {}), ...(overWater(k) !== 'none' ? { bridges: true } : {}) }, geom: way.line };
  return addThings(world, spaceId, o.onto ? o.onto([thing]) : [thing], `Connect with a ${k.name.toLowerCase()}`);
}
