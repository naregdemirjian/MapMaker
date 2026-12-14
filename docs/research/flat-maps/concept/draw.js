// Draws the town from gen.js in a chosen look, step by step. A view maps metres (x east, y south) to canvas pixels.
// Sizes are in metres on the ground with a smallest size on screen, as the plan proposes for flat maps.
'use strict';
/* global d3, MAKI */

function View(x0, y0, w, h, s) { return { x0, y0, w, h, s, P: (p) => [(p[0] - x0) * s, (p[1] - y0) * s] }; }
function viewAround(c, wm, w, h) { const s = w / wm; return View(c[0] - w / s / 2, c[1] - h / s / 2, w, h, s); }

const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const ramp = (stops) => { const S = stops.map(([v, c]) => [v, hex(c)]); return (v) => { if (v <= S[0][0]) return S[0][1]; for (let i = 1; i < S.length; i++) if (v <= S[i][0]) { const t = (v - S[i - 1][0]) / (S[i][0] - S[i - 1][0]); return S[i][1].map((c, k) => c + (S[i - 1][1][k] - c) * (1 - t)); } return S[S.length - 1][1]; }; };
const norm3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };

// ---------------------------------------------------------------- looks
const STYLES = {
  topo: {
    name: 'topo', land: ramp([[0, '#eef3df'], [12, '#f1f3dc'], [35, '#f5efd6'], [70, '#f2e4c9'], [120, '#ead5b6'], [200, '#dfc4a3']]),
    sea: ramp([[-30, '#97c6e3'], [-12, '#acd4ec'], [-4, '#c1e1f2'], [0, '#d3ebf7']]), shade: 0.7, relief: 2.4,
    coast: ['#3d8cc4', 1.1], depth: ['rgba(80,150,205,0.45)', 0.6], contour: ['rgba(165,105,55,0.5)', 0.55], contourIdx: ['rgba(150,90,40,0.85)', 1.0], contourLabel: '#97613a',
    forest: { fill: '#cfe5b9', edge: '#86b870', tree: 'rgba(110,165,90,0.35)' }, fields: { tones: ['#fbf6e0', '#f3f6dd', '#faf1dc', '#e9f2dc'], hedge: '#9dbb83', rows: 'rgba(150,140,90,0.16)' },
    river: { edge: '#3d8cc4', fill: '#cbe7f5' },
    road: { main: ['#5c4430', '#f6c35a', 13], minor: ['#6c6c6c', '#ffffff', 9], street: ['#8c8076', '#ffffff', 8.5], lane: ['#a3978b', '#fffdf7', 5.5], track: ['#8a6847', 1.3, [5, 3]] },
    building: ['#7d6a5e', '#4c3e36'], landmark: '#352b26', wall: '#463a33', mole: ['#b9b0a4', '#6d655c'], jetty: ['#cdb38a', '#7a6548'], quay: '#4d4640',
    icon: '#2b2623', iconHalo: '#ffffff', grid: 'rgba(70,110,170,0.22)',
    font: { town: '700 30px Inter', district: '600 12px Inter', water: 'italic 21px "Liberation Serif"', river: 'italic 14px "Liberation Serif"', hill: 'italic 600 12px Inter', wood: 'italic 600 12px Inter', road: '600 9.5px Inter', spot: '500 9.5px Inter', fields: 'italic 500 11px Inter' },
    ink: { town: '#2a2420', district: '#5a4b43', water: '#2b6da3', hill: '#7a5235', wood: '#3c6a33', road: '#3a322e', spot: '#5a4636', fields: '#7d7151' }, halo: 'rgba(255,255,250,0.9)', spacing: { town: 9, district: 4, water: 4, wood: 1, hill: 1 },
  },
  old: {
    name: 'old', land: ramp([[0, '#eadcb8'], [200, '#eadcb8']]), sea: ramp([[-30, '#ddd3b5'], [0, '#e4d9ba']]), shade: 0.18, relief: 3,
    coast: ['#3a2f24', 1.6], waterLines: ['rgba(70,95,120,0.55)', 0.65], hachure: '#4f3d2b',
    forest: { tree: true, fill: 'rgba(160,165,110,0.18)', ink: '#3e4a2c', crown: '#c9cca0' }, fields: { stipple: 'rgba(120,95,60,0.30)', hedge: 'rgba(90,75,45,0.45)' },
    river: { edge: '#3a2f24', fill: '#dfdcc6' },
    road: { main: ['#3a2f24', '#f2e6c6', 12], minor: ['#3a2f24', '#f2e6c6', 9], street: ['#3a2f24', '#f2e6c6', 8], lane: ['#3a2f24', '#f2e6c6', 5], track: ['#4a3b2a', 1.1, [1.5, 2.5]] },
    building: ['#b0533d', '#6e2c1f'], landmark: '#6e2c1f', wall: '#3a2f24', mole: ['#d8ccab', '#3a2f24'], jetty: ['#d8ccab', '#3a2f24'], quay: '#3a2f24',
    icon: '#3a2f24', iconHalo: 'rgba(234,220,184,0.9)',
    font: { town: '700 32px Caladea', district: 'italic 700 13px Caladea', water: 'italic 24px Caladea', river: 'italic 15px Caladea', hill: 'italic 14px Caladea', wood: 'italic 14px Caladea', road: 'italic 10.5px Caladea', spot: 'italic 10px Caladea', fields: 'italic 13px Caladea' },
    ink: { town: '#2b2117', district: '#3a2c1e', water: '#3d5468', hill: '#3a2c1e', wood: '#3a2c1e', road: '#3a2c1e', spot: '#3a2c1e', fields: '#3a2c1e' }, halo: 'rgba(234,220,184,0.85)', spacing: { town: 10, district: 3, water: 6, wood: 2, hill: 2 },
  },
  blue: {
    name: 'blue', land: ramp([[0, '#173f75'], [200, '#1b4882']]), sea: ramp([[-30, '#0d2c57'], [0, '#11335f']]), shade: 0.55, relief: 3,
    coast: ['#eaf3ff', 1.2], waterLines: ['rgba(160,200,240,0.35)', 0.6, [3, 3]], contour: ['rgba(140,190,240,0.35)', 0.55], contourIdx: ['rgba(170,210,250,0.7)', 0.9], contourLabel: '#b9d6f5',
    forest: { outline: 'rgba(200,225,250,0.75)', mark: 'rgba(200,225,250,0.45)' }, fields: { outline: 'rgba(170,205,240,0.28)' },
    river: { edge: '#eaf3ff', fill: '#11335f' },
    road: { main: ['#eaf3ff', '#173f75', 13], minor: ['#d5e6fa', '#173f75', 9], street: ['#c4dbf6', '#173f75', 8], lane: ['#a9c8ee', '#173f75', 5], track: ['#a9c8ee', 1, [4, 3]] },
    building: ['rgba(230,242,255,0.16)', '#e6f1ff'], landmark: 'rgba(230,242,255,0.5)', wall: '#eaf3ff', mole: ['#173f75', '#eaf3ff'], jetty: ['#173f75', '#eaf3ff'], quay: '#eaf3ff',
    icon: '#eaf3ff', iconHalo: 'rgba(23,63,117,0.9)', grid: ['rgba(120,170,230,0.16)', 'rgba(140,190,240,0.32)'],
    font: { town: '700 26px "JetBrains Mono"', district: '600 11px "JetBrains Mono"', water: '500 16px "JetBrains Mono"', river: '500 11px "JetBrains Mono"', hill: '500 11px "JetBrains Mono"', wood: '500 11px "JetBrains Mono"', road: '500 9px "JetBrains Mono"', spot: '500 9px "JetBrains Mono"', fields: '500 10px "JetBrains Mono"' },
    ink: { town: '#ffffff', district: '#d6e8ff', water: '#bcd8f7', hill: '#d6e8ff', wood: '#d6e8ff', road: '#eaf3ff', spot: '#d6e8ff', fields: '#d6e8ff' }, halo: 'rgba(20,58,110,0.9)', spacing: { town: 6, district: 3, water: 4, wood: 1, hill: 1 },
  },
  dark: {
    name: 'dark', land: ramp([[0, '#151b21'], [60, '#1a2128'], [200, '#222b33']]), sea: ramp([[-30, '#05090e'], [0, '#0a121b']]), shade: 1.3, relief: 3.4,
    coast: ['#4f9fb8', 1.0], depth: ['rgba(79,159,184,0.18)', 0.6], contour: ['rgba(110,150,165,0.16)', 0.55], contourIdx: ['rgba(120,165,180,0.3)', 0.8],
    forest: { fill: 'rgba(60,95,80,0.28)', edge: 'rgba(90,140,115,0.35)' }, fields: { tones: ['#181e23', '#1a2025', '#171d21', '#1b2126'], hedge: 'rgba(120,140,130,0.12)' },
    river: { edge: '#4f9fb8', fill: '#0a141e' },
    road: { main: ['#5a4320', '#e3a843', 12], minor: ['#2a3036', '#8d98a3', 8], street: ['#262c32', '#626d78', 7.5], lane: ['#22282d', '#4b545d', 5], track: ['#4f5962', 1.1, [4, 3]] },
    building: ['#2c343c', '#3e4851'], landmark: '#55626e', wall: '#6d7983', mole: ['#2a3138', '#55616b'], jetty: ['#2a3138', '#55616b'], quay: '#6d7983',
    icon: '#d9dee3', iconHalo: 'rgba(10,14,18,0.9)',
    font: { town: '300 30px Inter', district: '500 11px Inter', water: 'italic 300 18px Inter', river: 'italic 300 12px Inter', hill: '400 11px Inter', wood: '400 11px Inter', road: '500 9px Inter', spot: '400 9px Inter', fields: '400 10px Inter' },
    ink: { town: '#e8ecef', district: '#aab4bd', water: '#5fa9c2', hill: '#9aa6b0', wood: '#7fa596', road: '#c9d0d6', spot: '#8d99a3', fields: '#8d99a3' }, halo: 'rgba(8,11,15,0.85)', spacing: { town: 16, district: 5, water: 6, wood: 3, hill: 3 },
  },
};

// ---------------------------------------------------------------- geometry prepared once (metres)
function prep(G) {
  if (G._prep) return G._prep;
  const { GW, GH, CELL } = G;
  const toM = (r) => r.map(([x, y]) => [x * CELL, y * CELL]);
  const edge = (p) => p[0] <= 1e-6 || p[1] <= 1e-6 || p[0] >= GW - 1e-6 || p[1] >= GH - 1e-6;
  const ringLines = (ring) => { const out = []; let cur = []; for (let i = 0; i < ring.length; i++) { const p = ring[i]; if (i && edge(p) && edge(ring[i - 1])) { if (cur.length > 1) out.push(cur); cur = [p]; } else cur.push(p); } if (cur.length > 1) out.push(cur); return out.map(toM); };
  const C = d3.contours().size([GW, GH]);
  const polys = (vals, t) => C.thresholds([t])(vals)[0].coordinates.map((poly) => poly.map((r) => chaikin(toM(r).slice(0, -1), 2, true)));
  const lines = (vals, t) => C.thresholds([t])(vals)[0].coordinates.flatMap((poly) => poly.flatMap(ringLines)).map((l) => chaikin(l, 1));
  const P = { lines };
  P.land = polys(G.H, 0);
  let max = 0; for (const h of G.H) max = Math.max(max, h);
  P.maxH = max;
  P.contours = [];
  for (let l = 5; l < max; l += 5) P.contours.push({ level: l, index: l % 25 === 0, lines: lines(G.H, l) });
  P.depths = [-2, -5, -10, -20].map((l) => ({ level: l, lines: lines(G.H, l) }));
  P.waterLines = [8, 18, 30, 44, 61, 81, 105, 134, 168].map((l) => ({ level: l, lines: lines(G.D, l) }));
  P.forest = polys(G.F, 0.015);
  G._prep = P;
  return P;
}

// hachures: strokes running downhill from rows set along the slope, thicker where steeper (computed once)
function hachures(G) {
  if (G._hach) return G._hach;
  const P = prep(G), out = [], step = 6.5, band = 6;
  const grad = (p) => { const e = 6; return [(G.hAt(p[0] + e, p[1]) - G.hAt(p[0] - e, p[1])) / (2 * e), (G.hAt(p[0], p[1] + e) - G.hAt(p[0], p[1] - e)) / (2 * e)]; };
  for (let l = 3; l < P.maxH; l += band) {
    for (const line of P.lines(G.H, l)) {
      let carry = Math.random() * step;
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], b = line[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let t = carry; t < d; t += step) {
          const p = [a[0] + ((b[0] - a[0]) * t) / d, a[1] + ((b[1] - a[1]) * t) / d], g0 = grad(p), sl = Math.hypot(g0[0], g0[1]);
          if (sl < 0.035) continue;
          const pts = [p]; let q = p, len = 0;
          while (len < 60) {
            const g = grad(q), m = Math.hypot(g[0], g[1]); if (m < 0.02) break;
            q = [q[0] - (g[0] / m) * 2, q[1] - (g[1] / m) * 2]; len += 2; pts.push(q);
            if (G.hAt(q[0], q[1]) < l - band + 0.4) break;
          }
          if (pts.length > 2) out.push({ pts, w: Math.min(1, sl / 0.3) });
        }
        carry = ((carry - d) % step + step) % step;
      }
    }
  }
  G._hach = out;
  return out;
}

function groundCanvases(G, st) {
  const key = '_ground_' + st.name;
  if (G[key]) return G[key];
  const { GW, GH, CELL, H } = G;
  const mk = () => { const c = document.createElement('canvas'); c.width = GW; c.height = GH; return c; };
  const land = mk(), sea = mk();
  const li = land.getContext('2d').createImageData(GW, GH), si = sea.getContext('2d').createImageData(GW, GH);
  const L = norm3([-1, -1, 1.3]);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const k = j * GW + i, h = H[k];
    const hp = (a, b) => Math.max(0, H[Math.max(0, Math.min(GH - 1, b)) * GW + Math.max(0, Math.min(GW - 1, a))]);
    const hx = (hp(i + 1, j) - hp(i - 1, j)) / (2 * CELL), hy = (hp(i, j + 1) - hp(i, j - 1)) / (2 * CELL);
    const n = norm3([-hx * st.relief, -hy * st.relief, 1]), shade = n[0] * L[0] + n[1] * L[1] + n[2] * L[2] - L[2];
    const f = Math.max(st.name === 'dark' ? 0.4 : 0.66, 1 + st.shade * shade * 1.5);
    const lc = st.land(Math.max(0, h)), sc = st.sea(Math.min(0, h));
    for (let c = 0; c < 3; c++) { li.data[k * 4 + c] = Math.max(0, Math.min(255, lc[c] * f)); si.data[k * 4 + c] = sc[c]; }
    li.data[k * 4 + 3] = si.data[k * 4 + 3] = 255;
  }
  land.getContext('2d').putImageData(li, 0, 0); sea.getContext('2d').putImageData(si, 0, 0);
  return (G[key] = { land, sea });
}

// ---------------------------------------------------------------- drawing helpers
function polyPath(ctx, V, polys) { ctx.beginPath(); for (const poly of polys) for (const ring of poly) { ring.forEach((p, i) => { const [x, y] = V.P(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); } }
function linePath(ctx, V, line, close = false) { line.forEach((p, i) => { const [x, y] = V.P(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); if (close) ctx.closePath(); }
function strokeLines(ctx, V, lines, color, width, dash) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash ?? []); ctx.beginPath(); for (const l of lines) linePath(ctx, V, l); ctx.stroke(); ctx.setLineDash([]); }
const W = (V, metres, minPx) => Math.max(minPx, metres * V.s);
const inView = (V, p, pad = 60) => { const [x, y] = V.P(p); return x > -pad && y > -pad && x < V.w + pad && y < V.h + pad; };
function icon(ctx, name, x, y, size, color, halo) {
  const d = MAKI[name]; if (!d) return;
  const path = new Path2D(d), k = size / 15;
  ctx.save(); ctx.translate(x - size / 2, y - size / 2); ctx.scale(k, k);
  if (halo) { ctx.strokeStyle = halo; ctx.lineWidth = 3.2 / k * (size / 15); ctx.lineJoin = 'round'; ctx.stroke(path); }
  ctx.fillStyle = color; ctx.fill(path); ctx.restore();
}
function haloText(ctx, text, x, y, font, color, halo, spacing = 0, hw = 3) {
  ctx.font = font; ctx.letterSpacing = spacing + 'px'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (halo) { ctx.strokeStyle = halo; ctx.lineWidth = hw; ctx.lineJoin = 'round'; ctx.strokeText(text, x, y); }
  ctx.fillStyle = color; ctx.fillText(text, x, y); ctx.letterSpacing = '0px';
}
/** Text set glyph by glyph along a line of screen points, centred at fraction `at`; flipped to read left to right. */
function textAlong(ctx, text, pts, at, font, color, halo, spacing = 0, dy = 0, hw = 3) {
  if (pts.length < 2) return false;
  if (pts[pts.length - 1][0] < pts[0][0]) pts = pts.slice().reverse(), at = 1 - at;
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
function sub2(pl, t0, t1) { // a part of a polyline between two fractions of its length
  const L = lengthOf(pl), a = t0 * L, b = t1 * L, out = []; let s = 0;
  for (let i = 0; i < pl.length; i++) { if (i) s += dist(pl[i - 1], pl[i]); if (s >= a && s <= b) out.push(pl[i]); }
  return out;
}

const ALL = ['ground', 'contours', 'water', 'land', 'roads', 'buildings', 'symbols', 'names'];

// ---------------------------------------------------------------- the map
function drawMap(ctx, G, V, st, opts = {}) {
  const show = new Set(opts.show ?? ALL), P = prep(G), fresh = new Set(opts.fresh ?? []);
  const wash = () => { if (opts.washed) return; opts.washed = true; ctx.fillStyle = opts.wash ?? 'rgba(255,255,255,0.42)'; ctx.fillRect(0, 0, V.w, V.h); };
  const layer = (name, fn) => { if (!show.has(name)) return; if (fresh.size && fresh.has(name)) wash(); fn(); };
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, V.w, V.h); ctx.clip();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const gc = groundCanvases(G, st), [ox, oy] = V.P([0, 0]), GWp = G.WM * V.s, GHp = G.HM * V.s;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  const landClip = () => { polyPath(ctx, V, P.land); ctx.clip('evenodd'); };

  // ---- ground: sea floor, land with shading, coast
  layer('ground', () => {
    ctx.drawImage(gc.sea, ox, oy, GWp, GHp);
    if (st.waterLines) for (const w of P.waterLines) strokeLines(ctx, V, w.lines, st.waterLines[0], st.waterLines[1] * (1 - w.level / 260), st.waterLines[2]);
    if (st.depth && show.has('water')) for (const d of P.depths) strokeLines(ctx, V, d.lines, st.depth[0], st.depth[1]);
    ctx.save(); landClip(); ctx.drawImage(gc.land, ox, oy, GWp, GHp); ctx.restore();
    if (st.name === 'blue') { // a drawing grid
      for (const [stepM, color] of [[50, st.grid[0]], [250, st.grid[1]]]) { ctx.strokeStyle = color; ctx.lineWidth = stepM === 50 ? 0.5 : 0.9; ctx.beginPath(); for (let x = Math.ceil(V.x0 / stepM) * stepM; x < V.x0 + V.w / V.s; x += stepM) { const [px] = V.P([x, 0]); ctx.moveTo(px, 0); ctx.lineTo(px, V.h); } for (let y = Math.ceil(V.y0 / stepM) * stepM; y < V.y0 + V.h / V.s; y += stepM) { const [, py] = V.P([0, y]); ctx.moveTo(0, py); ctx.lineTo(V.w, py); } ctx.stroke(); }
    }
    if (st.name === 'old') { // hachures
      ctx.save(); landClip();
      const H = hachures(G); ctx.strokeStyle = st.hachure;
      const k = Math.min(1.4, Math.max(0.55, V.s * 1.15));
      for (const h of H) { if (!inView(V, h.pts[0], 80)) continue; ctx.lineWidth = (0.25 + 1.5 * h.w) * k; ctx.beginPath(); linePath(ctx, V, h.pts); ctx.stroke(); }
      ctx.restore();
    }
    ctx.save(); polyPath(ctx, V, P.land); ctx.strokeStyle = st.coast[0]; ctx.lineWidth = st.coast[1]; if (st.name === 'dark') { ctx.shadowColor = 'rgba(79,159,184,0.6)'; ctx.shadowBlur = 6; } ctx.stroke(); ctx.restore();
  });

  // ---- land cover: fields, forest
  layer('land', () => {
    ctx.save(); landClip();
    if (st.name === 'topo') ctx.globalCompositeOperation = 'multiply';
    const fl = st.fields;
    for (const f of G.fields) {
      if (!inView(V, f.c, 300)) continue;
      ctx.beginPath(); linePath(ctx, V, f.poly, true);
      if (fl.tones) { ctx.fillStyle = fl.tones[f.tone]; ctx.fill(); }
      if ((fl.rows || fl.stipple) && f.rows) {
        ctx.save(); ctx.clip();
        const [cx, cy] = V.P(f.c), R = 260 * V.s, sp = Math.max(3, 11 * V.s);
        ctx.translate(cx, cy); ctx.rotate(f.angle); ctx.strokeStyle = fl.rows ?? fl.stipple; ctx.lineWidth = fl.stipple ? 0.9 : 0.8; ctx.setLineDash(fl.stipple ? [1, 3] : []);
        ctx.beginPath(); for (let y = -R; y < R; y += sp) { ctx.moveTo(-R, y); ctx.lineTo(R, y); } ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
      }
      if (fl.hedge || fl.outline) { ctx.strokeStyle = fl.hedge ?? fl.outline; ctx.lineWidth = W(V, 1.6, 0.7); ctx.beginPath(); linePath(ctx, V, f.poly, true); ctx.stroke(); }
    }
    const fo = st.forest;
    if (fo.fill) { ctx.fillStyle = fo.fill; polyPath(ctx, V, P.forest); ctx.fill('evenodd'); }
    ctx.globalCompositeOperation = 'source-over';
    if (fo.edge) { ctx.strokeStyle = fo.edge; ctx.lineWidth = W(V, 1.6, 0.8); polyPath(ctx, V, P.forest); ctx.stroke(); }
    if (fo.outline) { ctx.strokeStyle = fo.outline; ctx.lineWidth = 0.9; ctx.setLineDash([4, 3]); polyPath(ctx, V, P.forest); ctx.stroke(); ctx.setLineDash([]); }
    if (fo.tree === true) { // little drawn trees with a shadow
      const r = W(V, 5.2, 2.1);
      for (const t of G.trees) { if (!inView(V, t.p, 10)) continue; const [x, y] = V.P(t.p), rr = r * t.s; ctx.fillStyle = 'rgba(60,50,30,0.22)'; ctx.beginPath(); ctx.ellipse(x + rr * 0.45, y + rr * 0.55, rr, rr * 0.7, 0, 0, 7); ctx.fill(); ctx.fillStyle = fo.crown; ctx.strokeStyle = fo.ink; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.fill(); ctx.stroke(); }
    } else if (fo.tree) {
      ctx.fillStyle = fo.tree; const r = W(V, 3.4, 1.1);
      ctx.beginPath(); for (const t of G.trees) { if (!inView(V, t.p, 6)) continue; const [x, y] = V.P(t.p); ctx.moveTo(x + r * t.s, y); ctx.arc(x, y, r * t.s, 0, 7); } ctx.fill();
    } else if (fo.mark) {
      ctx.strokeStyle = fo.mark; ctx.lineWidth = 0.7; const r = W(V, 3, 1.3);
      ctx.beginPath(); G.trees.forEach((t, i) => { if (i % 3 || !inView(V, t.p, 6)) return; const [x, y] = V.P(t.p); ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 7); }); ctx.stroke();
    }
    ctx.restore();
  });

  // ---- contours with height labels (read uphill)
  layer('contours', () => {
    if (!st.contour) return;
    for (const c of P.contours) strokeLines(ctx, V, c.lines, c.index ? st.contourIdx[0] : st.contour[0], c.index ? st.contourIdx[1] : st.contour[1]);
    if (!st.contourLabel || opts.noContourLabels) return;
    const placed = opts.placed ?? (opts.placed = []);
    for (const c of P.contours) {
      if (!c.index) continue;
      for (const line of c.lines) {
        if (lengthOf(line) < 500) continue;
        for (const t of [0.25, 0.62]) {
          const a = along(line, t), p = a.p;
          if (!inView(V, p, -30) || dist(p, G.market) < 700 || dist(p, G.newTownC) < 650) continue;
          if (G.roads.some((r) => polyDist(p, r.line) < 60) || polyDist(p, G.river) < 60) continue;
          const [x, y] = V.P(p);
          if (placed.some((b) => Math.abs(b[0] - x) < 70 && Math.abs(b[1] - y) < 40)) continue;
          let ang = Math.atan2(a.dir[1], a.dir[0]);
          const g = [G.hAt(p[0] + 8, p[1]) - G.hAt(p[0] - 8, p[1]), G.hAt(p[0], p[1] + 8) - G.hAt(p[0], p[1] - 8)];
          if (Math.sin(ang) * g[0] - Math.cos(ang) * g[1] < 0) ang += Math.PI;
          ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
          const bg = st.land(c.level);
          ctx.font = st.font.spot; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.strokeStyle = `rgb(${bg.map(Math.round).join(',')})`; ctx.lineWidth = 4; ctx.strokeText(String(c.level), 0, 0);
          ctx.fillStyle = st.contourLabel; ctx.fillText(String(c.level), 0, 0); ctx.restore();
          placed.push([x, y]);
        }
      }
    }
  });

  // ---- water: river (wider towards the sea), mill pond, stream
  layer('water', () => {
    const rv = st.river;
    ctx.save(); landClip();
    ctx.strokeStyle = rv.edge; ctx.lineWidth = W(V, 2.2, 1); ctx.beginPath(); linePath(ctx, V, G.tributary); ctx.stroke();
    const seg = (pass) => { for (let i = 1; i < G.river.length; i++) { const t = i / (G.river.length - 1), w = 2 * G.riverHalf(t) * V.s; ctx.lineWidth = pass ? Math.max(0.6, w - 1.6) : Math.max(1.4, w + 1.6); ctx.beginPath(); const a = V.P(G.river[i - 1]), b = V.P(G.river[i]); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } };
    ctx.strokeStyle = rv.edge; seg(0);
    ctx.strokeStyle = rv.fill; seg(1);
    ctx.restore();
    const pd = G.pond; ctx.save(); const [px, py] = V.P(pd.c); ctx.translate(px, py); ctx.rotate(Math.atan2(pd.dir[1], pd.dir[0]));
    ctx.beginPath(); ctx.ellipse(0, 0, pd.rx * V.s, pd.ry * V.s, 0, 0, 7); ctx.fillStyle = rv.fill; ctx.fill(); ctx.strokeStyle = rv.edge; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
    if (st.name === 'dark') { ctx.save(); ctx.shadowColor = 'rgba(79,159,184,0.5)'; ctx.shadowBlur = 5; ctx.restore(); }
  });

  // ---- roads and streets: casings under fills, so junctions join; tracks dashed; a bridge
  layer('roads', () => {
    const order = ['lane', 'street', 'minor', 'main'];
    const items = [...G.streets.map((s) => ({ kind: s.kind, line: s.line })), ...G.roads.filter((r) => r.kind !== 'track').map((r) => ({ kind: r.kind, line: r.line }))];
    const tr = st.road.track;
    for (const r of G.roads.filter((r) => r.kind === 'track')) { ctx.strokeStyle = tr[0]; ctx.lineWidth = Math.max(tr[1], 2.4 * V.s * 0.5); ctx.setLineDash(tr[2]); ctx.beginPath(); linePath(ctx, V, r.line); ctx.stroke(); }
    ctx.setLineDash([]);
    for (const pass of [0, 1]) for (const kind of order) {
      const [cas, fill, m] = st.road[kind], wpx = W(V, m, kind === 'main' ? 3 : kind === 'minor' ? 2.4 : kind === 'street' ? 1.9 : 1.3);
      ctx.strokeStyle = pass ? fill : cas; ctx.lineWidth = pass ? wpx : wpx + Math.max(1.2, 0.18 * wpx);
      ctx.beginPath(); for (const it of items) if (it.kind === kind) linePath(ctx, V, it.line); ctx.stroke();
    }
    // a bridge: parapets where the High Street crosses the river
    const { t } = polyNearest(G.bridge, G.mainLine), a = along(G.mainLine, t), n = [-a.dir[1], a.dir[0]], half = (G.riverHalf(0.86) + 9), off = (st.road.main[2] / 2 + 2.5);
    ctx.strokeStyle = st.road.main[0]; ctx.lineWidth = Math.max(1, 1.6 * V.s);
    for (const sgn of [1, -1]) { const c = add(a.p, mul(n, sgn * off)); const p0 = add(c, mul(a.dir, -half)), p1 = add(c, mul(a.dir, half)); ctx.beginPath(); linePath(ctx, V, [add(p0, mul(add(mul(a.dir, -1), mul(n, sgn)), 4)), p0, p1, add(p1, mul(add(a.dir, mul(n, sgn)), 4))]); ctx.stroke(); }
  });

  // ---- buildings, walls, the harbour
  layer('buildings', () => {
    const [bf, be] = st.building;
    ctx.fillStyle = st.mole[0]; ctx.strokeStyle = st.mole[1]; ctx.lineWidth = 1;
    ctx.beginPath(); for (let i = 0; i < G.mole.length; i++) { const p = V.P(G.mole[i]); i ? ctx.lineTo(...p) : ctx.moveTo(...p); }
    ctx.lineWidth = W(V, 12, 3) + 2; ctx.strokeStyle = st.mole[1]; ctx.stroke(); ctx.lineWidth = W(V, 12, 3); ctx.strokeStyle = st.mole[0]; ctx.stroke();
    for (const j of G.jetties) { ctx.beginPath(); linePath(ctx, V, j, true); ctx.fillStyle = st.jetty[0]; ctx.fill(); ctx.strokeStyle = st.jetty[1]; ctx.lineWidth = 0.8; ctx.stroke(); }
    ctx.strokeStyle = st.quay; ctx.lineWidth = W(V, 3, 1.4); ctx.beginPath(); linePath(ctx, V, G.quay); ctx.stroke();
    ctx.beginPath(); for (const b of G.buildings) { if (b.landmark || !inView(V, b.c, 20)) continue; linePath(ctx, V, b.poly, true); }
    ctx.fillStyle = bf; ctx.fill(); ctx.strokeStyle = be; ctx.lineWidth = Math.min(0.8, Math.max(0.35, V.s * 0.5)); ctx.stroke();
    ctx.beginPath(); for (const b of G.buildings) { if (!b.landmark || b.landmark === 'castle') continue; linePath(ctx, V, b.poly, true); }
    ctx.fillStyle = st.landmark; ctx.fill(); ctx.strokeStyle = be; ctx.stroke();
    // walls with towers, the castle
    ctx.strokeStyle = st.wall; ctx.lineWidth = W(V, 4.5, 1.8);
    ctx.beginPath(); for (const r of G.walls) linePath(ctx, V, r); ctx.stroke();
    ctx.fillStyle = st.wall; for (const t of G.towers) { const [x, y] = V.P(t); ctx.beginPath(); ctx.arc(x, y, W(V, 6, 2.2), 0, 7); ctx.fill(); }
    ctx.beginPath(); linePath(ctx, V, G.castlePoly, true); ctx.fillStyle = st.name === 'old' ? '#e2d3ae' : st.name === 'blue' ? 'rgba(230,242,255,0.12)' : st.name === 'dark' ? '#20272e' : '#e9e1d3'; ctx.fill(); ctx.strokeStyle = st.wall; ctx.lineWidth = W(V, 5, 1.8); ctx.stroke();
    ctx.fillStyle = st.wall; for (const t of G.castleTowers) { const [x, y] = V.P(t); ctx.beginPath(); ctx.arc(x, y, W(V, 8, 2.6), 0, 7); ctx.fill(); }
    { const [x, y] = V.P(G.castle); ctx.fillStyle = st.landmark; const d = W(V, 16, 4); ctx.fillRect(x - d / 2, y - d / 2, d, d); }
  });

  // ---- symbols
  layer('symbols', () => {
    const z = Math.max(11, Math.min(22, 26 * V.s));
    const sym = [['religious-christian', add(G.church, [0, -30])], ['castle', add(G.castle, [0, -56])], ['windmill', G.windmill], ['lighthouse', G.lighthouse], ['viewpoint', G.viewpoint], ['watermill', add(G.pond.c, [60, -40])], ['harbor', G.mark.harbour], ['town-hall', add(G.hall, [-30, -6])]];
    for (const [n, p] of sym) { if (!inView(V, p, 10)) continue; const [x, y] = V.P(p); icon(ctx, n, x, y, z, st.icon, st.iconHalo); }
    // spot heights
    ctx.fillStyle = st.ink.spot;
    for (const [p, h] of [[G.castle, G.castleH], [G.viewpoint, G.viewpointH]]) { if (!inView(V, p)) continue; const [x, y] = V.P(p), q = add([x, y], [16, 14]); ctx.beginPath(); ctx.arc(x + 16, y + 3, 1.8, 0, 7); ctx.fill(); haloText(ctx, String(Math.round(h)), q[0] + 10, q[1], st.font.spot, st.ink.spot, st.halo, 0, 3); ctx.fillStyle = st.ink.spot; }
  });

  // ---- names
  layer('names', () => {
    const f = st.font, ink = st.ink, sp = st.spacing, halo = st.halo;
    const pts = (pl) => pl.map((p) => V.P(p));
    const L = Object.fromEntries(G.labels.map((l) => [l.kind + ':' + l.text, l]));
    const at = (l) => V.P(l.at);
    const big = Math.max(0.55, Math.min(1.25, V.s * 1.3));
    const scaleFont = (font, k) => font.replace(/(\d+(\.\d+)?)px/, (m, n) => (parseFloat(n) * k).toFixed(1) + 'px');
    for (const l of G.labels) {
      if (!inView(V, l.at, 100)) continue;
      const [x, y] = at(l);
      if (l.kind === 'town') haloText(ctx, l.text, x, y, scaleFont(f.town, big), ink.town, halo, sp.town * big, 5);
      else if (l.kind === 'district') haloText(ctx, l.text, x, y, scaleFont(f.district, Math.max(0.8, big)), ink.district, halo, sp.district, 3.5);
      else if (l.kind === 'sea') haloText(ctx, l.text, x, y, scaleFont(f.water, Math.max(0.8, big)), ink.water, null, sp.water);
      else if (l.kind === 'hill') haloText(ctx, l.text, x, y, f.hill, ink.hill, halo, sp.hill, 3);
      else if (l.kind === 'wood') haloText(ctx, l.text, x, y, f.wood, ink.wood, halo, sp.wood, 3);
      else if (l.kind === 'fields') haloText(ctx, l.text, x, y, f.fields, ink.fields, halo, 1, 3);
    }
    textAlong(ctx, st.name === 'blue' ? 'RIVER ALDER' : 'River Alder', pts(sub2(G.river, 0.34, 0.58)), 0.5, f.river, ink.water, halo, st.name === 'old' ? 2 : 1.5, -(G.riverHalf(0.45) * V.s + 9));
    const roadName = (r, t0, t1, at2) => textAlong(ctx, r.name, pts(sub2(r.line, t0, t1)), at2, f.road, ink.road, st.name === 'topo' || st.name === 'old' ? null : halo, 0.6, 0.5, 2.5);
    const hs = G.roads.find((r) => r.name === 'High Street'), mr = G.roads.find((r) => r.name === 'Mill Road'), lr = G.roads.find((r) => r.name === 'Lighthouse Road');
    if (V.s > 0.55) { roadName(hs, 0.2, 0.32, 0.5); roadName(hs, 0.52, 0.66, 0.5); roadName(mr, 0.25, 0.5, 0.5); roadName(lr, 0.35, 0.75, 0.5); }
  });
  ctx.restore();
}
