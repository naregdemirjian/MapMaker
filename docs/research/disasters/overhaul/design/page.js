// The designs of the disasters overhaul (D13000), drawn over the app's own photographs in a browser canvas. They are
// mock-ups, not the app: but drawn the way the app would draw them (small ready pictures stamped by the thousand,
// glow that adds up, one smoke picture for all), so that what is shown can be built.
const W = 1916, H = 1118;
const loadImage = (name) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('no ' + name)); i.src = name; });
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
let INFO = null;
const info = async () => (INFO ??= await (await fetch('info.json')).json());

// ---- Lots that stay the same: everything of a thing comes from its own number (its seed).
const hash = (n) => { let s = (n * 2654435761) >>> 0; s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0; s ^= s >>> 13; s = Math.imul(s, 3266489917) >>> 0; s ^= s >>> 16; return (s >>> 0) / 4294967296; };
const rng = (seed) => { let i = 0; return () => hash(seed * 7919 + (i++) * 104729 + 13); };
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
function noise2(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = smooth(x - xi), fy = smooth(y - yi);
  const h = (a, b) => hash((a * 73856093) ^ (b * 19349663) ^ (seed * 83492791));
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), fx), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), fx), fy);
}
const fbm = (x, y, seed, o = 4) => { let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { v += a * noise2(x * f, y * f, seed + i * 17); n += a; a *= 0.5; f *= 2; } return v / n; };

// ---- A scene: the app's photograph, where places fall on it, its land.
async function scene(name, view = 'terrain') {
  const g = (await info())[name], bg = await loadImage(`bg-${name}-${view}.png`);
  const at = (lon, lat) => [g.centre[0] + (lon - g.lon) * g.degX, g.centre[1] - (lat - g.lat) * g.degY];
  return { name, g, bg, at, k: g.pxPerKm };
}
/** The land of a scene, from its plain map picture: 1 on land, 0 at sea (lakes are sea), a little soft at the coast. */
async function landOf(name) {
  const c = canvasOf(W, H), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(await loadImage(`bg-${name}-map.png`), 0, 0);
  const d = x.getImageData(0, 0, W, H).data, m = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) { const r = d[4 * i], g2 = d[4 * i + 1], b = d[4 * i + 2]; m[i] = SEA(r, g2, b) ? 0 : 1; }
  return m;
}
let SEA = (r, g, b) => b > r + 18 && b > g + 4;
const maskCanvas = (m) => { const c = canvasOf(W, H), x = c.getContext('2d'), im = x.createImageData(W, H); for (let i = 0; i < W * H; i++) { im.data[4 * i] = im.data[4 * i + 1] = im.data[4 * i + 2] = 255; im.data[4 * i + 3] = 255 * m[i]; } x.putImageData(im, 0, 0); return c; };

// ---- The war: strikes scattered along the brush's strokes (as today-thousands.mjs places them), each with its own number.
const PATHS = [
  [[-123, 47], [-118, 34], [-97, 33], [-87, 42], [-77, 39], [-71, 42]],
  [[-3, 53], [2, 49], [9, 50], [14, 52], [21, 52], [30, 56], [37.6, 55.7], [50, 55], [60, 56], [83, 55]],
  [[116, 40], [121, 31], [114, 23], [127, 37], [139.7, 35.7]],
];
function war(n, seed = 7) {
  const out = [], share = [0.3, 0.45, 0.25];
  PATHS.forEach((path, pi) => {
    const len = []; let total = 0;
    for (let i = 0; i + 1 < path.length; i++) { const l = Math.hypot((path[i + 1][0] - path[i][0]) * 0.7, path[i + 1][1] - path[i][1]); len.push(l); total += l; }
    const N = Math.round(n * share[pi]), r = rng(seed + pi);
    for (let k = 0; k < N; k++) {
      let d = r() * total, i = 0; while (i < len.length - 1 && d > len[i]) d -= len[i++];
      const f = d / len[i], a = r() * 2 * Math.PI, rad = 3.2 * Math.sqrt(r());
      const lon = lerp(path[i][0], path[i + 1][0], f) + 1.5 * rad * Math.cos(a), lat = lerp(path[i][1], path[i + 1][1], f) + rad * Math.sin(a);
      out.push({ lon, lat, kt: 100 * 10 ** r(), hours: 6 * r(), seed: 1000 * pi + k + 1 });
    }
  });
  return out;
}

// ---- Ready pictures (sprites), made once and stamped: this is how thousands stay cheap.
const sprites = new Map();
function sprite(key, size, draw) { let c = sprites.get(key); if (!c) { c = canvasOf(size, size); draw(c.getContext('2d'), size); sprites.set(key, c); } return c; }
const stamp = (ctx, sp, x, y, size, rot = 0, alpha = 1) => { ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.drawImage(sp, -size / 2, -size / 2, size, size); ctx.restore(); };
const glowSprite = (name, stops) => sprite('glow:' + name, 64, (x, s) => { const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); for (const [t, c] of stops) g.addColorStop(t, c); x.fillStyle = g; x.fillRect(0, 0, s, s); });
const DOT = () => glowSprite('dot', [[0, 'rgba(255,250,225,1)'], [0.16, 'rgba(255,214,90,0.95)'], [0.34, 'rgba(255,120,30,0.42)'], [0.62, 'rgba(230,50,10,0.12)'], [1, 'rgba(200,30,0,0)']]);
const FLASH = () => glowSprite('flash', [[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,252,230,0.9)'], [0.5, 'rgba(255,236,170,0.35)'], [1, 'rgba(255,220,140,0)']]);
const FIRE = () => glowSprite('fire', [[0, 'rgba(255,255,235,1)'], [0.3, 'rgba(255,225,110,1)'], [0.55, 'rgba(255,130,25,0.9)'], [0.8, 'rgba(170,30,10,0.5)'], [1, 'rgba(90,10,0,0)']]);
const EMBER = () => glowSprite('ember', [[0, 'rgba(255,170,60,0.9)'], [0.4, 'rgba(240,80,20,0.45)'], [1, 'rgba(180,30,0,0)']]);

// ---- The signs: each a plain mark that says what happened. Drawn in a unit box (-1..1), one colour and black.
const SIGNS = {
  nuclear(x) { // the trefoil
    x.beginPath(); x.arc(0, 0, 0.17, 0, 7); x.fill();
    for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 3; x.beginPath(); x.arc(0, 0, 0.78, a - Math.PI / 6, a + Math.PI / 6); x.arc(0, 0, 0.27, a + Math.PI / 6, a - Math.PI / 6, true); x.closePath(); x.fill(); }
  },
  accident(x) { SIGNS.nuclear(x); },
  earthquake(x) { // a shaking line through rings
    x.lineWidth = 0.13; x.lineCap = 'round'; x.lineJoin = 'round';
    for (const r of [0.42, 0.74]) { x.beginPath(); x.arc(0, 0, r, -0.9, 0.9); x.stroke(); x.beginPath(); x.arc(0, 0, r, Math.PI - 0.9, Math.PI + 0.9); x.stroke(); }
    x.beginPath(); x.moveTo(-0.2, 0.62); x.lineTo(0.08, 0.18); x.lineTo(-0.1, 0.02); x.lineTo(0.2, -0.62); x.stroke();
  },
  volcano(x) { // a cone with its cloud
    x.beginPath(); x.moveTo(-0.8, 0.7); x.lineTo(-0.22, -0.12); x.lineTo(0.22, -0.12); x.lineTo(0.8, 0.7); x.closePath(); x.fill();
    for (const [cx, cy, r] of [[0, -0.5, 0.2], [-0.22, -0.66, 0.16], [0.2, -0.7, 0.18]]) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
  },
  flood(x) { // three waves
    x.lineWidth = 0.15; x.lineCap = 'round';
    for (const y of [-0.42, 0.02, 0.46]) { x.beginPath(); x.moveTo(-0.78, y); x.bezierCurveTo(-0.5, y - 0.3, -0.28, y + 0.3, 0, y); x.bezierCurveTo(0.28, y - 0.3, 0.5, y + 0.3, 0.78, y); x.stroke(); }
  },
  wildfire(x) { // a flame
    x.beginPath(); x.moveTo(0, -0.86); x.bezierCurveTo(0.14, -0.4, 0.66, -0.2, 0.58, 0.3); x.bezierCurveTo(0.52, 0.66, 0.24, 0.84, 0, 0.84); x.bezierCurveTo(-0.3, 0.84, -0.6, 0.62, -0.58, 0.24); x.bezierCurveTo(-0.56, -0.02, -0.38, -0.14, -0.32, -0.36); x.bezierCurveTo(-0.2, -0.2, -0.14, -0.14, -0.1, -0.04); x.bezierCurveTo(-0.14, -0.4, -0.1, -0.62, 0, -0.86); x.fill();
  },
  meteor(x) { // a body and its trail
    x.beginPath(); x.arc(0.3, 0.32, 0.34, 0, 7); x.fill(); x.lineCap = 'round';
    for (const [dx, w] of [[0, 0.16], [0.3, 0.1], [-0.3, 0.1]]) { x.lineWidth = w; x.beginPath(); x.moveTo(0.02 + dx * 0.3, 0.04 - dx * 0.3); x.lineTo(-0.72 + dx, -0.72 - dx * 0.2); x.stroke(); }
  },
  drought(x) { // a sun over cracked ground
    x.beginPath(); x.arc(0, -0.3, 0.26, 0, 7); x.fill(); x.lineWidth = 0.11; x.lineCap = 'round';
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; x.beginPath(); x.moveTo(0.38 * Math.cos(a), -0.3 + 0.38 * Math.sin(a)); x.lineTo(0.54 * Math.cos(a), -0.3 + 0.54 * Math.sin(a)); if (Math.sin(a) < 0.5) x.stroke(); }
    x.beginPath(); x.moveTo(-0.8, 0.44); x.lineTo(0.8, 0.44); x.moveTo(-0.3, 0.44); x.lineTo(-0.44, 0.62); x.lineTo(-0.3, 0.8); x.moveTo(0.26, 0.44); x.lineTo(0.38, 0.6); x.lineTo(0.2, 0.8); x.stroke();
  },
  bombardment(x) { // a burst
    x.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? 0.34 : 0.84; x.lineTo(r * Math.cos(a), r * Math.sin(a)); } x.closePath(); x.fill();
  },
  missile(x) { x.beginPath(); x.moveTo(0.8, 0); x.lineTo(-0.5, -0.42); x.lineTo(-0.24, 0); x.lineTo(-0.5, 0.42); x.closePath(); x.fill(); },
};
const SIGN_COLOUR = { nuclear: '#ffd23c', accident: '#ffd23c', earthquake: '#f2efe6', volcano: '#ff8a3c', flood: '#6cc0ff', wildfire: '#ff9a2e', meteor: '#e9e2d0', drought: '#e8c27a', bombardment: '#ff6a4a', missile: '#f2efe6' };
/** A sign as a ready picture: a dark disc, a thin edge of its colour, the mark in its colour. `shape`: disc or triangle (a warning). */
function signSprite(kind, shape = 'disc') {
  return sprite(`sign:${kind}:${shape}`, 128, (x, s) => {
    const col = SIGN_COLOUR[kind];
    x.translate(s / 2, s / 2); x.scale(s / 2, s / 2);
    x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = 6; x.shadowOffsetY = 1.5;
    x.beginPath();
    if (shape === 'triangle') { x.moveTo(0, -0.9); x.lineTo(0.9, 0.72); x.lineTo(-0.9, 0.72); x.closePath(); } else x.arc(0, 0, 0.86, 0, 7);
    x.fillStyle = 'rgba(18,19,22,0.94)'; x.fill(); x.shadowColor = 'transparent';
    x.lineWidth = 0.07; x.strokeStyle = col; x.stroke();
    x.fillStyle = col; x.strokeStyle = col;
    if (shape === 'triangle') { x.translate(0, 0.16); x.scale(0.5, 0.5); } else x.scale(0.62, 0.62);
    SIGNS[kind](x);
  });
}
const label = (ctx, text, x, y, o = {}) => { ctx.save(); ctx.font = `${o.bold ? '600 ' : ''}${o.size ?? 13}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`; ctx.textAlign = o.align ?? 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(text, x, y); ctx.fillStyle = o.color ?? '#f4f2ea'; ctx.fillText(text, x, y); ctx.restore(); };

// ---- The Symbol look of a strike, by how large it is on the picture and how crowded.
const ktText = (kt) => (kt >= 1000 ? `${+(kt / 1000).toFixed(1)} Mt` : `${Math.round(kt / 10) * 10} kt`);
/** The sign's size on the picture: by the yield's cube root, never smaller than `least`. */
const signSize = (kt, zoomK) => clamp(9 + 5.5 * Math.cbrt(kt / 100), 9, 44) * zoomK;
function drawSymbols(ctx, sc, list, o = {}) {
  // Far out a sign is a point of light; lights add up, so where many fell the map glows. Nearer, the sign itself.
  const dot = DOT(), mode = o.mode ?? 'auto';
  const pts = list.map((s) => { const [x, y] = sc.at(s.lon, s.lat); return { ...s, x, y }; }).filter((p) => p.x > -40 && p.x < W + 40 && p.y > -40 && p.y < H + 40);
  // How crowded: the mean number of strikes in a 40 px cell that holds any.
  const cells = new Map(); for (const p of pts) { const k = `${Math.floor(p.x / 40)},${Math.floor(p.y / 40)}`; cells.set(k, (cells.get(k) ?? 0) + 1); }
  const crowd = pts.length / Math.max(1, cells.size);
  const far = mode === 'far' || (mode === 'auto' && crowd > 2.2);
  ctx.save();
  if (far) {
    ctx.globalCompositeOperation = 'lighter';
    const thin = clamp(3.4 / Math.sqrt(crowd), 0.3, 1);
    for (const p of pts) { const r = (o.dot ?? 1) * (5 + 3.2 * Math.cbrt(p.kt / 100)) * thin; stamp(ctx, dot, p.x, p.y, 2 * r, 0, (o.alpha ?? 0.85) * clamp(0.45 + 0.55 * thin)); }
  } else {
    const sp = signSprite('nuclear');
    // (The halo under the signs still adds up.)
    ctx.globalCompositeOperation = 'lighter';
    for (const p of pts) stamp(ctx, dot, p.x, p.y, 3.2 * signSize(p.kt, o.zoom ?? 1), 0, 0.42);
    ctx.globalCompositeOperation = 'source-over';
    for (const p of pts.sort((a, b) => a.y - b.y)) { const s = signSize(p.kt, o.zoom ?? 1); stamp(ctx, sp, p.x, p.y, s); if (o.names && s > 24) label(ctx, ktText(p.kt), p.x, p.y + s / 2 + 9, { size: 12 }); }
  }
  ctx.restore();
  return { drawn: pts.length, far, crowd };
}

// ---- The Realistic look of a strike: seen from above, in seconds on the screen.
/** The cloud's top from above: a cauliflower of lit lumps, a thinner skirt round it. Eight of them; each strike takes one by lot and turns it. */
function cloudSprite(v) {
  return sprite('cloud:' + v, 224, (x, s) => {
    // Its height at every point: an uneven outline (stretched and lobed by lot), billows on it; lit from the north-west.
    const hgt = new Float32Array(s * s), st = 0.75 + 0.5 * hash(v * 5 + 1), ang = 7 * hash(v * 5 + 2), ca = Math.cos(ang), sa = Math.sin(ang);
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      const ux = (i - s / 2) / (s / 2), uy = (j - s / 2) / (s / 2), dx = (ux * ca + uy * sa) * st, dy = (-ux * sa + uy * ca) / st, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      const edge = 0.5 + 0.2 * (fbm(3 + 1.3 * Math.cos(a), 3 + 1.3 * Math.sin(a), 300 + v, 3) - 0.5) * 2, core = smooth((edge - d) / 0.3);
      hgt[j * s + i] = core * (0.55 + 0.6 * fbm(i / 36, j / 36, 400 + v, 3) + 0.12 * fbm(i / 11, j / 11, 450 + v, 2)) + 0.3 * core * core;
    }
    const im = x.createImageData(s, s);
    for (let j = 1; j < s - 1; j++) for (let i = 1; i < s - 1; i++) {
      const h = hgt[j * s + i], al = smooth((h - 0.2) / 0.16);
      const lit = clamp(0.7 + 3.2 * (h - hgt[(j + 2 < s ? j + 2 : j) * s + Math.min(s - 1, i + 2)]) + 0.25 * h), k = 4 * (j * s + i);
      // the skirt: a thin, uneven veil round the cap
      const ux = (i - s / 2) / (s / 2), uy = (j - s / 2) / (s / 2), d = Math.hypot(ux, uy), veil = 0.3 * smooth((0.95 - d) / 0.3) * smooth((d - 0.2) / 0.3) * (0.4 + 0.9 * fbm(i / 40, j / 40, 500 + v, 3));
      const A = al + (1 - al) * veil;
      im.data[k] = lerp(lerp(128, 255, lit), 214, (1 - al) * veil / Math.max(A, 1e-3)); im.data[k + 1] = lerp(lerp(116, 252, lit), 204, (1 - al) * veil / Math.max(A, 1e-3)); im.data[k + 2] = lerp(lerp(110, 246, lit), 190, (1 - al) * veil / Math.max(A, 1e-3)); im.data[k + 3] = 255 * clamp(A);
    }
    x.putImageData(im, 0, 0);
  });
}
/** The ground after: a dark burn with an uneven edge. Four of them. */
function scorchSprite(v) {
  return sprite('scorch:' + v, 128, (x, s) => {
    const im = x.createImageData(s, s);
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      const dx = (i - s / 2) / (s / 2), dy = (j - s / 2) / (s / 2), d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      const edge = 0.62 + 0.22 * (fbm(2 + 1.6 * Math.cos(a), 2 + 1.6 * Math.sin(a), 50 + v) - 0.5) * 2, t = clamp((edge - d) / 0.32);
      const al = smooth(t) * (0.62 + 0.38 * fbm(i / 12, j / 12, 70 + v)) * (0.75 + 0.25 * smooth((0.5 - d) / 0.5));
      im.data[4 * (j * s + i)] = 20; im.data[4 * (j * s + i) + 1] = 16; im.data[4 * (j * s + i) + 2] = 14; im.data[4 * (j * s + i) + 3] = 255 * clamp(al);
    }
    x.putImageData(im, 0, 0);
  });
}
/**
 * One strike at `sec` seconds on the screen since it struck (the film's own clock: a frame is the same whenever made).
 * `R`: the radius of its fireball's glow on the picture (px) at its largest; everything else follows from it.
 * The stages: flash 0 to 0.5 s; fireball to 3 s; the shock wave's ring to 4 s; the cloud from 1.5 s, full at 6 s,
 * thinning from 14 s; the burnt ground and its embers stay. `o`: what is shown.
 */
function drawStrike(ctx, x, y, R, sec, seed, o = {}) {
  if (sec < 0) return;
  const h = (k) => hash(seed * 31 + k), turn = h(1) * 7, v = Math.floor(h(2) * 8), scale = lerp(0.88, 1.14, h(3)), pace = lerp(0.85, 1.18, h(4));
  const t = sec * pace; R *= scale;
  const small = R < 5; // far out: only light and the burn
  ctx.save();
  // the burnt ground (stays): out to where most houses fell, its edge uneven, each turned its own way
  if (o.scorch !== false && t > 0.6) stamp(ctx, scorchSprite(v % 4), x, y, 2 * (small ? Math.max(1.6, 2.4 * R) : Math.max(3.2, 5.2 * R)), turn, clamp((t - 0.6) / 2.4) * (small ? 0.7 : 0.92));
  // fires in the ruins, for a while: small points, each strike its own scatter; far out one faint glow
  if (o.fires !== false && t > 1.2 && t < 70) {
    const on = clamp((t - 1.2) / 2) * clamp((70 - t) / 40);
    ctx.globalCompositeOperation = 'lighter';
    if (small) stamp(ctx, EMBER(), x, y, 2 * Math.max(2.4, 2 * R), 0, 0.6 * on);
    else { const r = rng(seed), n = 10 + Math.floor(14 * h(7)); for (let i = 0; i < n; i++) { const a = r() * 7, d = Math.sqrt(r()) * 3.6 * R; stamp(ctx, EMBER(), x + d * Math.cos(a), y + d * Math.sin(a), Math.max(2.5, lerp(0.3, 0.8, r()) * R), 0, on * lerp(0.5, 1, r())); } }
    ctx.globalCompositeOperation = 'source-over';
  }
  // the shock wave: a thin pale ring running out, gone by 4 s
  if (o.shock !== false && t > 0.3 && t < 4 && !small) { const f = (t - 0.3) / 3.7, rr = lerp(1.2 * R, 14 * R, Math.sqrt(f)); ctx.strokeStyle = `rgba(255,255,255,${0.75 * (1 - f) ** 1.5})`; ctx.lineWidth = Math.max(1.2, 0.22 * R * (1 - 0.5 * f)); ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.stroke(); ctx.strokeStyle = `rgba(255,255,255,${0.16 * (1 - f)})`; ctx.lineWidth = Math.max(3, 1.1 * R); ctx.beginPath(); ctx.arc(x, y, rr - 0.6 * R, 0, 7); ctx.stroke(); }
  // the cloud from above, with its shadow to the south-east; it drifts a little and thins
  if (o.cloud !== false && t > 1.5 && !small) {
    const grow = smooth((t - 1.5) / 4.5), fade = 1 - smooth((t - 14) / 16), cr = lerp(1.1 * R, lerp(4.2, 6.2, h(8)) * R, grow), dx = 0.25 * R * Math.max(0, t - 6) * Math.cos(o.wind ?? 0.3), dy = -0.25 * R * Math.max(0, t - 6) * Math.sin(o.wind ?? 0.3);
    if (fade > 0.01) {
      // (its tone by lot, white to pale dust; stretched a little along the wind, each its own amount)
      const tone = h(9), wa = o.wind ?? 0.3, st = 1 + 0.45 * h(10) * clamp((t - 4) / 8);
      const put = (px, py, alpha, filter) => { ctx.save(); ctx.globalAlpha = alpha; ctx.filter = filter; ctx.translate(px, py); ctx.rotate(-wa); ctx.scale(st, 1 / Math.sqrt(st)); ctx.rotate(wa + turn); ctx.drawImage(cloudSprite(v), -cr, -cr, 2 * cr, 2 * cr); ctx.restore(); };
      put(x + dx + 0.55 * cr, y + dy + 0.55 * cr, 0.4 * fade * grow, `brightness(0) blur(${Math.max(1, 0.3 * R)}px)`);
      put(x + dx, y + dy, fade * clamp(grow * 1.6), `sepia(${(0.55 * tone).toFixed(2)}) brightness(${(1.02 - 0.16 * tone).toFixed(2)})`);
    }
  }
  // the fireball: white, then yellow, orange, dark red; gone by 3 s
  ctx.globalCompositeOperation = 'lighter';
  if (t < 3.2) { const f = t / 3.2, fr = Math.max(2.2, R * lerp(0.5, 1.25, Math.sqrt(f))); stamp(ctx, FIRE(), x, y, 2.6 * fr, 0, (1 - f) ** 0.8); }
  // the flash: half a second of white over everything near
  if (t < 0.5) { const f = t / 0.5; stamp(ctx, FLASH(), x, y, 2 * Math.max(7, lerp(6 * R, 15 * R, f)), 0, (1 - f) ** 1.3); }
  ctx.restore();
}
/** One smoke picture for all the strikes: each adds a soft trail downwind into a small picture, which is blurred and laid over once. */
function drawPall(ctx, pts, hoursNow, o = {}) {
  const k = 4, c = canvasOf(W / k, H / k), x = c.getContext('2d'), wind = o.wind ?? -0.25, len = o.len ?? 60, wide = o.wide ?? 16;
  const puff = glowSprite('puff', [[0, 'rgba(172,162,150,0.5)'], [0.5, 'rgba(160,150,140,0.22)'], [1, 'rgba(150,140,132,0)']]);
  for (const p of pts) {
    const age = hoursNow - p.hours; if (age <= 0.02) continue;
    const g = clamp(age / 3), L = len * g * (0.7 + 0.6 * hash(p.seed + 5)) * Math.cbrt(p.kt / 300), a = wind + 0.5 * (hash(p.seed + 6) - 0.5);
    for (let i = 0; i < 5; i++) { const f = i / 4, px = p.x + f * L * Math.cos(a), py = p.y + f * L * Math.sin(a), s = wide * (0.6 + 1.1 * f) * (0.8 + 0.4 * hash(p.seed + 9 + i)); x.globalAlpha = (o.alpha ?? 0.5) * (1 - 0.6 * f) * g; x.drawImage(puff, (px - s) / k, (py - s) / k, 2 * s / k, 2 * s / k); }
  }
  // (Streaky, not an even veil: thinned by a slow noise that drifts with it.)
  if (o.streaks !== false) { x.globalCompositeOperation = 'destination-in'; x.globalAlpha = 1; x.drawImage(streaks(), 0, 0, W / k, H / k); }
  ctx.save(); ctx.filter = `blur(${o.blur ?? 5}px)`; ctx.globalAlpha = o.over ?? 0.9; ctx.drawImage(c, 0, 0, W, H); ctx.restore();
}
let STREAKS = null;
function streaks() {
  if (STREAKS) return STREAKS;
  const w = 240, h = 140, c = canvasOf(w, h), x = c.getContext('2d'), im = x.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const n = fbm(i / 26 + j / 60, j / 11, 91, 4); im.data[4 * (j * w + i) + 3] = 255 * clamp(0.08 + smooth((n - 0.36) / 0.3)); }
  x.putImageData(im, 0, 0); return (STREAKS = c);
}
/** Far out, the burnt ground of all the strikes as one picture: each adds a little dark, so where many fell the land is charred. */
function drawCharred(ctx, pts, hoursNow, o = {}) {
  const k = 3, c = canvasOf(Math.ceil(W / k), Math.ceil(H / k)), x = c.getContext('2d'), sp = glowSprite('char', [[0, 'rgba(22,17,14,0.55)'], [0.5, 'rgba(22,17,14,0.25)'], [1, 'rgba(22,17,14,0)']]);
  for (const p of pts) { if (hoursNow - p.hours <= 0.1) continue; const s = (o.size ?? 7) * (0.7 + 0.6 * hash(p.seed + 21)) * Math.cbrt(p.kt / 300); x.drawImage(sp, (p.x - s) / k, (p.y - s) / k, 2 * s / k, 2 * s / k); }
  ctx.save(); ctx.filter = 'blur(1.5px)'; ctx.globalAlpha = o.alpha ?? 0.85; ctx.drawImage(c, 0, 0, c.width * k, c.height * k); ctx.restore();
}

// ---- The captions on a design: a title bar that says plainly it is a design.
function title(ctx, text, sub) {
  ctx.save(); ctx.fillStyle = 'rgba(16,17,20,0.86)'; ctx.fillRect(0, 0, W, sub ? 62 : 40);
  ctx.font = '600 19px "Segoe UI", Arial, sans-serif'; ctx.fillStyle = '#f2f0ea'; ctx.textBaseline = 'middle'; ctx.fillText(text, 16, 21);
  ctx.font = '600 13px "Segoe UI", Arial, sans-serif'; ctx.fillStyle = '#ffd23c'; ctx.textAlign = 'right'; ctx.fillText('DESIGN, not the app', W - 16, 21);
  if (sub) { ctx.textAlign = 'left'; ctx.font = '14px "Segoe UI", Arial, sans-serif'; ctx.fillStyle = '#c9c6bd'; ctx.fillText(sub, 16, 47); }
  ctx.restore();
}
const tag = (ctx, text, x, y) => { ctx.save(); ctx.font = '600 14px "Segoe UI", Arial, sans-serif'; const w = ctx.measureText(text).width + 16; ctx.fillStyle = 'rgba(16,17,20,0.82)'; ctx.fillRect(x, y, w, 26); ctx.fillStyle = '#f2f0ea'; ctx.textBaseline = 'middle'; ctx.fillText(text, x + 8, y + 13.5); ctx.restore(); };

const SCENES = {};
window.SCENES = SCENES; window.kit = { W, H, scene, landOf, maskCanvas, war, drawSymbols, drawStrike, drawPall, drawCharred, signSprite, stamp, label, title, tag, canvasOf, hash, rng, fbm, noise2, lerp, clamp, smooth, SIGN_COLOUR, ktText, signSize, DOT, FIRE, EMBER, FLASH, glowSprite, cloudSprite, scorchSprite, loadImage, setSea: (f) => { SEA = f; } };
window.drawScene = async (name, clean) => {
  const c = canvasOf(W, H), ctx = c.getContext('2d');
  const t0 = performance.now(), note = await SCENES[name](ctx, !!clean);
  return { png: c.toDataURL('image/png').split(',')[1], ms: Math.round(performance.now() - t0), note: note ?? null };
};
