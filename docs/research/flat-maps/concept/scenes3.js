'use strict';
/* global SCENES, scene, el, canvas, offscreen, drawMap, STYLES, View, viewAround, MAKI, along, lengthOf, linePath, add, sub, mul, dist, polyNearest, haloText, icon, sub2, scaleBar, northArrow, mulberry32, valueNoise, fbm, ramp, DPR, hex */

// ------------------------------------------------------------------ a region (500 km) and a planet, for the locator and the nested maps
function regionMap(ctx, w, h, opts = {}) {
  const n = valueNoise(77), n2 = valueNoise(78), land = ramp([[0, '#dfe8c8'], [0.15, '#e9e6c2'], [0.35, '#e7d3a8'], [0.6, '#d8b68c'], [1, '#c9a27a']]), sea = ramp([[-1, '#9ec8e6'], [0, '#c9e3f3']]);
  const { c, ctx: o } = offscreen(w, h, 1), id = o.createImageData(w, h);
  const H = (x, y) => { const u = x / w, v = y / h; return 0.9 * fbm(n, u * 3.2 + 1.3, v * 3.2 + 0.4, 6) + 0.35 - 0.9 * Math.max(0, v - 0.62) + 0.25 * fbm(n2, u * 9, v * 9, 3) - 0.3 * Math.max(0, 0.18 - u) * 4; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = H(x, y), ex = H(x + 1, y) - H(x - 1, y), ey = H(x, y + 1) - H(x, y - 1), sh = 1 + (-ex - ey) * 9;
    const col = e > 0 ? land(Math.min(1, e * 1.4)).map((v) => v * Math.max(0.75, Math.min(1.15, sh))) : sea(Math.max(-1, e * 2.2));
    const k = (y * w + x) * 4; id.data[k] = col[0]; id.data[k + 1] = col[1]; id.data[k + 2] = col[2]; id.data[k + 3] = 255;
  }
  o.putImageData(id, 0, 0); ctx.drawImage(c, 0, 0, w, h);
  // the coast line
  ctx.strokeStyle = '#4a90c2'; ctx.lineWidth = 0.8;
  for (let y = 1; y < h - 1; y += 1) for (let x = 1; x < w - 1; x += 1) { if ((H(x, y) > 0) !== (H(x + 1, y) > 0) || (H(x, y) > 0) !== (H(x, y + 1) > 0)) { ctx.fillStyle = '#5b98c8'; ctx.fillRect(x, y, 1, 1); } }
  // towns: on the land near the coast
  const towns = []; const r = mulberry32(9);
  for (let k = 0; k < 4000 && towns.length < (opts.small ? 5 : 9); k++) { const x = 20 + r() * (w - 40), y = 20 + r() * (h - 40), e = H(x, y); if (e > 0.02 && e < 0.25 && x < w - 80 && towns.every((t) => Math.hypot(t[0] - x, t[1] - y) > w / 7)) towns.push([x, y]); }
  const names = ['Kestrel Bay', 'Harrowgate', 'Pellam', 'Wendover', 'Cray', 'Ashby', 'Moorfold', 'Tarn', 'Elsworth'];
  // the town of the plan: on the coast, towards the middle
  let best = [w * 0.5, h * 0.5], bd = 1e9; for (let y = h * 0.3; y < h * 0.85; y += 2) for (let x = w * 0.35; x < w * 0.65; x += 2) { if (H(x, y) > 0 && H(x, y + 4) <= 0) { const d = Math.hypot(x - w * 0.5, y - h * 0.55); if (d < bd) { bd = d; best = [x, y]; } } }
  ctx.font = '600 10.5px Inter'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  towns.forEach((t, i) => { if (Math.hypot(t[0] - best[0], t[1] - best[1]) < 40) return; ctx.fillStyle = '#3a312b'; ctx.beginPath(); ctx.arc(t[0], t[1], 2.6, 0, 7); ctx.fill(); haloText(ctx, names[i], t[0] + 6 + ctx.measureText(names[i]).width / 2, t[1], '600 10px Inter', '#3a312b', 'rgba(255,255,255,0.8)', 0, 3); });
  ctx.fillStyle = '#e5484d'; ctx.beginPath(); ctx.arc(best[0], best[1], 3.6, 0, 7); ctx.fill();
  haloText(ctx, 'Aldermouth', best[0] + 8 + 33, best[1] - 1, '700 11px Inter', '#1d1a17', 'rgba(255,255,255,0.9)', 0, 3.5);
  if (opts.title) haloText(ctx, opts.title, w * 0.3, h * 0.2, 'italic 600 14px Inter', '#6b5438', 'rgba(255,255,255,0.6)', 3, 3);
  if (!opts.small) haloText(ctx, 'The Narrows', w * 0.62, h * 0.9, 'italic 15px "Liberation Serif"', '#2b6da3', null, 3);
  return best;
}
function planet(ctx, cx, cy, R) {
  const n = valueNoise(31), { c, ctx: o } = offscreen(2 * R, 2 * R, 1), id = o.createImageData(2 * R, 2 * R);
  const L = [-0.5, -0.55, 0.67];
  for (let y = 0; y < 2 * R; y++) for (let x = 0; x < 2 * R; x++) {
    const u = (x - R) / R, v = (y - R) / R, d = u * u + v * v; if (d > 1) continue;
    const z = Math.sqrt(1 - d), lon = Math.atan2(u, z) + 0.6, lat = Math.asin(-v);
    const p = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
    const e = fbm(n, p[0] * 1.6 + 3, p[1] * 1.6 + p[2] * 1.3 + 2, 6) + 0.05;
    const sh = Math.max(0.12, u * L[0] + v * L[1] + z * L[2]);
    const col = e > 0 ? (Math.abs(lat) > 1.2 ? [235, 240, 245] : e > 0.25 ? [176, 150, 110] : [150, 170, 110]) : [40, 90, 150];
    const k = (y * 2 * R + x) * 4; id.data[k] = col[0] * (0.25 + 0.85 * sh); id.data[k + 1] = col[1] * (0.25 + 0.85 * sh); id.data[k + 2] = col[2] * (0.25 + 0.85 * sh); id.data[k + 3] = 255;
  }
  o.putImageData(id, 0, 0); ctx.drawImage(c, cx - R, cy - R, 2 * R, 2 * R);
  const g = ctx.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.08); g.addColorStop(0, 'rgba(120,180,255,0)'); g.addColorStop(0.5, 'rgba(120,180,255,0.35)'); g.addColorStop(1, 'rgba(120,180,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.08, 0, 7); ctx.fill();
}

// ------------------------------------------------------------------ 8. the printed sheet
SCENES.sheet = (G) => {
  const s = scene('sheet', 'fig', 1440);
  el('h2', null, 'The sheet: a print layout that fills itself in', s);
  el('div', 'sub', 'Frame, grid, title, legend, scale, north arrow, street index and a locator, all made from what is on the map. Every part is optional: switch them off for the picture alone.', s);
  const PW = 1380, PH = 900, page = el('div', 'card', null, s); page.style.cssText += ';position:relative;padding:0;width:' + PW + 'px;height:' + PH + 'px';
  const { ctx } = canvas(PW, PH, page);
  ctx.fillStyle = '#fffdf8'; ctx.fillRect(0, 0, PW, PH);
  const mx = 44, my = 44, MW = 980, MH = 612, cmap = [1880, 1440], wm = 2750, V = viewAround(cmap, wm, MW, MH);
  const { c: mc, ctx: m } = offscreen(MW, MH, DPR); drawMap(m, G, V, STYLES.topo); ctx.drawImage(mc, mx, my, MW, MH);
  // frame and grid references
  ctx.strokeStyle = '#2a2420'; ctx.lineWidth = 1.6; ctx.strokeRect(mx, my, MW, MH); ctx.lineWidth = 0.6; ctx.strokeRect(mx - 18, my - 18, MW + 36, MH + 36);
  const cellM = 350, cols = 'ABCDEFGHJK', x0m = V.x0, y0m = V.y0, ncx = Math.ceil(MW / V.s / cellM), ncy = Math.ceil(MH / V.s / cellM);
  ctx.font = '600 11px Inter'; ctx.fillStyle = '#2a2420'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < ncx; i++) { const xa = mx + i * cellM * V.s, xb = Math.min(mx + MW, xa + cellM * V.s); ctx.fillText(cols[i], (xa + xb) / 2, my - 9); ctx.fillText(cols[i], (xa + xb) / 2, my + MH + 9); if (i) { ctx.beginPath(); ctx.moveTo(xa, my - 18); ctx.lineTo(xa, my); ctx.moveTo(xa, my + MH); ctx.lineTo(xa, my + MH + 18); ctx.stroke(); ctx.save(); ctx.strokeStyle = 'rgba(40,36,32,0.18)'; ctx.beginPath(); ctx.moveTo(xa, my); ctx.lineTo(xa, my + MH); ctx.stroke(); ctx.restore(); } }
  for (let j = 0; j < ncy; j++) { const ya = my + j * cellM * V.s, yb = Math.min(my + MH, ya + cellM * V.s); ctx.fillText(String(j + 1), mx - 9, (ya + yb) / 2); ctx.fillText(String(j + 1), mx + MW + 9, (ya + yb) / 2); if (j) { ctx.beginPath(); ctx.moveTo(mx - 18, ya); ctx.lineTo(mx, ya); ctx.moveTo(mx + MW, ya); ctx.lineTo(mx + MW + 18, ya); ctx.stroke(); ctx.save(); ctx.strokeStyle = 'rgba(40,36,32,0.18)'; ctx.beginPath(); ctx.moveTo(mx, ya); ctx.lineTo(mx + MW, ya); ctx.stroke(); ctx.restore(); } }
  const ref = (p) => { const i = Math.floor((p[0] - x0m) / cellM), j = Math.floor((p[1] - y0m) / cellM); return i >= 0 && j >= 0 && i < ncx && j < ncy ? cols[i] + (j + 1) : null; };
  // the right-hand column: title, scale, north, legend, locator
  const rx = mx + MW + 46, rw = PW - rx - 30;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#1d1a17';
  ctx.font = '700 31px Caladea'; ctx.letterSpacing = '4px'; ctx.fillText('ALDERMOUTH', rx, my + 32); ctx.letterSpacing = '0px';
  ctx.font = 'italic 17px Caladea'; ctx.fillStyle = '#4a4038'; ctx.fillText('and its surroundings, 1890', rx, my + 58);
  ctx.strokeStyle = '#2a2420'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(rx, my + 76); ctx.lineTo(rx + rw, my + 76); ctx.stroke();
  scaleBar(ctx, rx + 4, my + 112, V.s, 500, { bg: 'rgba(0,0,0,0)', font: '600 11px Inter' });
  ctx.font = '12px Inter'; ctx.fillStyle = '#4a4038'; ctx.fillText('1 : 10 000 on A2  ·  contours every 5 m', rx, my + 136);
  northArrow(ctx, rx + rw - 22, my + 116, 22, '#1d1a17');
  // legend: made from what the map shows
  ctx.font = '700 11px Inter'; ctx.fillStyle = '#1d1a17'; ctx.letterSpacing = '1.5px'; ctx.fillText('LEGEND', rx, my + 172); ctx.letterSpacing = '0px';
  const st = STYLES.topo, items = [
    ['Main road', (x, y) => { ctx.lineCap = 'butt'; ctx.strokeStyle = st.road.main[0]; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 30, y); ctx.stroke(); ctx.strokeStyle = st.road.main[1]; ctx.lineWidth = 5; ctx.stroke(); }],
    ['Street', (x, y) => { ctx.lineCap = 'butt'; ctx.strokeStyle = st.road.street[0]; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 30, y); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke(); }],
    ['Track', (x, y) => { ctx.strokeStyle = st.road.track[0]; ctx.lineWidth = 1.3; ctx.setLineDash([5, 3]); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 30, y); ctx.stroke(); ctx.setLineDash([]); }],
    ['Building', (x, y) => { ctx.fillStyle = st.building[0]; ctx.fillRect(x + 8, y - 6, 14, 12); }],
    ['Landmark', (x, y) => { ctx.fillStyle = st.landmark; ctx.fillRect(x + 8, y - 6, 14, 12); }],
    ['Town wall', (x, y) => { ctx.strokeStyle = st.wall; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 30, y); ctx.stroke(); ctx.fillStyle = st.wall; ctx.beginPath(); ctx.arc(x + 15, y, 3.5, 0, 7); ctx.fill(); }],
    ['Wood', (x, y) => { ctx.fillStyle = st.forest.fill; ctx.fillRect(x + 4, y - 7, 22, 14); ctx.strokeStyle = st.forest.edge; ctx.lineWidth = 1; ctx.strokeRect(x + 4, y - 7, 22, 14); }],
    ['Field, hedge', (x, y) => { ctx.fillStyle = '#f1f0d8'; ctx.fillRect(x + 4, y - 7, 22, 14); ctx.strokeStyle = st.fields.hedge; ctx.lineWidth = 1.2; ctx.strokeRect(x + 4, y - 7, 22, 14); }],
    ['River, sea', (x, y) => { ctx.fillStyle = '#cbe7f5'; ctx.fillRect(x + 4, y - 7, 22, 14); ctx.strokeStyle = st.river.edge; ctx.lineWidth = 1; ctx.strokeRect(x + 4, y - 7, 22, 14); }],
    ['Contour, 25 m', (x, y) => { ctx.strokeStyle = st.contour[0]; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.quadraticCurveTo(x + 15, y - 9, x + 30, y - 4); ctx.stroke(); ctx.strokeStyle = st.contourIdx[0]; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x, y + 3); ctx.quadraticCurveTo(x + 15, y - 2, x + 30, y + 3); ctx.stroke(); }],
    ['Church', 'religious-christian'], ['Castle', 'castle'], ['Town hall', 'town-hall'], ['Windmill', 'windmill'], ['Water mill', 'watermill'], ['Lighthouse', 'lighthouse'], ['Viewpoint', 'viewpoint'], ['Harbour', 'harbor'],
  ];
  items.forEach(([name, draw], i) => { const col = i < 10 ? 0 : 1, row = i < 10 ? i : i - 10, x = rx + col * (rw / 2 + 8), y = my + 196 + row * 22; ctx.save(); if (typeof draw === 'string') icon(ctx, draw, x + 15, y, 15, st.icon, null); else draw(x, y); ctx.restore(); ctx.font = '12px Inter'; ctx.fillStyle = '#2a2420'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(name, x + 38, y); });
  ctx.textBaseline = 'alphabetic';
  // locator inset from the region map
  const ly = my + 430, lw = rw, lh = 178;
  ctx.font = '700 11px Inter'; ctx.fillStyle = '#1d1a17'; ctx.letterSpacing = '1.5px'; ctx.fillText('WHERE IT IS', rx, ly - 8); ctx.letterSpacing = '0px';
  const { c: rc, ctx: rcx } = offscreen(lw, lh, DPR); const at = regionMap(rcx, lw, lh, { small: true }); ctx.drawImage(rc, rx, ly, lw, lh);
  ctx.strokeStyle = '#2a2420'; ctx.lineWidth = 1; ctx.strokeRect(rx, ly, lw, lh); ctx.strokeStyle = '#e5484d'; ctx.lineWidth = 2; ctx.strokeRect(rx + at[0] - 7, ly + at[1] - 6, 14, 10);
  ctx.font = '11px Inter'; ctx.fillStyle = '#6b645c'; ctx.fillText('From the region map it is pinned to (500 km).', rx, ly + lh + 16);
  // street and place index, below the map
  const iy = my + MH + 50;
  ctx.font = '700 11px Inter'; ctx.fillStyle = '#1d1a17'; ctx.letterSpacing = '1.5px'; ctx.fillText('STREETS AND PLACES', mx, iy); ctx.letterSpacing = '0px';
  const entries = [];
  for (const r of G.roads.filter((r) => r.name)) { const refs = [...new Set(r.line.map(ref).filter(Boolean))]; if (refs.length) entries.push([r.name, refs[0] + (refs.length > 1 ? '–' + refs[refs.length - 1] : '')]); }
  for (const [n, p] of [['Castle Hill', G.castle], ['Harbour', G.harbourC], ['Lighthouse', G.lighthouse], ['Long Wood', G.labels.find((l) => l.text === 'Long Wood').at], ['Market Square', G.market], ['Mill pond', G.pond.c], ['New Town', G.newTownC], ['Old Town', G.market], ['River Alder', along(G.river, 0.5).p], ['St Mary’s Church', G.church], ['Town Hall', G.hall], ['Windmill', G.windmill]]) { const rr = ref(p); if (rr) entries.push([n, rr]); }
  entries.sort((a, b) => a[0].localeCompare(b[0]));
  ctx.font = '12.5px Inter';
  entries.forEach(([n, r], i) => { const col = Math.floor(i / 5), row = i % 5, x = mx + col * 250, y = iy + 24 + row * 20; ctx.fillStyle = '#2a2420'; ctx.textAlign = 'left'; ctx.fillText(n, x, y); const w = ctx.measureText(n).width; ctx.fillStyle = '#b8b0a6'; ctx.fillText('.'.repeat(Math.max(2, Math.floor((176 - w) / 4))), x + w + 4, y); ctx.fillStyle = '#2a2420'; ctx.textAlign = 'right'; ctx.fillText(r, x + 214, y); });
  ctx.textAlign = 'left'; ctx.font = '11px Inter'; ctx.fillStyle = '#8a8178'; ctx.fillText('Aldermouth · 1 June 1890 · 4.0 × 2.5 km', rx, PH - 30);
};

// ------------------------------------------------------------------ 9. maps inside maps
SCENES.nested = (G) => {
  const s = scene('nested', 'fig', 1440);
  el('h2', null, 'Maps inside maps: a town knows where it is', s);
  el('div', 'sub', 'Pin a flat map to its planet, or to a bigger flat map. It then gets its locator inset for free, its exports can carry real coordinates, and a shot can fly from the planet down to a street.', s);
  const row = el('div', null, null, s); row.style.cssText = 'display:grid;grid-template-columns:330px 40px 470px 40px 470px;align-items:center';
  const cardIn = (w, h, label, sub3) => { const c = el('div', 'card', null, row); c.style.position = 'relative'; const { ctx } = canvas(w, h, c); el('div', 'mapchip', label, c); el('div', 'panelcap', `<div class="cap">${sub3}</div>`, c); return ctx; };
  const arrow = (t) => el('div', null, `<div style="font-size:26px;color:#9a9288;text-align:center">→</div><div style="font-size:11px;color:#6b645c;text-align:center">${t}</div>`, row);
  { const ctx = cardIn(330, 300, 'The planet', 'The world map, round. The region is pinned on it.'); ctx.fillStyle = '#0d1520'; ctx.fillRect(0, 0, 330, 300); planet(ctx, 165, 156, 122); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.strokeRect(176, 128, 16, 12); }
  arrow('zoom in');
  { const ctx = cardIn(470, 300, 'The Vale of Alder · flat, 500 km', 'A region map: towns, roads between them, the coast.'); const at = regionMap(ctx, 470, 300); ctx.strokeStyle = '#e5484d'; ctx.lineWidth = 2; ctx.strokeRect(at[0] - 8, at[1] - 7, 16, 12); }
  arrow('zoom in');
  { const ctx = cardIn(470, 300, 'Aldermouth · flat, 4 km', 'The town map, with every street and house.'); drawMap(ctx, G, viewAround([1950, 1400], 3600, 470, 300), STYLES.topo, { noContourLabels: true }); }
  const notes = el('div', 'grid3', null, s); notes.style.marginTop = '16px';
  for (const [t, d] of [['Pinned, not copied', 'Each map stays its own map, with its own detail. The pin says where it sits and how it is turned; moving the pin never changes the map.'], ['Shots that travel', 'A shot can start on the planet and end on a street: the camera hands over from one map to the next at the right size.'], ['History that matches', 'The same countries, events and dates run through all three: a siege in the town is an event in the region’s war.']]) el('div', 'card panelcap', `<div class="h">${t}</div><div class="cap">${d}</div>`, notes);
};

// ------------------------------------------------------------------ 10. the steps of the work
SCENES.roadmap = () => {
  const s = scene('roadmap', 'fig', 1440);
  el('h2', null, 'How it would be built: five steps, about nine sessions', s);
  el('div', 'sub', 'Shortened at your wish (10 December; it was twelve steps). Each step ends in something you can use, and keeps every map you already have exactly as it is.', s);
  const g = el('div', null, null, s); g.style.cssText = 'display:grid;grid-template-columns:repeat(5,1fr);gap:14px';
  const kinds = { base: ['#5b6b7c', 'Base'], make: ['#2f7a4b', 'Making'], out: ['#1473e6', 'Other apps'] };
  const steps = [
    ['base', 'A real flat map', 'Any size and shape, in metres or your own units; the flat-map page in Map Studio with its build bar; layers grouped by kind; "Districts and owners"; exports in metres.', 2],
    ['make', 'Ground and water', 'Sculpt hills or bring in a height picture; contours, colours by height, hill shading; sea level and coast; rivers that run downhill and widen; lakes.', 2],
    ['out', 'Send to…', 'Photoshop (a layered picture), Illustrator and Inkscape (a layered drawing), After Effects (a pass for each layer, and a script that builds the composition).', 1],
    ['make', 'Land, roads, buildings, names', 'Woods and fields with trees from a seed; roads and streets with bridges; buildings drawn or filling a block; about 200 free symbols and your own; names along roads and rivers.', 3],
    ['make', 'Your pictures, and the sheet', 'Photos, videos and animations on the map; photo pins; trace a scan; a frame, title, legend, scale bar and north arrow on posters.', 1],
  ];
  steps.forEach(([k, t, d, n], i) => {
    const [col, kn] = kinds[k];
    el('div', 'card', `<div style="height:5px;background:${col}"></div><div style="padding:11px 13px 13px"><div style="font:600 10.5px Inter;color:${col};letter-spacing:.06em;margin-bottom:6px">${kn.toUpperCase()} · ${n === 1 ? 'ABOUT ONE SESSION' : n === 2 ? 'ABOUT TWO SESSIONS' : 'ABOUT THREE SESSIONS'}</div><div style="display:flex;align-items:center;gap:8px;margin-bottom:5px"><span style="width:24px;height:24px;border-radius:50%;background:${col};color:#fff;display:grid;place-items:center;font:700 12px Inter;flex:none">${i + 1}</span><b style="font-size:15px">${t}</b></div><div class="cap">${d}</div></div>`, g);
  });
  const later = el('div', 'card', null, s);
  later.style.cssText = 'margin-top:14px;padding:12px 14px 14px';
  const items = [
    'More looks: Old map, Blueprint, Film (Topographic first)',
    'Premiere and Resolve: movies with see-through',
    'Keep in sync; paint over in Photoshop and bring it back',
    'Bring in SVG, PSD, GeoJSON or DXF as real map things',
    'The full sheet: street index, locator, print PDF',
    'Maps inside maps',
    'Built and pulled down over time; disasters on flat maps',
    'Web page, game engine and map-app exports',
    'Ready-made starts; roads that find their own way',
  ];
  later.innerHTML = `<div style="font:600 10.5px Inter;color:#7a736b;letter-spacing:.06em;margin-bottom:8px">LATER, ONLY IF YOU WANT IT · EACH COULD BE A STEP OF ITS OWN</div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px 22px">${items.map((t) => `<div class="cap" style="display:flex;gap:8px"><span style="color:#b0a89e">○</span><span>${t}</span></div>`).join('')}</div>`;
};
