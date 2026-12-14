// Concept pictures for the flat-maps plan (D380): one invented harbour town, "Aldermouth", generated from a seed
// in plan view (metres, x east, y south). Data only; draw.js draws it in several looks. Nothing here is the app's code:
// it is a sketch of what the plan's tools would make, so the pictures show one consistent map at every stage.
'use strict';

function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function valueNoise(seed) {
  const r = mulberry32(seed), P = new Float32Array(65536);
  for (let i = 0; i < P.length; i++) P[i] = r() * 2 - 1;
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, s = (t) => t * t * (3 - 2 * t);
    const g = (i, j) => P[((i & 255) << 8) | (j & 255)];
    const a = g(xi, yi), b = g(xi + 1, yi), c = g(xi, yi + 1), d = g(xi + 1, yi + 1), u = s(xf), v = s(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
function fbm(n, x, y, oct = 5) { let s = 0, a = 0.5, f = 1, norm = 0; for (let i = 0; i < oct; i++) { s += a * n(x * f + i * 17.3, y * f - i * 9.1); norm += a; a *= 0.5; f *= 2.03; } return s / norm; }
const smoothstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
const norm2 = (a) => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; };

/** Catmull-Rom through points, sampled about every `step` metres. */
function spline(pts, step = 10) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.max(2, Math.ceil(dist(p1, p2) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((d) => 0.5 * ((2 * p1[d]) + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3)));
    }
  }
  out.push(pts[pts.length - 1].slice());
  return out;
}
function chaikin(pts, times = 2, closed = false) {
  let p = pts;
  for (let k = 0; k < times; k++) {
    const q = closed ? [] : [p[0]];
    const n = closed ? p.length : p.length - 1;
    for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % p.length]; q.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]); }
    if (!closed) q.push(p[p.length - 1]);
    p = q;
  }
  return p;
}
function centroid(poly) { let a = 0, x = 0, y = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const f = poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1]; a += f; x += (poly[j][0] + poly[i][0]) * f; y += (poly[j][1] + poly[i][1]) * f; } return a ? [x / (3 * a), y / (3 * a)] : poly[0].slice(); }
function lengthOf(pl) { let s = 0; for (let i = 1; i < pl.length; i++) s += dist(pl[i - 1], pl[i]); return s; }
/** A point at fraction t of a polyline's length, with the line's direction there. */
function along(pl, t) {
  const L = lengthOf(pl) * Math.max(0, Math.min(1, t));
  let s = 0;
  for (let i = 1; i < pl.length; i++) {
    const d = dist(pl[i - 1], pl[i]);
    if (s + d >= L) { const u = d ? (L - s) / d : 0; return { p: [lerp(pl[i - 1][0], pl[i][0], u), lerp(pl[i - 1][1], pl[i][1], u)], dir: norm2(sub(pl[i], pl[i - 1])) }; }
    s += d;
  }
  return { p: pl[pl.length - 1].slice(), dir: norm2(sub(pl[pl.length - 1], pl[pl.length - 2])) };
}
function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
function polyDist(p, pl) { let m = Infinity; for (let i = 1; i < pl.length; i++) m = Math.min(m, segDist(p, pl[i - 1], pl[i])); return m; }
/** Distance to a polyline, and the fraction along it of the nearest point. */
function polyNearest(p, pl) {
  let m = Infinity, at = 0, s = 0, best = 0;
  for (let i = 1; i < pl.length; i++) {
    const a = pl[i - 1], b = pl[i], d = dist(a, b), dd = segDist(p, a, b);
    if (dd < m) { m = dd; const dx = b[0] - a[0], dy = b[1] - a[1]; const t = d ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (d * d))) : 0; best = s + t * d; }
    s += d;
  }
  at = s ? best / s : 0;
  return { d: m, t: at };
}
function pointInPoly(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
function rectPoly(c, dir, w, d) { // centre, unit direction of the front, frontage, depth
  const n = [-dir[1], dir[0]], hw = w / 2, hd = d / 2;
  return [add(add(c, mul(dir, -hw)), mul(n, -hd)), add(add(c, mul(dir, hw)), mul(n, -hd)), add(add(c, mul(dir, hw)), mul(n, hd)), add(add(c, mul(dir, -hw)), mul(n, hd))];
}

const CELL = 10, WM = 4000, HM = 2500, GW = WM / CELL, GH = HM / CELL;

function generate(seed = 11) {
  const rnd = mulberry32(seed), n1 = valueNoise(seed + 1), n2 = valueNoise(seed + 2), n3 = valueNoise(seed + 3), n4 = valueNoise(seed + 4);
  const G = { seed, CELL, WM, HM, GW, GH };

  // ---- the river Alder, from the north edge to the bay
  const ctrl = [[1460, -40], [1540, 260], [1440, 600], [1580, 930], [1730, 1220], [1660, 1460], [1830, 1700], [1930, 1880], [1990, 2040]];
  let river = spline(ctrl, 8);
  river = river.map((p, i) => { const t = i / (river.length - 1), d = along(river, t).dir, nrm = [-d[1], d[0]]; return add(p, mul(nrm, 38 * fbm(n4, t * 9, 0.3, 3) * (1 - t * 0.6))); });
  river = chaikin(river, 1);
  G.river = river;
  const zbed = (t) => 36 * Math.pow(1 - t, 1.15) - 3 * smoothstep(0.9, 1, t);

  // ---- heights: land rises from the coast to two hills; the noise fades out at the shore so the coast follows coastY
  const coastY = (x) => 2010 + 90 * Math.sin(x / 600 + 2.95) + 70 * fbm(n3, x / 520, 0.5, 4) + 470 * Math.exp(-(((x - 3320) / 230) ** 2)) - 70 * Math.exp(-(((x - 1990) / 160) ** 2));
  G.coastY = coastY;
  const H = new Float32Array(GW * GH);
  const castleHill = [900, 880], neHill = [3150, 560];
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = (i + 0.5) * CELL, y = (j + 0.5) * CELL, d = coastY(x) - y, inland = smoothstep(-150, 450, d);
    let h = d > 0 ? d * 0.05 : d * 0.03;
    h += inland * (92 * Math.exp(-(dist([x, y], castleHill) ** 2) / (2 * 300 ** 2)) + 75 * Math.exp(-(dist([x, y], neHill) ** 2) / (2 * 430 ** 2)));
    h += inland * (30 * fbm(n1, x / 650, y / 650) + 7 * fbm(n2, x / 160, y / 160, 4));
    H[j * GW + i] = h;
  }
  // carve the river's valley: its bed falls steadily to the sea
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const p = [(i + 0.5) * CELL, (j + 0.5) * CELL], { d, t } = polyNearest(p, river);
    const wv = 210 + 190 * t, z = zbed(t);
    if (d < wv) { const k = smoothstep(0, wv, d); const h = H[j * GW + i]; if (h > z) H[j * GW + i] = z + (h - z) * (0.15 + 0.85 * k * k); }
  }
  // a stream from the north-east hills to the river, with its own small valley
  const joinT = 0.6, join = along(river, joinT).p;
  const stream = chaikin([[2700, 60], [2560, 330], [2380, 600], [2180, 820], [1950, 960], join], 3);
  { const z0 = H[Math.floor(stream[0][1] / CELL) * GW + Math.floor(stream[0][0] / CELL)] - 3, z1 = zbed(joinT) + 1.5;
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const p = [(i + 0.5) * CELL, (j + 0.5) * CELL]; if (p[0] < 1500 || p[1] > 1150) continue;
      const { d, t } = polyNearest(p, stream); const wv = 70 + 60 * t; if (d > wv) continue;
      const z = z0 + (z1 - z0) * Math.pow(t, 0.8), k = smoothstep(0, wv, d), h = H[j * GW + i];
      if (h > z) H[j * GW + i] = z + (h - z) * (0.2 + 0.8 * k * k);
    }
    G.tributary = stream; }

  // the town's ground: low and gentle by the mouth
  const mouthT = 0.86, bridge = along(river, mouthT);
  const west = [-bridge.dir[1], bridge.dir[0]][0] < 0 ? [-bridge.dir[1], bridge.dir[0]] : [bridge.dir[1], -bridge.dir[0]];
  const market = add(bridge.p, mul(west, 200)), newTown = add(bridge.p, mul(west, -430));
  G.bridge = bridge.p; G.market = market; G.newTownC = newTown; G.west = west;
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const p = [(i + 0.5) * CELL, (j + 0.5) * CELL], k = 1 - smoothstep(250, 700, Math.min(dist(p, market), dist(p, newTown) + 80));
    const h = H[j * GW + i];
    if (h > 0 && k > 0) H[j * GW + i] = lerp(h, Math.max(3, 4 + h * 0.25), k * 0.75);
  }
  // the sea floor: deeper with distance from the shore (a two-pass chamfer distance)
  const D = new Float32Array(GW * GH);
  for (let k = 0; k < D.length; k++) D[k] = H[k] > 0 ? 0 : 1e9;
  const relax = (k, k2, w) => { if (D[k2] + w < D[k]) D[k] = D[k2] + w; };
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const k = j * GW + i; if (!D[k]) continue; if (i) relax(k, k - 1, 1); if (j) { relax(k, k - GW, 1); if (i) relax(k, k - GW - 1, 1.414); if (i < GW - 1) relax(k, k - GW + 1, 1.414); } }
  for (let j = GH - 1; j >= 0; j--) for (let i = GW - 1; i >= 0; i--) { const k = j * GW + i; if (!D[k]) continue; if (i < GW - 1) relax(k, k + 1, 1); if (j < GH - 1) { relax(k, k + GW, 1); if (i < GW - 1) relax(k, k + GW + 1, 1.414); if (i) relax(k, k + GW - 1, 1.414); } }
  for (let k = 0; k < D.length; k++) {
    D[k] *= CELL;
    if (H[k] <= 0) { const x = ((k % GW) + 0.5) * CELL, y = (((k / GW) | 0) + 0.5) * CELL; H[k] = -Math.min(40, 0.6 + 0.045 * D[k] + 1.6 * smoothstep(0, 120, D[k]) * fbm(n2, x / 300, y / 300, 3)); }
  }
  G.D = D;
  G.H = H;
  const hAt = (x, y) => {
    const fx = x / CELL - 0.5, fy = y / CELL - 0.5, i = Math.max(0, Math.min(GW - 2, Math.floor(fx))), j = Math.max(0, Math.min(GH - 2, Math.floor(fy)));
    const u = Math.max(0, Math.min(1, fx - i)), v = Math.max(0, Math.min(1, fy - j));
    const a = H[j * GW + i], b = H[j * GW + i + 1], c = H[(j + 1) * GW + i], d = H[(j + 1) * GW + i + 1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  G.hAt = hAt;
  const onLand = (p) => hAt(p[0], p[1]) > 0.5;
  const riverD = (p) => polyNearest(p, river);
  const riverHalf = (t) => 3 + 13 * t;
  G.riverHalf = riverHalf;
  G.zbed = zbed;

  // ---- the mill pond, a tributary
  const pond = along(river, 0.3);
  G.pond = { c: pond.p, dir: pond.dir, rx: 95, ry: 46 };


  // ---- forest: a smooth field, kept off the town, the castle's top and the sea
  const castle = (() => { let best = castleHill, bh = -1e9; for (let y = 700; y <= 1050; y += 10) for (let x = 720; x <= 1080; x += 10) { const h = hAt(x, y); if (h > bh) { bh = h; best = [x, y]; } } return best; })();
  G.castle = castle; G.castleH = hAt(castle[0], castle[1]);
  const F = new Float32Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = (i + 0.5) * CELL, y = (j + 0.5) * CELL, h = H[j * GW + i];
    let f = fbm(n2, x / 480 + 40, y / 480 - 7, 4) + 0.0042 * (h - 55);
    f -= 0.9 * (1 - smoothstep(380, 620, Math.min(dist([x, y], market), dist([x, y], newTown))));
    f -= 0.8 * (1 - smoothstep(70, 140, dist([x, y], castle)));
    if (h < 6) f -= 0.5;
    F[j * GW + i] = f - 0.15;
  }
  G.F = F;
  const fAt = (x, y) => F[Math.max(0, Math.min(GH - 1, Math.floor(y / CELL))) * GW + Math.max(0, Math.min(GW - 1, Math.floor(x / CELL)))];
  G.fAt = fAt;

  // ---- roads: least effort over the land (A* on the cells), then smoothed
  const slopeAt = (i, j) => { const h = (a, b) => H[Math.max(0, Math.min(GH - 1, b)) * GW + Math.max(0, Math.min(GW - 1, a))]; return Math.hypot(h(i + 1, j) - h(i - 1, j), h(i, j + 1) - h(i, j - 1)) / (2 * CELL); };
  const riverCell = new Uint8Array(GW * GH);
  for (const p of river) { const i = Math.floor(p[0] / CELL), j = Math.floor(p[1] / CELL); for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < GW && b < GH) riverCell[b * GW + a] = 1; } }
  function route(a, b, opts = {}) {
    const start = [Math.floor(a[0] / CELL), Math.floor(a[1] / CELL)], goal = [Math.floor(b[0] / CELL), Math.floor(b[1] / CELL)];
    const clamp = (v, m) => Math.max(0, Math.min(m - 1, v));
    start[0] = clamp(start[0], GW); start[1] = clamp(start[1], GH); goal[0] = clamp(goal[0], GW); goal[1] = clamp(goal[1], GH);
    const N = GW * GH, g = new Float32Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const heap = []; const push = (k, f) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    const s = start[1] * GW + start[0], gk = goal[1] * GW + goal[0];
    g[s] = 0; push(s, 0);
    const bridges = opts.bridges ?? [];
    while (heap.length) {
      const [, k] = pop(); if (closed[k]) continue; closed[k] = 1; if (k === gk) break;
      const i = k % GW, j = (k / GW) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const a2 = i + di, b2 = j + dj; if (a2 < 0 || b2 < 0 || a2 >= GW || b2 >= GH) continue;
        const k2 = b2 * GW + a2; if (closed[k2]) continue;
        const h2 = H[k2]; if (h2 < 0.8 && !opts.sea) continue;
        let c = Math.hypot(di, dj) * (1 + 140 * slopeAt(a2, b2) ** 2 + (fAt((a2 + 0.5) * CELL, (b2 + 0.5) * CELL) > 0 ? 0.25 : 0));
        if (riverCell[k2] && !bridges.some((bp) => dist(bp, [(a2 + 0.5) * CELL, (b2 + 0.5) * CELL]) < 40)) c += 400;
        const ng = g[k] + c; if (ng < g[k2]) { g[k2] = ng; came[k2] = k; push(k2, ng + Math.hypot(goal[0] - a2, goal[1] - b2) * 0.95); }
      }
    }
    const path = []; let k = gk; while (k !== -1) { path.push([(k % GW + 0.5) * CELL, (((k / GW) | 0) + 0.5) * CELL]); if (k === s) break; k = came[k]; }
    path.reverse();
    return path;
  }
  const simplify = (pl, tol = 6) => { // Douglas-Peucker
    if (pl.length < 3) return pl; let m = 0, at = 0; for (let i = 1; i < pl.length - 1; i++) { const d = segDist(pl[i], pl[0], pl[pl.length - 1]); if (d > m) { m = d; at = i; } }
    if (m < tol) return [pl[0], pl[pl.length - 1]]; const a = simplify(pl.slice(0, at + 1), tol), b = simplify(pl.slice(at), tol); return a.slice(0, -1).concat(b);
  };
  const road = (pts, opts) => { let pl = []; for (let i = 0; i < pts.length - 1; i++) { const seg = route(pts[i], pts[i + 1], opts); pl = pl.concat(i ? seg.slice(1) : seg); } pl[0] = pts[0].slice(); pl[pl.length - 1] = pts[pts.length - 1].slice(); return chaikin(simplify(pl, 7), 3); };

  const R_OLD = 345;
  const westGate = add(market, mul(norm2([-1, -0.25]), R_OLD)), northGate = add(market, mul(norm2([0.1, -1]), R_OLD));
  const lighthouse = (() => { let best = [3320, 2300], by = 0; for (let x = 3150; x <= 3500; x += 10) { for (let y = 1900; y < 2500; y += 5) { if (hAt(x, y) > 1.5 && y > by) { by = y; best = [x, y]; } } } return add(best, [0, -18]); })();
  G.lighthouse = lighthouse;
  const windmill = [700, 1650]; G.windmill = windmill;
  const viewpoint = (() => { let best = neHill, bh = -1e9; for (let y = 350; y <= 800; y += 10) for (let x = 2900; x <= 3450; x += 10) { const h = hAt(x, y); if (h > bh) { bh = h; best = [x, y]; } } return best; })();
  G.viewpoint = viewpoint; G.viewpointH = hAt(viewpoint[0], viewpoint[1]);
  const bridges = [bridge.p];
  G.roads = [];
  const main = road([[-5, 1360], westGate, market, bridge.p, newTown, [2900, 1450], [4005, 1120]], { bridges });
  G.roads.push({ kind: 'main', name: 'High Street', line: main });
  G.roads.push({ kind: 'minor', name: 'Mill Road', line: road([northGate, add(along(river, 0.45).p, mul(west, 160)), along(river, 0.2).p, [1500, -5]], { bridges: [along(river, 0.2).p] }) });
  G.roads.push({ kind: 'minor', name: 'Lighthouse Road', line: road([newTown, add(newTown, [380, 160]), lighthouse], { bridges }) });
  G.roads.push({ kind: 'track', name: '', line: road([westGate, [1000, 1560], windmill], {}) });
  G.roads.push({ kind: 'track', name: '', line: road([add(market, mul(norm2([-0.8, -1]), R_OLD)), [1180, 1100], castle], {}) });
  G.roads.push({ kind: 'track', name: '', line: road([[2900, 1450], viewpoint], {}) });
  const landPoint = (p, min = 3) => { const q = p.slice(); while (hAt(q[0], q[1]) < min && q[1] > 0) q[1] -= 5; return q; };
  G.roads.push({ kind: 'minor', name: '', line: road([windmill, landPoint([260, 1960], 4)], {}) });

  // ---- the old town: a wall round the market, streets out from it and a ring
  const wobble = (a) => 1 + 0.06 * Math.sin(3 * a + 1) + 0.04 * Math.sin(5 * a + 2);
  const westBank = (p) => { const rd = riverD(p); return rd.d > riverHalf(rd.t) + 10 && (sub(p, along(river, rd.t).p)[0] * west[0] + sub(p, along(river, rd.t).p)[1] * west[1]) > 0; };
  const wall = []; for (let k = 0; k <= 96; k++) { const a = (k / 96) * Math.PI * 2; wall.push(add(market, [Math.cos(a) * R_OLD * wobble(a), Math.sin(a) * R_OLD * wobble(a)])); }
  G.wallRing = wall;
  // the wall's runs on the west bank and on land
  const runs = []; let cur = [];
  for (const p of wall) { if (westBank(p) && onLand(p)) cur.push(p); else { if (cur.length > 2) runs.push(cur); cur = []; } }
  if (cur.length > 2) runs.push(cur);
  if (runs.length > 1 && dist(runs[0][0], runs[runs.length - 1][runs[runs.length - 1].length - 1]) < 40) { runs[0] = runs.pop().concat(runs[0]); }
  G.walls = runs;
  G.towers = runs.flatMap((r) => r.filter((_, i) => i % 7 === 3));
  G.oldTown = (p) => dist(p, market) < R_OLD * wobble(Math.atan2(p[1] - market[1], p[0] - market[0])) - 12 && westBank(p) && onLand(p);
  G.streets = [];
  const cut = (pl, keep) => { const out = []; let c = []; for (const p of pl) { if (keep(p)) c.push(p); else { if (c.length > 1) out.push(c); c = []; } } if (c.length > 1) out.push(c); return out; };
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + 0.3 + 0.15 * Math.sin(k * 7.1);
    const pts = []; for (let r = 45; r <= R_OLD + 5; r += 15) { const aa = a + 0.18 * Math.sin(r / 70 + k); pts.push(add(market, [Math.cos(aa) * r, Math.sin(aa) * r])); }
    for (const s of cut(pts, (p) => westBank(p) && onLand(p))) G.streets.push({ kind: 'street', line: chaikin(s, 1), old: true });
  }
  for (const rr of [150, 235]) {
    const pts = []; for (let k = 0; k <= 120; k++) { const a = (k / 120) * Math.PI * 2; pts.push(add(market, [Math.cos(a) * rr * wobble(a + 1), Math.sin(a) * rr * wobble(a + 1)])); }
    for (const s of cut(pts, (p) => westBank(p) && onLand(p))) G.streets.push({ kind: rr === 150 ? 'lane' : 'street', line: s, old: true });
  }
  // the market square
  G.square = Array.from({ length: 7 }, (_, k) => { const a = (k / 7) * Math.PI * 2 + 0.2; return add(market, [Math.cos(a) * 48 * (1 + 0.15 * Math.sin(k * 3)), Math.sin(a) * 40 * (1 + 0.15 * Math.cos(k * 2))]); });

  // ---- the new town: a grid on the east bank
  const th = -0.17, ux = [Math.cos(th), Math.sin(th)], uy = [-Math.sin(th), Math.cos(th)];
  const inNew = (p) => dist(p, newTown) < 390 && !westBank(p) && riverD(p).d > riverHalf(riverD(p).t) + 25 && onLand(p) && hAt(p[0], p[1]) > 1.2;
  G.newTown = inNew;
  for (let i = -5; i <= 5; i++) {
    const a = add(newTown, mul(ux, i * 110)); const pts = []; for (let s = -500; s <= 500; s += 10) pts.push(add(a, mul(uy, s)));
    for (const c of cut(pts, inNew)) G.streets.push({ kind: i % 3 === 0 ? 'street' : 'lane', line: c });
  }
  for (let j = -5; j <= 5; j++) {
    const a = add(newTown, mul(uy, j * 78)); const pts = []; for (let s = -560; s <= 560; s += 10) pts.push(add(a, mul(ux, s)));
    for (const c of cut(pts, inNew)) G.streets.push({ kind: j === 0 ? 'street' : 'lane', line: c });
  }
  // the harbour: a quay along the shore below the old town, jetties, and a breakwater round the basin
  const shoreAt = (x) => { let y = market[1]; while (y < HM && hAt(x, y) > 0) y += 2; return [x, y]; };
  const cq = shoreAt(market[0]);
  G.harbourC = cq;
  G.quay = []; for (let x = cq[0] - 190; x <= cq[0] + 150; x += 6) G.quay.push(add(shoreAt(x), [0, -2]));
  G.jetties = [-120, -50, 20, 90].map((dx) => { const s = shoreAt(cq[0] + dx); return rectPoly(add(s, [0, 22]), [1, 0], 7, 48); });
  G.mole = chaikin([add(cq, [-230, -10]), add(cq, [-245, 70]), add(cq, [-200, 150]), add(cq, [-90, 185]), add(cq, [40, 182]), add(cq, [120, 160])], 3);

  // ---- buildings: lots along both sides of every town street, packed into rows (rectangles may touch, never overlap)
  const halfW = (kind) => (kind === 'main' ? 7 : kind === 'street' ? 5 : kind === 'minor' ? 4.5 : 3.2);
  const lineKinds = [...G.streets.map((s) => ({ line: s.line, kind: s.kind })), ...G.roads.map((r) => ({ line: r.line, kind: r.kind }))].map((l) => {
    const xs = l.line.map((p) => p[0]), ys = l.line.map((p) => p[1]);
    return { ...l, box: [Math.min(...xs) - 40, Math.min(...ys) - 40, Math.max(...xs) + 40, Math.max(...ys) + 40] };
  });
  const clearOfStreets = (pts, pad) => pts.every((p) => lineKinds.every((l) => p[0] < l.box[0] || p[1] < l.box[1] || p[0] > l.box[2] || p[1] > l.box[3] || polyDist(p, l.line) > halfW(l.kind) + pad));
  const buildings = [], hash = new Map();
  const key = (x, y) => `${Math.floor(x / 30)},${Math.floor(y / 30)}`;
  const shrink = (poly, k) => { const c = centroid(poly); return poly.map((p) => add(c, mul(sub(p, c), k))); };
  const overlap = (A, B) => {
    for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], n = [a[1] - b[1], b[0] - a[0]];
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const p of A) { const d = p[0] * n[0] + p[1] * n[1]; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
      for (const p of B) { const d = p[0] * n[0] + p[1] * n[1]; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
      if (a1 <= b0 || b1 <= a0) return false;
    }
    return true;
  };
  const free = (poly) => { const c = centroid(poly), q = shrink(poly, 0.97), i = Math.floor(c[0] / 30), j = Math.floor(c[1] / 30); for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) for (const b of hash.get(`${i + di},${j + dj}`) ?? []) if (overlap(q, b.poly)) return false; return true; };
  const putB = (poly, extra = {}) => { const c = centroid(poly), b = { poly, c, ...extra }; buildings.push(b); const k = key(c[0], c[1]); if (!hash.has(k)) hash.set(k, []); hash.get(k).push(b); return b; };
  // landmarks first
  const church = add(market, [72, -78]);
  G.church = church;
  putB(rectPoly(church, [1, 0], 46, 16), { landmark: 'church' }); putB(rectPoly(add(church, [12, 0]), [1, 0], 12, 34), { landmark: 'church' });
  const hall = add(market, [-8, -64]); G.hall = hall; putB(rectPoly(hall, [1, 0], 34, 18), { landmark: 'hall' });
  { const d = norm2([1, 0.2]); G.castlePoly = rectPoly(castle, d, 74, 58); G.castleTowers = G.castlePoly.slice(); putB(G.castlePoly, { landmark: 'castle' }); }
  putB(rectPoly(add(G.pond.c, mul(west, -G.pond.ry - 18)), G.pond.dir, 16, 11)); // the mill
  const okSite = (poly, c) => !pointInPoly(c, G.square) && poly.every((p) => hAt(p[0], p[1]) > 1.2) && riverD(c).d > riverHalf(riverD(c).t) + 14 && dist(c, G.pond.c) > G.pond.rx + 20;
  for (const l of lineKinds) {
    if (l.kind === 'track') continue;
    const L = lengthOf(l.line);
    if (L < 20) continue;
    for (const side of [1, -1]) {
      let s = 2 + rnd() * 4, lot = 0;
      while (s < L - 4) {
        const here = along(l.line, s / L).p, old = G.oldTown(here), nw = inNew(here), edge = !old && !nw && dist(here, market) < 700 && onLand(here) && hAt(here[0], here[1]) < 30;
        if (!old && !nw && !edge) { s += 8; continue; }
        const fw = old ? 6 + rnd() * 6 : nw ? 7 + rnd() * 4 : 10 + rnd() * 6, dp = old ? 10 + rnd() * 7 : nw ? 12 + rnd() * 3 : 9 + rnd() * 5, set = old ? 0.5 : nw ? 2 : 5 + rnd() * 4;
        const a = along(l.line, (s + fw / 2) / L), nrm = [-a.dir[1] * side, a.dir[0] * side];
        const c = add(a.p, mul(nrm, halfW(l.kind) + set + dp / 2)), poly = rectPoly(c, a.dir, fw, dp);
        lot++;
        const want = old ? 0.97 : nw ? (lot % 9 === 0 ? 0 : 0.95) : 0.35;
        const why = !(rnd() < want) ? 'want' : !okSite(poly, c) ? 'site' : !clearOfStreets(poly.concat([c]), 0.4) ? 'street' : !free(poly) ? 'taken' : '';
        if (!why) putB(poly, { old }); else if (nw) (G.why ??= {})[why] = (G.why[why] ?? 0) + 1;
        s += fw + (old ? rnd() * 0.4 : nw ? 0.1 : 6 + rnd() * 14);
      }
    }
  }
  // courtyard and back buildings in the old town's deep blocks
  for (let k = 0; k < 2500; k++) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * R_OLD, c = add(market, [Math.cos(a) * rr, Math.sin(a) * rr]);
    const w = 6 + rnd() * 7, d = 6 + rnd() * 6, poly = rectPoly(c, norm2([Math.cos(a + 1.57), Math.sin(a + 1.57)]), w, d);
    if (G.oldTown(c) && okSite(poly, c) && clearOfStreets(poly, 1.5) && free(poly)) putB(poly, { old: true, back: true });
  }
  G.buildings = buildings;

  // ---- fields: a patchwork on the open land
  const pts = []; for (let k = 0; k < 2600 && pts.length < 300; k++) { const p = [rnd() * WM, rnd() * HM]; const h = hAt(p[0], p[1]); if (h > 2 && h < 90 && fAt(p[0], p[1]) < -0.03 && dist(p, market) > 520 && dist(p, newTown) > 560) pts.push(p); }
  for (let k = 0; k < 300; k++) pts.push([rnd() * WM, rnd() * HM]);
  const th0 = 0.12, ca = Math.cos(th0), sa = Math.sin(th0), kx = 1.9;
  const fwd = (p) => [(p[0] * ca + p[1] * sa) / kx, -p[0] * sa + p[1] * ca], back = (q) => { const x = q[0] * kx, y = q[1]; return [x * ca - y * sa, x * sa + y * ca]; };
  const corners = [[-60, -60], [WM + 60, -60], [WM + 60, HM + 60], [-60, HM + 60]].map(fwd);
  const bx = [Math.min(...corners.map((c) => c[0])), Math.min(...corners.map((c) => c[1])), Math.max(...corners.map((c) => c[0])), Math.max(...corners.map((c) => c[1]))];
  const vor = d3.Delaunay.from(pts.map(fwd)).voronoi(bx);
  G.fields = [];
  for (let k = 0; k < pts.length; k++) {
    let cell = vor.cellPolygon(k); if (!cell) continue; cell = cell.map(back);
    const c = centroid(cell), h = hAt(c[0], c[1]);
    if (!(h > 2.5 && h < 85 && fAt(c[0], c[1]) < -0.02 && dist(c, market) > 470 && dist(c, newTown) > 540 && riverD(c).d > 40)) continue;
    const shrunk = cell.map((p) => add(c, mul(sub(p, c), 0.94)));
    const meadow = rnd() < 0.3;
    G.fields.push({ poly: shrunk, c, tone: meadow ? 3 : Math.floor(rnd() * 3), angle: th0 + (rnd() < 0.5 ? 0 : Math.PI / 2) + (rnd() - 0.5) * 0.2, rows: !meadow, meadow });
  }

  // ---- trees: scattered through the forest (a recipe: a seed and a spacing), a few on their own
  G.trees = [];
  for (let y = 6; y < HM; y += 17) for (let x = 6 + ((y / 17) % 2) * 8; x < WM; x += 17) {
    const p = [x + (rnd() - 0.5) * 10, y + (rnd() - 0.5) * 10];
    if (fAt(p[0], p[1]) > 0.015 && hAt(p[0], p[1]) > 1 && clearOfStreets([p], 5)) G.trees.push({ p, s: 0.8 + rnd() * 0.5, k: rnd() < 0.3 ? 1 : 0 });
  }
  // ---- names
  const deepest = (x0, x1, y0, y1) => { let best = [x0, y0], bf = -1e9; for (let y = y0; y <= y1; y += 20) for (let x = x0; x <= x1; x += 20) { const f = fAt(x, y); if (f > bf) { bf = f; best = [x, y]; } } return best; };
  G.labels = [
    { text: 'ALDERMOUTH', at: add(market, [-30, -370]), kind: 'town' },
    { text: 'OLD TOWN', at: add(market, [-170, -10]), kind: 'district' },
    { text: 'NEW TOWN', at: add(newTown, [40, -150]), kind: 'district' },
    { text: 'The Narrows', at: [2600, 2330], kind: 'sea' },
    { text: 'Castle Hill', at: add(castle, [0, -72]), kind: 'hill' },
    { text: 'Long Wood', at: deepest(2400, 3900, 200, 1600), kind: 'wood' },
    { text: 'North Fields', at: (() => { const f = G.fields.filter((f) => f.c[0] < 1300 && f.c[1] < 1300); return f.length ? [f.reduce((a, b) => a + b.c[0], 0) / f.length, f.reduce((a, b) => a + b.c[1], 0) / f.length] : [500, 620]; })(), kind: 'fields' },
  ];
  G.mark = { castle, hall, church, windmill, lighthouse, viewpoint, pond: G.pond.c, harbour: add(G.harbourC, [-60, 70]) };
  G.mainLine = main;
  return G;
}
