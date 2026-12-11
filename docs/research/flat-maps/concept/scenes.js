'use strict';
/* global generate, drawMap, STYLES, View, viewAround, MAKI, along, lengthOf, linePath, add, sub, mul, dist, norm2, polyNearest, haloText, icon, sub2, textAlong */
// Builds each concept picture as a page element; capture.mjs photographs them.
const Q = new URLSearchParams(location.search);
const DPR = Number(Q.get('dpr') ?? 1);
const root = () => document.getElementById('root');
function canvas(w, h, parent, extra = '') { const c = document.createElement('canvas'); c.width = Math.round(w * DPR); c.height = Math.round(h * DPR); c.style.width = w + 'px'; c.style.height = h + 'px'; if (extra) c.style.cssText += extra; (parent ?? root()).appendChild(c); const ctx = c.getContext('2d'); ctx.scale(DPR, DPR); return { c, ctx }; }
function offscreen(w, h, k = 2) { const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const ctx = c.getContext('2d'); ctx.scale(k, k); return { c, ctx }; }
const el = (tag, cls, html, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const scene = (id, cls, w, h) => { const s = el('div', 'scene ' + cls); s.id = id; s.style.width = w + 'px'; if (h) s.style.height = h + 'px'; root().appendChild(s); return s; };
const SCENES = {};

// ------------------------------------------------------------------ small pictures used in the mock-ups
const SVG = {
  select: '<path d="M4 2l10 6-4.6 1.3L12 15l-2.1 1-2.5-5.6L4 13z"/>',
  road: '<path d="M4 16.5L7.6 1.5M14 16.5L10.4 1.5M9 4v2M9 8.5v2M9 13v2"/>',
  street: '<path d="M1.5 6h15M1.5 12h15M6 1.5v15M12 1.5v15"/>',
  lane: '<path d="M2 15c3-1 4-5 7-7s5-3 7-6" stroke-dasharray="2.2 2.2"/>',
  rail: '<path d="M3 15L15 3M2.5 11.5l4 4M5.5 8.5l4 4M8.5 5.5l4 4M11.5 2.5l4 4"/>',
  wall: '<path d="M2 6h14v8H2zM2 10h14M6 6v4M11 6v4M8.5 10v4M13.5 10v4M4 10v4"/>',
  bridge: '<path d="M1 6.5h16M1 11.5h16M4.5 11.5c0-2.4 2-3.4 4.5-3.4s4.5 1 4.5 3.4"/>',
  text: '<path d="M4 4h10M9 4v11"/>',
  pin: '<path d="M9 16.5s5-5 5-9.2a5 5 0 0 0-10 0c0 4.2 5 9.2 5 9.2z"/><circle cx="9" cy="7.2" r="1.7"/>',
  brush: '<path d="M14.5 2.5l1 1-7.5 8-1.8-.8.8-1.7zM6.2 10.7c-2.2.3-2.7 2.7-4.2 4.8 2.6.3 5.3-.3 5.6-3z"/>',
  hand: '<path d="M6 9V4.2a1.2 1.2 0 0 1 2.4 0V8M8.4 8V3a1.2 1.2 0 0 1 2.4 0v5M10.8 8V4a1.2 1.2 0 0 1 2.4 0v6c0 3.5-2 6-5 6-2.5 0-3.6-1.4-5-4L1.9 9.7a1.1 1.1 0 0 1 1.8-1.2L6 11"/>',
};
const svg = (k, vb = 18) => `<svg viewBox="0 0 ${vb} ${vb}">${SVG[k]}</svg>`;
const EYE = '<span class="eye"><svg viewBox="0 0 13 9"><path d="M1 4.5C3 1.5 10 1.5 12 4.5 10 7.5 3 7.5 1 4.5z"/><circle cx="6.5" cy="4.5" r="1.5"/></svg></span>';
const makiSvg = (n, fill) => `<svg viewBox="0 0 15 15" ${fill ? `style="fill:${fill}"` : ''}><path d="${MAKI[n]}"/></svg>`;

function selectLine(ctx, V, line, color = '#1473e6') {
  ctx.save(); ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 4.5; ctx.beginPath(); linePath(ctx, V, line); ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.setLineDash([7, 4]); ctx.beginPath(); linePath(ctx, V, line); ctx.stroke(); ctx.setLineDash([]);
  const L = lengthOf(line);
  for (let d = 0; d <= L; d += 105) { const [x, y] = V.P(along(line, d / L).p); if (x < 0 || y < 0 || x > V.w || y > V.h) continue; ctx.fillStyle = '#fff'; ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.fillRect(x - 4, y - 4, 8, 8); ctx.strokeRect(x - 4, y - 4, 8, 8); }
  ctx.restore();
}
function scaleBar(ctx, x, y, s, metres, opts = {}) {
  const w = metres * s, ink = opts.ink ?? '#222', bg = opts.bg ?? 'rgba(255,255,255,0.85)';
  ctx.save(); ctx.fillStyle = bg; ctx.fillRect(x - 8, y - 20, w + 64, 30);
  ctx.fillStyle = ink; ctx.fillRect(x, y, w, 4); ctx.fillStyle = bg === 'none' ? 'transparent' : '#fff'; ctx.fillRect(x + w / 4, y + 1, w / 4, 2); ctx.fillRect(x + (3 * w) / 4, y + 1, w / 4, 2);
  ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.strokeRect(x, y, w, 4);
  ctx.font = opts.font ?? '600 10.5px Inter'; ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('0', x, y - 5); ctx.fillText(String(metres / 2), x + w / 2, y - 5); ctx.textAlign = 'left'; ctx.fillText(metres + ' m', x + w - 6, y - 5);
  ctx.restore();
}
function northArrow(ctx, x, y, size, ink = '#222') {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, -size); ctx.lineTo(size * 0.38, size * 0.55); ctx.lineTo(0, size * 0.28); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, -size); ctx.lineTo(-size * 0.38, size * 0.55); ctx.lineTo(0, size * 0.28); ctx.closePath(); ctx.stroke();
  ctx.font = `700 ${Math.round(size * 0.6)}px Inter`; ctx.textAlign = 'center'; ctx.fillText('N', 0, -size - 5); ctx.restore();
}

// ------------------------------------------------------------------ 2. the studio for flat maps (a page of Map Studio)
function studio(s, G, opts = {}) {
  const app = el('div', 'app', null, s);
  el('div', 'menubar', '<b>Map Maker</b><span>File</span><span>Edit</span><span>View</span><span>Map</span><span>History</span><span>Window</span><span>Help</span><span class="r">The Long Night</span>', app);
  el('div', 'tabsbar', `<span class="tab on">Map Studio</span><span class="tab">History</span><span class="tab">Timeline</span><span class="tab">Looks</span><span class="tab">Presentation</span><span class="sel" style="margin-left:10px;min-width:120px">Aldermouth · flat map</span>
    <span style="margin-left:auto" class="inp" ><span style="color:#808080">Search... (Ctrl+F)</span>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span><span class="btn" style="margin-left:8px">Undo</span><span class="btn ghost" style="color:#777">Redo</span><span class="btn accent" style="margin-left:10px">Send to…</span>`, app);
  const steps = [['Ground', 'done'], ['Water', 'done'], ['Land', 'done'], ['Roads', 'on'], ['Buildings', ''], ['Symbols', ''], ['Names', ''], ['Pictures', ''], ['Sheet', '']];
  el('div', 'buildbar', `<span class="lbl">BUILD</span>` + steps.map(([n, c], i) => `<span class="step ${c}"><span class="n">${c === 'done' ? '✓' : i + 1}</span>${n}</span>`).join('') + `<span style="margin-left:auto;color:#a0a0a0">Look</span><span class="sel" style="min-width:128px">Topographic</span><span class="btn">Check the map (2)</span>`, app);
  el('div', 'optbar', `<span class="t">Roads</span><span class="btn on">${'Road'}</span><span class="btn">Street</span><span class="btn">Lane</span><span class="btn">Path</span><span class="btn">Rail</span><span class="btn">Wall</span><span class="sep"></span>
    <span class="m">Class</span><span class="sel">Main road</span><span class="m">Width</span><span class="inp">13</span><span class="m">m</span><span class="sep"></span>
    <span class="chk"><i>✓</i>Follows the ground</span><span class="chk"><i>✓</i>Bridges over water</span><span class="chk"><i>✓</i>Joins roads it meets</span><span class="chk"><i class="off"></i>Straight</span>`, app);
  const main = el('div', 'main', null, app);
  const tools = el('div', 'tools', null, main);
  for (const [k, on] of [['select', 0], ['road', 1], ['street', 0], ['lane', 0], ['rail', 0], ['wall', 0], ['bridge', 0], ['text', 0], ['pin', 0], ['hand', 0]]) el('div', 'tool' + (on ? ' on' : ''), svg(k), tools);
  // layers, grouped by kind: the same names travel to every other app
  const left = el('div', 'panel', null, main);
  el('div', 'ptabs', '<span class="ptab on">Layers</span><span class="ptab">Maps</span><span class="ptab">Library</span>', left);
  const groups = [
    ['Names', '9', ['Places', 'Streets', 'Water', 'Heights']], ['Symbols', '12'], ['Buildings', '1 730', ['Old Town', 'New Town', 'Landmarks', 'Harbour']],
    ['Roads', '86', ['Main roads', 'Streets', 'Lanes', 'Tracks and paths', 'Bridges'], 'Main roads'], ['Land', '', ['Woods', 'Fields', 'Meadows']], ['Water', '', ['Sea', 'River Alder', 'Mill pond', 'Stream']],
    ['Ground', '', ['Heights', 'Contours', 'Hill shading', 'Colours by height']], ['Your pictures', '2'], ['Sheet', 'off'],
  ];
  const sw = { Places: '#2a2420', 'Main roads': '#f6c35a', Streets: '#ffffff', Lanes: '#fffdf7', 'Tracks and paths': '#8a6847', Bridges: '#5c4430', 'Old Town': '#7d6a5e', 'New Town': '#7d6a5e', Landmarks: '#352b26', Harbour: '#b9b0a4', Woods: '#cfe5b9', Fields: '#f3f6dd', Meadows: '#e9f2dc', Sea: '#acd4ec', 'River Alder': '#3d8cc4', 'Mill pond': '#cbe7f5', Stream: '#3d8cc4', Heights: '#b9a58a', Contours: '#a5693a', 'Hill shading': '#8d8d8d', 'Colours by height': '#ead5b6', Water: '#2b6da3', Heights2: '#7a5235' };
  for (const [g, k, rows, selRow] of groups) {
    const open = rows && ['Buildings', 'Roads', 'Ground'].includes(g);
    el('div', 'grp', `<span class="c">${open ? '▾' : '▸'}</span>${g === 'Sheet' ? '<span class="eye" style="opacity:.35">' + EYE.slice(18) : EYE}${g}<span class="k">${k}</span>`, left);
    if (open) for (const r of rows) el('div', 'row' + (r === selRow ? ' sel2' : ''), `${EYE}<span class="sw" style="background:${sw[r] ?? '#888'};border:1px solid #555"></span>${r}`, left);
  }
  el('div', 'note', 'Layers are grouped by kind. The same groups and names are used in every export: Photoshop folders, Illustrator layers, After Effects passes, game and GIS layers.', left).style.marginTop = 'auto';
  // the map
  const mw = el('div', 'mapwrap', null, main);
  el('div', 'ptabs', '<span class="ptab on">Map</span>', mw);
  const W = 1440 - 38 - 252 - 292, Hh = 900 - 24 - 32 - 40 - 34 - 46 - 22 - 22;
  const { ctx } = canvas(W, Hh, mw);
  const c = opts.centre ?? add(G.bridge, [10, -60]), V = viewAround(c, W / 0.74, W, Hh);
  drawMap(ctx, G, V, STYLES.topo);
  const hs = G.roads.find((r) => r.name === 'High Street');
  selectLine(ctx, V, hs.line);
  scaleBar(ctx, 18, Hh - 22, V.s, 200);
  const tipAt = V.P(along(hs.line, 0.56).p);
  const tip = el('div', 'float', '<b>High Street</b> <span class="m">· main road · 13 m</span><br><span class="m">2.41 km · built 1650 · 2 bridges</span>', mw);
  tip.style.left = Math.round(tipAt[0] + 18) + 'px'; tip.style.top = Math.round(tipAt[1] + 22 + 22) + 'px';
  // properties and library
  const right = el('div', 'panel right', null, main);
  el('div', 'ptabs', '<span class="ptab on">Properties</span><span class="ptab">Look</span>', right);
  el('div', null, '<div style="padding:9px 10px 2px;font:600 15px Inter;display:flex;align-items:center;gap:8px"><span class="sw" style="background:#f6c35a;width:14px;height:14px"></span>High Street<span class="btn" style="margin-left:auto;font-size:11px">Road</span></div>', right);
  el('div', 'sect', `<h4>ROAD</h4><div class="fld">Name<span class="inp">High Street</span></div><div class="fld">Class<span class="sel">Main road</span></div><div class="fld">Width<span><span class="inp">13</span> m &nbsp;edge <span class="inp">1.5</span> m</span></div><div class="fld">Surface<span class="sel">Cobbles in the Old Town</span></div><div class="fld" style="padding-bottom:7px">Name<span class="chk"><i>✓</i>along the line, every 600 m</span></div>`, right);
  el('div', 'sect', `<h4>IN TIME</h4><div class="fld">Built<span class="inp">1650</span></div><div class="fld" style="padding-bottom:7px">Gone<span class="inp" style="color:#777">still there</span></div>`, right);
  el('div', 'sect', `<h4>LIBRARY · SYMBOLS</h4><div class="lib">${['castle', 'religious-christian', 'town-hall', 'windmill', 'watermill', 'lighthouse', 'viewpoint', 'harbor', 'cemetery', 'monument', 'bridge', 'ferry', 'farm', 'park', 'rail', 'mountain'].map((n) => `<span class="ic">${makiSvg(n)}</span>`).join('')}<span class="ic" style="color:#5ea3f0;font-size:18px">+</span><span class="ic" style="color:#a0a0a0;font-size:10px;text-align:center;line-height:1.1">your<br>own</span></div><div class="note">Symbols, patterns, pictures, styles and fonts: the project's own, plus a <span class="link">shared library folder</span> you can fill from anywhere.</div>`, right);
  const time = el('div', 'time', null, app);
  el('div', 'bar', '<span class="ptab on" style="padding:2px 8px">Timeline</span><span class="btn">▶ Play</span><span class="inp">1 June 1890</span><span style="color:#a0a0a0">Roads, buildings and names can be built and pulled down over time.</span>', time);
  const tl = el('div', null, null, time); tl.style.cssText = 'position:relative;margin:0 9px;border-top:1px solid #333;background:linear-gradient(90deg,#232323,#262626)';
  tl.innerHTML = [1600, 1650, 1700, 1750, 1800, 1850, 1900].map((y, i) => `<span style="position:absolute;left:${80 + i * 205}px;top:2px;color:#888;font-size:10.5px">${y}</span>`).join('') + '<span style="position:absolute;left:1180px;top:0;bottom:0;width:2px;background:#ff5a4f"></span>';
  el('div', 'status', '<b>Road (R)</b> · Click to start, click again to bend, double-click to finish. It follows the ground, joins the roads it meets and makes a bridge over water. Alt: ignore the ground.', app);
  return { app, ctx, V };
}
SCENES.studio = (G) => { const s = scene('studio', '', 1440, 900); studio(s, G); };

// ------------------------------------------------------------------ 3. building a map, step by step
SCENES.steps = (G) => {
  const s = scene('steps', 'fig', 1440);
  el('h2', null, 'Making a flat map: one step at a time, each one done for you as far as it can be', s);
  el('div', 'sub', 'The build bar walks through the steps in making order. You can jump between them at any time; nothing is locked. What is new in each step is shown strong.', s);
  const g = el('div', 'grid3', null, s);
  const stages = [
    ['Ground', ['ground', 'contours'], [], 'You sculpt hills and valleys, start from a template, or bring in a height picture.', 'The app draws contours, colours by height and hill shading.'],
    ['Water', ['ground', 'contours', 'water'], ['water'], 'You set the sea level and draw rivers and lakes.', 'Rivers run downhill, widen towards the sea and cut their valleys.'],
    ['Land', ['ground', 'contours', 'water', 'land'], ['land'], 'You paint woods, fields and meadows.', 'Fills, hedges and trees are spread for you, from a seed you can change.'],
    ['Roads', ['ground', 'contours', 'water', 'land', 'roads'], ['roads'], 'You draw roads, streets and paths.', 'They follow the ground, join at junctions and bridge the river.'],
    ['Buildings', ['ground', 'contours', 'water', 'land', 'roads', 'buildings'], ['buildings'], 'You fill blocks and streets, or draw buildings one by one.', 'Rows of houses along streets; walls, harbour and landmarks.'],
    ['Names and symbols', ['ground', 'contours', 'water', 'land', 'roads', 'buildings', 'symbols', 'names'], ['symbols', 'names'], 'You name places; pick symbols from the library or your own.', 'Names follow roads and rivers and keep out of each other’s way.'],
  ];
  const c = [1850, 1380];
  stages.forEach(([title, show, fresh, you, appd], i) => {
    const card = el('div', 'card', null, g);
    const { ctx } = canvas(441, 282, card);
    drawMap(ctx, G, viewAround(c, 2350, 441, 282), STYLES.topo, { show, fresh, noContourLabels: i < 5 });
    el('div', 'panelcap', `<div class="h"><span class="num">${i + 1}</span>${title}</div><div class="cap you">${you}</div><div class="cap appdoes">${appd}</div>`, card);
  });
};

// ------------------------------------------------------------------ 4. one map, four looks
function paper(ctx, w, h) {
  const { c, ctx: x } = offscreen(w, h, 1); const id = x.createImageData(w, h);
  for (let i = 0; i < w * h; i++) { const n = (Math.random() - 0.5) * 22; id.data[i * 4] = 120 + n; id.data[i * 4 + 1] = 100 + n; id.data[i * 4 + 2] = 70 + n; id.data[i * 4 + 3] = 22; }
  x.putImageData(id, 0, 0); ctx.drawImage(c, 0, 0, w, h);
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75); g.addColorStop(0, 'rgba(120,90,40,0)'); g.addColorStop(1, 'rgba(110,80,35,0.35)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}
function compassRose(ctx, x, y, r, ink) {
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, r * 0.68, 0, 7); ctx.stroke();
  for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, L = k % 2 ? r * 0.55 : r; ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, -L); ctx.lineTo(r * 0.11, 0); ctx.lineTo(0, r * 0.11); ctx.closePath(); k % 2 ? ctx.stroke() : ctx.fill(); ctx.beginPath(); ctx.moveTo(0, -L); ctx.lineTo(-r * 0.11, 0); ctx.lineTo(0, r * 0.11); ctx.closePath(); ctx.stroke(); ctx.restore(); }
  ctx.font = `italic 700 ${Math.round(r * 0.36)}px Caladea`; ctx.textAlign = 'center'; ctx.fillText('N', 0, -r - 6); ctx.restore();
}
function filmRoute(ctx, G, V) {
  const hs = G.roads.find((r) => r.name === 'High Street').line, tB = polyNearest(G.bridge, hs).t, route = sub2(hs, tB - 0.2, tB);
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(255,90,79,0.9)'; ctx.shadowBlur = 12; ctx.strokeStyle = '#ff5a4f'; ctx.lineWidth = 3.2; ctx.setLineDash([12, 7]);
  ctx.beginPath(); linePath(ctx, V, route); ctx.stroke(); ctx.setLineDash([]);
  const end = V.P(route[route.length - 1]); ctx.shadowBlur = 16; ctx.fillStyle = '#ff5a4f'; ctx.beginPath(); ctx.arc(end[0], end[1], 6, 0, 7); ctx.fill();
  ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,90,79,0.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(end[0], end[1], 13, 0, 7); ctx.stroke();
  ctx.font = '600 11px Inter'; ctx.fillStyle = 'rgba(10,12,15,0.85)'; ctx.fillRect(end[0] + 16, end[1] - 30, 132, 34); ctx.fillStyle = '#ff8a80'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText('DAY 3 · 06:40', end[0] + 24, end[1] - 15); ctx.fillStyle = '#c9d0d6'; ctx.font = '400 10.5px Inter'; ctx.fillText('The column reaches the bridge', end[0] + 24, end[1] - 2);
  ctx.restore();
}
function dimension(ctx, V, a, b, text, ink) {
  const A = V.P(a), B = V.P(b), ang = Math.atan2(B[1] - A[1], B[0] - A[0]), n = [-Math.sin(ang) * 16, Math.cos(ang) * 16];
  ctx.save(); ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(A[0] + n[0] * 1.3, A[1] + n[1] * 1.3); ctx.moveTo(B[0], B[1]); ctx.lineTo(B[0] + n[0] * 1.3, B[1] + n[1] * 1.3); ctx.stroke();
  const a2 = [A[0] + n[0], A[1] + n[1]], b2 = [B[0] + n[0], B[1] + n[1]];
  ctx.beginPath(); ctx.moveTo(a2[0], a2[1]); ctx.lineTo(b2[0], b2[1]); ctx.stroke();
  for (const [p, s] of [[a2, 1], [b2, -1]]) { ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(8 * s, -3); ctx.lineTo(8 * s, 3); ctx.closePath(); ctx.fill(); ctx.restore(); }
  ctx.translate((a2[0] + b2[0]) / 2, (a2[1] + b2[1]) / 2); ctx.rotate(ang > Math.PI / 2 || ang < -Math.PI / 2 ? ang + Math.PI : ang);
  ctx.font = '600 10px "JetBrains Mono"'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(17,51,95,0.95)'; const w = ctx.measureText(text).width + 8; ctx.fillRect(-w / 2, -8, w, 14); ctx.fillStyle = ink; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 0);
  ctx.restore();
}
SCENES.looks = (G) => {
  const s = scene('looks', 'fig', 1440);
  el('h2', null, 'One map, many looks: a look is a style you can swap, change or make', s);
  el('div', 'sub', 'The same ground, water, land, roads, buildings and names, drawn four ways. Switching the look changes nothing on the map, and every look exports with the same layers.', s);
  const g = el('div', 'grid2', null, s);
  const looks = [['topo', 'Topographic', 'Contours, colours by height, hill shading. For atlases and posters.'], ['old', 'Old map', 'Hachures, water lines, red buildings, a compass rose. For period pieces.'], ['blue', 'Blueprint', 'A drawing grid, measured lines, a plain type. For plans and briefings.'], ['dark', 'Film (dark)', 'Quiet ground, bright roads, a route and a caption. Made for shots.']];
  const c = [1790, 1590], W2 = 681, H2 = 408;
  for (const [k, name, about] of looks) {
    const card = el('div', 'card', null, g); card.style.position = 'relative';
    const { ctx } = canvas(W2, H2, card);
    const V = viewAround(c, 1700, W2, H2);
    drawMap(ctx, G, V, STYLES[k]);
    if (k === 'topo') scaleBar(ctx, 18, H2 - 16, V.s, 200);
    if (k === 'old') { paper(ctx, W2, H2); compassRose(ctx, W2 - 70, H2 - 80, 44, '#3a2f24'); }
    if (k === 'blue') { dimension(ctx, V, G.market, G.bridge, String(Math.round(dist(G.market, G.bridge))) + ' m', '#eaf3ff'); ctx.strokeStyle = '#eaf3ff'; ctx.lineWidth = 1; ctx.strokeRect(W2 - 214, H2 - 62, 200, 48); ctx.font = '700 11px "JetBrains Mono"'; ctx.fillStyle = '#eaf3ff'; ctx.textAlign = 'left'; ctx.fillText('ALDERMOUTH  SHEET 1/4', W2 - 206, H2 - 43); ctx.font = '500 10px "JetBrains Mono"'; ctx.fillText('1:5 000   GRID 50 m', W2 - 206, H2 - 25); }
    if (k === 'dark') filmRoute(ctx, G, V);
    el('div', 'mapchip' + (k === 'dark' || k === 'blue' ? ' d' : ''), name, card);
    el('div', 'panelcap', `<div class="cap">${about}</div>`, card);
  }
};

// ------------------------------------------------------------------ assembly
window.addEventListener('load', async () => {
  for (const f of ['12px Inter', '600 12px Inter', '700 12px Inter', 'italic 12px Inter', 'italic 12px "Liberation Serif"', '12px Caladea', 'italic 12px Caladea', '700 12px Caladea', '12px "JetBrains Mono"', '700 12px "JetBrains Mono"']) await document.fonts.load(f);
  try {
    const t0 = performance.now();
    const G = generate(11); window.G = G;
    const t1 = performance.now();
    const which = Q.get('scene') ?? 'studio';
    for (const s of which.split(',')) SCENES[s](G);
    console.log('gen', Math.round(t1 - t0), 'ms; draw', Math.round(performance.now() - t1), 'ms; buildings', G.buildings.length);
    window.READY = true;
  } catch (e) { console.log('ERROR', e.stack); window.READY = 'error'; }
});
