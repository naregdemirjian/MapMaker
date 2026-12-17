'use strict';
// Small helpers for the city concept pictures (not the app's code).
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hash2(x, y, s = 0) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function perlin(seed) {
  const r = mulberry32(seed), perm = new Uint8Array(512), gx = new Float32Array(256), gy = new Float32Array(256), p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  for (let i = 0; i < 256; i++) { const a = r() * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, X = xi & 255, Y = yi & 255;
    const h00 = perm[perm[X] + Y], h10 = perm[perm[X + 1] + Y], h01 = perm[perm[X] + Y + 1], h11 = perm[perm[X + 1] + Y + 1];
    const n00 = gx[h00] * xf + gy[h00] * yf, n10 = gx[h10] * (xf - 1) + gy[h10] * yf, n01 = gx[h01] * xf + gy[h01] * (yf - 1), n11 = gx[h11] * (xf - 1) + gy[h11] * (yf - 1);
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const a = n00 + u * (n10 - n00), b = n01 + u * (n11 - n01);
    return (a + v * (b - a)) * 1.45;
  };
}
function fbm(n, x, y, oct = 4) { let s = 0, a = 0.5, f = 1, norm = 0; for (let i = 0; i < oct; i++) { s += a * n(x * f + i * 31.7, y * f - i * 17.9); norm += a; a *= 0.5; f *= 2.02; } return s / norm; }
const smoothstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
const norm2 = (a) => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; };
const perp = (a) => [-a[1], a[0]];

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
    const q = closed ? [] : [p[0]], n = closed ? p.length : p.length - 1;
    for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % p.length]; q.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]); }
    if (!closed) q.push(p[p.length - 1]);
    p = q;
  }
  return p;
}
function lengthOf(pl) { let s = 0; for (let i = 1; i < pl.length; i++) s += dist(pl[i - 1], pl[i]); return s; }
function cumLen(pl) { const c = new Float64Array(pl.length); for (let i = 1; i < pl.length; i++) c[i] = c[i - 1] + dist(pl[i - 1], pl[i]); return c; }
/** Point and direction at arc length s, given the cumulative lengths. */
function atLen(pl, cum, s) {
  const L = cum[cum.length - 1]; s = clamp(s, 0, L);
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
  const a = pl[lo], b = pl[hi], d = cum[hi] - cum[lo], t = d ? (s - cum[lo]) / d : 0;
  return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], dir: norm2(sub(b, a)) };
}
function along(pl, t) { const c = cumLen(pl); return atLen(pl, c, t * c[c.length - 1]); }
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  let t = L ? ((px - ax) * dx + (py - ay) * dy) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
function polyDist(p, pl) { let m = Infinity; for (let i = 1; i < pl.length; i++) m = Math.min(m, segDist(p[0], p[1], pl[i - 1][0], pl[i - 1][1], pl[i][0], pl[i][1])); return m; }
function pointInPoly(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
function rotRect(c, len, wid, ang) { const d = [Math.cos(ang), Math.sin(ang)], n = [-d[1], d[0]]; return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [c[0] + d[0] * a * len / 2 + n[0] * b * wid / 2, c[1] + d[1] * a * len / 2 + n[1] * b * wid / 2]); }
function obbCorners(o) { const { c, u, a, b } = o, v = [-u[1], u[0]]; return [[c[0] - u[0] * a - v[0] * b, c[1] - u[1] * a - v[1] * b], [c[0] + u[0] * a - v[0] * b, c[1] + u[1] * a - v[1] * b], [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b], [c[0] - u[0] * a + v[0] * b, c[1] - u[1] * a + v[1] * b]]; }
function obbOverlap(A, B, m) {
  const dx = B.c[0] - A.c[0], dy = B.c[1] - A.c[1];
  const ax = [A.u, [-A.u[1], A.u[0]], B.u, [-B.u[1], B.u[0]]];
  for (const e of ax) {
    const ra = A.a * Math.abs(A.u[0] * e[0] + A.u[1] * e[1]) + A.b * Math.abs(-A.u[1] * e[0] + A.u[0] * e[1]);
    const rb = B.a * Math.abs(B.u[0] * e[0] + B.u[1] * e[1]) + B.b * Math.abs(-B.u[1] * e[0] + B.u[0] * e[1]);
    if (Math.abs(dx * e[0] + dy * e[1]) > ra + rb + m) return false;
  }
  return true;
}
/** Douglas-Peucker. */
function simplify(pl, tol) {
  if (pl.length < 3) return pl;
  const keep = new Uint8Array(pl.length); keep[0] = keep[pl.length - 1] = 1;
  const st = [[0, pl.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let m = -1, mi = -1;
    for (let i = a + 1; i < b; i++) { const d = segDist(pl[i][0], pl[i][1], pl[a][0], pl[a][1], pl[b][0], pl[b][1]); if (d > m) { m = d; mi = i; } }
    if (m > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return pl.filter((_, i) => keep[i]);
}
/** Two-pass chamfer distance (metres) from the cells marked in `mask`. */
function distanceTransform(mask, w, h, cell) {
  const INF = 1e9, D = new Float32Array(w * h), a = cell, b = cell * Math.SQRT2;
  for (let i = 0; i < w * h; i++) D[i] = mask[i] ? 0 : INF;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; let d = D[i]; if (d === 0) continue;
    if (x > 0) d = Math.min(d, D[i - 1] + a);
    if (y > 0) { d = Math.min(d, D[i - w] + a); if (x > 0) d = Math.min(d, D[i - w - 1] + b); if (x < w - 1) d = Math.min(d, D[i - w + 1] + b); }
    D[i] = d;
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x; let d = D[i]; if (d === 0) continue;
    if (x < w - 1) d = Math.min(d, D[i + 1] + a);
    if (y < h - 1) { d = Math.min(d, D[i + w] + a); if (x < w - 1) d = Math.min(d, D[i + w + 1] + b); if (x > 0) d = Math.min(d, D[i + w - 1] + b); }
    D[i] = d;
  }
  return D;
}

// ------------------------------------------------------------------ views and text
function View(x0, y0, w, h, s) { return { x0, y0, w, h, s, P: (p) => [(p[0] - x0) * s, (p[1] - y0) * s], M: (x, y) => [x / s + x0, y / s + y0] }; }
function viewAround(c, wm, w, h) { const s = w / wm; return View(c[0] - w / s / 2, c[1] - h / s / 2, w, h, s); }
function haloText(ctx, text, x, y, font, color, halo, spacing = 0, hw = 3, align = 'center') {
  ctx.font = font; ctx.letterSpacing = spacing + 'px'; ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (halo) { ctx.strokeStyle = halo; ctx.lineWidth = hw; ctx.lineJoin = 'round'; ctx.strokeText(text, x, y); }
  ctx.fillStyle = color; ctx.fillText(text, x, y); ctx.letterSpacing = '0px';
}
/** Text set glyph by glyph along a line of screen points, centred at fraction `at`; flipped to read left to right. */
function textAlong(ctx, text, pts, at, font, color, halo, spacing = 0, dy = 0, hw = 3) {
  if (pts.length < 2) return false;
  if (pts[pts.length - 1][0] < pts[0][0]) { pts = pts.slice().reverse(); at = 1 - at; }
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cum[cum.length - 1];
  ctx.font = font; ctx.letterSpacing = '0px';
  const widths = [...text].map((ch) => ctx.measureText(ch).width + spacing), total = widths.reduce((a, b) => a + b, 0) - spacing;
  if (total > L * 0.95) return false;
  let s = Math.max(0, Math.min(L - total, L * at - total / 2));
  const posAt = (d) => { let i = 1; while (i < cum.length - 1 && cum[i] < d) i++; const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]; };
  const glyphs = [];
  [...text].forEach((ch, i) => {
    const w = widths[i] - spacing, a = posAt(s), b = posAt(Math.min(L, s + Math.max(w, 2))), mid = posAt(s + w / 2);
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    glyphs.push({ ch, x: mid[0] - Math.sin(ang) * dy, y: mid[1] + Math.cos(ang) * dy, ang });
    s += widths[i];
  });
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  for (const pass of halo ? [0, 1] : [1]) for (const g of glyphs) {
    ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.ang);
    if (pass === 0) { ctx.strokeStyle = halo; ctx.lineWidth = hw; ctx.strokeText(g.ch, 0, 0); } else { ctx.fillStyle = color; ctx.fillText(g.ch, 0, 0); }
    ctx.restore();
  }
  return true;
}
