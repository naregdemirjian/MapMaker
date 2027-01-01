// Step 4A's mark of form (D4045): does a ball's high ground lie in belts, as the Earth's ranges do, or in patches?
// From a whole ball's heights (longitude and latitude, metres), on cells of some 20 km, between 66° south and north
// (the Earth's ice sheets are no land's shape), for the ground above a height (1,000 m and 2,000 m):
//  - belt: for every high cell, how drawn out the high ground within 400 km lies about that cell (0 round, 1 a thin
//    line; the second moments of the high cells' places about the cell itself, 1 − the lesser over the greater), the mean;
//  - width: four times the mean distance from a high cell to the nearest ground that is not high (km): a belt's width,
//    two thirds of a round patch's breadth;
//  - long: the share of the high ground in connected pieces at least four times as long as wide (the longest way
//    through a piece squared, over its area);
//  - along: with lines given, how far the high ground's own direction within 500 km of a line agrees with the line's
//    (cos 2Δ: 1 along, 0 by chance, −1 across), weighed by how drawn out it is; and `lined`: the share of those lines
//    (every 50 km of them) that have high ground lying along them (within 300 km, its direction within 30°).
//   node form.mts <heights.i16 (4096 × 2048)> [lines.json]        (lines.json: [{ pts: [[lon, lat] …] } …], range-making lines)
import { readFileSync } from 'node:fs';

const KM = 6371.0088, D2R = Math.PI / 180;
export interface Form { level: number; share: number; belt: number; width: number; long: number; along: number | null; lined: number | null; pieces: Array<{ lon: number; lat: number; area: number; long: number; wide: number }> }

/** Heights of a longitude and latitude grid brought to `w` × `w/2` cells by their means. */
export function coarse(h: ArrayLike<number>, W: number, H: number, w = 2048): Float32Array {
  const k = W / w, hh = H / k, out = new Float32Array(w * hh);
  for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) { let s = 0; for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) s += h[(j * k + b) * W + i * k + a]; out[j * w + i] = s / (k * k); }
  return out;
}

/** The mark of form of heights on `w` × `h` cells (the whole ball) for the ground above `level` (m). `lines`: range-making lines (degrees). */
export function formOf(z: Float32Array, w: number, h: number, level: number, lines: Array<Array<[number, number]>> | null = null, opts: { maxLat?: number; skip?: (lon: number, lat: number) => boolean; perLine?: Array<{ weight: number; along: number }> } = {}): Form {
  const maxLat = opts.maxLat ?? 66, cell = (2 * Math.PI * KM) / w, latOf = (j: number) => 90 - ((j + 0.5) * 180) / h, lonOf = (i: number) => -180 + ((i + 0.5) * 360) / w;
  const j0 = Math.ceil(((90 - maxLat) / 180) * h), j1 = Math.floor(((90 + maxLat) / 180) * h), cos = Float64Array.from({ length: h }, (_, j) => Math.max(0.05, Math.cos(latOf(j) * D2R)));
  const high = new Uint8Array(w * h);
  let landA = 0, highA = 0;
  for (let j = j0; j < j1; j++) for (let i = 0; i < w; i++) { const k = j * w + i; if (!(z[k] > 0) || opts.skip?.(lonOf(i), latOf(j))) continue; landA += cos[j]; if (z[k] >= level) { high[k] = 1; highA += cos[j]; } }
  // Belt: the second moments of the high ground within 400 km about each high cell; and its direction (radians from east, anticlockwise).
  const R = 400, rj = Math.ceil(R / cell), belt = new Float32Array(w * h), dir = new Float32Array(w * h);
  let beltS = 0;
  for (let j = j0; j < j1; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i;
    if (!high[k]) continue;
    let sxx = 0, syy = 0, sxy = 0, n = 0;
    for (let b = Math.max(j0, j - rj); b <= Math.min(j1 - 1, j + rj); b++) {
      const y = (j - b) * cell, ri = Math.min(w / 2 - 1, Math.floor(Math.sqrt(Math.max(0, R * R - y * y)) / (cell * cos[b])));
      for (let a = -ri; a <= ri; a++) { if (!high[b * w + ((((i + a) % w) + w) % w)]) continue; const x = a * cell * cos[b], wt = cos[b]; sxx += wt * x * x; syy += wt * y * y; sxy += wt * x * y; n += wt; }
    }
    const tr = sxx + syy, det = sxx * syy - sxy * sxy, s = Math.sqrt(Math.max(0, (tr * tr) / 4 - det)), l1 = tr / 2 + s, l2 = tr / 2 - s;
    belt[k] = l1 > 0 ? 1 - l2 / l1 : 0; dir[k] = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    beltS += belt[k] * cos[j];
  }
  // Width: the distance to the nearest ground that is not high (two passes of a chamfer, km).
  const far = new Float32Array(w * h).fill(1e9);
  for (let k = 0; k < w * h; k++) if (!high[k]) far[k] = 0;
  const relax = (k: number, j: number, m: number, b: number, da: number) => { const d = far[m] + Math.hypot(da * cell * cos[b], (j - b) * cell); if (d < far[k]) far[k] = d; };
  for (let pass = 0; pass < 2; pass++) {
    for (let j = j0; j < j1; j++) for (let i = 0; i < w; i++) { const k = j * w + i; if (!high[k]) continue; const l = j * w + ((i + w - 1) % w); relax(k, j, l, j, 1); if (j > j0) { relax(k, j, k - w, j - 1, 0); relax(k, j, (j - 1) * w + ((i + w - 1) % w), j - 1, 1); relax(k, j, (j - 1) * w + ((i + 1) % w), j - 1, 1); } }
    for (let j = j1 - 1; j >= j0; j--) for (let i = w - 1; i >= 0; i--) { const k = j * w + i; if (!high[k]) continue; const r = j * w + ((i + 1) % w); relax(k, j, r, j, 1); if (j < j1 - 1) { relax(k, j, k + w, j + 1, 0); relax(k, j, (j + 1) * w + ((i + w - 1) % w), j + 1, 1); relax(k, j, (j + 1) * w + ((i + 1) % w), j + 1, 1); } }
  }
  let farS = 0;
  for (let j = j0; j < j1; j++) for (let i = 0; i < w; i++) { const k = j * w + i; if (high[k]) farS += Math.min(far[k], 3000) * cos[j]; }
  // Long: connected pieces, each one's longest way through it (from any cell to the farthest, and from there to the farthest again).
  const of = new Int32Array(w * h), pieces: Form['pieces'] = [], queue = new Int32Array(w * h), dist = new Float32Array(w * h);
  const sweep = (from: number, id: number): [number, number] => {
    // (The shortest ways through the piece by steps to the eight neighbours: the cells in the order they are reached, near enough.)
    let head = 0, tail = 0, last = from, most = 0;
    dist[from] = 0; queue[tail++] = from;
    const seen = new Set<number>([from]);
    while (head < tail) {
      const k = queue[head++], i = k % w, j = (k - i) / w;
      if (dist[k] > most) { most = dist[k]; last = k; }
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if (!a && !b) continue;
        const v = j + b; if (v < j0 || v >= j1) continue;
        const m = v * w + ((i + a + w) % w);
        if (of[m] !== id) continue;
        const d = dist[k] + Math.hypot(a * cell * cos[j], b * cell);
        if (!seen.has(m)) { seen.add(m); dist[m] = d; queue[tail++] = m; } else if (d < dist[m]) { dist[m] = d; queue[tail++] = m; }
      }
    }
    return [last, most];
  };
  let longA = 0;
  for (let s = 0; s < w * h; s++) {
    if (!high[s] || of[s]) continue;
    const id = pieces.length + 1; let top = 0, area = 0, sx = 0, sy = 0, sz = 0;
    const stack = [s]; of[s] = id;
    while (stack.length) {
      const k = stack.pop()!, i = k % w, j = (k - i) / w; top++;
      const a2 = cell * cell * cos[j]; area += a2;
      const lo = lonOf(i) * D2R, la = latOf(j) * D2R; sx += a2 * Math.cos(la) * Math.cos(lo); sy += a2 * Math.cos(la) * Math.sin(lo); sz += a2 * Math.sin(la);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const v = j + b; if (v < j0 || v >= j1) continue; const m = v * w + ((i + a + w) % w); if (high[m] && !of[m]) { of[m] = id; stack.push(m); } }
    }
    const [end] = sweep(s, id), [, len] = sweep(end, id), long = Math.max(len, Math.sqrt(area)), wide = area / long;
    pieces.push({ lon: Math.atan2(sy, sx) / D2R, lat: Math.asin(sz / Math.hypot(sx, sy, sz)) / D2R, area, long, wide });
    if (long / wide >= 4) longA += area;
  }
  // Along: the high ground's direction against the nearest line's.
  let along: number | null = null, lined: number | null = null;
  if (lines?.length) {
    const pts: Array<[number, number, number, number, number]> = [], lineOf: number[] = []; // x y z of a point of a line, and its direction (east, north)
    for (const [li, l] of lines.entries()) for (let q = 0; q + 1 < l.length; q++) {
      const [lo0, la0] = l[q], [lo1, la1] = l[q + 1], d = Math.hypot((lo1 - lo0) * Math.cos(la0 * D2R), la1 - la0) * 111.2, n = Math.max(1, Math.round(d / 50));
      for (let t = 0; t < n; t++) { const lo = lo0 + ((lo1 - lo0) * (t + 0.5)) / n, la = la0 + ((la1 - la0) * (t + 0.5)) / n, c = Math.cos(la * D2R); pts.push([c * Math.cos(lo * D2R), c * Math.sin(lo * D2R), Math.sin(la * D2R), (((lo1 - lo0 + 540) % 360) - 180) * c, la1 - la0]); lineOf.push(li); }
    }
    let sw = 0, sc = 0, has = 0;
    const near = Math.cos(500 / KM), got = new Uint8Array(pts.length);
    for (let j = j0; j < j1; j += 2) for (let i = 0; i < w; i += 2) {
      const k = j * w + i;
      if (!high[k]) continue;
      const lo = lonOf(i) * D2R, la = latOf(j) * D2R, x = Math.cos(la) * Math.cos(lo), y = Math.cos(la) * Math.sin(lo), zz = Math.sin(la);
      let best = -1, dot = near;
      for (let q = 0; q < pts.length; q++) { const d = pts[q][0] * x + pts[q][1] * y + pts[q][2] * zz; if (d > dot) { dot = d; best = q; } }
      if (best < 0) continue;
      const dl = Math.atan2(pts[best][4], pts[best][3]), c2 = Math.cos(2 * (dir[k] - dl));
      sw += belt[k] * cos[j]; sc += belt[k] * c2 * cos[j];
      // (For a look at which lines the mark comes from: each line's own weight and sum.)
      if (opts.perLine) { const o = (opts.perLine[lineOf[best]] ??= { weight: 0, along: 0 }); o.weight += belt[k] * cos[j]; o.along += belt[k] * c2 * cos[j]; }
      if (dot > Math.cos(300 / KM) && belt[k] > 0.5 && c2 > 0.5) for (let q = Math.max(0, best - 2); q <= Math.min(pts.length - 1, best + 2); q++) if (pts[q][0] * pts[best][0] + pts[q][1] * pts[best][1] + pts[q][2] * pts[best][2] > Math.cos(120 / KM)) got[q] = 1;
    }
    for (let q = 0; q < pts.length; q++) has += got[q];
    along = sw > 0 ? sc / sw : 0; lined = pts.length ? has / pts.length : 0;
  }
  pieces.sort((a, b) => b.area - a.area);
  return { level, share: highA / Math.max(1e-9, landA), belt: highA ? beltS / highA : 0, width: highA ? (4 * farS) / highA : 0, long: highA ? longA / (highA * cell * cell) : 0, along, lined, pieces: pieces.slice(0, 12) };
}

export const said = (name: string, f: Form) => `${name.padEnd(26)} above ${String(f.level).padStart(5)} m: ${(100 * f.share).toFixed(1).padStart(5)} % of land; belt ${f.belt.toFixed(2)}, width ${f.width.toFixed(0).padStart(4)} km, in long pieces ${(100 * f.long).toFixed(0).padStart(3)} %${f.along !== null ? `; along its lines ${f.along.toFixed(2)}, lines with a range ${(100 * f.lined!).toFixed(0)} %` : ''}`;

if (process.argv[1]?.endsWith('form.mts')) {
  const [path, linesPath] = process.argv.slice(2), b = readFileSync(path), g = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + 2 * 4096 * 2048)), z = coarse(g, 4096, 2048);
  const lines = linesPath ? (JSON.parse(readFileSync(linesPath, 'utf8')) as Array<{ pts: Array<[number, number]> }>).map((l) => l.pts) : null;
  for (const level of [1000, 2000]) { const f = formOf(z, 2048, 1024, level, lines); console.log(said(path.split('/').slice(-2).join('/'), f)); if (process.env.PIECES) for (const p of f.pieces.slice(0, 8)) console.log(`    ${p.lon.toFixed(0)}, ${p.lat.toFixed(0)}: ${(p.area / 1e6).toFixed(2)} M km², ${p.long.toFixed(0)} km long, ${p.wide.toFixed(0)} km wide`); }
}
