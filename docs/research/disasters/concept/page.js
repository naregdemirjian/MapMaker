// Concept pictures of the disasters overhaul, drawn over the app's own pictures (mock-ups, not the app).
const W = 1916, H = 1118, rad = Math.PI / 180;
let info = null;
const SC = {
  nevada100: [-116.05, 37.1], nevada400: [-115.2, 37.4], chern300: [30.1, 51.6], europe: [17, 53], fault: [-120.2, 35.9],
  pacific: [-150, 40], australia: [131, -24], iberia: [-6, 39.5],
};
function geo(scene) {
  const [lon0, lat0] = SC[scene], I = info[scene];
  const pxPerDeg = I.pxPerKm * 111.32 * Math.cos(lat0 * rad);
  const [cx, cy] = I.centre;
  return {
    pxPerDeg,
    px: (lon, lat) => [cx + (lon - lon0) * pxPerDeg, cy - (lat - lat0) * pxPerDeg],
    kx: (lat) => pxPerDeg / (111.32 * Math.cos(lat * rad)), // px per km east-west at a latitude
    ky: pxPerDeg / 111.32, // px per km north-south
    lonlat: (x, y) => [lon0 + (x - cx) / pxPerDeg, lat0 - (y - cy) / pxPerDeg],
  };
}

// Noise.
function hash(x, y, s) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b9);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s, oct = 5) {
  let f = 0, amp = 0.5, fr = 1, norm = 0;
  for (let i = 0; i < oct; i++) { f += amp * vnoise(x * fr + i * 17.3, y * fr - i * 9.1, s + i * 101); norm += amp; fr *= 2.07; amp *= 0.5; }
  return f / norm;
}
function wfbm(x, y, s, k = 1.8, oct = 5) {
  const qx = fbm(x + 1.7, y + 9.2, s + 3, 4), qy = fbm(x + 8.3, y + 2.8, s + 7, 4);
  return fbm(x + k * qx, y + k * qy, s, oct);
}
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (e0, e1, v) => { const t = clamp((v - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
function rnd(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

// Pictures.
const cache = {};
function loadImage(src) {
  return cache[src] ?? (cache[src] = new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; }));
}
async function base(name) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(await loadImage(`${name}.png`), 0, 0);
  return { c, ctx };
}
async function waterMask(scene) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(await loadImage(`${scene}-plain.png`), 0, 0);
  const d = x.getImageData(0, 0, W, H).data;
  let m = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) m[i] = d[i * 4 + 2] - d[i * 4] > 25 ? 1 : 0;
  m = boxBlur(m, 3); for (let i = 0; i < m.length; i++) m[i] = m[i] > 0.5 ? 1 : 0;
  return boxBlur(m, 1);
}
function boxBlur(src, r) {
  const tmp = new Float32Array(W * H), out = new Float32Array(W * H), n = 2 * r + 1;
  for (let y = 0; y < H; y++) {
    let s = 0; for (let x = -r; x <= r; x++) s += src[y * W + clamp(x, 0, W - 1)];
    for (let x = 0; x < W; x++) { tmp[y * W + x] = s / n; s += src[y * W + Math.min(W - 1, x + r + 1)] - src[y * W + Math.max(0, x - r)]; }
  }
  for (let x = 0; x < W; x++) {
    let s = 0; for (let y = -r; y <= r; y++) s += tmp[clamp(y, 0, H - 1) * W + x];
    for (let y = 0; y < H; y++) { out[y * W + x] = s / n; s += tmp[Math.min(H - 1, y + r + 1) * W + x] - tmp[Math.max(0, y - r) * W + x]; }
  }
  return out;
}
function rampAt(r, v) {
  if (v <= r[0][0]) return [r[0][1], r[0][2], r[0][3], r[0][4]];
  for (let i = 1; i < r.length; i++) if (v <= r[i][0]) {
    const a = r[i - 1], b = r[i], u = (v - a[0]) / (b[0] - a[0]);
    return [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, a[3] + (b[3] - a[3]) * u, a[4] + (b[4] - a[4]) * u];
  }
  const z = r[r.length - 1]; return [z[1], z[2], z[3], z[4]];
}
/** A field over the picture: worked out every `step` px, smoothly between, coloured by its ramp; `mask` scales its opacity. */
function field(ctx, fn, ramp, { step = 2, mask = null, box = [0, 0, W, H], mode = 'over', alpha = 1 } = {}) {
  const x0 = Math.max(0, Math.floor(box[0])), y0 = Math.max(0, Math.floor(box[1])), x1 = Math.min(W, Math.ceil(box[2])), y1 = Math.min(H, Math.ceil(box[3]));
  if (x1 <= x0 || y1 <= y0) return;
  const gw = Math.ceil((x1 - x0) / step) + 2, gh = Math.ceil((y1 - y0) / step) + 2, g = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) g[j * gw + i] = fn(x0 + i * step, y0 + j * step);
  const img = ctx.getImageData(x0, y0, x1 - x0, y1 - y0), d = img.data, iw = x1 - x0;
  for (let y = y0; y < y1; y++) {
    const fy = (y - y0) / step, j = Math.floor(fy), ty = fy - j;
    for (let x = x0; x < x1; x++) {
      const fx = (x - x0) / step, i = Math.floor(fx), tx = fx - i, k = j * gw + i;
      const v = (g[k] * (1 - tx) + g[k + 1] * tx) * (1 - ty) + (g[k + gw] * (1 - tx) + g[k + gw + 1] * tx) * ty;
      if (!(v > 0)) continue;
      const c = rampAt(ramp, v), a = c[3] * alpha * (mask ? mask[y * W + x] : 1);
      if (a <= 0.002) continue;
      const o = ((y - y0) * iw + (x - x0)) * 4;
      if (mode === 'screen') for (let q = 0; q < 3; q++) d[o + q] = 255 - (255 - d[o + q]) * (1 - (a * c[q]) / 255);
      else for (let q = 0; q < 3; q++) d[o + q] += (c[q] - d[o + q]) * a;
    }
  }
  ctx.putImageData(img, x0, y0);
}
let CLEAN = false;
function label(ctx, text, x, y, { size = 24, weight = 600, color = '#fff', halo = 'rgba(0,0,0,0.8)', align = 'left' } = {}) {
  if (CLEAN) return;
  ctx.save(); ctx.font = `${weight} ${size}px "Segoe UI", Inter, "Helvetica Neue", Arial, sans-serif`; ctx.textAlign = align; ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size / 4); ctx.strokeStyle = halo; ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y); ctx.restore();
}
function leader(ctx, x0, y0, x1, y1, color = 'rgba(255,255,255,0.9)') {
  if (CLEAN) return;
  ctx.save(); ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke(); ctx.beginPath(); ctx.arc(x0, y0, 4, 0, 7); ctx.fillStyle = color; ctx.fill(); ctx.restore();
}
/** An ellipse on the ground (a circle of `rKm`) at a latitude. */
function groundPath(ctx, g, x, y, lat, rKm) { ctx.beginPath(); ctx.ellipse(x, y, rKm * g.kx(lat), rKm * g.ky, 0, 0, 2 * Math.PI); }
/** Distance (px) from a point to a polyline of [x, y, ...] vertices, and the index (fractional) along it. */
function toLine(pts, x, y) {
  let best = Infinity, at = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const t = L > 0 ? clamp(((x - ax) * dx + (y - ay) * dy) / L) : 0, ex = ax + t * dx - x, ey = ay + t * dy - y, d = ex * ex + ey * ey;
    if (d < best) { best = d; at = i + t; }
  }
  return [Math.sqrt(best), at];
}
function trefoil(ctx, x, y, r) {
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = '#ffd400'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#111'; ctx.stroke();
  ctx.fillStyle = '#111';
  for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + k * 2 * Math.PI / 3; ctx.beginPath(); ctx.arc(0, 0, 0.82 * r, a - Math.PI / 6, a + Math.PI / 6); ctx.arc(0, 0, 0.27 * r, a + Math.PI / 6, a - Math.PI / 6, true); ctx.closePath(); ctx.fill(); }
  ctx.beginPath(); ctx.arc(0, 0, 0.17 * r, 0, 7); ctx.fill(); ctx.restore();
}
function legend(ctx, rows) {
  const x = W - 640, y = H - 70 - rows.length * 46;
  ctx.save(); ctx.fillStyle = 'rgba(10,14,20,0.78)'; ctx.fillRect(x - 24, y - 44, 640, rows.length * 46 + 40); ctx.restore();
  rows.forEach(([text, col], i) => {
    ctx.fillStyle = `rgba(${col},0.35)`; ctx.strokeStyle = `rgb(${col})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x + 12, y + i * 46 - 8, 13, 0, 7); ctx.fill(); ctx.stroke();
    label(ctx, text, x + 40, y + i * 46, { size: 24, weight: 500, halo: 'rgba(0,0,0,0)' });
  });
}
function title(ctx, text, sub) {
  if (CLEAN) return;
  ctx.save(); ctx.fillStyle = 'rgba(10,14,20,0.72)'; ctx.font = '600 34px "Segoe UI", Inter, Arial, sans-serif';
  const w = Math.max(ctx.measureText(text).width, sub ? (ctx.font = '400 24px "Segoe UI", Inter, Arial, sans-serif', ctx.measureText(sub).width) : 0);
  ctx.fillRect(24, 22, w + 40, sub ? 96 : 62); ctx.restore();
  label(ctx, text, 44, 66, { size: 34, halo: 'rgba(0,0,0,0)' });
  if (sub) label(ctx, sub, 44, 102, { size: 24, weight: 400, color: '#d6dde4', halo: 'rgba(0,0,0,0)' });
}

const RADIATION = [[0, 250, 230, 60, 0], [0.04, 250, 230, 60, 0.3], [0.2, 250, 170, 40, 0.5], [0.5, 230, 70, 35, 0.66], [0.8, 180, 25, 70, 0.74], [1.2, 110, 20, 120, 0.8]];
const DROUGHT = [[0, 210, 180, 110, 0], [0.05, 215, 185, 115, 0.3], [0.5, 200, 160, 90, 0.55], [1, 170, 120, 60, 0.75]];
const DAMAGE = [[0, 120, 90, 60, 0], [0.05, 140, 100, 60, 0.35], [0.5, 80, 55, 35, 0.65], [1, 25, 20, 18, 0.85]];
const SMOKE = [[0, 200, 200, 200, 0], [0.05, 200, 200, 200, 0.22], [0.4, 150, 148, 145, 0.45], [1, 70, 68, 66, 0.7]];

// A strike at the old Nevada test site, 1 megaton.
const GZ = [-116.05, 37.1];
const S = {};

S.flash = async () => {
  const { c, ctx } = await base('nevada100-terrain'), g = geo('nevada100'), [x, y] = g.px(...GZ);
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = 'rgba(255,244,228,0.5)'; ctx.fillRect(0, 0, W, H);
  const gr = ctx.createRadialGradient(x, y, 0, x, y, 1000);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.05, 'rgba(255,255,252,1)'); gr.addColorStop(0.16, 'rgba(255,242,215,0.9)');
  gr.addColorStop(0.45, 'rgba(255,214,170,0.45)'); gr.addColorStop(1, 'rgba(255,200,150,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  title(ctx, 'The flash', 'The first second: the land lit white for many kilometres');
  return c;
};

/** The ground zero's glow and fireball (screen), with a glow `glow` px wide. */
function fireball(ctx, x, y, r, glow) {
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  let gr = ctx.createRadialGradient(x, y, 0, x, y, glow);
  gr.addColorStop(0, 'rgba(255,190,90,0.85)'); gr.addColorStop(0.3, 'rgba(255,130,50,0.45)'); gr.addColorStop(1, 'rgba(255,90,30,0)');
  ctx.fillStyle = gr; ctx.fillRect(x - glow, y - glow, 2 * glow, 2 * glow);
  ctx.globalCompositeOperation = 'source-over';
  gr = ctx.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, 'rgba(255,255,245,1)'); gr.addColorStop(0.35, 'rgba(255,240,170,1)'); gr.addColorStop(0.7, 'rgba(255,160,60,0.95)'); gr.addColorStop(1, 'rgba(220,70,25,0)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.restore();
}

S.shock = async () => {
  const { c, ctx } = await base('nevada100-terrain'), g = geo('nevada100'), [x, y] = g.px(...GZ), lat = GZ[1];
  const kx = g.kx(lat), cy = g.ky / kx, R = 8 * kx;
  // Dust raised behind the front, and the band of squeezed air just behind it.
  field(ctx, (px, py) => {
    const r = Math.hypot(px - x, (py - y) / cy) / R;
    if (r > 1.06) return 0;
    const band = Math.exp(-(((r - 0.965) / 0.035) ** 2)), dust = 0.5 * smooth(0.3, 0.92, r) * smooth(1.0, 0.93, r);
    const n = fbm(px / 22, py / 22, 11);
    return (0.8 * band + dust * clamp(0.2 + 1.8 * (n - 0.35)));
  }, [[0, 170, 140, 110, 0], [0.3, 175, 150, 120, 0.4], [0.7, 225, 212, 190, 0.6], [1, 250, 246, 238, 0.8]], { box: [x - R * 1.1, y - R * cy * 1.1, x + R * 1.1, y + R * cy * 1.1] });
  // Fires lit by the heat.
  const r0 = rnd(77);
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 70; i++) {
    const a = r0() * 2 * Math.PI, d = (3 + 8.5 * Math.sqrt(r0())) * kx, sx = x + d * Math.cos(a), sy = y + d * Math.sin(a) * cy, s = 1 + 2.2 * r0();
    const gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, s * 2.5); gr.addColorStop(0, 'rgba(255,190,90,0.8)'); gr.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = gr; ctx.fillRect(sx - s * 2.5, sy - s * 2.5, s * 5, s * 5);
  }
  ctx.restore();
  // The front itself: a bright ring.
  ctx.save(); ctx.translate(x, y); ctx.scale(1, cy);
  ctx.shadowColor = 'rgba(255,255,255,1)'; ctx.shadowBlur = 22; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, 2 * Math.PI); ctx.stroke(); ctx.restore();
  fireball(ctx, x, y, 1.15 * kx, 9 * kx);
  leader(ctx, x + R * Math.cos(-0.5), y + R * Math.sin(-0.5) * cy, x + R + 110, y - 190);
  label(ctx, 'Shock wave, moving out', x + R + 118, y - 182);
  leader(ctx, x - 6, y + 14, x - 260, y + 250);
  label(ctx, 'Fireball', x - 268, y + 280, { align: 'center' });
  title(ctx, 'Fireball and shock wave', 'After 20 seconds: the ring is 8 km out and still spreading');
  return c;
};

/** The mushroom cloud's cap seen from above (its alpha also returned, for its shadow). */
function cap(ctx, cx0, cy0, Rx, Ry, seed) {
  const x0 = Math.floor(cx0 - 1.3 * Rx), y0 = Math.floor(cy0 - 1.3 * Ry), w = Math.ceil(2.6 * Rx), h = Math.ceil(2.6 * Ry);
  const hgt = new Float32Array(w * h), al = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const px = x0 + i, py = y0 + j, u = (px - cx0) / Rx, v = (py - cy0) / Ry, rho = Math.hypot(u, v), th = Math.atan2(v, u);
    const edge = 1 + 0.16 * (fbm(2.2 * Math.cos(th) + 7, 2.2 * Math.sin(th) + 7, seed) - 0.5) * 2 + 0.05 * (fbm(6 * Math.cos(th) + 3, 6 * Math.sin(th) + 3, seed + 9) - 0.5) * 2;
    const rn = rho / edge;
    al[j * w + i] = smooth(1.0, 0.93, rn) * 0.98 + smooth(1.28, 1.0, rn) * 0.22 * fbm(px / 14, py / 14, seed + 2);
    hgt[j * w + i] = Math.sqrt(Math.max(0, 1 - rn * rn)) * 0.9 + 0.45 * wfbm(px / 70, py / 70, seed + 4, 1.2) + 0.05 * fbm(px / 14, py / 14, seed + 6, 3);
  }
  const img = ctx.getImageData(x0, y0, w, h), d = img.data, L = [-0.55, -0.55, 0.63];
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    const k = j * w + i, a = al[k];
    if (a <= 0.002) continue;
    const gx = (hgt[k + 1] - hgt[k - 1]) * 32, gy = (hgt[k + w] - hgt[k - w]) * 32, nl = Math.hypot(gx, gy, 1);
    const shade = clamp((-gx * L[0] - gy * L[1] + L[2]) / nl);
    const u = (x0 + i - cx0) / Rx, v = (y0 + j - cy0) / Ry, core = clamp(1 - Math.hypot(u, v)) ** 2;
    let r = 128 + (244 - 128) * shade, gg = 122 + (238 - 122) * shade, b = 120 + (230 - 120) * shade;
    r += (190 - r) * 0.35 * core; gg += (128 - gg) * 0.35 * core; b += (98 - b) * 0.35 * core;
    const o = k * 4; d[o] += (r - d[o]) * a; d[o + 1] += (gg - d[o + 1]) * a; d[o + 2] += (b - d[o + 2]) * a;
  }
  ctx.putImageData(img, x0, y0);
  return { x0, y0, w, h, al };
}

S.cloud = async () => {
  const { c, ctx } = await base('nevada100-terrain'), g = geo('nevada100'), [x, y] = g.px(...GZ), lat = GZ[1];
  const kx = g.kx(lat), cy = g.ky / kx;
  // Burnt ground and fires round ground zero.
  field(ctx, (px, py) => {
    const r = Math.hypot(px - x, (py - y) / cy) / kx;
    return smooth(12.5, 7, r + 4 * (fbm(px / 30, py / 30, 5) - 0.5)) * clamp(0.3 + 1.2 * fbm(px / 12, py / 12, 6));
  }, DAMAGE, { box: [x - 14 * kx, y - 14 * kx * cy, x + 14 * kx, y + 14 * kx * cy] });
  const r0 = rnd(5);
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 60; i++) {
    const a = r0() * 2 * Math.PI, d = (7 + 5.5 * r0()) * kx, sx = x + d * Math.cos(a), sy = y + d * Math.sin(a) * cy, s = 1.5 + 3 * r0();
    const gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, s * 2.2); gr.addColorStop(0, 'rgba(255,170,60,0.85)'); gr.addColorStop(1, 'rgba(255,60,10,0)');
    ctx.fillStyle = gr; ctx.fillRect(sx - s * 2.2, sy - s * 2.2, s * 4.4, s * 4.4);
  }
  ctx.restore();
  // The cap, drifted a little downwind; first its shadow.
  const cx0 = x + 2.4 * kx * Math.sin(70 * rad), cy0 = y - 2.4 * kx * Math.cos(70 * rad) * cy, Rx = 10.5 * kx, Ry = 10.5 * kx * cy;
  const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H; const tc = tmp.getContext('2d', { willReadFrequently: true });
  const al = cap(tc, cx0, cy0, Rx, Ry, 31);
  const sh = document.createElement('canvas'); sh.width = W; sh.height = H; const sc = sh.getContext('2d');
  const simg = sc.createImageData(al.w, al.h);
  for (let k = 0; k < al.al.length; k++) { simg.data[k * 4 + 3] = 255 * clamp(al.al[k]); }
  sc.putImageData(simg, al.x0 + 150, al.y0 + 118);
  ctx.save(); ctx.filter = 'blur(10px)'; ctx.globalAlpha = 0.45; ctx.drawImage(sh, 0, 0); ctx.restore();
  cap(ctx, cx0, cy0, Rx, Ry, 31);
  leader(ctx, cx0 + 0.6 * Rx, cy0 - 0.75 * Ry, cx0 + Rx + 150, cy0 - Ry - 60);
  label(ctx, 'The mushroom cloud, from above', cx0 + Rx + 158, cy0 - Ry - 52);
  leader(ctx, cx0 + 1.0 * Rx + 150, cy0 + 0.55 * Ry + 118, cx0 + Rx + 260, cy0 + Ry + 190);
  label(ctx, 'Its shadow', cx0 + Rx + 268, cy0 + Ry + 198);
  title(ctx, 'The mushroom cloud', 'After 10 minutes: 20 km across, drifting with the wind; fires below');
  return c;
};

/** A bending path from a place: [x, y, km along] every `stepKm`, heading from `h0` turning by `turn` degrees a km. */
function bendingPath(g, x, y, lat, h0, turn, lengthKm, stepKm = 4, wobble = 0, seed = 1) {
  const out = [[x, y, 0]], kx = g.kx(lat), ky = g.ky;
  let px = x, py = y, hd = h0;
  for (let s = stepKm; s <= lengthKm; s += stepKm) {
    hd += turn * stepKm + wobble * (fbm(s / 60, 0.5, seed) - 0.5) * stepKm;
    px += stepKm * Math.sin(hd * rad) * kx; py -= stepKm * Math.cos(hd * rad) * ky;
    out.push([px, py, s]);
  }
  return out;
}

/** Fallout along a path: strongest near its start, widening, uneven, with spots where rain brought it down. */
function falloutValue(path, kmPerPx, px, py, seed, { w0 = 6, wk = 0.1, fall = 70, spots = [] } = {}) {
  const [dpx, at] = toLine(path, px, py), i = Math.floor(at), s = path[Math.min(path.length - 1, i)][2] + (at - i) * (path[1][2] - path[0][2]);
  const c = dpx * kmPerPx, w = w0 + wk * s;
  let v = Math.exp(-((c / w) ** 2)) / (1 + s / fall);
  const n = wfbm(px / 55, py / 55, seed), n2 = fbm(px / 14, py / 14, seed + 1);
  v *= clamp(0.1 + 2.2 * (n - 0.38)) * (0.75 + 0.5 * n2);
  for (const [sx, sy, sr, sa] of spots) v += sa * Math.exp(-(((px - sx) ** 2 + (py - sy) ** 2) / (sr * sr))) * (0.6 + 0.8 * n2);
  return v * 1.15;
}

S.aftermath = async () => {
  const { c, ctx } = await base('nevada400-terrain'), g = geo('nevada400'), [x, y] = g.px(...GZ), lat = GZ[1];
  const kx = g.kx(lat), cy = g.ky / kx;
  // Fallout: bends as the wind turns; spots where it rained.
  const path = bendingPath(g, x, y, lat, 58, 0.12, 330, 4, 0.6, 3);
  const pick = (s) => path[Math.round(s / 4)];
  const spots = [[...pick(52).slice(0, 2), 9 * kx, 0.55], [pick(130)[0] + 4 * kx, pick(130)[1] - 6 * kx, 13 * kx, 0.45], [pick(215)[0] - 3 * kx, pick(215)[1] + 8 * kx, 11 * kx, 0.35]];
  field(ctx, (px, py) => falloutValue(path, 1 / kx, px, py, 41, { spots }), RADIATION, { step: 3 });
  // Smoke from the fires, drifting.
  const smokePath = bendingPath(g, x, y, lat, 100, -0.15, 140, 4);
  field(ctx, (px, py) => { const [d, at] = toLine(smokePath, px, py), s = at * 4, w = (4 + 0.16 * s) * kx; return 0.55 * Math.exp(-((d / w) ** 2)) * smooth(140, 60, s) * clamp(0.3 + 1.6 * (fbm(px / 30, py / 30, 9) - 0.3)); }, SMOKE, { step: 3 });
  // Ruins and burnt ground.
  field(ctx, (px, py) => {
    const r = Math.hypot(px - x, (py - y) / cy) / kx;
    return smooth(11, 6.5, r + 2.5 * (fbm(px / 12, py / 12, 5) - 0.5)) * (0.55 + 0.6 * fbm(px / 5, py / 5, 6)) + smooth(6.5, 3, r) * 0.4;
  }, DAMAGE, { step: 1, box: [x - 14 * kx, y - 14 * kx * cy, x + 14 * kx, y + 14 * kx * cy] });
  const r0 = rnd(8);
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 40; i++) {
    const a = r0() * 2 * Math.PI, d = (5 + 5 * r0()) * kx, sx = x + d * Math.cos(a), sy = y + d * Math.sin(a) * cy, s = 1.5 + 2.5 * r0();
    const gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, s * 2.5); gr.addColorStop(0, 'rgba(255,160,60,0.9)'); gr.addColorStop(1, 'rgba(255,60,10,0)');
    ctx.fillStyle = gr; ctx.fillRect(sx - s * 2.5, sy - s * 2.5, s * 5, s * 5);
  }
  ctx.restore();
  leader(ctx, x - 12, y + 10, x - 190, y + 150); label(ctx, 'Ruins and burnt ground', x - 198, y + 180, { align: 'center' });
  const p1 = pick(150); leader(ctx, p1[0], p1[1] + 14, p1[0] + 40, p1[1] + 230); label(ctx, 'Fallout: uneven, bending as the wind turns', p1[0] - 120, p1[1] + 262);
  const p2 = smokePath[14]; leader(ctx, p2[0], p2[1] + 6, p2[0] + 30, p2[1] + 150); label(ctx, 'Smoke from the fires', p2[0] - 60, p2[1] + 180);
  title(ctx, 'A day later', 'Ruins, smoke and fallout; the fallout lasts for weeks, the ruins for good');
  return c;
};

const RINGS = [
  ['Light damage: windows broken', 16.3, [140, 185, 230]],
  ['Burns', 11.6, [255, 155, 60]],
  ['Most houses fall', 6.1, [170, 170, 170]],
  ['Heavy damage: concrete falls', 2.9, [230, 70, 55]],
  ['Fireball', 1.0, [255, 220, 90]],
];
S.rings = async () => {
  const { c, ctx } = await base('nevada100-terrain'), g = geo('nevada100'), [x, y] = g.px(...GZ), lat = GZ[1], kx = g.kx(lat);
  for (const [, r, col] of RINGS) {
    groundPath(ctx, g, x, y, lat, r); ctx.fillStyle = `rgba(${col},0.2)`; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = `rgba(${col},0.95)`; ctx.stroke();
  }
  legend(ctx, RINGS.map(([name, r, col]) => [`${name}: ${r < 2 ? r.toFixed(1) : Math.round(r)} km`, col]));
  title(ctx, 'Or as a map: rings', '1 megaton in the air; each ring what happens inside it (rough sizes)');
  return c;
};

S.compare = async () => {
  const { c, ctx } = await base('nevada400-terrain'), g = geo('nevada400'), [x, y] = g.px(...GZ), lat = GZ[1], kx = g.kx(lat);
  const list = [['50 megatons, the largest ever tested', 60, [230, 70, 55]], ['1 megaton', 16.3, [255, 155, 60]], ['15 kilotons, like Hiroshima', 4.0, [255, 220, 90]]];
  for (const [, r, col] of list) { groundPath(ctx, g, x, y, lat, r); ctx.fillStyle = `rgba(${col},0.18)`; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = `rgba(${col},0.95)`; ctx.stroke(); }
  legend(ctx, list.map(([name, r, col]) => [`${name}: ${r} km`, col]));
  title(ctx, 'Sizes to choose from', 'How far windows break, for three yields');
  return c;
};

// Radiation, near Chernobyl and over Europe.
const PLANT = [30.1, 51.39];
S.ground = async () => {
  const { c, ctx } = await base('chern300-terrain'), g = geo('chern300'), [x, y] = g.px(...PLANT), lat = PLANT[1], kx = g.kx(lat);
  const traces = [bendingPath(g, x, y, lat, 272, 0.05, 120, 3, 0.8, 2), bendingPath(g, x, y, lat, 4, 0.08, 230, 3, 0.8, 4), bendingPath(g, x, y, lat, 198, 0.12, 80, 3, 0.8, 6)];
  const n = traces[1], spots = [[n[45][0] + 8, n[45][1], 9 * kx, 0.8], [n[62][0] - 20, n[62][1] + 6, 12 * kx, 0.6], [traces[0][25][0], traces[0][25][1] - 10, 7 * kx, 0.5]];
  field(ctx, (px, py) => {
    let v = 0;
    traces.forEach((t, i) => { v = Math.max(v, falloutValue(t, 1 / kx, px, py, 61 + i, { w0: 5, wk: 0.07, fall: [60, 90, 40][i] })); });
    for (const [sx, sy, sr, sa] of spots) v += sa * Math.exp(-(((px - sx) ** 2 + (py - sy) ** 2) / (sr * sr))) * clamp(0.2 + 1.8 * (wfbm(px / 20, py / 20, 71) - 0.3));
    const r = Math.hypot(px - x, (py - y) * kx / g.ky) / kx;
    return v + 1.1 * smooth(14, 3, r + 6 * (fbm(px / 20, py / 20, 72) - 0.5));
  }, RADIATION, { step: 2 });
  trefoil(ctx, x, y, 13);
  title(ctx, 'Radiation on the ground', 'Patchy, in long tongues, strongest where rain brought it down');
  return c;
};

S.zones = async () => {
  const { c, ctx } = await base('chern300-terrain'), g = geo('chern300'), [x, y] = g.px(...PLANT), lat = PLANT[1], kx = g.kx(lat);
  groundPath(ctx, g, x, y, lat, 30); ctx.fillStyle = 'rgba(230,60,40,0.16)'; ctx.fill();
  ctx.lineWidth = 9; ctx.strokeStyle = '#111'; ctx.stroke(); ctx.setLineDash([22, 16]); ctx.lineWidth = 7; ctx.strokeStyle = '#ffd400'; ctx.stroke(); ctx.setLineDash([]);
  groundPath(ctx, g, x, y, lat, 10); ctx.fillStyle = 'rgba(230,40,30,0.28)'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(240,60,40,1)'; ctx.stroke();
  trefoil(ctx, x, y, 22);
  leader(ctx, x + 30 * kx * Math.cos(-0.7), y + 30 * g.ky * Math.sin(-0.7), x + 330, y - 250); label(ctx, 'No-go zone: 30 km', x + 338, y - 242, { size: 28 });
  leader(ctx, x + 10 * kx * Math.cos(2.4), y + 10 * g.ky * Math.sin(2.4), x - 330, y + 220); label(ctx, 'Closed zone: 10 km', x - 338, y + 252, { size: 28, align: 'center' });
  title(ctx, 'Danger zones', 'Lines that stay on the map for decades, with the warning sign');
  return c;
};

function cloudField(branches, seed) {
  return (px, py) => {
    let v = 0;
    for (const b of branches) {
      const [d, at] = toLine(b.pts, px, py), i = Math.min(b.pts.length - 2, Math.floor(at)), t = at - i;
      const w = b.w[i] + (b.w[i + 1] - b.w[i]) * t, a = b.a[i] + (b.a[i + 1] - b.a[i]) * t;
      v += a * Math.exp(-((d / w) ** 2));
    }
    if (v < 0.01) return 0;
    const n = wfbm(px / 80, py / 80, seed, 2.4), n2 = fbm(px / 22, py / 22, seed + 3);
    return v * clamp(0.25 + 1.7 * (n - 0.3)) * (0.75 + 0.5 * n2);
  };
}
const AIR = [[0, 255, 240, 140, 0], [0.06, 255, 236, 130, 0.3], [0.3, 255, 205, 70, 0.55], [0.6, 255, 130, 40, 0.68], [1, 235, 40, 70, 0.8]];
S.air2 = async () => {
  const { c, ctx } = await base('europe-terrain'), P = info.europe.pts;
  const pts = P.slice(0, 7);
  const f2 = cloudField([{ pts, w: [18, 34, 52, 66, 78, 86, 90], a: [1.0, 1.05, 1.0, 0.92, 0.8, 0.66, 0.5] }], 91);
  field(ctx, (x, y) => 0.5 * f2(x, y), AIR, { step: 3, mode: 'screen' }); field(ctx, f2, AIR, { step: 2 });
  trefoil(ctx, P[0][0], P[0][1], 11);
  title(ctx, 'The cloud in the air: day 2', 'A rare special look: the radiation drifting with the winds');
  return c;
};
S.air7 = async () => {
  const { c, ctx } = await base('europe-terrain'), P = info.europe.pts;
  const north = { pts: P.slice(0, 7), w: [30, 60, 90, 110, 125, 135, 140], a: [0.5, 0.45, 0.4, 0.36, 0.3, 0.25, 0.2] };
  const main = { pts: [P[0], P[7], P[8], P[9], P[10], P[11], P[12], P[13], P[14], P[15]], w: [30, 55, 75, 90, 100, 95, 100, 105, 110, 115], a: [1.0, 1.0, 0.95, 0.9, 0.85, 0.75, 0.65, 0.55, 0.45, 0.35] };
  const west = { pts: [P[10], P[16], P[17], P[18]], w: [80, 95, 105, 110], a: [0.55, 0.45, 0.35, 0.25] };
  north.a = north.a.map((a) => 0.45 * a); west.a = west.a.map((a) => 0.7 * a);
  for (const b of [north, main, west]) b.w = b.w.map((w) => 0.72 * w);
  const f7 = cloudField([north, main, west], 93);
  field(ctx, (x, y) => Math.max(0, f7(x, y) - 0.1), AIR, { step: 3, mode: 'screen' }); field(ctx, f7, AIR, { step: 2 });
  trefoil(ctx, P[0][0], P[0][1], 11);
  title(ctx, 'The cloud in the air: day 7', 'Turned south and west; thinning as it spreads over Europe');
  return c;
};

// Waves.
S.quake = async () => {
  const { c, ctx } = await base('fault-terrain'), g = geo('fault'), [A, B, E] = info.fault.pts, lat = 35.9, kx = g.kx(lat), ky = g.ky;
  const water = await waterMask('fault');
  const fault = [];
  for (let k = 0; k <= 40; k++) { const t = k / 40, n = (fbm(t * 4, 0.3, 3) - 0.5) * 18; fault.push([A[0] + (B[0] - A[0]) * t + n * 0.6, A[1] + (B[1] - A[1]) * t + n * 0.8]); }
  const MMI = [[255, 255, 255], [255, 255, 255], [191, 204, 255], [160, 230, 255], [128, 255, 255], [122, 255, 147], [255, 255, 0], [255, 200, 0], [255, 145, 0], [255, 0, 0], [200, 0, 0]];
  // Shaking: bands round the fault.
  const tmpRamp = null;
  const grid = (px, py) => {
    let best = Infinity;
    for (let i = 0; i < fault.length - 1; i++) {
      const [ax, ay] = fault[i], [bx, by] = fault[i + 1], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = clamp(((px - ax) * dx + (py - ay) * dy) / L);
      const ex = (ax + t * dx - px) / kx, ey = (ay + t * dy - py) / ky; best = Math.min(best, ex * ex + ey * ey);
    }
    const d = Math.sqrt(best);
    return 9.7 - 1.95 * Math.log(1 + d / 6) + 1.0 * (fbm(px / 45, py / 45, 81) - 0.5);
  };
  // (Banded colours and a line between bands, drawn per pixel.)
  const step = 2, gw = Math.ceil(W / step) + 2, gh = Math.ceil(H / step) + 2, gv = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) gv[j * gw + i] = grid(i * step, j * step);
  const img = ctx.getImageData(0, 0, W, H), d = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const fx = x / step, i = Math.floor(fx), tx = fx - i, fy = y / step, j = Math.floor(fy), ty = fy - j, k = j * gw + i;
    const v = (gv[k] * (1 - tx) + gv[k + 1] * tx) * (1 - ty) + (gv[k + gw] * (1 - tx) + gv[k + gw + 1] * tx) * ty;
    if (v < 4.5) continue;
    const lvl = Math.max(5, Math.min(10, Math.floor(v))), col = MMI[lvl], edge = v - lvl < 0.05 && v >= 5.5 ? 1 : 0;
    const a = (edge ? 0.6 : 0.42 * smooth(4.5, 5.0, v)) * (1 - water[y * W + x]), o = (y * W + x) * 4;
    const cc = edge ? [60, 40, 30] : col;
    for (let q = 0; q < 3; q++) d[o + q] += (cc[q] - d[o + q]) * a;
  }
  ctx.putImageData(img, 0, 0);
  // Waves running out from where it began.
  for (const [rk, a] of [[105, 0.95], [185, 0.55]]) {
    ctx.save(); ctx.beginPath(); ctx.ellipse(E[0], E[1], rk * kx, rk * ky, 0, 0, 2 * Math.PI);
    ctx.shadowColor = 'white'; ctx.shadowBlur = 14; ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
  }
  // Aftershocks along the fault.
  const r0 = rnd(12);
  for (let i = 0; i < 90; i++) {
    const t = r0(), at = t * 40, k = Math.floor(at), p = fault[k], q = fault[Math.min(40, k + 1)], f = at - k;
    const sx = p[0] + (q[0] - p[0]) * f + (r0() - 0.5) * 22 * kx * r0(), sy = p[1] + (q[1] - p[1]) * f + (r0() - 0.5) * 22 * ky * r0();
    const s = 2.5 + 9 * Math.pow(r0(), 4);
    ctx.beginPath(); ctx.arc(sx, sy, s, 0, 7); ctx.fillStyle = 'rgba(255,240,200,0.85)'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(60,20,10,0.9)'; ctx.stroke();
  }
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); fault.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)));
  ctx.lineWidth = 10; ctx.strokeStyle = 'white'; ctx.stroke(); ctx.lineWidth = 5; ctx.strokeStyle = '#a00000'; ctx.stroke(); ctx.restore();
  // Its start: a star.
  ctx.save(); ctx.translate(E[0], E[1]); ctx.beginPath();
  for (let k = 0; k < 10; k++) { const r = k % 2 ? 9 : 22, a = -Math.PI / 2 + k * Math.PI / 5; ctx.lineTo(r * Math.cos(a), r * Math.sin(a)); }
  ctx.closePath(); ctx.fillStyle = '#ff2a1a'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'white'; ctx.stroke(); ctx.restore();
  leader(ctx, E[0] + 105 * kx * Math.cos(-2.2), E[1] + 105 * ky * Math.sin(-2.2), E[0] - 360, E[1] - 330); label(ctx, 'Waves running out', E[0] - 368, E[1] - 340, { align: 'center' });
  leader(ctx, fault[30][0], fault[30][1], fault[30][0] + 260, fault[30][1] + 160); label(ctx, 'The fault that broke, and aftershocks', fault[30][0] + 100, fault[30][1] + 192);
  // Legend.
  ctx.save(); ctx.fillStyle = 'rgba(10,14,20,0.72)'; ctx.fillRect(W - 460, H - 120, 430, 92); ctx.restore();
  label(ctx, 'Shaking', W - 440, H - 84, { size: 22, halo: 'rgba(0,0,0,0)' });
  for (let k = 5; k <= 10; k++) { ctx.fillStyle = `rgb(${MMI[k]})`; ctx.fillRect(W - 440 + (k - 5) * 64, H - 70, 62, 22); }
  label(ctx, 'weak', W - 440, H - 34, { size: 18, weight: 400, halo: 'rgba(0,0,0,0)' }); label(ctx, 'violent', W - 60, H - 34, { size: 18, weight: 400, align: 'right', halo: 'rgba(0,0,0,0)' });
  title(ctx, 'Earthquake', 'The fault, the shaking around it, waves, aftershocks');
  return c;
};

function destination(lon, lat, bearing, dKm) {
  const d = dKm / 6371, b = bearing * rad, p = lat * rad, l = lon * rad;
  const p2 = Math.asin(Math.sin(p) * Math.cos(d) + Math.cos(p) * Math.sin(d) * Math.cos(b));
  const l2 = l + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p), Math.cos(d) - Math.sin(p) * Math.sin(p2));
  return [((l2 / rad + 540) % 360) - 180, p2 / rad];
}
S.tsunami = async () => {
  const { c, ctx } = await base('pacific-terrain'), g = geo('pacific'), water = await waterMask('pacific'), src = [-125.5, 45.5];
  const lay = document.createElement('canvas'); lay.width = W; lay.height = H; const lc = lay.getContext('2d', { willReadFrequently: true });
  const fronts = [[1, 700], [3, 2100], [5, 3500], [7, 4900]];
  for (const [, dKm] of fronts) for (const [back, wd, a0] of [[0, 5, 1], [70, 3, 0.55], [140, 2, 0.35], [210, 1.5, 0.2]]) {
    if (dKm - back <= 0) continue;
    let prev = null;
    for (let b = 0; b <= 360; b += 1) {
      const p = g.px(...destination(...src, b, dKm - back)), beam = 0.3 + 0.7 * Math.abs(Math.sin(b * rad));
      if (prev && Math.abs(p[0] - prev[0]) < 300) {
        lc.beginPath(); lc.moveTo(prev[0], prev[1]); lc.lineTo(p[0], p[1]);
        lc.strokeStyle = `rgba(215,245,255,${a0 * beam})`; lc.lineWidth = wd; lc.shadowColor = 'rgba(180,235,255,0.9)'; lc.shadowBlur = back ? 0 : 10; lc.stroke();
      }
      prev = p;
    }
  }
  const li = lc.getImageData(0, 0, W, H), ld = li.data;
  for (let k = 0; k < W * H; k++) ld[k * 4 + 3] *= water[k];
  lc.putImageData(li, 0, 0);
  ctx.drawImage(lay, 0, 0);
  const s = g.px(...src);
  ctx.beginPath(); ctx.arc(s[0], s[1], 9, 0, 7); ctx.fillStyle = '#ff2a1a'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'white'; ctx.stroke();
  for (const [h, dKm] of fronts) { const p = g.px(...destination(...src, 236, dKm)); label(ctx, `${h} h`, p[0] - 10, p[1] + 34, { size: 26 }); }
  title(ctx, 'Tsunami', 'An earthquake under the sea: waves crossing the ocean, hour by hour');
  return c;
};

S.pressure = async () => {
  const { c, ctx } = await base('globe-terrain'), src = [-175.4, -20.55], l0 = -165 * rad, p0 = -15 * rad, R = 0.46 * 1118, cx = 958, cy = 559;
  const proj = (lon, lat) => {
    const l = lon * rad, p = lat * rad, cosc = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l - l0);
    if (cosc < 0) return null;
    return [cx + R * Math.cos(p) * Math.sin(l - l0), cy - R * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l - l0))];
  };
  const rings = [[3, 3300, 1], [6, 6700, 0.8], [9, 10000, 0.55]];
  for (const [, dKm, a] of rings) for (const [wd, al, blur] of [[16, 0.18 * a, 12], [3, 0.95 * a, 6], [1.5, 0.5 * a, 0]]) {
    ctx.save(); ctx.strokeStyle = `rgba(225,245,255,${al})`; ctx.lineWidth = wd; ctx.shadowColor = 'rgba(200,240,255,0.9)'; ctx.shadowBlur = blur;
    let prev = null; ctx.beginPath();
    for (let b = 0; b <= 360; b += 0.5) {
      const p = proj(...destination(...src, b, dKm));
      if (p && prev) ctx.lineTo(p[0], p[1]); else if (p) ctx.moveTo(p[0], p[1]);
      prev = p;
    }
    ctx.stroke(); ctx.restore();
  }
  // A darker band just behind each front.
  const s = proj(...src);
  ctx.save(); ctx.globalCompositeOperation = 'screen'; const gr = ctx.createRadialGradient(s[0], s[1], 0, s[0], s[1], 40); gr.addColorStop(0, 'rgba(255,220,160,1)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = gr; ctx.fillRect(s[0] - 40, s[1] - 40, 80, 80); ctx.restore();
  for (const [h, dKm] of rings) { const p = proj(...destination(...src, 60, dKm)); if (p) label(ctx, `${h} hours`, p[0] + 10, p[1] - 10, { size: 24 }); }
  title(ctx, 'A shock wave round the world', 'A great eruption or impact: the air\'s wave circling the planet');
  return c;
};

// Splotches.
function blob(g, lon, lat, R, seed, px, py) {
  const r0 = rnd(seed * 7919 + 1), e = 1 + 0.9 * r0(), th = r0() * Math.PI, kx = g.kx(lat), ky = g.ky;
  const dx = (px - g.px(lon, lat)[0]) / kx, dy = -(py - g.px(lon, lat)[1]) / ky;
  const u = (dx * Math.cos(th) + dy * Math.sin(th)) / (R * Math.sqrt(e)), v = (-dx * Math.sin(th) + dy * Math.cos(th)) * Math.sqrt(e) / R;
  const rho = Math.hypot(u, v), n = wfbm(px / 75 + seed * 3.1, py / 75 - seed * 1.7, seed, 2.2);
  const rn = rho * (1 + 1.2 * (n - 0.5));
  return smooth(1.2, 0.25, rn) * (0.7 + 0.6 * fbm(px / 16, py / 16, seed + 5)) + 0.35 * smooth(0.6, 0.75, n) * smooth(1.45, 1.0, rho);
}
S.droughts = async () => {
  const { c, ctx } = await base('australia-terrain'), g = geo('australia'), land = await waterMask('australia');
  for (let k = 0; k < land.length; k++) land[k] = 1 - land[k];
  const seeds = [17, 2203, 5511, 9001];
  field(ctx, (px, py) => { let v = 0; seeds.forEach((s, i) => { v = Math.max(v, blob(g, 119 + 8 * i, -24, 280, s, px, py)); }); return v; }, DROUGHT, { mask: land, step: 2 });
  title(ctx, 'New: each one its own shape', 'Four droughts, four shapes; a button to try another');
  return c;
};
S.coast = async () => {
  const { c, ctx } = await base('iberia-terrain'), g = geo('iberia'), land = await waterMask('iberia');
  for (let k = 0; k < land.length; k++) land[k] = 1 - land[k];
  field(ctx, (px, py) => blob(g, -8, 39.5, 500, 4321, px, py), DROUGHT, { mask: land, step: 2 });
  title(ctx, 'New: kept to the land', 'The same drought, stopping at the coast');
  return c;
};
S.today1 = async () => { const { c, ctx } = await base('australia-today'); title(ctx, 'Today: always the same shape', 'Four droughts, four different seeds'); return c; };
S.today2 = async () => { const { c, ctx } = await base('iberia-today'); title(ctx, 'Today: over the sea too', 'A drought placed by the coast'); return c; };

window.drawScene = async (name, clean = false) => {
  CLEAN = clean;
  if (!info) info = await (await fetch('info.json')).json();
  const c = await S[name]();
  return c.toDataURL('image/png').split(',')[1];
};
window.sceneNames = Object.keys(S);
