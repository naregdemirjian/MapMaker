'use strict';
/* global SCENES, scene, canvas, el, drawCity, LOOKS, View, viewAround, prepCity, landuseCanvas, Z, ZNAME, WX, WY, d3 */
// The design's pictures (concept art, not the app).

// ------------------------------------------------------------------ small pictures for the mock-ups
const ICO = {
  select: '<path d="M4 2l10 6-4.6 1.3L12 15l-2.1 1-2.5-5.6L4 13z"/>',
  road: '<path d="M4 16.5L7.6 1.5M14 16.5L10.4 1.5M9 4v2M9 8.5v2M9 13v2"/>',
  street: '<path d="M1.5 6h15M1.5 12h15M6 1.5v15M12 1.5v15"/>',
  brush: '<path d="M14.5 2.5l1 1-7.5 8-1.8-.8.8-1.7zM6.2 10.7c-2.2.3-2.7 2.7-4.2 4.8 2.6.3 5.3-.3 5.6-3z"/>',
  lasso: '<path d="M4.5 7.5c-1-3 2.5-5.5 6-5s5.5 3 4.5 5.5-5 4-8 3.2M6 10.7c-2 .8-2.4 2.8-.8 3.6 1.4.7.6 2.2-.6 2.7"/>',
  dice: '<rect x="2.5" y="2.5" width="13" height="13" rx="2.5"/><circle cx="6" cy="6" r=".9"/><circle cx="12" cy="12" r=".9"/><circle cx="9" cy="9" r=".9"/><circle cx="12" cy="6" r=".9"/><circle cx="6" cy="12" r=".9"/>',
  lock: '<rect x="3.5" y="8" width="11" height="8" rx="1.5"/><path d="M6 8V5.5a3 3 0 0 1 6 0V8"/>',
  building: '<path d="M3 16V5l6-3v14M9 16V7h6v9M2 16h14M5 7h2M5 10h2M5 13h2M11 10h2M11 13h2"/>',
  height: '<path d="M9 2v14M5.5 5.5L9 2l3.5 3.5M5.5 12.5L9 16l3.5-3.5"/>',
  zone: '<rect x="2" y="2" width="6" height="6"/><rect x="10" y="2" width="6" height="6"/><rect x="2" y="10" width="6" height="6"/><rect x="10" y="10" width="6" height="6"/>',
  stamp: '<path d="M6.5 2h5v5l3 3v2.5h-11V10l3-3zM3 15.5h12"/>',
  check: '<path d="M9 2l7.5 13.5h-15zM9 7v4.2M9 13.2v.4"/>',
  text: '<path d="M4 4h10M9 4v11"/>',
  hand: '<path d="M6 9V4.2a1.2 1.2 0 0 1 2.4 0V8M8.4 8V3a1.2 1.2 0 0 1 2.4 0v5M10.8 8V4a1.2 1.2 0 0 1 2.4 0v6c0 3.5-2 6-5 6-2.5 0-3.6-1.4-5-4L1.9 9.7a1.1 1.1 0 0 1 1.8-1.2L6 11"/>',
  rail: '<path d="M3 15L15 3M2.5 11.5l4 4M5.5 8.5l4 4M8.5 5.5l4 4M11.5 2.5l4 4"/>',
  clover: '<circle cx="5.5" cy="5.5" r="3"/><circle cx="12.5" cy="12.5" r="3"/><path d="M9 1v16M1 9h16"/>',
  time: '<circle cx="9" cy="9" r="7"/><path d="M9 4.5V9l3 2"/>',
  ground: '<path d="M1.5 14.5l4.5-8 3 4.5 2.5-3.5 5 7z"/>',
  water: '<path d="M1.5 6.5c2-2 3.5-2 5 0s3 2 5 0 3.5-2 5 0M1.5 11.5c2-2 3.5-2 5 0s3 2 5 0 3.5-2 5 0"/>',
  land: '<path d="M3 4.5l5-2 7 2.5-1.5 6.5-6 4-5.5-3.5z"/>',
  star: '<path d="M9 2l2.1 4.5 4.9.6-3.6 3.4.9 4.9L9 13l-4.3 2.4.9-4.9L2 7.1l4.9-.6z"/>',
  picture: '<rect x="2" y="3.5" width="14" height="11" rx="1"/><path d="M2.5 12.5l4-4 3 3 2-2 4 4"/><circle cx="12" cy="7" r="1.2"/>',
  sheet: '<path d="M4 1.5h7l3 3v12H4z"/><path d="M11 1.5v3h3M6.5 8h5M6.5 11h5"/>',
  fill: '<path d="M3 6c1-3 5.5-4 8.5-2.500s4.500 5 3 8-5.500 4.500-8.500 3.500S2 9 3 6z" stroke-dasharray="2.2 1.6"/><path d="M6.300 7h2v2h-2zM9.800 7h2v2h-2zM8 10.400h2v2H8z"/>',
  connect: '<circle cx="3.5" cy="13.5" r="2"/><circle cx="14.5" cy="4.5" r="2"/><path d="M5.2 12.300c3.300-.8 2.800-5.300 7.500-6.800"/>',
  repeat: '<rect x="1.500" y="6.500" width="4" height="5"/><rect x="7" y="6.500" width="4" height="5"/><rect x="12.500" y="6.500" width="4" height="5"/>',
  divide: '<rect x="2" y="2" width="14" height="14"/><path d="M2 8h14M7 8v8M11.500 2v6"/>',
  find: '<circle cx="7.500" cy="7.500" r="5"/><path d="M11.500 11.500l5 5"/>',
  layout: '<circle cx="9" cy="9" r="6.500"/><circle cx="9" cy="9" r="2.500"/><path d="M9 1v5.500M9 11.500V17M1 9h5.500M11.500 9H17"/>',
  skyline: '<path d="M2 16v-6h3v6M6.500 16V4H10v12M11.500 16V7.500h3V16M1 16h16"/>',
  guides: '<path d="M9 1.500v15M1.500 9h15" stroke-dasharray="2 1.600"/><circle cx="9" cy="9" r="5"/>',
};
const ico = (k) => `<svg viewBox="0 0 18 18">${ICO[k]}</svg>`;
const EYE = '<span class="eye"><svg viewBox="0 0 13 9"><path d="M1 4.5C3 1.5 10 1.5 12 4.5 10 7.5 3 7.5 1 4.5z"/><circle cx="6.5" cy="4.5" r="1.5"/></svg></span>';
const fmt = (n) => n.toLocaleString('en-GB');
function lockGlyph(ctx, x, y, col = '#1473e6') {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#fff'; ctx.strokeStyle = col; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(-9, -9, 18, 18, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = col; ctx.fillRect(-4.5, -1, 9, 6.5); ctx.beginPath(); ctx.arc(0, -1.5, 3.2, Math.PI, 0); ctx.lineWidth = 1.7; ctx.stroke(); ctx.restore();
}
function scaleBar(ctx, x, y, s, metres, ink = '#222', bg = 'rgba(255,255,255,0.85)') {
  const w = metres * s; ctx.save(); ctx.fillStyle = bg; ctx.fillRect(x - 8, y - 19, w + 58, 28);
  ctx.fillStyle = ink; ctx.fillRect(x, y, w, 4); ctx.fillStyle = '#fff'; ctx.fillRect(x + w / 4, y + 1, w / 4, 2); ctx.fillRect(x + (3 * w) / 4, y + 1, w / 4, 2);
  ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.strokeRect(x, y, w, 4);
  ctx.font = '600 10.5px Inter'; ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const lab = (m) => (m >= 1000 ? m / 1000 + ' km' : m + ' m');
  ctx.fillText('0', x, y - 5); ctx.textAlign = 'left'; ctx.fillText(lab(metres), x + w - 8, y - 5); ctx.restore();
}
function dashedPoly(ctx, V, poly, col = '#1473e6', fill = 'rgba(20,115,230,0.10)') {
  ctx.save(); ctx.beginPath(); poly.forEach((p, i) => { const [x, y] = V.P(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash([7, 5]); ctx.stroke(); ctx.restore();
}
function chip(parent, text, x, y, dark = false) { const c = el('div', 'mapchip' + (dark ? ' d' : ''), text, parent); c.style.left = x + 'px'; c.style.top = y + 'px'; return c; }
function frameBox(ctx, V, V2, col = '#1473e6') { const [x0, y0] = V.P([V2.x0, V2.y0]), [x1, y1] = V.P([V2.x0 + V2.w / V2.s, V2.y0 + V2.h / V2.s]); ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0); ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0); ctx.restore(); return [x0, y0, x1, y1]; }

// ------------------------------------------------------------------ the ground alone: heights by colour, shading, contours
function groundPrep(C) {
  const P = prepCity(C); if (P.ground) return P.ground;
  const { H, NX5, NY5, G5 } = C, cv = document.createElement('canvas'); cv.width = NX5; cv.height = NY5;
  const cx = cv.getContext('2d'), img = cx.createImageData(NX5, NY5);
  const tint = (h) => { const S = [[0, [214, 228, 196]], [40, [228, 230, 196]], [120, [226, 214, 176]], [250, [210, 188, 150]], [450, [186, 160, 126]]]; if (h <= 0) return S[0][1]; for (let i = 1; i < S.length; i++) if (h <= S[i][0]) { const t = (h - S[i - 1][0]) / (S[i][0] - S[i - 1][0]); return S[i - 1][1].map((c, k) => c + (S[i][1][k] - c) * t); } return S[S.length - 1][1]; };
  for (let k = 0; k < NX5 * NY5; k++) { const c = tint(H[k]); img.data[k * 4] = c[0]; img.data[k * 4 + 1] = c[1]; img.data[k * 4 + 2] = c[2]; img.data[k * 4 + 3] = 255; }
  cx.putImageData(img, 0, 0);
  const gen = d3.contours().size([NX5, NY5]);
  const lines = []; for (let l = 20; l < 480; l += 20) { const mp = gen.thresholds([l])(H)[0]; for (const poly of mp.coordinates) for (const ring of poly) lines.push({ l, pts: ring.map(([x, y]) => [x * G5, y * G5]) }); }
  P.ground = { tint: cv, lines };
  return P.ground;
}
function drawGround(ctx, C, V, opts = {}) {
  const P = prepCity(C), G = groundPrep(C), s = V.s;
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, V.w, V.h); ctx.clip();
  ctx.fillStyle = '#a9cce3'; ctx.fillRect(0, 0, V.w, V.h);
  ctx.beginPath(); for (const poly of C.landPolys) for (const ring of poly) { ring.forEach((p, i) => { const x = (p[0] - V.x0) * s, y = (p[1] - V.y0) * s; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); }
  ctx.save(); ctx.clip('evenodd');
  ctx.imageSmoothingEnabled = true; ctx.drawImage(G.tint, -V.x0 * s - C.G5 * s / 2, -V.y0 * s - C.G5 * s / 2, C.NX5 * C.G5 * s, C.NY5 * C.G5 * s);
  ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.55; ctx.drawImage(P.shade, -V.x0 * s - C.G5 * s / 2, -V.y0 * s - C.G5 * s / 2, C.NX5 * C.G5 * s, C.NY5 * C.G5 * s); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  if (opts.contours !== false) { for (const c of G.lines) { ctx.strokeStyle = c.l % 100 === 0 ? 'rgba(130,95,60,0.55)' : 'rgba(150,115,80,0.28)'; ctx.lineWidth = c.l % 100 === 0 ? 0.9 : 0.5; ctx.beginPath(); c.pts.forEach((p, i) => { const x = (p[0] - V.x0) * s, y = (p[1] - V.y0) * s; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); } }
  ctx.restore();
  ctx.strokeStyle = '#a9cce3'; ctx.lineCap = 'round';
  for (const rv of C.rivers) for (let i = 3; i < rv.line.length; i += 3) { ctx.lineWidth = Math.max(1, rv.w(rv.cum[i]) * s); ctx.beginPath(); ctx.moveTo(...V.P(rv.line[i - 3])); ctx.lineTo(...V.P(rv.line[i])); ctx.stroke(); }
  ctx.restore();
}
/** The plan a user paints: how dense, how old, which pattern; drawn over the ground. */
function drawPlan(ctx, C, V) {
  const P = prepCity(C);
  if (!P.planImg) {
    const n = 240, m = 150, cv = document.createElement('canvas'); cv.width = n; cv.height = m; const cx = cv.getContext('2d'), img = cx.createImageData(n, m);
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * 100, y = (j + 0.5) * 100, k = (j * n + i) * 4; if (C.watAt(x, y) === 1) continue; const z = C.zoneG(x, y);
      if (z === Z.FOREST || z === Z.FARM) continue;
      const d = C.density(x, y), cv2 = C.curvy(x, y);
      const col = d > 0.8 ? [214, 48, 49] : d > 0.45 ? [238, 120, 52] : cv2 > 0.5 ? [242, 196, 70] : [246, 170, 70];
      img.data[k] = col[0]; img.data[k + 1] = col[1]; img.data[k + 2] = col[2]; img.data[k + 3] = Math.round(70 + 120 * Math.min(1, d * 1.3));
      if (z === Z.PARK || z === Z.CEMETERY) { img.data[k] = 70; img.data[k + 1] = 160; img.data[k + 2] = 80; img.data[k + 3] = 150; }
      if (z === Z.INDUSTRY || z === Z.PORT || z === Z.AIRPORT || z === Z.RAIL) { img.data[k] = 130; img.data[k + 1] = 100; img.data[k + 2] = 190; img.data[k + 3] = 150; }
    }
    cx.putImageData(img, 0, 0); P.planImg = cv;
  }
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.globalAlpha = 0.85; ctx.drawImage(P.planImg, -V.x0 * V.s, -V.y0 * V.s, WX * V.s, WY * V.s); ctx.restore();
}

// ------------------------------------------------------------------ a picking aid (not a figure): zones and a 500 m grid
function gridOver(ctx, V, step = 500) { ctx.save(); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.6; ctx.font = '600 10px Inter'; ctx.fillStyle = '#000';
  for (let x = Math.ceil(V.x0 / step) * step; x < V.x0 + V.w / V.s; x += step) { const [X] = V.P([x, 0]); ctx.beginPath(); ctx.moveTo(X, 0); ctx.lineTo(X, V.h); ctx.stroke(); ctx.fillText(x, X + 2, 12); }
  for (let y = Math.ceil(V.y0 / step) * step; y < V.y0 + V.h / V.s; y += step) { const [, Y] = V.P([0, y]); ctx.beginPath(); ctx.moveTo(0, Y); ctx.lineTo(V.w, Y); ctx.stroke(); ctx.fillText(y, 2, Y - 2); } ctx.restore(); }
SCENES.pick = (C) => { const s = scene('pick', '', 1440, 1800); for (const [c, w] of [[[12600, 9700], 3600], [[13200, 8600], 3000]]) { const { ctx } = canvas(1440, 900, s); const V = viewAround(c, w, 1440, 900); drawCity(ctx, C, V, LOOKS.zoning, { labels: true }); gridOver(ctx, V); } };

// ------------------------------------------------------------------ an area made again (the lasso), with what is kept
/** The ground inside a lasso, less the main roads, rail and rivers that are kept: a raster at r metres. */
function areaMask(C, poly, year = 2026, r = 4, keep = ['motorway', 'arterial', 'secondary']) {
  prepCity(C);
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  const x0 = Math.min(...xs) - 20, y0 = Math.min(...ys) - 20, x1 = Math.max(...xs) + 20, y1 = Math.max(...ys) + 20;
  const nx = Math.ceil((x1 - x0) / r), ny = Math.ceil((y1 - y0) / r);
  const cv = document.createElement('canvas'); cv.width = nx; cv.height = ny; const c = cv.getContext('2d', { willReadFrequently: true });
  const path = (pts, close) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (close) c.closePath(); };
  c.setTransform(1 / r, 0, 0, 1 / r, -x0 / r, -y0 / r);
  c.fillStyle = '#fff'; c.beginPath(); for (const pl of C.landPolys) for (const ring of pl) { ring.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); } c.fill('evenodd');
  c.globalCompositeOperation = 'destination-in'; path(poly, true); c.fill();
  c.globalCompositeOperation = 'destination-out'; c.lineCap = 'round'; c.lineJoin = 'round';
  const kept = [];
  for (const rd of C.roads) { if (!keep.includes(rd.cls) || rd.year > year) continue; if (rd.bb[2] < x0 || rd.bb[0] > x1 || rd.bb[3] < y0 || rd.bb[1] > y1) continue; c.lineWidth = rd.w + 6; path(rd.line); c.stroke(); kept.push({ line: rd.line, hw: rd.w / 2 }); }
  for (const rv of C.rivers) for (let i = 3; i < rv.line.length; i += 3) { c.lineWidth = rv.w(rv.cum[i]) + 30; path([rv.line[i - 3], rv.line[i]]); c.stroke(); }
  c.lineWidth = 34; for (const rl of C.rail) { path(rl.line); c.stroke(); }
  c.globalCompositeOperation = 'source-over'; c.setTransform(1, 0, 0, 1, 0, 0);
  const d = c.getImageData(0, 0, nx, ny).data, M = new Uint8Array(nx * ny); for (let k = 0; k < nx * ny; k++) M[k] = d[k * 4 + 3] > 128 ? 1 : 0;
  const inside = (x, y) => { const i = Math.floor((x - x0) / r), j = Math.floor((y - y0) / r); return i >= 0 && j >= 0 && i < nx && j < ny && M[j * nx + i] === 1; };
  let area = 0; for (let k = 0; k < nx * ny; k++) area += M[k]; area *= r * r;
  return { inside, x0, y0, r, nx, ny, canvas: cv, kept, poly, area };
}
/** Streets and buildings made inside a mask: a small version of the city's own rules, for the pictures. */
function miniDistrict(mask, opts) {
  const R = mulberry32(opts.seed), { inside } = mask, h = 8, [d0, d1] = opts.sep, locked = opts.locked ?? [];
  const nearLocked = (x, y, m) => locked.some((o) => obbOverlap({ c: [x, y], u: [1, 0], a: 0.5, b: 0.5 }, o, m));
  const ok = (x, y, m = 6) => inside(x, y) && inside(x + m, y) && inside(x - m, y) && inside(x, y + m) && inside(x, y - m) && !nearLocked(x, y, 10);
  const hash = [new Map(), new Map()], HC = 40;
  const near = (fam, x, y, r) => { const n = Math.ceil(r / HC); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const l = hash[fam].get((Math.floor(x / HC) + a) * 100003 + Math.floor(y / HC) + b); if (!l) continue; for (let q = 0; q < l.length; q += 2) if ((l[q] - x) ** 2 + (l[q + 1] - y) ** 2 < r * r) return true; } return false; };
  const streets = [];
  const trace = (seed, fam) => {
    const sep = fam ? d1 : d0; if (!ok(seed[0], seed[1]) || near(fam, seed[0], seed[1], sep * 0.85)) return null;
    const halves = [];
    for (const sg of [1, -1]) { const pts = []; let p = seed, d = mul(opts.dir(p[0], p[1], fam), sg); for (let i = 0; i < 500; i++) { let dd = opts.dir(p[0], p[1], fam); if (dd[0] * d[0] + dd[1] * d[1] < 0) dd = mul(dd, -1); const np = add(p, mul(dd, h)); if (!inside(np[0], np[1]) || nearLocked(np[0], np[1], 8)) { pts.push(np); break; } if (near(fam, np[0], np[1], sep * 0.5)) break; pts.push(np); p = np; d = dd; } halves.push(pts); }
    const line = [...halves[1].reverse(), seed, ...halves[0]]; if (lengthOf(line) < 50) return null;
    for (const q of line) { const k = Math.floor(q[0] / HC) * 100003 + Math.floor(q[1] / HC); const l = hash[fam].get(k); if (l) l.push(q[0], q[1]); else hash[fam].set(k, [q[0], q[1]]); }
    streets.push({ line, fam }); return line;
  };
  for (const fam of opts.families ?? [0, 1]) {
    const q = [opts.start]; for (let i = 0; i < (opts.seeds ?? 80); i++) q.push([opts.start[0] + (R() - 0.5) * 1600, opts.start[1] + (R() - 0.5) * 1600]);
    let qi = 0; while (qi < q.length && qi < 5000) { const sd = q[qi++]; const line = trace(sd, fam); if (!line) continue; const cum = cumLen(line), L = cum[cum.length - 1], sep = fam ? d1 : d0; for (let s2 = 0; s2 < L; s2 += 40) { const a = atLen(line, cum, s2), n = perp(a.dir); q.push(add(a.p, mul(n, sep)), add(a.p, mul(n, -sep))); } }
  }
  if (opts.closes) for (const st of streets.slice()) { const cum = cumLen(st.line), L = cum[cum.length - 1]; for (let s2 = 50 + R() * 60; s2 < L - 40; s2 += 120 + R() * 90) { const a = atLen(st.line, cum, s2), n = mul(perp(a.dir), R() < 0.5 ? 1 : -1); let e = 0; for (let k = 14; k <= 96; k += 6) { const p = add(a.p, mul(n, k)); if (!ok(p[0], p[1], 4) || streets.some((o) => o !== st && polyDist(p, o.line) < 26)) break; e = k; } if (e >= 50) streets.push({ line: [a.p, add(a.p, mul(n, e))], fam: 2, bulb: true }); } }
  // buildings along both sides of every street, and along the kept roads
  const bld = [], hc = new Map(), key = (c) => Math.floor(c[0] / 50) * 100003 + Math.floor(c[1] / 50);
  const hits = (o, m) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = hc.get((Math.floor(o.c[0] / 50) + a) * 100003 + Math.floor(o.c[1] / 50) + b); if (l) for (const q of l) if (obbOverlap(o, q, m)) return true; } return locked.some((q) => obbOverlap(o, q, m + 4)); };
  const put = (o) => { (hc.get(key(o.c)) ?? hc.set(key(o.c), []).get(key(o.c))).push(o); bld.push(o); };
  const allEdges = streets.map((st) => ({ line: st.line, hw: opts.hw ?? 5.5, fam: st.fam })).concat(mask.kept);
  const edges = allEdges.filter((e) => e.fam === undefined || !opts.frontOn || opts.frontOn.includes(e.fam));
  const segs = []; for (const e of allEdges) for (let i = 1; i < e.line.length; i++) segs.push([e.line[i - 1], e.line[i], e.hw]);
  const clear = (p) => { let m = 1e9; for (const [a, b, hw] of segs) { if ((a[0] - p[0]) ** 2 + (a[1] - p[1]) ** 2 > 90000 && (b[0] - p[0]) ** 2 + (b[1] - p[1]) ** 2 > 90000) continue; m = Math.min(m, segDist(p[0], p[1], a[0], a[1], b[0], b[1]) - hw); } return m; };
  const K = opts.kind, rr = (r) => r[0] + R() * (r[1] - r[0]);
  for (const e of edges) {
    const cum = cumLen(e.line), L = cum[cum.length - 1];
    for (const side of [1, -1]) for (let s2 = 4; s2 < L - 4;) {
      const w = rr(K.w), d = rr(K.d), set = rr(K.set);
      const a = atLen(e.line, cum, s2 + w / 2), n = mul(perp(a.dir), side), o = { c: add(a.p, mul(n, e.hw + set + d / 2)), u: a.dir, a: w / 2, b: d / 2, h: rr(K.h), n, set };
      const cs = obbCorners(o);
      if (cs.concat([o.c]).every((p) => ok(p[0], p[1], 1) && clear(p) > set * 0.7) && !hits(o, rr(K.gap) / 2)) { put(o); s2 += w + rr(K.gap); } else s2 += 3;
    }
  }
  // trees on open ground (towers in a park)
  const trees = [];
  if (opts.trees) for (let i = 0; i < opts.trees; i++) { const p = [mask.x0 + R() * mask.nx * mask.r, mask.y0 + R() * mask.ny * mask.r]; if (!ok(p[0], p[1], 4) || clear(p) < 6) continue; const o = { c: p, u: [1, 0], a: 1, b: 1 }; if (hits(o, 6)) continue; trees.push([p, 3.5 + R() * 3.5]); }
  return { streets, bld, trees };
}
/** Buildings drawn as the Atlas look draws them close in: soft shadows, colour by height, a roof step on towers. */
function paintBuildings(ctx, V, list, look = LOOKS.atlas, edge = true) {
  const s = V.s, path = (b, dx = 0, dy = 0) => { const c = obbCorners(b); ctx.moveTo((c[0][0] - V.x0) * s + dx, (c[0][1] - V.y0) * s + dy); for (let q = 1; q < 4; q++) ctx.lineTo((c[q][0] - V.x0) * s + dx, (c[q][1] - V.y0) * s + dy); ctx.closePath(); };
  ctx.fillStyle = 'rgba(70,60,50,0.26)'; ctx.beginPath();
  for (const b of list) { const k = Math.min(b.h, 400) * 0.16 * s; shadowOf(ctx, V, obbCorners(b), k * 0.75, k, b.h >= 30); }
  ctx.fill('nonzero');
  const b0 = hexRGB(look.bld ?? '#ddd5cb'), tall = hexRGB('#c4b6a6');
  for (const b of list) { const t = clamp((b.h - 12) / 90, 0, 1); ctx.fillStyle = rgb(b0.map((x, i) => Math.round(x + (tall[i] - x) * t))); ctx.beginPath(); path(b); ctx.fill(); }
  if (edge) { ctx.strokeStyle = look.bldEdge ?? '#b9ad9e'; ctx.lineWidth = Math.max(0.5, 0.35 * s); ctx.beginPath(); for (const b of list) path(b); ctx.stroke(); }
  ctx.fillStyle = 'rgba(120,100,80,0.10)'; ctx.beginPath(); for (const b of list) if (b.h > 40) { const c = obbCorners(b).map((p) => add(b.c, mul(sub(p, b.c), 0.6))); ctx.moveTo(...V.P(c[0])); for (let q = 1; q < 4; q++) ctx.lineTo(...V.P(c[q])); ctx.closePath(); } ctx.fill();
}
/** The area made again, drawn over the city: the new ground, streets, trees and buildings, cut to the mask. */
function drawRedo(ctx, V, mask, M, look = LOOKS.atlas, ground = null) {
  const off = document.createElement('canvas'); off.width = Math.round(V.w * DPR); off.height = Math.round(V.h * DPR);
  const o = off.getContext('2d'); o.scale(DPR, DPR); const s = V.s;
  o.fillStyle = ground ?? look.pave; o.fillRect(0, 0, V.w, V.h);
  o.lineCap = 'round'; o.lineJoin = 'round';
  for (const pass of [1, 0]) { const col = look.roads.local[pass] ?? look.roads.local[0]; o.strokeStyle = col; o.fillStyle = col; for (const st of M.streets) { o.lineWidth = Math.max(0.8, 11 * s) + (pass ? Math.max(1, 1.6 * s) * 2 : 0); o.beginPath(); st.line.forEach((p, i) => { const [x, y] = V.P(p); i ? o.lineTo(x, y) : o.moveTo(x, y); }); o.stroke(); if (st.bulb) { const [x, y] = V.P(st.line[1]); o.beginPath(); o.arc(x, y, 12 * s + (pass ? Math.max(1, 1.6 * s) : 0), 0, Math.PI * 2); o.fill(); } } }
  if (M.trees.length && look.tree) { o.fillStyle = look.tree[0]; o.strokeStyle = look.tree[1]; o.lineWidth = 0.7; for (const [p, r] of M.trees) { const [x, y] = V.P(p); o.beginPath(); o.arc(x, y, r * s, 0, Math.PI * 2); o.fill(); o.stroke(); } }
  paintBuildings(o, V, M.bld, look);
  o.globalCompositeOperation = 'destination-in'; o.imageSmoothingEnabled = true;
  o.drawImage(mask.canvas, (mask.x0 - V.x0) * s, (mask.y0 - V.y0) * s, mask.nx * mask.r * s, mask.ny * mask.r * s);
  ctx.drawImage(off, 0, 0, V.w, V.h);
}
/** An outline round the blocks of one zone inside a window, smoothed to look drawn by hand. */
function zoneOutline(C, zone, box, r = 10) {
  const [x0, y0, x1, y1] = box, nx = Math.ceil((x1 - x0) / r), ny = Math.ceil((y1 - y0) / r);
  let v = new Float64Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[j * nx + i] = C.zoneB(x0 + (i + 0.5) * r, y0 + (j + 0.5) * r) === zone ? 1 : 0;
  for (let pass = 0; pass < 2; pass++) { const w = new Float64Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let t = 0, n = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= nx || J >= ny) continue; t += v[J * nx + I]; n++; } w[j * nx + i] = t / n; } v = w; }
  const polys = d3.contours().size([nx, ny]).thresholds([0.35])(v)[0].coordinates;
  let best = null, ba = 0; for (const poly of polys) { const ring = poly[0]; let a = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; a += p[0] * q[1] - q[0] * p[1]; } if (Math.abs(a) > ba) { ba = Math.abs(a); best = ring; } }
  return chaikin(simplify(best.map(([x, y]) => [x0 + x * r, y0 + y * r]), 9), 3, true);
}
const lineDir = (th, noise = 0, wave = 400, seed = 5) => { const N = perlin(seed); return (x, y, fam) => { const t = th + noise * N(x / wave, y / wave) + (fam ? Math.PI / 2 : 0); return [Math.cos(t), Math.sin(t)]; }; };

// ------------------------------------------------------------------ the example area: old rail yards by Central Station, made again
function stationYards(C) {
  if (C._yards) return C._yards;
  const poly = chaikin([[11940, 8930], [12120, 8800], [12380, 8770], [12560, 8700], [12780, 8760], [12990, 8880], [13010, 9080], [12900, 9230], [12950, 9380], [12700, 9500], [12420, 9470], [12200, 9540], [11990, 9440], [11900, 9260], [11960, 9120]], 2, true);
  const mask = areaMask(C, poly, 2026), P = prepCity(C);
  let lockB = null; for (const b of P.all) { if (b.y0 > 2026 || b.y1 <= 2026 || b.reach || !mask.inside(b.c[0], b.c[1])) continue; if (!lockB || b.a * b.b > lockB.a * lockB.b) lockB = b; }
  const c = centroidOf(poly), d0 = C.dirAt(c[0], c[1], 0), th = Math.atan2(d0[1], d0[0]);
  const A = LOOKS.atlas.zone;
  const V = [
    { key: 'A', name: 'Blocks round courtyards', opts: { seed: 11, dir: lineDir(th, 0.04, 500, 3), sep: [92, 150], kind: { w: [14, 30], d: [12, 16], set: [0, 1], gap: [0, 0], h: [18, 34] } }, ground: A.MIXED },
    { key: 'B', name: 'Towers in a park', opts: { seed: 12, dir: lineDir(th + 0.3, 0.1, 600, 4), sep: [230, 270], kind: { w: [32, 50], d: [28, 42], set: [16, 28], gap: [34, 60], h: [90, 260] }, trees: 5200 }, ground: A.PARK },
    { key: 'C', name: 'Curving streets, terraces', opts: { seed: 13, dir: lineDir(th, 0.9, 260, 6), sep: [110, 190], closes: true, kind: { w: [6, 8], d: [9, 12], set: [3, 5], gap: [0, 0.4], h: [8, 12] } }, ground: A.ROW },
  ];
  for (const v of V) v.M = miniDistrict(mask, { ...v.opts, start: c, locked: [lockB] });
  C._yards = { poly, mask, lockB, c, variants: V };
  return C._yards;
}
function drawYards(ctx, C, V, Y, vi, opts = {}) {
  const v = Y.variants[vi];
  drawRedo(ctx, V, Y.mask, v.M, LOOKS.atlas, v.ground);
  paintBuildings(ctx, V, [Y.lockB]);
  if (opts.outline !== false) dashedPoly(ctx, V, Y.poly, '#1473e6', null);
  if (opts.lock !== false) { const [x, y] = V.P(Y.lockB.c); lockGlyph(ctx, x, y); }
}

// ------------------------------------------------------------------ figure 1: the city page of Map Studio, the building tools on the left
const RAIL = [
  ['', [['select', 'Select', 0]]],
  ['Build', [['ground', 'Ground', 1], ['water', 'Water', 1], ['land', 'Land', 1], ['road', 'Roads', 1], ['building', 'Buildings', 1], ['star', 'Symbols', 1], ['text', 'Names', 1], ['picture', 'Pictures', 0], ['sheet', 'Sheet', 0]]],
  ['Make', [['layout', 'Layout', 0], ['fill', 'Fill', 0], ['connect', 'Connect', 0], ['repeat', 'Repeat', 0], ['divide', 'Divide', 0], ['skyline', 'Skyline', 0]]],
  ['', [['guides', 'Guides', 0], ['find', 'Find', 0]]],
];
/** The left column of building tools: every tool with its name; a dot where the map has something of it. */
function toolRail(parent, on) {
  const rail = el('div', 'rail', null, parent);
  for (const [label, items] of RAIL) {
    if (label) el('div', 'lbl', label, rail); else if (rail.children.length) el('div', 'gap', null, rail);
    for (const [k, name, done] of items) el('div', 'it' + (name === on ? ' on' : ''), `${ico(k)}<span>${name}</span>${done ? '<i></i>' : ''}`, rail);
  }
  return rail;
}
SCENES.f1 = (C) => {
  const s = scene('f1', '', 1440, 900), app = el('div', 'app left', null, s), YEAR = 2050, Y = stationYards(C), P = prepCity(C);
  el('div', 'menubar', '<b>Map Maker</b><span>File</span><span>Edit</span><span>View</span><span>Map</span><span>City</span><span>History</span><span>Window</span><span>Help</span><span class="r">Halvern · saved</span>', app);
  el('div', 'tabsbar', `<span class="tab on">Map Studio</span><span class="tab">History</span><span class="tab">Timeline</span><span class="tab">Looks</span><span class="tab">Presentation</span><span class="sel" style="margin-left:10px;min-width:150px">Halvern · city map</span>
    <span style="margin-left:auto;color:#a0a0a0;font-size:12px">Look</span><span class="sel" style="margin-left:6px;min-width:84px">Atlas</span><span class="inp" style="margin-left:10px"><span style="color:#808080">Search... (Ctrl+F)</span>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span><span class="btn" style="margin-left:8px">Undo</span><span class="btn ghost" style="color:#777">Redo</span><span class="btn accent" style="margin-left:10px">Send to…</span>`, app);
  const main = el('div', 'main left', null, app);
  toolRail(main, 'Fill');
  // the chosen tool's own panel, beside the tools: what goes here, its numbers, what is kept, try another
  const tp = el('div', 'panel', null, main), v = Y.variants[1];
  el('div', 'ptabs', '<span class="ptab on">Fill</span><span class="ptab">Your library</span>', tp);
  el('div', null, `<div style="padding:9px 10px 7px;display:flex;gap:6px"><span class="btn on" style="flex:1;justify-content:center">Draw round an area</span><span class="btn" style="flex:1;justify-content:center">Like there…</span></div>`, tp);
  const vs = el('div', 'sect', '<h4>WHAT GOES HERE · YOURS FIRST</h4>', tp); const vr = el('div', null, null, vs); vr.style.cssText = 'display:flex;gap:5px;padding:2px 8px 4px';
  const bbm = Y.poly, xs = bbm.map((p) => p[0]), ys = bbm.map((p) => p[1]), cx0 = (Math.min(...xs) + Math.max(...xs)) / 2, cy0 = (Math.min(...ys) + Math.max(...ys)) / 2, span = Math.max(...xs) - Math.min(...xs) + 120;
  Y.variants.forEach((vv, i) => { const box = el('div', null, null, vr); box.style.cssText = `border:2px solid ${i === 1 ? '#1473e6' : '#3a3a3a'};background:#151515`; const t = canvas(63, 56, box); const Vt = viewAround([cx0, cy0], span, 63, 56); drawCity(t.ctx, C, Vt, LOOKS.atlas, { year: YEAR, labels: false }); drawYards(t.ctx, C, Vt, Y, i, { lock: false }); el('div', null, `<span style="font-size:10px;color:${i === 1 ? '#fff' : '#a8a8a8'};padding:2px 3px;display:block;white-space:nowrap;overflow:hidden">${['Blocks', 'Towers in…', 'Curving'][i]}</span>`, box); });
  el('div', 'note', '3 of yours fit here · <span class="link">All 26…</span>', vs);
  el('div', 'sect', `<h4>ITS NUMBERS · YOURS TO CHANGE</h4><div class="fld">Streets<span><span class="inp">230</span> to <span class="inp">270</span> m</span></div><div class="fld">Buildings<span class="sel">Tower</span></div><div class="fld">Height<span><span class="inp">90</span> to <span class="inp">260</span> m</span></div><div class="fld">Open ground<span class="sel">Trees</span></div><div class="note" style="padding-top:5px"><span class="link">Save as my template…</span></div>`, tp);
  el('div', 'sect', `<h4>KEEP WHAT IS THERE</h4><div style="padding:1px 9px 8px;display:grid;gap:5px"><span class="chk"><i>✓</i>Roads and rail</span><span class="chk"><i>✓</i>Locked (1)</span><span class="chk"><i>✓</i>Drawn by hand</span></div>`, tp);
  el('div', null, `<div style="padding:4px 10px 0;display:flex;align-items:center;gap:6px"><span class="btn" style="flex:1;justify-content:center">${ico('dice').replace('<svg', '<svg style="width:14px;height:14px;stroke:#e0e0e0;fill:none;stroke-width:1.5"')} Try another</span><span style="color:#a0a0a0">2 of 3</span><span class="btn">◀</span><span class="btn">▶</span></div>
    <div style="padding:7px 10px 0;display:flex;gap:6px"><span class="btn accent" style="flex:1;justify-content:center">Keep this</span><span class="btn ghost" style="flex:1;justify-content:center">Cancel</span></div>`, tp);
  el('div', 'note', 'Space: another version. Enter: keep. Esc: nothing changed. Each version keeps its number, so any comes back.', tp).style.paddingTop = '9px';
  // the map
  const mw = el('div', 'mapwrap', null, main); el('div', 'ptabs', '<span class="ptab on">Map</span><span class="ptab">3D view</span>', mw);
  const W = 1440 - 70 - 248 - 292, Hh = 900 - 24 - 32 - 46 - 22 - 22;
  const { ctx } = canvas(W, Hh, mw), V = viewAround([12330, 9100], 2100, W, Hh);
  drawCity(ctx, C, V, LOOKS.atlas, { year: YEAR, districts: false });
  drawYards(ctx, C, V, Y, 1);
  { const st = P.all.find((b) => b.k === 'station'); const [x, y] = V.P(st.c); lockGlyph(ctx, x + 30, y - 4); }
  scaleBar(ctx, 18, Hh - 22, V.s, 500);
  const bb = Y.poly.map((p) => V.P(p)), by = Math.min(...bb.map((p) => p[1])), by1 = Math.max(...bb.map((p) => p[1]));
  const nB = v.M.bld.length, nS = v.M.streets.length;
  const tip = el('div', 'float', `<b>Station Yards</b> <span class="m">· ${(Y.mask.area / 1e6).toFixed(2)} km² · filled with your recipe</span><br>Towers in a park <span class="m">· ${nB} buildings · ${nS} streets</span><br><span class="m">Kept: 4 main roads, the rail, 1 locked building</span>`, mw);
  const lx = Math.min(...bb.map((p) => p[0])); tip.style.left = Math.round(lx - 40) + 'px'; tip.style.top = Math.round(by + 22 - 66) + 'px';
  const bar = el('div', 'float', `<span class="m">2 of 3</span> &nbsp;<b>Space</b> <span class="m">another</span> &nbsp;<b>Enter</b> <span class="m">keep</span> &nbsp;<b>Esc</b> <span class="m">cancel</span>`, mw);
  bar.style.left = Math.round((Math.min(...bb.map((p) => p[0])) + Math.max(...bb.map((p) => p[0]))) / 2 - 118) + 'px'; bar.style.top = Math.round(by1 + 22 + 10) + 'px';
  // the right side: the chosen thing, then the layers by kind
  const right = el('div', 'panel right', null, main);
  el('div', 'ptabs', '<span class="ptab on">Properties</span><span class="ptab">Look</span>', right);
  el('div', null, '<div style="padding:9px 10px 2px;font:600 15px Inter;display:flex;align-items:center;gap:8px"><span class="sw" style="background:#cbe2b0;width:14px;height:14px"></span>Station Yards<span class="btn" style="margin-left:auto;font-size:11px">Area</span></div>', right);
  el('div', 'sect', `<h4>IN TIME</h4><div class="fld">Was<span style="color:#a8a8a8">Rail yards, 1872–2031</span></div><div class="fld" style="padding-bottom:7px">Built<span><span class="inp">2031</span> to <span class="inp">2046</span> <span style="color:#a8a8a8">in stages</span></span></div>`, right);
  const railEnds = v.M.streets.filter((st) => [st.line[0], st.line[st.line.length - 1]].some((p) => C.rail.some((rl) => polyDist(p, rl.line) < 30))).length;
  const tall = v.M.bld.filter((b) => b.h > 200).length;
  el('div', 'sect', `<h4>FIND · ASKED BY YOU</h4><div class="note" style="color:#c8c8c8;padding-top:2px">Streets that end at the rail: ${railEnds} · <span class="link">Show</span><br>Buildings over 200 m: ${tall} · <span class="link">Show</span><br><span style="color:#8f8f8f">The app never warns by itself.</span></div>`, right);
  // layers with the city's own counts (2026)
  el('div', 'ptabs', '<span class="ptab on">Layers</span><span class="ptab">Maps</span>', right).style.cssText = 'border-top:1px solid #3a3a3a;margin-top:3px';
  const now = P.all.filter((b) => b.y0 <= 2026 && b.y1 > 2026 && !b.reach && b.k !== 'park');
  const kinds = { Houses: ['house'], 'Rows of houses': ['row'], 'Blocks and flats': ['block'], Towers: ['tower'], 'Sheds and big stores': ['shed', 'box'], 'Stations, stadium, campus': ['station', 'stadium', 'civic', 'terminal'] };
  const cnt = (ks) => fmt(now.filter((b) => ks.includes(b.k)).length);
  const kmOf = (cls) => fmt(Math.round(C.roads.filter((r) => cls.includes(r.cls) && r.year <= 2026).reduce((t, r) => t + lengthOf(r.line), 0) / 1000));
  const grp = (name, k, open) => el('div', 'grp', `<span class="c">${open ? '▾' : '▸'}</span>${EYE}${name}<span class="k">${k}</span>`, right);
  const row = (name, k, col, sel) => el('div', 'row' + (sel ? ' sel2' : ''), `${EYE}<span class="sw" style="background:${col};border:1px solid #555"></span>${name}<span class="k">${k}</span>`, right);
  const newKind = () => el('div', 'row', '<span style="color:#5ea3f0;padding-left:21px">+ New kind…</span>', right);
  grp('Names', '412', 0); grp('Symbols', '6', 0);
  grp('Buildings', fmt(now.length), 1); for (const [n, ks] of Object.entries(kinds)) row(n, cnt(ks), '#d8cfc4'); newKind();
  grp('Roads and rail', kmOf(['motorway', 'arterial', 'secondary', 'local', 'close', 'bulb']) + ' km', 1);
  row('Motorways', kmOf(['motorway']) + ' km', '#f2a35c'); row('Main roads', kmOf(['arterial']) + ' km', '#fde6a6'); row('Roads', kmOf(['secondary']) + ' km', '#ffffff'); row('Streets and closes', kmOf(['local', 'close', 'bulb']) + ' km', '#ffffff'); row('Rail and metro', (C.rail.length + C.metro.length) + ' lines', '#615c58'); newKind();
  grp('Lots and blocks', fmt(C.blocks.length) + ' blocks', 0);
  grp('Areas', '24', 1); row('Station Quarter', 'filled', '#eee4d9'); row('Station Yards', 'filling · 2031', '#cbe2b0', true); row('The Point', 'by hand', '#ebe1d8');
  grp('Painted numbers', '3', 0); grp('Ground and water', '', 0);
  // time and status
  const time = el('div', 'time', null, app);
  el('div', 'bar', `<span class="ptab on" style="padding:2px 8px">Timeline</span><span class="btn">▶ Play</span><span class="inp">${YEAR}</span><span style="color:#a0a0a0">Everything has a year built and a year gone: the city grows, changes and is rebuilt as you play.</span>`, time);
  const tl = el('div', null, null, time); tl.style.cssText = 'position:relative;margin:0 9px;border-top:1px solid #333;background:linear-gradient(90deg,#232323,#262626)';
  const X = (y) => 40 + ((y - 1850) / 250) * 1330;
  tl.innerHTML = [1850, 1875, 1900, 1925, 1950, 1975, 2000, 2025, 2050, 2075, 2100].map((y) => `<span style="position:absolute;left:${X(y)}px;top:0;height:4px;width:1px;background:#555"></span><span style="position:absolute;left:${X(y) + 4}px;top:1px;color:#808080;font-size:10px">${y}</span>`).join('') +
    [[1888, 'Station'], [1932, 'Metro'], [1964, 'Motorways'], [1998, 'Stadium'], [2031, 'Yards']].map(([y, t]) => `<span style="position:absolute;left:${X(y) - 3}px;top:14px;width:6px;height:6px;border-radius:50%;background:#5ea3f0"></span><span style="position:absolute;left:${X(y) + 6}px;top:10px;color:#9ab;font-size:10px">${t}</span>`).join('') +
    `<span style="position:absolute;left:${X(YEAR)}px;top:0;bottom:0;width:2px;background:#ff5a4f"></span>`;
  el('div', 'status', '<b>Fill (F)</b> · Draw round an area and choose what goes there: one of your recipes, a template of a real city part, or “like there”. Roads, rail, locked things and anything drawn by hand stay.', app);
};

// ------------------------------------------------------------------ helpers for the levels
const PLAIN = { ...LOOKS.atlas, title: 'Plain', pave: LOOKS.atlas.land, zone: Object.fromEntries(Object.keys(Z).map((k) => [k, k === 'FOREST' ? '#bdd59f' : k === 'FARM' ? '#ebe8d3' : '#f1ede4'])) };
const LOTS = { ...LOOKS.atlas, title: 'Lots', pave: '#ffffff', land: '#ffffff', shade: 0, zone: Object.fromEntries(Object.entries(LOOKS.zoning.zone).map(([k, v]) => [k, '#' + hexRGB(v).map((c) => Math.round(c + (255 - c) * 0.72).toString(16).padStart(2, '0')).join('')])), roads: Object.fromEntries(Object.keys(LOOKS.atlas.roads).map((k) => [k, ['#ffffff', '#b9b0a4']])), tree: null };
function drawMainRoads(ctx, C, V, year = 2026, look = LOOKS.atlas, kk = 50) {
  const s = V.s, R = look.roads, by = (c) => C.roads.filter((r) => r.cls === c && r.year <= year);
  const pass = (list, col, w) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; for (const r of list) { ctx.beginPath(); linePath(ctx, V, r.line); ctx.stroke(); } };
  const k = Math.max(1, s * kk);
  pass(by('secondary'), '#cdb98f', 0.7 * k); pass(by('arterial'), R.arterial[1], 1.9 * k); pass(by('arterial'), R.arterial[0], 1.2 * k); pass(by('motorway'), R.motorway[1], 3.2 * k); pass(by('motorway'), R.motorway[0], 2.2 * k);
}
const ZLABEL = { CBD: 'Centre: offices and towers', SUBCENTRE: 'Town centre', MIXED: 'Shops and flats', ROW: 'Rows of houses', ESTATE: 'Estate', SUBURB: 'Houses and gardens', NEWTOWER: 'New towers', INDUSTRY: 'Industry and yards', PORT: 'Port', AIRPORT: 'Airport', PARK: 'Park', CIVIC: 'Campus', CEMETERY: 'Cemetery', FOREST: 'Woods', FARM: 'Fields', RAIL: 'Rail yards', FUTURE: 'New land' };
/** The districts as the plan gives them: areas of one kind, before any street. */
function drawDistricts(ctx, C, V, look = LOOKS.zoning, labels = true, beforeLabels = null) {
  const r = 10, nx = Math.ceil(V.w / V.s / r), ny = Math.ceil(V.h / V.s / r);
  const cv = document.createElement('canvas'); cv.width = nx; cv.height = ny; const c = cv.getContext('2d'), img = c.createImageData(nx, ny), zs = new Int8Array(nx * ny);
  const colOf = Array.from({ length: ZN }, (_, z) => hexRGB(look.zone[ZNAME[z]] ?? look.land)), sea = hexRGB(look.sea);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = V.x0 + (i + 0.5) * r, y = V.y0 + (j + 0.5) * r, k = j * nx + i; let z; if (C.watAt(x, y)) z = -1; else { z = C.zoneB(x, y); if (z < 0) z = C.zoneG(x, y); } zs[k] = z; const col = z < 0 ? sea : colOf[z]; img.data[k * 4] = col[0]; img.data[k * 4 + 1] = col[1]; img.data[k * 4 + 2] = col[2]; img.data[k * 4 + 3] = 255; }
  c.putImageData(img, 0, 0); ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(cv, 0, 0, nx * r * V.s, ny * r * V.s); ctx.restore();
  // the river as drawn
  ctx.strokeStyle = look.river; ctx.lineCap = 'round'; for (const rv of C.rivers) for (let i = 2; i < rv.line.length; i += 2) { ctx.lineWidth = Math.max(1, rv.w(rv.cum[i]) * V.s); ctx.beginPath(); ctx.moveTo(...V.P(rv.line[i - 2])); ctx.lineTo(...V.P(rv.line[i])); ctx.stroke(); }
  drawMainRoads(ctx, C, V, 2026, { roads: { arterial: ['#ffffff', 'rgba(0,0,0,0.25)'], motorway: ['#ffffff', 'rgba(0,0,0,0.35)'] } }, 13);
  if (beforeLabels) beforeLabels();
  if (!labels) return;
  // a name in the widest part of each district
  const g = 30, gx = Math.ceil(V.w / V.s / g), gy = Math.ceil(V.h / V.s / g), zg = new Int8Array(gx * gy);
  for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) { const ii = Math.min(nx - 1, Math.floor(((i + 0.5) * g) / r)), jj = Math.min(ny - 1, Math.floor(((j + 0.5) * g) / r)); zg[j * gx + i] = zs[jj * nx + ii]; }
  const seen = new Set(zg), boxes = [];
  for (const z of seen) { if (z < 0) continue; const D = new Float32Array(gx * gy).fill(1e9), q = []; for (let k = 0; k < gx * gy; k++) { const i = k % gx, j = (k / gx) | 0; if (zg[k] !== z || i === 0 || j === 0 || i === gx - 1 || j === gy - 1) { D[k] = 0; q.push(k); } }
    for (let h = 0; h < q.length; h++) { const k = q[h], i = k % gx, j = (k / gx) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= gx || J >= gy) continue; const m = J * gx + I; if (D[m] > D[k] + 1) { D[m] = D[k] + 1; q.push(m); } } }
    let best = -1, bd = 0; for (let k = 0; k < gx * gy; k++) if (zg[k] === z && D[k] > bd) { bd = D[k]; best = k; }
    if (bd < 3) continue; const p = [V.x0 + ((best % gx) + 0.5) * g, V.y0 + (((best / gx) | 0) + 0.5) * g], [X, Y] = V.P(p);
    const t = ZLABEL[ZNAME[z]] ?? ZNAME[z]; ctx.font = '600 11px Inter'; const w = ctx.measureText(t).width; const bx = [X - w / 2 - 4, Y - 8, X + w / 2 + 4, Y + 8]; if (bx[0] < 4 || bx[2] > V.w - 4 || bx[1] < 4 || bx[3] > V.h - 4) continue; if (boxes.some((o) => bx[0] < o[2] && bx[2] > o[0] && bx[1] < o[3] && bx[3] > o[1])) continue; boxes.push(bx);
    haloText(ctx, t, X, Y, '600 11px Inter', '#2a2320', 'rgba(255,255,255,0.85)', 0, 3);
  }
}
/** Lot lines: between neighbouring buildings of the same block (a Voronoi of the buildings), cut away from the streets. */
function drawLots(ctx, C, V, year = 2026, col = '#8f8272') {
  const P = prepCity(C), pad = 120, x1 = V.x0 + V.w / V.s, y1 = V.y0 + V.h / V.s;
  const B = P.all.filter((b) => !b.reach && b.k !== 'park' && b.y0 <= year && b.y1 > year && b.c[0] > V.x0 - pad && b.c[0] < x1 + pad && b.c[1] > V.y0 - pad && b.c[1] < y1 + pad);
  const blk = (p) => { const i = Math.floor(p[0] / C.R10), j = Math.floor(p[1] / C.R10); return i < 0 || j < 0 || i >= C.NX || j >= C.NY ? -1 : C.BLK[j * C.NX + i]; };
  const ids = B.map((b) => blk(b.c)), D = d3.Delaunay.from(B.map((b) => b.c)), Vo = D.voronoi([V.x0 - pad, V.y0 - pad, x1 + pad, y1 + pad]), cc = Vo.circumcenters;
  const off = document.createElement('canvas'); off.width = Math.round(V.w * DPR); off.height = Math.round(V.h * DPR); const o = off.getContext('2d'); o.scale(DPR, DPR);
  o.strokeStyle = col; o.lineWidth = 0.7; o.beginPath();
  const { triangles: T, halfedges: HE } = D;
  for (let e = 0; e < HE.length; e++) { const f = HE[e]; if (f < e) continue; const a = T[e], b = T[e % 3 === 2 ? e - 2 : e + 1]; if (ids[a] < 0 || ids[a] !== ids[b]) continue; const t1 = Math.floor(e / 3), t2 = Math.floor(f / 3); const p = [cc[2 * t1], cc[2 * t1 + 1]], q = [cc[2 * t2], cc[2 * t2 + 1]]; if (dist(p, q) > 260) continue; o.moveTo(...V.P(p)); o.lineTo(...V.P(q)); }
  o.stroke();
  o.globalCompositeOperation = 'destination-out'; o.lineCap = 'round'; o.lineJoin = 'round';
  for (const rd of C.roads) { if (rd.year > year || !inBox(V, rd.bb, 60)) continue; o.lineWidth = (rd.w + 5) * V.s; o.beginPath(); linePath(o, V, rd.line); o.stroke(); }
  o.lineWidth = 30 * V.s; for (const rl of C.rail) { o.beginPath(); linePath(o, V, rl.line); o.stroke(); }
  ctx.drawImage(off, 0, 0, V.w, V.h);
  return { B, ids };
}

/** The street block drawn round a point: land less roads, rail and water, filled from the point (2 m). */
function blockAt(C, p, year = 2026, half = 300, r = 2) {
  prepCity(C); const n = Math.round((2 * half) / r), x0 = p[0] - half, y0 = p[1] - half;
  const cv = document.createElement('canvas'); cv.width = n; cv.height = n; const c = cv.getContext('2d', { willReadFrequently: true });
  c.setTransform(1 / r, 0, 0, 1 / r, -x0 / r, -y0 / r); c.fillStyle = '#fff'; c.beginPath(); for (const pl of C.landPolys) for (const ring of pl) { ring.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); } c.fill('evenodd');
  c.strokeStyle = '#000'; c.lineCap = 'round'; c.lineJoin = 'round';
  for (const rd of C.roads) { if (rd.year > year || rd.bb[2] < x0 || rd.bb[0] > x0 + 2 * half || rd.bb[3] < y0 || rd.bb[1] > y0 + 2 * half) continue; c.lineWidth = rd.w + 2; c.beginPath(); rd.line.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
  c.lineWidth = 20; for (const rl of C.rail) { c.beginPath(); rl.line.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
  c.setTransform(1, 0, 0, 1, 0, 0);
  const d = c.getImageData(0, 0, n, n).data, M = new Float64Array(n * n), st = [Math.floor(n / 2) * n + Math.floor(n / 2)]; if (d[st[0] * 4] < 128) return null;
  M[st[0]] = 1; let cnt = 0; while (st.length) { const k = st.pop(); cnt++; const x = k % n, y = (k / n) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; const q = Y * n + X; if (!M[q] && d[q * 4] >= 128) { M[q] = 1; st.push(q); } } }
  const polys = d3.contours().size([n, n]).thresholds([0.5])(M)[0].coordinates; let best = null, ba = 0; for (const poly of polys) { const ring = poly[0]; if (ring.length > ba) { ba = ring.length; best = ring; } }
  const poly = chaikin(simplify(best.map(([x, y]) => [x0 + x * r, y0 + y * r]), 2), 2, true);
  return { poly, area: cnt * r * r };
}

// ------------------------------------------------------------------ figure 2: how a city is made
function levelsBar(parent) {
  const L = [['You', 'the ground'], ['You', 'paint your recipes'], ['You', 'the big lines'], ['The app', 'streets'], ['The app', 'lots'], ['The app', 'buildings'], ['You', 'change anything, any time']];
  const bar = el('div', null, null, parent); bar.style.cssText = 'display:flex;align-items:center;gap:6px;margin:2px 0 16px;flex-wrap:wrap';
  L.forEach(([who, n], i) => { const c = el('span', null, `<b style="display:inline-block;padding:1px 8px;border-radius:9px;background:${who === 'You' ? '#b7791f' : '#1473e6'};color:#fff;font-size:11px;margin-right:6px">${who}</b>${n}`, bar); c.style.cssText = 'display:inline-flex;align-items:center;font:600 13px Inter;color:#2b2622;background:#fff;border:1px solid #ddd8d0;padding:4px 10px 4px 5px;border-radius:14px'; if (i < L.length - 1) el('span', null, '→', bar).style.cssText = 'color:#a39a90;font-size:14px'; });
}
SCENES.f2 = (C) => {
  const s = scene('f2', 'fig', 1440);
  el('h2', null, 'How a city is made: you block it out, the app fills it in', s);
  el('div', 'sub', 'No fixed order: start anywhere, change anything at any time. The app fills only what you outline, in the manner you chose, and keeps what you locked or drew yourself.', s);
  levelsBar(s);
  const g = el('div', 'grid3', null, s), W = 448, H = 280;
  const panel = (num, title, text, draw) => { const card = el('div', 'card', null, g); card.style.position = 'relative'; const { ctx } = canvas(W, H, card); draw(ctx); el('div', 'panelcap', `<div class="h"><span class="num" style="${num.length > 1 ? 'width:auto;padding:0 7px;border-radius:11px' : ''}">${num}</span>${title}</div><div class="cap">${text}</div>`, card); return ctx; };
  const Vw = View(0, 0, W, H, W / 24000);
  panel('1', 'Ground and water', '<b>You</b> sculpt hills, coast, rivers and lakes, or bring in a height picture. <span class="appdoes">24 × 15 km here.</span>', (ctx) => { drawGround(ctx, C, Vw); chip(ctx.canvas.parentNode, '24 km', 10, 10); });
  panel('2', 'Paint your recipes', '<b>You</b> paint where each of your recipes goes, in broad strokes. A recipe is your own mix of streets and buildings. <span class="appdoes">Nothing is made yet.</span>', (ctx) => {
    drawGround(ctx, C, Vw, { contours: false }); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(0, 0, W, H); drawPlan(ctx, C, Vw);
    const stroke = spline([[16900, 5600], [17900, 6300], [19000, 6700], [20200, 6800]], 20).map((p) => Vw.P(p));
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(214,48,49,0.45)'; ctx.lineWidth = 18; ctx.beginPath(); stroke.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    const [ex, ey] = stroke[stroke.length - 1]; ctx.strokeStyle = '#1d1a17'; ctx.lineWidth = 1.4; ctx.setLineDash([3, 2]); ctx.beginPath(); ctx.arc(ex, ey, 9, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    haloText(ctx, 'Your recipe “Very dense”', ex - 34, ey + 22, '600 11px Inter', '#1d1a17', 'rgba(255,255,255,0.9)', 0, 3);
    const leg = [['#d63031', 'Very dense'], ['#ee7834', 'Dense'], ['#f6aa46', 'Houses, grid'], ['#f2c446', 'Houses, curving'], ['#8264be', 'Industry, port'], ['#46a050', 'Parks']];
    ctx.font = '600 10.5px Inter'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; let x = 10; const y = H - 10; ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.fillRect(4, H - 24, W - 8, 20);
    ctx.font = '600 10px Inter'; for (const [c, t] of leg) { ctx.fillStyle = c; ctx.fillRect(x, y - 8, 9, 9); ctx.fillStyle = '#2b2622'; ctx.fillText(t, x + 12, y + 0.5); x += 12 + ctx.measureText(t).width + 9; }
  });
  panel('3', 'The big lines', '<b>You</b> draw motorways, main roads and rail, of kinds you define. Or click two places and <span class="appdoes">the app finds the way: round the hills, over the river.</span>', (ctx) => { drawCity(ctx, C, Vw, PLAIN, { only: ['land', 'water', 'rail'], labels: false }); drawMainRoads(ctx, C, Vw); });
  const V3 = viewAround([13200, 8650], 3000, W, H), V12 = viewAround([13330, 8930], 1200, W, H);
  panel('4', 'Areas', 'Your paint becomes areas, cut by your big lines. Draw round, split, join or repaint any of them. <span class="appdoes">Nothing is filled until you say.</span>', (ctx) => { drawDistricts(ctx, C, V3, LOOKS.zoning, true, () => frameBox(ctx, V3, V12)); chip(ctx.canvas.parentNode, '3 km', 10, 10); });
  panel('5', 'The app fills: streets and lots', '<b>The app</b> lays streets in each recipe’s pattern, the blocks between them, and lots facing a street. <span class="appdoes">This whole city: about 7 seconds in the concept.</span>', (ctx) => {
    drawCity(ctx, C, V12, LOTS, { only: ['land', 'water', 'rail', 'roads'], labels: false }); const L = drawLots(ctx, C, V12);
    // one block picked out, with its numbers (as drawn)
    const BKc = blockAt(C, [13395, 8985]); if (BKc) { const P2 = prepCity(C); const lots = standing(C, 2026).filter((b) => pointInPoly(b.c, BKc.poly)).length; dashedPoly(ctx, V12, BKc.poly, '#1473e6', 'rgba(20,115,230,0.14)'); const m = centroidOf(BKc.poly), [x, y] = V12.P(m); haloText(ctx, `This block: ${(BKc.area / 1e4).toFixed(1)} ha · ${lots} lots`, x, y, '700 11.5px Inter', '#1473e6', 'rgba(255,255,255,0.92)', 0, 3.5); }
    chip(ctx.canvas.parentNode, '1.2 km', 10, 10);
  });
  panel('6', 'The app fills: buildings. You finish', 'Buildings of your kinds on their lots (floors, year built). Then your own marks and names; change, lock or redo anything, any time.', (ctx) => { drawCity(ctx, C, V12, LOOKS.atlas); chip(ctx.canvas.parentNode, '1.2 km', 10, 10); });
};

// ------------------------------------------------------------------ figure 3: one city at every scale
const standing = (C, year) => prepCity(C).all.filter((b) => b.y0 <= year && b.y1 > year && b.k !== 'park' && (!b.reach || year >= 2044));
function figGrid(s, cols, W, H, items) {
  const g = el('div', null, null, s); g.style.cssText = `display:grid;grid-template-columns:repeat(${cols},${W}px);gap:18px`;
  return items.map((it) => { const card = el('div', 'card', null, g); card.style.position = 'relative'; const { ctx } = canvas(W, H, card); it.draw(ctx); if (it.chip) chip(card, it.chip, 10, it.chipBottom ? H - 34 : 10, it.dark); if (it.cap) el('div', 'panelcap', it.cap, card); return ctx; });
}
SCENES.f3 = (C) => {
  const s = scene('f3', 'fig', 1440), P = prepCity(C);
  el('h2', null, 'One city, every scale: from the whole metropolis to a single street', s);
  const now = standing(C, 2026), km = Math.round(C.roads.filter((r) => r.year <= 2026).reduce((t, r) => t + lengthOf(r.line), 0) / 1000);
  el('div', 'sub', `The same data at every zoom: far out, the city is drawn as a whole; close in, every lot, tree and lane appears. This concept city: 24 × 15 km, ${fmt(now.length)} buildings, ${fmt(km)} km of roads.`, s);
  // the tallest cluster, for the closest views
  const cell = 300, m = new Map(); for (const b of now) if (b.h > 110 && !b.reach) { const k = Math.floor(b.c[0] / cell) + ',' + Math.floor(b.c[1] / cell); m.set(k, (m.get(k) ?? 0) + b.h); }
  let bk = null, bv = 0; for (const [k, v] of m) if (v > bv) { bv = v; bk = k; } const [ci, cj] = bk.split(',').map(Number), c4 = [(ci + 0.5) * cell, (cj + 0.5) * cell];
  const W = 681, H = 426, V1 = View(0, 0, W, H, W / 24000), V2 = viewAround(add(c4, [0, -500]), 6000, W, H), V3 = viewAround(c4, 1500, W, H), V4 = viewAround(add(c4, [60, 40]), 640, W, H);
  figGrid(s, 2, W, H, [
    { chip: '24 km', draw: (ctx) => { drawCity(ctx, C, V1, LOOKS.atlas); frameBox(ctx, V1, V2); scaleBar(ctx, 16, H - 16, V1.s, 5000); }, cap: `<div class="cap"><b>The whole city.</b> ${fmt(now.length)} buildings and ${fmt(C.blocks.length)} blocks, drawn as a whole: streets as a fine texture, buildings as grain, names of districts and motorways.</div>` },
    { chip: '6 km', draw: (ctx) => { drawCity(ctx, C, V2, LOOKS.atlas); frameBox(ctx, V2, V3); scaleBar(ctx, 16, H - 16, V2.s, 1000); }, cap: '<div class="cap"><b>Districts.</b> Main roads with their names, rail, the port, the old harbour, parks; every building still there, small.</div>' },
    { chip: '1.5 km', draw: (ctx) => { drawCity(ctx, C, V3, LOOKS.atlas); frameBox(ctx, V3, V4); scaleBar(ctx, 16, H - 16, V3.s, 200); }, cap: '<div class="cap"><b>Streets.</b> Every street, block and building, with its shadow; street names along the lines.</div>' },
    { chip: '640 m', draw: (ctx) => { drawCity(ctx, C, V4, LOOKS.atlas); scaleBar(ctx, 16, H - 16, V4.s, 100); }, cap: '<div class="cap"><b>A few streets.</b> Towers and their shadows, street trees, car parks, lanes: the same city data, no picture stretched.</div>' },
  ]);
};

// ------------------------------------------------------------------ figure 5: looks
SCENES.f5 = (C) => {
  const s = scene('f5', 'fig', 1440);
  el('h2', null, 'One city, any look', s);
  el('div', 'sub', 'A look decides how each kind of thing is drawn; it changes nothing on the map. A few plain looks to start. Change a colour once and the whole city follows; keep looks of your own (the eighth here).', s);
  const W = 448, H = 300, V = viewAround([12450, 9950], 3400, W, H);
  const L = [['atlas', 'Atlas'], ['clean', 'Clean web'], ['heights', 'Heights'], ['zoning', 'Planning'], ['figure', 'Figure-ground'], ['transit', 'Transit'], ['night', 'Night'], ['neon', 'A look of your own · 2080'], ['blueprint', 'Blueprint']];
  figGrid(s, 3, W, H, L.map(([k, t]) => ({ chip: t, chipBottom: true, dark: !!LOOKS[k].dark, draw: (ctx) => drawCity(ctx, C, V, LOOKS[k], { year: k === 'neon' ? 2080 : 2026, districts: k !== 'figure' }) })));
};

// ------------------------------------------------------------------ figure 6: through time
SCENES.f6 = (C) => {
  const s = scene('f6', 'fig', 1440);
  el('h2', null, 'Through time: everything has a year built and a year gone', s);
  el('div', 'sub', 'Move the timeline and the city grows, changes and is rebuilt. The years are yours: typed, painted, or spread between outlines you draw. The same city in four years.', s);
  const W = 681, H = 426, V = View(0, 0, W, H, W / 24000);
  const T = [[1920, 'The old town by the harbour, the first rail lines, piers and tram-era streets; fields beyond.'], [1970, 'Motorways cut through, estates and post-war towns, the airport on made land.'], [2026, 'The city now: the ring road, the new port, towers in the centre, suburbs in the hills.'], [2080, 'Whatever you make of it. Here: made land, a wall with gates, a raised line, a quarter on the water, marsh where the sea rose.']];
  figGrid(s, 2, W, H, T.map(([y, t]) => ({ chip: String(y), draw: (ctx) => drawCity(ctx, C, V, LOOKS.atlas, { year: y }), cap: `<div class="cap"><b>${y}</b> · ${fmt(standing(C, y).length)} buildings · ${t}</div>` })));
};

/** One of the plan's paints, as the user would see it: here the street pattern. */
function drawPaint(ctx, C, V, kind) {
  const n = 240, m = 150, cv = document.createElement('canvas'); cv.width = n; cv.height = m; const cx = cv.getContext('2d'), img = cx.createImageData(n, m);
  const col = { long: [61, 123, 217], grid: [138, 182, 239], radial: [228, 106, 167], curving: [242, 196, 70], towers: [154, 111, 209], sheds: [156, 154, 148] };
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * 100, y = (j + 0.5) * 100, k = (j * n + i) * 4; if (C.watAt(x, y) === 1) continue; const z = C.zoneG(x, y); let c = null;
    if (z === Z.CBD || z === Z.SUBCENTRE) c = col.long; else if (z === Z.MIXED || z === Z.ROW || z === Z.SUBURB) c = dist([x, y], C.circus) < 900 ? col.radial : C.curvy(x, y) > 0.5 ? col.curving : col.grid; else if (z === Z.ESTATE || z === Z.NEWTOWER) c = col.towers; else if (z === Z.INDUSTRY || z === Z.PORT) c = col.sheds;
    if (!c) continue; img.data[k] = c[0]; img.data[k + 1] = c[1]; img.data[k + 2] = c[2]; img.data[k + 3] = 170;
  }
  cx.putImageData(img, 0, 0); ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(cv, -V.x0 * V.s, -V.y0 * V.s, WX * V.s, WY * V.s); ctx.restore();
}

// ------------------------------------------------------------------ figure 4: the tools
function patternSwatch(ctx, W, H, p) {
  const half = 330, c = [0, 0], mask = { inside: (x, y) => Math.abs(x) < half && Math.abs(y) < half, x0: -half, y0: -half, r: 4, nx: 165, ny: 165, kept: [] };
  const M = miniDistrict(mask, { ...p.opts, start: [5, 3], locked: [] }), V = viewAround(c, 520, W, H), s = V.s, L = LOOKS.atlas;
  ctx.fillStyle = p.ground; ctx.fillRect(0, 0, W, H);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const pass of [1, 0]) { ctx.strokeStyle = L.roads.local[pass]; ctx.fillStyle = L.roads.local[pass]; for (const st of M.streets) { ctx.lineWidth = Math.max(1.2, 11 * s) + (pass ? 1.6 : 0); ctx.beginPath(); st.line.forEach((q, i) => { const [x, y] = V.P(q); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); if (st.bulb) { const [x, y] = V.P(st.line[1]); ctx.beginPath(); ctx.arc(x, y, 12 * s + (pass ? 0.8 : 0), 0, Math.PI * 2); ctx.fill(); } } }
  if (M.trees.length) { ctx.fillStyle = L.tree[0]; ctx.strokeStyle = L.tree[1]; ctx.lineWidth = 0.5; for (const [q, r] of M.trees) { const [x, y] = V.P(q); ctx.beginPath(); ctx.arc(x, y, Math.max(0.8, r * s), 0, Math.PI * 2); ctx.fill(); ctx.stroke(); } }
  paintBuildings(ctx, V, M.bld, L, false);
}
function motorwayCrossings(C) { const P = prepCity(C); if (P.cross) return P.cross; const out = [], M = C.motorways; for (let a = 0; a < M.length; a++) for (let b = a + 1; b < M.length; b++) { const A = M[a].line, B = M[b].line; for (let i = 1; i < A.length; i++) for (let j = 1; j < B.length; j++) { const p = segInter(A[i - 1], A[i], B[j - 1], B[j]); if (!p || out.some((q) => dist(q.p, p) < 300) || C.watAt(p[0], p[1])) continue; out.push({ p, a: M[a].name, b: M[b].name }); } } P.cross = out; return out; }
SCENES.f4 = (C) => {
  const s = scene('f4', 'fig', 1440), P = prepCity(C);
  el('h2', null, 'The tools: you decide, the app does the slow part', s);
  el('div', 'sub', 'Draw it, save it, repeat it. Nothing appears unless you ask, and everything the app makes is yours to change, lock or make again. The names in these pictures are examples of what a city’s maker defined: the app brings none of its own.', s);
  const g = el('div', null, null, s); g.style.cssText = 'display:grid;grid-template-columns:repeat(3,448px);gap:18px';
  const W = 448, H = 260;
  const card = (tag, title, text, wide = false) => { const c = el('div', 'card', null, g); c.style.position = 'relative'; if (wide) c.style.gridColumn = 'span 2'; const cv = canvas(wide ? 914 : W, H, c); el('div', 'panelcap', `<div class="h"><span class="tag ${tag === 'You' ? 'amber' : tag === 'Find' ? 'green' : ''}">${tag}</span>${title}</div><div class="cap">${text}</div>`, c); return { c, ctx: cv.ctx }; };
  // 1. paint the plan
  { const { c, ctx } = card('You', 'Paint where things go', 'Paint your own recipes over the map in broad strokes, and any number (height, how dense, years) with a soft brush. The colours here are six recipes of this city’s maker.');
    const V = View(0, 650, W, H, W / 24000); drawGround(ctx, C, V, { contours: false }); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(0, 0, W, H); drawPaint(ctx, C, V, 'pattern');
    const st = spline([[17300, 2700], [18500, 3500], [19900, 3700], [21300, 3200]], 20).map((p) => V.P(p)); ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(242,196,70,0.75)'; ctx.lineWidth = 16; ctx.beginPath(); st.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    const [ex, ey] = st[st.length - 1]; ctx.strokeStyle = '#1d1a17'; ctx.lineWidth = 1.4; ctx.setLineDash([3, 2]); ctx.beginPath(); ctx.arc(ex, ey, 9, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    haloText(ctx, 'Curving', ex - 6, ey + 20, '700 11px Inter', '#1d1a17', 'rgba(255,255,255,0.9)', 0, 3);
    const leg = [['#3d7bd9', 'Long blocks'], ['#8ab6ef', 'Grid'], ['#e46aa7', 'Radial'], ['#f2c446', 'Curving'], ['#9a6fd1', 'Towers in a park'], ['#9c9a94', 'Sheds']];
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(4, H - 24, W - 8, 20); ctx.font = '600 10px Inter'; ctx.textAlign = 'left'; let x = 10; for (const [col, t] of leg) { ctx.fillStyle = col; ctx.fillRect(x, H - 18, 9, 9); ctx.fillStyle = '#2b2622'; ctx.fillText(t, x + 12, H - 9.5); x += 12 + ctx.measureText(t).width + 10; }
    const tabs = el('div', null, ['Recipes', 'Height', 'How dense', 'Years'].map((t, i) => `<span style="padding:3px 8px;border-radius:2px;${i === 0 ? 'background:#1473e6;color:#fff' : 'background:rgba(255,255,255,.9);color:#333'}">${t}</span>`).join(''), c);
    tabs.style.cssText = 'position:absolute;left:10px;top:10px;display:flex;gap:4px;font:600 11.5px Inter;box-shadow:0 1px 3px rgba(0,0,0,.2)'; }
  // 2. street patterns
  { const { c, ctx } = card('You', 'A street pattern of your own', 'A pattern is a few numbers: how long and wide the blocks are, which way the streets run, how regular, how many dead ends. Set them, or draw a few streets and let the app measure them.');
    const A = LOOKS.atlas.zone, TOW = { w: [26, 40], d: [24, 34], set: [12, 22], gap: [30, 50], h: [80, 220] };
    const radial = (x, y, fam) => { const d = norm2([x - 5, y - 3]); return fam ? perp(d) : d; };
    const PATS = [
      ['80 × 270 m, straight', { opts: { seed: 21, dir: lineDir(0.02, 0, 500), sep: [80, 270], kind: { w: [14, 30], d: [12, 18], set: [0, 1], gap: [0, 0], h: [20, 70] } }, ground: A.CBD }],
      ['113 m squares, turned', { opts: { seed: 22, dir: lineDir(Math.PI / 4, 0, 500), sep: [113, 113], kind: { w: [12, 24], d: [12, 16], set: [0, 0.5], gap: [0, 0], h: [18, 28] } }, ground: A.MIXED }],
      ['Round a point', { opts: { seed: 23, dir: radial, sep: [95, 120], kind: { w: [8, 14], d: [10, 14], set: [1, 3], gap: [0, 1], h: [10, 20] } }, ground: A.MIXED }],
      ['Curving, dead ends', { opts: { seed: 24, dir: lineDir(0.3, 1.3, 230, 9), sep: [120, 260], closes: true, kind: { w: [11, 16], d: [9, 13], set: [6, 9], gap: [6, 10], h: [5, 8] } }, ground: A.SUBURB }],
      ['Wide apart, large', { opts: { seed: 25, dir: lineDir(0.1, 0.05, 500), sep: [230, 300], kind: { w: [40, 90], d: [30, 70], set: [10, 20], gap: [14, 30], h: [8, 14] } }, ground: A.INDUSTRY }],
      ['Open, with trees', { opts: { seed: 26, dir: lineDir(0.5, 0.1, 500), sep: [230, 260], kind: TOW, trees: 1600 }, ground: A.PARK }],
    ];
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    const sw = 140, sh = 104;
    PATS.forEach(([name, p], i) => { const x = 8 + (i % 3) * (sw + 6), y = 8 + Math.floor(i / 3) * (sh + 22); const off = document.createElement('canvas'); off.width = sw * DPR; off.height = sh * DPR; const o = off.getContext('2d'); o.scale(DPR, DPR); patternSwatch(o, sw, sh, p); ctx.drawImage(off, x, y, sw, sh); ctx.strokeStyle = '#d8d2c8'; ctx.strokeRect(x + 0.5, y + 0.5, sw - 1, sh - 1); ctx.font = '600 11px Inter'; ctx.fillStyle = '#2b2622'; ctx.textAlign = 'left'; ctx.fillText(name, x + 1, y + sh + 14); }); }
  // 3. draw a main road
  { const { c, ctx } = card('You', 'Draw a line of any kind', 'The pen joins what it meets and makes the bridge or tunnel by itself, as the line’s kind says. Or click two places and the app finds the way between them.');
    const V = viewAround([13650, 6950], 2600, W, H); drawCity(ctx, C, V, LOOKS.atlas, { districts: false });
    const pts = [[12450, 6420], [13150, 6760], [13700, 7000], [14250, 7130], [14900, 7480]], line = spline(pts, 20);
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(20,115,230,0.35)'; ctx.lineWidth = 9; ctx.beginPath(); linePath(ctx, V, line); ctx.stroke(); ctx.strokeStyle = '#1473e6'; ctx.lineWidth = 2.5; ctx.beginPath(); linePath(ctx, V, line); ctx.stroke();
    // where it crosses water: a bridge
    const wet = line.filter((p) => C.watAt(p[0], p[1])); if (wet.length) { const a = V.P(wet[0]), b = V.P(wet[wet.length - 1]); ctx.strokeStyle = '#4a4440'; ctx.lineWidth = 2; ctx.setLineDash([]); for (const sd of [-6, 6]) { const n = perp(norm2(sub(b, a))); ctx.beginPath(); ctx.moveTo(a[0] + n[0] * sd, a[1] + n[1] * sd); ctx.lineTo(b[0] + n[0] * sd, b[1] + n[1] * sd); ctx.stroke(); } haloText(ctx, `bridge · ${Math.round(dist(wet[0], wet[wet.length - 1]) + 40)} m`, (a[0] + b[0]) / 2 + 4, (a[1] + b[1]) / 2 - 16, '700 11px Inter', '#1473e6', 'rgba(255,255,255,0.92)', 0, 3); }
    for (const p of pts) { const [x, y] = V.P(p); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1473e6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    const [sx, sy] = V.P(pts[0]); ctx.strokeStyle = '#f08a24'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(sx, sy, 10, 0, Math.PI * 2); ctx.stroke(); haloText(ctx, 'snaps to the road it meets', sx + 6, sy + 22, '600 10.5px Inter', '#b35f12', 'rgba(255,255,255,0.92)', 0, 3, 'left'); ctx.restore();
    let nj = 0; for (const r of C.roads) { if (r.year > 2026 || r.cls === 'motorway') continue; let hit = false; for (let i = 1; i < r.line.length && !hit; i++) for (let j = 1; j < line.length && !hit; j++) if (segInter(r.line[i - 1], r.line[i], line[j - 1], line[j])) hit = true; if (hit) nj++; }
    const f = el('div', 'float', `<b>Main road</b> <span class="m">· 4 lanes · 24 m</span><br><span class="m">${(lengthOf(line) / 1000).toFixed(1)} km · ${wet.length ? 1 : 0} bridge · ${nj} junctions</span>`, c); f.style.cssText += ';right:10px;top:10px;font-size:11.5px'; }
  // 4. redo an area, try another (wide)
  { const Y = stationYards(C); const { c, ctx } = card('The app', 'Fill an area, try another', 'Draw round an area and choose one of your recipes, or point at a place to fill “like there”. Here the old rail yards filled with three recipes in turn: the main roads, the rail and the locked building (padlock) stay. Each try keeps its number, so any can come back.', true);
    const xs = Y.poly.map((p) => p[0]), ys = Y.poly.map((p) => p[1]), cc = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2], span = Math.max(...xs) - Math.min(...xs) + 260;
    Y.variants.forEach((v, i) => { const off = document.createElement('canvas'); off.width = 298 * DPR; off.height = H * DPR; const o = off.getContext('2d'); o.scale(DPR, DPR); const V = viewAround(cc, span, 298, H); drawCity(o, C, V, LOOKS.atlas, { year: 2050, labels: false }); drawYards(o, C, V, Y, i); ctx.drawImage(off, i * 308, 0, 298, H);
      const ch = el('div', 'mapchip' + (i === 1 ? '' : ''), `${v.key} · ${v.name} <span style="color:#6b645c;font-weight:500">· ${v.M.bld.length} buildings</span>`, c); ch.style.left = i * 308 + 10 + 'px'; ch.style.top = '10px'; if (i === 1) ch.style.boxShadow = '0 0 0 2px #1473e6'; }); }
  // 5. grow over time
  { const { c, ctx } = card('You', 'Years on everything', 'Give years by typing, by painting, or by drawing the city’s edge at a few dates; the app spreads the years in between. Here one district in 1955, 1975 and 2026.');
    const ys = [1955, 1975, 2026], cw = (W - 16) / 3, cc = [16800, 4400];
    ys.forEach((y, i) => { const off = document.createElement('canvas'); off.width = Math.round(cw * DPR); off.height = H * DPR; const o = off.getContext('2d'); o.scale(DPR, DPR); drawCity(o, C, viewAround(cc, 2600, cw, H), LOOKS.atlas, { year: y, labels: false }); ctx.drawImage(off, i * (cw + 8), 0, cw, H); chip(c, String(y), i * (cw + 8) + 8, 8); });
    ctx.fillStyle = '#fff'; ctx.fillRect(cw, 0, 8, H); ctx.fillRect(2 * cw + 8, 0, 8, H);
    for (let i = 0; i < 2; i++) { const x = (i + 1) * (cw + 8) - 4; ctx.fillStyle = '#1473e6'; ctx.beginPath(); ctx.arc(x, H / 2, 11, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '700 13px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('→', x, H / 2 + 0.5); } }
  // 6. stamps
  { const { c, ctx } = card('You', 'Save anything as a stamp', 'Draw a thing once, a junction or a whole quarter, and save it. Place it again anywhere: it is fitted to the ground and joined to the roads. These six were drawn by this city’s maker.');
    const X = motorwayCrossings(C); const ix = X.find((q) => q.a === 'Ring Road' || q.b === 'Ring Road') ?? X[0];
    const ST = [['Airport', C.airport.c, 6200], ['Port', centroidOf(C.port.poly), 3200], ['Stadium', C.civic[1].c, 700], ['Motorway junction', ix.p, 800], ['Station', add(C.station.c, [-150, 0]), 1000], ['Campus', centroidOf(C.civic[0].poly), 1300]];
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); const sw = 140, sh = 104;
    ST.forEach(([name, p, span], i) => { const x = 8 + (i % 3) * (sw + 6), y = 8 + Math.floor(i / 3) * (sh + 22); const off = document.createElement('canvas'); off.width = sw * DPR; off.height = sh * DPR; const o = off.getContext('2d'); o.scale(DPR, DPR); drawCity(o, C, viewAround(p, span, sw, sh), LOOKS.atlas, { labels: false }); ctx.drawImage(off, x, y, sw, sh); ctx.strokeStyle = '#d8d2c8'; ctx.strokeRect(x + 0.5, y + 0.5, sw - 1, sh - 1); ctx.font = '600 11px Inter'; ctx.fillStyle = '#2b2622'; ctx.textAlign = 'left'; ctx.fillText(name, x + 1, y + sh + 14); }); }
  // 7. the building pen
  { const { c, ctx } = card('You', 'Draw a building', 'Any outline, any height; on the ground, on water or raised. Squared to the street if you like. Save it as a kind and the app can repeat it; 3D exports use the same numbers.');
    const Y = stationYards(C), base = add(Y.c, [-60, 160]), V = viewAround(base, 300, W, H); drawCity(ctx, C, V, LOOKS.atlas, { year: 2050, labels: false }); drawYards(ctx, C, V, Y, 1, { outline: false, lock: false });
    const d0 = C.dirAt(base[0], base[1], 0), u = norm2(d0), v = perp(u), O = add(base, mul(u, -10));
    const fp = [[0, 0], [46, 0], [46, 18], [24, 18], [24, 40], [0, 40]].map(([a, b]) => add(add(O, mul(u, a - 23)), mul(v, b - 20)));
    ctx.save(); ctx.beginPath(); fp.forEach((p, i) => { const [x, y] = V.P(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); ctx.fillStyle = 'rgba(20,115,230,0.22)'; ctx.fill(); ctx.strokeStyle = '#1473e6'; ctx.lineWidth = 2; ctx.stroke();
    for (const p of fp) { const [x, y] = V.P(p); ctx.fillStyle = '#fff'; ctx.fillRect(x - 3.5, y - 3.5, 7, 7); ctx.strokeRect(x - 3.5, y - 3.5, 7, 7); }
    const edgeLab = (a, b, t) => { const m = V.P(mul(add(a, b), 0.5)); haloText(ctx, t, m[0], m[1] - 9, '700 10.5px Inter', '#1473e6', 'rgba(255,255,255,0.9)', 0, 3); }; edgeLab(fp[0], fp[1], '46 m'); edgeLab(fp[5], fp[0], '40 m'); ctx.restore();
    // a small 3D preview of the same outline, 34 floors
    const iso = (p, z) => { const q = sub(p, O); const a = q[0] * u[0] + q[1] * u[1], b = q[0] * v[0] + q[1] * v[1]; return [W - 70 + (a - b) * 0.62, 196 + (a + b) * 0.36 - z * 0.42]; };
    ctx.save(); ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fillRect(W - 140, 10, 130, 214); ctx.strokeStyle = '#ddd8d0'; ctx.strokeRect(W - 140 + 0.5, 10.5, 129, 213);
    const top = fp.map((p) => iso(p, 122)), bot = fp.map((p) => iso(p, 0));
    for (let i = 0; i < fp.length; i++) { const j = (i + 1) % fp.length; ctx.beginPath(); ctx.moveTo(...bot[i]); ctx.lineTo(...bot[j]); ctx.lineTo(...top[j]); ctx.lineTo(...top[i]); ctx.closePath(); const e = sub(fp[j], fp[i]), lit = 0.5 + 0.5 * Math.abs((e[0] * u[0] + e[1] * u[1]) / (Math.hypot(...e) || 1)); ctx.fillStyle = `rgba(20,115,230,${0.18 + 0.25 * lit})`; ctx.fill(); ctx.strokeStyle = 'rgba(20,80,160,0.6)'; ctx.lineWidth = 0.8; ctx.stroke(); }
    ctx.beginPath(); top.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.closePath(); ctx.fillStyle = 'rgba(20,115,230,0.55)'; ctx.fill(); ctx.stroke(); ctx.restore();
    const f = el('div', 'float', '<b>Your building</b> <span class="m">· 34 floors · 122 m</span><br><span class="m">built 2033 · </span><span class="link">Save as a kind…</span>', c); f.style.cssText += ';left:10px;top:10px;font-size:11.5px'; }
  // 8. check the city
  { const { c, ctx } = card('Find', 'Find and change', 'Ask the city anything: steeper than, taller than, built before, lower than… Then change everything found at once. The app never warns by itself. Left: streets steeper than 10 %; right: buildings on ground under 2.6 m.');
    const steep = C.roads.filter((r) => r.year <= 2026 && (r.cls === 'local' || r.cls === 'secondary' || r.cls === 'close')).map((r) => { let m = 0; for (let i = 1; i < r.line.length; i++) { const a = r.line[i - 1], b = r.line[i], L = dist(a, b); if (L > 5) m = Math.max(m, Math.abs(C.hAt(b[0], b[1]) - C.hAt(a[0], a[1])) / L); } return { r, m, c: r.line[Math.floor(r.line.length / 2)] }; }).filter((o) => o.m > 0.1);
    const low = standing(C, 2026).filter((b) => !b.reach && C.hAt(b.c[0], b.c[1]) < 2.6);
    const densest = (pts, span) => { let best = null, bn = -1; for (let x = 1500; x <= 22500; x += 250) for (let y = 1000; y <= 14000; y += 250) { let n = 0; for (const p of pts) if (Math.abs(p[0] - x) < span / 2 && Math.abs(p[1] - y) < span * 0.6) n++; if (n > bn) { bn = n; best = [x, y]; } } return best; };
    const HW = 220, halves = [[steep.map((o) => o.c), 1600], [low.map((b) => b.c), 1600]];
    halves.forEach(([pts, span], i) => { const cc = densest(pts, span), off = document.createElement('canvas'); off.width = HW * DPR; off.height = H * DPR; const o = off.getContext('2d'); o.scale(DPR, DPR); const V = viewAround(cc, span, HW, H); drawCity(o, C, V, LOOKS.atlas, { districts: false, labels: false, year: 2026 });
      const x1 = V.x0 + V.w / V.s, y1 = V.y0 + V.h / V.s, inV = (p) => p[0] > V.x0 && p[0] < x1 && p[1] > V.y0 && p[1] < y1; let n = 0;
      o.save(); o.lineCap = 'round';
      if (i === 0) { o.strokeStyle = '#e03b2f'; o.lineWidth = 4; for (const s2 of steep) if (inV(s2.c)) { n++; o.beginPath(); linePath(o, V, s2.r.line); o.stroke(); } }
      else { o.fillStyle = 'rgba(30,110,220,0.9)'; for (const b of low) if (inV(b.c)) { n++; o.beginPath(); polyPath(o, V, b.corners); o.fill(); } }
      o.restore(); ctx.drawImage(off, i * (HW + 8), 0, HW, H);
      const t = el('div', 'float', i === 0 ? `<b>Found: ${n} streets</b><br><span class="m">steeper than 10 % · </span><span class="link">Change all…</span>` : `<b>Found: ${n} buildings</b><br><span class="m">on ground under 2.6 m · </span><span class="link">Change all…</span>`, c); t.style.cssText += `;left:${i * (HW + 8) + 8}px;top:8px;font-size:11px;padding:4px 7px`; });
    ctx.fillStyle = '#fff'; ctx.fillRect(HW, 0, 8, H); }
};

// ------------------------------------------------------------------ figure 7: kinds of your own (no ready-made future)
SCENES.f7 = (C) => {
  const s = scene('f7', 'fig', 1440), P = prepCity(C);
  el('h2', null, 'The future is yours: no ready-made parts, only tools that can build any', s);
  el('div', 'sub', 'The app brings no future of its own. This city in 2080 is one example of what the general tools make: each numbered thing is a kind its maker defined, then drew or filled like any other, with its years.', s);
  const W = 1380, H = 560, card = el('div', 'card', null, s); card.style.position = 'relative';
  const { ctx } = canvas(W, H, card), V = viewAround([15900, 11150], 11600, W, H);
  drawCity(ctx, C, V, LOOKS.atlas, { year: 2080 });
  const reachT = P.all.filter((b) => b.reach && b.k !== 'park').sort((a, b) => b.h - a.h)[0];
  const mp = []; for (let q = 0; q < (P.marsh ?? []).length; q += 2) mp.push([P.marsh[q], P.marsh[q + 1]]);
  const marsh = mp.filter((p) => { const [x, y] = V.P(p); return x > 200 && y > 60 && x < W - 300 && y < H - 120; }).sort((a, b) => a[0] - b[0]);
  const wall = P.wall ?? [], ml = C.maglev.line;
  const calls = [
    [C.reach.c, 'Ground you add, from a year', [0, -150]], [reachT.c, `Any height: here ${Math.round(reachT.h)} m`, [80, -95]], [wall[Math.floor(wall.length * 0.62)] ?? C.C0, 'Your own kind of line: a wall', [170, 70]],
    [ml[Math.floor(ml.length * 0.82)], 'Your own kind of line, raised', [60, -110]], [[18600, 12950], 'Buildings on water', [150, 40]],
  ];
  if (marsh.length) calls.push([marsh[Math.floor(marsh.length / 2)], 'The sea, set by year', [-20, 150]]);
  calls.forEach(([p, t, d], i) => { const [x, y] = V.P(p), lx = x + d[0], ly = y + d[1]; ctx.save(); ctx.strokeStyle = '#1d1a17'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(lx, ly); ctx.stroke(); ctx.fillStyle = '#1d1a17'; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.font = '700 12.5px Inter'; const w = ctx.measureText(t).width + 30; ctx.fillStyle = '#fff'; ctx.fillRect(lx - w / 2, ly - 12, w, 24); ctx.strokeStyle = '#1d1a17'; ctx.lineWidth = 1; ctx.strokeRect(lx - w / 2 + 0.5, ly - 11.5, w - 1, 23);
    ctx.fillStyle = '#6b3f99'; ctx.beginPath(); ctx.arc(lx - w / 2 + 12, ly, 8, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '700 10.5px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), lx - w / 2 + 12, ly + 0.5);
    ctx.fillStyle = '#1d1a17'; ctx.font = '700 12.5px Inter'; ctx.textAlign = 'left'; ctx.fillText(t, lx - w / 2 + 24, ly + 0.5); ctx.restore(); });
  scaleBar(ctx, 16, H - 16, V.s, 2000); chip(card, '2080', 10, 10);
  const kit = [
    ['Kinds of your own', 'Name it; give it a look, a size, and how it meets other things. From nothing, or by changing a copy.', '3 · 4'],
    ['Any size, any height', 'A building of 10 m or of 3 km; one house, or a whole district in one piece.', '2'],
    ['Above, below, on water', 'Anything at any height: raised, under ground, floating; levels you name yourself.', '5'],
    ['Ground and sea by year', 'Raise land or let the sea in, from a year you choose.', '1 · 6'],
    ['Save anything as a stamp', 'One building or a whole quarter: place it again, fitted to the ground.', ''],
    ['Repeat anything', 'Along a line, across an area, in a grid or a ring; as often and as varied as you say.', ''],
    ['Fill “like there”', 'Point at what you made; the app goes on in the same manner, anywhere.', ''],
    ['Years on everything', 'Built and gone: your world’s own history.', ''],
  ];
  const kg = el('div', null, null, s); kg.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:16px';
  for (const [t, d, n] of kit) el('div', 'card', `<div style="padding:9px 12px 10px"><div style="font:700 14px Inter;display:flex;align-items:center;gap:7px">${n ? `<span style="height:18px;min-width:18px;padding:0 5px;border-radius:9px;background:#6b3f99;color:#fff;display:inline-grid;place-items:center;font-size:10.5px;white-space:nowrap">${n}</span>` : ''}${t}</div><div class="cap" style="margin-top:3px">${d}</div></div>`, kg);
  el('div', 'cap', 'Numbered: shown in the picture above. The app ships none of these things, only the tools that make them.', s).style.marginTop = '8px';
};

// ------------------------------------------------------------------ figure 8: works with everything
function isoCity(ctx, C, W, H, centre, half, year = 2026, cap = 230) {
  const P = prepCity(C), k = W / (2 * half * 2 * 0.72) * 0.98, cx = W / 2, cy = H * 0.62;
  const pr = (p, z = 0) => { const a = p[0] - centre[0], b = p[1] - centre[1]; return [cx + (a - b) * 0.72 * k, cy + (a + b) * 0.30 * k - z * 0.75 * k]; };
  const inside = (p) => Math.abs(p[0] - centre[0]) < half && Math.abs(p[1] - centre[1]) < half;
  const sq = [[-half, -half], [half, -half], [half, half], [-half, half]].map(([a, b]) => pr([centre[0] + a, centre[1] + b]));
  ctx.fillStyle = '#ece7de'; ctx.beginPath(); sq.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.clip(); ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round';
  for (const r of C.roads) { if (r.year > year || r.bb[2] < centre[0] - half - 50 || r.bb[0] > centre[0] + half + 50 || r.bb[3] < centre[1] - half - 50 || r.bb[1] > centre[1] + half + 50) continue; ctx.lineWidth = Math.max(1, r.w * 0.6 * k); ctx.beginPath(); r.line.forEach((p, i) => { const q = pr(p); i ? ctx.lineTo(...q) : ctx.moveTo(...q); }); ctx.stroke(); }
  ctx.restore();
  const B = P.all.filter((b) => b.y0 <= year && b.y1 > year && !b.reach && b.k !== 'park' && inside(b.c)).sort((a, b) => a.c[0] + a.c[1] - (b.c[0] + b.c[1]));
  for (const b of B) {
    const c = obbCorners(b), h = Math.min(b.h, cap), t = clamp((b.h - 10) / 120, 0, 1);
    const faces = c.map((p, i) => [p, c[(i + 1) % 4]]).sort((f, g) => f[0][0] + f[0][1] + f[1][0] + f[1][1] - (g[0][0] + g[0][1] + g[1][0] + g[1][1]));
    for (const [p, q] of faces) { const e = sub(q, p), n = [e[1], -e[0]], lit = (n[0] - n[1]) / (Math.hypot(...n) || 1); const base = [218 - 40 * t, 210 - 45 * t, 200 - 40 * t].map((v) => Math.round(v * (0.78 + 0.16 * lit))); ctx.fillStyle = `rgb(${base})`; ctx.beginPath(); ctx.moveTo(...pr(p)); ctx.lineTo(...pr(q)); ctx.lineTo(...pr(q, h)); ctx.lineTo(...pr(p, h)); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = `rgb(${[240 - 30 * t, 236 - 34 * t, 228 - 30 * t].map(Math.round)})`; ctx.strokeStyle = 'rgba(80,70,60,0.35)'; ctx.lineWidth = 0.5; ctx.beginPath(); c.forEach((p, i) => { const q = pr(p, h); i ? ctx.lineTo(...q) : ctx.moveTo(...q); }); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}
SCENES.f8 = (C) => {
  const s = scene('f8', 'fig', 1440), P = prepCity(C);
  el('h2', null, 'Works with everything: the same city, sent to other software', s);
  el('div', 'sub', 'Every layer carries the name of one of your kinds, the same in every program (here this city’s: Motorways, Towers, Metro…). Flat pictures go out through the flat maps’ “Send to…”; the city adds 3D and map (GIS) formats, with every building’s floors, height and years.', s);
  const W = 448, H = 250, g = el('div', null, null, s); g.style.cssText = 'display:grid;grid-template-columns:repeat(3,448px);gap:18px';
  const card = (title, apps, text) => { const c = el('div', 'card', null, g); c.style.position = 'relative'; const cv = canvas(W, H, c); el('div', 'panelcap', `<div class="h">${title}</div><div class="cap" style="color:#1473e6;font-weight:600;margin-bottom:3px">${apps}</div><div class="cap">${text}</div>`, c); return { c, ctx: cv.ctx }; };
  const area = add(C.station.c, [350, 420]), Va = viewAround(area, 900, 300, 200);
  // 1. Photoshop: layers
  { const { c, ctx } = card('Layered pictures', 'Photoshop · Affinity · Krita', 'A PSD with one layer for each of your kinds, at any size, plus a where-file. Paint over it and bring it back.');
    ctx.fillStyle = '#f7f5f1'; ctx.fillRect(0, 0, W, H);
    const layers = [['Ground, water', (o) => drawCity(o, C, Va, LOOKS.atlas, { only: ['land', 'water'], labels: false })], ['Roads and rail', (o) => { drawRail(o, C, Va, LOOKS.atlas, 2026, false, true); drawRoads(o, C, Va, LOOKS.atlas, 2026, false, true); }], ['Buildings', (o) => drawBuildings(o, C, Va, LOOKS.atlas, 2026, false, true, {})], ['Names', (o) => drawLabels(o, C, Va, LOOKS.atlas, 2026, false, true, {})]];
    layers.forEach(([name, draw], i) => { const off = document.createElement('canvas'); off.width = 300 * DPR; off.height = 200 * DPR; const o = off.getContext('2d'); o.scale(DPR, DPR); draw(o); ctx.save(); ctx.setTransform(DPR * 0.62, DPR * 0.21, DPR * -0.62, DPR * 0.21, DPR * (165), DPR * (178 - i * 44)); ctx.globalAlpha = 0.96; ctx.drawImage(off, 0, 0, 300, 200); ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1; ctx.strokeRect(0, 0, 300, 200); ctx.restore();
      ctx.font = '600 11.5px Inter'; ctx.fillStyle = '#2b2622'; ctx.textAlign = 'left'; ctx.fillText(name, 352, 214 - i * 44); ctx.strokeStyle = '#b8afa4'; ctx.beginPath(); ctx.moveTo(300, 210 - i * 44); ctx.lineTo(346, 210 - i * 44); ctx.stroke(); }); }
  // 2. vector
  { const { c, ctx } = card('Vector drawings', 'Illustrator · Inkscape · Figma · Affinity', 'An SVG with named layers: roads stay lines, buildings stay shapes, names stay text, so they can be restyled.');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); const V = viewAround(area, 700, 300, H);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 300, H); ctx.clip(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const r of C.roads) { if (r.year > 2026 || !inBox(V, r.bb, 50)) continue; ctx.strokeStyle = r.cls === 'arterial' || r.cls === 'motorway' ? '#e08a2c' : '#9aa3ad'; ctx.lineWidth = r.cls === 'arterial' || r.cls === 'motorway' ? 1.4 : 0.8; ctx.beginPath(); linePath(ctx, V, r.line); ctx.stroke(); }
    ctx.strokeStyle = '#3b3b3b'; ctx.lineWidth = 0.6; ctx.beginPath(); for (const b of standing(C, 2026)) { if (!inBox(V, [b.c[0] - 30, b.c[1] - 30, b.c[0] + 30, b.c[1] + 30], 0)) continue; polyPath(ctx, V, b.corners); } ctx.stroke();
    const sel = C.roads.filter((r) => r.cls === 'arterial' && inBox(V, r.bb, 0))[0]; if (sel) { ctx.strokeStyle = '#1e7bff'; ctx.lineWidth = 1.6; ctx.beginPath(); linePath(ctx, V, sel.line); ctx.stroke(); for (let i = 0; i < sel.line.length; i += 6) { const [x, y] = V.P(sel.line[i]); ctx.fillStyle = '#fff'; ctx.fillRect(x - 2.5, y - 2.5, 5, 5); ctx.strokeRect(x - 2.5, y - 2.5, 5, 5); } }
    ctx.restore();
    const panel = el('div', null, ['▾ Names', '▾ Buildings', '&nbsp;&nbsp;&nbsp;Towers', '&nbsp;&nbsp;&nbsp;Blocks and flats', '&nbsp;&nbsp;&nbsp;Houses', '▾ Roads', '&nbsp;&nbsp;&nbsp;Motorways', '&nbsp;&nbsp;&nbsp;<b style="color:#1e7bff">Main roads</b>', '&nbsp;&nbsp;&nbsp;Streets', '▸ Rail and metro', '▸ Water', '▸ Ground'].map((t) => `<div style="padding:1.5px 8px;border-bottom:1px solid #eee">${t}</div>`).join(''), c);
    panel.style.cssText = 'position:absolute;left:306px;top:8px;width:134px;font:11px Inter;color:#333;background:#fafafa;border:1px solid #ddd'; }
  // 3. After Effects
  { const { c, ctx } = card('Animation', 'After Effects · Premiere · Resolve (as pictures)', 'Passes by kind, and paths for lines drawn on: a route along the streets, the metro, the city growing year by year.');
    const V = viewAround(add(area, [200, -300]), 2400, W, H - 46); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H - 46); ctx.clip(); drawCity(ctx, C, V, LOOKS.night, { labels: false });
    const mt = C.metro[1]; const pts = mt.line.map((p) => V.P(p)).filter(([x, y]) => x > -20 && y > -20 && x < W + 20 && y < H); const cut = Math.floor(pts.length * 0.62);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.shadowColor = '#5ee7ff'; ctx.shadowBlur = 12; ctx.strokeStyle = '#7ff0ff'; ctx.lineWidth = 4; ctx.beginPath(); pts.slice(0, cut).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); ctx.shadowBlur = 0; const [hx, hy] = pts[cut - 1]; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx, hy, 5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#232323'; ctx.fillRect(0, H - 46, W, 46); ctx.font = '600 10.5px Inter'; ctx.textAlign = 'left';
    [['Route (path)', 40, 300, '#3b8bd9'], ['Buildings by year', 0, 420, '#8a6bd1']].forEach(([n, x0, x1, col], i) => { ctx.fillStyle = '#bbb'; ctx.fillText(n, 8, H - 30 + i * 18); ctx.fillStyle = col; ctx.fillRect(120 + x0 * 0.7, H - 39 + i * 18, (x1 - x0) * 0.7, 11); });
    ctx.fillStyle = '#ff5a4f'; ctx.fillRect(120 + 0.62 * 300 * 0.7 + 28, H - 46, 2, 46);
    for (const x of [120 + 28, 120 + 238]) { ctx.save(); ctx.translate(x, H - 33.5); ctx.rotate(Math.PI / 4); ctx.fillStyle = '#ffd36a'; ctx.fillRect(-3.5, -3.5, 7, 7); ctx.restore(); } }
  // 4. 3D
  { const { c, ctx } = card('3D', 'Blender · Houdini · Unreal · Unity', 'glTF with every building raised to its height; OSM files for the city importers those programs already have (read about, not tried).');
    ctx.fillStyle = '#dfe7ee'; ctx.fillRect(0, 0, W, H); isoCity(ctx, C, W, H, add(C.station.c, [420, 380]), 230); }
  // 5. GIS
  { const { c, ctx } = card('Maps (GIS)', 'QGIS · ArcGIS', 'A GeoPackage: every road, block and building with its kind, floors, height, year built and year gone, in metres.');
    const V = viewAround(area, 900, W, H); drawCity(ctx, C, V, LOOKS.clean, { labels: false, hideBuildings: true });
    const ramp = rampOf([[1850, '#5b2c75'], [1900, '#b03f68'], [1950, '#e2684f'], [1990, '#f3ad5f'], [2030, '#f7d891']]); ctx.beginPath(); const B = standing(C, 2026).filter((b) => inBox(V, [b.c[0] - 40, b.c[1] - 40, b.c[0] + 40, b.c[1] + 40], 0)); for (const b of B) { ctx.fillStyle = rgb(ramp(b.y0)); ctx.beginPath(); polyPath(ctx, V, b.corners); ctx.fill(); }
    const rows = B.filter((b) => b.h > 8).slice(0, 5); const kinds = { block: 'flats', row: 'house', house: 'house', tower: 'tower', shed: 'shed', box: 'store', civic: 'civic', station: 'station' };
    const t = el('div', null, `<table style="border-collapse:collapse;font:10.5px Inter;background:#fff"><tr style="background:#eef1f4;font-weight:700">${['id', 'kind', 'floors', 'height', 'built', 'gone'].map((h) => `<td style="padding:2px 6px;border:1px solid #d9dee3">${h}</td>`).join('')}</tr>${rows.map((b, i) => `<tr>${[1040 + i * 17, kinds[b.k] ?? b.k, Math.max(1, Math.round(b.h / 3.2)), b.h.toFixed(0) + ' m', b.y0, b.y1 > 3000 ? '' : b.y1].map((v) => `<td style="padding:2px 6px;border:1px solid #d9dee3">${v}</td>`).join('')}</tr>`).join('')}</table>`, c);
    t.style.cssText = `position:absolute;right:8px;top:${H - 8 - 6 * 18 - 4}px;box-shadow:0 1px 4px rgba(0,0,0,.2)`;
    const lg = el('div', null, 'Built: <span style="display:inline-block;width:80px;height:8px;background:linear-gradient(90deg,#5b2c75,#b03f68,#e2684f,#f3ad5f,#f7d891)"></span> 1850 → 2030', c); lg.style.cssText = 'position:absolute;left:8px;top:8px;font:600 10.5px Inter;background:rgba(255,255,255,.9);padding:3px 7px'; }
  // 6. web and games
  { const { c, ctx } = card('Web and games', 'Web maps · game engines · Tiled', 'GeoJSON and map tiles for a web page; a tile map for 2D games; your kinds’ own names.');
    const V = viewAround(area, 1800, W, H); drawCity(ctx, C, V, LOOKS.clean); const T = 512 * V.s * 0.5; ctx.strokeStyle = 'rgba(20,115,230,0.7)'; ctx.lineWidth = 1; ctx.setLineDash([4, 3]);
    for (let x = ((-V.x0 * V.s) % T + T) % T; x < W; x += T) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); } for (let y = ((-V.y0 * V.s) % T + T) % T; y < H; y += T) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } ctx.setLineDash([]);
    chip(c, 'tile 14 / 8123 / 5402', 10, 10); }
  el('div', 'cap', 'Read about, not tried: Blender’s Blosm add-on and Houdini’s SideFX Labs read OSM files; Unreal’s old Street Map plugin is not kept up, so glTF is the safe way in. Photoshop, Illustrator, Inkscape and After Effects come with the flat maps (their step 3).', s).style.marginTop = '12px';
};

// ------------------------------------------------------------------ figure 9: the steps
SCENES.f9 = (C) => {
  const s = scene('f9', 'fig', 1440);
  el('h2', null, 'The steps: seven city steps on the finished flat maps, about twenty sessions', s);
  el('div', 'sub', 'A city is a flat map with the city tools. The flat maps’ five steps are built; the city steps take over their ground, roads, buildings, names, looks and Send to…, so nothing is built twice.', s);
  const card = (g, k, t, d, colour, status, statusColour) => {
    const c = el('div', 'card', `<div style="padding:10px 12px 12px;border-top:5px solid ${colour}"><div style="display:flex;align-items:center;gap:8px;margin-bottom:5px"><span style="font:700 11px Inter;color:#fff;background:${colour};padding:2px 6px;border-radius:2px">${k}</span><span style="font:600 11px Inter;color:${statusColour}">${status}</span></div><div style="font:700 15px Inter;margin-bottom:4px">${t}</div><div class="cap">${d}</div></div>`, g);
    c.style.minHeight = '118px';
  };
  const row = (label, sub, cols = 5) => { const h = el('div', null, `<b>${label}</b> <span style="color:#6b645c">${sub}</span>`, s); h.style.cssText = 'font:14px Inter;margin:14px 0 8px'; const g = el('div', null, null, s); g.style.cssText = `display:grid;grid-template-columns:repeat(${cols},1fr);gap:12px`; return g; };
  const flat = [
    ['F1', 'A real flat map', 'Any size and unit; the build bar; layers by kind; measured with 30,000 buildings', 'D381'],
    ['F2', 'Ground and water', 'Hills, coast, rivers and lakes for the city to sit on', 'D382'],
    ['F3', 'Send to…', 'Photoshop, Illustrator and Inkscape, After Effects', 'D384'],
    ['F4', 'Land, roads, buildings, names', 'Woods and fields; roads and streets; buildings; symbols; names', 'D385'],
    ['F5', 'Your pictures, the sheet', 'Photos and videos on the map; frame, legend, scale bar', 'D386'],
  ];
  const g1 = row('Flat maps', '(plan D380): five steps, built on 10 December');
  for (const [k, t, d, e] of flat) card(g1, k, t, d, '#8f877d', `✓ done (${e})`, '#2e7d32');
  const city = [
    ['C0', 'The tools to the left', 'Today’s flat maps: the bar of building steps along the top becomes a column of named tools on the left, with each tool’s choices in the panel beside it. Nothing else changes', 1],
    ['C1', 'City-size, kinds of your own', 'A flat map made city-size: <b>2 million buildings</b>, measured first. Your own kinds of lines, areas and buildings; any height, above or below ground; years on everything', 3],
    ['C2', 'Draw, connect, repeat; layouts', 'The pen joins what it meets, bridges and tunnels by itself; click two places and the app finds the way; stamps; repeat; guides and symmetry; <b>a layout of main roads</b> for a whole city, measured in real ones', 4],
    ['C3', 'Fill, with the first templates', 'Outline a place and choose what goes there: your recipes, and templates of <b>real city parts</b> (row houses, blocks round courtyards…), each tested beside real cities; try another; lock', 3],
    ['C4', 'Shores, sites, old towns; like there; find', 'Templates along a shore, a river or a road and for parks and squares; the old town inside a wall; fill “like there” from what you drew; find anything by a rule and change it all at once', 3],
    ['C5', 'Massive, and close in', 'Drawn piece by piece as you move; the <b>close-up</b> part of a kind (trees, pavements, roofs) and “make real”; numbers that follow a field you paint; speed measured again', 3],
    ['C6', 'Heights, time, 3D', 'The skyline in broad strokes, the side view, the tilted map; years spread between outlines, ground and sea by year; Blender and the others, QGIS, with your kinds’ own names', 3],
  ];
  let total = 0;
  const g2 = row('City maps', 'next: seven steps; the numbers of sessions are a guess', 4);
  for (const [k, t, d, n] of city) { total += n; card(g2, k, t, d, '#1473e6', `about ${n} session${n === 1 ? '' : 's'}`, '#6b645c'); }
  el('div', null, `<div style="display:flex;gap:28px;align-items:center;margin-top:18px;font:14px Inter">
    <span><span style="display:inline-block;width:12px;height:12px;background:#8f877d;margin-right:6px"></span><b>Flat maps</b>: the foundation, built</span>
    <span><span style="display:inline-block;width:12px;height:12px;background:#1473e6;margin-right:6px"></span><b>City maps</b>: about ${total} sessions</span>
    <span style="margin-left:auto"><b>A city you can lay out, draw, fill and lock: after C3, about 11 sessions</b></span></div>
    <div class="cap" style="margin-top:10px">Each step ends in something used in the app; tests, a decision entry and one look in the test browser at the user’s map size. Kept maps and planets never change, and nothing else in the app gets slower.</div>`, s);
};

// ------------------------------------------------------------------ figure 0: the rule (draw it, save it, repeat it)
SCENES.f0 = (C) => {
  const s = scene('f0', 'fig', 1440), Y = stationYards(C), v = Y.variants[0];
  el('h2', null, 'You invent; the app builds', s);
  el('div', 'sub', 'The app has abilities, not ideas of its own. Three moves make a city of any size: draw it, save it, repeat it.', s);
  const g = el('div', 'grid3', null, s), W = 448, H = 300;
  const xs = Y.poly.map((p) => p[0]), ys = Y.poly.map((p) => p[1]), cc = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2], span = Math.max(...xs) - Math.min(...xs) + 220;
  const panel = (num, title, text, draw) => { const card = el('div', 'card', null, g); card.style.position = 'relative'; const { ctx } = canvas(W, H, card); draw(ctx, card); el('div', 'panelcap', `<div class="h"><span class="num">${num}</span>${title}</div><div class="cap">${text}</div>`, card); };
  // what the maker drew by hand: a few streets and buildings in the empty yards
  const sc = add(Y.c, F0.at), R0 = F0.r;
  // (a part of the filled area, so that what was drawn is still there, untouched, when the app has filled round it)
  const clip = (line) => { let best = [], cur = []; for (const q of line) { if (dist(q, sc) < R0) cur.push(q); else { if (cur.length > best.length) best = cur; cur = []; } } return cur.length > best.length ? cur : best; };
  const S = { streets: v.M.streets.map((st) => ({ ...st, line: clip(st.line) })).filter((st) => st.line.length > 1 && lengthOf(st.line) > 60), bld: v.M.bld.filter((b) => dist(b.c, sc) < R0 * 0.8), trees: [] };
  const t0 = performance.now(); miniDistrict(Y.mask, { ...v.opts, start: Y.c, locked: [Y.lockB] }); const secs = (performance.now() - t0) / 1000;
  console.log('the yards filled in', secs.toFixed(2), 's;', 'sample:', S.streets.length, 'streets,', S.bld.length, 'buildings');
  const K = v.opts.kind, fl = (h) => Math.round(h / 3.4);
  const nodes = (ctx, V) => { ctx.save(); for (const st of S.streets) for (const p of [st.line[0], st.line[st.line.length - 1]]) { const [x, y] = V.P(p); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1473e6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); } ctx.restore(); };
  panel('1', 'Draw it', '<b>You</b> draw a few streets and buildings the way you want them: any shape, any size, any height. Here on the empty rail yards.', (ctx, card) => {
    const V = viewAround(cc, span, W, H); drawCity(ctx, C, V, LOOKS.atlas, { year: 2050, labels: false }); drawRedo(ctx, V, Y.mask, S, LOOKS.atlas, v.ground); nodes(ctx, V); chip(card, 'Drawn by you', 10, 10); });
  panel('2', 'Save it', 'The app measures what you drew. Every number is shown and yours to change; give it a name of your own. <span class="appdoes">Now it is one of your recipes.</span>', (ctx, card) => {
    const V = viewAround(sc, R0 * 2.9, W, H); drawCity(ctx, C, V, LOOKS.atlas, { year: 2050, labels: false }); drawRedo(ctx, V, Y.mask, S, LOOKS.atlas, v.ground);
    const pts = S.bld.flatMap((b) => obbCorners(b)).map((p) => V.P(p)), x0 = Math.min(...pts.map((p) => p[0])) - 8, y0 = Math.min(...pts.map((p) => p[1])) - 8, x1 = Math.max(...pts.map((p) => p[0])) + 8, y1 = Math.max(...pts.map((p) => p[1])) + 8;
    ctx.save(); ctx.strokeStyle = '#1473e6'; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]); ctx.strokeRect(x0, y0, x1 - x0, y1 - y0); ctx.restore();
    const f = el('div', 'float', `<b>Saved as yours</b> <span class="m">· you name it</span><br><span class="m">Streets ${v.opts.sep[0]} to ${v.opts.sep[1]} m apart, straight<br>Buildings ${K.w[0]} to ${K.w[1]} m wide, ${fl(K.h[0])} to ${fl(K.h[1])} floors,<br>at the street, side by side</span>`, card); f.style.cssText += `;left:10px;top:${H - 88}px;font-size:11.5px`; });
  panel('3', 'Repeat it', '<b>The app</b> fills the area you outline in the same manner, round what you locked (padlock). Not right? Change a number, or try another.', (ctx, card) => {
    const V = viewAround(cc, span, W, H); drawCity(ctx, C, V, LOOKS.atlas, { year: 2050, labels: false }); drawYards(ctx, C, V, Y, 0); nodes(ctx, V);
    const f = el('div', 'float', `<b>Filled like your example</b><br><span class="m">${v.M.bld.length} buildings · ${v.M.streets.length} streets · ${secs < 0.095 ? secs.toFixed(2) : secs.toFixed(1)} s in this concept</span>`, card); f.style.cssText += `;left:10px;top:${H - 56}px;font-size:11.5px`; });
  el('div', null, 'What the app never does', s).style.cssText = 'font:700 15px Inter;margin:20px 0 8px';
  const ng = el('div', null, null, s); ng.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:12px';
  for (const [t, d] of [
    ['Invent your world', 'No ready-made future, history or names: those are yours. Its templates are only common parts of real cities, used when you ask.'],
    ['Add what you did not ask for', 'Nothing appears on the map unless you asked for it, where you asked.'],
    ['Overrule you', 'No fixed order, no refused shapes, no forced realism, no warnings unless you ask. Every help can be switched off.'],
    ['Touch your work', 'What you drew or locked stays when anything around it is made again.'],
  ]) el('div', 'card', `<div style="padding:10px 12px 12px;border-top:4px solid #b7791f"><div style="font:700 14px Inter;margin-bottom:3px">${t}</div><div class="cap">${d}</div></div>`, ng);
  el('div', 'cap', 'What it always does: shows the result at once; undoes anything; keeps every version, and the same seed gives the same result; works on large areas in the background while you carry on.', s).style.marginTop = '10px';
};
const F0 = { at: [-250, -150], r: 150 };
// ------------------------------------------------------------------ pick a place, choose what goes there, make it yours (D388)
const SHORE = { sand: '#f6e6a9', foam: 'rgba(255,255,255,0.85)', walk: '#f6f1e8', walkEdge: '#c9bba4', wall: '#9a8d78', grass: '#cfe2b3', grassEdge: '#b4c596', path: '#f8f3e9', quay: '#e6e1d9', rail: '#b9afa0', pier: '#dbd1c1', pierEdge: '#a59985', ground: '#efeae1', hull: '#7b8793', deck: '#f5f4f0' };
/** A stretch of the bay's north shore: the kerb of the street behind it, the water's edge, and the outline drawn round both with the pen. */
function shoreGeom(C) {
  const P = prepCity(C); if (P.shore) return P.shore;
  const street = C.roads.find((r) => r.cls === 'local' && Math.abs(r.line[0][0] - 15401) < 4 && Math.abs(r.line[0][1] - 9090) < 4);
  const yOn = (line, x) => { for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return line[0][1]; };
  const X0 = 15940, X1 = 16770, st = 5, n = Math.round((X1 - X0) / st) + 1, xs = Array.from({ length: n }, (_, i) => X0 + i * st);
  const edge = (x) => { let a = 8700, b = 9700; for (let k = 0; k < 28; k++) { const m = (a + b) / 2; if (C.landF(x, m) > 0) a = m; else b = m; } return a; };
  const avg = (v, k) => v.map((_, i) => { let q = 0, c = 0; for (let j = Math.max(0, i - k); j <= Math.min(v.length - 1, i + k); j++) { q += v[j]; c++; } return q / c; });
  const yS = xs.map(edge), ySm = avg(yS, 14), yL = xs.map((x) => yOn(street.line, x) + street.w / 2 + 2.5), yW = avg(yS, 8).map((y) => y + 62), t = xs.map((x) => (x - X0) / (X1 - X0));
  // the water's edge of a made beach: a smooth bow that meets the old shore at both ends
  const bow = (extra = () => 0) => xs.map((_, i) => lerp(yS[i], ySm[i] + 22 * Math.sin(Math.PI * t[i]) ** 1.3 + extra(t[i]), smoothstep(0, 0.07, Math.min(t[i], 1 - t[i]))));
  const snap = [...xs.map((x, i) => [x, yL[i]]), ...xs.map((x, i) => [x, yW[i]]).reverse()];
  const N = perlin(31), ev = xs.map((_, i) => i).filter((i) => i % 6 === 0 || i === n - 1);
  const pen = chaikin([[X0 - 5, yL[0] - 1], ...ev.map((i) => [xs[i], yL[i] - 1.5 + 2 * N(xs[i] / 70, 1.3)]), [X1 + 6, yL[n - 1] - 1], [X1 + 4, yW[n - 1] + 3], ...ev.map((i) => [xs[i], yW[i] + 2 + 5 * N(xs[i] / 110, 7.7)]).reverse(), [X0 - 4, yW[0] + 2]], 2, true);
  const standing = P.all.filter((b) => b.y0 <= 2026 && b.y1 > 2026 && !b.reach && b.c[0] > X0 - 80 && b.c[0] < X1 + 80 && b.c[1] > 8800 && b.c[1] < 9200);
  const gone = standing.filter((b) => pointInPoly(b.c, snap)), cut = standing.filter((b) => !pointInPoly(b.c, snap) && b.corners.some((q) => pointInPoly(q, snap)));
  const idx = (x) => clamp(Math.round((x - X0) / st), 0, n - 1), depth = yS.map((y, i) => y - yL[i]);
  return (P.shore = { X0, X1, st, n, xs, yS, ySm, yL, yW, t, bow, yN: bow(), snap, pen, gone, cut, idx, depth, street });
}
/** One template (or several, each on its part) made inside the outline, drawn over the city and cut to the outline. */
function shoreLayer(ctx, C, V, parts, o = {}) {
  const G = shoreGeom(C), { xs, yL, yS, ySm, n, idx } = G, s = V.s, look = LOOKS.atlas, yN = o.yN ?? G.yN, W = o.walk ?? 12;
  const off = document.createElement('canvas'); off.width = Math.round(V.w * DPR); off.height = Math.round(V.h * DPR);
  const c = off.getContext('2d'); c.scale(DPR, DPR); c.lineJoin = 'round'; c.lineCap = 'butt';
  const X = (i, y) => V.P([xs[i], y]), tr = [], bl = [], later = [];
  const band = (f0, f1, fill, a, b) => { c.beginPath(); for (let i = a; i <= b; i++) { const [x, y] = X(i, f0(i)); i === a ? c.moveTo(x, y) : c.lineTo(x, y); } for (let i = b; i >= a; i--) { const [x, y] = X(i, f1(i)); c.lineTo(x, y); } c.closePath(); c.fillStyle = fill; c.fill(); };
  const line = (f, col, w, a, b) => { c.beginPath(); for (let i = a; i <= b; i++) { const [x, y] = X(i, f(i)); i === a ? c.moveTo(x, y) : c.lineTo(x, y); } c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
  const row = (f, every, a, b, r = 2.6, skip = null) => { for (let x = xs[a] + every / 2; x < xs[b]; x += every) { if (skip && skip(x)) continue; const i = idx(x); tr.push([[x, f(i)], r]); } };
  const gauss = (R) => Math.sqrt(-2 * Math.log(R() + 1e-9)) * Math.cos(2 * Math.PI * R());
  const dirAt = (f, i) => norm2([xs[Math.min(n - 1, i + 3)] - xs[Math.max(0, i - 3)], f(Math.min(n - 1, i + 3)) - f(Math.max(0, i - 3))]);
  const foam = (a, b) => line((i) => yN[i], SHORE.foam, Math.max(1.2, 2.4 * s), a, b);
  const inSq = (x) => o.square && Math.abs(x - o.square.x) < o.square.w / 2 + 2;
  c.fillStyle = look.sea; c.fillRect(0, 0, V.w, V.h);
  const K = {
    beach(a, b) { band((i) => yL[i], (i) => yN[i], SHORE.sand, a, b); foam(a, b); line((i) => yL[i] + 1, SHORE.wall, Math.max(1, 1.5 * s), a, b); },
    beachwalk(a, b) {
      band((i) => yL[i], (i) => yL[i] + W, SHORE.walk, a, b); band((i) => yL[i] + W, (i) => yN[i], SHORE.sand, a, b); foam(a, b);
      line((i) => yL[i] + W, SHORE.wall, Math.max(1, 1.5 * s), a, b);
      for (let x = xs[a] + 45; x < xs[b] - 20; x += 90) { if (inSq(x)) continue; const i = idx(x), [px, py] = V.P([x - 4, yL[i] + W - 0.5]); c.fillStyle = SHORE.walk; c.strokeStyle = SHORE.wall; c.lineWidth = 0.8; c.fillRect(px, py, 8 * s, 4.5 * s); c.strokeRect(px, py, 8 * s, 4.5 * s); }
      row((i) => yL[i] + 3, 10, a, b, 2.6, inSq); if (o.rows2) row((i) => yL[i] + W - 3.4, 10, a, b, 2.6, inSq);
    },
    walk(a, b) {
      const yQ = (i) => ySm[i] + 2;
      band((i) => yL[i], yQ, SHORE.ground, a, b); band((i) => yQ(i) - W, yQ, SHORE.walk, a, b);
      line((i) => yQ(i) - W, SHORE.walkEdge, 0.8, a, b); line(yQ, SHORE.wall, Math.max(1.3, 2 * s), a, b);
      row((i) => yQ(i) - W + 2.8, 10, a, b);
      // the first row: bigger than the houses behind and unequal; fronts on one line, side by side or a few metres apart
      const R = mulberry32(77); let x = xs[a] + 5;
      while (x < xs[b] - 16) { const w = clamp(Math.exp(Math.log(25) + 0.42 * gauss(R)), 13, 54), d = 20 + R() * 9; if (x + w > xs[b] - 3) break; const i = idx(x + w / 2); bl.push({ c: [x + w / 2, yQ(i) - W - 5 - d / 2], u: dirAt(yQ, i), a: w / 2, b: d / 2, h: 14 + R() * 18 }); x += w + (R() < 0.5 ? 0 : 4 + R() * 6); }
      for (let x2 = xs[a] + 4; x2 < xs[b]; x2 += 9) { const i = idx(x2); if (hash2(x2, 3, 8) < 0.4) tr.push([[x2, lerp(yL[i] + 5, yQ(i) - W - 40, hash2(x2, 1, 8))], 2.3 + hash2(x2, 2, 8) * 1.8]); }
    },
    park(a, b) {
      const yB = (i) => ySm[i] - 33, seam = o.seam ?? -99;
      band((i) => yL[i], yB, SHORE.grass, a, b); band(yB, (i) => yN[i], SHORE.sand, a, b); foam(a, b); line(yB, SHORE.grassEdge, 1, a, b);
      const yP = (i) => lerp((yL[i] + yB(i)) / 2 + 8 * Math.sin(xs[i] / 37), yL[i] + W / 2, smoothstep(seam - 16, seam, i));
      line(yP, SHORE.walkEdge, Math.max(2.4, 4.8 * s), a, b); line(yP, SHORE.path, Math.max(1.5, 3.4 * s), a, b);
      for (let i = a; i <= b; i += 2) for (let k = 0; k < 4; k++) { if (hash2(xs[i], k, 5) > 0.4) continue; const y = lerp(yL[i] + 4, yB(i) - 4, hash2(xs[i], k, 9)); if (Math.abs(y - yP(i)) < 5.5) continue; tr.push([[xs[i] + (hash2(xs[i], k, 3) - 0.5) * 8, y], 2.4 + hash2(xs[i], k, 4) * 2.2]); }
    },
    quay(a, b) {
      const ks = [0, Math.round((n - 1) * 0.36), Math.round((n - 1) * 0.7), n - 1], yK = ks.map((k) => ySm[k] + 7);
      const yQ = (i) => { for (let q = 1; q < ks.length; q++) if (i <= ks[q]) return lerp(yK[q - 1], yK[q], (i - ks[q - 1]) / (ks[q] - ks[q - 1])); return yK[3]; };
      band((i) => yL[i], yQ, SHORE.quay, a, b); line((i) => yQ(i) - 6, SHORE.rail, 0.8, a, b); line((i) => yQ(i) - 12, SHORE.rail, 0.8, a, b); line(yQ, '#7d7263', Math.max(1.5, 2.4 * s), a, b);
      c.fillStyle = '#6b6257'; for (let x = xs[a] + 9; x < xs[b]; x += 18) { const [px, py] = V.P([x, yQ(idx(x)) - 2.2]); c.beginPath(); c.arc(px, py, Math.max(0.9, 1 * s), 0, Math.PI * 2); c.fill(); }
      const R = mulberry32(5); let x = xs[a] + 12;
      while (x + 50 < xs[b]) { const w = 50 + R() * 30, d = 19 + R() * 6, i = idx(x + w / 2); if (x + w > xs[b] - 4) break; bl.push({ c: [x + w / 2, yQ(i) - 24 - d / 2], u: dirAt(yQ, i), a: w / 2, b: d / 2, h: 9 }); x += w + 14 + R() * 12; }
      for (const [xc, L, B] of [[16085, 96, 15], [16455, 124, 18], [16660, 70, 12]]) { if (xc < xs[a] || xc > xs[b]) continue; const i = idx(xc), u = dirAt(yQ, i), v = perp(u), cc = [xc, yQ(i) + 3.5 + B / 2];
        const pt = (p, q) => V.P([cc[0] + u[0] * p + v[0] * q, cc[1] + u[1] * p + v[1] * q]), poly = (pts, fill) => { c.beginPath(); pts.forEach(([p, q], k) => { const [px, py] = pt(p, q); k ? c.lineTo(px, py) : c.moveTo(px, py); }); c.closePath(); c.fillStyle = fill; c.fill(); };
        poly([[-L / 2, -B / 2], [L / 2 - B * 1.1, -B / 2], [L / 2, 0], [L / 2 - B * 1.1, B / 2], [-L / 2, B / 2]], SHORE.hull); poly([[-L / 2 + 2, -B / 2 + 1.8], [L / 2 - B * 1.2, -B / 2 + 1.8], [L / 2 - 5, 0], [L / 2 - B * 1.2, B / 2 - 1.8], [-L / 2 + 2, B / 2 - 1.8]], '#a9b2bb'); poly([[-L / 2 + 5, -B / 2 + 3], [-L / 2 + 5 + L * 0.16, -B / 2 + 3], [-L / 2 + 5 + L * 0.16, B / 2 - 3], [-L / 2 + 5, B / 2 - 3]], SHORE.deck); }
    },
    marina(a, b) {
      const yQ = (i) => ySm[i] + 3;
      band((i) => yL[i], yQ, SHORE.ground, a, b); band((i) => yQ(i) - 9, yQ, SHORE.walk, a, b); line((i) => yQ(i) - 9, SHORE.walkEdge, 0.8, a, b); line(yQ, SHORE.wall, Math.max(1.3, 2 * s), a, b);
      row((i) => yL[i] + 3, 12, a, b, 2.5);
      for (let x = xs[a] + 60; x + 40 < xs[b]; x += 172) { const i = idx(x), d = 15; bl.push({ c: [x, yQ(i) - 9 - 10 - d / 2], u: dirAt(yQ, i), a: 19, b: d / 2, h: 7 }); }
      for (let x = xs[a] + 34; x < xs[b] - 14; x += 62) { const i = idx(x), y0 = yQ(i), [px, py] = V.P([x - 1.6, y0]);
        c.fillStyle = SHORE.pier; c.fillRect(px, py, 3.2 * s, 50 * s);
        for (let d = 9; d <= 46; d += 8) { const [fx, fy] = V.P([x - 10, y0 + d]); c.fillRect(fx, fy, 20 * s, Math.max(0.8, 0.9 * s));
          for (const sd of [-1, 1]) { if (hash2(x, d * sd, 6) > 0.74) continue; const [bx, by] = V.P([x + sd * 6 - 3.9, y0 + d + 1.5]); c.fillStyle = '#ffffff'; c.strokeStyle = '#8b96a1'; c.lineWidth = 0.5; c.beginPath(); c.roundRect(bx, by, 7.8 * s, 2.7 * s, 1.2 * s); c.fill(); c.stroke(); c.fillStyle = SHORE.pier; } } }
      line((i) => ySm[i] + 57, '#b3a995', Math.max(2.4, 5.4 * s), Math.max(a, 3), Math.min(b, n - 13)); line((i) => ySm[i] + 57, '#cfc6b6', Math.max(1.6, 4 * s), Math.max(a, 3), Math.min(b, n - 13));
    },
  };
  for (const [kind, a, b] of parts) K[kind](a ?? 0, b ?? n - 1);
  if (o.square) { const q = o.square, i = idx(q.x), [px, py] = V.P([q.x - q.w / 2, yL[i]]); c.fillStyle = SHORE.walk; c.fillRect(px, py - 1, q.w * s, q.d * s + 1); c.strokeStyle = SHORE.wall; c.lineWidth = Math.max(1, 1.5 * s); c.beginPath(); c.moveTo(px, py + W * s); c.lineTo(px, py + q.d * s); c.lineTo(px + q.w * s, py + q.d * s); c.lineTo(px + q.w * s, py + W * s); c.stroke();
    for (const dx of [-q.w / 2 + 6, q.w / 2 - 6]) for (let dy = 8; dy < q.d - 4; dy += 10) tr.push([[q.x + dx, yL[i] + dy], 2.6]); }
  if (tr.length) { c.fillStyle = look.tree[0]; c.strokeStyle = look.tree[1]; c.lineWidth = 0.7; for (const [p, r] of tr) { const [x, y] = V.P(p); c.beginPath(); c.arc(x, y, Math.max(1.2, r * s), 0, Math.PI * 2); c.fill(); c.stroke(); } }
  if (bl.length) paintBuildings(c, V, bl, look);
  c.globalCompositeOperation = 'destination-in'; c.beginPath(); G.snap.forEach((p, k) => { const [x, y] = V.P(p); k ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); c.fillStyle = '#000'; c.fill();
  ctx.drawImage(off, 0, 0, V.w, V.h);
  if (G.cut.length) paintBuildings(ctx, V, G.cut, look);
  return { made: bl.length, trees: tr.length };
}
SCENES.f10 = (C) => {
  const s = scene('f10', 'fig', 1440), G = shoreGeom(C), look = LOOKS.atlas, { n, xs, yL, yS } = G;
  el('h2', null, 'Pick a place, choose what goes there, make it yours', s);
  el('div', 'sub', 'Ready-made templates are for the makers only, and only of common parts of real cities. Each is a starting point: every number and every line stays yours to change.', s);
  const g = el('div', 'grid2', null, s), W = 681, H = 318, cen = [(G.X0 + G.X1) / 2, 9004], span = 960;
  const r5 = (v) => Math.round(v / 5) * 5, mid = (f) => { const v = []; for (let i = Math.round(n * 0.08); i < n * 0.92; i++) v.push(f(i)); return [r5(Math.min(...v)), r5(Math.max(...v))]; };
  const city = (ctx, V, cleared) => { if (cleared) for (const b of G.gone) { b._y1 = b.y1; b.y1 = 0; } drawCity(ctx, C, V, look, { labels: false }); if (cleared) for (const b of G.gone) b.y1 = b._y1; };
  const outline = (ctx, V) => { ctx.save(); ctx.beginPath(); G.pen.forEach((p, k) => { const [x, y] = V.P(p); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); ctx.strokeStyle = 'rgba(20,115,230,0.6)'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.restore(); };
  const node = (ctx, V, p) => { const [x, y] = V.P(p); ctx.save(); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1473e6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore(); };
  const cap = (card, num, title, text) => el('div', 'panelcap', `<div class="h"><span class="num">${num}</span>${title}</div><div class="cap">${text}</div>`, card);
  const mapPanel = (num, title, text, draw) => { const card = el('div', 'card', null, g); card.style.position = 'relative'; const { ctx } = canvas(W, H, card); draw(ctx, card, viewAround(cen, span, W, H)); cap(card, num, title, text); };
  const dep = mid((i) => G.depth[i]);
  // 1 select
  mapPanel('1', 'Outline the place', '<b>You</b> draw round the stretch you want different, with the pen: land, water, or both. Here a row of houses by the bay.', (ctx, card, V) => {
    city(ctx, V, false); dashedPoly(ctx, V, G.pen); chip(card, 'Outlined with the pen', 10, 10);
    const f = el('div', 'float', `<b>The app reads the place</b><br><span class="m">${G.X1 - G.X0} m of shore · ${dep[0]} to ${dep[1]} m deep · a street behind · water in front</span>`, card); f.style.cssText += `;left:10px;top:${H - 56}px;font-size:11.5px`; });
  // 2 choose: what fits here, each drawn for this very stretch
  { const card = el('div', 'card', null, g); card.style.position = 'relative';
    const box = el('div', null, null, card); box.style.cssText = `height:${H}px;box-sizing:border-box;padding:10px 12px 0;background:#faf8f4`;
    const head = el('div', null, `<b style="font:700 13.5px Inter">What can go here</b><span style="color:#6b645c;font-size:12px;margin-left:8px">it touches the sea, so shore parts come first</span><span style="margin-left:auto;display:flex;gap:5px"><span class="tag">Fits here</span><span class="tag dark" style="background:#8a8278">Yours</span><span class="tag dark" style="background:#8a8278">All</span></span>`, box); head.style.cssText = 'display:flex;align-items:center;height:24px;margin-bottom:8px';
    const tg = el('div', null, null, box); tg.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:8px 10px';
    const tw = 212, th = 96, sand = mid((i) => G.yN[i] - yL[i]);
    const notes = { beach: `sand ${sand[0]} to ${sand[1]} m · a low wall`, beachwalk: `walk 12 m, trees · sand ${sand[0] - 10} to ${sand[1] - 10} m`, walk: 'sea wall · walk 12 m · a first row', park: 'sand 35 to 55 m · grass, a path', quay: 'straight edge · apron 22 m · sheds', marina: 'piers 50 m · berths · a quay walk' };
    for (const [kind, name] of [['beach', 'Beach'], ['beachwalk', 'Beach and coast walk'], ['walk', 'Coast walk'], ['park', 'Beach and park'], ['quay', 'Quay'], ['marina', 'Marina']]) {
      const on = kind === 'beachwalk', it = el('div', null, null, tg); it.style.cssText = `position:relative;background:#fff;border:${on ? '2px solid #1473e6' : '1px solid #d9d3ca'};margin:${on ? '-1px' : '0'}`;
      const { ctx } = canvas(tw - (on ? 2 : 0) + (on ? 2 : 0), th, it, ';width:100%'); const V = viewAround([16470, 9006], 300, tw, th); city(ctx, V, true); shoreLayer(ctx, C, V, [[kind]]);
      el('div', null, `<div style="font:600 12.5px Inter">${name}</div><div style="font-size:11px;color:#6b645c;white-space:nowrap;overflow:hidden">${notes[kind]}</div>`, it).style.cssText = 'padding:4px 7px 5px';
      if (on) { const tk = el('div', 'tag', 'Chosen', it); tk.style.cssText += ';position:absolute;right:5px;top:5px'; } }
    cap(card, '2', 'Choose what goes there', '<b>The app</b> offers what fits this place, each drawn for this very stretch: common parts of real cities, nothing invented. Your own templates come first; all the others are one click away.'); }
  // 3 made
  const sandW = mid((i) => G.yN[i] - yL[i] - 12);
  mapPanel('3', 'It is built there', '<b>The app</b> builds it inside your outline, fitted to this shore and to the street behind. Nothing outside the outline changes.', (ctx, card, V) => {
    city(ctx, V, true); shoreLayer(ctx, C, V, [['beachwalk']]); outline(ctx, V); chip(card, 'Beach and coast walk', 10, 10);
    const f = el('div', 'float', `<b>Its numbers, yours to change</b><br><span class="m">walk 12 m · trees every 10 m · steps every 90 m · sand ${sandW[0]} to ${sandW[1]} m<br>real beaches measured: sand 35 to 204 m wide</span>`, card); f.style.cssText += `;left:10px;top:${H - 72}px;font-size:11.5px`; });
  // 4 make it yours
  mapPanel('4', 'Make it yours', '<b>You</b> carry on any way you like: change a number, pull an edge, draw over it, give one part another template. Then save it as a template of your own.', (ctx, card, V) => {
    const seam = Math.round(n * 0.27), yN = G.bow((t) => 26 * Math.exp(-(((t - 0.8) / 0.13) ** 2))), sq = { x: 16236, w: 66, d: 46 }, iq = G.idx(sq.x);
    city(ctx, V, true); shoreLayer(ctx, C, V, [['park', 0, seam + 1], ['beachwalk', seam, n - 1]], { yN, walk: 18, rows2: true, square: sq, seam });
    // a pier drawn by hand: it may leave the outline, as anything drawn by hand may
    const y0 = yL[iq] + sq.d, y1 = yN[iq] + 78, [px, py] = V.P([sq.x - 3.5, y0]); ctx.fillStyle = SHORE.pier; ctx.strokeStyle = SHORE.pierEdge; ctx.lineWidth = 0.8; ctx.fillRect(px, py, 7 * V.s, (y1 - y0) * V.s); ctx.strokeRect(px, py, 7 * V.s, (y1 - y0) * V.s);
    const [ex, ey] = V.P([sq.x - 10, y1 - 4]); ctx.fillRect(ex, ey, 20 * V.s, 20 * V.s); ctx.strokeRect(ex, ey, 20 * V.s, 20 * V.s);
    outline(ctx, V);
    for (const t of [0.68, 0.76, 0.84, 0.92]) { const i = Math.round(t * (n - 1)); node(ctx, V, [xs[i], yN[i]]); }
    for (const p of [[sq.x - sq.w / 2, y0], [sq.x + sq.w / 2, y0], [sq.x, y1 + 16]]) node(ctx, V, p);
    const lab = (text, p, dx, dy, lead = true) => { const [x, y] = V.P(p); const c2 = chip(card, text, x + dx, y + dy); c2.style.fontSize = '11.5px'; c2.style.padding = '3px 7px';
      if (lead) { ctx.save(); ctx.strokeStyle = 'rgba(30,30,30,0.75)'; ctx.fillStyle = 'rgba(30,30,30,0.85)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx + 14, y + dy + 4); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill(); ctx.restore(); } };
    const im = Math.round(seam / 2), ie = Math.round(0.8 * (n - 1));
    lab('This part: Beach and park instead', [xs[im], (yL[im] + G.ySm[im] - 33) / 2 + 6], -112, 62);
    lab('Square and pier: drawn by you', [sq.x + 3.5, (y0 + y1) / 2 + 20], 16, -4, false);
    lab('Sand pulled wider by hand', [xs[ie], yN[ie] - 8], -40, 44);
    const f = el('div', 'float', `<b>Changed by you</b> <span class="m">· walk 12 → 18 m, two rows of trees</span><br><span style="color:#8ec0ff;font-weight:600">Save as my template…</span>`, card); f.style.cssText += `;left:10px;top:10px;font-size:11.5px`; });
};

// ------------------------------------------------------------------ figure 17: a layout for the whole city (the frame)
/** Six ways the main roads of a whole city run, each laid on this ground inside one outline (for the pictures). */
function frameKit(C) {
  const P = prepCity(C); if (P.frame) return P.frame;
  const G2 = WX / C.NX2, cen = [12300, 9300];
  const dSea = (x, y) => C.dSea[clamp(Math.floor(y / G2), 0, C.NY2 - 1) * C.NX2 + clamp(Math.floor(x / G2), 0, C.NX2 - 1)];
  const outline = chaikin([[1500, 11300], [1300, 8300], [3300, 5600], [6800, 3500], [11800, 2500], [16800, 3200], [20900, 4700], [22900, 7600], [22700, 11600], [19000, 12900], [15500, 13500], [12500, 13100], [8000, 12500], [4000, 13100]], 3, true);
  const westPart = chaikin([[1500, 11300], [1300, 8700], [3100, 8100], [5000, 8200], [6300, 9000], [6900, 11200], [4000, 13100]], 2, true);
  const N = perlin(41), N2 = perlin(77);
  const mk = (where) => {
    const inside = (p, big) => where(p) && C.watAt(p[0], p[1]) !== 1 && (big || C.hAt(p[0], p[1]) < 185);
    const clip = (line, big = false, least = 350, step = 60) => { const dense = []; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], n = Math.max(1, Math.ceil(dist(a, b) / step)); for (let k = 0; k < n; k++) dense.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } dense.push(line[line.length - 1]);
      const out = []; let cur = []; for (const q of dense) { if (inside(q, big)) cur.push(q); else { if (cur.length > 1 && lengthOf(cur) >= least) out.push(cur); cur = []; } } if (cur.length > 1 && lengthOf(cur) >= least) out.push(cur); return out; };
    const F = () => ({ main: [], big: [], dots: [], greens: [] });
    const warp = (p, amp, wave) => [p[0] + amp * N(p[0] / wave, p[1] / wave), p[1] + amp * N2(p[0] / wave, p[1] / wave)];
    const straight = (a, b, amp = 0, wave = 3000) => { const n = Math.ceil(dist(a, b) / 150), l = []; for (let k = 0; k <= n; k++) l.push(warp([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], amp, wave)); return l; };
    const gridLines = (th, sp, amp = 0, c0 = cen) => { const u = [Math.cos(th), Math.sin(th)], v = [-u[1], u[0]], out = [[], []]; for (let k = -20; k <= 20; k++) { out[0].push({ k, line: straight(add(add(c0, mul(v, k * sp)), mul(u, -26000)), add(add(c0, mul(v, k * sp)), mul(u, 26000)), amp) }); out[1].push({ k, line: straight(add(add(c0, mul(u, k * sp)), mul(v, -26000)), add(add(c0, mul(u, k * sp)), mul(v, 26000)), amp) }); } return out; };
    const ring = (r, a0 = 0, a1 = Math.PI * 2, wob = 0.035, ph = 1) => { const l = []; for (let a = a0; a <= a1 + 1e-6; a += 0.02) { const rr = r * (1 + wob * Math.sin(3 * a + ph) + wob * 0.6 * Math.sin(5 * a + 2 * ph)); l.push([cen[0] + rr * Math.cos(a), cen[1] + rr * Math.sin(a)]); } return l; };
    const kit = {};
    kit.grid = () => { const f = F(), [A, B] = gridLines(-0.14, 1600); for (const g of A) (g.k === -2 ? f.big : f.main).push(...clip(g.line, g.k === -2)); for (const g of B) (g.k === -2 || g.k === 4 ? f.big : f.main).push(...clip(g.line, g.k === -2 || g.k === 4));
      f.main.push(...clip(straight(add(cen, [300, -500]), [21500, 3500]))); f.main.push(...clip(straight(add(cen, [-600, -400]), [3000, 6200]))); return f; };
    kit.rings = (o = {}) => { const f = F(), radii = o.radii ?? [1600, 3300, 5300], n = o.n ?? 16; for (let k = 0; k < n; k++) { const a = (k + 0.5) / n * Math.PI * 2, bend = o.bend && o.bend[k];
        const l = []; for (let r = 500; r <= 14000; r += 200) { const aa = a + 0.05 * Math.sin(r / 2300 + k) + (bend ? bend(r) : 0); l.push([cen[0] + r * Math.cos(aa), cen[1] + r * Math.sin(aa)]); } f.main.push(...clip(l)); }
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, l = []; for (let r = radii[1]; r <= 14000; r += 200) { const aa = a + 0.04 * Math.sin(r / 1900 + k * 2); l.push([cen[0] + r * Math.cos(aa), cen[1] + r * Math.sin(aa)]); } f.main.push(...clip(l)); }
      radii.forEach((r, i) => (i === radii.length - 1 ? f.big : f.main).push(...clip(ring(r), i === radii.length - 1, 1500)));
      f.big.push(...clip(ring(o.outer ?? 8200, 0, Math.PI * 2, 0.03, 2), true, 2500)); f.main = f.main.filter((l) => lengthOf(l) > 700); f.dots.push(cen); return f; };
    kit.grown = () => { const f = F(), outs = [[1700, 9600], [3600, 5500], [7600, 3300], [11300, 2600], [15200, 3000], [19600, 4200], [22800, 7300], [22600, 10900], [12700, 12700]], R = mulberry32(11), sp = [];
      for (const t of outs) { const m1 = add(add(cen, mul(sub(t, cen), 0.33)), [(R() - 0.5) * 1300, (R() - 0.5) * 1300]), m2 = add(add(cen, mul(sub(t, cen), 0.68)), [(R() - 0.5) * 1700, (R() - 0.5) * 1700]); const l = spline([cen, m1, m2, t], 120); sp.push(l); f.main.push(...clip(l)); }
      const ang = (l) => { const q = l[Math.floor(l.length / 2)]; return Math.atan2(q[1] - cen[1], q[0] - cen[0]); }, order = sp.slice(0, 8);
      for (let i = 0; i + 1 < order.length; i++) { const A = order[i], B = order[i + 1]; for (let t = 0.16 + R() * 0.08; t < 0.97; t += 0.13 + R() * 0.12) { const pa = along(A, clamp(t + (R() - 0.5) * 0.08, 0.05, 0.98)).p, pb = along(B, clamp(t + (R() - 0.5) * 0.08, 0.05, 0.98)).p, mid = add(mul(add(pa, pb), 0.5), mul(norm2(sub(mul(add(pa, pb), 0.5), cen)), dist(pa, pb) * (0.08 + R() * 0.12))); f.main.push(...clip(spline([pa, mid, pb], 120))); } }
      for (const l of sp.slice(0, 8)) for (let t = 0.3 + R() * 0.2; t < 0.9; t += 0.22 + R() * 0.2) { const a = along(l, t), nrm = mul(perp(a.dir), R() < 0.5 ? 1 : -1), e = add(add(a.p, mul(nrm, 900 + R() * 900)), mul(a.dir, 500 * (R() - 0.3))); f.main.push(...clip(spline([a.p, add(a.p, mul(nrm, 400)), e], 100), false, 250)); }
      f.big.push(...clip(spline([[1400, 9900], [5200, 8200], [9300, 6300], [13300, 5600], [17500, 6500], [22800, 9300]], 150), true)); f.dots.push(cen); return f; };
    kit.shore = () => { const f = F(), nx = 300, ny = Math.round(nx * WY / WX), cw = WX / nx, v = new Float64Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[j * nx + i] = dSea((i + 0.5) * cw, (j + 0.5) * cw);
      [650, 1500, 2500, 3600, 4800].forEach((lv, q) => { for (const poly of d3.contours().size([nx, ny]).thresholds([lv])(v)[0].coordinates) for (const r of poly) { const l = chaikin(simplify(r.map(([x, y]) => [x * cw, y * cw]), 90), 2); (q === 2 ? f.big : f.main).push(...clip(l, q === 2, 600)); } });
      const grad = (p) => { const h = 260, gx = dSea(p[0] + h, p[1]) - dSea(p[0] - h, p[1]), gy = dSea(p[0], p[1] + h) - dSea(p[0], p[1] - h); return norm2([gx, gy]); };
      const first = d3.contours().size([nx, ny]).thresholds([200])(v)[0].coordinates; let run = 0;
      for (const poly of first) for (const r of poly) { const l = r.map(([x, y]) => [x * cw, y * cw]); for (let i = 1; i < l.length; i++) { run += dist(l[i - 1], l[i]); if (run < 1300) continue; run = 0; let q = l[i]; const cr = [q]; for (let k = 0; k < 60 && dSea(q[0], q[1]) < 4900; k++) { q = add(q, mul(grad(q), 100)); cr.push(q); } f.main.push(...clip(chaikin(simplify(cr, 40), 1), false, 500)); } }
      return f; };
    kit.mesh = () => { const f = F(); for (const x of [3600, 8600, 13900, 19200]) f.big.push(...clip(straight([x, -500], [x + 900, 15500], 650, 5200), true)); for (const y of [4700, 8200]) f.big.push(...clip(straight([-500, y + 500], [24500, y - 300], 600, 5600), true));
      const [A, B] = gridLines(0.05, 1250, 260); for (const g of [...A, ...B]) f.main.push(...clip(g.line)); for (const c of [[6200, 6500], [11300, 6400], [16400, 6400], [6300, 10300], [12200, 10300], [21300, 6600], [17200, 10100]]) if (inside(c)) f.dots.push(c); return f; };
    kit.sectors = () => { const f = F(), th = 0.36, sp = 2000, u = [Math.cos(th), Math.sin(th)], v = [-u[1], u[0]], [A, B] = gridLines(th, sp); for (const g of [...A, ...B]) f.main.push(...clip(g.line));
      for (let a = -12; a <= 12; a++) for (let b = -12; b <= 12; b++) { const c = add(add(cen, mul(u, (a + 0.5) * sp)), mul(v, (b + 0.5) * sp)), cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => add(add(c, mul(u, i * 800)), mul(v, j * 800))); if (cs.every((q) => inside(q))) { f.greens.push([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => add(add(c, mul(u, i * 330)), mul(v, j * 330)))); } }
      f.big.push(...clip(straight([1300, 9700], [23000, 8300], 500, 6000), true)); return f; };
    return kit;
  };
  P.frame = { cen, outline, westPart, all: mk((p) => pointInPoly(p, outline)), east: mk((p) => pointInPoly(p, outline) && !pointInPoly(p, westPart)), west: mk((p) => pointInPoly(p, westPart)) };
  return P.frame;
}
function drawFrame(ctx, V, f, o = {}) {
  const s = V.s, k = o.k ?? 1; ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(120,170,96,0.55)'; for (const g of f.greens) { ctx.beginPath(); g.forEach((p, i) => { const [x, y] = V.P(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); ctx.fill(); }
  const pass = (list, col, w) => { ctx.strokeStyle = col; ctx.lineWidth = w; for (const l of list) { ctx.beginPath(); linePath(ctx, V, l); ctx.stroke(); } };
  pass(f.main, 'rgba(255,255,255,0.55)', (2.6 * k)); pass(f.main, o.main ?? '#4f4a44', 1.15 * k); pass(f.big, '#ffffff', 4.6 * k); pass(f.big, '#dd7426', 2.9 * k);
  for (const d of f.dots) { const [x, y] = V.P(d); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1f1d1b'; ctx.lineWidth = 1.6 * k; ctx.beginPath(); ctx.arc(x, y, 3.6 * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
SCENES.f11 = (C) => {
  const s = scene('f11', 'fig', 1440), K = frameKit(C), W = 448, H = 280;
  el('h2', null, 'A layout for the whole city: pick one, then make it yours', s);
  el('div', 'sub', 'For a city too large to draw road by road. Each layout is a way real cities’ main roads run, measured from 24 of them. It lays only the main roads, as ordinary lines, inside the outline you drew and fitted to your ground.', s);
  const g = el('div', 'grid3', null, s);
  const dash = (ctx, V, poly, w = 1.2) => { ctx.save(); ctx.beginPath(); poly.forEach((p, i) => { const [x, y] = V.P(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); ctx.strokeStyle = '#1473e6'; ctx.lineWidth = w; ctx.setLineDash([5, 4]); ctx.stroke(); ctx.restore(); };
  const items = [
    ['grid', 'Grid of main roads', 'a main road every 1.6 km, turned to the shore; motorways and two old roads cut across', 'Chicago, Phoenix, Toronto'],
    ['rings', 'Rings and spokes', '16 roads out of the centre; rings 1.6, 3.3 and 5.3 km out; half a ring at 8 km', 'Moscow, Paris, Beijing, Houston'],
    ['grown', 'Grown along old roads', 'nine old roads to the ways out of the city, joined wherever it suited; a bypass', 'London, Tokyo, São Paulo, Rome'],
    ['shore', 'Along the shore', 'roads follow the shore, 0.7 to 4.8 km inland; cross streets every 1.3 km', 'Rio de Janeiro, Hong Kong, Dubai'],
    ['mesh', 'Mesh of motorways, many centres', 'motorways about 5 km apart, a main road every 1.25 km between them, six centres', 'Los Angeles, Houston'],
    ['sectors', 'Sectors', 'squares of 2 km between wide roads, each with a green middle', 'Islamabad'],
  ];
  for (const [key, name, nums, src] of items) {
    const on = key === 'rings', card = el('div', 'card', null, g); card.style.cssText = `position:relative;${on ? 'outline:2px solid #1473e6;outline-offset:-1px' : ''}`;
    const { ctx } = canvas(W, H, card); const V = View(0, 0, W, H, W / WX); drawGround(ctx, C, V, { contours: false }); drawFrame(ctx, V, K.all[key]()); dash(ctx, V, K.outline);
    if (on) { const tk = el('div', 'tag', 'Chosen', card); tk.style.cssText += ';position:absolute;right:8px;top:8px'; }
    el('div', 'panelcap', `<div class="h" style="font-size:14.5px">${name}</div><div class="cap">${nums}.<br><span style="color:#8a8178">Measured in: ${src}</span></div>`, card);
  }
  // made yours
  const row = el('div', null, null, s); row.style.cssText = 'display:grid;grid-template-columns:940px 1fr;gap:18px;margin-top:18px;align-items:start';
  const card = el('div', 'card', null, row); card.style.position = 'relative';
  const W2 = 940, H2 = 560, V = View(900, 1500, W2, H2, W2 / 22600), { ctx } = canvas(W2, H2, card);
  drawGround(ctx, C, V, { contours: false });
  const cen = K.cen, bend = { 11: (r) => -0.16 * smoothstep(1500, 6000, r) };
  const f = K.east.rings({ bend }), fw = K.west.grid();
  // the cell to fill next: between two spokes and two rings
  { const n = 16, a0 = (13 + 0.5) / n * Math.PI * 2, a1 = (14) / n * Math.PI * 2; ctx.save(); ctx.fillStyle = 'rgba(20,115,230,0.22)'; ctx.strokeStyle = '#1473e6'; ctx.lineWidth = 1.4; ctx.beginPath(); const pts = []; for (let a = a0; a <= a1 + 1e-6; a += 0.01) pts.push([cen[0] + 3300 * Math.cos(a), cen[1] + 3300 * Math.sin(a)]); for (let a = a1; a >= a0 - 1e-6; a -= 0.01) pts.push([cen[0] + 5300 * Math.cos(a), cen[1] + 5300 * Math.sin(a)]); pts.forEach((p, i) => { const [x, y] = V.P(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); ctx.fill(); ctx.restore(); }
  drawFrame(ctx, V, f, { k: 1.45 }); drawFrame(ctx, V, fw, { k: 1.45 });
  // a road drawn by hand, kept
  const own = spline([[14900, 8300], [16700, 7700], [18700, 8100], [20600, 8500], [22300, 8300]], 100); ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 5.4; ctx.lineCap = 'round'; ctx.beginPath(); linePath(ctx, V, own); ctx.stroke(); ctx.strokeStyle = '#1473e6'; ctx.lineWidth = 2.6; ctx.beginPath(); linePath(ctx, V, own); ctx.stroke(); ctx.restore();
  { const l = []; for (let r = 1700; r <= 6000; r += 200) { const aa = (11 + 0.5) / 16 * Math.PI * 2 + 0.05 * Math.sin(r / 2300 + 11) + bend[11](r); l.push([cen[0] + r * Math.cos(aa), cen[1] + r * Math.sin(aa)]); } ctx.save(); ctx.strokeStyle = '#1473e6'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); linePath(ctx, V, l); ctx.stroke(); ctx.restore(); }
  dash(ctx, V, K.outline, 1.5); dash(ctx, V, K.westPart, 1.5);
  const node = (p, r = 4.6) => { const [x, y] = V.P(p); ctx.save(); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1473e6'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore(); return [x, y]; };
  const lab = (text, p, dx, dy) => { const [x, y] = V.P(p); const c2 = chip(card, text, x + dx, y + dy); c2.style.fontSize = '12px'; c2.style.padding = '3px 8px'; ctx.save(); ctx.strokeStyle = 'rgba(30,30,30,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx + (dx < 0 ? c2.offsetWidth - 10 : 12), y + dy + (dy < 0 ? c2.offsetHeight - 2 : 3)); ctx.stroke(); ctx.restore(); };
  const pol = (r, a) => [cen[0] + r * Math.cos(a), cen[1] + r * Math.sin(a)];
  node(cen, 6); for (const r of [1600, 3300, 5300]) node(pol(r * (1 + 0.035 * Math.sin(3 * 5.35 + 1) + 0.021 * Math.sin(5 * 5.35 + 2)), 5.35));
  lab('Centre: drag it', cen, -150, 34); lab('Drag a ring in or out', pol(5300 * 1.0, 5.35), 70, -30); lab('Each cell is a place to fill', pol(4300, (13.75) / 16 * Math.PI * 2), -150, -112);
  lab('Bent by hand', pol(4700, (11.5) / 16 * Math.PI * 2 - 0.12), -150, -26); lab('A road you drew: kept', [19300, 8200], 20, -56); lab('This part: Grid instead', [3900, 10300], -40, -120);
  chip(card, 'Rings and spokes, made yours', 10, 10);
  // the panel
  const side = el('div', 'card', null, row); side.style.cssText = 'padding:13px 16px;display:flex;flex-direction:column;gap:7.5px;height:560px;box-sizing:border-box;overflow:hidden';
  el('div', null, '<b style="font:700 15px Inter">Its numbers, yours to change</b>', side);
  const fld = (k, v) => el('div', null, `<span style="color:#6b645c">${k}</span><span style="margin-left:auto;font-weight:600;text-align:right">${v}</span>`, side).style.cssText = 'display:flex;gap:10px;font-size:13px;border-bottom:1px solid #ece7df;padding-bottom:6px';
  fld('Centre', 'where you clicked'); fld('Roads out of the centre', '16'); fld('Rings', '3, at 1.6 · 3.3 · 5.3 km'); fld('Outer ring', 'half, at 8 km'); fld('A main road every', '1.3 km at most'); fld('On hills', 'thin out'); fld('At rivers', 'bridge'); fld('At the sea', 'stop'); fld('What is there already', 'keep, and join to it');
  el('div', null, '<span class="tag dark" style="background:#8a8178">◀</span> <b>Try another</b> 2 of 3 <span class="tag dark" style="background:#8a8178">▶</span><span style="margin-left:auto" class="tag">Keep this</span>', side).style.cssText = 'display:flex;align-items:center;gap:8px;font-size:13px;margin-top:2px';
  el('div', 'cap', '<b>You</b> drag the handles, bend or delete any road, draw your own, give one part another layout. <b>The app</b> lays no district, no centre of its own and no name: what goes into each cell is your next choice (Fill).', side);
  el('div', 'cap', '<span style="color:#8a8178">Real cities, measured: ring roads 4 to 21 km out, rings of streets on old walls 2.4 to 5.5 km out; 5 to 24 main roads cross a circle 6 km from the centre; a main road every 0.7 to 1.3 km where the city is dense. No real city is one layout alone, so a layout can be given part by part.</span>', side);
  el('div', null, '<span style="color:#1473e6;font-weight:600;font-size:13px">Save as my layout…</span>', side);
};

// ------------------------------------------------------------------ figure 18: heights
/** Heights as the skyline tool would set them: tall round the peaks, falling away; most buildings stay low; the
 *  larger a footprint, the taller it may go (as measured in Manhattan and Chicago). Returns a function that undoes it. */
function skylineSet(list, peaks) {
  for (const b of list) {
    const area = 4 * b.a * b.b; let top = 0; for (const k of peaks) top = Math.max(top, k.h * Math.exp(-Math.pow(dist(b.c, k.p) / k.fall, 1.7)));
    const big = clamp((area - 220) / 1500, 0, 1), low = 8 + 17 * hash2(b.c[0], b.c[1], 3), u = hash2(b.c[0], b.c[1], 9);
    b._h = b.h; b.h = Math.max(low, u < 0.16 + 0.62 * big ? top * (0.4 + 0.6 * hash2(b.c[1], b.c[0], 5)) : 0);
  }
  return () => { for (const b of list) { b.h = b._h; delete b._h; } };
}
SCENES.f12 = (C) => {
  const s = scene('f12', 'fig', 1440), P = prepCity(C), W = 681, H = 372, cen = [12420, 10080], span = 2500;
  el('h2', null, 'Heights: set them in broad strokes, see them from the side', s);
  el('div', 'sub', 'A side matter on a map, so it stays light. Every building has a height; one tool sets the heights of a whole district at once; three views show them. The plan stays where you work.', s);
  const g = el('div', 'grid2', null, s);
  const peaks = [{ p: [12330, 9960], h: 260, fall: 520 }, { p: [13080, 10470], h: 150, fall: 300 }];
  const A = [11998, 9775], B = [12871, 10263], ab = norm2(sub(B, A)), abn = perp(ab), L = dist(A, B);
  const near = P.all.filter((b) => b.y0 <= 2026 && b.y1 > 2026 && !b.reach && b.k !== 'park' && Math.abs(b.c[0] - cen[0]) < 2200 && Math.abs(b.c[1] - cen[1]) < 1700);
  const undo = skylineSet(near, peaks);
  const cap = (card, num, title, text) => el('div', 'panelcap', `<div class="h"><span class="num">${num}</span>${title}</div><div class="cap">${text}</div>`, card);
  const stats = (() => { const hs = near.filter((b) => dist(b.c, peaks[0].p) < 520).map((b) => b.h); return { n: hs.length, low: Math.round(100 * hs.filter((h) => h < 30).length / hs.length), over: hs.filter((h) => h >= 150).length }; })();
  // 1 the plan, with the tool's handles
  { const card = el('div', 'card', null, g); card.style.position = 'relative'; const { ctx } = canvas(W, H, card), V = viewAround(cen, span, W, H);
    drawCity(ctx, C, V, LOOKS.heights, { labels: false });
    ctx.save(); for (const k of peaks) { const [x, y] = V.P(k.p); ctx.strokeStyle = '#1473e6'; ctx.lineWidth = 1.4; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(x, y, k.fall * V.s, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = '#fff'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(x + k.fall * V.s, y, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    const [ax, ay] = V.P(A), [bx, by] = V.P(B); ctx.strokeStyle = '#111'; ctx.lineWidth = 1.6; ctx.setLineDash([7, 4]); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.setLineDash([]);
    for (const [x, y, t] of [[ax, ay, 'A'], [bx, by, 'B']]) { ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill(); haloText(ctx, t, x, y + 0.5, '700 11px Inter', '#fff', null); }
    ctx.restore();
    const lab = (text, p, dx, dy) => { const [x, y] = V.P(p); const c2 = chip(card, text, x + dx, y + dy); c2.style.fontSize = '11.5px'; c2.style.padding = '3px 7px'; };
    lab('Peak: 260 m · falls away over 520 m', peaks[0].p, -238, -84); lab('Peak: 150 m', peaks[1].p, 26, 30);
    chip(card, 'Heights by colour, shadows at 4 pm', 10, 10);
    const f = el('div', 'float', `<b>Skyline</b> <span class="m">· the numbers are yours</span><br><span class="m">tallest 260 m · falls away over 520 m · most stay low<br>the larger on the ground, the taller · set by hand: kept</span>`, card); f.style.cssText += `;left:10px;top:${H - 72}px;font-size:11.5px`;
    cap(card, '1', 'Set heights in broad strokes', `<b>You</b> click where the city peaks, and drag how high and how far it falls away; or brush, or type a height on one building. <b>The app</b> gives every building inside its height: here ${stats.low} % of the ${stats.n} buildings round the peak stay under 30 m and ${stats.over} rise over 150 m, as in real centres of towers.`); }
  // 2 the side view along the line
  { const card = el('div', 'card', null, g); card.style.position = 'relative'; const { ctx } = canvas(W, H, card);
    ctx.fillStyle = '#f7f5f1'; ctx.fillRect(0, 0, W, H);
    const k = (W - 70) / L, base = H - 54, x0 = 34, zs = 1;
    ctx.font = '500 10.5px Inter'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (const t of [100, 200, 300]) { const y = base - t * k * zs; ctx.strokeStyle = '#e2ddd4'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(W - 36, y); ctx.stroke(); ctx.fillStyle = '#8a8178'; ctx.fillText(t + ' m', W - 32, y); }
    const strip = near.map((b) => { const d = sub(b.c, A), u = d[0] * ab[0] + d[1] * ab[1], v = d[0] * abn[0] + d[1] * abn[1], half = Math.abs(b.u[0] * ab[0] + b.u[1] * ab[1]) * b.a + Math.abs(-b.u[1] * ab[0] + b.u[0] * ab[1]) * b.b; return { b, u, v, half }; }).filter((q) => Math.abs(q.v) < 260 && q.u > 0 && q.u < L).sort((p, q) => q.v - p.v);
    for (const q of strip) { const t = clamp((q.v + 260) / 520, 0, 1), gcol = Math.round(196 - 120 * (1 - t)); ctx.fillStyle = `rgb(${gcol},${gcol - 4},${gcol - 10})`; ctx.fillRect(x0 + (q.u - q.half) * k, base - q.b.h * k * zs, Math.max(1, 2 * q.half * k), q.b.h * k * zs); }
    ctx.strokeStyle = '#1f1d1b'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x0, base); ctx.lineTo(W - 36, base); ctx.stroke();
    for (const [x, t] of [[x0, 'A'], [x0 + L * k, 'B']]) { ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x, base + 20, 9, 0, Math.PI * 2); ctx.fill(); haloText(ctx, t, x, base + 20.5, '700 11px Inter', '#fff', null); }
    ctx.fillStyle = '#1f1d1b'; ctx.fillRect(x0 + 30, base + 18, 200 * k, 3); ctx.font = '500 10.5px Inter'; ctx.textAlign = 'left'; ctx.fillStyle = '#1f1d1b'; ctx.fillText('200 m', x0 + 36 + 200 * k, base + 20);
    // a top being dragged
    const tallest = strip.filter((q) => q.v < 120).sort((p, q) => q.b.h - p.b.h)[0];
    if (tallest) { const x = x0 + tallest.u * k, y = base - tallest.b.h * k * zs, y2 = y - 14; ctx.save(); ctx.strokeStyle = '#1473e6'; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.3; ctx.strokeRect(x - tallest.half * k, y2, 2 * tallest.half * k, y - y2); ctx.setLineDash([]); ctx.fillStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y2, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
      const c2 = chip(card, `Drag a top: ${Math.round(tallest.b.h)} → ${Math.round(tallest.b.h + 14 / k)} m`, x + 14, y2 - 22); c2.style.fontSize = '11.5px'; c2.style.padding = '3px 7px'; }
    chip(card, 'The side view from A to B · true heights', 10, 10);
    cap(card, '2', 'See it from the side', '<b>You</b> draw a line across the map; <b>the app</b> shows what stands along it, seen from the side, the near ones darker. Drag a top and the building is that high; the plan follows. On many levels the same view is a cut through decks and tunnels.'); }
  // 3 tilted
  { const card = el('div', 'card', null, g); card.style.position = 'relative'; const { ctx } = canvas(W, H, card); ctx.fillStyle = '#dfe7ec'; ctx.fillRect(0, 0, W, H); ctx.save(); ctx.translate(-160, 0); isoCity(ctx, C, 1000, 410, [12600, 10180], 640, 2026, 400); ctx.restore();
    chip(card, 'The same map, tilted', 10, 10);
    cap(card, '3', 'Tilt the map', 'The same things raised to their heights: for a look, for a shot, for a check. Nothing is drawn twice and nothing new to learn; 3D programs get the true heights (the plan’s Send to…).'); }
  // 4 what real skylines do
  { const card = el('div', 'card', null, g); card.style.position = 'relative'; const box = el('div', null, null, card); box.style.cssText = `height:${H}px;box-sizing:border-box;padding:14px 18px;background:#faf8f4;display:flex;flex-direction:column;gap:7px`;
    el('div', null, '<b style="font:700 14px Inter">What real skylines do</b> <span style="color:#6b645c;font-size:12.5px">· Manhattan below Central Park, 21,482 buildings</span>', box);
    const im = el('div', null, null, box); im.style.cssText = `height:58px;flex:none;background:#fbfaf7 url(../figures/16-real-skylines.jpg) no-repeat;background-size:${1800 * 0.62}px auto;background-position:${-735 * 0.62}px ${-262 * 0.62}px;border:1px solid #e4dfd6`;
    const li = (t) => el('div', null, '• ' + t, box).style.cssText = 'font-size:12.8px;line-height:1.36;color:#3b3631';
    li('<b>Most buildings are low</b>: half under 18 m, nine in ten under 50 m; the tallest 541 m.'); li('<b>A few hold most</b>: the tallest tenth holds 72 % of the building volume.');
    li('<b>Towers stand together</b>: 79 m from one tower of 150 m to the next; they stand in a quarter of the 250 m squares, and even there over half the buildings are under 30 m.');
    li('<b>The taller, the larger on the ground</b>: 168 m² under 30 m, 2,800 m² over 200 m.');
    { const ch = canvas(640, 100, box).ctx; ch.font = '700 12.5px Inter'; ch.fillStyle = '#1d1a17'; ch.textAlign = 'left'; ch.textBaseline = 'top'; ch.fillText('Heights fall away fast: round a tower of 200 m, nine buildings in ten are under', 0, 2);
      [['up to 150 m away', 136], ['150 to 300 m', 78], ['300 to 600 m', 50], ['600 m to 1 km', 38], ['1 to 2 km', 26]].forEach(([t, v], i) => { const x = 2 + i * 128, hh = v * 0.4, y0 = 82; ch.fillStyle = rgb(HRAMP(v)); ch.fillRect(x, y0 - hh, 46, hh); ch.fillStyle = '#1d1a17'; ch.font = '700 12.5px Inter'; ch.textBaseline = 'alphabetic'; ch.fillText(v + ' m', x + 52, y0 - 2); ch.fillStyle = '#6b645c'; ch.font = '500 11px Inter'; ch.textBaseline = 'top'; ch.fillText(t, x, y0 + 5); }); }
    cap(card, '4', 'The tool starts from the real thing', 'Its first numbers come from two real centres of towers, measured building by building (Manhattan, central Chicago; © OpenStreetMap contributors). They are a start: a city of yours may be all towers, or none.'); }
  undo();
};

// ------------------------------------------------------------------ figure 19: detail close in, and who holds what
/** A place of the pictures' own (not in the concept city): a polygon, less holes and the roads that are kept. */
function plainMask(poly, holes = [], kept = []) {
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), r = 4;
  const inside = (x, y) => pointInPoly([x, y], poly) && !holes.some((h) => pointInPoly([x, y], h)) && kept.every((k) => polyDist([x, y], k.line) > k.hw - 0.2);
  return { inside, x0, y0, r, nx: Math.ceil((Math.max(...xs) - x0) / r), ny: Math.ceil((Math.max(...ys) - y0) / r), kept, poly };
}
const CLOSE = { ground: '#efe9dd', lot: '#bfb3a2', pave: '#dcd7ce', kerb: '#b3ab9f', road: '#f8f6f2', mark: '#bdb5a8', garden: '#d3e3b9', hedge: '#8fae6c', yard: '#e6e0d5', tree: ['#9dc47d', '#6c9852'], lamp: '#4d4842', path: '#ece5d8' };
/** A made district drawn close in. Without `K`: only what is kept on the map. With it: the kind's close-up part too
 *  (pavements, lanes, trees, lamps, gardens, roofs), which is drawn from the kind's numbers and kept nowhere. */
function drawNear(ctx, V, M, K, o = {}) {
  const s = V.s, hw = o.hw ?? 5.5, back = o.back ?? 12, lines = M.streets.map((st) => st.line);
  const quad = (b) => { const c = obbCorners(b); ctx.moveTo(...V.P(c[0])); for (let q = 1; q < 4; q++) ctx.lineTo(...V.P(c[q])); ctx.closePath(); };
  const stroke = (w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w * s; ctx.beginPath(); for (const l of lines) linePath(ctx, V, l); ctx.stroke(); };
  const lot = (b) => ({ c: add(b.c, mul(b.n, (back - b.set) / 2)), u: b.u, a: b.a, b: b.b + (back + b.set) / 2 });
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'butt'; ctx.fillStyle = CLOSE.ground; ctx.fillRect(0, 0, V.w, V.h);
  if (K) { ctx.fillStyle = K.garden === 'paved' ? CLOSE.yard : CLOSE.garden; ctx.beginPath(); for (const b of M.bld) quad(lot(b)); ctx.fill(); }
  const hedged = K && K.garden === 'hedged'; ctx.strokeStyle = hedged ? CLOSE.hedge : CLOSE.lot; ctx.lineWidth = hedged ? Math.max(1, 0.4 * s) : 0.8; ctx.beginPath(); for (const b of M.bld) quad(lot(b)); ctx.stroke();
  if (!K) { stroke(2 * hw + 0.7, '#c6baa9'); stroke(2 * hw, '#ffffff'); } else {
    stroke(2 * hw, CLOSE.pave); stroke(2 * (hw - K.pave) + 0.5, CLOSE.kerb); stroke(2 * (hw - K.pave), CLOSE.road);
    if (K.lanes === 2) { ctx.setLineDash([3 * s, 4.5 * s]); stroke(0.22, CLOSE.mark); ctx.setLineDash([]); }
    ctx.strokeStyle = CLOSE.path; ctx.lineWidth = 1.1 * s; ctx.beginPath(); for (const b of M.bld) { ctx.moveTo(...V.P(add(b.c, mul(b.n, -b.b)))); ctx.lineTo(...V.P(add(b.c, mul(b.n, -b.b - b.set)))); } ctx.stroke();
  }
  paintBuildings(ctx, V, M.bld, LOOKS.atlas);
  let trees = [];
  if (K) {
    // roofs
    if (K.roof === 'pitched') { ctx.fillStyle = 'rgba(70,52,36,0.10)'; ctx.beginPath(); for (const b of M.bld) { const v = perp(b.u), sg = v[0] + v[1] > 0 ? 1 : -1; quad({ c: add(b.c, mul(v, sg * b.b / 2)), u: b.u, a: b.a, b: b.b / 2 }); } ctx.fill();
      ctx.strokeStyle = 'rgba(96,78,60,0.55)'; ctx.lineWidth = Math.max(0.8, 0.28 * s); ctx.beginPath(); for (const b of M.bld) { ctx.moveTo(...V.P(add(b.c, mul(b.u, -b.a)))); ctx.lineTo(...V.P(add(b.c, mul(b.u, b.a)))); } ctx.stroke(); }
    else { ctx.strokeStyle = 'rgba(96,78,60,0.40)'; ctx.lineWidth = Math.max(0.7, 0.2 * s); ctx.beginPath(); for (const b of M.bld) quad({ ...b, a: b.a - 0.9, b: b.b - 0.9 }); ctx.stroke(); }
    // trees and lamps along the kerbs, not at the crossings
    const crossing = (p, self) => lines.some((l) => l !== self && polyDist(p, l) < hw + 3.5);
    const lamps = [];
    for (const l of lines) { const cum = cumLen(l), L = cum[cum.length - 1];
      if (K.tree) for (const side of K.sides) for (let d = K.tree * 0.55; d < L; d += K.tree) { const a = atLen(l, cum, d), p = add(a.p, mul(perp(a.dir), side * (hw - K.pave + 0.95))); if (!crossing(p, l)) trees.push([p, K.crown * (0.85 + 0.3 * hash2(p[0], p[1], 2))]); }
      for (let d = K.lamp * 0.3, i = 0; d < L; d += K.lamp, i++) { const a = atLen(l, cum, d), p = add(a.p, mul(perp(a.dir), (i % 2 ? 1 : -1) * (hw - 0.55))); if (!crossing(p, l)) lamps.push(p); } }
    if (o.treeEdit) trees = o.treeEdit(trees);
    ctx.fillStyle = 'rgba(60,70,40,0.20)'; ctx.beginPath(); for (const [p, r] of trees) { const [x, y] = V.P([p[0] + r * 0.3, p[1] + r * 0.38]); ctx.moveTo(x + r * s, y); ctx.arc(x, y, r * s, 0, Math.PI * 2); } ctx.fill();
    ctx.fillStyle = CLOSE.tree[0]; ctx.strokeStyle = CLOSE.tree[1]; ctx.lineWidth = Math.max(0.6, 0.18 * s); for (const [p, r] of trees) { const [x, y] = V.P(p); ctx.beginPath(); ctx.arc(x, y, r * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); for (const [p, r] of trees) { const [x, y] = V.P([p[0] - r * 0.25, p[1] - r * 0.28]); ctx.moveTo(x + r * 0.45 * s, y); ctx.arc(x, y, r * 0.45 * s, 0, Math.PI * 2); } ctx.fill();
    ctx.fillStyle = CLOSE.lamp; ctx.beginPath(); for (const p of lamps) { const [x, y] = V.P(p); ctx.moveTo(x + 0.38 * s, y); ctx.arc(x, y, Math.max(1.1, 0.38 * s), 0, Math.PI * 2); } ctx.fill();
  }
  ctx.restore(); return trees;
}
SCENES.f13 = (C) => {
  const s = scene('f13', 'fig', 1440), W = 681, H = 372;
  el('h2', null, 'Hyper detail on a massive map: kept where it matters, drawn from the kind close in', s);
  el('div', 'sub', 'A city of a million buildings cannot keep every tree and kerb one by one, and nobody could tend them. So the map keeps the structure, and each kind carries a “Close up” part with open numbers, which the app draws when you come near.', s);
  const rect = [[2000, 2000], [2540, 2000], [2540, 2340], [2000, 2340]];
  const M = miniDistrict(plainMask(rect), { seed: 3, start: [2262, 2166], sep: [64.5, 150], seeds: 0, dir: lineDir(0.10, 0), frontOn: [0], kind: { w: [6.4, 8.6], d: [10, 11.5], set: [3.6, 4.2], gap: [0, 0.2], h: [8, 10] } });
  const V = viewAround([2262, 2170], 232, W, H), o = { back: 12 };
  const K1 = { pave: 2.2, lanes: 2, tree: 14, sides: [1], crown: 2.3, lamp: 28, garden: 'hedged', roof: 'pitched' };
  const K2 = { pave: 3.7, lanes: 1, tree: 8, sides: [1, -1], crown: 3.0, lamp: 20, garden: 'paved', roof: 'flat' };
  const seen = M.bld.filter((b) => { const [x, y] = V.P(b.c); return x > 0 && y > 0 && x < W && y < H; }).length;
  const g = el('div', 'grid2', null, s);
  const cap = (card, num, title, text) => el('div', 'panelcap', `<div class="h"><span class="num">${num}</span>${title}</div><div class="cap">${text}</div>`, card);
  const num = (card, lines, x, y) => { const f = el('div', 'float', lines, card); f.style.cssText += `;left:${x}px;top:${y}px;font-size:11.5px;line-height:1.45`; return f; };
  { const card = el('div', 'card', null, g); card.style.position = 'relative'; const { ctx } = canvas(W, H, card); drawNear(ctx, V, M, null, o); scaleBar(ctx, 16, H - 16, V.s, 50);
    chip(card, 'Kept on the map', 10, 10);
    cap(card, '1', 'The structure is kept', `Every street, lot and building, with its height, kind and years (${seen} buildings in this view of 230 m). Made once, when you keep a fill; from then on it never changes by itself, and a print or an export gives exactly this.`); }
  { const card = el('div', 'card', null, g); card.style.position = 'relative'; const { ctx } = canvas(W, H, card); const t = drawNear(ctx, V, M, K1, o);
    chip(card, 'The same place, with its kind’s close-up', 10, 10);
    num(card, '<b>Close up</b> <span class="m">· Rows of houses · the numbers are yours</span><br><span class="m">pavement 2.2 m · two lanes · a tree every 14 m, one side · a lamp every 28 m<br>gardens hedged · roofs pitched, ridge along the street</span>', 10, H - 74);
    cap(card, '2', 'The fine detail is drawn from the kind', 'Pavements, kerbs, lanes, trees, lamps, hedges, paths to the doors, roofs. They are not kept one by one: the kind says how they go, so a city of any size stays light, and they are the same every time you come back.'); }
  { const card = el('div', 'card', null, g); card.style.position = 'relative'; const { ctx } = canvas(W, H, card); drawNear(ctx, V, M, K2, o);
    chip(card, 'One change to the kind', 10, 10);
    num(card, '<b>Close up</b> <span class="m">· Rows of houses</span><br><span class="m">pavement <b style="color:#7db7ff">3.7 m</b> · <b style="color:#7db7ff">one lane</b> · a tree every <b style="color:#7db7ff">8 m, both sides</b> · a lamp every <b style="color:#7db7ff">20 m</b><br>yards <b style="color:#7db7ff">paved</b> · roofs <b style="color:#7db7ff">flat</b></span>', 10, H - 74);
    cap(card, '3', 'Change the kind once and every street follows', 'Here: wider pavements, one lane, trees on both sides, flat roofs, paved yards. Every street of that kind in the whole city shows it at once. Nothing was made again and nothing kept was touched.'); }
  { const card = el('div', 'card', null, g); card.style.position = 'relative'; const { ctx } = canvas(W, H, card);
    // one stretch of street made real: its trees become things; one is moved, one taken out
    const st = M.streets.filter((q) => q.fam === 0).map((q) => q.line).sort((a, b) => polyDist([2262, 2170], a) - polyDist([2262, 2170], b))[0];
    const cum = cumLen(st), L = cum[cum.length - 1]; let mid = 0, md = 1e9; for (let d = 0; d < L; d += 4) { const a = atLen(st, cum, d), dd = dist(a.p, [2262, 2170]); if (dd < md) { md = dd; mid = d; } }
    const part = []; for (let d = mid - 52; d <= mid + 52; d += 4) part.push(atLen(st, cum, d).p);
    const band = [...offsetLine(part, 7.2), ...offsetLine(part, -7.2).reverse()], real = [], gone = [];
    const edit = (trees) => { const inB = trees.filter(([p]) => pointInPoly(p, band)); inB.sort((a, b) => a[0][0] - b[0][0]); const out = trees.filter((t) => !inB.includes(t)); inB.forEach((t, i) => { if (i === 2) { gone.push(t); return; } if (i === 5) { const moved = [[t[0][0] + 5.5, t[0][1] - 0.4], t[1]]; real.push({ t: moved, from: t[0] }); out.push(moved); return; } real.push({ t }); out.push(t); }); return out; };
    drawNear(ctx, V, M, K1, { ...o, treeEdit: edit });
    ctx.save(); dashedPoly(ctx, V, band, '#1473e6', 'rgba(20,115,230,0.07)');
    for (const { t, from } of real) { const [x, y] = V.P(t[0]); ctx.strokeStyle = '#1473e6'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(x, y, t[1] * V.s + 2, 0, Math.PI * 2); ctx.stroke(); if (from) { const [fx, fy] = V.P(from); ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(fx, fy, t[1] * V.s, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(fx + 5, fy - 9); ctx.lineTo(x - 5, y - 9); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - 5, y - 9); ctx.lineTo(x - 10, y - 12); ctx.moveTo(x - 5, y - 9); ctx.lineTo(x - 10, y - 6); ctx.stroke(); } }
    for (const t of gone) { const [x, y] = V.P(t[0]); ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x - 5, y - 5); ctx.lineTo(x + 5, y + 5); ctx.moveTo(x + 5, y - 5); ctx.lineTo(x - 5, y + 5); ctx.stroke(); }
    ctx.restore();
    const lab = (text, p, dx, dy) => { const [x, y] = V.P(p); const c2 = chip(card, text, x + dx, y + dy); c2.style.fontSize = '11.5px'; c2.style.padding = '3px 7px'; };
    if (real.length) { lab(`Made real: ${real.length} trees, now things on the map`, part[0], 0, -44); const mv = real.find((q) => q.from); if (mv) lab('One moved', mv.t[0], -18, 16); if (gone.length) lab('One taken out', gone[0][0], -40, 16); }
    chip(card, 'Where you touch it', 10, 10);
    cap(card, '4', 'Touch it and it is yours', '<b>Make real</b> turns the close-up of a street, a block or a whole district into ordinary things, kept on the map: move one, take one out, give them years. Everything else still follows the kind.'); }
  // who holds what
  el('div', null, '<b style="font:700 16px Inter">Made by the app, held by you: every part of the making</b>', s).style.margin = '18px 0 8px';
  const kit = [
    ['Where', 'Only inside the outline you drew, or along the line you drew.'],
    ['What', 'The kind, template or recipe you chose; never one the app picked.'],
    ['How much', 'All of it, or one part: only the streets, the lots, the buildings or the heights.'],
    ['The numbers', 'Open, with their units. Each may follow a field you paint: denser here, lower there.'],
    ['Chance', 'Try another gives a new draw. Each draw has a number, so you can come back to it.'],
    ['What is there', 'Kept and joined to. What you locked or changed by hand is never touched.'],
    ['Afterwards', 'Ordinary things: move, change, delete. Or make it again with one number changed.'],
    ['Never by itself', 'Nothing is made, moved or refitted unasked. A kept city never changes.'],
    ['How deep', 'The close-up follows the kind until you make it real.'],
  ];
  const kg = el('div', null, null, s); kg.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:10px';
  for (const [t, d] of kit) el('div', 'card', `<div style="padding:8px 12px 9px"><div style="font:700 14px Inter">${t}</div><div class="cap" style="margin-top:2px">${d}</div></div>`, kg);
};

// ------------------------------------------------------------------ figure 20: any era with the same tools
/** A walled town of the pictures' own: the wall, gates, two main lanes, the market and the church are "drawn by
 *  hand"; the lanes and houses are filled inside with numbers measured in real walled towns (real/oldtowns.py). */
function walledTown() {
  const c = [1000, 1000], N = 18, wall = [];
  const rad = (t) => 232 * (1 + 0.13 * Math.cos(2 * t + 0.6) + 0.06 * Math.cos(3 * t - 1.0) + 0.035 * Math.cos(5 * t + 2));
  for (let i = 0; i < N; i++) { const t = (i + 0.5) / N * Math.PI * 2; wall.push([c[0] + rad(t) * Math.cos(t), c[1] + rad(t) * Math.sin(t)]); }
  const gate = (i) => { const a = wall[i], b = wall[(i + 1) % N], m = mul(add(a, b), 0.5), n = norm2(sub(m, c)); return { p: m, n, d: norm2(sub(b, a)) }; };
  const G = { e: gate(17), s: gate(4), w: gate(8), n: gate(12) }, out = (g, k) => add(g.p, mul(g.n, k));
  const main = [
    { line: spline([out(G.w, 190), out(G.w, 30), G.w.p, [c[0] - 70, c[1] - 18], [c[0] + 40, c[1] - 30], G.e.p, out(G.e, 30), out(G.e, 190)], 8), hw: 3.6 },
    { line: spline([out(G.n, 190), out(G.n, 30), G.n.p, [c[0] - 25, c[1] - 95], [c[0] - 12, c[1] + 60], G.s.p, out(G.s, 30), out(G.s, 190)], 8), hw: 3.6 },
  ];
  const sq = { c: [c[0] + 26, c[1] + 1], u: [1, 0], a: 39, b: 25 }, square = obbCorners(sq);
  const edges = [{ line: [square[3], square[2]], hw: 0.3 }, { line: [square[2], square[1]], hw: 0.3 }];
  const church = { c: [sq.c[0] + 17, sq.c[1] + 4], u: [1, 0], a: 17, b: 7.5, h: 22 }, tower = { c: [sq.c[0] - 3.5, sq.c[1] + 4], u: [1, 0], a: 4.5, b: 4.5, h: 40 };
  const mask = plainMask(wall, [square], [...main, ...edges]);
  const hw = 2.4, M = miniDistrict(mask, { seed: 11, start: [c[0] - 90, c[1] + 70], sep: [46, 76], hw, dir: lineDir(0.22, 0.6, 170, 11), kind: { w: [5.5, 10], d: [8, 12], set: [0, 0.5], gap: [0, 0.25], h: [7, 12] } });
  let area = 0, len = 0; for (let i = 0; i < N; i++) { const a = wall[i], b = wall[(i + 1) % N]; area += a[0] * b[1] - b[0] * a[1]; len += dist(a, b); } area = Math.abs(area) / 2;
  const built = M.bld.reduce((t, b) => t + 4 * b.a * b.b, 0) + 4 * church.a * church.b;
  return { c, wall, G, main, sq, square, church, tower, M, hw, ha: area / 1e4, wallKm: len / 1000, built: built / area };
}
function drawOldTown(ctx, V, T) {
  const s = V.s, roof = { ...LOOKS.atlas, bld: '#dcbfa2', bldEdge: '#a88a6e' };
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.fillStyle = '#e3e7cd'; ctx.fillRect(0, 0, V.w, V.h);
  // fields, faintly
  ctx.strokeStyle = 'rgba(150,160,110,0.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); for (let k = -12; k < 26; k++) { ctx.moveTo(k * 46, 0); ctx.lineTo(k * 46 + V.h * 0.5, V.h); } ctx.stroke();
  const roads = (w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); for (const m of T.main) linePath(ctx, V, m.line); ctx.stroke(); };
  roads(7.2 * s + 2, '#bfb596'); roads(7.2 * s, '#f6f0e2');
  ctx.fillStyle = '#ece2cf'; ctx.beginPath(); polyPath(ctx, V, T.wall); ctx.fill();
  ctx.strokeStyle = '#faf5ea'; ctx.lineWidth = Math.max(1.6, 2 * T.hw * s); ctx.beginPath(); for (const st of T.M.streets) linePath(ctx, V, st.line); ctx.stroke();
  ctx.save(); ctx.beginPath(); polyPath(ctx, V, T.wall); ctx.clip(); roads(7.2 * s, '#faf5ea'); ctx.restore();
  ctx.fillStyle = '#f7f0df'; ctx.strokeStyle = '#d8ccb4'; ctx.lineWidth = 1; ctx.beginPath(); polyPath(ctx, V, T.square); ctx.fill(); ctx.stroke();
  paintBuildings(ctx, V, T.M.bld, roof);
  paintBuildings(ctx, V, [T.church, T.tower], { ...LOOKS.atlas, bld: '#b9a48c', bldEdge: '#7d6b58' });
  // the wall, its towers and gates
  ctx.strokeStyle = '#6a5e4f'; ctx.lineWidth = Math.max(3, 3.4 * s); ctx.beginPath(); polyPath(ctx, V, T.wall); ctx.stroke();
  ctx.fillStyle = '#6a5e4f'; for (const p of T.wall) { const [x, y] = V.P(p); ctx.beginPath(); ctx.arc(x, y, Math.max(3.2, 5 * s), 0, Math.PI * 2); ctx.fill(); }
  for (const g of Object.values(T.G)) { const a = V.P(add(g.p, mul(g.d, -4.6))), b = V.P(add(g.p, mul(g.d, 4.6))); ctx.strokeStyle = '#faf5ea'; ctx.lineWidth = Math.max(3, 3.4 * s) + 2; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
    ctx.fillStyle = '#4f453a'; for (const q of [-7.5, 7.5]) { const [x, y] = V.P(add(g.p, mul(g.d, q))); ctx.fillRect(x - Math.max(3, 4 * s), y - Math.max(3, 4 * s), Math.max(6, 8 * s), Math.max(6, 8 * s)); } }
  ctx.restore();
}
/** A plan no real city has: one slice drawn and filled, repeated eight times round a centre by the symmetry guide. */
function ringCity() {
  const c = [1000, 1000], R = 345, n = 8, wedge = Math.PI * 2 / n, rings = [70, 125, 190, 250, 310], green = [196, 244];
  const arc = (r, a0, a1) => { const pts = [], k = Math.max(2, Math.ceil(r * (a1 - a0) / 6)); for (let i = 0; i <= k; i++) { const t = a0 + (a1 - a0) * i / k; pts.push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]); } return pts; };
  const ray = (t, r0, r1) => [[c[0] + r0 * Math.cos(t), c[1] + r0 * Math.sin(t)], [c[0] + r1 * Math.cos(t), c[1] + r1 * Math.sin(t)]];
  const spokes = [[0, 38, 6], [wedge / 2, 70, 5], [wedge / 4, 190, 4], [3 * wedge / 4, 190, 4]];
  const kept = [...rings.map((r) => ({ line: arc(r, -0.06, wedge + 0.06), hw: 5 })), ...spokes.map(([t, r0, hw]) => ({ line: ray(t, r0, R), hw })), { line: ray(wedge, 38, R), hw: 6 }];
  const inside = (x, y) => { const dx = x - c[0], dy = y - c[1], r = Math.hypot(dx, dy), t = Math.atan2(dy, dx); return r > 40 && r < R && t > 0 && t < wedge && !(r > green[0] && r < green[1]) && kept.every((k) => polyDist([x, y], k.line) > k.hw - 0.2); };
  const M = miniDistrict({ inside, x0: c[0], y0: c[1], r: 4, nx: 90, ny: 90, kept, poly: [] }, { seed: 5, sep: [0, 0], families: [], start: c, dir: () => [1, 0], kind: { w: [13, 24], d: [11, 16], set: [1.5, 2.5], gap: [2.5, 5], h: [10, 14] } });
  const rot = (p, a) => { const dx = p[0] - c[0], dy = p[1] - c[1], cs = Math.cos(a), sn = Math.sin(a); return [c[0] + dx * cs - dy * sn, c[1] + dx * sn + dy * cs]; }, rotv = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
  const all = [];
  for (const b of M.bld) { const r = dist(b.c, c), kind = r < 125 ? 0 : r < 196 ? 1 : 2, u = hash2(b.c[0], b.c[1], 4); b.kind = kind; b.h = kind === 0 ? 90 + 150 * u : kind === 1 ? 28 + 40 * u : 9 + 7 * u; }
  for (let k = 0; k < n; k++) for (const b of M.bld) all.push({ ...b, c: rot(b.c, k * wedge), u: rotv(b.u, k * wedge) });
  const lines = rings.map((r) => ({ line: arc(r, 0, Math.PI * 2), hw: 5 }));
  for (let k = 0; k < n; k++) for (const [t, r0, hw] of spokes) lines.push({ line: ray(t + k * wedge, r0, R), hw });
  return { c, R, n, wedge, rings, green, all, lines, slice: M.bld.length, arc, ray };
}
function paintKinds(ctx, V, list, cols) {
  const s = V.s; ctx.fillStyle = 'rgba(50,48,70,0.24)'; ctx.beginPath(); for (const b of list) { const k = Math.min(b.h, 400) * 0.16 * s; shadowOf(ctx, V, obbCorners(b), k * 0.75, k, b.h >= 30); } ctx.fill('nonzero');
  ctx.lineWidth = Math.max(0.5, 0.35 * s); for (const b of list) { const [f, e] = cols[b.kind], c = obbCorners(b); ctx.fillStyle = f; ctx.strokeStyle = e; ctx.beginPath(); ctx.moveTo(...V.P(c[0])); for (let q = 1; q < 4; q++) ctx.lineTo(...V.P(c[q])); ctx.closePath(); ctx.fill(); ctx.stroke(); }
}
SCENES.f14 = (C) => {
  const s = scene('f14', 'fig', 1440), W = 448, H = 400;
  el('h2', null, 'From a walled town to a city no one has built: the same tools', s);
  el('div', 'sub', 'Nothing in the tools belongs to an era. The makers know lines, areas and numbers; what a thing is, how it looks and when it stood is yours.', s);
  const g = el('div', 'grid3', null, s);
  const cap = (card, title, text) => el('div', 'panelcap', `<div class="h">${title}</div><div class="cap">${text}</div>`, card);
  const lab = (card, V, text, p, dx, dy) => { const [x, y] = V.P(p); const c2 = chip(card, text, x + dx, y + dy); c2.style.fontSize = '11.5px'; c2.style.padding = '3px 7px'; return c2; };
  const dot = (ctx, V, p) => { const [x, y] = V.P(p); ctx.save(); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1473e6'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore(); };
  // 1 a walled town
  { const T = walledTown(), card = el('div', 'card', null, g); card.style.position = 'relative'; const { ctx } = canvas(W, H, card), V = viewAround([T.c[0] + 4, T.c[1] + 6], 690, W, H);
    drawOldTown(ctx, V, T);
    ctx.save(); ctx.strokeStyle = '#1473e6'; ctx.lineWidth = 1.8; ctx.setLineDash([5, 3]); ctx.beginPath(); for (const b of [T.church]) { const c = obbCorners({ ...b, a: b.a + 2.5, b: b.b + 2.5 }); ctx.moveTo(...V.P(c[0])); for (let q = 1; q < 4; q++) ctx.lineTo(...V.P(c[q])); ctx.closePath(); } ctx.stroke(); ctx.restore();
    for (const gt of Object.values(T.G)) dot(ctx, V, gt.p);
    lab(card, V, 'Gate: where you clicked', T.G.n.p, 12, -26); lab(card, V, 'Market and church: placed by hand', T.sq.c, -70, 34); lab(card, V, 'The wall: a kind of line of yours', T.wall[2], -150, 12);
    chip(card, 'A walled town', 10, 10); scaleBar(ctx, 16, H - 16, V.s, 100);
    cap(card, 'A walled town', `<b>You</b> draw the wall and click the gates, draw the two main lanes, place the market and the church. <b>The app</b> fills the rest from the template <i>Old town inside a wall</i>: lanes 3 to 7 m, blocks about 60 × 100 m, a third to a half built on, as measured in 15 real walled towns. Here: ${T.ha.toFixed(0)} hectares, a wall of ${T.wallKm.toFixed(1)} km, ${fmt(T.M.bld.length)} houses, ${Math.round(100 * T.built)} % built on.`); }
  // 2 a city of today
  { const card = el('div', 'card', null, g); card.style.position = 'relative'; const { ctx } = canvas(W, H, card), V = viewAround([12480, 10060], 1500, W, H);
    drawCity(ctx, C, V, LOOKS.atlas, { labels: false }); chip(card, 'A city of today', 10, 10); scaleBar(ctx, 16, H - 16, V.s, 200);
    cap(card, 'A city of today', '<b>You</b> pick a layout for the main roads, fill its cells from templates measured in real cities (blocks in a grid, rows of houses, towers in a park), and set the skyline in broad strokes. <b>The app</b> lays the streets, lots and buildings, and joins them to what is there.'); }
  // 3 a city of your own
  { const T = ringCity(), card = el('div', 'card', null, g); card.style.position = 'relative'; const { ctx } = canvas(W, H, card), V = viewAround(T.c, 800, W, H), s2 = V.s;
    ctx.fillStyle = '#e9ecef'; ctx.fillRect(0, 0, W, H);
    const [cx, cy] = V.P(T.c); ctx.fillStyle = '#f4f3f0'; ctx.beginPath(); ctx.arc(cx, cy, T.R * s2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#bfe0c2'; ctx.beginPath(); ctx.arc(cx, cy, T.green[1] * s2, 0, Math.PI * 2); ctx.arc(cx, cy, T.green[0] * s2, 0, Math.PI * 2, true); ctx.fill('evenodd');
    ctx.lineCap = 'butt'; for (const pass of [0, 1]) for (const l of T.lines) { ctx.strokeStyle = pass ? '#ffffff' : '#c9c6d2'; ctx.lineWidth = 2 * l.hw * s2 + (pass ? 0 : 1.4); ctx.beginPath(); linePath(ctx, V, l.line); ctx.stroke(); }
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#c9c6d2'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, 40 * s2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    paintKinds(ctx, V, T.all, [['#8f7fd0', '#5f4fa3'], ['#58b5a9', '#2f857a'], ['#ecd297', '#b99a55']]);
    // the one thing placed by hand, in the middle
    ctx.fillStyle = 'rgba(50,48,70,0.24)'; ctx.beginPath(); ctx.arc(cx + 20, cy + 26, 21 * s2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#3d3566'; ctx.strokeStyle = '#211c3f'; ctx.beginPath(); ctx.arc(cx, cy, 21 * s2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // the guide
    ctx.save(); ctx.fillStyle = 'rgba(20,115,230,0.10)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, (T.R + 16) * s2, 0, T.wedge); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#1473e6'; ctx.lineWidth = 1.2; ctx.setLineDash([6, 4]); for (let k = 0; k < T.n; k++) { const [x, y] = V.P(T.ray(k * T.wedge, 0, T.R + 22)[1]); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke(); } ctx.restore();
    dot(ctx, V, T.c);
    lab(card, V, 'You draw this slice', T.ray(T.wedge / 2, 0, T.R + 4)[1], -112, 6); lab(card, V, 'The guide repeats it 8 times', T.ray(-Math.PI / 4, 0, T.R)[1], -128, -34);
    chip(card, 'A city of your own', 10, 10); scaleBar(ctx, 16, H - 16, V.s, 100);
    cap(card, 'A city of your own', `<b>You</b> set a guide, eight ways round a centre, and draw and fill one slice (${T.slice} buildings); the other seven follow as you work. The three kinds, their colours and heights are yours, and so is the open ring. <b>The app</b> brings no future of its own: there is no template here, only the tools.`); }
  const kit = [
    ['Kinds are yours', 'A maker never asks what a thing is: a wall, a canal, a raised road. Name it; give it a width, a look, a level.'],
    ['Templates are only numbers', 'Measured in real places, old and new. Open one, change it, save your own. None for the future: that is yours.'],
    ['Guides and symmetry', 'Straight, round, mirrored, any number of times round a centre: for plans no real city has.'],
    ['One map, all its years', 'The walled town of one year and the towers of another can be one map: every thing has its years.'],
  ];
  const kg = el('div', null, null, s); kg.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:16px';
  for (const [t, d] of kit) el('div', 'card', `<div style="padding:8px 12px 9px"><div style="font:700 14px Inter">${t}</div><div class="cap" style="margin-top:2px">${d}</div></div>`, kg);
};
