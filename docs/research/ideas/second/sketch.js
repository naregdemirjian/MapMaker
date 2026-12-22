'use strict';
// The sketchbook's try-out page (D661). Draw, write, that's all: a drag is the pencil, typing is words, the right
// button rubs out, a colour pencil's click fills what is closed in. No tools to choose, nothing to save or file.
const D = window.DATA, $ = (q) => document.querySelector(q);
const el = (t, c, p) => { const e = document.createElement(t); if (c) e.className = c; if (p) p.appendChild(e); return e; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), RAD = Math.PI / 180, hyp = Math.hypot;
const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + clamp(lat, -84, 84) * RAD / 2));
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };
const KEEP = 'sketchbook-try-1', RUBBER = 9;
// The pencils: on light paper, on night paper.
const PENS = [['#3b372f', '#e9e2d2', 'Pencil'], ['#b5432f', '#ea8c74', 'Red'], ['#cc7722', '#ebb072', 'Orange'], ['#b3921c', '#dcc56c', 'Yellow'], ['#53803f', '#9cc786', 'Green'], ['#2e6e9e', '#86b8e2', 'Blue'], ['#77529a', '#bca2de', 'Violet']];
const S = { pages: [], cur: 0, pen: 0, dark: false, width: null, next: 1 };
const nid = () => S.next++, ink = (c) => PENS[c][S.dark ? 1 : 0];
const page = () => S.pages[S.cur], mapOf = (id) => (id ? page().maps.find((m) => m.id === id) : null);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// ---- noise: what makes a line a pencil's and not a ruler's -------------------------------------------------------
const N = new Float32Array(1024); { let s = 7; for (let i = 0; i < 1024; i++) { s = (s * 16807) % 2147483647; N[i] = s / 2147483647; } }
const wob = (x) => { x += 9000; const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return N[i & 1023] * (1 - u) + N[(i + 1) & 1023] * u; };
const wob2 = (x, y) => { const j = Math.floor(y + 9000), f = y + 9000 - j, u = f * f * (3 - 2 * f); return wob(x + N[j & 1023] * 700) * (1 - u) + wob(x + N[(j + 1) & 1023] * 700) * u; };
const grains = {};
/** A pencil's colour with the paper's tooth in it. */
function grain(col, g, scale) {
  let c = grains[col];
  if (!c) {
    c = grains[col] = canvas(192, 192); const x = c.getContext('2d'), d = x.createImageData(192, 192), [r, gr, b] = rgb(col); let s = 11;
    for (let i = 0; i < d.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = s / 2147483647; d.data[i] = r; d.data[i + 1] = gr; d.data[i + 2] = b; d.data[i + 3] = v < .13 ? 120 : 196 + v * 59; }
    x.putImageData(d, 0, 0);
  }
  const p = g.createPattern(c, 'repeat'); p.setTransform(new DOMMatrix().scale(.7 / scale)); return p;
}
/** Coloured-pencil shading, as strengths 0 to 1: slanting strokes, close together. */
const HATCH = (() => {
  const c = canvas(256, 256), g = c.getContext('2d', { willReadFrequently: true }); g.lineCap = 'round'; let s = 23; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 620; i++) { const x = r() * 256, y = r() * 256, L = 30 + r() * 60, a = -0.86 + (r() - .5) * .1, w = 1 + r() * 2.2; g.strokeStyle = `rgba(0,0,0,${.12 + r() * .2})`; g.lineWidth = w; for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * L, y + oy + Math.sin(a) * L); g.stroke(); } }
  const d = g.getImageData(0, 0, 256, 256).data, o = new Float32Array(65536); for (let i = 0; i < 65536; i++) o[i] = .4 + .6 * d[i * 4 + 3] / 255 - (r() < .1 ? .12 : 0); return o;
})();

// ---- lines ---------------------------------------------------------------------------------------------------------
function resample(p, step) {
  const o = [p[0]]; let left = step;
  for (let i = 1; i < p.length; i++) { let [x, y] = p[i - 1]; const [X, Y] = p[i]; let d = hyp(X - x, Y - y); while (d >= left && d > 0) { x += (X - x) * left / d; y += (Y - y) * left / d; o.push([x, y]); d = hyp(X - x, Y - y); left = step; } left -= d; }
  const e = p[p.length - 1], l = o[o.length - 1]; if (hyp(e[0] - l[0], e[1] - l[1]) > .4) o.push(e); return o;
}
function soften(p, times) { for (let k = 0; k < times; k++) p = p.map((q, i) => (i && i < p.length - 1 ? [(p[i - 1][0] + 2 * q[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * q[1] + p[i + 1][1]) / 4] : q)); return p; }
const round1 = (p) => p.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
/** A pencil line's shape: a little thinner at its ends, never quite even. */
function lineShape(p, w) {
  const P = new Path2D(), n = p.length;
  if (n === 1) { P.arc(p[0][0], p[0][1], w * .62, 0, 7); return P; }
  const len = [0]; for (let i = 1; i < n; i++) len[i] = len[i - 1] + hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  const tot = len[n - 1], tap = Math.max(1, Math.min(14, tot * .25)), L = [], R = [], seed = p[0][0] * .37 + p[0][1];
  for (let i = 0; i < n; i++) {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = hyp(dx, dy) || 1;
    const r = w / 2 * (.55 + .45 * Math.min(1, Math.min(len[i], tot - len[i]) / tap)) * (.84 + .32 * wob(len[i] * .06 + seed));
    L.push([p[i][0] - dy / d * r, p[i][1] + dx / d * r]); R.push([p[i][0] + dy / d * r, p[i][1] - dx / d * r]);
  }
  const run = (q) => { for (let i = 1; i < q.length - 1; i++) P.quadraticCurveTo(q[i][0], q[i][1], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2); P.lineTo(...q[q.length - 1]); };
  P.moveTo(...L[0]); run(L); R.reverse(); P.lineTo(...R[0]); run(R); P.closePath(); return P;
}
function headOf(p, w) {
  const e = p[p.length - 1]; let i = p.length - 1; while (i > 0 && hyp(p[i][0] - e[0], p[i][1] - e[1]) < 16) i--;
  const a = Math.atan2(e[1] - p[i][1], e[0] - p[i][0]), L = 11 + w * 1.6;
  return [-1, 1].map((s) => lineShape([[e[0] - Math.cos(a + s * .46) * L, e[1] - Math.sin(a + s * .46) * L], [e[0] - Math.cos(a + s * .3) * L * .5, e[1] - Math.sin(a + s * .3) * L * .5], e], w));
}
function drawLine(g, l, scale) {
  const shapes = l._ ??= [lineShape(l.p, l.w), ...(l.a ? headOf(l.p, l.w) : [])];
  g.fillStyle = grain(ink(l.c), g, scale); for (const s of shapes) g.fill(s);
}
const plain = (o) => JSON.parse(JSON.stringify(o, (k, v) => (k === '_' ? undefined : v)));

// ---- maps ----------------------------------------------------------------------------------------------------------
const unpack = (a, from = 0) => { const o = []; let x = 0, y = 0; for (let i = from; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o.push([x / 100, y / 100]); } return o; };
const COAST = D.coast.map((a) => unpack(a)), BORDER = D.border.map((a) => ({ of: [a[0], a[1]], p: unpack(a, 2) })), RIVER = D.river.map((a) => unpack(a));
const LANDS = D.lands.map(([name, x, y, area, isl]) => ({ name, at: [x / 100, y / 100], area, isl: unpack2(isl) })), CITY = D.city.map(([name, x, y]) => ({ name, at: [x / 100, y / 100] }));
function unpack2(a) { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i] / 100, a[i + 1] / 100]); return o; }
/** Where a place lies on a map (in the map's own measure). */
const place = (m) => { const v = m.v, y0 = merc(v.lat); return ([lon, lat]) => [v.x + v.k * (lon - v.lon) * RAD, v.y - v.k * (merc(lat) - y0)]; };
const paths = new Map();
function pathsOf(m) {
  const key = [m.kind, m.w, m.h, m.v.x, m.v.y, m.v.lon, m.v.lat, m.v.k].join(); let c = paths.get(key); if (c) return c;
  const at = place(m), rough = (q) => { const [x, y] = at(q); return [x + (wob2(x * .11, y * .11) - .5) * 1.5, y + (wob2(x * .11 + 50, y * .11) - .5) * 1.5]; };
  const add = (P, q, shut) => { let a = 1e9, b = -1e9, c2 = 1e9, d = -1e9; const r = q.map((z) => { const w = rough(z); a = Math.min(a, w[0]); b = Math.max(b, w[0]); c2 = Math.min(c2, w[1]); d = Math.max(d, w[1]); return w; }); if (b < -30 || a > m.w + 30 || d < -30 || c2 > m.h + 30 || (shut && b - a < 1.5 && d - c2 < 1.5)) return; r.forEach((w, i) => (i ? P.lineTo(...w) : P.moveTo(...w))); if (shut) P.closePath(); };
  c = { coast: new Path2D(), river: new Path2D(), at };
  if (m.kind !== 'sea') { for (const r of COAST) add(c.coast, r, true); if (m.v.k > 260) for (const r of RIVER) add(c.river, r); }
  c.arcs = m.kind !== 'earth' ? [] : BORDER.map((b, i) => { const p = resample(b.p.map(rough), 2.5), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return { i, p, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; }).filter((a) => a.x1 > -20 && a.y1 > -20 && a.x0 < m.w + 20 && a.y0 < m.h + 20);
  paths.set(key, c); return c;
}
const scratchA = canvas(8, 8);
/** The borders still there: every border is a piece of its own, from one meeting point to the next. */
function borderPath(m) {
  const P = new Path2D(), run = (p, a, b) => { if (b <= a) return; P.moveTo(...p[a]); for (let i = a + 1; i <= b; i++) P.lineTo(...p[i]); };
  for (const a of pathsOf(m).arcs) { let from = 0; for (const [u, v] of m.cut[a.i] ?? []) { run(a.p, from, u); from = v; } run(a.p, from, a.p.length - 1); }
  return P;
}
const addCut = (list, a, b) => { const o = []; for (const [u, v] of list) { if (v < a - 1 || u > b + 1) o.push([u, v]); else { a = Math.min(a, u); b = Math.max(b, v); } } o.push([a, b]); return o.sort((p, q) => p[0] - q[0]); };
function rubBorders(m, x, y, r, was) {
  let hit = false;
  for (const a of pathsOf(m).arcs) {
    if (x < a.x0 - r || x > a.x1 + r || y < a.y0 - r || y > a.y1 + r) continue;
    for (let i = 0; i < a.p.length; i++) { if ((a.p[i][0] - x) ** 2 + (a.p[i][1] - y) ** 2 >= r * r) continue; let j = i; while (j + 1 < a.p.length && (a.p[j + 1][0] - x) ** 2 + (a.p[j + 1][1] - y) ** 2 < r * r) j++; was[a.i] ??= m.cut[a.i] ?? []; m.cut[a.i] = addCut(m.cut[a.i] ?? [], i, j); hit = true; i = j; }
  }
  return hit;
}
/** After rubbing: crumbs go, and a border only nicked where it meets the one rubbed out is whole again. */
function settle(m, was) {
  const arcs = pathsOf(m).arcs, step = 2.5 * m.s, left = {}, nick = [];
  let real = false;
  for (const id of Object.keys(was)) {
    const a = arcs.find((q) => q.i === +id), n = a.p.length - 1; let cut = m.cut[id]; const old = was[id];
    const fresh = cut.filter(([u, v]) => !old.some(([p, q]) => p <= u && q >= v)), long = Math.max(0, ...fresh.map(([u, v]) => (v - u) * step)), share = cut.reduce((t, [u, v]) => t + v - u, 0) / Math.max(1, n);
    if (long < 34 && share < .5 && fresh.every(([u, v]) => u === 0 || v === n)) nick.push(id); else real = true;
    let from = 0; const keep = []; for (const [u, v] of [...cut, [n, n]]) { if ((u - from) * step >= 22) keep.push([from, u]); from = Math.max(from, v); }
    left[id] = []; let at = 0; for (const [u, v] of keep) { if (u > at) left[id].push([at, u]); at = v; } if (at < n) left[id].push([at, n]);
  }
  for (const id of Object.keys(left)) { const c = real && nick.includes(id) ? was[id] : nick.includes(id) ? m.cut[id] : left[id]; if (c.length) m.cut[id] = c; else delete m.cut[id]; }
}
function flood(open, lab, W, H, start, id) {
  const st = [start]; let n = 0, edge = false;
  while (st.length) {
    const i = st.pop(); if (lab[i] || !open[i]) continue; const y = (i / W) | 0, row = y * W; let a = i - row, b = a;
    while (a > 0 && open[row + a - 1] && !lab[row + a - 1]) a--; while (b < W - 1 && open[row + b + 1] && !lab[row + b + 1]) b++;
    if (a === 0 || b === W - 1 || y === 0 || y === H - 1) edge = true;
    for (let x = a; x <= b; x++) { lab[row + x] = id; n++; }
    for (const q of [row - W, row + W]) { if (q < 0 || q >= W * H) continue; let on = false; for (let x = a; x <= b; x++) { const k = q + x, o = open[k] && !lab[k]; if (o && !on) st.push(k); on = o; } }
  }
  return { n, edge };
}
const boxes = new WeakMap(), lineBox = (l) => { let b = boxes.get(l.p); if (!b) { b = [1e9, 1e9, -1e9, -1e9]; for (const [x, y] of l.p) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } boxes.set(l.p, b); } return b; };
const meets = (a, b) => { const A = lineBox(a), B = lineBox(b), r = 9; if (A[0] > B[2] + r || B[0] > A[2] + r || A[1] > B[3] + r || B[1] > A[3] + r) return false; const q = b.p.filter((_, i) => i % 2 === 0 || i === b.p.length - 1); return a.p.some((p, i) => (i % 2 === 0 || i === a.p.length - 1) && q.some((z) => hyp(p[0] - z[0], p[1] - z[1]) < r)); };
let together = null;
/** The drawings of a page: lines that touch are one drawing. */
function drawings(pg) {
  if (together?.pg === pg) return together.list; const left = new Set(pg.lines.filter((l) => !l.on)), list = [];
  for (const l of left) { left.delete(l); const g = [l]; for (let i = 0; i < g.length; i++) for (const q of left) if (meets(g[i], q)) { left.delete(q); g.push(q); } const b = [1e9, 1e9, -1e9, -1e9]; for (const q of g) { const c = lineBox(q); b[0] = Math.min(b[0], c[0]); b[1] = Math.min(b[1], c[1]); b[2] = Math.max(b[2], c[2]); b[3] = Math.max(b[3], c[3]); } list.push({ lines: g, b }); }
  together = { pg, list }; return list;
}
const inBox = (b, x, y, r = 0) => x >= b[0] - r && y >= b[1] - r && x <= b[2] + r && y <= b[3] + r;
const inside = (p, x, y) => { let o = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) o = !o; return o; };
const SEA = 65535, LAND = 65534;
/**
 * What is closed in by what: the lands of a map (or the closed shapes of the bare page). Lines are walls: coasts, the
 * borders not rubbed out, and what was drawn. Each touch of colour fills the land it lies in, up to its walls.
 */
function regions(m, pg) {
  const holder = m ?? pg; if (holder._ && (!holder._.stale || act?.kind === 'rub')) return holder._;
  const tints = pg.tints.filter((t) => t.on === (m ? m.id : 0)), lines = m ? pg.lines.filter((l) => l.on === m.id && !l.a) : drawings(pg).filter((g) => tints.some((t) => inBox(g.b, t.x, t.y))).flatMap((g) => g.lines).filter((l) => !l.a);
  let x0 = 0, y0 = 0, w = m?.w ?? 0, h = m?.h ?? 0;
  if (!m) { if (!tints.length) return (holder._ = { none: true }); let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const l of lines) for (const [x, y] of l.p) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); } if (b < a) return (holder._ = { none: true }); x0 = a - 14; y0 = c - 14; w = b - a + 28; h = d - c + 28; }
  const rs = Math.min(1, Math.sqrt(1.15e6 / (w * h))), W = Math.ceil(w * rs), H = Math.ceil(h * rs), c = scratchA; c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }), P = m ? pathsOf(m) : null, set = () => g.setTransform(rs, 0, 0, rs, -x0 * rs, -y0 * rs), n = W * H;
  let land = null;
  if (m && m.kind !== 'sea') { set(); g.fill(P.coast, 'evenodd'); land = g.getImageData(0, 0, W, H).data; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); }
  set(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#000';
  if (m?.kind === 'earth') { g.lineWidth = 1.9 / rs; g.stroke(borderPath(m)); }
  if (land) { g.lineWidth = 1.5 / rs; g.stroke(P.coast); }
  g.lineWidth = Math.max(2.8, 2.6 / rs);
  for (const l of lines) { g.beginPath(); l.p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
  const px = g.getImageData(0, 0, W, H).data, wall = new Uint8Array(n), open = new Uint8Array(n), lab = new Uint16Array(n);
  for (let i = 0; i < n; i++) { wall[i] = px[i * 4 + 3] > 80 ? 1 : 0; open[i] = !wall[i] && (!land || land[i * 4 + 3] > 127) ? 1 : 0; }
  if (!land) { for (let x = 0; x < W; x++) { flood(open, lab, W, H, x, SEA); flood(open, lab, W, H, (H - 1) * W + x, SEA); } for (let y = 0; y < H; y++) { flood(open, lab, W, H, y * W, SEA); flood(open, lab, W, H, y * W + W - 1, SEA); } }
  const spot = (x, y) => { const cx = Math.round((x - x0) * rs), cy = Math.round((y - y0) * rs); for (let r = 0; r < 7; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const X = cx + dx, Y = cy + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && open[Y * W + X]) return Y * W + X; } return -1; };
  const seeds = [...tints].sort((a, b) => b.id - a.id), used = [], at = P?.at;
  for (const t of seeds) { const i = spot(t.x, t.y); if (i < 0 || lab[i]) continue; used.push(t); flood(open, lab, W, H, i, used.length); }
  // (A country's islands go with it, unless they have a colour of their own.)
  if (m?.kind === 'earth' && used.length) for (const L of LANDS) { if (!L.isl.length) continue; const [x, y] = at(L.at); if (x < 0 || y < 0 || x > w || y > h) continue; const i = spot(x, y), id = i < 0 ? 0 : lab[i]; if (!id || id >= LAND) continue; for (const q of L.isl) { const [a, b] = at(q); if (a < 0 || b < 0 || a >= w || b >= h) continue; const j = spot(a, b); if (j >= 0 && !lab[j]) flood(open, lab, W, H, j, id); } }
  if (m?.kind === 'sea') for (let i = 0; i < n; i++) if (open[i] && !lab[i]) lab[i] = LAND;
  // The colour goes under the lines, so that no white seam is left beside them.
  for (let k = 0; k < Math.ceil(3 * rs) + 1; k++) { const add = []; for (let y = 1; y < H - 1; y++) for (let i = y * W + 1, e = y * W + W - 1; i < e; i++) { if (lab[i] || !wall[i]) continue; const q = [lab[i - 1], lab[i + 1], lab[i - W], lab[i + W]].find((v) => v && v !== SEA); if (q) add.push(i, q); } for (let j = 0; j < add.length; j += 2) lab[add[j]] = add[j + 1]; }
  const tint = canvas(W, H), tg = tint.getContext('2d'), d = tg.createImageData(W, H), cols = used.map((t) => rgb(ink(t.c))), lc = rgb(landInk()), k = S.dark ? 116 : 152;
  for (let i = 0; i < n; i++) {
    const id = lab[i]; if (!id || id === SEA) continue; const o = i * 4;
    if (id === LAND) { d.data[o] = lc[0]; d.data[o + 1] = lc[1]; d.data[o + 2] = lc[2]; d.data[o + 3] = 255; continue; }
    const q = cols[id - 1], x = i % W, y = (i / W) | 0, a = HATCH[((y / rs) & 255) * 256 + ((x / rs) & 255)] * k / 255;
    if (m?.kind === 'sea') { for (let j = 0; j < 3; j++) d.data[o + j] = lc[j] * (1 - a) + q[j] * a; d.data[o + 3] = 255; } else { d.data[o] = q[0]; d.data[o + 1] = q[1]; d.data[o + 2] = q[2]; d.data[o + 3] = a * 255; }
  }
  tg.putImageData(d, 0, 0);
  const which = (x, y) => { const i = spot(x, y); return i < 0 ? 0 : lab[i]; };
  return (holder._ = { x0, y0, w, h, rs, W, H, wall, lab, land, tint, used, which, spot, n: S.next });
}
const seaInk = () => (S.dark ? '#25282b' : '#dbe0dc'), landInk = () => (S.dark ? '#322f28' : '#f3eddf'), shade = (a) => (S.dark ? `rgba(10,14,20,${a * 1.7})` : `rgba(66,92,112,${a})`);
let HILLS = null; // (the mountains round Europe and the Middle East, how hard a pencil presses; every map of the software has its own)
function hills(g, m, scale) {
  if (!HILLS || m.v.k < 260) return; const k = clamp(scale, .5, 1), W = Math.ceil(m.w * k), H = Math.ceil(m.h * k), c = canvas(W, H), q = c.getContext('2d', { willReadFrequently: true }), at = place(m), [a, b] = [at([-14, 66]), at([90, 8])];
  q.imageSmoothingQuality = 'high'; q.drawImage(HILLS, a[0] * k, a[1] * k, (b[0] - a[0]) * k, (b[1] - a[1]) * k); const d = q.getImageData(0, 0, W, H), [r, gr, bl] = S.dark ? [8, 7, 6] : [86, 76, 58], top = S.dark ? 150 : 108;
  for (let i = 0; i < W * H; i++) { const v = d.data[i * 4 + 3] ? d.data[i * 4] / 255 : 0, x = i % W, y = (i / W) | 0; d.data[i * 4] = r; d.data[i * 4 + 1] = gr; d.data[i * 4 + 2] = bl; d.data[i * 4 + 3] = v * top * (.35 + .75 * HATCH[(y & 255) * 256 + (x & 255)]); }
  q.putImageData(d, 0, 0); g.save(); g.clip(pathsOf(m).coast, 'evenodd'); g.drawImage(c, 0, 0, m.w, m.h); g.restore();
}
const layers = new Map();
/** What never changes on a map: the sea shaded along the coasts and the land below; rivers and coasts above; its torn edge. */
function layersOf(m, scale) {
  const P = pathsOf(m), key = [m.kind, m.full, m.w, m.h, m.v.x, m.v.y, m.v.lon, m.v.lat, m.v.k, scale.toFixed(3), S.dark].join(); let L = layers.get(key); if (L) return L;
  const f = clamp(m.w / 1300, .42, 1), make = (fn) => { const c = canvas(Math.ceil(m.w * scale), Math.ceil(m.h * scale)), g = c.getContext('2d'); g.scale(scale, scale); g.lineJoin = g.lineCap = 'round'; fn(g); return c; };
  L = { f };
  L.under = make((g) => { g.fillStyle = seaInk(); g.fillRect(0, 0, m.w, m.h); if (m.kind === 'sea') return; halo(g, f, () => g.stroke(P.coast)); g.fillStyle = landInk(); g.fill(P.coast, 'evenodd'); hills(g, m, scale); });
  L.over = m.kind === 'sea' ? null : make((g) => { g.strokeStyle = S.dark ? 'rgba(134,184,226,.26)' : 'rgba(46,110,158,.3)'; g.lineWidth = 1.05 * f; g.stroke(P.river); g.strokeStyle = grain(ink(0), g, scale); g.lineWidth = Math.max(.8, 1.45 * f); g.stroke(P.coast); });
  if (!m.full) { const e = (L.edge = new Path2D()), r = 3, pt = (x, y) => [clamp(x + (wob(x * .021 + y * .017) - .5) * 3.4, .5, m.w - .5), clamp(y + (wob(x * .019 + y * .023 + 40) - .5) * 3.4, .5, m.h - .5)], q = []; for (let x = r; x < m.w - r; x += 14) q.push(pt(x, r)); for (let y = r; y < m.h - r; y += 14) q.push(pt(m.w - r, y)); for (let x = m.w - r; x > r; x -= 14) q.push(pt(x, m.h - r)); for (let y = m.h - r; y > r; y -= 14) q.push(pt(r, y)); q.forEach((z, i) => (i ? e.lineTo(...z) : e.moveTo(...z))); e.closePath(); }
  if (layers.size > 24) layers.delete(layers.keys().next().value); layers.set(key, L); return L;
}
const halo = (g, f, stroke) => { for (const [w, a] of [[40, .045], [26, .055], [14, .07], [6, .1]]) { g.lineWidth = w * f; g.strokeStyle = shade(a); stroke(); } };
/** A map as a drawing: the sea shaded along the coasts, the borders in pencil, faint names. */
function mapPicture(m, pg, scale) {
  const R = regions(m, pg), key = [scale.toFixed(3), S.dark, pg.words.filter((w) => w.on === m.id).map((w) => `${w.x},${w.y},${w.t.length}`).join(';')].join('|');
  if (R.pic?.key === key) return R.pic.c;
  const L = layersOf(m, scale), c = canvas(L.under.width, L.under.height), g = c.getContext('2d');
  g.drawImage(L.under, 0, 0); g.scale(scale, scale); g.lineJoin = g.lineCap = 'round';
  if (m.kind === 'sea') { const own = pg.lines.filter((l) => l.on === m.id && !l.a); if (own.length) halo(g, L.f, () => { g.beginPath(); for (const l of own) l.p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }); }
  g.drawImage(R.tint, 0, 0, m.w, m.h);
  if (m.kind === 'earth') { g.globalAlpha = .74; g.strokeStyle = grain(ink(0), g, scale); g.lineWidth = Math.max(.75, 1.25 * L.f); g.stroke(borderPath(m)); g.globalAlpha = 1; }
  if (L.over) g.drawImage(L.over, 0, 0, m.w, m.h);
  if (m.kind === 'earth') names(g, m, pg, R);
  if (L.edge) { g.globalCompositeOperation = 'destination-in'; g.fillStyle = '#000'; g.fill(L.edge); g.globalCompositeOperation = 'source-over'; g.globalAlpha = .5; g.strokeStyle = grain(ink(0), g, scale); g.lineWidth = 1.1; g.stroke(L.edge); g.globalAlpha = 1; }
  R.pic = { key, c }; return c;
}
function names(g, m, pg, R) {
  const at = pathsOf(m).at, deg = (m.v.k * RAD) ** 2, words = pg.words.filter((w) => w.on === m.id), done = [];
  const free = (x, y, w, h) => { if (x - w / 2 < 4 || x + w / 2 > m.w - 4 || y < 10 || y > m.h - 6) return false; for (const q of words) if (Math.abs(q.x - x) < (q.W ?? 90) / 2 + w / 2 && Math.abs(q.y - y) < 14 + h) return false; for (const q of done) if (Math.abs(q[0] - x) < (q[2] + w) / 2 + 5 && Math.abs(q[1] - y) < (q[3] + h) / 2 + 2) return false; done.push([x, y, w, h]); return true; };
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink(0);
  for (const L of [...LANDS].sort((a, b) => b.area - a.area)) {
    const A = L.area * deg * 1.25; if (A < 1500) break; const [x, y] = at(L.at), z = clamp(6.5 + Math.sqrt(A) * .034, 9, 17);
    const id = R.which(x, y); if (id && id < LAND && words.some((w) => R.which(w.x, w.y) === id)) continue;
    g.font = `600 ${z}px Klee`; g.letterSpacing = `${z * .05}px`; if (!free(x, y, g.measureText(L.name).width, z)) continue; g.globalAlpha = .6; g.lineWidth = 3.4; g.strokeStyle = id && id < LAND ? 'rgba(0,0,0,0)' : landInk(); g.strokeText(L.name, x, y); g.globalAlpha = .62; g.fillText(L.name, x, y);
  }
  g.letterSpacing = '0px'; if (m.v.k > 900) for (const q of CITY) { const [x, y] = at(q.at); g.font = '600 10.5px Klee'; const w = g.measureText(q.name).width; if (!free(x + w / 2 + 6, y, w + 10, 9)) continue; g.globalAlpha = .55; g.beginPath(); g.arc(x, y, 1.8, 0, 7); g.fill(); g.textAlign = 'left'; g.globalAlpha = .5; g.fillText(q.name, x + 5, y); g.textAlign = 'center'; }
  g.globalAlpha = 1;
}

// ---- the page drawn --------------------------------------------------------------------------------------------------
const base = $('#base'), live = $('#live'), bg = base.getContext('2d'), lg = live.getContext('2d'), words = $('#words'), sheet = $('#sheet');
let dpr = 1, vw = 100, vh = 100, z = 1, sy = 0, asked = 0;
const imgs = {}; const picture = (src) => { let i = imgs[src]; if (!i) { i = imgs[src] = new Image(); i.onload = () => paint(); i.src = src; } return i; };
function drawPage(g, pg, scale) {
  for (const p of pg.pics) { const i = picture(p.src); if (i.complete) g.drawImage(i, p.x, p.y, p.w, p.h); }
  const R = pg.tints.some((t) => !t.on) ? regions(null, pg) : null; if (R && !R.none) g.drawImage(R.tint, R.x0, R.y0, R.w, R.h);
  for (const m of pg.maps) { g.drawImage(mapPicture(m, pg, scale * m.s), m.x, m.y, m.w * m.s, m.h * m.s); g.save(); g.translate(m.x, m.y); g.scale(m.s, m.s); for (const l of pg.lines) if (l.on === m.id) drawLine(g, l, scale * m.s); g.restore(); }
  for (const l of pg.lines) if (!l.on) drawLine(g, l, scale);
}
function extent(pg) { let r = 0, b = 0; for (const m of pg.maps) { r = Math.max(r, m.x + m.w * m.s); b = Math.max(b, m.y + m.h * m.s); } for (const p of pg.pics) { r = Math.max(r, p.x + p.w); b = Math.max(b, p.y + p.h); } for (const l of pg.lines) { const m = l.on ? pg.maps.find((q) => q.id === l.on) : null; for (const [x, y] of l.p) { r = Math.max(r, m ? m.x + x * m.s : x); b = Math.max(b, m ? m.y + y * m.s : y); } } for (const w of pg.words) { const q = boxOf(w, pg); r = Math.max(r, q.x + q.w); b = Math.max(b, q.y + q.h); } return { r, b }; }
const isEmpty = (pg) => !pg.maps.length && !pg.lines.length && !pg.words.some((w) => w.t.trim()) && !pg.pics.length;
function paint() { if (asked) return; asked = requestAnimationFrame(() => { asked = 0; paintNow(); }); }
function paintNow() {
  if (!S.pages.length) return; const pg = page();
  const full = pg.maps.find((m) => m.full); const r = Math.max(full ? full.w : 0, extent(pg).r + (full ? 0 : 26)); z = Math.min(1, vw / Math.max(r, 1)); z = clamp(z, .3, 1);
  bg.setTransform(1, 0, 0, 1, 0, 0); bg.clearRect(0, 0, base.width, base.height); bg.setTransform(dpr * z, 0, 0, dpr * z, 0, -sy * dpr * z); drawPage(bg, pg, dpr * z);
  syncWords(); foot();
}
/** Where a piece of words stands on the page, and how large (its own measure is its map's, if it stands on one). */
function boxOf(w, pg = page()) { const m = w.on ? pg.maps.find((q) => q.id === w.on) : null, s = m?.s ?? 1, x = (m?.x ?? 0) + w.x * s, y = (m?.y ?? 0) + w.y * s, W = (w.W ?? 60) * s, H = (w.H ?? 26) * s; return w.mid ? { x: x - W / 2, y: y - H / 2, w: W, h: H, s, ax: x, ay: y } : { x, y, w: W, h: H, s, ax: x, ay: y }; }
const els = new Map(); let editing = null;
function syncWords() {
  const pg = page(), seen = new Set();
  for (const w of pg.words) {
    seen.add(w.id); let e = els.get(w.id);
    if (!e) { e = el('div', 'w', words); e.dataset.id = w.id; e.spellcheck = false; e.textContent = w.t; els.set(w.id, e); }
    const b = boxOf(w), max = (w.mid ? 300 : 440) * b.s;
    e.classList.toggle('mid', !!w.mid); Object.assign(e.style, { left: `${b.ax * z}px`, top: `${(b.ay - sy) * z}px`, fontSize: `${w.z * b.s * z}px`, color: ink(w.c), maxWidth: `${Math.max(120, w.z > 24 ? max * 1.6 : max) * z}px` });
    if (editing?.w !== w && e.textContent !== w.t) e.textContent = w.t;
    if (e.offsetWidth) { w.W = e.offsetWidth / z / b.s; w.H = e.offsetHeight / z / b.s; }
  }
  for (const [id, e] of els) if (!seen.has(id)) { e.remove(); els.delete(id); }
}
function size() { const r = sheet.getBoundingClientRect(); dpr = Math.min(3, window.devicePixelRatio || 1); vw = sheet.clientWidth || r.width; vh = sheet.clientHeight || r.height; sheet.classList.toggle('slim', vw < 600); for (const c of [base, live]) { c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr); } }
function foot() { $('#num').textContent = S.cur + 1; $('#prev').disabled = S.cur === 0; $('#next').disabled = S.cur === S.pages.length - 1; $('#stamp').textContent = page().stamp; const [a, b] = story(); $('#play').style.display = b > a ? '' : 'none'; $('#tray').style.setProperty('--halo', page().maps.some((m) => m.full) ? landInk() : 'transparent'); }

// ---- keeping, undoing ------------------------------------------------------------------------------------------------
const undo = [], redo = []; let saving = 0;
const snap = () => JSON.stringify(plain(page())), indexOf = (id) => S.pages.findIndex((p) => p.id === id);
function mark(b = snap()) { undo.push(b); if (undo.length > 120) undo.shift(); redo.length = 0; }
function back(from, to) {
  commit(); const s = from.pop(); if (!s) return;
  if (s.added || s.put) { if (s.added) { const i = indexOf(s.added); if (i < 0) return; to.push({ put: S.pages[i], i }); S.pages.splice(i, 1); S.cur = Math.max(0, i - 1); } else { S.pages.splice(s.i, 0, s.put); S.cur = s.i; to.push({ added: s.put.id }); } } else { const q = JSON.parse(s), i = indexOf(q.id); if (i < 0) return; to.push(JSON.stringify(plain(S.pages[i]))); S.pages[i] = q; S.cur = i; }
  together = null; hideGrips(); fit(); paint(); save();
}
function touch(on) { const h = on ? mapOf(on) : page(); if (!on) together = null; if (h?._) { h._.stale = true; h._.pic = null; } }
function save() { clearTimeout(saving); const pg = S.pages[S.pages.length - 1]; if (!isEmpty(pg)) S.pages.push(blank()); foot(); S.last = Date.now(); saving = setTimeout(() => { try { localStorage.setItem(KEEP, JSON.stringify(plain(S))); } catch { /* the try-out then lasts as long as the page */ } }, 300); }
const now = () => { const d = new Date(); return `${d.getDate()} ${d.toLocaleString('en-GB', { month: 'long' })}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
let room = 'history'; const ROOMS = { history: 'History · 4 March 2031', timeline: 'Timeline · 4 March 2031', present: 'Presentation' };
const blank = () => ({ id: nid(), stamp: `${now()} · ${ROOMS[room]}`, maps: [], lines: [], words: [], tints: [], pics: [] });

// ---- words -----------------------------------------------------------------------------------------------------------
function startWord(x, y, o = {}) {
  commit(); const m = o.on ? mapOf(o.on) : null, s = m?.s ?? 1;
  const w = { id: nid(), x: m ? (x - m.x) / s : x, y: m ? (y - m.y) / s : y, t: '', c: S.pen === RUBBER ? 0 : S.pen, z: (o.z ?? (m ? 18 : 20)) / s, mid: !!o.mid, on: o.on ?? 0 };
  if (!w.mid) w.y -= w.z * .68; const before = snap(); page().words.push(w); syncWords(); edit(w, null, before, o.hint); return w;
}
function edit(w, point, before, hint) {
  if (editing?.w === w && !point) return; if (editing && editing.w !== w) commit();
  const e = els.get(w.id); if (!e) return; editing = { w, was: w.t, colour: w.c, before: before ?? editing?.before ?? snap() };
  if (hint) e.dataset.hint = hint; else delete e.dataset.hint;
  e.contentEditable = 'plaintext-only'; if (e.contentEditable !== 'plaintext-only') e.contentEditable = 'true';
  e.focus({ preventScroll: true }); const sel = getSelection(); let r = null;
  if (point) { live.style.pointerEvents = 'none'; r = document.caretRangeFromPoint?.(point[0], point[1]) ?? null; const cp = !r && document.caretPositionFromPoint?.(point[0], point[1]); if (cp) { r = document.createRange(); r.setStart(cp.offsetNode, cp.offset); } live.style.pointerEvents = ''; if (r && !e.contains(r.startContainer)) r = null; }
  if (!r) { r = document.createRange(); r.selectNodeContents(e); r.collapse(false); } sel.removeAllRanges(); sel.addRange(r);
}
function commit() {
  if (!editing) return; const { w, was, before, colour } = editing, e = els.get(w.id); editing = null; if (!e) return;
  w.t = e.innerText.replace(/\n$/, '').replace(/\u00a0/g, ' '); e.contentEditable = 'false'; delete e.dataset.hint; if (document.activeElement === e) e.blur();
  if (!w.t.trim()) { page().words = page().words.filter((q) => q !== w); if (was) mark(before); } else if (w.t !== was || w.c !== colour) { mark(before); e.textContent = w.t; }
  if (w.on) touchPic(w.on); paint(); save();
}
const touchPic = (on) => { const m = mapOf(on); if (m?._) m._.pic = null; };
words.addEventListener('input', () => { if (!editing) return; const e = els.get(editing.w.id); editing.w.t = e.innerText.replace(/\n$/, ''); const q = boxOf(editing.w).s; editing.w.W = e.offsetWidth / z / q; editing.w.H = e.offsetHeight / z / q; if (editing.w.on && editing.w.t.length < 3) { touchPic(editing.w.on); paint(); } const b = e.getBoundingClientRect(), s = sheet.getBoundingClientRect(); if (b.bottom > s.bottom - 90) { sy += (b.bottom - s.bottom + 130) / z; paint(); } low(); });
words.addEventListener('focusout', () => setTimeout(() => { if (editing && document.activeElement !== els.get(editing.w.id) && document.hasFocus()) commit(); }, 0));
/** Where typing goes when the paper opens: under what was last written, or at the head of an empty page. */
function restingPlace() { const pg = page(); if (isEmpty(pg)) return [66, 88]; const free = pg.words.filter((w) => !w.on && !w.mid); const l = free[free.length - 1]; if (!l) return null; const b = boxOf(l); return [b.x, b.y + b.h + 26]; }

// ---- the pointer: a drag draws, the right button rubs out, a click is a place to write --------------------------------
let act = null, hover = null, spaceHeld = false, lastRight = 0;
const at = (e) => { const r = live.getBoundingClientRect(); return [(e.clientX - r.left) / z, (e.clientY - r.top) / z + sy]; };
const mapAt = (x, y) => [...page().maps].reverse().find((m) => x >= m.x && y >= m.y && x <= m.x + m.w * m.s && y <= m.y + m.h * m.s) ?? null;
const wordAt = (x, y, pad = 3) => [...page().words].reverse().find((w) => { const b = boxOf(w); return x >= b.x - pad && y >= b.y - pad && x <= b.x + b.w + pad && y <= b.y + b.h + pad; }) ?? null;
const local = (m, x, y) => (m ? [(x - m.x) / m.s, (y - m.y) / m.s] : [x, y]);
live.addEventListener('contextmenu', (e) => e.preventDefault());
live.addEventListener('pointerdown', (e) => {
  hideMenus(); const [x, y] = at(e); try { live.setPointerCapture(e.pointerId); } catch { /* a pen lifted already */ }
  if (e.button === 1 || (e.button === 0 && spaceHeld)) { act = { kind: 'pan', y: e.clientY, sy }; e.preventDefault(); return; }
  const rub = e.button === 2 || (e.buttons & 32) || S.pen === RUBBER; if (held?.loop) hideGrips();
  act = { kind: e.shiftKey && !rub ? 'loop' : rub ? 'rub' : 'draw', right: e.button === 2, x, y, cx: e.clientX, cy: e.clientY, m: mapAt(x, y), p: [[x, y]], moved: false, before: null, over: new Map(), cuts: new Map() };
  e.preventDefault();
});
live.addEventListener('pointermove', (e) => {
  const [x, y] = at(e); hover = [x, y, e.clientX, e.clientY];
  if (!act) { grips(x, y); return; }
  if (act.kind === 'pan') { sy = Math.max(0, act.sy - (e.clientY - act.y) / z); paint(); return; }
  if (!act.moved) { if (hyp(e.clientX - act.cx, e.clientY - act.cy) < 4) return; act.moved = true; if (editing) commit(); act.before = snap(); act.lines = [...page().lines]; hideGrips(); low(); }
  const ev = e.getCoalescedEvents?.() ?? [e];
  for (const q of ev.length ? ev : [e]) {
    const [X, Y] = at(q), l = act.p[act.p.length - 1];
    if (act.kind === 'rub') { rubAt(X, Y); act.p.push([X, Y]); } else { const n = [l[0] + (X - l[0]) * .62, l[1] + (Y - l[1]) * .62]; if (hyp(n[0] - l[0], n[1] - l[1]) > .9 / z) act.p.push(n); act.raw = [X, Y]; }
  }
  if (act.kind === 'draw') { if (!act.still || hyp(x - act.still[0], y - act.still[1]) > 5 / z) { act.still = [x, y]; if (act.arrow && hyp(x - act.arrow[0], y - act.arrow[1]) > 12 / z) act.arrow = null; clearTimeout(act.t); act.t = setTimeout(() => { if (act?.kind === 'draw' && lengthOf(act.p) > 44 && !isBorder(act)) { act.arrow = act.still; drawLive(); } }, 520); } }
  drawLive();
});
/** On a map a line from edge to edge is a border, however long the pencil rests at its end; an arrow ends in the open. */
function isBorder(a) {
  if (!a.m) return false; const R = regions(a.m, page()), r = Math.ceil(12 / a.m.s * R.rs);
  const on = ([x, y]) => { const [u, v] = local(a.m, x, y), X = Math.round(u * R.rs), Y = Math.round(v * R.rs); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (X + i >= 0 && Y + j >= 0 && X + i < R.W && Y + j < R.H && R.wall[(Y + j) * R.W + X + i]) return true; return false; };
  const end = (p) => { let d = 0; for (let i = 0; i < p.length && d < 20; i++) { if (i) d += hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (on(p[i])) return true; } return false; };
  return end(a.p) && end([...a.p].reverse());
}
const lengthOf = (p) => { let s = 0; for (let i = 1; i < p.length; i++) s += hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; };
const RUB = 11, dashed = (f) => { lg.beginPath(); f(lg); lg.setLineDash([5, 5]); lg.lineWidth = 1.3; lg.strokeStyle = S.dark ? 'rgba(255,255,255,.45)' : 'rgba(40,36,28,.42)'; lg.stroke(); lg.setLineDash([]); };
function drawLive() {
  lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, live.width, live.height); if (!act && !held?.loop) return; lg.setTransform(dpr * z, 0, 0, dpr * z, 0, -sy * dpr * z);
  if (held?.loop) { const b = held.b; dashed((g) => g.roundRect(b[0] - 7, b[1] - 7, b[2] - b[0] + 14, b[3] - b[1] + 14, 9)); } if (!act) return;
  if (act.kind === 'draw' && act.moved) { const p = resample(act.p, 3); drawLine(lg, { p, c: S.pen, w: 2.7, a: !!act.arrow }, dpr * z); }
  if (act.kind === 'loop') { dashed((g) => act.p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)))); }
  if (act.kind === 'rub') { const [x, y] = act.p[act.p.length - 1]; lg.beginPath(); lg.arc(x, y, RUB, 0, 7); lg.fillStyle = S.dark ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.5)'; lg.fill(); lg.lineWidth = 1; lg.strokeStyle = S.dark ? 'rgba(255,255,255,.4)' : 'rgba(0,0,0,.3)'; lg.stroke(); }
}
function rubAt(X, Y) {
  const pg = page(), l = act.p[act.p.length - 1], d = hyp(X - l[0], Y - l[1]), n = Math.max(1, Math.ceil(d / 6)); let hit = false;
  for (let k = 1; k <= n; k++) {
    const x = l[0] + (X - l[0]) * k / n, y = l[1] + (Y - l[1]) * k / n, out = [];
    for (const q of pg.lines) {
      const m = q.on ? mapOf(q.on) : null, [a, b] = local(m, x, y), r = RUB / (m?.s ?? 1);
      if (!q.p.some((p) => (p[0] - a) ** 2 + (p[1] - b) ** 2 < r * r)) { out.push(q); continue; }
      hit = true; touch(q.on); let run = []; const runs = []; for (const p of q.p) { if ((p[0] - a) ** 2 + (p[1] - b) ** 2 < r * r) { if (run.length > 1) runs.push(run); run = []; } else run.push(p); } const tail = run.length > 1; if (tail) runs.push(run);
      runs.forEach((p, i) => out.push({ id: nid(), of: q.of ?? q.id, p, c: q.c, w: q.w, on: q.on, a: q.a && tail && i === runs.length - 1 ? 1 : 0 }));
    }
    pg.lines = out;
    const m = mapAt(x, y); if (m?.kind === 'earth') { const [a, b] = local(m, x, y); if (!act.cuts.has(m)) act.cuts.set(m, {}); if (rubBorders(m, a, b, RUB / m.s, act.cuts.get(m))) { touch(m.id); hit = true; } }
    const w = wordAt(x, y, 0); if (w) { const q = act.over.get(w) ?? [x, x]; q[0] = Math.min(q[0], x); q[1] = Math.max(q[1], x); act.over.set(w, q); els.get(w.id)?.classList.toggle('gone', q[1] - q[0] > boxOf(w).w * .5); }
  }
  if (hit) paint();
}
live.addEventListener('pointerup', (e) => {
  const a = act; act = null; if (!a) return; clearTimeout(a.t); drawLive(); if (a.kind === 'pan') return;
  if (!a.moved) { if (a.right) return menuAt(e.clientX, e.clientY, a.x, a.y); return click(a.x, a.y, e); }
  const pg = page();
  if (a.kind === 'rub') { for (const [m, was] of a.cuts) if (Object.keys(was).length) { settle(m, was); touch(m.id); } mend(pg, a.lines); const gone = [...a.over].filter(([w, q]) => q[1] - q[0] > boxOf(w).w * .5).map(([w]) => w); if (gone.length) pg.words = pg.words.filter((w) => !gone.includes(w)); mark(a.before); for (const w of gone) if (w.on) touchPic(w.on); paint(); save(); return; }
  if (a.kind === 'loop') return loop(a.p);
  if (a.raw) a.p.push(a.raw); let p = a.p.map(([x, y]) => local(a.m, x, y)); const s = a.m?.s ?? 1; p = soften(resample(p, 3 / s), 3);
  const line = { id: nid(), p, c: S.pen, w: 2.7 / s, on: a.m?.id ?? 0, a: a.arrow ? 1 : 0 }; if (!line.a) meet(line, a.m, pg); line.p = round1(line.p);
  mark(a.before); pg.lines.push(line); touch(line.on); paint(); save();
});
/** After rubbing out lines of one's own: a line only nicked where the one rubbed out met it is whole again; crumbs go. */
function mend(pg, before) {
  const left = new Map(); for (const l of pg.lines) if (l.of) left.set(l.of, [...(left.get(l.of) ?? []), l]); const now = new Set(pg.lines), rubbed = before.filter((l) => !now.has(l)).map((l) => { const s = l.on ? mapOf(l.on)?.s ?? 1 : 1, q = left.get(l.id) ?? [], L = lengthOf(l.p) * s, gone = L - q.reduce((t, r) => t + lengthOf(r.p) * s, 0); return { l, q, gone, nick: gone < 36 * Math.max(1, q.length) && gone < L * .42 }; });
  if (rubbed.some((r) => !r.nick)) for (const r of rubbed) if (r.nick) pg.lines = [...pg.lines.filter((l) => !r.q.includes(l)), r.l];
  pg.lines = pg.lines.filter((l) => !l.of || lengthOf(l.p) * (mapOf(l.on)?.s ?? 1) > 9); for (const l of pg.lines) { delete l.of; touch(l.on); }
}
function loop(p) {
  const pg = page(), mid = (b) => inside(p, b.x + b.w / 2, b.y + b.h / 2), t = { g: 1, loop: true, key: 'loop', lines: pg.lines.filter((l) => !l.on && l.p.filter((q) => inside(p, ...q)).length > l.p.length * .6), words: pg.words.filter((w) => !w.on && mid(boxOf(w))), tints: pg.tints.filter((q) => !q.on && inside(p, q.x, q.y)), maps: pg.maps.filter((m) => !m.full && mid(thingBox(m))), pics: pg.pics.filter((q) => mid(thingBox(q))) };
  const all = [...t.lines.map(lineBox), ...[...t.words, ...t.maps, ...t.pics].map((q) => { const b = thingBox(q); return [b.x, b.y, b.x + b.w, b.y + b.h]; })]; if (!all.length) return drawLive();
  t.b = [0, 1, 2, 3].map((i) => Math[i < 2 ? 'min' : 'max'](...all.map((b) => b[i]))); hideGrips(); held = t; placeGrips(); drawLive();
}
live.addEventListener('pointercancel', () => { act = null; drawLive(); paint(); });
/** A line's loose ends reach the coast, border or line just beyond them; a loop left almost closed is closed. */
function meet(l, m, pg) {
  const s = m?.s ?? 1, p = l.p, a = p[0], b = p[p.length - 1], L = lengthOf(p) * s; if (L < 40) return;
  if (hyp(a[0] - b[0], a[1] - b[1]) * s < Math.min(26, L * .16)) { l.p = resample([...p, a], 3 / s); return; }
  if (!m && !pg.lines.some((q) => !q.on)) return; const R = regions(m, pg); if (R.none) return;
  const reach = (e, before) => { const cx = (e[0] - R.x0) * R.rs, cy = (e[1] - R.y0) * R.rs, r = Math.round(15 / s * R.rs); let best = null; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const X = Math.round(cx + dx), Y = Math.round(cy + dy), d = dx * dx + dy * dy; if (X < 0 || Y < 0 || X >= R.W || Y >= R.H || d > r * r || !R.wall[Y * R.W + X]) continue; const ahead = dx * (e[0] - before[0]) + dy * (e[1] - before[1]); if (d > 9 && ahead < 0) continue; if (!best || d < best.d) best = { d, x: X / R.rs + R.x0, y: Y / R.rs + R.y0 }; } return best && best.d > 1 ? [best.x, best.y] : null; };
  if (m) { // (drawn a little too far: cut where it crossed)
    const wallAt = ([x, y]) => { const X = Math.round((x - R.x0) * R.rs), Y = Math.round((y - R.y0) * R.rs); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (X + i >= 0 && Y + j >= 0 && X + i < R.W && Y + j < R.H && R.wall[(Y + j) * R.W + X + i]) return true; return false; };
    const over = (q) => { let d = 0, best = 0; for (let i = 1; i < q.length && d * s < 22; i++) { d += hyp(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); if (d * s > 3 && wallAt(q[i])) best = i; } return best; };
    const u = over(p), v = over([...p].reverse()); if (u || v) { l.p = p.slice(u, p.length - v); if (u && v) return; p.splice(0, p.length, ...l.p); }
  }
  const k = Math.min(5, p.length - 1), h = reach(p[0], p[k]), t = reach(p[p.length - 1], p[p.length - 1 - k]); if (h) p.unshift(h); if (t) p.push(t); l.p = resample(p, 3 / s);
}
let lastClick = {};
function click(x, y, e) {
  const w = wordAt(x, y); if (w && S.pen !== RUBBER) { const twice = lastClick.w === w && performance.now() - lastClick.t < 420; edit(w, [e.clientX, e.clientY]); lastClick = { w, t: performance.now() }; if (twice) { const s = getSelection(); s.modify?.('move', 'backward', 'word'); s.modify?.('extend', 'forward', 'word'); } return; }
  const m = mapAt(x, y), pg = page();
  if (S.pen === RUBBER) { const t = tintAt(m, x, y); if (t) { mark(); pg.tints = pg.tints.filter((q) => q !== t); touch(m?.id ?? 0); paint(); save(); } return; }
  commit(); const inLand = shut(m, x, y), had = inLand && tintAt(m, x, y);
  if (S.pen > 0 && inLand && had?.c !== S.pen) { mark(); const [a, b] = local(m, x, y); if (had) pg.tints = pg.tints.filter((q) => q !== had); pg.tints.push({ id: nid(), x: a, y: b, c: S.pen, on: m?.id ?? 0 }); touch(m?.id ?? 0); paintNow(); save(); }
  startWord(x, y, { on: m?.id ?? 0, mid: inLand });
}
/** Is this place closed in (a land, or a closed shape on the page)? */
function shut(m, x, y) { const [a, b] = local(m, x, y); if (m) { const R = regions(m, page()), i = R.spot(a, b); return i >= 0 && R.lab[i] !== SEA; } const pg = page(); if (!pg.lines.some((l) => !l.on)) return false; const keep = pg._; pg._ = null; pg.tints.push({ id: 0, x: a, y: b, c: 1, on: 0 }); const R = regions(null, pg); pg.tints.pop(); pg._ = keep; if (R.none || a < R.x0 || b < R.y0 || a > R.x0 + R.w || b > R.y0 + R.h) return false; const id = R.which(a, b); return !!id && id !== SEA; }
function tintAt(m, x, y) { const [a, b] = local(m, x, y), R = regions(m, page()); if (R.none || (!m && (a < R.x0 || b < R.y0 || a > R.x0 + R.w || b > R.y0 + R.h))) return null; const id = R.which(a, b); return id && id < LAND ? page().tints.find((t) => t.id === R.used[id - 1]?.id) ?? null : null; }
live.addEventListener('wheel', (e) => { e.preventDefault(); if (e.ctrlKey) return; const lim = Math.max(0, extent(page()).b - vh / z * .45); sy = clamp(sy + e.deltaY / z, 0, lim); hideGrips(); paint(); }, { passive: false });

// ---- the grips: every thing on the page moves and grows alike ----------------------------------------------------------
let held = null; const G = { move: $('#gmove'), size: $('#gsize'), next: $('#gnext'), play: $('#gplay') };
let rest = 0;
function hideGrips() { clearTimeout(rest); held = null; for (const g of Object.values(G)) g.style.display = 'none'; if (!act) drawLive(); }
function thingBox(t) { if (t.g) return { x: t.b[0], y: t.b[1], w: t.b[2] - t.b[0], h: t.b[3] - t.b[1] }; return t.t !== undefined ? boxOf(t) : { x: t.x, y: t.y, w: t.w * (t.s ?? 1), h: t.h * (t.s ?? 1) }; }
/** A drawing under the pointer, with the words and colours it holds. */
function drawingAt(x, y) { const pg = page(), g = drawings(pg).find((d) => inBox(d.b, x, y, 6) && d.lines.some((l) => l.p.some((p) => hyp(p[0] - x, p[1] - y) < 7))); return g ? { g: 1, key: g.lines.map((l) => l.id).join(), b: [...g.b], lines: g.lines, words: pg.words.filter((w) => { if (w.on) return false; const b = boxOf(w), c = [b.x + b.w / 2, b.y + b.h / 2]; return g.lines.some((l) => hyp(l.p[0][0] - l.p.at(-1)[0], l.p[0][1] - l.p.at(-1)[1]) < 12 && inside(l.p, ...c)); }), tints: pg.tints.filter((t) => !t.on && inBox(g.b, t.x, t.y)), maps: [], pics: [] } : null; }
const thingAt = (x, y) => { const w = wordAt(x, y, 2); if (w) return editing?.w === w && !w.t ? null : w; return drawingAt(x, y) ?? page().pics.find((p) => inBox([p.x, p.y, p.x + p.w, p.y + p.h], x, y)) ?? mapAt(x, y); };
const same = (a, b) => a === b || (a?.g && b?.g && a.key === b.key), isMap = (t) => t?.kind !== undefined;
function grips(x, y) {
  if (held?.loop) return; const t = thingAt(x, y), b = held && thingBox(held), near = held && inBox([b.x, b.y, b.x + b.w, b.y + b.h], x, y, 25);
  if (held && (same(t, held) || (near && (!t || (isMap(t) && !isMap(held)))))) { clearTimeout(rest); return; }
  if (held && !near) hideGrips(); clearTimeout(rest); if (t) rest = setTimeout(() => { if (act) return; hideGrips(); held = t; placeGrips(); }, isMap(t) ? 90 : 230);
}
function placeGrips() {
  if (!held) return; const b = thingBox(held), X = b.x * z, Y = (b.y - sy) * z, W = b.w * z, H = b.h * z, map = isMap(held), put = (g, l, t) => { g.style.display = 'flex'; g.style.left = `${clamp(l, 2, vw - 30)}px`; g.style.top = `${clamp(t, 2, vh - 30)}px`; };
  if (held.full) return put(G.next, vw - 44, vh / 2 - 14);
  put(G.move, map ? X + 5 : X - 20, map ? Y + 5 : held.g ? Y - 14 : Y + Math.min(H, 34 * z) / 2 - 9); put(G.size, X + W - (map ? 22 : 0), Y + H - (map ? 22 : 6));
  if (map) { put(G.next, X + W + 7, Y + H / 2 - 14); if (chain(held).length > 1) put(G.play, X + W + 7, Y + H / 2 + 20); }
}
const parts = (t) => (t.g ? [...t.lines, ...t.words, ...t.tints, ...t.maps, ...t.pics] : [t]);
const scaleOf = (t) => (t.t !== undefined && t.on ? mapOf(t.on)?.s ?? 1 : 1);
function shift(old, dx, dy) { for (const { q, o } of old) { if (o.p) { q.p = o.p.map(([x, y]) => [x + dx, y + dy]); q._ = null; } else { const s = scaleOf(q); q.x = o.x + dx / s; q.y = o.y + dy / s; } } }
function grow(old, k, x0, y0, alone) { for (const { q, o } of old) { if (o.p) { q.p = o.p.map(([x, y]) => [x0 + (x - x0) * k, y0 + (y - y0) * k]); q._ = null; continue; } if (!alone) { q.x = x0 + (o.x - x0) * k; q.y = y0 + (o.y - y0) * k; } if (o.t !== undefined) q.z = clamp(o.z * k, 8 / scaleOf(q), 130 / scaleOf(q)); else if (o.kind !== undefined) q.s = clamp(o.s * k, .1, 2.6); else if (o.src) { q.w = o.w * k; q.h = o.h * k; } } }
function dragGrip(g, onMove, onEnd) {
  g.addEventListener('contextmenu', (e) => e.preventDefault());
  g.addEventListener('pointerdown', (e) => {
    if (!held) return; e.preventDefault(); e.stopPropagation(); if (e.button) { g.style.display = 'none'; live.dispatchEvent(new PointerEvent('pointerdown', e)); return; } // (the right button rubs, wherever it is)
    commit(); g.setPointerCapture(e.pointerId); const t = held, before = snap(), old = parts(t).map((q) => ({ q, o: { ...q } })), b = thingBox(t), box = t.b && [...t.b], from = [e.clientX, e.clientY]; let moved = false;
    const mv = (q) => { if (!moved && hyp(q.clientX - from[0], q.clientY - from[1]) < 3) return; moved = true; onMove(t, old, (q.clientX - from[0]) / z, (q.clientY - from[1]) / z, q, b, box); if (t.g) touch(0); paint(); placeGrips(); drawLive(); };
    const up = (q) => { g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', up); if (moved) { mark(before); onEnd?.(t, old, q); save(); paint(); } }; g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up);
  });
}
dragGrip(G.move, (t, old, dx, dy, q, b, box) => { shift(old, dx, dy); if (t.g) t.b = [box[0] + dx, box[1] + dy, box[2] + dx, box[3] + dy]; ghost(t, q); }, (t, old, q) => {
  $('#ghost').style.display = 'none'; const r = sheet.getBoundingClientRect(); if (t.t === undefined) return;
  if (q.clientX < r.left - 4) { stick(t, q); t.x = old[0].o.x; t.y = old[0].o.y; undo.pop(); return; }
  const b = boxOf(t), cx = b.x + b.w / 2, cy = b.y + b.h / 2, m = mapAt(cx, cy); if ((m?.id ?? 0) !== t.on) { const was = b.s, [a, c] = local(m, t.mid ? cx : b.x, t.mid ? cy : b.y); if (t.on) touchPic(t.on); t.on = m?.id ?? 0; t.x = a; t.y = c; t.z = t.z * was / (m?.s ?? 1); } if (t.on) touchPic(t.on);
});
dragGrip(G.size, (t, old, dx, dy, q, b, box) => { const k = Math.max(.12, t.t !== undefined ? (b.w + (t.mid ? 2 : 1) * dx + dy) / b.w : (b.w + dx) / b.w); grow(old, k, b.x, b.y, !t.g); if (t.g) t.b = [b.x, b.y, b.x + (box[2] - box[0]) * k, b.y + (box[3] - box[1]) * k]; });
G.next.addEventListener('click', () => { if (held) nextMap(held); });
G.play.addEventListener('click', () => { if (held) flip(held); });
function ghost(t, q) { const g = $('#ghost'), out = t.t !== undefined && q.clientX < sheet.getBoundingClientRect().left - 4; g.style.display = out ? 'block' : 'none'; if (out) { g.innerHTML = ''; const n = el('div', 'stuck', g); n.style.position = 'static'; n.textContent = t.t; g.style.left = `${q.clientX}px`; g.style.top = `${q.clientY}px`; } }
/** A copy of the map beside it, with everything drawn on it: what happens next. */
function nextMap(m) {
  commit(); if (m.full) { hideGrips(); const n = { ...plain(page()), id: nid(), from: page().id, stamp: `${now()} · ${ROOMS[room]}` }; S.pages.splice(S.cur + 1, 0, n); S.cur++; together = null; undo.push({ added: n.id }); redo.length = 0; paintNow(); save(); say('The same map again: change what happens next. ‹ › turns between them.', 5200, 'again'); return; }
  mark(); const pg = page(), gap = 46;
  const W = m.w * m.s, H = m.h * m.s; let x = m.x + W + gap, y = m.y; if (x + W > vw / z - 8 && m.x > 60) { x = Math.min(...pg.maps.map((q) => q.x)); y = m.y + H + 74; }
  while (pg.maps.some((q) => Math.abs(q.x - x) < W * .6 && Math.abs(q.y - y) < H * .6)) y += H + 74;
  const n = { ...plain(m), id: nid(), x, y, from: m.id }; pg.maps.push(n);
  for (const k of ['lines', 'tints', 'words']) for (const q of pg[k].filter((v) => v.on === m.id)) pg[k].push({ ...plain(q), id: nid(), on: n.id });
  if (y === m.y) pg.lines.push({ id: nid(), p: round1(soften(resample([[m.x + W + 9, m.y + H / 2 - 1], [m.x + W + 22, m.y + H / 2 + 2], [x - 10, m.y + H / 2]], 3), 3)), c: 0, w: 2.2, on: 0, a: 1 });
  hideGrips(); paint(); save();
}
function chain(m) { const all = page().maps; let a = m; for (;;) { const b = all.find((q) => q.id === a.from); if (!b) break; a = b; } const o = [a]; for (;;) { const b = all.find((q) => q.from === o[o.length - 1].id); if (!b || o.includes(b)) break; o.push(b); } return o; }
function flip(m) {
  const c = chain(m), pg = page(); let i = 0; hideGrips(); const box = c[0], W = Math.min(vw / z * .72, box.w * 1.4), s = W / box.w, H = box.h * s, x = (vw / z - W) / 2, y = sy + Math.max(20, (vh / z - H) / 2 - 24);
  const step = () => { lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, live.width, live.height); if (i >= c.length * 2) return; const q = c[i++ % c.length]; lg.setTransform(dpr * z, 0, 0, dpr * z, 0, -sy * dpr * z); lg.fillStyle = S.dark ? 'rgba(20,19,16,.72)' : 'rgba(239,232,216,.86)'; lg.fillRect(0, sy, vw / z, vh / z); lg.save(); lg.translate(x, y); lg.scale(s, s); lg.drawImage(mapPicture(q, pg, dpr * z * s), 0, 0, q.w, q.h); for (const l of pg.lines) if (l.on === q.id) drawLine(lg, l, dpr * z * s); writeOn(lg, pg.words.filter((w) => w.on === q.id)); lg.restore(); const cap = pg.words.filter((w) => !w.on && w.y > q.y + q.h * q.s - 4 && w.y < q.y + q.h * q.s + 60 && w.x > q.x - 30 && w.x < q.x + q.w * q.s)[0]; if (cap) { lg.fillStyle = ink(cap.c); lg.font = `600 ${Math.max(22, cap.z)}px Klee`; lg.textAlign = 'center'; lg.fillText(cap.t, x + W / 2, y + H + 36); lg.textAlign = 'left'; } setTimeout(step, 950); };
  step();
}
/** The pages made one from another, in a row. */
function story() { let a = S.cur, b = S.cur; while (a > 0 && S.pages[a].from === S.pages[a - 1].id) a--; while (b < S.pages.length - 1 && S.pages[b + 1].from === S.pages[b].id) b++; return [a, b]; }
let playing = 0; function play() { if (playing) { clearTimeout(playing); playing = 0; return; } commit(); hideGrips(); const [a, b] = story(), end = S.cur; let i = a, n = 0; const step = () => { S.cur = i; sy = 0; paintNow(); if (i === b) n++; i = i === b ? a : i + 1; if (n === 2) { playing = 0; S.cur = end === a ? b : end; paintNow(); } else playing = setTimeout(step, 900); }; step(); }
$('#play').addEventListener('click', play);
/** Words written on a canvas (small pictures of pages, the flip-book). */
function writeOn(g, list) { for (const w of list) { g.font = `600 ${w.z}px Klee`; g.fillStyle = ink(w.c); g.textBaseline = 'alphabetic'; const max = (w.mid ? 300 : 440) * (w.z > 24 ? 1.6 : 1), rows = []; for (const t of w.t.split('\n')) { let r = ''; for (const q of t.split(' ')) { const n = r ? `${r} ${q}` : q; if (r && g.measureText(n).width > max) { rows.push(r); r = q; } else r = n; } rows.push(r); } const h = w.z * 1.36, y0 = w.mid ? w.y - rows.length * h / 2 : w.y; g.textAlign = w.mid ? 'center' : 'left'; rows.forEach((r, i) => g.fillText(r, w.x, y0 + h * (i + .74))); } g.textAlign = 'left'; }

// ---- maps on the page --------------------------------------------------------------------------------------------------
const CAM = { x: 962, y: 538, lon: 33, lat: 42.5, k: 1280 * .96 / (2 * Math.PI) * 2 ** 2.9 }; // (the photo's map, in the photo's own dots)
const photoScale = () => Math.max(innerWidth / 1916, innerHeight / 1118);
function newMap(kind, o) { const m = { id: nid(), kind, s: 1, cut: {}, x: 0, y: 0, ...o }; page().maps.push(m); return m; }
/** The map behind, as a pencil drawing, exactly where it lies: the terrain turns into paper. */
function traceHere(kind = 'earth') { const k = photoScale(); return newMap(kind, { full: true, w: innerWidth - 18, h: innerHeight - 18, v: { x: CAM.x * k - 9, y: CAM.y * k - 9, lon: CAM.lon, lat: CAM.lat, k: CAM.k * k } }); }
function addMap(kind) {
  commit(); mark(); const pg = page();
  const cam = kind === 'world' ? { lon: 12, lat: 28 } : { lon: CAM.lon, lat: CAM.lat };
  if (isEmpty(pg) && kind === 'earth') { newMap(kind, { full: true, w: innerWidth - 18, h: 9 }); fit(); pg.maps = []; traceHere(); } else {
    const w = Math.min(760, vw / z - 100), h = Math.round(w * (kind === 'world' ? .52 : .62)), y = isEmpty(pg) ? 60 : extent(pg).b + 40;
    newMap(kind === 'world' ? 'earth' : kind, { x: 50, y, w, h, v: { x: w / 2, y: h / 2, ...cam, k: kind === 'world' ? w / (2 * Math.PI) : CAM.k * w / 1280 } }); sy = Math.max(0, y - (vh / z - h) / 2);
  }
  hideGrips(); paint(); save(); say(kind === 'sea' ? 'Draw a coast: a closed line becomes land.' : LINES, 6000, 'map');
}

// ---- opening, putting away, how wide -------------------------------------------------------------------------------------
const root = document.documentElement, PAUSE = 30 * 60e3; let open = false; // (after a while away, J opens on an empty page; what was there is one page back)
const sideWidth = () => Math.min(innerWidth - 18, Math.max(620, Math.round(innerWidth * .56)));
const unfolded = () => innerWidth < 760 || S.width === 'full' || (!page().narrow && page().maps.some((m) => m.full));
/** How wide the sheet is: a page with the whole map on it is unfolded over the window; every other page lies at the side. */
function fit() { const w = unfolded() ? innerWidth - 18 : typeof S.width === 'number' ? clamp(S.width, 340, innerWidth - 18) : sideWidth(); if (sheet.style.width !== `${w}px`) { root.classList.add('still'); sheet.style.width = `${w}px`; requestAnimationFrame(() => root.classList.remove('still')); } size(); }
function openBook(how) {
  if (open) return; open = true; $('#try').classList.add('off'); if (Date.now() - (S.last ?? 0) > PAUSE) { S.cur = S.pages.length - 1; sy = 0; }
  if (how === 'map') { if (!isEmpty(page())) { S.cur = S.pages.length - 1; sy = 0; } root.classList.add('inplace'); mark(); page().stamp = `${now()} · ${ROOMS[room]}`; traceHere(); save(); say(LINES, 7000, 'map'); }
  else if (isEmpty(page())) page().stamp = `${now()} · ${ROOMS[room]}`;
  fit(); root.classList.add('open'); paintNow(); if (how !== 'map') { const p = restingPlace(); if (p) startWord(p[0], p[1] + 14, { hint: hintLine() }); }
}
const hintLine = () => { if (!isEmpty(page()) || (S.hints ?? 0) > 2) return ''; S.hints = (S.hints ?? 0) + 1; return 'Write or draw anything. Nothing here touches your project.'; };
const LINES = 'Draw a line to make a border. Rub one out with the right button. Pick a colour and click a land.';
function putAway() { if (!open) return; commit(); hideMenus(); hideGrips(); $('#book').classList.remove('on'); open = false; root.classList.remove('open'); setTimeout(() => root.classList.remove('inplace'), 260); document.activeElement?.blur?.(); }
$('#corner').addEventListener('click', () => openBook()); $('#cornermap').addEventListener('click', () => openBook('map')); $('#ear').addEventListener('click', putAway);
$('#edge').addEventListener('pointerdown', (e) => { const g = $('#edge'); g.setPointerCapture(e.pointerId); commit(); hideGrips(); root.classList.add('still'); const mv = (q) => { const w = innerWidth - 9 - q.clientX, wide = w > innerWidth - 60; if (page().maps.some((m) => m.full)) page().narrow = !wide; if (!wide || !page().maps.some((m) => m.full)) S.width = wide ? 'full' : Math.round(clamp(w, 340, innerWidth - 18)); fit(); paintNow(); }, up = () => { g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', up); root.classList.remove('still'); save(); }; g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up); });
$('#edge').addEventListener('dblclick', () => { const f = page().maps.some((m) => m.full); if (f) { page().narrow = !page().narrow; if (S.width === 'full') S.width = null; } else S.width = S.width === 'full' ? null : 'full'; fit(); paintNow(); save(); });
addEventListener('resize', () => { fit(); paint(); hideGrips(); });

// ---- pages: the last one is always empty ------------------------------------------------------------------------------------
function turn(n) { commit(); if (n < 0 || n >= S.pages.length) return; S.cur = n; sy = 0; hideGrips(); fit(); paintNow(); if (isEmpty(page())) { const p = restingPlace(); startWord(p[0], p[1] + 14, { hint: hintLine() }); } }
$('#prev').addEventListener('click', () => turn(S.cur - 1)); $('#next').addEventListener('click', () => turn(S.cur + 1));
$('#num').addEventListener('click', () => { commit(); hideGrips(); const b = $('#book'); if (b.classList.toggle('on')) { b.innerHTML = ''; const g = el('div', 'grid', b); S.pages.forEach((pg, i) => { const q = el('button', '', g), c = el('canvas', '', q); c.width = 520; c.height = 382; const x = c.getContext('2d'), e = extent(pg), k = Math.min(520 / Math.max(700, e.r + 24), 382 / Math.max(500, e.b + 20)); x.scale(k, k); drawPage(x, pg, k); for (const m of pg.maps) { x.save(); x.translate(m.x, m.y); x.scale(m.s, m.s); writeOn(x, pg.words.filter((w) => w.on === m.id)); x.restore(); } writeOn(x, pg.words.filter((w) => !w.on)); el('span', '', q).textContent = isEmpty(pg) ? 'An empty page' : pg.stamp; q.addEventListener('click', () => { b.classList.remove('on'); turn(i); }); }); } });
function night() { S.dark = !S.dark; look(); save(); }
for (const b of document.querySelectorAll('.night')) b.addEventListener('click', night);
function look() { root.classList.toggle('dark', S.dark); for (const p of S.pages) { p._ = null; for (const m of p.maps) m._ = null; } pens(); paper(); paint(); }
/** The paper's own grain: a few fibres, hardly seen. */
function paper() { const c = canvas(240, 240), g = c.getContext('2d'), d = g.createImageData(240, 240); let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < d.data.length; i += 4) { const v = r() < .5 ? 0 : 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = r() * (S.dark ? 7 : 9); } g.putImageData(d, 0, 0); for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(${S.dark ? '255,250,235' : '90,74,45'},${.02 + r() * .035})`; g.lineWidth = .6; const x = r() * 240, y = r() * 240, a = r() * 6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9, x + Math.cos(a + .6) * 19, y + Math.sin(a + .6) * 19); g.stroke(); } const u = `url(${c.toDataURL()})`; for (const q of ['#sheet', '#book', '#corner .leaf']) $(q).style.backgroundImage = u; }

// ---- the tray ----------------------------------------------------------------------------------------------------------------
function pens() {
  const t = $('#pens'); t.innerHTML = ''; const tone = (h, k) => `rgb(${rgb(h).map((v) => Math.round(clamp(v * k, 0, 255))).join()})`;
  PENS.forEach((p, i) => { const b = el('button', S.pen === i ? 'on' : '', t), c = ink(i); b.title = i ? `${p[2]} pencil: draws, and a click fills what is closed in` : 'Pencil'; b.setAttribute('aria-label', p[2]); b.innerHTML = `<svg viewBox="0 0 21 86"><path d="M10.5 1L18.5 21H2.5z" fill="${S.dark ? '#c9ab7c' : '#e2c594'}"/><path d="M10.5 1l3 7.4h-6z" fill="${c}"/><path d="M2.5 21q2.7-4 5.3 0 2.7-4 5.4 0 2.6-4 5.3 0V86h-16z" fill="${c}"/><path d="M2.5 21q2.7-4 5.3 0V86H2.5z" fill="${tone(c, 1.2)}"/><path d="M13.2 21q2.6-4 5.3 0V86h-5.3z" fill="${tone(c, .76)}"/></svg>`; b.addEventListener('click', () => pick(i)); });
  const r = el('button', S.pen === RUBBER ? 'on' : '', t); r.title = 'Rubber (or drag with the right button)'; r.setAttribute('aria-label', 'Rubber'); r.style.marginLeft = '7px'; r.innerHTML = '<svg viewBox="0 0 21 86"><rect x="1.5" y="3" width="18" height="83" rx="4" fill="#d99c94"/><rect x="1.5" y="26" width="18" height="60" fill="#7d93a8"/><rect x="1.5" y="26" width="18" height="3" fill="#fff" opacity=".35"/><rect x="2.5" y="4" width="4" height="22" rx="2" fill="#fff" opacity=".25"/></svg>'; r.addEventListener('click', () => pick(RUBBER));
  cursor();
}
function pick(i) { if (editing?.was && i !== RUBBER) { editing.w.c = i; els.get(editing.w.id).style.color = ink(i); } else commit(); S.pen = i; pens(); if (i > 0 && i < RUBBER && page().maps.length) say('Click a land to colour it, then type its name.', 2600, 'tint'); save(); }
function cursor() { if (S.pen === RUBBER) { live.style.cursor = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24'><circle cx='12' cy='12' r='10' fill='white' fill-opacity='.35' stroke='#555'/></svg>`)}") 12 12, crosshair`; return; } const c = ink(S.pen); live.style.cursor = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='26' height='26'><path d='M2.5 23.5l2.2-7.4L17.6 3.2a2 2 0 0 1 2.8 0l2.4 2.4a2 2 0 0 1 0 2.8L9.9 21.3z' fill='${c}' stroke='${S.dark ? '#1c1a16' : '#fffaf0'}' stroke-width='1.3'/><path d='M2.5 23.5l1.2-4 2.8 2.8z' fill='${S.dark ? '#fff' : '#1c1a16'}'/></svg>`)}") 2 24, crosshair`; }
let lowT = 0; function low() { const t = $('#tray'); t.classList.add('low'); clearTimeout(lowT); lowT = setTimeout(() => t.classList.remove('low'), 1500); }
let lastAt = null; addEventListener('pointermove', (e) => { lastAt = e; if (!act && open && e.clientY > innerHeight - 130) $('#tray').classList.remove('low'); });
$('#mapb').addEventListener('click', () => { const m = $('#mapmenu'), on = !m.classList.contains('on'); hideMenus(); if (!on) return; m.innerHTML = ''; const e = isEmpty(page());
  for (const [kind, name] of [['earth', e ? 'The map behind' : 'This map'], ['coasts', 'Its coasts only'], ['world', 'The Earth'], ['sea', 'An empty sea']]) { const b = el('button', '', m), c = el('canvas', '', b); c.width = 292; c.height = 184; const t = { id: -1, kind: kind === 'world' ? 'earth' : kind, s: 1, cut: {}, full: true, w: 292, h: 184, v: kind === 'world' ? { x: 146, y: 112, lon: 12, lat: 28, k: 47 } : { x: 146, y: 92, lon: CAM.lon, lat: CAM.lat, k: CAM.k * .23 } }; const pg = { lines: kind === 'sea' ? [{ on: -1, p: ring(150, 88, 74, 44, 5), c: 0, w: 2.6 }] : [], tints: [], words: [], maps: [t], pics: [] }; const g = c.getContext('2d'); g.drawImage(mapPicture(t, pg, 1), 0, 0); for (const l of pg.lines) drawLine(g, l, 1); b.append(name); b.addEventListener('click', () => { hideMenus(); addMap(kind); }); }
  m.classList.add('on'); $('#mapb').classList.add('on'); });
function hideMenus() { $('#mapmenu').classList.remove('on'); $('#mapb').classList.remove('on'); $('#menu').style.display = 'none'; }

// ---- only when asked: the way from the page into the project (told here, done in the software) -----------------------------------
const told = {}; let sayT = 0; function say(t, ms = 3600, once) { if (once) { told[once] = (told[once] ?? 0) + 1; if (told[once] > 2) return; } const s = $('#say'); s.textContent = t; s.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => s.classList.remove('on'), ms); }
function menuAt(cx, cy, x, y) {
  const w = wordAt(x, y), m = mapAt(x, y), M = $('#menu'), inLand = m && shut(m, x, y), tint = tintAt(m, x, y); M.innerHTML = ''; const item = (t, k, f) => { const b = el('button', '', M); b.append(t); if (k) { const s = el('span', '', b); s.textContent = k; s.style.color = '#8e8e8e'; } b.addEventListener('click', () => { hideMenus(); f(); }); };
  if (w) { item('Make it an event…', '', () => say(`In the software: a new event opens with “${w.t.split('\n')[0]}” filled in, at the date of this page. The page keeps its words.`, 5200)); item('Stick it on something…', '', () => say('Drag the words by their dots over your work and let go: they stay there as a note. The page keeps its words.', 5200)); el('hr', '', M); item('Rub out', '', () => { mark(); page().words = page().words.filter((q) => q !== w); if (w.on) touchPic(w.on); paint(); save(); }); }
  else if (m) { if (inLand) item('Make this land in History…', '', () => say('In the software: History opens with this land chosen, along its own borders, ready for a name and a date.', 5200)); item('Trace this map in History', '', () => say('In the software: your drawing lies faintly over the real map as a guide while you draw the real borders.', 5200)); item('What happens next (copy beside)', '+', () => nextMap(m)); el('hr', '', M); if (!m.full) item('Take this map off the page', '', () => { mark(); const pg = page(); pg.maps = pg.maps.filter((q) => q !== m); for (const k of ['lines', 'tints', 'words']) pg[k] = pg[k].filter((q) => q.on !== m.id); hideGrips(); paint(); save(); }); if (Object.keys(m.cut).length) item('Put its borders back', '', () => { mark(); m.cut = {}; m._ = null; paint(); save(); }); }
  else { item('Undo', 'Ctrl+Z', () => back(undo, redo)); item('Save this page as a picture', '', savePicture); item(S.dark ? 'Light paper' : 'Night paper', '', night); el('hr', '', M); item('Clear this page', '', () => { mark(); S.pages[S.cur] = { ...blank(), id: page().id }; paint(); save(); }); }
  if (tint && !w) item('Take the colour off', '', () => { mark(); page().tints = page().tints.filter((q) => q.id !== tint.id); touch(m?.id ?? 0); paint(); save(); });
  if (w || m) { const s = el('small', '', M); s.textContent = 'Never needed. Only if you want it.'; }
  M.style.display = 'block'; const b = M.getBoundingClientRect(); M.style.left = `${Math.min(cx, innerWidth - b.width - 8)}px`; M.style.top = `${Math.min(cy, innerHeight - b.height - 8)}px`;
}
addEventListener('pointerdown', (e) => { if (!e.target.closest('#menu')) $('#menu').style.display = 'none'; if (!e.target.closest('#mapmenu,#mapb')) { $('#mapmenu').classList.remove('on'); $('#mapb').classList.remove('on'); } }, true);
function savePicture() { const pg = page(), e = extent(pg), c = canvas((e.r + 40) * 2, (e.b + 40) * 2), g = c.getContext('2d'); g.fillStyle = S.dark ? '#2b2822' : '#efe8d8'; g.fillRect(0, 0, c.width, c.height); g.scale(2, 2); drawPage(g, pg, 2); for (const m of pg.maps) { g.save(); g.translate(m.x, m.y); g.scale(m.s, m.s); writeOn(g, pg.words.filter((w) => w.on === m.id)); g.restore(); } writeOn(g, pg.words.filter((w) => !w.on)); const a = el('a'); a.download = 'page.png'; a.href = c.toDataURL('image/png'); a.click(); }
/** A note stuck onto the work: here on the photo, with the country it fell on. */
function stick(t, q) {
  const k = photoScale(), n = el('div', 'stuck', $('#work')); n.textContent = t.t; n.style.left = `${q.clientX}px`; n.style.top = `${q.clientY}px`; const i = el('i', '', n), r = room === 'history' ? landUnder(q.clientX / k, q.clientY / k) : null; i.textContent = r ? `a note on ${r}` : 'a note, here'; hideGrips(); say(r ? `Stuck on ${r}. The page keeps its words.` : 'Stuck here. The page keeps its words.', 3200);
}
function landUnder(px, py) { if (px < 322 || px > 1602 || py < 70 || py > 1006) return null; const m = { id: -2, kind: 'earth', s: 1, cut: {}, w: 1916, h: 1118, v: { x: CAM.x, y: CAM.y, lon: CAM.lon, lat: CAM.lat, k: CAM.k } }, R = regions(m, { lines: [], tints: [{ id: 1, x: px, y: py, c: 1, on: -2 }], words: [] }), at2 = place(m); return LANDS.find((L) => { const [x, y] = at2(L.at); return x > 0 && y > 0 && x < 1916 && y < 1118 && R.which(x, y) === 1; })?.name ?? null; }

// ---- keys: letters are words; Esc is always the way back ----------------------------------------------------------------------------
addEventListener('keydown', (e) => {
  const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (!open) { if (k === 'j' && !e.altKey) { e.preventDefault(); openBook(e.shiftKey ? 'map' : ''); } return; }
  if (e.key === 'Escape' || (mod && k === 'j')) { e.preventDefault(); if ($('#mapmenu').classList.contains('on') || $('#menu').style.display === 'block') return hideMenus(); if ($('#book').classList.contains('on')) return $('#book').classList.remove('on'); return putAway(); }
  if (mod && (k === 'z' || k === 'y')) { if (editing && editing.w.t !== editing.was && k === 'z' && !e.shiftKey) return; e.preventDefault(); if (k === 'y' || e.shiftKey) back(redo, undo); else back(undo, redo); return; }
  if (e.key === 'PageUp') { e.preventDefault(); return turn(S.cur - 1); } if (e.key === 'PageDown') { e.preventDefault(); return turn(S.cur + 1); }
  if (editing && e.key === 'Tab') { e.preventDefault(); document.execCommand('insertText', false, '    '); return; }
  if (editing || mod || e.altKey || $('#book').classList.contains('on')) return;
  if (e.key === 'ArrowLeft') return turn(S.cur - 1); if (e.key === 'ArrowRight') return turn(S.cur + 1);
  if ((e.key === 'Delete' || e.key === 'Backspace') && held?.loop) { mark(); const pg = page(), gone = new Set(parts(held)), on = new Set(held.maps.map((m) => m.id)); for (const q of ['lines', 'words', 'tints', 'maps', 'pics']) pg[q] = pg[q].filter((v) => !gone.has(v) && !on.has(v.on)); touch(0); hideGrips(); paint(); save(); return; }
  if (e.key === ' ') { e.preventDefault(); spaceHeld = true; live.style.cursor = 'grab'; return; }
  hover ??= lastAt ? [...at(lastAt)] : [vw / z * .3, sy + vh / z * .4]; if (e.key.length === 1) { const m = mapAt(hover[0], hover[1]), inLand = shut(m, hover[0], hover[1]); hideGrips(); startWord(hover[0], hover[1], { on: m?.id ?? 0, mid: inLand }); }
});
addEventListener('keyup', (e) => { if (e.key === ' ') { spaceHeld = false; cursor(); } });
addEventListener('paste', (e) => { if (!open) return; const f = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'))?.getAsFile(); if (f) { e.preventDefault(); bring(f); return; } const t = e.clipboardData?.getData('text/plain')?.trim(); if (t && !editing) { e.preventDefault(); const p = hover ?? [80, 90], w = startWord(p[0], p[1], { on: mapAt(p[0], p[1])?.id ?? 0 }); els.get(w.id).textContent = t; w.t = t; commit(); } });
addEventListener('dragover', (e) => e.preventDefault()); addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer?.files?.[0]; if (f?.type.startsWith('image/')) { if (!open) openBook(); bring(f, at(e)); } });
function bring(f, p) { const r = new FileReader(); r.onload = () => { const i = new Image(); i.onload = () => { commit(); mark(); const w = Math.min(360, i.width), x = p ?? hover ?? [80, 80]; page().pics.push({ id: nid(), src: r.result, x: x[0], y: x[1], w, h: w * i.height / i.width }); paint(); save(); }; i.src = r.result; }; r.readAsDataURL(f); }

// ---- the pages drawn beforehand, to look at --------------------------------------------------------------------------------------------
function ring(cx, cy, rx, ry, seed = 1, n = 60) { const p = []; for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, r = .78 + .44 * wob2(Math.cos(a) * 1.7 + seed * 9, Math.sin(a) * 1.7 + seed * 5) + .1 * (wob2(Math.cos(a) * 6 + seed, Math.sin(a) * 6) - .5); p.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]); } p.push(p[0]); return round1(resample(p, 3)); }
function hand(p, k = 1) { let L = 0; const q = resample(p, 9).map(([x, y], i, a) => { L += i ? 9 : 0; return [x + (wob(L * .05 + p[0][0]) - .5) * 2.6 * k, y + (wob(L * .05 + p[0][1] + 77) - .5) * 2.6 * k]; }); return round1(soften(resample(q, 3), 4)); }
function examples() {
  const pg = (stamp) => { const p = { id: nid(), stamp, maps: [], lines: [], words: [], tints: [], pics: [] }; S.pages.push(p); S.cur = S.pages.length - 1; return p; };
  const W = (x, y, t, o = {}) => page().words.push({ id: nid(), x, y, t, c: 0, z: 20, mid: false, on: 0, ...o }), L = (p, c = 0, o = {}) => page().lines.push({ id: nid(), p: hand(p, o.k), c, w: 2.7, on: 0, a: 0, ...o }), T = (x, y, c, on = 0) => page().tints.push({ id: nid(), x, y, c, on });
  const oval = (x, y, a, b, c) => { const p = []; for (let i = 0; i <= 46; i++) { const t = -2 + i / 42 * 2 * Math.PI; p.push([x + Math.cos(t) * a * (1 + i * .0011), y + Math.sin(t) * b * (1 + i * .0016)]); } L(p, c); };
  // 1: words and doodles
  pg('14 December, 23:47 · Timeline · 2031');
  W(64, 56, 'it opens on ice', { z: 40 }); W(68, 120, 'the river freezes over, nobody can sail,\nand suddenly the king with no coast\nis the only one who can move an army');
  W(620, 96, 'a king with no coast', { z: 24, c: 5 }); L([[652, 140], [676, 196], [652, 240]], 5, { a: 1 }); W(560, 254, 'he needs a port. any port.', { z: 22 }); oval(778, 270, 54, 22, 1);
  L([[840, 258], [900, 236], [940, 186]], 1, { a: 1 }); W(880, 138, 'the Straits??', { c: 1, z: 26 });
  L([[80, 372], [300, 366], [520, 374], [760, 368], [960, 372]]); for (const [x, y] of [[132, 370], [420, 370], [700, 370]]) L([[x, y - 13], [x + 1, y + 13]]);
  W(104, 392, '2031\nthe ice'); W(384, 392, '2036\nthe union'); W(668, 392, '2040\nit breaks', { c: 1 }); L([[964, 361], [978, 371], [962, 382]]);
  W(70, 500, 'who profits?', { z: 26, c: 4 }); L([[232, 520], [282, 512], [326, 522]], 4, { a: 1 }); W(340, 500, 'the harbour families', { z: 22 }); W(342, 534, '(give them a flag)', { z: 16 });
  L([[580, 498], [684, 494], [686, 566], [582, 570], [580, 498]]); L([[580, 534], [685, 530]]); L([[632, 496], [634, 568]]); T(606, 516, 5); T(660, 548, 5); T(660, 512, 3); T(606, 552, 3);
  L([[742, 548], [768, 582], [862, 582], [884, 546], [742, 548]]); L([[812, 546], [810, 470], [858, 528], [814, 532]]); T(800, 566, 2); T(826, 512, 1); L([[716, 598], [746, 592], [776, 600], [806, 592], [838, 600], [872, 592], [908, 599]], 5);
  W(68, 618, 'don’t explain the ice. ever.');
  // 2: borders on a map
  let p = pg('19 December, 22:10 · History · 4 March 2031'); const w2 = 940, h2 = 560, m = { id: nid(), kind: 'earth', s: 1, cut: {}, x: 40, y: 66, w: w2, h: h2, v: { x: w2 / 2, y: h2 / 2, lon: 24, lat: 45, k: 2050 } }; p.maps.push(m);
  const join = (q, list) => { const ids = list.map((n) => LANDS.findIndex((l) => l.name === n)); for (const a of pathsOf(q).arcs) if (BORDER[a.i].of.every((c) => ids.includes(c))) q.cut[a.i] = [[0, a.p.length - 1]]; };
  const say2 = (q, lon, lat, t, o = {}) => { const [x, y] = place(q)([lon, lat]); W(x, y, t, { mid: true, on: q.id, z: 21, ...o }); }, col = (q, lon, lat, c) => { const [x, y] = place(q)([lon, lat]); T(x, y, c, q.id); };
  const bor = (q, pts, c, o = {}) => { const l = { id: nid(), p: hand(pts, .8), c, w: 2.7, on: q.id, a: 0, ...o }; if (!l.a) { q._ = null; meet(l, q, page()); } page().lines.push(l); q._ = null; }, onmap = (q, pts) => pts.map(place(q)), union = ['Austria', 'Hungary', 'Slovakia', 'Slovenia', 'Croatia']; join(m, union);
  col(m, 19.3, 47, 5); say2(m, 17.2, 47.15, 'the Danube Union', { c: 5, z: 25 });
  bor(m, onmap(m, [[26.05, 40.72], [27.2, 41.35], [28.1, 41.98]]), 1); bor(m, onmap(m, [[26.95, 39.55], [28.6, 39.95], [30.2, 40.3], [31.2, 41.12]]), 1); col(m, 28.2, 41.2, 1); col(m, 29.3, 40.6, 1); say2(m, 31.6, 42.4, 'the Straits', { c: 1, z: 23 });
  bor(m, onmap(m, [[20.6, 46.6], [23.6, 45.2], [26.9, 43.3], [28.9, 41.95]]), 5, { a: 1 }); say2(m, 26.4, 45.2, 'spring 2032', { z: 17, c: 5 });
  W(48, 646, 'what if they just… join up?', { z: 24 }); W(52, 684, 'five countries, one river. then they look south.'); W(650, 648, 'who stops them? Bulgaria? nobody?', { c: 1, z: 19 });
  // 3: what happens next
  p = pg('20 December, 00:31 · History · 4 March 2031'); const mk = (i, from) => { const q = { id: nid(), kind: 'earth', s: 1, cut: {}, x: 34 + i * 338, y: 128, w: 292, h: 250, from, v: { x: 146, y: 125, lon: 21.5, lat: 45.2, k: 880 } }; page().maps.push(q); return q; };
  W(40, 48, 'three winters', { z: 34 }); const a = mk(0, 0), b = mk(1, a.id), c = mk(2, b.id), all = [...union, 'Serbia', 'Romania', 'Bosnia and Herzegovina']; join(a, ['Austria', 'Hungary']); col(a, 17.6, 47.1, 5); join(b, all); col(b, 19.3, 47, 5); join(c, all); bor(c, onmap(c, [[21.9, 48.5], [21.2, 46.5], [20.9, 44.6], [21.9, 42.4]]), 1); col(c, 17.6, 47.1, 5); col(c, 25, 45.8, 2);
  say2(a, 17.2, 47.1, 'union', { z: 17, c: 5 }); say2(b, 19.8, 46.2, 'union', { z: 20, c: 5 }); say2(c, 16.9, 46.6, 'west', { z: 17, c: 5 }); say2(c, 25, 45.9, 'east', { z: 18, c: 2 });
  for (const q of [a, b]) L([[q.x + 298, 252], [q.x + 330, 250]], 0, { a: 1, w: 2.2 }); W(46, 390, '2031  the two sign'); W(384, 390, '2036  it reaches the sea'); W(722, 390, '2040  and breaks in two', { c: 1 }); W(46, 470, 'nobody wanted the second winter.', { z: 24 });
  // 4: a land of one's own
  p = pg('20 December, 16:05 · Map Studio'); const q = { id: nid(), kind: 'sea', s: 1, cut: {}, x: 40, y: 60, w: 920, h: 540, v: { x: 0, y: 0, lon: 0, lat: 0, k: 1 } }; p.maps.push(q); const own = (r) => { page().lines.push({ id: nid(), p: r, c: 0, w: 2.7, on: q.id, a: 0 }); q._ = null; };
  own(ring(400, 262, 268, 168, 3, 110)); own(ring(742, 380, 92, 58, 8, 70)); own(ring(790, 176, 40, 26, 12)); own(ring(838, 236, 24, 34, 15)); own(ring(150, 440, 46, 30, 21));
  bor(q, [[336, 74], [352, 170], [330, 262], [372, 350], [356, 440]], 0); bor(q, [[340, 236], [470, 214], [560, 246], [626, 238]], 0);
  T(240, 260, 4, q.id); T(500, 150, 1, q.id); T(500, 340, 3, q.id); T(742, 380, 6, q.id); W(236, 268, 'Harrow', { mid: true, on: q.id, z: 32, c: 4 }); W(486, 158, 'Vell', { mid: true, on: q.id, z: 30, c: 1 }); W(480, 330, 'the Marches', { mid: true, on: q.id, z: 26 }); W(744, 384, 'Osk', { mid: true, on: q.id, z: 22, c: 6 }); W(738, 88, 'the salt islands', { on: q.id, z: 18 });
  L([[660, 420], [628, 446], [590, 440], [560, 416]], 6, { on: q.id, a: 1 }); W(48, 620, 'Osk has ships. Harrow has bread.\nthat’s the whole war.', { z: 22 });
  S.pages.push(blank()); S.cur = S.pages.length - 1;
}

// ---- the software behind (a photo) -----------------------------------------------------------------------------------------------------
function rooms() { const w = $('#work'), k = photoScale(); w.style.backgroundImage = `url(${D.photo[room]})`; w.style.backgroundSize = `${1916 * k}px auto`; for (const t of w.querySelectorAll('.tab')) t.remove(); for (const [id, x, W] of [['history', 474, 74], ['timeline', 556, 70], ['present', 736, 68]]) { const b = el('div', 'tab', w); Object.assign(b.style, { left: `${x * k}px`, top: 0, width: `${W * k}px`, height: `${34 * k}px` }); b.title = 'In this try-out, the rooms History, Timeline and Presentation can be opened'; b.addEventListener('click', () => { room = id; for (const n of w.querySelectorAll('.stuck')) n.style.display = id === 'history' ? '' : 'none'; rooms(); }); } }
addEventListener('resize', rooms);
$('#again').addEventListener('click', () => { try { localStorage.removeItem(KEEP); } catch { /* nothing was kept */ } location.reload(); });
(async () => {
  try { await document.fonts.load('600 20px Klee'); } catch { /* another hand then */ }
  try { const i = new Image(); i.src = D.hills; await i.decode(); HILLS = i; } catch { /* then without mountains */ }
  let kept = null; try { kept = JSON.parse(localStorage.getItem(KEEP) ?? 'null'); } catch { /* nothing kept */ }
  if (kept?.pages?.length) Object.assign(S, kept); else examples();
  S.last = Date.now(); fit(); look(); rooms(); foot(); window.SKETCH = { S, openBook, putAway, turn, pick, paintNow, at: (x, y) => { const r = live.getBoundingClientRect(); return [r.left + x * z, r.top + (y - sy) * z]; }, zoom: () => z, place, CAM, photoScale, regions, page, edit, startWord, commit };
})();
