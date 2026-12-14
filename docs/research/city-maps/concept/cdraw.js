'use strict';
/* global Z, ZN, WX, WY */
// Draws the concept city in several looks, at any scale and year (not the app's code).
const ZNAME = Object.fromEntries(Object.entries(Z).map(([k, v]) => [v, k]));
const hexRGB = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rampOf = (stops) => { const S = stops.map(([v, c]) => [v, hexRGB(c)]); return (v) => { if (v <= S[0][0]) return S[0][1]; for (let i = 1; i < S.length; i++) if (v <= S[i][0]) { const t = (v - S[i - 1][0]) / (S[i][0] - S[i - 1][0]); return S[i - 1][1].map((c, k) => Math.round(c + (S[i][1][k] - c) * t)); } return S[S.length - 1][1]; }; };
const rgb = (a) => `rgb(${a[0]},${a[1]},${a[2]})`;

const LOOKS = {
  atlas: {
    title: 'Atlas', sea: '#a6c9e2', river: '#a6c9e2', land: '#f1ede4', pave: '#e7e1d7', shade: 0.42,
    zone: { FOREST: '#bdd59f', FARM: '#ebe8d3', PARK: '#cbe2b0', CBD: '#ebe1d8', SUBCENTRE: '#ece2d8', MIXED: '#eee4d9', ROW: '#efe6db', ESTATE: '#ece5dc', SUBURB: '#f2ece2', NEWTOWER: '#ebe1d8', INDUSTRY: '#e2dde7', PORT: '#dbd7e0', AIRPORT: '#e4e2dc', RAIL: '#dcd6cf', CIVIC: '#ecdcbf', CEMETERY: '#d0dec1', FUTURE: '#e7def1' },
    roads: { motorway: ['#f2a35c', '#a35a22'], arterial: ['#fde6a6', '#c49f57'], secondary: ['#ffffff', '#bfae94'], local: ['#ffffff', '#cbc0b0'], close: ['#ffffff', '#cbc0b0'], bulb: ['#ffffff', '#cbc0b0'] },
    farLocal: '#dcd3c5', rail: ['#615c58', '#ffffff'], bld: '#ddd5cb', bldEdge: '#b9ad9e', ink: '#2a2521', halo: 'rgba(255,252,246,0.92)', waterInk: '#2f6894', runway: '#a7a29a', apron: '#cdc8c0', tree: ['#a9c98a', '#86a96a'], parking: '#dcd8d2', bridge: '#8a7d70',
  },
  clean: {
    title: 'Clean web', sea: '#aadaff', river: '#aadaff', land: '#f5f4f1', pave: '#eeedea', shade: 0.0,
    zone: { FOREST: '#c8e6c0', FARM: '#f1f1ea', PARK: '#c6e8c4', CBD: '#f1ece6', SUBCENTRE: '#f1ece6', MIXED: '#f3f0ec', ROW: '#f3f1ee', ESTATE: '#f3f1ee', SUBURB: '#f5f4f1', NEWTOWER: '#f1ece6', INDUSTRY: '#ecebf0', PORT: '#e9e8ee', AIRPORT: '#ebebeb', RAIL: '#e8e6e3', CIVIC: '#f3ece1', CEMETERY: '#d7ead2', FUTURE: '#efe9f6' },
    roads: { motorway: ['#fdd77a', '#e3a93a'], arterial: ['#ffffff', '#d8d6d0'], secondary: ['#ffffff', '#dedcd6'], local: ['#ffffff', '#e2e0db'], close: ['#ffffff', '#e2e0db'], bulb: ['#ffffff', '#e2e0db'] },
    farLocal: '#ffffff', rail: ['#9b9894', '#ffffff'], bld: '#e6e3df', bldEdge: '#d2cec8', ink: '#3c4043', halo: 'rgba(255,255,255,0.95)', waterInk: '#4a7fb5', runway: '#cfcfcf', apron: '#e1e1e1', tree: null, parking: '#e9e8e6', bridge: '#c9c6c0',
  },
  night: {
    title: 'Night', sea: '#05080d', river: '#05080d', land: '#10141b', pave: '#10141b', shade: 0.0, dark: true, glow: true,
    zone: { FOREST: '#0d1310', FARM: '#11151a', PARK: '#0f1612', CBD: '#161a22', SUBCENTRE: '#151921', MIXED: '#151920', ROW: '#14181f', ESTATE: '#14181f', SUBURB: '#12161d', NEWTOWER: '#161a22', INDUSTRY: '#13161d', PORT: '#14171e', AIRPORT: '#12151b', RAIL: '#12151b', CIVIC: '#15181f', CEMETERY: '#0f1512', FUTURE: '#18162a' },
    roads: { motorway: ['#ffd27c', null], arterial: ['#f0a640', null], secondary: ['#c47a2a', null], local: ['#9a5c1f', null], close: ['#8a521b', null], bulb: ['#8a521b', null] },
    farLocal: '#7a4a18', rail: ['#3a4a66', null], bld: '#1b2029', bldEdge: null, ink: '#e8e2d6', halo: 'rgba(5,8,13,0.85)', waterInk: '#7fa3c7', runway: '#2a2e36', apron: '#1a1e25', tree: null, parking: '#191d24', bridge: '#4b4f58', lights: '#ffd890',
  },
  figure: {
    title: 'Figure-ground', sea: '#d9e0e6', river: '#d9e0e6', land: '#ffffff', pave: '#ffffff', shade: 0,
    zone: Object.fromEntries(Object.keys(Z).map((k) => [k, ['PARK', 'FOREST', 'CEMETERY'].includes(k) ? '#eef2ea' : '#ffffff'])),
    roads: null, farLocal: null, rail: null, bld: '#141414', bldEdge: null, ink: '#141414', halo: 'rgba(255,255,255,0.9)', waterInk: '#6e7f8f', runway: '#d8d8d8', apron: '#f0f0f0', tree: null, parking: '#f4f4f4', bridge: '#bbbbbb', noRoads: true,
  },
  zoning: {
    title: 'Planning', sea: '#c8dcea', river: '#c8dcea', land: '#f7f6f3', pave: '#ffffff', shade: 0,
    zone: { FOREST: '#a7d595', FARM: '#eef3dc', PARK: '#8fcd79', CBD: '#e2625a', SUBCENTRE: '#e77f63', MIXED: '#f2ad63', ROW: '#f8dd86', ESTATE: '#f0c86c', SUBURB: '#fbeaa2', NEWTOWER: '#ea8c7d', INDUSTRY: '#b39bd6', PORT: '#9a85c6', AIRPORT: '#c7c7c7', RAIL: '#bdbdbd', CIVIC: '#85b3df', CEMETERY: '#a9cf99', FUTURE: '#d38ad9' },
    roads: { motorway: ['#ffffff', '#8a8a8a'], arterial: ['#ffffff', '#a8a8a8'], secondary: ['#ffffff', '#b8b8b8'], local: ['#ffffff', null], close: ['#ffffff', null], bulb: ['#ffffff', null] },
    farLocal: '#ffffff', rail: ['#777777', null], bld: 'rgba(60,40,30,0.16)', bldEdge: null, ink: '#222', halo: 'rgba(255,255,255,0.9)', waterInk: '#3b6f98', runway: '#a9a9a9', apron: '#bcbcbc', tree: null, parking: 'rgba(0,0,0,0.06)', bridge: '#8a8a8a',
  },
  heights: {
    title: 'Heights', sea: '#cfdbe4', river: '#cfdbe4', land: '#f2f1ee', pave: '#f6f5f2', shade: 0.25,
    zone: Object.fromEntries(Object.keys(Z).map((k) => [k, ['PARK', 'FOREST', 'CEMETERY'].includes(k) ? '#dfe8d6' : k === 'FARM' ? '#efeee8' : '#ecebe8'])),
    roads: { motorway: ['#ffffff', '#b9b6b0'], arterial: ['#ffffff', '#cfccc6'], secondary: ['#ffffff', '#d8d5cf'], local: ['#ffffff', null], close: ['#ffffff', null], bulb: ['#ffffff', null] },
    farLocal: '#ffffff', rail: ['#9a9690', null], bld: null, bldEdge: null, ink: '#2b2b2b', halo: 'rgba(255,255,255,0.92)', waterInk: '#5a7a92', runway: '#cfcfcf', apron: '#e0e0e0', tree: null, parking: '#e8e7e3', bridge: '#b5b2ac', byHeight: true, shadows: true,
  },
  transit: {
    title: 'Transit', sea: '#d4e2ec', river: '#d4e2ec', land: '#f3f2ef', pave: '#f3f2ef', shade: 0,
    zone: Object.fromEntries(Object.keys(Z).map((k) => [k, ['PARK', 'FOREST', 'CEMETERY'].includes(k) ? '#e2ebdc' : k === 'FARM' ? '#f0f0ea' : '#ecebe8'])),
    roads: { motorway: ['#ffffff', '#c9c6c0'], arterial: ['#ffffff', null], secondary: ['#ffffff', null], local: ['#ffffff', null], close: ['#ffffff', null], bulb: ['#ffffff', null] },
    farLocal: '#fafaf8', rail: ['#55524e', null], bld: '#e2e0dc', bldEdge: null, ink: '#222', halo: 'rgba(255,255,255,0.95)', waterInk: '#5f7f99', runway: '#d6d6d6', apron: '#e4e4e4', tree: null, parking: '#ebeae7', bridge: '#c4c1bb', metro: true,
  },
  neon: {
    title: 'Neon future', sea: '#04030d', river: '#04030d', land: '#0c0a19', pave: '#0c0a19', shade: 0, dark: true, glow: true,
    zone: Object.fromEntries(Object.keys(Z).map((k) => [k, ['PARK', 'FOREST', 'CEMETERY'].includes(k) ? '#0b1416' : '#100d20'])),
    roads: { motorway: ['#38f0ff', null], arterial: ['#ff4fd8', null], secondary: ['#9a4dff', null], local: ['#5a3aa8', null], close: ['#4a2f8c', null], bulb: ['#4a2f8c', null] },
    farLocal: '#3d2a78', rail: ['#26c6a6', null], bld: '#191431', bldEdge: '#6d4cff', ink: '#e9f7ff', halo: 'rgba(4,3,13,0.85)', waterInk: '#57d2ff', runway: '#1d1838', apron: '#141029', tree: null, parking: '#141029', bridge: '#38f0ff', lights: '#9ff3ff', neon: true,
  },
  blueprint: {
    title: 'Blueprint', sea: '#0d355f', river: '#0d355f', land: '#134a80', pave: '#134a80', shade: 0, dark: true,
    zone: Object.fromEntries(Object.keys(Z).map((k) => [k, '#134a80'])),
    roads: { motorway: ['rgba(255,255,255,0.95)', null], arterial: ['rgba(255,255,255,0.85)', null], secondary: ['rgba(255,255,255,0.7)', null], local: ['rgba(255,255,255,0.55)', null], close: ['rgba(255,255,255,0.5)', null], bulb: ['rgba(255,255,255,0.5)', null] },
    farLocal: 'rgba(255,255,255,0.35)', rail: ['rgba(255,255,255,0.8)', null], bld: 'rgba(255,255,255,0.10)', bldEdge: 'rgba(255,255,255,0.75)', ink: '#ffffff', halo: 'rgba(13,53,95,0.9)', waterInk: '#bcd8f5', runway: 'rgba(255,255,255,0.3)', apron: 'rgba(255,255,255,0.08)', tree: null, parking: 'rgba(255,255,255,0.05)', bridge: '#ffffff', outlineRoads: true,
  },
};
const HRAMP = rampOf([[0, '#f6ecd2'], [9, '#f7d891'], [22, '#f3ad5f'], [50, '#e2684f'], [120, '#b03f68'], [250, '#5b2c75'], [450, '#2a1a4a']]);

// ------------------------------------------------------------------ prepared once per city
function prepCity(C) {
  if (C._p) return C._p;
  const P = {};
  // buildings sorted into 400 m cells
  P.cell = 400; P.cols = Math.ceil(WX / P.cell); P.rows = Math.ceil(WY / P.cell); P.grid = Array.from({ length: P.cols * P.rows }, () => []);
  const all = C.buildings.concat(C.reachBld.map((b) => ({ ...b, reach: true })));
  P.all = all;
  all.forEach((b, i) => { b.corners = obbCorners(b); const ci = clamp(Math.floor(b.c[0] / P.cell), 0, P.cols - 1), cj = clamp(Math.floor(b.c[1] / P.cell), 0, P.rows - 1); P.grid[cj * P.cols + ci].push(i); });
  for (const r of C.roads.concat(C.reachRoads)) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of r.line) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); } r.bb = [x0, y0, x1, y1]; }
  // made land: 1.. index of C.madeLand, plus Reach
  P.made = C.madeLand.concat([{ poly: C.reach.poly, year: C.reach.year, reach: true }]);
  // hill shading (50 m)
  const { H, NX5, NY5, G5 } = C, sc = document.createElement('canvas'); sc.width = NX5; sc.height = NY5;
  const sx = sc.getContext('2d'), img = sx.createImageData(NX5, NY5), L = norm2([-1, -1]);
  for (let j = 0; j < NY5; j++) for (let i = 0; i < NX5; i++) {
    const k = j * NX5 + i, hx = (H[Math.min(k + 1, k - i + NX5 - 1)] - H[Math.max(k - 1, k - i)]) / (2 * G5), hy = (H[Math.min(k + NX5, H.length - 1)] - H[Math.max(k - NX5, 0)]) / (2 * G5);
    const n = [-hx * 3, -hy * 3, 1], nl = Math.hypot(...n), lam = (n[0] * L[0] * 0.7 + n[1] * L[1] * 0.7 + n[2] * 0.7) / nl;
    const v = clamp(lam / 0.7, 0, 1.2), s = Math.round(clamp(255 * (0.55 + 0.45 * v), 0, 255));
    img.data[k * 4] = img.data[k * 4 + 1] = img.data[k * 4 + 2] = s; img.data[k * 4 + 3] = 255;
  }
  sx.putImageData(img, 0, 0); P.shade = sc;
  C._p = P;
  return P;
}

/** The land between streets, coloured by its zone, for the whole city (10 m) or for one view (2 m). */
function landuseCanvas(C, look, year, V = null) {
  const P = prepCity(C), key = look.title + '|' + year + (V ? '|' + [V.x0, V.y0, V.w, V.h, V.s].map((v) => v.toFixed(1)).join(',') : '');
  P.lu ??= new Map(); if (P.lu.has(key)) return P.lu.get(key);
  const zc = new Array(ZN).fill(0).map((_, z) => hexRGB(look.zone[ZNAME[z]] ?? look.land));
  const pave = hexRGB(look.pave);
  // a block is shown as built from the year its area was first built; before that it is fields
  const bornOf = (b) => (b._born ??= (b.zone === Z.FOREST || b.zone === Z.FARM || b.zone === Z.PARK || b.zone === Z.CEMETERY || b.zone === Z.WATER) ? 0 : b.zone === Z.AIRPORT ? 1956 : b.zone === Z.PORT ? 1904 : C.era(b.c[0], b.c[1]));
  const colourOfBlock = (b) => { if (!b) return pave; if (year < bornOf(b)) return zc[Z.FARM]; if (year < 1955 && b.zone === Z.ESTATE) return zc[Z.ROW]; if (year < 1990 && b.zone === Z.NEWTOWER) return zc[Z.INDUSTRY]; if (year >= 2060 && b.zone === Z.INDUSTRY && C.dSea[(Math.floor(b.c[1] / 20)) * C.NX2 + Math.floor(b.c[0] / 20)] < 600) return zc[Z.NEWTOWER]; return zc[b.zone]; };
  let cv;
  if (!V) {
    const { NX, NY, BLK, WAT, blocks } = C; cv = document.createElement('canvas'); cv.width = NX; cv.height = NY;
    const cx = cv.getContext('2d'), img = cx.createImageData(NX, NY), d = img.data;
    const cache = blocks.map(colourOfBlock);
    for (let k = 0; k < NX * NY; k++) {
      if (WAT[k]) continue;
      const b = BLK[k], c = b < 0 ? pave : cache[b];
      d[k * 4] = c[0]; d[k * 4 + 1] = c[1]; d[k * 4 + 2] = c[2]; d[k * 4 + 3] = 255;
    }
    cx.putImageData(img, 0, 0);
  } else {
    const r = 2, wm = V.w / V.s, hm = V.h / V.s, nx = Math.ceil(wm / r), ny = Math.ceil(hm / r);
    cv = document.createElement('canvas'); cv.width = nx; cv.height = ny; const c = cv.getContext('2d', { willReadFrequently: true });
    c.fillStyle = '#000'; c.fillRect(0, 0, nx, ny);
    c.setTransform(1 / r, 0, 0, 1 / r, -V.x0 / r, -V.y0 / r);
    c.fillStyle = '#fff'; c.beginPath(); for (const poly of C.landPolys) for (const ring of poly) { ring.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); } c.fill('evenodd');
    for (const m of P.made) if (year >= m.year) { c.beginPath(); m.poly.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); }
    c.strokeStyle = '#000'; c.lineCap = 'round'; c.lineJoin = 'round';
    for (const rv of C.rivers) for (let i = 1; i < rv.line.length; i++) { c.lineWidth = rv.w(rv.cum[i]); c.beginPath(); c.moveTo(...rv.line[i - 1]); c.lineTo(...rv.line[i]); c.stroke(); }
    const x1 = V.x0 + wm, y1 = V.y0 + hm;
    for (const rd of C.roads.concat(year >= 2044 ? C.reachRoads : [])) { if (rd.year > year || rd.bb[2] < V.x0 - 50 || rd.bb[0] > x1 + 50 || rd.bb[3] < V.y0 - 50 || rd.bb[1] > y1 + 50) continue; c.lineWidth = rd.w + 7; c.beginPath(); rd.line.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
    c.lineWidth = 14; for (const rl of C.rail) { c.beginPath(); rl.line.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
    c.setTransform(1, 0, 0, 1, 0, 0);
    const src = c.getImageData(0, 0, nx, ny), d = src.data, id = new Int32Array(nx * ny).fill(-1), out = c.createImageData(nx, ny), o = out.data, st = new Int32Array(nx * ny);
    for (let k0 = 0; k0 < nx * ny; k0++) {
      if (d[k0 * 4] < 128 || id[k0] >= 0) continue;
      let sp = 0; st[sp++] = k0; id[k0] = k0; const cells = [];
      while (sp) { const k = st[--sp]; cells.push(k); const x = k % nx, y = (k / nx) | 0;
        if (x > 0 && id[k - 1] < 0 && d[(k - 1) * 4] >= 128) { id[k - 1] = k0; st[sp++] = k - 1; }
        if (x < nx - 1 && id[k + 1] < 0 && d[(k + 1) * 4] >= 128) { id[k + 1] = k0; st[sp++] = k + 1; }
        if (y > 0 && id[k - nx] < 0 && d[(k - nx) * 4] >= 128) { id[k - nx] = k0; st[sp++] = k - nx; }
        if (y < ny - 1 && id[k + nx] < 0 && d[(k + nx) * 4] >= 128) { id[k + nx] = k0; st[sp++] = k + nx; } }
      // the zone of the city block found most under this local block
      const votes = new Map(); for (let q = 0; q < cells.length; q += Math.max(1, (cells.length / 40) | 0)) { const k = cells[q], x = V.x0 + (k % nx + 0.5) * r, y = V.y0 + (((k / nx) | 0) + 0.5) * r; const i = Math.floor(x / C.R10), j = Math.floor(y / C.R10); const b = (i >= 0 && j >= 0 && i < C.NX && j < C.NY) ? C.BLK[j * C.NX + i] : -1; if (b >= 0) votes.set(b, (votes.get(b) ?? 0) + 1); }
      let best = -1, bv = 0; for (const [b, v] of votes) if (v > bv) { bv = v; best = b; }
      const col = best >= 0 ? colourOfBlock(C.blocks[best]) : pave;
      for (const k of cells) { o[k * 4] = col[0]; o[k * 4 + 1] = col[1]; o[k * 4 + 2] = col[2]; o[k * 4 + 3] = 255; }
    }
    c.putImageData(out, 0, 0);
  }
  P.lu.set(key, cv);
  return cv;
}

function linePath(ctx, V, line) { for (let i = 0; i < line.length; i++) { const x = (line[i][0] - V.x0) * V.s, y = (line[i][1] - V.y0) * V.s; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } }
function polyPath(ctx, V, poly) { linePath(ctx, V, poly); ctx.closePath(); }
const inBox = (V, bb, pad) => !(bb[2] < V.x0 - pad || bb[0] > V.x0 + V.w / V.s + pad || bb[3] < V.y0 - pad || bb[1] > V.y0 + V.h / V.s + pad);

/**
 * Draws the city. opts: year (default 2026), labels (true), only (set of layers), dim (0..1 fade of the map), metro (bool),
 * hideBuildings, steer (draw nothing but ground and water).
 */
function drawCity(ctx, C, V, look, opts = {}) {
  const P = prepCity(C), year = opts.year ?? 2026, s = V.s, close = s >= 0.22, mid = s >= 0.07;
  const T = { t: performance.now() }, tick = (n) => { const t = performance.now(); T[n] = Math.round(t - T.t); T.t = t; };
  const layer = (n) => { tick(n); return !opts.only || opts.only.includes(n); };
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, V.w, V.h); ctx.clip();
  // sea and land
  ctx.fillStyle = look.sea; ctx.fillRect(0, 0, V.w, V.h);
  const landPath = () => { ctx.beginPath(); for (const poly of C.landPolys) for (const ring of poly) polyPath(ctx, V, ring); for (const m of P.made) if (year >= m.year) polyPath(ctx, V, m.poly); };
  landPath(); ctx.fillStyle = close ? look.pave : look.land; ctx.fill('nonzero');
  if (layer('land')) {
    ctx.save(); landPath(); ctx.clip('nonzero');
    const lu = landuseCanvas(C, look, year, close ? V : null);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    if (close) { ctx.drawImage(lu, 0, 0, lu.width * 2 * V.s, lu.height * 2 * V.s); }
    else ctx.drawImage(lu, -V.x0 * s, -V.y0 * s, WX * s, WY * s);
    if (look.shade) { ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = look.shade; ctx.drawImage(P.shade, -V.x0 * s - C.G5 * s / 2, -V.y0 * s - C.G5 * s / 2, C.NX5 * C.G5 * s, C.NY5 * C.G5 * s); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    // made land of the airport and port, drawn sharp
    for (const m of P.made) if (year >= m.year && !m.reach) { ctx.beginPath(); polyPath(ctx, V, m.poly); ctx.fillStyle = look.zone[m.poly === C.airport.poly ? 'AIRPORT' : (year >= 2060 && C.piers.some((p) => p.poly === m.poly)) ? 'NEWTOWER' : 'PORT']; ctx.fill(); }
    if (year >= C.reach.year) { ctx.beginPath(); polyPath(ctx, V, C.reach.poly); ctx.fillStyle = look.zone.FUTURE; ctx.fill(); }
    ctx.restore();
  }
  // rivers
  if (layer('water')) {
    ctx.strokeStyle = look.river; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const rv of C.rivers) { const step = Math.max(1, Math.round(4 / Math.max(0.05, s * 20))); for (let i = step; i < rv.line.length; i += step) { ctx.lineWidth = Math.max(1, rv.w(rv.cum[i]) * s); ctx.beginPath(); ctx.moveTo((rv.line[i - step][0] - V.x0) * s, (rv.line[i - step][1] - V.y0) * s); ctx.lineTo((rv.line[i][0] - V.x0) * s, (rv.line[i][1] - V.y0) * s); ctx.stroke(); } }
    if (year >= 2060 && opts.seaRise !== false) drawSeaRise(ctx, C, V, look);
  }
  // airport and port surfaces
  if (layer('places')) drawPlaces(ctx, C, V, look, year, close, mid);
  // parking
  if (layer('places') && close && C.parking) { ctx.fillStyle = look.parking; for (const p of C.parking) { if (p.y0 > year) continue; ctx.beginPath(); polyPath(ctx, V, obbCorners(p)); ctx.fill(); if (s > 0.6 && !look.dark) { ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 0.6; ctx.beginPath(); const u = p.u, v = perp(u); for (let a = -p.a + 3; a < p.a; a += 2.6) for (const row of [-1, 1]) { const c0 = add(add(p.c, mul(u, a)), mul(v, row * p.b * 0.45)); const q0 = add(c0, mul(v, -2.5)), q1 = add(c0, mul(v, 2.5)); ctx.moveTo(...V.P(q0)); ctx.lineTo(...V.P(q1)); } ctx.stroke(); } } }
  // trees (close only)
  if (layer('trees') && close && look.tree) drawTrees(ctx, C, V, look, year);
  // rail
  if (layer('rail') && look.rail) drawRail(ctx, C, V, look, year, close, mid);
  // roads
  if (layer('roads') && !look.noRoads) drawRoads(ctx, C, V, look, year, close, mid);
  // buildings
  if (layer('buildings') && !opts.hideBuildings) drawBuildings(ctx, C, V, look, year, close, mid, opts);
  if (layer('future') && year >= 2040) drawFuture(ctx, C, V, look, year, close, mid);
  if ((look.metro || opts.metro) && layer('metro')) drawMetro(ctx, C, V, look, year, close, mid);
  if (opts.dim) { ctx.fillStyle = look.dark ? `rgba(0,0,0,${opts.dim})` : `rgba(255,255,255,${opts.dim})`; ctx.fillRect(0, 0, V.w, V.h); }
  if (opts.labels !== false && layer('labels')) drawLabels(ctx, C, V, look, year, close, mid, opts);
  tick('end'); if (opts.profile) console.log('draw ms', JSON.stringify(T));
  ctx.restore();
}

function drawSeaRise(ctx, C, V, look) {
  // low land by the open shore floods by 2080 where no wall stands: drawn as tidal marsh
  const P = prepCity(C);
  if (!P.marsh) {
    const pts = []; const { NX2, NY2 } = C;
    for (let j = 0; j < NY2; j += 1) for (let i = 0; i < NX2; i += 1) { const k = j * NX2 + i, x = (i + 0.5) * 20, y = (j + 0.5) * 20; if (C.dSea[k] > 0 && C.dSea[k] < 140 && C.hAt(x, y) < 2.6 && dist([x, y], C.C0) > 2600 && C.zoneG(x, y) !== Z.AIRPORT && C.zoneG(x, y) !== Z.PORT && !pointInPoly([x, y], C.reach.poly) && dist([x, y], [17200, 12500]) > 1300) pts.push(x, y); }
    P.marsh = pts;
  }
  ctx.fillStyle = look.dark ? 'rgba(60,120,140,0.55)' : 'rgba(120,170,175,0.75)';
  const w = Math.max(1, 20 * V.s);
  for (let q = 0; q < P.marsh.length; q += 2) { const x = (P.marsh[q] - V.x0) * V.s, y = (P.marsh[q + 1] - V.y0) * V.s; if (x < -w || y < -w || x > V.w + w || y > V.h + w) continue; ctx.fillRect(x - w / 2, y - w / 2, w, w); }
}

function drawPlaces(ctx, C, V, look, year, close, mid) {
  const s = V.s, A = C.airport;
  if (year >= A.year) {
    const rw = (off, len, wid) => rotRect(add(A.c, mul(A.n, off)), len, wid, A.ang);
    ctx.fillStyle = look.apron; ctx.beginPath(); polyPath(ctx, V, rotRect(add(A.c, mul(A.n, 70)), 1500, 420, A.ang)); ctx.fill();
    ctx.fillStyle = look.runway;
    const runways = year >= 1990 ? [[-560, 3800, 60], [520, 3200, 60]] : [[-560, 2600, 50]];
    for (const [o, l, w] of runways) { ctx.beginPath(); polyPath(ctx, V, rw(o, l, Math.max(w, 2 / s))); ctx.fill(); }
    if (mid) { ctx.strokeStyle = look.runway; ctx.lineWidth = Math.max(0.8, 23 * s); for (const [o, l] of runways) { ctx.beginPath(); const a = add(A.c, mul(A.n, o + Math.sign(o) * -190)); linePath(ctx, V, [add(a, mul(A.d, -l / 2)), add(a, mul(A.d, l / 2))]); ctx.stroke(); } }
    if (close || s > 0.12) { ctx.strokeStyle = look.dark ? '#5b6170' : '#ffffff'; ctx.setLineDash([Math.max(2, 30 * s), Math.max(2, 20 * s)]); ctx.lineWidth = Math.max(0.6, 1.5 * s); for (const [o, l] of runways) { ctx.beginPath(); const a = add(A.c, mul(A.n, o)); linePath(ctx, V, [add(a, mul(A.d, -l / 2 + 60)), add(a, mul(A.d, l / 2 - 60))]); ctx.stroke(); } ctx.setLineDash([]); }
    if (close && !look.dark) drawPlanes(ctx, C, V, look);
  }
  // container port: stacks and cranes
  if (year >= C.port.year && mid) {
    const c = centroidOf(C.port.poly), u = [Math.cos(0.03), Math.sin(0.03)], v = perp(u);
    const cols = ['#c7584a', '#3f73b5', '#d9a23f', '#4f9a6a', '#8e8e8e', '#b46a9c'];
    for (let row = 0; row < 9; row++) for (let i = 0; i < 26; i++) {
      const p = add(add(c, mul(u, -1080 + i * 84)), mul(v, -230 + row * 46)); const h = hash2(row, i, 5); if (h < 0.12) continue;
      ctx.fillStyle = look.dark ? '#262a33' : cols[Math.floor(h * 97) % cols.length]; ctx.globalAlpha = look.dark ? 1 : 0.85;
      ctx.beginPath(); polyPath(ctx, V, rotRect(p, 72, 32, 0.03)); ctx.fill(); ctx.globalAlpha = 1;
    }
    if (close || s > 0.15) { ctx.strokeStyle = look.dark ? '#ffb347' : '#33302d'; ctx.lineWidth = Math.max(1, 3 * s); for (let i = 0; i < 12; i++) { const p = add(add(c, mul(u, -1100 + i * 190)), mul(v, 600)); ctx.beginPath(); polyPath(ctx, V, rotRect(p, 28, 60, 0.03 + Math.PI / 2)); ctx.stroke(); } }
  }
}
function drawPlanes(ctx, C, V, look) {
  const A = C.airport, ang = Math.atan2(A.d[1], A.d[0]);
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1, p = add(add(A.c, mul(A.d, -300 + Math.floor(i / 2) * 100)), mul(A.n, 190 + side * 90));
    const [x, y] = V.P(p), k = V.s * 0.62; if (x < -40 || y < -40 || x > V.w + 40 || y > V.h + 40) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang + Math.PI / 2 * (side > 0 ? 1 : -1)); ctx.scale(k, k);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#9a958e'; ctx.lineWidth = 1.2 / k;
    ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(3, -26); ctx.lineTo(3, -6); ctx.lineTo(30, 4); ctx.lineTo(30, 8); ctx.lineTo(3, 4); ctx.lineTo(3, 22); ctx.lineTo(11, 28); ctx.lineTo(11, 31); ctx.lineTo(0, 28); ctx.lineTo(-11, 31); ctx.lineTo(-11, 28); ctx.lineTo(-3, 22); ctx.lineTo(-3, 4); ctx.lineTo(-30, 8); ctx.lineTo(-30, 4); ctx.lineTo(-3, -6); ctx.lineTo(-3, -26); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}
function drawTrees(ctx, C, V, look, year) {
  const x0 = V.x0, y0 = V.y0, x1 = x0 + V.w / V.s, y1 = y0 + V.h / V.s, step = 9, P = prepCity(C);
  // where trees cannot stand: buildings and roads, drawn once into a mask at 1 px = 2 m
  const r = 2, nx = Math.ceil((x1 - x0) / r), ny = Math.ceil((y1 - y0) / r), mc = document.createElement('canvas'); mc.width = nx; mc.height = ny;
  const m = mc.getContext('2d', { willReadFrequently: true }); m.fillStyle = '#000'; m.fillRect(0, 0, nx, ny); m.setTransform(1 / r, 0, 0, 1 / r, -x0 / r, -y0 / r);
  m.fillStyle = '#fff'; m.beginPath();
  for (let j = Math.max(0, Math.floor(y0 / P.cell) - 1); j <= Math.min(P.rows - 1, Math.floor(y1 / P.cell) + 1); j++) for (let i = Math.max(0, Math.floor(x0 / P.cell) - 1); i <= Math.min(P.cols - 1, Math.floor(x1 / P.cell) + 1); i++) for (const k of P.grid[j * P.cols + i]) { const o = P.all[k]; if (o.y0 > year || o.y1 <= year) continue; const c = obbCorners({ ...o, a: o.a + 2.5, b: o.b + 2.5 }); m.moveTo(...c[0]); for (let q = 1; q < 4; q++) m.lineTo(...c[q]); m.closePath(); }
  m.fill(); m.strokeStyle = '#fff'; m.lineCap = 'round';
  for (const rd of C.roads) { if (!inBox(V, rd.bb, 30)) continue; m.lineWidth = rd.w + 5; m.beginPath(); rd.line.forEach(([x, y], i) => (i ? m.lineTo(x, y) : m.moveTo(x, y))); m.stroke(); }
  const md = m.getImageData(0, 0, nx, ny).data;
  const blocked = (x, y) => { const i = Math.floor((x - x0) / r), j = Math.floor((y - y0) / r); return i < 0 || j < 0 || i >= nx || j >= ny || md[(j * nx + i) * 4] > 100; };
  const nearB = (x, y) => blocked(x, y);
  const dens = { [Z.FOREST]: 0.95, [Z.PARK]: 0.55, [Z.CEMETERY]: 0.35, [Z.SUBURB]: 0.2, [Z.ESTATE]: 0.22, [Z.ROW]: 0.07, [Z.CIVIC]: 0.18, [Z.FARM]: 0.03 };
  const trees = [];
  for (let y = Math.floor(y0 / step) * step; y < y1; y += step) for (let x = Math.floor(x0 / step) * step; x < x1; x += step) {
    const px = x + (hash2(x, y, 41) - 0.5) * step, py = y + (hash2(x, y, 42) - 0.5) * step, z = C.zoneB(px, py), d = dens[z]; if (!d || hash2(x, y, 43) > d) continue;
    if (C.watAt(px, py) || blocked(px, py)) continue;
    trees.push([px, py, 2.6 + hash2(x, y, 44) * 2.4]);
  }
  // street trees in the old town
  for (const r of C.roads) { if (r.cls !== 'local' && r.cls !== 'arterial' && r.cls !== 'secondary') continue; if (!inBox(V, r.bb, 20)) continue; const m = r.line[r.line.length >> 1]; const zz = C.zoneG(m[0], m[1]); if (zz !== Z.MIXED && zz !== Z.ROW && zz !== Z.CBD && zz !== Z.SUBCENTRE) continue; const cum = cumLen(r.line), L = cum[cum.length - 1]; for (let s = 6; s < L; s += 11) { const a = atLen(r.line, cum, s); for (const side of [1, -1]) { const p = add(a.p, mul(perp(a.dir), side * (r.w / 2 + 1.6))); if (C.watAt(p[0], p[1]) || C.roadNear(p[0], p[1], -1).d < -0.5) continue; const q = add(a.p, mul(perp(a.dir), side * (r.w / 2 + 3.5))); if (blocked(q[0], q[1]) && C.roadNear(q[0], q[1], -1).d > 0) continue; trees.push([p[0], p[1], 2.2]); } } }
  ctx.fillStyle = look.tree[1]; ctx.globalAlpha = 0.9; ctx.beginPath(); for (const [x, y, r] of trees) { const [X, Y] = V.P([x + 0.8, y + 0.8]); ctx.moveTo(X + r * V.s, Y); ctx.arc(X, Y, r * V.s, 0, Math.PI * 2); } ctx.fill();
  ctx.fillStyle = look.tree[0]; ctx.globalAlpha = 1; ctx.beginPath(); for (const [x, y, r] of trees) { const [X, Y] = V.P([x, y]); ctx.moveTo(X + r * V.s * 0.92, Y); ctx.arc(X, Y, r * V.s * 0.92, 0, Math.PI * 2); } ctx.fill();
}
function drawRail(ctx, C, V, look, year, close, mid) {
  const s = V.s, [ink] = look.rail;
  ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
  const lines = C.rail.filter((r) => r.year <= year).map((r) => r.line).concat(year >= 1890 && mid ? C.yard : []);
  ctx.strokeStyle = ink; ctx.lineWidth = Math.max(close ? 2.5 : 1, 3.5 * s); ctx.beginPath(); for (const l of lines) linePath(ctx, V, l); ctx.stroke();
  if (mid && !look.dark) { ctx.strokeStyle = look.rail[1] ?? '#fff'; ctx.lineWidth = Math.max(0.6, 1.6 * s); ctx.setLineDash([Math.max(3, 14 * s), Math.max(3, 14 * s)]); ctx.beginPath(); for (const l of C.rail.filter((r) => r.year <= year)) linePath(ctx, V, l.line); ctx.stroke(); ctx.setLineDash([]); }
  if (look.glow) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.filter = `blur(${Math.max(1, 3 * s)}px)`; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(2, 8 * s); ctx.beginPath(); for (const l of lines) linePath(ctx, V, l); ctx.stroke(); ctx.restore(); }
}
function roadWidthPx(cls, w, s, close, mid) {
  const min = { motorway: 2.2, arterial: 1.15, secondary: 0.75, local: 0.45, close: 0.4, bulb: 0.4 }[cls] ?? 0.4;
  return Math.max(min, w * s * (close ? 1 : mid ? 1.15 : 1.25));
}
function drawRoads(ctx, C, V, look, year, close, mid) {
  const s = V.s, roads = C.roads.concat(year >= 2044 ? C.reachRoads : []).filter((r) => r.year <= year && inBox(V, r.bb, 60));
  const by = { local: [], close: [], bulb: [], secondary: [], arterial: [], motorway: [] }; for (const r of roads) (by[r.cls] ?? by.local).push(r);
  const pass = (list, color, extra, cap = 'round') => { if (!color || !list.length) return; ctx.strokeStyle = color; ctx.lineCap = cap; ctx.lineJoin = 'round'; for (const r of list) { ctx.lineWidth = roadWidthPx(r.cls, r.w, s, close, mid) + extra; ctx.beginPath(); linePath(ctx, V, r.line); ctx.stroke(); } };
  const bulbs = (list, color, extra) => { if (!color) return; ctx.fillStyle = color; ctx.beginPath(); for (const r of list) { const [x, y] = V.P(r.line[0]), rad = Math.max(0.4, 12 * s) + extra / 2; ctx.moveTo(x + rad, y); ctx.arc(x, y, rad, 0, Math.PI * 2); } ctx.fill(); };
  const R = look.roads;
  if (look.glow) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.filter = `blur(${Math.max(1.2, 5 * s)}px)`; ctx.globalAlpha = 0.5;
    pass(by.local.concat(by.close), R.local[0], mid ? 1 : 0.6); pass(by.secondary, R.secondary[0], mid ? 1.6 : 1.2); pass(by.arterial, R.arterial[0], mid ? 2.4 : 1.8); pass(by.motorway, R.motorway[0], mid ? 4 : 3);
    ctx.filter = 'none'; ctx.globalAlpha = 1;
    const thin = (list, col, k) => { if (!col) return; ctx.strokeStyle = col; ctx.lineCap = 'round'; for (const r of list) { ctx.lineWidth = Math.max(0.4, roadWidthPx(r.cls, r.w, s, close, mid) * k); ctx.beginPath(); linePath(ctx, V, r.line); ctx.stroke(); } };
    thin(by.local.concat(by.close), R.local[0], 0.45); thin(by.secondary, R.secondary[0], 0.55); thin(by.arterial, R.arterial[0], 0.6); thin(by.motorway, R.motorway[0], 0.7);
    ctx.restore();
    return;
  }
  if (!mid) {
    // far: streets as a fine texture, main roads with a thin edge
    pass(by.local.concat(by.close), look.farLocal, 0); pass(by.secondary, R.secondary[1] ?? R.secondary[0], 0); pass(by.arterial, R.arterial[1], 0.8); pass(by.arterial, R.arterial[0], 0); pass(by.motorway, R.motorway[1], 1.2); pass(by.motorway, R.motorway[0], 0);
    return;
  }
  const cw = close ? Math.max(1, 1.6 * s) : 0.9;
  pass(by.local.concat(by.close), R.local[1], cw * 2); bulbs(by.bulb, R.local[1], cw * 2);
  pass(by.secondary, R.secondary[1], cw * 2.2); pass(by.arterial, R.arterial[1], cw * 2.2);
  pass(by.local.concat(by.close), R.local[0], 0); bulbs(by.bulb, R.local[0], 0);
  pass(by.secondary, R.secondary[0], 0); pass(by.arterial, R.arterial[0], 0);
  // bridges: casing over water
  const bridgeSegs = (list) => { const out = []; for (const r of list) for (let i = 1; i < r.line.length; i++) { const a = r.line[i - 1], b = r.line[i]; const L = dist(a, b), n = Math.max(1, Math.ceil(L / 15)); for (let k = 0; k < n; k++) { const p = add(a, mul(sub(b, a), (k + 0.5) / n)); if (C.watAt(p[0], p[1])) out.push([r, add(a, mul(sub(b, a), k / n)), add(a, mul(sub(b, a), (k + 1) / n))]); } } return out; };
  for (const [r, a, b] of bridgeSegs(by.arterial.concat(by.secondary))) { ctx.strokeStyle = look.bridge; ctx.lineCap = 'butt'; ctx.lineWidth = roadWidthPx(r.cls, r.w, s, close, mid) + cw * 3; ctx.beginPath(); linePath(ctx, V, [a, b]); ctx.stroke(); ctx.strokeStyle = R[r.cls][0]; ctx.lineWidth = roadWidthPx(r.cls, r.w, s, close, mid); ctx.stroke(); }
  // motorways on top (they pass over the streets), with interchanges
  const ixOn = close || s > 0.1;
  if (ixOn) drawInterchanges(ctx, C, V, look, year, cw, 0);
  pass(by.motorway, R.motorway[1], cw * 2.6);
  if (ixOn) drawInterchanges(ctx, C, V, look, year, cw, 1);
  pass(by.motorway, R.motorway[0], 0);
  if (s > 0.05) for (const m of by.motorway) if (m.bridge) { // bridge towers
    const cum = cumLen(m.line), L = cum[cum.length - 1];
    for (const t of [0.36, 0.64]) { const a = atLen(m.line, cum, L * t), n = perp(a.dir); ctx.fillStyle = look.dark ? look.roads.motorway[0] : '#4a4440'; for (const sd of [-1, 1]) { const p = add(a.p, mul(n, sd * 22)); const [x, y] = V.P(p), r = Math.max(1.5, 6 * s); ctx.fillRect(x - r, y - r, 2 * r, 2 * r); } }
  }
  if (s > 0.6 && !look.dark && look.roads.arterial[1]) { // centre lines on main roads, close in
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(0.6, 0.25 * s); ctx.setLineDash([3 * s, 6 * s]);
    for (const r of by.arterial.concat(by.secondary)) { ctx.beginPath(); linePath(ctx, V, r.line); ctx.stroke(); } ctx.setLineDash([]);
  }
  if (close && !look.dark) { // centre lines on motorways
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(0.5, 0.6 * s); ctx.setLineDash([6 * s, 9 * s]); for (const m of by.motorway) { for (const off of [-4.5, 4.5]) { ctx.beginPath(); linePath(ctx, V, offsetLine(m.line, off)); ctx.stroke(); } } ctx.setLineDash([]);
    ctx.strokeStyle = R.motorway[1]; ctx.lineWidth = Math.max(0.6, 1.2 * s); for (const m of by.motorway) { ctx.beginPath(); linePath(ctx, V, m.line); ctx.stroke(); }
  }
}
function offsetLine(pl, d) { return pl.map((p, i) => { const a = pl[Math.max(0, i - 1)], b = pl[Math.min(pl.length - 1, i + 1)], n = perp(norm2(sub(b, a))); return add(p, mul(n, d)); }); }
function drawInterchanges(ctx, C, V, look, year, cw, onlyPass) {
  const P = prepCity(C);
  if (!P.ix) { // where two motorways cross or meet
    P.ix = []; const M = C.motorways;
    for (let a = 0; a < M.length; a++) for (let b = a + 1; b < M.length; b++) {
      const A = M[a].line, B = M[b].line;
      for (let i = 1; i < A.length; i++) for (let j = 1; j < B.length; j++) {
        const p = segInter(A[i - 1], A[i], B[j - 1], B[j]); if (!p) continue;
        if (P.ix.some((q) => dist(q.p, p) < 300)) continue;
        if (C.watAt(p[0], p[1])) continue;
        P.ix.push({ p, da: norm2(sub(A[i], A[i - 1])), db: norm2(sub(B[j], B[j - 1])), year: Math.max(M[a].year, M[b].year) });
      }
    }
  }
  const s = V.s, R = look.roads.motorway;
  for (const ix of P.ix) {
    if (ix.year > year) continue; const [X, Y] = V.P(ix.p); if (X < -100 || Y < -100 || X > V.w + 100 || Y > V.h + 100) continue;
    const loops = []; const r = 52, k = r + 21;
    // a cloverleaf: four loops, each touching both roads
    const nb = perp(ix.da), sgn = (nb[0] * ix.db[0] + nb[1] * ix.db[1]) < 0 ? -1 : 1;
    for (const [sa, sb] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) loops.push(add(ix.p, add(mul(ix.da, sa * k), mul(nb, sb * sgn * k))));
    ctx.lineCap = 'round';
    for (const pass of [onlyPass]) {
      ctx.strokeStyle = pass ? R[0] : (R[1] ?? R[0]); ctx.lineWidth = Math.max(0.8, 9 * s) + (pass ? 0 : cw * 2);
      for (const c of loops) { const [x, y] = V.P(c); ctx.beginPath(); ctx.arc(x, y, r * s, 0, Math.PI * 2); ctx.stroke(); }
    }
  }
}
function segInter(a, b, c, d) {
  const r = sub(b, a), q = sub(d, c), den = r[0] * q[1] - r[1] * q[0]; if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? add(a, mul(r, t)) : null;
}
/** A building's shadow: its footprint moved away from the sun and, for tall ones, the band swept between; all drawn the same way round so they join. */
function addPoly(ctx, pts) { let A = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; A += p[0] * q[1] - q[0] * p[1]; } const P = A < 0 ? pts.slice().reverse() : pts; ctx.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) ctx.lineTo(P[i][0], P[i][1]); ctx.closePath(); }
function shadowOf(ctx, V, corners, dx, dy, swept) {
  const c = corners.map((p) => V.P(p)); addPoly(ctx, c.map(([x, y]) => [x + dx, y + dy]));
  if (swept) for (let q = 0; q < 4; q++) { const a = c[q], e = c[(q + 1) % 4]; addPoly(ctx, [a, e, [e[0] + dx, e[1] + dy], [a[0] + dx, a[1] + dy]]); }
}
function drawBuildings(ctx, C, V, look, year, close, mid, opts) {
  const P = prepCity(C), s = V.s;
  const ci0 = clamp(Math.floor(V.x0 / P.cell) - 1, 0, P.cols - 1), ci1 = clamp(Math.floor((V.x0 + V.w / s) / P.cell) + 1, 0, P.cols - 1);
  const cj0 = clamp(Math.floor(V.y0 / P.cell) - 1, 0, P.rows - 1), cj1 = clamp(Math.floor((V.y0 + V.h / s) / P.cell) + 1, 0, P.rows - 1);
  const list = [];
  for (let j = cj0; j <= cj1; j++) for (let i = ci0; i <= ci1; i++) for (const k of P.grid[j * P.cols + i]) { const b = P.all[k]; if (b.y0 > year || b.y1 <= year || b.k === 'park') continue; if (b.reach && year < 2044) continue; list.push(b); }
  if (opts.filter) for (let i = list.length - 1; i >= 0; i--) if (!opts.filter(list[i])) list.splice(i, 1);
  const path = (b, dx = 0, dy = 0) => { const c = b.corners; ctx.moveTo((c[0][0] - V.x0) * s + dx, (c[0][1] - V.y0) * s + dy); for (let q = 1; q < 4; q++) ctx.lineTo((c[q][0] - V.x0) * s + dx, (c[q][1] - V.y0) * s + dy); ctx.closePath(); };
  if (look.byHeight) {
    list.sort((a, b) => a.h - b.h);
    if (look.shadows && mid) { // long shadows toward the south-east
      ctx.fillStyle = 'rgba(40,40,60,0.16)';
      ctx.beginPath();
      for (const b of list) { const k = Math.min(b.h, 600) * 0.55 * s; shadowOf(ctx, V, b.corners, k * 0.8, k * 0.6, true); }
      ctx.fill('nonzero');
    }
    let cur = null;
    for (const b of list) { const c = rgb(HRAMP(b.h)); if (c !== cur) { if (cur) ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); cur = c; } path(b); }
    if (cur) ctx.fill();
    if (close) { ctx.strokeStyle = 'rgba(60,40,30,0.35)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (const b of list) path(b); ctx.stroke(); }
    return;
  }
  if (look.dark && look.lights) {
    ctx.fillStyle = look.bld; ctx.beginPath(); for (const b of list) path(b); ctx.fill();
    if (look.bldEdge && mid) { ctx.strokeStyle = look.bldEdge; ctx.lineWidth = Math.max(0.5, 0.8 * s); ctx.globalAlpha = 0.7; ctx.beginPath(); for (const b of list) if (b.h > 40) path(b); ctx.stroke(); ctx.globalAlpha = 1; }
    // lit windows: small warm dots, more in tall and central buildings
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = look.lights;
    const dot = Math.max(0.6, Math.min(2.2, 2.2 * s));
    for (const b of list) {
      const n = Math.min(40, Math.round((b.a * b.b * 4) / 260 * (0.4 + Math.min(1, b.h / 60)) * (mid ? 1 : 0.25)));
      for (let q = 0; q < n; q++) { const u = hash2(b.i ?? q, q, 51) * 2 - 1, v = hash2(q, b.i ?? q, 52) * 2 - 1; if (hash2(b.c[0] | 0, q, 53) > 0.55) continue; const p = add(add(b.c, mul(b.u, u * b.a * 0.85)), mul(perp(b.u), v * b.b * 0.85)); const [x, y] = V.P(p); ctx.globalAlpha = 0.35 + 0.65 * hash2(q, b.c[1] | 0, 54); ctx.fillRect(x, y, dot, dot); }
    }
    ctx.restore();
    return;
  }
  // flat: a light fill, slightly varied, with darker taller buildings
  const base = look.bld;
  if (!base) return;
  if (!mid) { // far: each building a few pixels, drawn as its box
    const b0 = hexRGB(base.startsWith('#') ? base : '#888888'), tall = look.dark ? b0 : hexRGB('#b4a593');
    const buckets = new Map();
    for (const b of list) { const t = look.dark ? 0 : clamp((b.h - 12) / 80, 0, 1); const key = t < 0.2 ? 0 : t < 0.5 ? 1 : t < 0.8 ? 2 : 3; (buckets.get(key) ?? buckets.set(key, []).get(key)).push(b); }
    for (const [key, bs] of buckets) {
      ctx.fillStyle = base.startsWith('#') ? rgb(b0.map((x, i) => Math.round(x + (tall[i] - x) * key / 3))) : base;
      for (const b of bs) { const ex = (Math.abs(b.u[0]) * b.a + Math.abs(b.u[1]) * b.b) * s * 1.6, ey = (Math.abs(b.u[1]) * b.a + Math.abs(b.u[0]) * b.b) * s * 1.6; ctx.fillRect((b.c[0] - V.x0) * s - ex / 2, (b.c[1] - V.y0) * s - ey / 2, Math.max(0.6, ex), Math.max(0.6, ey)); }
    }
    return;
  }
  if (close && (look.title === 'Atlas' || look.title === 'Clean web')) { // soft shadows, longer for taller buildings
    ctx.fillStyle = look.title === 'Atlas' ? 'rgba(90,70,50,0.2)' : 'rgba(60,60,70,0.12)'; ctx.beginPath();
    for (const b of list) { const k = Math.min(b.h, 400) * 0.16 * s; shadowOf(ctx, V, b.corners, k * 0.75, k, b.h >= 30); }
    ctx.fill('nonzero');
  }
  if (look.title === 'Atlas' || look.title === 'Clean web') {
    const b0 = hexRGB(base), tall = look.title === 'Atlas' ? hexRGB('#c4b6a6') : hexRGB('#d5d1cb');
    const buckets = new Map();
    for (const b of list) { const t = clamp((b.h - 12) / 90, 0, 1), v = (hash2(b.c[0] | 0, b.c[1] | 0, 9) - 0.5) * 10; const c = b0.map((x, i) => Math.round(clamp(x + (tall[i] - x) * t + v, 0, 255))); const key = rgb(c.map((x) => Math.round(x / 3) * 3)); (buckets.get(key) ?? buckets.set(key, []).get(key)).push(b); }
    for (const [col, bs] of buckets) { ctx.fillStyle = col; ctx.beginPath(); for (const b of bs) path(b); ctx.fill(); }
  } else { ctx.fillStyle = base; ctx.beginPath(); for (const b of list) path(b); ctx.fill(); }
  if (look.bldEdge && (close || (mid && look.outlineRoads))) { ctx.strokeStyle = look.bldEdge; ctx.lineWidth = close ? Math.max(0.5, 0.35 * s) : 0.5; ctx.beginPath(); for (const b of list) path(b); ctx.stroke(); }
  if (close && (look.title === 'Atlas')) { // roofs of towers: a darker inner step
    ctx.fillStyle = 'rgba(120,100,80,0.10)'; ctx.beginPath(); for (const b of list) if (b.h > 40) { const k = 0.6; const c = b.corners.map((p) => add(b.c, mul(sub(p, b.c), k))); ctx.moveTo(...V.P(c[0])); for (let q = 1; q < 4; q++) ctx.lineTo(...V.P(c[q])); ctx.closePath(); } ctx.fill();
  }
}
function drawFuture(ctx, C, V, look, year, close, mid) {
  const s = V.s;
  // the sea wall around the centre, with gates at the river's mouth
  if (year >= 2052) {
    const P = prepCity(C);
    if (!P.wall) { // follow the shore from the old harbour round the Point to the river's mouth
      let ring = null, best = 0; for (const poly of C.landPolys) for (const r of poly) if (r.length > best) { best = r.length; ring = r; }
      const near = (p) => { let bi = 0, bd = 1e18; ring.forEach((q, i) => { const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi; };
      let a = near([10300, 10450]), b = near([14600, 9500]); if (a > b) [a, b] = [b, a];
      let seg = ring.slice(a, b + 1); if (seg.length > ring.length / 2) seg = ring.slice(b).concat(ring.slice(0, a + 1));
      P.wall = chaikin(simplify(seg, 12), 2);
    }
    ctx.strokeStyle = look.dark ? '#7de3ff' : '#4d4a48'; ctx.lineWidth = Math.max(1.4, 9 * s); ctx.lineCap = 'round'; ctx.beginPath(); linePath(ctx, V, P.wall); ctx.stroke();
  }
  // the maglev, on a viaduct
  if (year >= C.maglev.year) {
    ctx.strokeStyle = look.dark ? '#ff4fd8' : '#7a3fb0'; ctx.lineWidth = Math.max(1.6, 7 * s); ctx.lineCap = 'round'; ctx.beginPath(); linePath(ctx, V, C.maglev.line); ctx.stroke();
    if (mid) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(0.6, 1.5 * s); ctx.setLineDash([Math.max(3, 18 * s), Math.max(3, 14 * s)]); ctx.beginPath(); linePath(ctx, V, C.maglev.line); ctx.stroke(); ctx.setLineDash([]); }
  }
  // floating district: hexagonal modules south of Reach
  if (year >= 2066) {
    ctx.fillStyle = look.dark ? '#1d2a44' : '#efe9f6'; ctx.strokeStyle = look.dark ? '#57d2ff' : '#7d6a9a'; ctx.lineWidth = Math.max(0.6, 1.5 * s);
    const c0 = [18600, 12950], R = 70;
    for (let q = -3; q <= 3; q++) for (let r = -2; r <= 2; r++) {
      if (Math.abs(q + r) > 3 || hash2(q, r, 61) < 0.25) continue; const c = [c0[0] + R * 1.8 * (q + r / 2), c0[1] + R * 1.56 * r];
      const hex = Array.from({ length: 6 }, (_, i) => add(c, [R * 0.9 * Math.cos(i * Math.PI / 3 + Math.PI / 6), R * 0.9 * Math.sin(i * Math.PI / 3 + Math.PI / 6)]));
      ctx.beginPath(); polyPath(ctx, V, hex); ctx.fill(); ctx.stroke();
    }
  }
}
function drawMetro(ctx, C, V, look, year, close, mid) {
  const s = V.s, w = Math.max(2.4, Math.min(7, 14 * s));
  for (const m of C.metro) { if (m.year > year) continue; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = w + 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); linePath(ctx, V, m.line); ctx.stroke(); ctx.strokeStyle = m.color; ctx.lineWidth = w; ctx.stroke(); }
  for (const m of C.metro) { if (m.year > year) continue; for (const p of m.stations) { const [x, y] = V.P(p); const inter = C.metro.some((o) => o !== m && o.year <= year && o.stations.some((q) => dist(p, q) < 260)); ctx.fillStyle = '#fff'; ctx.strokeStyle = inter ? '#222' : m.color; ctx.lineWidth = inter ? 2 : 1.8; ctx.beginPath(); ctx.arc(x, y, inter ? w * 0.95 : w * 0.62, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); } }
}
function drawLabels(ctx, C, V, look, year, close, mid, opts) {
  const s = V.s, ink = look.ink, halo = look.halo, boxes = [];
  const free = (b) => !boxes.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
  const put = (p, text, font, color = ink, sp = 0, hw = 3.5) => { const [x, y] = V.P(p); if (x < -50 || y < -20 || x > V.w + 50 || y > V.h + 20) return; ctx.font = font; ctx.letterSpacing = sp + 'px'; const w = ctx.measureText(text).width, hgt = parseFloat(font.match(/(\d+(\.\d+)?)px/)[1]); ctx.letterSpacing = '0px'; const b = [x - w / 2 - 3, y - hgt / 2 - 2, x + w / 2 + 3, y + hgt / 2 + 2]; if (!free(b)) return; boxes.push(b); haloText(ctx, text, x, y, font, color, halo, sp, hw); };
  const along = (text, pts, font, color, sp, hw = 3) => { if (pts.length < 2) return false; ctx.font = font; const w = ctx.measureText(text).width + sp * text.length; const m = pts[Math.floor(pts.length / 2)]; const b = [m[0] - w / 2, m[1] - w / 2, m[0] + w / 2, m[1] + w / 2]; if (!free(b)) return false; if (textAlong(ctx, text, pts, 0.5, font, color, halo, sp, 0, hw)) { boxes.push([m[0] - w * 0.4, m[1] - w * 0.4, m[0] + w * 0.4, m[1] + w * 0.4]); return true; } return false; };
  const big = !mid;
  // water
  put([17600, 13800], 'H A L V E R N   B A Y', `italic 600 ${big ? 13 : 16}px Inter`, look.waterInk, 2);
  put([8900, 11650], 'Inner Harbour', `italic 500 ${big ? 11 : 14}px Inter`, look.waterInk, 0.5);
  if (mid || s > 0.05) { const rv = C.river; const pts = rv.line.slice(Math.floor(rv.line.length * 0.38), Math.floor(rv.line.length * 0.55)).map((p) => V.P(p)); along('River Halver', pts, `italic 500 ${mid ? 13 : 10.5}px Inter`, look.waterInk, 0.6); }
  // districts
  const D = [['THE POINT', [12450, 11350]], ['NORTHGATE', [10350, 4950]], ['WESTBAY', [5000, 9050]], ['EASTFIELD', [18950, 7050]], ['RIVERSIDE', [14300, 7500]], ['KESTREL HILL', [17300, 2500]], ['MARROW HEIGHTS', [2500, 5600]], ['STATION QUARTER', [11000, 8950]], ['OLD HARBOUR', [11300, 10650]], ['DOCKLANDS', [9400, 9950]]];
  if (opts.districts !== false) for (const [t, p] of D) put(p, t, `600 ${big ? 10.5 : 12.5}px Inter`, look.dark ? '#c9c1b5' : '#5b5048', big ? 1.6 : 2.2, 3);
  if (year >= 2044) put([16950, 11950], 'REACH', `700 ${big ? 11 : 14}px Inter`, look.dark ? '#e3b8ff' : '#6b3f99', 2.5);
  // the city's name on the far view
  if (big && opts.cityName !== false) put([12400, 1300], 'H A L V E R N', '700 26px Inter', ink, 4, 5);
  // places
  const pl = [[C.airport.c, 'Halvern International Airport', C.airport.year], [centroidOf(C.port.poly), 'Port of Halvern', C.port.year], [add(C.station.c, [0, -120]), 'Central Station', 1888], [C.civic[1].c, 'Stadium', 1998], [centroidOf(C.civic[0].poly), 'University', 1905], [[12700, 8350], 'Halvern Park', 1880]];
  for (const [p, t, y] of pl) if (y <= year) put(p, t, `600 ${big ? 10 : 12}px Inter`, look.dark ? '#f2e6d0' : '#3d342d', 0.2, 3.5);
  // motorway shields
  if (!close) for (const m of C.motorways) { if (m.year > year || m.ref === 'A') continue; const cum = cumLen(m.line), L = cum[cum.length - 1]; for (const t of m.ref === 'R' ? [0.22, 0.5, 0.8] : [0.5]) { const a = atLen(m.line, cum, L * t); const [x, y] = V.P(a.p); if (x < 10 || y < 10 || x > V.w - 10 || y > V.h - 10) continue; ctx.font = '700 10px Inter'; const tw = ctx.measureText(m.ref).width + 8; ctx.fillStyle = look.dark ? '#ffd27c' : '#2f6d3a'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(x - tw / 2, y - 7.5, tw, 15, 3); ctx.fill(); ctx.stroke(); ctx.fillStyle = look.dark ? '#111' : '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(m.ref, x, y + 0.5); } }
  // road names along (mid and close)
  if (mid) {
    for (const m of C.motorways) { if (m.year > year) continue; const pts = m.line.map((p) => V.P(p)).filter(([x, y]) => x > 30 && y > 30 && x < V.w - 30 && y < V.h - 30); if (pts.length > 8) along(m.name, pts, `600 ${close ? 13 : 11}px Inter`, look.dark ? '#ffe1a8' : '#6b3c12', 0.3, 3.5); }
    const NAMES = ['Station Avenue', 'King Street', 'Harbour Road', 'Grand Avenue', 'Mill Road', 'Bridge Street', 'Park Avenue', 'Union Street', 'Market Street', 'Quay Street', 'Elm Road', 'Tower Road', 'Victoria Road', 'High Street', 'Albion Street', 'Canal Street'];
    let n = 0; const placed = [];
    const arts = C.roads.filter((r) => (r.cls === 'arterial' || r.cls === 'secondary') && r.year <= year && inBox(V, r.bb, 0)).map((r) => ({ r, pts: r.line.map((p) => V.P(p)).filter(([x, y]) => x > 20 && y > 20 && x < V.w - 20 && y < V.h - 20) })).filter((o) => o.pts.length > 1).sort((a, b) => lengthOf(b.pts) - lengthOf(a.pts));
    for (const o of arts.slice(0, close ? 14 : 10)) { if (along(NAMES[n % NAMES.length], o.pts, `500 ${close ? 12 : 10.5}px Inter`, look.dark ? '#f6dcae' : '#4a3d33', 0.2)) n++; }
    if (close) { const locs = C.roads.filter((r) => r.cls === 'local' && inBox(V, r.bb, 0)).map((r) => ({ pts: r.line.map((p) => V.P(p)).filter(([x, y]) => x > 20 && y > 20 && x < V.w - 20 && y < V.h - 20) })).filter((o) => o.pts.length > 1 && lengthOf(o.pts) > 150).sort((a, b) => lengthOf(b.pts) - lengthOf(a.pts)); for (const o of locs.slice(0, 18)) { if (along(NAMES[n % NAMES.length], o.pts, '400 10.5px Inter', look.dark ? '#d9c9b0' : '#5d544c', 0.1)) n++; } }
  }
}
