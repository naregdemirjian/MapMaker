// More designed pictures: every kind in its Symbol and its Realistic look; droughts kept to the coast and growing;
// several droughts, none alike.
(() => {
const K = window.kit, { W, H, lerp, clamp, smooth, hash, rng, fbm } = K;
const S = window.SCENES;

/** An uneven shape of its own from a seed (as D362's, redrawn here): 1 inside, 0 outside, soft over `soft` of its radius; and how far in (0 at the middle to 1 at its edge). */
function blob(x, y, x0, y0, R, seed, soft = 0.14) {
  const ang = 7 * hash(seed + 1), st = 1 + 0.45 * hash(seed + 2), ca = Math.cos(ang), sa = Math.sin(ang);
  const dx = ((x - x0) * ca + (y - y0) * sa) / st, dy = (-(x - x0) * sa + (y - y0) * ca) * Math.sqrt(st), d = Math.hypot(dx, dy) / R, a = Math.atan2(dy, dx);
  const edge = 1 + 0.5 * (fbm(4 + 1.1 * Math.cos(a), 4 + 1.1 * Math.sin(a), seed, 3) - 0.5) + 0.22 * (fbm(4 + 3 * Math.cos(a), 4 + 3 * Math.sin(a), seed + 9, 2) - 0.5) + 0.3 * (fbm(x / (0.5 * R), y / (0.5 * R), seed + 5, 3) - 0.5);
  return { v: smooth((edge - d) / soft), d: d / Math.max(0.2, edge) };
}
/** A picture worked out point by point: `fn(i, j)` gives [r, g, b, a 0..1] or null. */
function pixels(w, h, fn) {
  const c = K.canvasOf(w, h), x = c.getContext('2d'), im = x.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = fn(i, j); if (!p) continue; const k = 4 * (j * w + i); im.data[k] = p[0]; im.data[k + 1] = p[1]; im.data[k + 2] = p[2]; im.data[k + 3] = 255 * clamp(p[3]); }
  x.putImageData(im, 0, 0); return c;
}
/** Dried land: the ground's own picture turned to straw and ochre by `v` (its relief kept), not a colour laid over it. */
function dry(bgData, i, v) {
  const r = bgData[4 * i], g = bgData[4 * i + 1], b = bgData[4 * i + 2], lum = 0.3 * r + 0.55 * g + 0.15 * b;
  return [lerp(r, Math.min(255, lum * 1.62 + 14), v), lerp(g, Math.min(255, lum * 1.28 + 8), v), lerp(b, lum * 0.74, v), 1];
}
const dataOf = (img, sx = 0, sy = 0, sw = W, sh = H, dw = sw, dh = sh) => { const c = K.canvasOf(dw, dh), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh); return x.getImageData(0, 0, dw, dh).data; };

// A drought of 1,000 km over Italy at four moments: it keeps to the coast as drawn, and comes on unevenly.
S['drought-coast'] = async (ctx) => {
  const sc = await K.scene('italy'), land = await K.landOf('italy'), hw = W / 2, hh = H / 2;
  const bg = dataOf(sc.bg, 0, 0, W, H, hw, hh), [cx, cy] = sc.at(12.5, 43.2), R = 1000 * sc.k;
  const frames = [[0.2, 'after 3 months'], [0.4, 'after 6 months'], [0.75, 'after a year'], [1.25, 'after two years: at its full']];
  ctx.fillStyle = '#16181c'; ctx.fillRect(0, 0, W, H);
  frames.forEach(([t, cap], n) => {
    const c = pixels(hw, hh, (i, j) => {
      const x = 2 * i, y = 2 * j, k = j * hw + i, l = (land[y * W + x] + land[y * W + Math.min(W - 1, x + 1)] + land[Math.min(H - 1, y + 1) * W + x]) / 3;
      const base = [bg[4 * k], bg[4 * k + 1], bg[4 * k + 2], 1];
      if (l <= 0) return base;
      const b = blob(x, y, cx, cy, R, 12, 0.2);
      if (b.v <= 0) return base;
      // When the drying reaches a place: outward from the middle, but in patches (some land dries months early, some late).
      const T = 0.8 * b.d + 0.55 * (fbm(x / 130, y / 130, 31, 4) - 0.5) + 0.1, on = smooth((t - T) / 0.22);
      return dry(bg, k, 0.78 * on * b.v * l * (0.82 + 0.18 * fbm(x / 40, y / 40, 77, 3)));
    });
    const dx = (n % 2) * hw, dy = Math.floor(n / 2) * hh;
    ctx.drawImage(c, dx, dy); K.tag(ctx, cap, dx + 10, dy + (n < 2 ? 72 : 10));
  });
  ctx.fillStyle = '#16181c'; ctx.fillRect(hw - 2, 0, 4, H); ctx.fillRect(0, hh - 2, W, 4);
  K.title(ctx, 'A drought of 1,000 km over Italy, Realistic look: kept to the coast, coming on in patches', 'The land itself turns to straw (its relief, rivers and lakes stay); nothing lies on the sea. It spreads from the middle unevenly, with a soft edge, and fades the same way.');
};

// Six droughts of 300 km, none alike, with their signs.
S['no-repeat-droughts'] = async (ctx) => {
  const sc = await K.scene('europe'), land = await K.landOf('europe'), bg = dataOf(sc.bg);
  const list = [[-4, 40], [9, 47.5], [22, 45], [33, 39], [30, 53], [3, 33.5]].map(([lon, lat], i) => ({ p: sc.at(lon, lat), seed: 200 + 37 * i }));
  const R = 300 * sc.k;
  const c = pixels(W, H, (i, j) => {
    const l = land[j * W + i]; if (l <= 0) return null;
    let v = 0; for (const d of list) { if (Math.abs(i - d.p[0]) > 2.2 * R || Math.abs(j - d.p[1]) > 2.2 * R) continue; v = Math.max(v, blob(i, j, d.p[0], d.p[1], R, d.seed, 0.22).v); }
    return v > 0 ? dry(bg, j * W + i, 0.86 * v * (0.82 + 0.18 * fbm(i / 30, j / 30, 77, 3))) : null;
  });
  ctx.drawImage(sc.bg, 0, 0); ctx.drawImage(c, 0, 0);
  for (const d of list) K.stamp(ctx, K.signSprite('drought'), d.p[0], d.p[1], 30);
  K.title(ctx, 'Six droughts of 300 km: each a shape of its own, each kept to its coast', 'Realistic look with the sign switched on. The shape, its turn and its patches come by lot from each drought\'s own number, so a film shows the same six every time.');
};

// Every other kind in its Symbol look and its Realistic look.
S['kinds-sheet'] = async (ctx) => {
  const sc = await K.scene('iberia'), land = await K.landOf('iberia');
  ctx.fillStyle = '#16181c'; ctx.fillRect(0, 0, W, H);
  const tw = 471, th = 255, gap = 6, x0 = 7, y0 = 68;
  const crops = { earthquake: [520, 380], volcano: [820, 300], flood: [640, 520], wildfire: [470, 470], meteor: [900, 420], drought: [330, 250, 2], accident: [760, 520, 1.6], missile: [300, 300, 2.4] };
  const cellAt = (n) => [x0 + (n % 4) * (tw + gap), y0 + Math.floor(n / 4) * (th + gap)];
  /** One tile: the photograph's crop (at a scale), what is drawn on it point by point (`px`) and with strokes (`draw`). */
  const tileOf = (n, kind, cap, px, draw) => {
    const [sx, sy, z = 1] = crops[kind], [dx, dy] = cellAt(n), sw = tw * z, sh = th * z;
    ctx.save(); ctx.beginPath(); ctx.rect(dx, dy, tw, th); ctx.clip();
    ctx.drawImage(sc.bg, sx, sy, sw, sh, dx, dy, tw, th);
    const bg = px ? dataOf(sc.bg, sx, sy, sw, sh, tw, th) : null;
    const isLand = (i, j) => land[Math.min(H - 1, Math.round(sy + j * z)) * W + Math.min(W - 1, Math.round(sx + i * z))];
    if (px) ctx.drawImage(pixels(tw, th, (i, j) => px(i, j, isLand(i, j), bg, j * tw + i)), dx, dy);
    ctx.translate(dx, dy); if (draw) draw(ctx, tw / 2, th / 2, isLand); ctx.restore();
    K.tag(ctx, cap, dx + 8, dy + 8);
  };
  const sign = (kind, text, shape) => (c, x, y) => { c.globalCompositeOperation = 'lighter'; K.stamp(c, K.glowSprite('halo:' + kind, [[0, K.SIGN_COLOUR[kind] + '66'], [1, K.SIGN_COLOUR[kind] + '00']]), x, y, 110); c.globalCompositeOperation = 'source-over'; K.stamp(c, K.signSprite(kind, shape), x, y, 44); K.label(c, text, x, y + 34, { size: 13 }); };
  /** The outline of where it lies, for the Symbol look of things that cover land: a thin dashed line and a light tint, kept to the land. */
  const reach = (R, seed, col) => (i, j, l) => { if (l <= 0) return null; const b = blob(i, j, tw / 2, th / 2, R, seed, 0.03); if (b.v <= 0) return null; const e = b.v < 0.999 && ((i + j) % 9 < 6); return e ? [...col, 0.95] : ((i + j) % 7 === 0 ? [...col, 0.3] : [...col, 0.1]); };
  let n = 0;
  // Earthquake
  tileOf(n++, 'earthquake', 'Earthquake · Symbol', null, sign('earthquake', 'Magnitude 7.5'));
  tileOf(n++, 'earthquake', 'Earthquake · Realistic', (i, j, l) => { if (l <= 0) return null; const b = blob(i, j, tw / 2, th / 2, 70, 5, 0.5); return b.v > 0 ? [38, 30, 26, 0.5 * b.v * (0.5 + 0.5 * fbm(i / 9, j / 9, 3, 3))] : null; }, (c, x, y) => {
    for (const [r, a] of [[60, 0.75], [100, 0.45], [150, 0.22]]) { c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 1.6; c.beginPath(); c.ellipse(x, y, r * 1.25, r * 0.85, -0.3, 0, 7); c.stroke(); }
    c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - 58, y + 18); c.lineTo(x - 10, y + 6); c.lineTo(x + 14, y - 6); c.lineTo(x + 58, y - 18); c.stroke(); c.strokeStyle = '#e23b2e'; c.lineWidth = 2; c.stroke();
    const r = rng(9); for (let k = 0; k < 16; k++) { const f = r() * 2 - 1, d = (r() - 0.5) * 22; c.fillStyle = 'rgba(255,214,90,0.85)'; c.beginPath(); c.arc(x + 58 * f - 0.3 * d, y - 18 * f + d, 1.5 + 2 * r(), 0, 7); c.fill(); }
  });
  // Volcano
  tileOf(n++, 'volcano', 'Eruption · Symbol', null, sign('volcano', 'Explosivity 5'));
  tileOf(n++, 'volcano', 'Eruption · Realistic', null, (c, x, y) => {
    K.drawPall(c, [{ x, y, hours: 0, kt: 1500, seed: 8 }], 3, { len: 230, wide: 34, alpha: 1, blur: 4, over: 1, wind: -0.2, streaks: false });
    K.stamp(c, K.scorchSprite(1), x, y, 46, 1, 0.9);
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    const r = rng(4); for (let k = 0; k < 6; k++) { const a = r() * 7; let px = x, py = y; c.strokeStyle = 'rgba(255,120,30,0.9)'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(px, py); for (let s2 = 0; s2 < 5; s2++) { px += 4.5 * Math.cos(a + (r() - 0.5)); py += 4.5 * Math.sin(a + (r() - 0.5)); c.lineTo(px, py); } c.stroke(); }
    K.stamp(c, K.FIRE(), x, y, 18); c.globalCompositeOperation = 'source-over';
    c.save(); c.filter = 'brightness(0) blur(3px)'; c.globalAlpha = 0.35; K.stamp(c, K.cloudSprite(5), x + 30, y + 28, 104, 2); c.restore();
    c.save(); c.filter = 'brightness(0.62) saturate(0.4)'; K.stamp(c, K.cloudSprite(5), x + 6, y - 4, 104, 2); c.restore();
  });
  // Flood
  tileOf(n++, 'flood', 'Flood · Symbol', reach(86, 41, [108, 192, 255]), sign('flood', 'Water up 8 m'));
  tileOf(n++, 'flood', 'Flood · Realistic', (i, j, l, bg, k) => {
    if (l <= 0) return null; const b = blob(i, j, tw / 2, th / 2, 92, 41, 0.3); if (b.v <= 0) return null;
    // (low ground stands in for here by lot; the app has the real heights)
    const low = fbm(i / 34, j / 34, 12, 4) + 0.3 * b.v - 0.62, w = smooth(low / 0.05); if (w <= 0) return null;
    const edge = low < 0.02 ? 0.45 : 0;
    return [lerp(62, 190, edge), lerp(92, 205, edge), lerp(108, 205, edge), 0.82 * w];
  }, null);
  // Wildfire
  tileOf(n++, 'wildfire', 'Wildfire · Symbol', reach(74, 51, [255, 154, 46]), sign('wildfire', 'Spreads 60 km'));
  tileOf(n++, 'wildfire', 'Wildfire · Realistic', (i, j, l) => {
    if (l <= 0) return null; const b = blob(i, j, tw / 2 - 12, th / 2, 76, 51, 0.05); if (b.v <= 0) return null;
    const front = b.v < 0.9, hot = front && i > tw / 2 - 30 ? smooth((0.9 - b.v) / 0.5) : 0, tex = 0.6 + 0.4 * fbm(i / 7, j / 7, 2, 3);
    return hot > 0.05 ? [255, lerp(120, 225, hot), lerp(20, 110, hot), 0.95] : [30, 24, 20, 0.74 * b.v * tex];
  }, (c, x, y) => { K.drawPall(c, [{ x: x + 50, y, hours: 0, kt: 600, seed: 2 }], 3, { len: 150, wide: 20, alpha: 0.85, blur: 4, over: 1, wind: -0.15, streaks: false }); c.globalCompositeOperation = 'lighter'; const r = rng(77); for (let k = 0; k < 14; k++) K.stamp(c, K.EMBER(), x - 12 + 70 * Math.cos(-0.9 + 1.8 * r()) * (0.9 + 0.1 * r()), y + 64 * Math.sin(-0.9 + 1.8 * r()), 9 + 8 * r(), 0, 0.8); });
  // Meteor
  tileOf(n++, 'meteor', 'Impact · Symbol', null, sign('meteor', '500 m across'));
  tileOf(n++, 'meteor', 'Impact · Realistic', (i, j, l) => { const b = blob(i, j, tw / 2, th / 2, 84, 61, 0.6); return b.v > 0 && l > 0 ? [26, 21, 18, 0.62 * b.v * (0.55 + 0.45 * fbm(i / 8, j / 8, 5, 3))] : null; }, (c, x, y) => {
    const r = rng(15); c.lineCap = 'round';
    for (let k = 0; k < 34; k++) { const a = r() * 7, d0 = 9, d1 = 26 + 70 * r() * r(); c.strokeStyle = `rgba(226,214,196,${0.25 + 0.4 * r()})`; c.lineWidth = 0.8 + 1.6 * r(); c.beginPath(); c.moveTo(x + d0 * Math.cos(a), y + d0 * Math.sin(a)); c.lineTo(x + d1 * Math.cos(a), y + d1 * Math.sin(a)); c.stroke(); }
    const g = c.createRadialGradient(x - 2, y - 2, 1, x, y, 9); g.addColorStop(0, '#15110f'); g.addColorStop(0.72, '#2a221d'); g.addColorStop(0.86, '#e6dccb'); g.addColorStop(1, 'rgba(230,220,203,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 112, 0, 7); c.stroke();
  });
  // Drought
  tileOf(n++, 'drought', 'Drought · Symbol', reach(96, 12, [232, 194, 122]), sign('drought', 'Reaches 500 km'));
  tileOf(n++, 'drought', 'Drought · Realistic', (i, j, l, bg, k) => { if (l <= 0) return null; const b = blob(i, j, tw / 2, th / 2, 96, 12, 0.22); return b.v > 0 ? dry(bg, k, 0.86 * b.v * (0.82 + 0.18 * fbm(i / 14, j / 14, 7, 3))) : null; }, null);
  // Nuclear accident
  const zones = (c, x, y) => { c.strokeStyle = '#e0453a'; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, 8, 0, 7); c.stroke(); c.setLineDash([6, 4]); c.strokeStyle = '#ffd23c'; c.beginPath(); c.arc(x, y, 24, 0, 7); c.stroke(); c.setLineDash([]); };
  tileOf(n++, 'accident', 'Nuclear accident · Symbol', null, (c, x, y) => { zones(c, x, y); sign('accident', '5,200 PBq', 'triangle')(c, x, y - 44); });
  tileOf(n++, 'accident', 'Nuclear accident · Realistic', null, (c, x, y) => { for (const [dir, len, s2] of [[-0.5, 250, 3], [1.6, 170, 5], [-2.6, 140, 8]]) fallout2(c, x, y, len, dir, s2); zones(c, x, y); K.stamp(c, K.signSprite('accident', 'triangle'), x, y - 22, 22); });
  // Missiles
  const arcs = (c, real) => { const r = rng(5); for (let k = 0; k < 7; k++) { const x1 = 30 + 60 * r(), y1 = 60 + 150 * r(), x2 = 330 + 110 * r(), y2 = 50 + 170 * r(), f = 0.35 + 0.6 * r(), mx = (x1 + x2) / 2, my = Math.min(y1, y2) - 30 - 50 * r();
    const at = (t) => [(1 - t) ** 2 * x1 + 2 * t * (1 - t) * mx + t * t * x2, (1 - t) ** 2 * y1 + 2 * t * (1 - t) * my + t * t * y2];
    for (let s2 = 0; s2 < 40; s2++) { const t0 = f * s2 / 40, t1 = f * (s2 + 1) / 40, [ax, ay] = at(t0), [bx, by] = at(t1), a = real ? (s2 / 40) ** 2 : 0.55; c.strokeStyle = real ? `rgba(255,${200 + 40 * (s2 / 40)},${150 + 80 * (s2 / 40)},${a})` : `rgba(242,239,230,${a})`; c.lineWidth = real ? 1 + 1.6 * (s2 / 40) : 1.3; if (!real) c.setLineDash([5, 4]); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); }
    c.setLineDash([]); const [hx, hy] = at(f), [gx, gy] = at(f - 0.02), ang = Math.atan2(hy - gy, hx - gx);
    if (real) { c.globalCompositeOperation = 'lighter'; K.stamp(c, K.FLASH(), hx, hy, 16); c.globalCompositeOperation = 'source-over'; } else K.stamp(c, K.signSprite('missile'), hx, hy, 17, ang);
    if (!real) { c.strokeStyle = 'rgba(242,239,230,0.5)'; c.lineWidth = 1; c.beginPath(); c.arc(x2, y2, 4, 0, 7); c.stroke(); } } };
  tileOf(n++, 'missile', 'Missiles · Symbol', null, (c) => arcs(c, false));
  tileOf(n++, 'missile', 'Missiles · Realistic', null, (c) => arcs(c, true));
  K.title(ctx, 'Every other kind in its two ready-made looks: Symbol and Realistic', 'Symbol: a plain sign that says what happened, with a thin outline where the thing covers land. Realistic: as seen from above, kept to the land where it lies on the ground. (Low ground for the flood is drawn here by lot.)');
};
/** Contamination on the ground: fainter and patchier than fallout, a rust stain. */
function fallout2(ctx, x, y, len, dir, seed) {
  const s = 200, c = pixels(s, s, (i, j) => { const u = i / s, v = (j - s / 2) / s, wide = 0.03 + 0.1 * u, wob = 0.08 * (fbm(u * 3, 1, seed) - 0.5) * 2 * u; const a = Math.exp(-((v - wob) ** 2) / (2 * wide * wide)) * smooth(u / 0.05) * (1 - smooth((u - 0.4) / 0.6)) * smooth((fbm(u * 10, v * 16 + 3, seed + 3) - 0.34) / 0.3); return a > 0.01 ? [176, 92, 60, 0.55 * a] : null; });
  ctx.save(); ctx.translate(x, y); ctx.rotate(dir); ctx.drawImage(c, 0, -len / 2, len, len); ctx.restore();
}
})();
