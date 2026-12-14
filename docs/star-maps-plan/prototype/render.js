'use strict';
// Throwaway prototype for the star-map overhaul plan: generated borders from claimed stars.
// Not product code. Draws on the real catalogue so the mock-ups are honest about star density.

const CLS = { O: '#9bb0ff', B: '#aabfff', A: '#cad7ff', F: '#f8f7ff', G: '#fff1df', K: '#ffd2a1', M: '#ffb56c', L: '#ff8a5c', T: '#d06a5c', W: '#dfe8ff', '?': '#cfd3da' };
let STARS = [];
let BYNAME = new Map();
function prep(raw) {
  STARS = raw.map((r) => ({ id: r[0], name: r[1], mx: -r[3] || 0, my: r[2], h: r[4], cls: r[5], mag: r[7], sys: r[8] }));
  BYNAME = new Map(STARS.map((s) => [s.name, s]));
}
function mulberry(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mix(a, b, t) { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
function rgba(c, a) { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${a})`; }

function mkView(cx, cy, widthLy, W, H) {
  const ppl = W / widthLy;
  return { cx, cy, ppl, W, H, sx: (mx) => W / 2 + (mx - cx) * ppl, sy: (my) => H / 2 - (my - cy) * ppl };
}

// ---------- influence fields ----------
const P = 2.6; // how readily neighbouring bubbles bridge (p-norm)
function computeFields(view, regions, cell, smoothLy) {
  const gw = Math.ceil(view.W / cell) + 3, gh = Math.ceil(view.H / cell) + 3;
  const F = regions.map(() => new Float32Array(gw * gh));
  regions.forEach((rg, i) => {
    const f = F[i];
    for (const s of rg.stars) {
      const w = s.w === undefined ? 1 : s.w; if (w <= 0) continue;
      const R = (s.reach || rg.reach) * view.ppl * (0.35 + 0.65 * Math.sqrt(w));
      const px = view.sx(s.mx) + cell, py = view.sy(s.my) + cell;
      const x0 = Math.max(0, Math.floor((px - R) / cell)), x1 = Math.min(gw - 1, Math.ceil((px + R) / cell));
      const y0 = Math.max(0, Math.floor((py - R) / cell)), y1 = Math.min(gh - 1, Math.ceil((py + R) / cell));
      const iR2 = 1 / (R * R);
      for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
        const dx = gx * cell - px, dy = gy * cell - py, u = 1 - (dx * dx + dy * dy) * iR2;
        if (u > 0) f[gy * gw + gx] += Math.pow(w * u * u * u, P);
      }
    }
    for (let k = 0; k < f.length; k++) f[k] = Math.pow(f[k], 1 / P);
    if (smoothLy > 0) blur(f, gw, gh, Math.max(1, Math.round((smoothLy * view.ppl) / cell)));
  });
  return { gw, gh, cell, F };
}
function blur(f, gw, gh, r) {
  const tmp = new Float32Array(f.length);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < gh; y++) { let acc = 0; const row = y * gw; for (let x = -r; x < gw; x++) { const a = x + r; if (a < gw) acc += f[row + a]; const b = x - r - 1; if (b >= 0) acc -= f[row + b]; if (x >= 0) tmp[row + x] = acc / (2 * r + 1); } }
    for (let x = 0; x < gw; x++) { let acc = 0; for (let y = -r; y < gh; y++) { const a = y + r; if (a < gh) acc += tmp[a * gw + x]; const b = y - r - 1; if (b >= 0) acc -= tmp[b * gw + x]; if (y >= 0) f[y * gw + x] = acc / (2 * r + 1); } }
  }
}
// signed "inside-ness" in pixels for each region (positive inside), honouring rivals and gaps
function signedDistance(fld, regions) {
  const { gw, gh, cell, F } = fld, n = regions.length, N = gw * gh;
  const rivals = regions.map((rg, i) => {
    if (Array.isArray(rg.rivals)) return rg.rivals.map((k) => regions.findIndex((r) => r.key === k)).filter((j) => j >= 0);
    if (rg.compete === false) return [];
    return regions.map((r, j) => j).filter((j) => j !== i && regions[j].compete !== false && regions[j].team !== rg.team);
  });
  const S = regions.map(() => new Float32Array(N));
  for (let i = 0; i < n; i++) {
    const rg = regions[i], T = rg.T === undefined ? 0.3 : rg.T, s = S[i], f = F[i], rv = rivals[i];
    for (let k = 0; k < N; k++) {
      let v = f[k] - T;
      for (let q = 0; q < rv.length; q++) { const j = rv[q]; const gap = (rg.gaps && rg.gaps[regions[j].key]) || rg.gap || 0; const o = f[k] - F[j][k] - gap; if (o < v) v = o; }
      s[k] = v;
    }
  }
  const D = regions.map(() => new Float32Array(N));
  for (let i = 0; i < n; i++) {
    const s = S[i], d = D[i], seed = new Float32Array(N), near = new Int32Array(N).fill(-1); d.fill(1e6);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const k = y * gw + x, v = s[k]; let edge = false;
      for (let dy = -1; dy <= 1 && !edge; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue; if ((s[yy * gw + xx] > 0) !== (v > 0)) { edge = true; break; } }
      if (!edge) continue;
      const gx = (s[y * gw + Math.min(gw - 1, x + 1)] - s[y * gw + Math.max(0, x - 1)]) / (2 * cell);
      const gy = (s[Math.min(gh - 1, y + 1) * gw + x] - s[Math.max(0, y - 1) * gw + x]) / (2 * cell);
      seed[k] = Math.min(Math.abs(v) / Math.max(Math.hypot(gx, gy), 1e-4), cell * 2.2); d[k] = seed[k]; near[k] = k;
    }
    const relax = (x, y, k, nx, ny) => { if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) return; const p = near[ny * gw + nx]; if (p < 0) return; const sx = p % gw, sy = (p - sx) / gw; const c = Math.hypot(x - sx, y - sy) * cell + seed[p]; if (c < d[k]) { d[k] = c; near[k] = p; } };
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const k = y * gw + x; relax(x, y, k, x - 1, y); relax(x, y, k, x - 1, y - 1); relax(x, y, k, x, y - 1); relax(x, y, k, x + 1, y - 1); }
    for (let y = gh - 1; y >= 0; y--) for (let x = gw - 1; x >= 0; x--) { const k = y * gw + x; relax(x, y, k, x + 1, y); relax(x, y, k, x + 1, y + 1); relax(x, y, k, x, y + 1); relax(x, y, k, x - 1, y + 1); }
    for (let k = 0; k < N; k++) d[k] = s[k] > 0 ? Math.min(d[k], 1e5) : -Math.min(d[k], 1e5);
  }
  return D;
}

// ---------- shading ----------
function shadeTerritory(view, fld, D, regions, k) {
  const { gw, cell } = fld, W = view.W, H = view.H, n = regions.length;
  const img = new ImageData(W, H), px = img.data;
  const st = regions.map((rg) => {
    const s = rg.style || {}; const c = hex(s.color || '#ffffff'), c2 = hex(s.color2 || s.color || '#ffffff'), lc = hex(s.lineColor || s.color || '#ffffff');
    return { c, c2, lc, base: s.base ?? 0.1, glow: s.glow ?? 0.4, glowW: (s.glowW ?? 9) * k, lineW: (s.lineW ?? 1) * k, lineA: s.lineA ?? 1, outer: s.outer ?? 0.22, outerW: (s.outerW ?? 4) * k, fill: s.fill || 'glow', stripeW: (s.stripeW ?? 4) * k, hatchGap: (s.hatchGap ?? 5) * k, hatchW: (s.hatchW ?? 1.1) * k, hatchA: s.hatchA ?? 0.8, line2: s.line2 ? { off: s.line2.off * k, w: s.line2.w * k, a: s.line2.a ?? 1, c: hex(s.line2.color || s.lineColor || s.color) } : null, flatEdge: s.flatEdge ?? 0 };
  });
  const sums = regions.map(() => ({ n: 0, x: 0, y: 0, xx: 0, yy: 0, xy: 0 }));
  for (let y = 0; y < H; y++) {
    const fy = (y + cell) / cell, y0 = Math.floor(fy), ty = fy - y0, r0 = y0 * gw, r1 = (y0 + 1) * gw;
    for (let x = 0; x < W; x++) {
      const fx = (x + cell) / cell, x0 = Math.floor(fx), tx = fx - x0;
      let R = 0, G = 0, B = 0, A = 0;
      for (let i = 0; i < n; i++) {
        const d = D[i];
        const v = (d[r0 + x0] * (1 - tx) + d[r0 + x0 + 1] * tx) * (1 - ty) + (d[r1 + x0] * (1 - tx) + d[r1 + x0 + 1] * tx) * ty;
        const s = st[i];
        if (v < -s.outerW * 4 - s.lineW - 2) continue;
        let cr = s.c[0], cg = s.c[1], cb = s.c[2], a = 0;
        if (v > -0.5) {
          const cov = clamp(v + 0.5, 0, 1);
          if (s.fill === 'glow') a = (s.base + s.glow * Math.exp(-v / s.glowW)) * cov;
          else if (s.fill === 'flat') a = (s.base + s.flatEdge * Math.exp(-v / (2.2 * k))) * cov;
          else if (s.fill === 'stripes') { const band = Math.floor((x + y) / s.stripeW) & 1; if (band) { cr = s.c2[0]; cg = s.c2[1]; cb = s.c2[2]; } a = (s.base + s.glow * Math.exp(-v / s.glowW)) * cov; }
          else if (s.fill === 'hatch') { a = (s.base + s.glow * Math.exp(-v / s.glowW)) * cov; const m = ((x - y) % s.hatchGap + s.hatchGap) % s.hatchGap; if (m < s.hatchW) { cr = s.c2[0]; cg = s.c2[1]; cb = s.c2[2]; a = Math.max(a, s.hatchA * cov); } }
          if ((x & 3) === 0 && (y & 3) === 0 && v > 3 * k) { const q = sums[i]; q.n++; q.x += x; q.y += y; q.xx += x * x; q.yy += y * y; q.xy += x * y; }
        } else if (s.outer > 0) a = s.outer * Math.exp(v / s.outerW);
        if (a > 0.003) { const ia = 1 - a; R = R * ia + cr * a; G = G * ia + cg * a; B = B * ia + cb * a; A = A * ia + a; }
        if (s.lineA > 0 && s.lineW > 0) {
          const la = s.lineA * clamp(s.lineW / 2 + 0.5 - Math.abs(v), 0, 1);
          if (la > 0.003) { const ia = 1 - la; R = R * ia + s.lc[0] * la; G = G * ia + s.lc[1] * la; B = B * ia + s.lc[2] * la; A = A * ia + la; }
        }
        if (s.line2) { const la = s.line2.a * clamp(s.line2.w / 2 + 0.5 - Math.abs(v - s.line2.off), 0, 1); if (la > 0.003) { const ia = 1 - la; R = R * ia + s.line2.c[0] * la; G = G * ia + s.line2.c[1] * la; B = B * ia + s.line2.c[2] * la; A = A * ia + la; } }
      }
      if (A > 0.003) { const o = (y * W + x) * 4; px[o] = R / A; px[o + 1] = G / A; px[o + 2] = B / A; px[o + 3] = A * 255; }
    }
  }
  const c = new OffscreenCanvas(W, H); c.getContext('2d').putImageData(img, 0, 0);
  const labels = sums.map((q) => { if (q.n < 30) return null; const mx = q.x / q.n, my = q.y / q.n; const sxx = q.xx / q.n - mx * mx, syy = q.yy / q.n - my * my, sxy = q.xy / q.n - mx * my; let ang = 0.5 * Math.atan2(2 * sxy, sxx - syy); const l1 = (sxx + syy) / 2 + Math.hypot((sxx - syy) / 2, sxy); return { x: mx, y: my, ang: clamp(ang, -0.5, 0.5), len: Math.sqrt(l1) * 2, area: q.n * 16 }; });
  return { canvas: c, labels };
}

// ---------- furniture ----------
function drawBackground(ctx, view, th, k, seed) {
  const { W, H } = view;
  if (th.bgFlat) { ctx.fillStyle = th.bgFlat; ctx.fillRect(0, 0, W, H); }
  else { const g = ctx.createRadialGradient(W * 0.5, H * 0.42, 0, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.62); g.addColorStop(0, th.bg[0]); g.addColorStop(0.55, th.bg[1]); g.addColorStop(1, th.bg[2]); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (th.nebula) {
    const nw = 192, nh = Math.round((192 * H) / W), nc = new OffscreenCanvas(nw, nh), nx = nc.getContext('2d'), im = nx.createImageData(nw, nh), rnd = mulberry(seed || 7);
    const oct = [4, 8, 16, 32].map((f) => ({ f, g: Array.from({ length: (f + 2) * (f + 2) }, () => rnd()) }));
    const noise = (x, y, o) => { const f = o.f, gx = x * f, gy = y * f, x0 = Math.floor(gx), y0 = Math.floor(gy), tx = smooth(gx - x0), ty = smooth(gy - y0), w = f + 2; const a = o.g[y0 * w + x0], b = o.g[y0 * w + x0 + 1], c = o.g[(y0 + 1) * w + x0], d = o.g[(y0 + 1) * w + x0 + 1]; return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty; };
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
      const u = x / nw, v = y / nh; let n = 0, amp = 0.5; for (const o of oct) { n += noise(u, v, o) * amp; amp *= 0.5; }
      const n2 = noise(1 - u, 1 - v, oct[0]) * 0.6 + noise(u, 1 - v, oct[1]) * 0.4;
      const a = Math.pow(clamp((n - 0.4) * 2.4, 0, 1), 1.6) * th.nebula.a; const c1 = hex(th.nebula.c1), c2 = hex(th.nebula.c2); const o = (y * nw + x) * 4;
      im.data[o] = c1[0] + (c2[0] - c1[0]) * n2; im.data[o + 1] = c1[1] + (c2[1] - c1[1]) * n2; im.data[o + 2] = c1[2] + (c2[2] - c1[2]) * n2; im.data[o + 3] = a * 255;
    }
    nx.putImageData(im, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(nc, 0, 0, W, H);
  }
  if (th.paper) { const rnd = mulberry(11); ctx.save(); for (let i = 0; i < 260; i++) { const x = rnd() * W, y = rnd() * H, r = (6 + rnd() * 60) * k; const g = ctx.createRadialGradient(x, y, 0, x, y, r); const dark = rnd() < 0.6; g.addColorStop(0, dark ? 'rgba(120,84,40,0.055)' : 'rgba(255,248,225,0.07)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); } ctx.restore(); }
  if (th.dust) { const rnd = mulberry(23); for (let i = 0; i < th.dust.n * (W * H) / (672 * 378 * k * k); i++) { const x = rnd() * W, y = rnd() * H, a = th.dust.a * (0.3 + 0.7 * rnd() * rnd()); ctx.fillStyle = rgba(th.dust.c, a); const r = (0.25 + rnd() * 0.35) * k; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); } }
}
function drawVignette(ctx, view, th) { if (!th.vignette) return; const { W, H } = view; const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.56); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, th.vignette); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
function drawGrid(ctx, view, th, k) {
  const { W, H } = view; ctx.save(); ctx.strokeStyle = th.grid; ctx.lineWidth = (th.gridW || 0.5) * k;
  if (th.gridKind === 'square') { const step = 10; const x0 = Math.floor((view.cx - W / 2 / view.ppl) / step) * step, y0 = Math.floor((view.cy - H / 2 / view.ppl) / step) * step; ctx.beginPath(); for (let x = x0; view.sx(x) < W; x += step) { ctx.moveTo(view.sx(x), 0); ctx.lineTo(view.sx(x), H); } for (let y = y0; view.sy(y) > 0; y += step) { ctx.moveTo(0, view.sy(y)); ctx.lineTo(W, view.sy(y)); } ctx.stroke(); }
  else { const ox = view.sx(0), oy = view.sy(0); for (let r = 10; r <= 80; r += 10) { ctx.beginPath(); ctx.arc(ox, oy, r * view.ppl, 0, Math.PI * 2); if (th.gridDash) ctx.setLineDash([2 * k, 3 * k]); ctx.stroke(); } ctx.setLineDash([]); ctx.beginPath(); for (let a = 0; a < 12; a++) { const an = (a * Math.PI) / 6; ctx.moveTo(ox + Math.cos(an) * 10 * view.ppl, oy + Math.sin(an) * 10 * view.ppl); ctx.lineTo(ox + Math.cos(an) * 80 * view.ppl, oy + Math.sin(an) * 80 * view.ppl); } ctx.globalAlpha = 0.6; ctx.stroke(); ctx.globalAlpha = 1;
    if (th.gridText) { ctx.fillStyle = th.gridText; ctx.font = `${7 * k}px ${th.mono || th.font}`; ctx.textAlign = 'left'; for (let r = 10; r <= 60; r += 10) { const x = ox + r * view.ppl * Math.cos(1.83) + 2 * k, y = oy + r * view.ppl * Math.sin(1.83); if (x < W - 20 * k && y > 8 * k) ctx.fillText(r + ' ly', x, y); } } }
  ctx.restore();
}
function starR(mag, k, z) { return clamp(0.75 + (9.5 - mag) * 0.2, 0.5, 2.6) * k * (z || 1); }
function drawStars(ctx, view, th, k, opts) {
  opts = opts || {}; const z = (opts.z || 1) * (th.starScale || 1); const own = opts.owner || new Map();
  for (const s of STARS) {
    const x = view.sx(s.mx), y = view.sy(s.my); if (x < -10 || y < -10 || x > view.W + 10 || y > view.H + 10) continue;
    const r = starR(s.mag, k, z); const col = th.starMode === 'class' ? CLS[s.cls] || CLS['?'] : th.starColor;
    if (th.starGlow > 0 && r > 0.8 * k) { const gr = r * (th.glowSize || 4.2); const g = ctx.createRadialGradient(x, y, 0, x, y, gr); g.addColorStop(0, rgba(col, 0.5 * th.starGlow)); g.addColorStop(0.3, rgba(col, 0.16 * th.starGlow)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, gr, 0, 7); ctx.fill(); }
    ctx.fillStyle = col; ctx.globalAlpha = th.starAlpha ? clamp(th.starAlpha + (r / k - 0.6) * 0.5, 0, 1) : 1; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    if (th.starRing && r > 1.2 * k) { ctx.strokeStyle = th.starRing; ctx.lineWidth = 0.5 * k; ctx.beginPath(); ctx.arc(x, y, r + 1.4 * k, 0, 7); ctx.stroke(); }
    const o = own.get(s.id); if (o && opts.ownerRings) { ctx.strokeStyle = rgba(o, 0.85); ctx.lineWidth = 0.7 * k; ctx.beginPath(); ctx.arc(x, y, r + 1.6 * k, 0, 7); ctx.stroke(); }
  }
}
function drawCapital(ctx, view, th, k, s, color, name) {
  const x = view.sx(s.mx), y = view.sy(s.my), r = 4.2 * k; ctx.save(); ctx.strokeStyle = th.capColor || color; ctx.lineWidth = 0.9 * k; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.beginPath(); for (let a = 0; a < 4; a++) { const an = (a * Math.PI) / 2 + Math.PI / 4; ctx.moveTo(x + Math.cos(an) * (r + 0.6 * k), y + Math.sin(an) * (r + 0.6 * k)); ctx.lineTo(x + Math.cos(an) * (r + 2.6 * k), y + Math.sin(an) * (r + 2.6 * k)); } ctx.stroke(); ctx.restore();
}
function arcChars(ctx, text, cx, cy, ang, radius, spacing) {
  const chars = [...text], ws = chars.map((ch) => ctx.measureText(ch).width + spacing), total = ws.reduce((a, b) => a + b, 0) - spacing, ca = Math.cos(ang), sa = Math.sin(ang);
  let pos = -total / 2; return chars.map((ch, i) => { const mid = pos + (ws[i] - spacing) / 2, a = mid / radius, lx = radius * Math.sin(a), ly = radius - radius * Math.cos(a); pos += ws[i]; return { ch, x: cx + lx * ca - ly * sa, y: cy + lx * sa + ly * ca, rot: ang + a }; });
}
function drawTerritoryLabels(ctx, th, k, regions, labels, opts) {
  opts = opts || {}; const boxes = [];
  regions.forEach((rg, i) => {
    const L = labels[i]; if (!L || !rg.label) return; const txt = th.labelCase === 'title' ? rg.label : rg.label.toUpperCase();
    const size = clamp(L.len / (txt.length * 0.62), 5.5 * k, (opts.maxLabel || 13) * k), spacing = size * (th.labelSpacing ?? 0.32);
    ctx.font = `${th.labelWeight || 600} ${size}px ${th.labelFont || th.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const ang = L.ang * 0.6, radius = (L.ang >= 0 ? 1 : -1) * Math.max(L.len * 2.2, 400 * k), nx = -Math.sin(ang), ny = Math.cos(ang);
    let chars = null; for (const off of [0, -11, 11, -17, 17, -24, 24]) { chars = arcChars(ctx, txt, L.x + nx * off * k, L.y + ny * off * k + (opts.dy || 0) * k, ang, radius, spacing); if (!rg.capXY || !chars.some((c) => Math.hypot(c.x - rg.capXY[0], c.y - rg.capXY[1]) < 9.5 * k + size * 0.4)) break; }
    ctx.fillStyle = th.labelDark ? rgba(mix(rg.style.color, '#000000', 0.45), 0.85) : th.labelColor ? th.labelColor : rgba(mix(rg.style.color, '#ffffff', 0.55), th.labelAlpha ?? 0.82);
    for (const c of chars) { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot); ctx.fillText(c.ch, 0, 0); ctx.restore(); boxes.push([c.x - size * 0.55, c.y - size * 0.62, c.x + size * 0.55, c.y + size * 0.62]); }
  });
  return boxes;
}
const PROPER = /^[A-Z][a-z]+( [A-Z][a-z]+)?$/;
function drawStarNames(ctx, view, th, k, opts) {
  opts = opts || {}; const boxes = (opts.avoid || []).slice(); const max = opts.max || 26; let n = 0;
  const cands = STARS.filter((s) => PROPER.test(s.name) && !/ [A-D]$/.test(s.name)).sort((a, b) => (a.name === 'Sun' ? -1 : b.name === 'Sun' ? 1 : a.mag - b.mag));
  const size = (opts.size || 7.2) * k; ctx.font = `${th.nameStyle || ''} ${th.nameWeight || 500} ${size}px ${th.nameFont || th.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  for (const s of cands) {
    if (n >= max) break; const x = view.sx(s.mx), y = view.sy(s.my); if (x < 8 * k || y < 8 * k || x > view.W - 8 * k || y > view.H - 8 * k) continue;
    const w = ctx.measureText(s.name).width, r = starR(s.mag, k, opts.z) + 2.4 * k; const tries = [[x + r, y, 'left'], [x - r - w, y, 'left'], [x - w / 2, y - r - size * 0.55, 'left'], [x - w / 2, y + r + size * 0.6, 'left']];
    for (const [tx, ty] of tries) { const b = [tx - 2 * k, ty - size * 0.62, tx + w + 2 * k, ty + size * 0.62]; if (b[0] < 2 || b[2] > view.W - 2 || boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue; boxes.push(b); if (th.nameHalo) { ctx.strokeStyle = th.nameHalo; ctx.lineWidth = size * 0.3; ctx.lineJoin = 'round'; ctx.strokeText(s.name, tx, ty); } ctx.fillStyle = th.nameColor; ctx.fillText(s.name, tx, ty); n++; break; }
  }
  return boxes;
}
function drawFurniture(ctx, view, th, k, title, sub) {
  const { W, H } = view; ctx.save(); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  if (title) { ctx.fillStyle = th.titleColor || th.nameColor; ctx.font = `${th.labelWeight || 600} ${11 * k}px ${th.labelFont || th.font}`; const sp = 11 * k * 0.2; let x = 14 * k; for (const ch of title.toUpperCase()) { ctx.fillText(ch, x, 22 * k); x += ctx.measureText(ch).width + sp; } if (sub) { ctx.globalAlpha = 0.7; ctx.font = `${7.5 * k}px ${th.mono || th.font}`; ctx.fillText(sub, 14 * k, 33 * k); ctx.globalAlpha = 1; } }
  const bar = 10 * view.ppl, bx = 14 * k, by = H - 14 * k; ctx.strokeStyle = th.titleColor || th.nameColor; ctx.fillStyle = th.titleColor || th.nameColor; ctx.lineWidth = 0.8 * k; ctx.beginPath(); ctx.moveTo(bx, by - 3 * k); ctx.lineTo(bx, by); ctx.lineTo(bx + bar, by); ctx.lineTo(bx + bar, by - 3 * k); ctx.stroke(); ctx.font = `${7 * k}px ${th.mono || th.font}`; ctx.fillText('10 light-years', bx + bar + 5 * k, by + 1 * k);
  ctx.textAlign = 'right'; ctx.fillText('▲ galactic centre', W - 14 * k, by + 1 * k); ctx.restore();
}

// ---------- themes ----------
const THEMES = {
  deep: { name: 'Deep Field', bg: ['#0e1830', '#080d1c', '#03050b'], nebula: { a: 0.2, c1: '#27408f', c2: '#6a2c7a' }, dust: { n: 520, a: 0.5, c: '#c8d4ff' }, vignette: 'rgba(0,0,0,0.55)', starMode: 'class', starGlow: 1, starAlpha: 0.5, grid: 'rgba(120,150,215,0.13)', gridText: 'rgba(150,175,225,0.4)', font: 'Inter', mono: '"JetBrains Mono"', labelFont: 'Rajdhani', labelWeight: 600, nameColor: 'rgba(214,224,246,0.9)', nameHalo: 'rgba(4,7,16,0.75)', titleColor: 'rgba(205,216,240,0.92)', palette: { sol: '#4aa8ff', vega: '#ff5a6e', alch: '#ffbf47', dalim: '#3fdca0', errai: '#b58cff' }, style: { fill: 'glow', base: 0.1, glow: 0.46, glowW: 9, lineW: 1.05, outer: 0.2, outerW: 3.5 }, lineLift: 0.35 },
  atlas: { name: 'Atlas', starScale: 0.78, bgFlat: '#f3f0e8', starMode: 'mono', starColor: '#2c3440', starGlow: 0, starAlpha: 0.55, grid: 'rgba(60,70,90,0.13)', gridText: 'rgba(60,70,90,0.45)', font: 'Inter', mono: 'Inter', labelFont: 'Inter', labelWeight: 700, labelSpacing: 0.42, nameColor: '#1f2630', nameHalo: 'rgba(243,240,232,0.9)', titleColor: '#1f2630', palette: { sol: '#3f7fd0', vega: '#d8545f', alch: '#e0a12e', dalim: '#3aa57a', errai: '#8a68c8' }, style: { fill: 'flat', base: 0.26, flatEdge: 0.3, lineW: 0.9, outer: 0, lineA: 1 }, lineLift: -0.25, labelDark: true },
  holo: { name: 'Holo Table', bg: ['#04202a', '#021016', '#000507'], starMode: 'mono', starColor: '#9ff3ff', starGlow: 1.2, glowSize: 5, grid: 'rgba(80,220,255,0.2)', gridText: 'rgba(110,230,255,0.55)', gridW: 0.45, font: '"JetBrains Mono"', mono: '"JetBrains Mono"', labelFont: '"JetBrains Mono"', labelWeight: 500, labelSpacing: 0.25, nameColor: 'rgba(150,240,255,0.9)', titleColor: 'rgba(150,240,255,0.95)', vignette: 'rgba(0,0,0,0.6)', palette: { sol: '#42e8ff', vega: '#ffae3d', alch: '#42e8ff', dalim: '#42e8ff', errai: '#ffae3d' }, style: { fill: 'glow', base: 0.03, glow: 0.3, glowW: 4, lineW: 0.9, outer: 0.5, outerW: 4.5 }, lineLift: 0.5, scan: true },
  command: { name: 'Command Display', starScale: 0.78, bgFlat: '#07090c', starMode: 'mono', starColor: '#c9d2dc', starGlow: 0, starAlpha: 0.5, grid: 'rgba(160,180,200,0.12)', gridKind: 'square', gridText: null, font: '"JetBrains Mono"', mono: '"JetBrains Mono"', labelFont: 'Rajdhani', labelWeight: 700, labelSpacing: 0.3, nameColor: 'rgba(205,214,224,0.85)', titleColor: '#e6edf5', palette: { sol: '#2f8cff', vega: '#ff3b3b', alch: '#ffd21f', dalim: '#22d07a', errai: '#c05cff' }, style: { fill: 'hatch', base: 0.16, glow: 0, glowW: 4, hatchGap: 5, hatchW: 0.7, hatchA: 0.36, lineW: 1.5, outer: 0 }, lineLift: 0.1, hatchSelf: true },
  chart: { name: 'Old Chart', starScale: 0.78, bgFlat: '#e7d8b8', paper: true, starMode: 'mono', starColor: '#3a2a1a', starGlow: 0, starAlpha: 0.62, grid: 'rgba(90,60,30,0.2)', gridText: 'rgba(90,60,30,0.6)', gridDash: true, font: '"Cormorant Garamond"', mono: '"Cormorant Garamond"', labelFont: 'Cinzel', labelWeight: 600, labelSpacing: 0.36, nameFont: '"Cormorant Garamond"', nameStyle: 'italic', nameWeight: 600, nameColor: '#2e2013', titleColor: '#2e2013', vignette: 'rgba(96,62,24,0.34)', palette: { sol: '#3e5f8f', vega: '#a33b33', alch: '#b88a2a', dalim: '#4f7a56', errai: '#6d4b7c' }, style: { fill: 'glow', base: 0.1, glow: 0.5, glowW: 5, lineW: 0.85, outer: 0, lineColorMix: 0.55 }, lineLift: -0.5, labelDark: true, nameSize: 8.4 },
  blueprint: { name: 'Blueprint', starScale: 0.78, bg: ['#1c4f93', '#163f7a', '#0f2f5f'], starMode: 'mono', starColor: '#eaf3ff', starGlow: 0, starAlpha: 0.7, grid: 'rgba(230,242,255,0.17)', gridKind: 'square', font: '"JetBrains Mono"', mono: '"JetBrains Mono"', labelFont: '"JetBrains Mono"', labelWeight: 500, labelSpacing: 0.28, nameColor: 'rgba(236,244,255,0.92)', titleColor: '#f2f7ff', palette: { sol: '#ffffff', vega: '#ffffff', alch: '#ffffff', dalim: '#ffffff', errai: '#ffffff' }, style: { fill: 'hatch', base: 0.05, glow: 0, hatchGap: 4.5, hatchW: 0.45, hatchA: 0.2, lineW: 1, outer: 0 }, lineLift: 0, hatchSelf: true, labelColor: 'rgba(245,250,255,0.95)' },
};
function styleFor(th, key, extra) {
  const color = th.palette[key] || '#ffffff'; const s = Object.assign({}, th.style, { color }, extra || {});
  s.lineColor = s.lineColor || (th.lineLift >= 0 ? mix(color, '#ffffff', th.lineLift) : mix(color, '#000000', -th.lineLift));
  if (th.hatchSelf && !s.color2) s.color2 = color; return s;
}

// ---------- scenario: five invented powers on the real stars ----------
const POWERS = [
  { key: 'sol', label: 'Sol Commonwealth', cap: 'Sun', r: 13.5, reach: 5.4 },
  { key: 'vega', label: 'Vega Concord', cap: 'Vega', r: 11, reach: 5.4 },
  { key: 'alch', label: 'Alchiba Marches', cap: 'Alchiba', r: 12.5, reach: 6.1 },
  { key: 'dalim', label: 'Dalim League', cap: 'Dalim', r: 9.5, reach: 5.4 },
  { key: 'errai', label: 'Errai Compact', cap: 'Errai', r: 12, reach: 5.6 },
];
function claims() {
  const out = new Map(POWERS.map((p) => [p.key, []]));
  for (const s of STARS) { let best = null, bv = 1; for (const p of POWERS) { const c = BYNAME.get(p.cap); const v = Math.hypot(s.mx - c.mx, s.my - c.my) / p.r; if (v < bv) { bv = v; best = p; } } if (best) out.get(best.key).push(s); }
  return out;
}
function baseRegions(th, weightFn, extra) {
  const cl = claims();
  return POWERS.map((p) => ({ key: p.key, team: p.key, label: p.label, reach: p.reach, T: 0.3, stars: cl.get(p.key).map((s) => ({ mx: s.mx, my: s.my, id: s.id, w: weightFn ? weightFn(p.key, s) : 1 })), style: styleFor(th, p.key, extra && extra[p.key]) }));
}

function renderMap(canvas, o) {
  const th = THEMES[o.theme || 'deep'], k = o.k, W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d');
  const view = mkView(o.cx ?? -3, o.cy ?? -1, o.widthLy ?? 108, W, H);
  drawBackground(ctx, view, th, k, o.seed);
  if (o.grid !== false) drawGrid(ctx, view, th, k);
  const regions = o.regions || baseRegions(th, o.weightFn, o.extra);
  let labels = [];
  if (o.territory !== false) {
    const cell = Math.max(2, Math.round(k * 0.9)); const fld = computeFields(view, regions, cell, o.smoothLy ?? 1.5); const D = signedDistance(fld, regions); const sh = shadeTerritory(view, fld, D, regions, k);
    ctx.globalCompositeOperation = th.blend || 'source-over'; ctx.drawImage(sh.canvas, 0, 0); ctx.globalCompositeOperation = 'source-over'; labels = sh.labels;
  }
  if (o.before) o.before(ctx, view, th, k, regions);
  drawStars(ctx, view, th, k, { z: o.starZ, owner: o.owner, ownerRings: o.ownerRings });
  if (o.capitals !== false) for (const p of POWERS) { if (o.only && !o.only.includes(p.key)) continue; const rg = regions.find((r) => r.key === p.key); if (!rg || !rg.stars.some((s) => (s.w ?? 1) > 0.5)) continue; drawCapital(ctx, view, th, k, BYNAME.get(p.cap), th.labelDark ? mix(th.palette[p.key], '#000000', 0.35) : mix(th.palette[p.key], '#ffffff', 0.5)); }
  for (const p of POWERS) { const rg = regions.find((r) => r.key === p.key); if (rg) { const c = BYNAME.get(p.cap); rg.capXY = [view.sx(c.mx), view.sy(c.my)]; } }
  let avoid = []; if (o.labels !== false) avoid = drawTerritoryLabels(ctx, th, k, regions, labels, o);
  if (o.names !== false) drawStarNames(ctx, view, th, k, { max: o.maxNames ?? 24, avoid, size: th.nameSize || o.nameSize, z: o.starZ });
  if (th.scan) { ctx.fillStyle = 'rgba(0,0,0,0.16)'; for (let y = 0; y < H; y += 3 * Math.max(1, Math.round(k / 1.5))) ctx.fillRect(0, y, W, Math.max(1, Math.round(k / 2))); }
  drawVignette(ctx, view, th);
  if (o.after) o.after(ctx, view, th, k, regions, labels);
  if (o.furniture !== false) drawFurniture(ctx, view, th, k, o.title, o.sub);
  return { view, regions, labels };
}
function caption(ctx, text, x, y, k, color, size, weight, font) { ctx.save(); ctx.fillStyle = color || '#e8edf7'; ctx.font = `${weight || 600} ${(size || 11) * k}px ${font || 'Inter'}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(text, x, y); ctx.restore(); }
function tile(parent, x, y, w, h, o) { const c = document.createElement('canvas'); c.width = w; c.height = h; renderMap(c, o); const ctx = parent.getContext('2d'); ctx.drawImage(c, x, y); ctx.strokeStyle = o.frame || 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); return c; }

// ---------- scenes ----------
const SCENES = {};
SCENES.hero = (k) => { const c = document.createElement('canvas'); c.width = 672 * k; c.height = 378 * k; renderMap(c, { k, theme: 'deep', title: 'The Local Stars', sub: 'territory in 2184 · 978 real stars · 5 invented powers' }); return c; };

SCENES.concept = (k) => {
  const pw = 216, ph = 200, gap = 12, capH = 30; const c = document.createElement('canvas'); c.width = 672 * k; c.height = (ph + capH) * k; const ctx = c.getContext('2d'); ctx.fillStyle = '#070b16'; ctx.fillRect(0, 0, c.width, c.height);
  const th = THEMES.deep, cl = claims(); const owner = new Map(); for (const p of POWERS) for (const s of cl.get(p.key)) owner.set(s.id, th.palette[p.key]);
  const common = { k, theme: 'deep', cx: -11, cy: 4, widthLy: 52, furniture: false, labels: false, maxNames: 5, starZ: 1.25, nameSize: 7.6 };
  // 1: claimed stars only
  tile(c, 0, 0, pw * k, ph * k, Object.assign({}, common, { territory: false, owner, ownerRings: true }));
  // 2: reach circles
  tile(c, (pw + gap) * k, 0, pw * k, ph * k, Object.assign({}, common, { territory: false, owner, ownerRings: true, before: (x, view) => { for (const p of POWERS) { x.strokeStyle = rgba(th.palette[p.key], 0.34); x.fillStyle = rgba(th.palette[p.key], 0.05); x.lineWidth = 0.5 * k; for (const s of cl.get(p.key)) { x.beginPath(); x.arc(view.sx(s.mx), view.sy(s.my), p.reach * 0.62 * view.ppl, 0, 7); x.fill(); x.stroke(); } } } }));
  // 3: final
  tile(c, (pw + gap) * 2 * k, 0, pw * k, ph * k, Object.assign({}, common, { labels: true, maxLabel: 10 }));
  const caps = ['1  You say who holds each star', '2  Every held star gets a reach', '3  The border is drawn for you']; caps.forEach((t, i) => caption(ctx, t, ((pw + gap) * i + 2) * k, (ph + 19) * k, k, '#dfe6f5', 10.5, 600));
  return c;
};

// change over time: Sol expands as a wave, then Vega advances into Sol's western stars
function weightAt(year) {
  const sun = BYNAME.get('Sun'), vega = BYNAME.get('Vega');
  return (key, s) => {
    const dSun = Math.hypot(s.mx - sun.mx, s.my - sun.my);
    const tWar = 2166 + (dSun < 14 && s.mx < -3.5 ? (22 - Math.hypot(s.mx - vega.mx, s.my - vega.my)) * -1.1 + 14 : 1e9); // nearer to Vega falls first
    if (key === 'sol') { const grow = smooth((year - (2096 + dSun * 6)) / 7); if (dSun < 14 && s.mx < -3.5) return grow * (1 - smooth((year - tWar) / 5)); return grow; }
    return 1;
  };
}
function vegaGains(year) { const sun = BYNAME.get('Sun'), vega = BYNAME.get('Vega'); const out = []; for (const s of claims().get('sol')) { if (s.mx < -3.5) { const tWar = 2166 + (22 - Math.hypot(s.mx - vega.mx, s.my - vega.my)) * -1.1 + 14; const w = smooth((year - tWar) / 5); if (w > 0) out.push({ mx: s.mx, my: s.my, id: s.id, w }); } } return out; }
SCENES.change = (k) => {
  const pw = 330, ph = 186, gap = 12, capH = 26; const c = document.createElement('canvas'); c.width = 672 * k; c.height = (2 * (ph + capH) + 4) * k; const ctx = c.getContext('2d'); ctx.fillStyle = '#070b16'; ctx.fillRect(0, 0, c.width, c.height);
  const th = THEMES.deep; const frames = [[2140, '2140  The Commonwealth is still small'], [2165, '2165  It has spread outward, star by star'], [2176, '2176  War: the Concord front sweeps east'], [2190, '2190  The new border after the peace']];
  frames.forEach(([yr, text], i) => {
    const col = i % 2, row = Math.floor(i / 2), x = col * (pw + gap) * k, y = row * (ph + capH) * k;
    const regs = baseRegions(th, weightAt(yr)); const vg = regs.find((r) => r.key === 'vega'); vg.stars = vg.stars.concat(vegaGains(yr));
    tile(c, x, y, pw * k, ph * k, { k, theme: 'deep', cx: -9, cy: 3, widthLy: 62, furniture: false, regions: regs, maxNames: 7, maxLabel: 10, only: ['sol', 'vega', 'errai', 'dalim', 'alch'],
      after: (cx2, view) => { if (yr !== 2176) return; // front arrows
        cx2.save(); cx2.strokeStyle = 'rgba(255,225,225,0.95)'; cx2.fillStyle = 'rgba(255,225,225,0.95)'; cx2.lineWidth = 1.3 * k; const arrows = [[-15.5, 7.5, -9.5, 5.2], [-15.2, 2.2, -9.4, 0.6], [-14, 12.2, -8.6, 10.2]]; for (const [a, b, c2, d] of arrows) { const x1 = view.sx(a), y1 = view.sy(b), x2 = view.sx(c2), y2 = view.sy(d), an = Math.atan2(y2 - y1, x2 - x1); cx2.beginPath(); cx2.moveTo(x1, y1); cx2.lineTo(x2, y2); cx2.stroke(); cx2.beginPath(); cx2.moveTo(x2 + Math.cos(an) * 3 * k, y2 + Math.sin(an) * 3 * k); cx2.lineTo(x2 + Math.cos(an + 2.5) * 4.2 * k, y2 + Math.sin(an + 2.5) * 4.2 * k); cx2.lineTo(x2 + Math.cos(an - 2.5) * 4.2 * k, y2 + Math.sin(an - 2.5) * 4.2 * k); cx2.fill(); } cx2.restore(); } });
    caption(ctx, text, x + 2 * k, y + (ph + 17) * k, k, '#dfe6f5', 10.5, 600);
  });
  return c;
};

SCENES.status = (k) => {
  const pw = 216, ph = 150, gap = 12, capH = 40; const c = document.createElement('canvas'); c.width = 672 * k; c.height = (2 * (ph + capH)) * k; const ctx = c.getContext('2d'); ctx.fillStyle = '#070b16'; ctx.fillRect(0, 0, c.width, c.height);
  const th = THEMES.deep, cl = claims(); const common = { k, theme: 'deep', cx: -10.5, cy: 3.5, widthLy: 50, furniture: false, labels: false, maxNames: 3, capitals: true, nameSize: 7.4 };
  const R = (key, stars, extra, more) => Object.assign({ key, team: key, reach: POWERS.find((p) => p.key === key.split('-')[0]).reach, T: 0.3, stars: stars.map((s) => ({ mx: s.mx, my: s.my, id: s.id })), style: styleFor(th, key.split('-')[0], extra) }, more || {});
  const sol = cl.get('sol'), vega = cl.get('vega'), west = sol.filter((s) => s.mx < -5.5), east = sol.filter((s) => s.mx >= -5.5);
  const tiles = [
    ['Held', 'Solid colour inside a glowing edge', [R('sol', sol), R('vega', vega)]],
    ['Occupied', 'Owner’s colour with the occupier’s hatching', [R('sol', east), R('vega', vega), R('sol-occ', west, { fill: 'hatch', color2: th.palette.vega, hatchGap: 5, hatchW: 1.2, hatchA: 0.85, lineW: 0.5 }, { team: 'solocc' })]],
    ['Disputed', 'Stripes of both colours', [R('sol', east), R('vega', vega), R('sol-dis', west, { fill: 'stripes', color2: th.palette.vega, stripeW: 4, base: 0.3, glow: 0.2, lineW: 0.5, lineColor: '#ffffff', lineA: 0.5 }, { team: 'soldis' })]],
    ['Sphere of influence', 'A soft outer line beyond the border', [R('sol', sol), R('vega', vega), R('sol-inf', sol, { fill: 'flat', base: 0.05, lineW: 0.55, lineA: 0.75, outer: 0, flatEdge: 0 }, { compete: false, rivals: [], reach: 10.5, T: 0.3 })]],
    ['Neutral zone', 'An agreed gap that nobody holds', [R('sol', sol, null, { gap: 0.42 }), R('vega', vega, null, { gap: 0.42 })]],
    ['Alliance and sectors', 'One outline round allies, thin lines inside', null],
  ];
  // alliance + sectors
  const sectors = [0, 1, 2].map((i) => sol.filter((s) => { const a = (Math.atan2(s.my, s.mx) + Math.PI * 2 + 0.6) % (Math.PI * 2); return Math.floor(a / ((Math.PI * 2) / 3)) === i; }));
  tiles[5][2] = [...sectors.map((st, i) => R('sol-s' + i, st, { lineW: 0.45, lineA: 0.55, outer: 0, glow: 0.12, base: 0.13 }, { team: 'sol-s' + i, rivalsAll: true })), R('vega', vega),
    R('sol-outer', sol, { fill: 'none', base: 0, glow: 0, lineW: 1.05, outer: 0.2 }, { compete: false, rivals: ['vega'] }),
    R('sol-ally', sol.concat(vega), { fill: 'none', base: 0, glow: 0, lineW: 0, lineA: 0, outer: 0, line2: { off: -4.2, w: 0.9, a: 0.95, color: '#ffffff' } }, { compete: false, rivals: [], T: 0.3 })];
  tiles.forEach(([name, sub, regs], i) => {
    const col = i % 3, row = Math.floor(i / 3), x = col * (pw + gap) * k, y = row * (ph + capH) * k;
    tile(c, x, y, pw * k, ph * k, Object.assign({}, common, { regions: regs, only: ['sol', 'vega'], after: (cx2, view) => { if (name !== 'Neutral zone') return; cx2.save(); cx2.font = `600 ${6.2 * k}px Rajdhani`; cx2.fillStyle = 'rgba(225,232,245,0.8)'; cx2.translate(view.sx(-11.6), view.sy(4.4)); cx2.rotate(-1.25); cx2.textAlign = 'center'; let xx = -32 * k; for (const ch of 'NEUTRAL ZONE') { cx2.fillText(ch, xx, 0); xx += cx2.measureText(ch).width + 2.2 * k; } cx2.restore(); } }));
    caption(ctx, name, x + 2 * k, y + (ph + 16) * k, k, '#eef2fb', 10.5, 600); caption(ctx, sub, x + 2 * k, y + (ph + 29) * k, k, '#9fabc4', 8.4, 400);
  });
  return c;
};

SCENES.themes = (k) => {
  const pw = 330, ph = 186, gap = 12, capH = 24; const c = document.createElement('canvas'); c.width = 672 * k; c.height = 3 * (ph + capH) * k; const ctx = c.getContext('2d'); ctx.fillStyle = '#10131a'; ctx.fillRect(0, 0, c.width, c.height);
  ['deep', 'atlas', 'holo', 'chart', 'command', 'blueprint'].forEach((t, i) => { const col = i % 2, row = Math.floor(i / 2), x = col * (pw + gap) * k, y = row * (ph + capH) * k; tile(c, x, y, pw * k, ph * k, { k, theme: t, cx: -5, cy: 0, widthLy: 92, furniture: false, maxNames: 9, maxLabel: 9.5, starZ: 1.1 }); caption(ctx, THEMES[t].name, x + 2 * k, y + (ph + 16) * k, k, '#eef2fb', 10.5, 600); });
  return c;
};

SCENES.tilt = (k) => {
  const W = 672 * k, H = 400 * k, c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d'); const th = THEMES.deep;
  const view0 = mkView(0, 0, 100, W, H); drawBackground(ctx, view0, th, k, 5);
  // flat floor: territory + grid, drawn top-down then laid over with an affine tilt
  const FW = 1160 * k, floor = document.createElement('canvas'); floor.width = FW; floor.height = FW; const fctx = floor.getContext('2d'); const fview = mkView(-3, 0, 116, FW, FW);
  drawGrid(fctx, fview, Object.assign({}, th, { grid: 'rgba(140,175,245,0.34)', gridText: null, gridW: 0.6 }), k * 1.2);
  const regs = baseRegions(th); regs.forEach((r) => { r.T = 0.26; }); const cell = Math.max(2, Math.round(k)); const fld = computeFields(fview, regs, cell, 1.5); const D = signedDistance(fld, regs); const sh = shadeTerritory(fview, fld, D, regs, k * 1.25); fctx.drawImage(sh.canvas, 0, 0);
  { const g = fctx.createRadialGradient(fview.sx(-3), fview.sy(0), 47 * fview.ppl, fview.sx(-3), fview.sy(0), 57 * fview.ppl); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); fctx.globalCompositeOperation = 'destination-in'; fctx.fillStyle = g; fctx.fillRect(0, 0, FW, FW); fctx.globalCompositeOperation = 'source-over'; }
  const tiltDeg = 58, az = -0.38, ct = Math.cos((tiltDeg * Math.PI) / 180), stn = Math.sin((tiltDeg * Math.PI) / 180), ca = Math.cos(az), sa = Math.sin(az), sc = (W / 104) / fview.ppl;
  const ox = W * 0.5, oy = H * 0.57; const proj = (mx, my, h) => { const px = (mx - fview.cx) * fview.ppl, py = -(my - fview.cy) * fview.ppl; const rx = px * ca - py * sa, ry = px * sa + py * ca; return [ox + rx * sc, oy + ry * sc * ct - h * fview.ppl * sc * stn]; };
  ctx.save(); ctx.setTransform(ca * sc, sa * sc * ct, -sa * sc, ca * sc * ct, ox, oy); ctx.drawImage(floor, -FW / 2, -FW / 2); ctx.restore();
  const owner = new Map(); const cl = claims(); for (const p of POWERS) for (const s of cl.get(p.key)) owner.set(s.id, th.palette[p.key]);
  const caps = new Set(POWERS.map((p) => p.cap));
  const list = STARS.filter((s) => Math.hypot(s.mx + 3, s.my) < 50 && (Math.abs(s.h) < 26 || caps.has(s.name))).map((s) => ({ s, base: proj(s.mx, s.my, 0), top: proj(s.mx, s.my, s.h) })).sort((a, b) => a.base[1] - b.base[1]);
  for (const { s, base, top } of list) {
    const col = CLS[s.cls] || CLS['?'], r = starR(s.mag, k, 1.05), oc = owner.get(s.id), stalk = caps.has(s.name) || (PROPER.test(s.name) && s.mag < 7) || s.mag < 4.6;
    if (stalk) {
      ctx.strokeStyle = oc ? rgba(mix(oc, '#ffffff', 0.25), 0.78) : 'rgba(185,205,245,0.5)'; ctx.lineWidth = 0.65 * k; if (s.h < 0) ctx.setLineDash([1.6 * k, 1.6 * k]); ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.lineTo(top[0], top[1]); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = oc ? rgba(mix(oc, '#ffffff', 0.3), 0.9) : 'rgba(190,210,245,0.7)'; ctx.lineWidth = 0.6 * k; ctx.beginPath(); ctx.ellipse(base[0], base[1], 2.6 * k, 2.6 * k * ct, 0, 0, 7); ctx.stroke();
    }
    const dim = (s.h < 0 ? 0.6 : 1) * (stalk ? 1 : 0.5); if (r > 0.8 * k && stalk) { const gr = r * 4.4; const g = ctx.createRadialGradient(top[0], top[1], 0, top[0], top[1], gr); g.addColorStop(0, rgba(col, 0.55)); g.addColorStop(0.3, rgba(col, 0.16)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(top[0], top[1], gr, 0, 7); ctx.fill(); }
    ctx.globalAlpha = dim; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(top[0], top[1], stalk ? r * 1.15 : r * 0.8, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  }
  ctx.font = `500 ${7.6 * k}px Inter`; ctx.textBaseline = 'middle'; const boxes = [];
  for (const { s, top } of list.filter((e) => caps.has(e.s.name) || (PROPER.test(e.s.name) && e.s.mag < 7)).sort((a, b) => (caps.has(b.s.name) ? 1 : 0) - (caps.has(a.s.name) ? 1 : 0) || a.s.mag - b.s.mag).slice(0, 22)) { const t = top; const txt = s.name + (Math.abs(s.h) >= 0.5 ? `  ${s.h > 0 ? '+' : '−'}${Math.abs(s.h).toFixed(0)}` : ''); const w = ctx.measureText(txt).width, b = [t[0] + 5 * k, t[1] - 5.5 * k, t[0] + 5 * k + w, t[1] + 5.5 * k]; if (b[2] > W - 4 * k || b[1] < 40 * k || boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue; boxes.push(b); ctx.strokeStyle = 'rgba(4,7,16,0.85)'; ctx.lineWidth = 2.4 * k; ctx.lineJoin = 'round'; ctx.strokeText(txt, t[0] + 5 * k, t[1]); ctx.fillStyle = 'rgba(226,234,250,0.96)'; ctx.fillText(txt, t[0] + 5 * k, t[1]); }
  drawVignette(ctx, view0, th);
  ctx.textBaseline = 'alphabetic'; ctx.fillStyle = 'rgba(205,216,240,0.92)'; ctx.font = `600 ${11 * k}px Rajdhani`; let x = 14 * k; for (const ch of 'TILT VIEW') { ctx.fillText(ch, x, 22 * k); x += ctx.measureText(ch).width + 2.2 * k; } ctx.globalAlpha = 0.7; ctx.font = `${7.5 * k}px "JetBrains Mono"`; ctx.fillText('territory lies on the floor · stars stand at their true height, in light-years', 14 * k, 33 * k); ctx.globalAlpha = 1;
  return c;
};

window.MOCK = { prep, SCENES, renderMap, THEMES, POWERS, claims, baseRegions, BYNAME: () => BYNAME, weightAt, vegaGains };
