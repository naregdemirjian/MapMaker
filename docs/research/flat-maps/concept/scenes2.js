'use strict';
/* global SCENES, scene, el, canvas, offscreen, studio, drawMap, STYLES, View, viewAround, MAKI, along, lengthOf, linePath, add, sub, mul, dist, norm2, polyNearest, haloText, icon, sub2, makiSvg, EYE, scaleBar, northArrow, paper, compassRose, mulberry32, valueNoise, fbm, ramp, DPR, selectLine */

// ------------------------------------------------------------------ 5. Send to…
function explodedStack(ctx, G, x0, y0, w) {
  const layers = [['Ground', ['ground', 'contours']], ['Water', ['water']], ['Land', ['land']], ['Roads', ['roads']], ['Buildings', ['buildings']], ['Names', ['symbols', 'names']]];
  const c = [1850, 1450], LW = 420, LH = 280, V = viewAround(c, 2300, LW, LH);
  const k = w / (LW + LH), gap = 46;
  layers.forEach(([name, show], i) => {
    const { c: oc, ctx: o } = offscreen(LW, LH, 2);
    if (i > 0) { o.fillStyle = 'rgba(255,255,255,0.0)'; }
    drawMap(o, G, V, STYLES.topo, { show, noContourLabels: true });
    const y = y0 + (layers.length - 1 - i) * gap;
    ctx.save(); ctx.setTransform(DPR * k, DPR * k * 0.5, -DPR * k, DPR * k * 0.5, DPR * (x0 + LH * k), DPR * y);
    if (i > 0) { ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(0, 0, LW, LH); }
    ctx.drawImage(oc, 0, 0, LW, LH);
    ctx.strokeStyle = 'rgba(94,163,240,0.9)'; ctx.lineWidth = 1.6 / k; ctx.strokeRect(0, 0, LW, LH);
    ctx.restore();
    ctx.save(); ctx.font = '600 12px Inter'; ctx.fillStyle = '#dcdcdc'; ctx.textAlign = 'left';
    ctx.fillText(name, x0 + w + 12, y + LW * k * 0.5 + 4); ctx.restore();
  });
}
SCENES.sendto = (G) => {
  const s = scene('sendto', '', 1440, 900);
  studio(s, G);
  el('div', null, null, s).style.cssText = 'position:absolute;inset:0;background:rgba(0,0,0,.58)';
  const m = el('div', null, null, s);
  m.style.cssText = 'position:absolute;left:118px;top:84px;width:1204px;height:736px;background:#232323;border:1px solid #474747;box-shadow:0 18px 60px rgba(0,0,0,.6);display:grid;grid-template-rows:42px 1fr 54px;grid-template-columns:348px 1fr 356px;font:12.5px Inter;color:#e0e0e0';
  el('div', null, '<b style="font-size:15px">Send to…</b><span style="color:#9a9a9a;margin-left:12px">Aldermouth · the whole map · 1 June 1890</span><span style="margin-left:auto;color:#999;font-size:16px">×</span>', m).style.cssText = 'grid-column:1/4;display:flex;align-items:center;padding:0 16px;border-bottom:1px solid #3a3a3a';
  const list = el('div', null, null, m); list.style.cssText = 'border-right:1px solid #3a3a3a;padding:8px 0;overflow:hidden';
  const dests = [
    ['PICTURES AND DESIGN'], ['Photoshop · Affinity Photo · Krita', 'Layered picture (PSD, PSB when very big)', 1], ['Illustrator · Inkscape · Affinity · Figma', 'Layered drawing (SVG, PDF): real paths and text'],
    ['VIDEO'], ['After Effects', 'Passes, and a script that builds the composition'], ['Premiere Pro · DaVinci Resolve', 'Passes with see-through (ProRes 4444)'], ['Any video app', 'MP4, WebM, picture sequences (as today)'],
    ['WEB'], ['A web page', 'Zoomable map with pins and pop-ups'],
    ['GAMES'], ['Tiled · Godot · Unity · Unreal', 'Tile map, objects, height picture, masks'],
    ['MAPS AND DATA'], ['QGIS and other map apps', 'GeoPackage or GeoJSON, in metres'],
    ['PRINT'], ['A printer or print shop', 'Vector PDF with bleed and crop marks'],
  ];
  for (const [t, d, on] of dests) {
    if (!d) { el('div', null, t, list).style.cssText = 'padding:10px 16px 4px;font-size:10.5px;letter-spacing:.09em;color:#9a9a9a;font-weight:600'; continue; }
    el('div', null, `<div style="font-weight:600;color:${on ? '#fff' : '#e0e0e0'}">${t}</div><div style="color:${on ? '#dbe8ff' : '#9a9a9a'};font-size:11.5px;margin-top:1px">${d}</div>`, list).style.cssText = `padding:6px 16px;${on ? 'background:#1473e6' : ''}`;
  }
  const opt = el('div', null, null, m); opt.style.cssText = 'padding:12px 18px;display:flex;flex-direction:column;gap:9px';
  const line = (h) => el('div', null, h, opt);
  line('<div style="display:grid;grid-template-columns:84px 1fr;gap:8px 10px;align-items:center"><span style="color:#a8a8a8">What</span><span><span class="sel" style="min-width:180px">The whole map</span> <span style="color:#8a8a8a">or the view, a shot, a frame</span></span><span style="color:#a8a8a8">Size</span><span>4.0 × 2.5 km at <span class="inp">2</span> pixels a metre = <b>8 000 × 5 000</b> px</span><span style="color:#a8a8a8">Date</span><span><span class="inp">1 June 1890</span> <span style="color:#8a8a8a">what stands on that day</span></span></div>');
  const tree = [['Names', 1], ['Symbols', 1], ['Buildings', 1, 'Old Town · New Town · Landmarks · Harbour'], ['Roads', 1, 'Main roads · Streets · Lanes · Tracks · Bridges'], ['Land', 1, 'Woods · Fields · Meadows'], ['Water', 1, 'Sea · River Alder · Mill pond · Stream'], ['Ground', 1, 'Hill shading (Multiply) · Contours · Colours by height'], ['Heights as a grey picture', 0], ['Your pictures', 0], ['Sheet', 0]];
  line('<div style="color:#a8a8a8;margin-top:4px">Layers</div>' + tree.map(([n, on, sub3]) => `<div style="display:flex;gap:8px;align-items:baseline;padding:3px 0 3px 4px;border-bottom:1px solid #2e2e2e"><span class="chk"><i class="${on ? '' : 'off'}">${on ? '✓' : ''}</i></span><b style="font-weight:600;min-width:84px">${n}</b><span style="color:#8f8f8f;font-size:11.5px">${sub3 ?? ''}</span></div>`).join(''));
  line('<div style="color:#9a9a9a;font-size:11.5px;line-height:1.45">Each group becomes a Photoshop folder with the same name; each kind inside it, a layer. Hill shading keeps its Multiply blend; names stay sharp.</div>');
  line('<div style="display:flex;flex-direction:column;gap:7px;margin-top:2px"><span class="chk"><i>✓</i><span><b>Keep in sync</b> <span style="color:#9a9a9a">— rewrite this file whenever the map changes</span></span></span><span class="chk"><i>✓</i><span><b>Bring paint back</b> <span style="color:#9a9a9a">— layers you add in Photoshop come back, in place</span></span></span><span class="chk"><i>✓</i><span><b>Where-file</b> <span style="color:#9a9a9a">— records which metres every pixel shows</span></span></span></div>');
  line('<div style="display:grid;grid-template-columns:84px 1fr;gap:8px 10px;align-items:center;margin-top:4px"><span style="color:#a8a8a8">Save to</span><span><span class="inp" style="min-width:260px">The Long Night / exports / aldermouth.psd</span> <span class="btn">Choose…</span></span></div>');
  const prev = el('div', null, null, m); prev.style.cssText = 'border-left:1px solid #3a3a3a;position:relative;background:#1b1b1b';
  el('div', null, 'WHAT YOU WILL GET', prev).style.cssText = 'padding:12px 16px 0;font-size:10.5px;letter-spacing:.09em;color:#9a9a9a;font-weight:600';
  const { ctx } = canvas(354, 560, prev);
  explodedStack(ctx, G, 14, 26, 248);
  el('div', null, '7 folders · 24 layers · 8 000 × 5 000 px · about 150 MB', prev).style.cssText = 'position:absolute;left:16px;bottom:12px;color:#9a9a9a;font-size:11.5px';
  el('div', null, '<span style="color:#9a9a9a">Remembered: next time it is one click, <b style="color:#ccc">Send again</b> (Ctrl+Shift+E).</span><span style="margin-left:auto" class="btn">Cancel</span><span class="btn accent" style="padding:5px 22px">Send</span>', m).style.cssText = 'grid-column:1/4;display:flex;align-items:center;gap:10px;padding:0 16px;border-top:1px solid #3a3a3a';
};

// ------------------------------------------------------------------ 6. the same layers in every app
function thumb(parent, G, show, w = 34, h = 22, bg) {
  const { c, ctx } = canvas(w, h, parent, 'display:inline-block;vertical-align:middle;flex:none;border:1px solid rgba(128,128,128,.5);background:' + (bg ?? '#fff'));
  drawMap(ctx, G, viewAround([1850, 1450], 2300, w, h), STYLES.topo, { show, noContourLabels: true });
  return c;
}
const LAYERS = [['Names', ['names', 'symbols']], ['Symbols', ['symbols']], ['Buildings', ['buildings']], ['Roads', ['roads']], ['Land', ['land']], ['Water', ['water']], ['Ground', ['ground', 'contours']]];
SCENES.everywhere = (G) => {
  const s = scene('everywhere', 'fig', 1440);
  el('h2', null, 'The same layers, by the same names, in every app', s);
  el('div', 'sub', 'Whatever you send the map to, it arrives sorted the way you built it. Nothing to rename, nothing to line up by hand.', s);
  const row = el('div', null, null, s); row.style.cssText = 'display:grid;grid-template-columns:repeat(5,1fr);gap:14px';
  const col = (title, sub3, bg, fg, head) => { const c = el('div', 'card', null, row); c.style.cssText += `;background:${bg};color:${fg};border-color:#cfcac2;overflow:hidden`; el('div', null, head, c).style.cssText = `padding:7px 10px;font:600 12px Inter;border-bottom:1px solid rgba(128,128,128,.35)`; const body = el('div', null, null, c); body.style.cssText = 'padding:4px 0;font:12px Inter;min-height:292px'; const cap = el('div', null, `<div style="font:700 14px Inter;color:#1d1a17;margin-bottom:2px">${title}</div><div class="cap">${sub3}</div>`, null); return { c, body, cap }; };
  const caps = el('div', null, null, s); caps.style.cssText = 'display:grid;grid-template-columns:repeat(5,1fr);gap:14px;margin-top:10px';
  // 1 a picture editor
  const ps = col('Photoshop', 'Folders by kind, a layer per thing, blends kept. Paint on your own layers; they come back.', '#323232', '#e6e6e6', 'Layers');
  for (const [n, show] of LAYERS) { const r = el('div', null, `${EYE}<span style="color:#aaa">▸</span><span style="font-size:13px">📁</span>`, ps.body); r.style.cssText = 'display:flex;align-items:center;gap:6px;padding:4px 10px;border-bottom:1px solid #2a2a2a'; thumb(r, G, show, 34, 22); el('span', null, n, r); if (n === 'Ground') { for (const [m2, b] of [['Hill shading', 'Multiply'], ['Contours', ''], ['Colours by height', '']]) { const r2 = el('div', null, `${EYE}`, ps.body); r2.style.cssText = 'display:flex;align-items:center;gap:6px;padding:3px 10px 3px 40px;border-bottom:1px solid #2a2a2a;color:#cfcfcf'; el('span', null, m2, r2); if (b) el('span', null, b, r2).style.cssText = 'margin-left:auto;color:#8f8f8f;font-size:11px'; } } }
  { const r = el('div', null, `${EYE}<span style="font-size:13px;margin-left:12px">🖌</span><span style="color:#ffd166">Painted light</span><span style="margin-left:auto;color:#8f8f8f;font-size:11px">yours</span>`, ps.body); r.style.cssText = 'display:flex;align-items:center;gap:6px;padding:4px 10px;background:#3d4a5c'; ps.body.insertBefore(r, ps.body.firstChild); }
  caps.appendChild(ps.cap);
  // 2 a compositor
  const ae = col('After Effects', 'A script builds the composition: passes in order, blends set, a marker for every shot.', '#1f1f1f', '#d8d8d8', '<span style="color:#9ab">Comp: Aldermouth</span>');
  { const h = el('div', null, '<span style="width:16px">#</span><span style="flex:1">Layer name</span><span style="width:62px">Mode</span>', ae.body); h.style.cssText = 'display:flex;gap:6px;padding:3px 10px;color:#8a8a8a;font-size:11px;border-bottom:1px solid #333'; }
  const aeRows = [['Names', 'Normal'], ['Symbols', 'Normal'], ['Buildings', 'Normal'], ['Roads', 'Normal'], ['Land', 'Multiply'], ['Water', 'Normal'], ['Hill shading', 'Multiply'], ['Ground', 'Normal']];
  aeRows.forEach(([n, mode], i) => { const r = el('div', null, `<span style="width:16px;color:#888">${i + 1}</span><span style="width:9px;height:9px;background:${['#c9b56b', '#b38be0', '#d68a6c', '#e3c065', '#89c07a', '#6fa8dc', '#9a9a9a', '#b9a58a'][i]}"></span><span style="flex:1">${n}.png</span><span style="width:62px;color:#aaa">${mode}</span>`, ae.body); r.style.cssText = 'display:flex;align-items:center;gap:6px;padding:4px 10px;border-bottom:1px solid #2a2a2a'; });
  { const tl = el('div', null, '<div style="display:flex;justify-content:space-between;color:#8a8a8a;font-size:10.5px"><span>0:00</span><span>0:10</span><span>0:20</span><span>0:30</span></div><div style="position:relative;height:30px;margin-top:4px;background:#2a2a2a"><span style="position:absolute;left:4%;top:4px;width:30%;height:9px;background:#4b6d9a"></span><span style="position:absolute;left:36%;top:4px;width:28%;height:9px;background:#4b6d9a"></span><span style="position:absolute;left:66%;top:4px;width:30%;height:9px;background:#4b6d9a"></span><span style="position:absolute;left:4%;top:16px;font-size:10px;color:#ccc">Shot 1</span><span style="position:absolute;left:36%;top:16px;font-size:10px;color:#ccc">Shot 2</span><span style="position:absolute;left:66%;top:16px;font-size:10px;color:#ccc">Shot 3</span></div>', ae.body); tl.style.cssText = 'padding:8px 10px'; }
  caps.appendChild(ae.cap);
  // 3 a drawing app
  const ai = col('Illustrator · Inkscape', 'Real layers, real paths and live text, in the size you chose. The ground comes as a picture.', '#f3f3f3', '#222', 'Layers');
  const aiCol = ['#4f7fff', '#a35bff', '#ff6b4f', '#ffb000', '#2fbf71', '#00a6d6', '#8a8a8a'];
  LAYERS.forEach(([n, show], i) => { const r = el('div', null, `<span style="width:4px;align-self:stretch;background:${aiCol[i]}"></span><span style="color:#777">▸</span>`, ai.body); r.style.cssText = 'display:flex;align-items:center;gap:7px;padding:4px 10px 4px 0;border-bottom:1px solid #e2e2e2'; thumb(r, G, show, 34, 22); el('span', null, n, r); el('span', null, ['9 texts', '12 symbols', '1 730 paths', '86 paths', '334 paths', '5 paths', 'picture'][i], r).style.cssText = 'margin-left:auto;color:#999;font-size:11px'; });
  caps.appendChild(ai.cap);
  // 4 a game map editor
  const tg = col('Tiled · Godot · Unity', 'Tile and object layers with names and kinds, a 16-bit height picture and paint masks.', '#2d2d30', '#ddd', 'Layers');
  for (const [n, kind] of [['Names', 'objects'], ['Symbols → points', 'objects'], ['Buildings → solid', 'objects'], ['Roads', 'tiles'], ['Land', 'tiles'], ['Water → no walking', 'objects'], ['Ground', 'picture']]) { const r = el('div', null, `${EYE}<span>${n}</span><span style="margin-left:auto;color:#999;font-size:11px">${kind}</span>`, tg.body); r.style.cssText = 'display:flex;align-items:center;gap:6px;padding:5px 10px;border-bottom:1px solid #3a3a3e'; }
  el('div', null, '<div style="color:#999;font-size:11px;margin:8px 0 4px">Also in the folder</div><div>aldermouth.tmj</div><div>heights-16bit.png</div><div>masks-woods-fields-water.png</div>', tg.body).style.cssText = 'padding:2px 10px;line-height:1.6';
  caps.appendChild(tg.cap);
  // 5 a map (GIS) app
  const qg = col('QGIS', 'Real data in metres — or in real coordinates, once the map is pinned to a real place.', '#fbfbfb', '#222', 'Layers');
  for (const [n, kind] of [['names', '•'], ['symbols', '•'], ['buildings', '▰'], ['roads', '〰'], ['land', '▰'], ['water', '▰'], ['contours', '〰'], ['heights', '▦']]) { const r = el('div', null, `<span class="chk"><i>✓</i></span><span style="color:#2f7fbf;width:14px;text-align:center">${kind}</span><span>${n}</span>`, qg.body); r.style.cssText = 'display:flex;align-items:center;gap:6px;padding:4px 10px;border-bottom:1px solid #eee'; }
  el('div', null, 'aldermouth.gpkg · metres', qg.body).style.cssText = 'padding:8px 10px;color:#888;font-size:11px';
  caps.appendChild(qg.cap);
  // the round trip
  const rt = el('div', 'card', null, s); rt.style.cssText += ';margin-top:18px;padding:14px 16px';
  el('div', null, '<b style="font-size:15px">Paint over it, and bring it back</b> <span style="color:#6b645c">— the round trip, with nothing to line up</span>', rt);
  const flow = el('div', null, null, rt); flow.style.cssText = 'display:flex;align-items:stretch;gap:10px;margin-top:10px';
  const box = (n, t, d) => el('div', null, `<div style="display:flex;align-items:center;gap:7px;font:700 13px Inter"><span style="width:20px;height:20px;border-radius:50%;background:#1473e6;color:#fff;display:grid;place-items:center;font-size:11px">${n}</span>${t}</div><div class="cap" style="margin-top:4px">${d}</div>`, flow);
  const arrow = () => el('div', null, '→', flow).style.cssText = 'align-self:center;font-size:22px;color:#9a9288';
  box(1, 'Send to Photoshop', 'Map Maker writes the PSD and a small where-file beside it.').style.flex = '1'; arrow();
  box(2, 'Paint', 'Add your own layers — light, grime, a hand-drawn coast — at any size.').style.flex = '1'; arrow();
  box(3, 'Save', 'Nothing else to do: Map Maker sees the file change.').style.flex = '1'; arrow();
  box(4, 'Back on the map', 'Your layers appear under “Your pictures”, exactly in place. They move with the map, show in shots and export again.').style.flex = '1.4';
};

// ------------------------------------------------------------------ 7. your own pictures and animations
function fakePhoto(ctx, w, h) { // an old photograph of a market square, painted from shapes
  const r = mulberry32(5);
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.55); sky.addColorStop(0, '#d9ccb0'); sky.addColorStop(1, '#efe5cf'); ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#b9a988'; ctx.beginPath(); ctx.moveTo(0, h * 0.42); for (let x = 0; x <= w; x += 10) ctx.lineTo(x, h * 0.42 - 12 * Math.sin(x / 50) - 6 * r()); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
  // the church tower
  ctx.fillStyle = '#6f604c'; ctx.fillRect(w * 0.62, h * 0.12, w * 0.07, h * 0.46); ctx.beginPath(); ctx.moveTo(w * 0.615, h * 0.12); ctx.lineTo(w * 0.655, h * 0.0); ctx.lineTo(w * 0.695, h * 0.12); ctx.fill();
  // houses round the square
  let x = -10; while (x < w) { const bw = 40 + r() * 40, bh = h * (0.28 + r() * 0.12), top = h * 0.62 - bh; ctx.fillStyle = ['#8c7a61', '#9a876c', '#7e6d57', '#a39176'][Math.floor(r() * 4)]; ctx.fillRect(x, top, bw, bh); ctx.fillStyle = '#5b4d3d'; ctx.beginPath(); ctx.moveTo(x - 3, top); ctx.lineTo(x + bw / 2, top - 16 - r() * 10); ctx.lineTo(x + bw + 3, top); ctx.fill(); ctx.fillStyle = '#3e3427'; for (let wy = top + 10; wy < h * 0.58; wy += 18) for (let wx = x + 7; wx < x + bw - 10; wx += 14) ctx.fillRect(wx, wy, 6, 9); x += bw + 2; }
  // the square, people, a cart
  const g = ctx.createLinearGradient(0, h * 0.6, 0, h); g.addColorStop(0, '#b7a585'); g.addColorStop(1, '#8f7d60'); ctx.fillStyle = g; ctx.fillRect(0, h * 0.62, w, h);
  ctx.strokeStyle = 'rgba(80,65,45,0.25)'; for (let y = h * 0.66; y < h; y += 7) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y + 4); ctx.stroke(); }
  for (let k = 0; k < 16; k++) { const px = r() * w, py = h * (0.66 + r() * 0.28), s = 0.6 + (py / h - 0.6) * 1.6; ctx.fillStyle = '#3b3126'; ctx.fillRect(px, py - 22 * s, 6 * s, 22 * s); ctx.beginPath(); ctx.arc(px + 3 * s, py - 25 * s, 3.4 * s, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#4a3c2c'; ctx.fillRect(w * 0.2, h * 0.78, 46, 16); ctx.beginPath(); ctx.arc(w * 0.2 + 10, h * 0.78 + 18, 8, 0, 7); ctx.arc(w * 0.2 + 36, h * 0.78 + 18, 8, 0, 7); ctx.fill();
  // age: sepia noise, vignette
  const id = ctx.getImageData(0, 0, w * DPR, h * DPR); for (let i = 0; i < id.data.length; i += 4) { const n = (r() - 0.5) * 26; id.data[i] += n; id.data[i + 1] += n; id.data[i + 2] += n; } ctx.putImageData(id, 0, 0);
  const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.7); v.addColorStop(0, 'rgba(60,40,20,0)'); v.addColorStop(1, 'rgba(60,40,20,0.55)'); ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
}
function smokeFrame(ctx, x, y, k, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  for (let i = 0; i < 7; i++) { const t = ((i / 7) + k / 6) % 1, px = 12 * t + 6 * Math.sin(t * 7 + i), py = -60 * t, r = 5 + 14 * t; ctx.fillStyle = `rgba(90,90,95,${0.55 * (1 - t)})`; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill(); }
  const f = 0.8 + 0.25 * Math.sin(k * 2.1); ctx.fillStyle = '#ff9f1c'; ctx.beginPath(); ctx.moveTo(-7, 0); ctx.quadraticCurveTo(-6, -16 * f, 0, -24 * f); ctx.quadraticCurveTo(6, -16 * f, 7, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.moveTo(-3.5, 0); ctx.quadraticCurveTo(-3, -9 * f, 0, -14 * f); ctx.quadraticCurveTo(3, -9 * f, 3.5, 0); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function pinMark(ctx, x, y, label, color = '#e5484d') {
  ctx.save(); ctx.fillStyle = color; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y - 14, 10, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - 5, y - 6); ctx.lineTo(x, y); ctx.lineTo(x + 5, y - 6); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '700 11px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x, y - 14); ctx.restore();
}
SCENES.own = (G) => {
  const s = scene('own', 'fig', 1440);
  el('h2', null, 'Your own pictures, photos and animations — on the map, in proportion', s);
  el('div', 'sub', 'The map stays a drawn, bird’s-eye map. What you bring in sits on it: fixed to the ground or to the screen, pinned to a place, or under the map to trace.', s);
  const g = el('div', 'grid3', null, s);
  const W3 = 441, H3 = 330;
  // a) a photo pinned to the market square
  { const card = el('div', 'card', null, g); card.style.position = 'relative';
    const { ctx } = canvas(W3, H3, card); const V = viewAround(add(G.market, [60, -40]), 520, W3, H3); drawMap(ctx, G, V, STYLES.topo);
    const [px, py] = V.P(G.market); pinMark(ctx, px, py, '');
    ctx.save(); ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 14; const bx = px + 30, by = 30; ctx.fillRect(bx, by, 196, 170); ctx.restore();
    const ph = offscreen(184, 120, DPR); fakePhoto(ph.ctx, 184, 120); ctx.drawImage(ph.c, px + 36, 36, 184, 120);
    ctx.font = '600 11.5px Inter'; ctx.fillStyle = '#222'; ctx.textAlign = 'left'; ctx.fillText('Market Square, 1890', px + 36, 172); ctx.font = '11px Inter'; ctx.fillStyle = '#777'; ctx.fillText('your photo · shown in shot 4', px + 36, 188);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.moveTo(px + 6, py - 20); ctx.lineTo(px + 30, 190); ctx.stroke();
    el('div', 'panelcap', '<div class="h">Photos pinned to places</div><div class="cap">A pin opens your photo or note; shots can show it, and the web page export turns it into a pop-up.</div>', card); }
  // b) trace a scanned map
  { const card = el('div', 'card', null, g); card.style.position = 'relative';
    const { ctx } = canvas(W3, H3, card);
    const half = W3 / 2 - 4, Vs = viewAround(add(G.market, [80, -30]), 900, half, H3);
    const scan = offscreen(half, H3, DPR); scan.ctx.save(); scan.ctx.translate(half / 2, H3 / 2); scan.ctx.rotate(-0.07); scan.ctx.translate(-half / 2, -H3 / 2); drawMap(scan.ctx, G, Vs, STYLES.old, { show: ['ground', 'water', 'roads', 'buildings', 'names'] }); scan.ctx.restore(); paper(scan.ctx, half, H3);
    scan.ctx.fillStyle = 'rgba(120,90,40,0.25)'; scan.ctx.beginPath(); scan.ctx.arc(half * 0.8, H3 * 0.25, 26, 0, 7); scan.ctx.fill(); scan.ctx.fillStyle = 'rgba(0,0,0,0.06)'; scan.ctx.fillRect(half * 0.48, 0, 3, H3);
    ctx.drawImage(scan.c, 0, 0, half, H3);
    const Vm = viewAround(add(G.market, [80, -30]), 900, half, H3);
    ctx.save(); ctx.translate(half + 8, 0); ctx.beginPath(); ctx.rect(0, 0, half, H3); ctx.clip();
    drawMap(ctx, G, Vm, STYLES.topo, { show: ['ground', 'water'] });
    ctx.globalAlpha = 0.28; ctx.drawImage(scan.c, 0, 0, half, H3); ctx.globalAlpha = 1;
    ctx.strokeStyle = '#1473e6'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    const traced = G.streets.filter((st) => st.old).slice(0, 7); ctx.beginPath(); for (const st of traced) linePath(ctx, Vm, st.line); ctx.stroke();
    ctx.restore();
    const pins = [G.church, G.bridge, add(G.market, [-260, 40])];
    pins.forEach((p, i) => { const a = Vs.P(p), c0 = [half / 2, H3 / 2], rot = (q) => { const d = sub(q, c0), cs = Math.cos(-0.07), sn = Math.sin(-0.07); return add(c0, [d[0] * cs - d[1] * sn, d[0] * sn + d[1] * cs]); }; const q = rot(a); pinMark(ctx, q[0], q[1], String(i + 1)); const b = Vm.P(p); pinMark(ctx, half + 8 + b[0], b[1], String(i + 1), '#1473e6'); });
    ctx.fillStyle = '#f4f2ee'; ctx.fillRect(half, 0, 8, H3);
    el('div', 'mapchip', 'Your scan', card); const ch = el('div', 'mapchip', 'Your map', card); ch.style.left = (half + 18) + 'px';
    el('div', 'panelcap', '<div class="h">Trace a scan or a sketch</div><div class="cap">Pin three points on both. The scan sits under the map, faded, to trace over — or stays as a look of its own.</div>', card); }
  // c) an animation placed on the map
  { const card = el('div', 'card', null, g); card.style.position = 'relative';
    const { ctx } = canvas(W3, H3, card); const V = viewAround(add(G.market, [-40, 60]), 620, W3, H3); drawMap(ctx, G, V, STYLES.topo);
    const hit = add(G.market, [-120, 90]), [hx, hy] = V.P(hit);
    ctx.fillStyle = 'rgba(255,120,40,0.18)'; ctx.beginPath(); ctx.arc(hx, hy, 34, 0, 7); ctx.fill(); smokeFrame(ctx, hx, hy + 8, 2, 1.25);
    ctx.strokeStyle = '#1473e6'; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5; ctx.strokeRect(hx - 40, hy - 80, 80, 96); ctx.setLineDash([]);
    // the strip of frames
    ctx.fillStyle = 'rgba(25,25,25,0.92)'; ctx.fillRect(10, 10, W3 - 20, 78); ctx.fillStyle = '#ddd'; ctx.font = '600 11px Inter'; ctx.textAlign = 'left'; ctx.fillText('fire-loop.webm · 48 frames · see-through', 18, 26);
    for (let k = 0; k < 6; k++) { const fx = 18 + k * 68; ctx.fillStyle = '#3a3a3a'; ctx.fillRect(fx, 33, 62, 48); ctx.save(); ctx.beginPath(); ctx.rect(fx, 33, 62, 48); ctx.clip(); smokeFrame(ctx, fx + 28, 78, k, 0.7); ctx.restore(); }
    ctx.fillStyle = 'rgba(25,25,25,0.92)'; ctx.fillRect(10, H3 - 40, W3 - 20, 30); ctx.fillStyle = '#ddd'; ctx.font = '11.5px Inter'; ctx.fillText('Fixed to the ground  ·  Loops  ·  Starts with the event “The fire”', 18, H3 - 21);
    el('div', 'panelcap', '<div class="h">Animations that play on the map</div><div class="cap">GIF, WebP, WebM or MOV with see-through, Lottie, or picture sequences — frame-exact in exports, tied to events and shots.</div>', card); }
  el('div', 'sub', 'Map Maker is not a photo editor or an animation app: <b>Edit in…</b> opens any of these in the app you use, and the map updates when you save.', s).style.marginTop = '14px';
};
