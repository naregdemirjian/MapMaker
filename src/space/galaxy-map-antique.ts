// The Antique chart (D3046): the galaxy's 2D map as an old engraver would have cut it. The stars are fine dots, denser where they
// stand denser; the powers' grounds are laid on in watercolour, stronger along a broken border; round it all runs a ring of
// degrees. The parchment belongs to the sheet and lies still; dots and washes belong to the galaxy and move with it.
import { billows, lot, lumps } from '../star-look/chart-marks.ts';
import { blend, CINZEL, CORMORANT, type MapDesign, type Marked, type Rgb } from './galaxy-map-design.ts';
import { along, type Between, stroke } from './galaxy-map-lines.ts';
import { css, type Ctx, laying, scaleLength, type SheetMaker, WITHIN } from './galaxy-map-sheet.ts';
import { knobsOf } from './galaxy-map-look.ts';

const INK: Rgb = [64, 41, 22], PAPER: Rgb = [232, 213, 172], RED: Rgb = [138, 42, 24];

/** Lots for a cell (two numbers from 0 to 1), lumps by them, and the engraver's dots. */
const HELPS = `
vec2 lots(ivec3 c) { uvec3 v = uvec3(c) * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; return vec2(v.xy) / 4294967295.0; }
float lump(vec2 p, int seed) { ivec2 i = ivec2(floor(p)); vec2 f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(lots(ivec3(i, seed)).x, lots(ivec3(i + ivec2(1, 0), seed)).x, f.x), mix(lots(ivec3(i + ivec2(0, 1), seed)).x, lots(ivec3(i + 1, seed)).x, f.x), f.y); }
/** Lumps about \`size\` of the design's pixels across at any nearness, that stand still on the galaxy. */
float lumpy(vec2 at, float px, float size, int seed) { float l = log2(px * size), i = floor(l); return mix(lump(at / exp2(i), seed + 7 * int(i)), lump(at / exp2(i + 1.0), seed + 7 * int(i) + 7), l - i); }
/** Dots, \`want\` of them on one of the design's pixels: how much of the pixel is ink. Each has its place in the galaxy. Every cell of a grid has one, and so has every cell of the grid twice as fine: of its four the one the wider cell's dot stands in keeps that, the others get their own; so that the nearer it is seen the more there are, and none ever moves. */
float dotted(vec2 at, float px, float want) {
  float one = log2(4096.0 / px), most = one + 0.5 * log2(max(want, 1e-7)); int first = int(floor(one)) - 6, last = max(int(ceil(most)), first); if (most < float(first) - 3.0) return 0.0;
  float cell = 4096.0 * exp2(-float(last)), ink = 0.0; vec2 q = at / cell; ivec2 c = ivec2(floor(q)), to = ivec2(sign(fract(q) - 0.5));
  for (int n = 0; n < 4; n++) {
    ivec2 me = c + ivec2(n & 1, n >> 1) * to; vec2 dot_ = vec2(0.0); float due = 0.0;
    for (int b = first; b <= last; b++) {
      float w = 4096.0 * exp2(-float(b)); ivec2 i = me >> (last - b), had = b == first ? i + 9 : ivec2(floor(dot_ / w)); if (had == i) continue;
      vec2 r = lots(ivec3(i, b)); dot_ = (vec2(i) + 0.5 + 0.66 * (r - 0.5)) * w; float h = fract(r.x * 61.0 + r.y * 7.0);
      due = b == first ? float(b) + 0.5 * log2(h + 0.001) : float(b - 1) + 0.5 * log2(1.0 + h + (all(notEqual(had, i)) ? 0.0 : (had.x != i.x) == (((i.x >> 1) + (i.y >> 1) & 1) == 0) ? 1.0 : 2.0));
    }
    float older = most - due; if (older <= 0.0) continue; float r = smoothstep(0.0, 0.35, older) * (0.60 + 0.16 * min(older, 4.0));
    ink = max(ink, clamp((r - length(at - dot_) / px) * uOne + 0.5, 0.0, 1.0) * min(1.0, 2.0 * r * uOne));
  }
  return ink;
}
`;

/** The parchment: patches, darker edges that wander, a few stains, the tooth of the paper. */
function parchment(ctx: Ctx, w: number, h: number, k: number): void {
  const cols = 480, rows = Math.max(8, Math.round((cols * h) / w)), small = new OffscreenCanvas(cols, rows), g = small.getContext('2d')!, img = g.createImageData(cols, rows), W = w / k, H = h / k, by = Math.min(1.4, Math.max(0.5, Math.min(W, H) / 1000)), dark: Rgb = [112, 70, 30], pale: Rgb = [250, 238, 208];
  const stains = Array.from({ length: 6 }, (_, i) => ({ x: lot(i, 1, 77) * W, y: lot(i, 2, 77) * H, r: (60 + 190 * lot(i, 3, 77) ** 1.5) * by, s: 0.5 + 0.5 * lot(i, 4, 77) }));
  for (let j = 0, o = 0; j < rows; j++) for (let i = 0; i < cols; i++, o += 4) {
    const x = ((i + 0.5) / cols) * W, y = ((j + 0.5) / rows) * H, soft = (billows(x / (330 * by) + 11, y / (330 * by) + 5, 5, 4) - 0.5) * 2, fine = billows(x / (60 * by), y / (60 * by), 405, 3) - 0.5, d = Math.min(x, y, W - x, H - y) + (billows(x / (210 * by) + 3, y / (210 * by) + 9, 905, 3) - 0.5) * 120 * by, corner = Math.hypot((2 * x) / W - 1, (2 * y) / H - 1);
    let v = 0.17 * soft + 0.07 * fine + 0.62 * Math.max(0, 1 - Math.max(0, d) / (150 * by)) ** 2.4 + 0.2 * Math.max(0, corner - 0.72) ** 1.5;
    for (const b of stains) { const r = Math.hypot(x - b.x, y - b.y) / b.r + (lumps(x / (46 * by) + b.x, y / (46 * by) + b.y, 1305) - 0.5) * 0.3; if (r < 1) v += 0.035 * b.s; v += 0.06 * b.s * Math.exp(-(((r - 1) / 0.035) ** 2)); }
    const c = v > 0 ? dark : pale; img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = Math.round(255 * Math.min(1, Math.abs(v)));
  }
  g.putImageData(img, 0, 0); ctx.fillStyle = css(PAPER); ctx.fillRect(0, 0, w, h); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(small, 0, 0, w, h);
  const n = 160, tooth = new OffscreenCanvas(n, n), q = tooth.getContext('2d')!, grain = q.createImageData(n, n); for (let i = 0; i < n * n; i++) { const v = lot(i % n, Math.floor(i / n), 31) + lot(Math.floor((i % n) / 2), Math.floor(i / n / 2), 32) - 1, a = Math.abs(v); grain.data.set(v > 0 ? [96, 60, 26, 26 * a] : [255, 246, 222, 34 * a], 4 * i); }
  q.putImageData(grain, 0, 0); const p = ctx.createPattern(tooth, 'repeat'); if (p) { ctx.fillStyle = p; ctx.fillRect(0, 0, w, h); }
}

/** The numbers on the ring of degrees: which, and where from the middle (pixels), as many as have room. */
const degrees = (r: number, turn: number, k: number): Array<{ d: number; a: number; x: number; y: number }> => {
  const each = [30, 10, 5, 1].filter((d) => (d * Math.PI * r) / 180 >= 62 * k).pop() ?? 90;
  return Array.from({ length: 360 / each }, (_, i) => { const d = i * each, a = turn - (d * Math.PI) / 180; return { d, a, x: (r + 21 * k) * Math.cos(a), y: (r + 21 * k) * Math.sin(a) }; });
};
/** The broken borders, and the ring of degrees where the chart ends: blocks of five degrees, a line at every one, their numbers. */
function marks(o: Marked): void {
  const { ctx, size: k, turn, middle: [mx, my], width: W, height: H } = o, r = o.radius * o.scale, ink = css(INK, 0.85);
  ctx.lineCap = 'butt'; ctx.setLineDash([7 * k, 3.6 * k]); ctx.lineWidth = 1.5 * k; for (const p of o.powers) { const b = o.border(p.id); if (b) { ctx.strokeStyle = css(blend(p.colour, [44, 24, 10], 0.5), 0.95); ctx.stroke(b); } } ctx.setLineDash([]);
  const far = Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => Math.hypot(x - mx, y - my))), near = Math.hypot(Math.max(0, mx - W, -mx), Math.max(0, my - H, -my)); if (r > far || r + 30 * k < near) return;
  const ring = (at: number, width: number): void => { ctx.lineWidth = width * k; ctx.beginPath(); ctx.arc(mx, my, at, 0, 2 * Math.PI); ctx.stroke(); }, rad = Math.PI / 180, on = (deg: number): number => -deg * rad + turn; ctx.strokeStyle = ink; ctx.fillStyle = ink;
  ring(r, 1.2); ring(r + 5 * k, 0.8); ring(r + 8.5 * k, 1.5);
  ctx.beginPath(); for (let d = 0; d < 360; d += 10) { ctx.moveTo(mx + r * Math.cos(on(d)), my + r * Math.sin(on(d))); ctx.arc(mx, my, r, on(d), on(d + 5), true); ctx.arc(mx, my, r + 5 * k, on(d + 5), on(d)); ctx.closePath(); } ctx.fill();
  ctx.lineWidth = 0.7 * k; ctx.beginPath(); if (rad * r > 4 * k) for (let d = 0; d < 360; d++) { const a = on(d), to = r + (d % 5 ? 11 : 13) * k; ctx.moveTo(mx + (r + 8.5 * k) * Math.cos(a), my + (r + 8.5 * k) * Math.sin(a)); ctx.lineTo(mx + to * Math.cos(a), my + to * Math.sin(a)); } ctx.stroke();
  if (o.few) return; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const { d, a, ...at } of degrees(r, turn, k)) { const x = mx + at.x, y = my + at.y; if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue; ctx.save(); ctx.translate(x, y); ctx.rotate(a + (Math.sin(a) > 0.02 ? -Math.PI / 2 : Math.PI / 2)); ctx.font = `600 ${((d % 30 ? 12 : 14) * k).toFixed(1)}px ${CORMORANT}`; ctx.fillText(`${d}°`, 0, 0); ctx.restore(); }
}

/** The ring's numbers, that nothing may lie on, and the ring itself, that nothing should. */
const taken: MapDesign['taken'] = ({ scale, turn, size: k, radius }) => {
  const r = radius * scale, n = r < 12000 * k ? Math.ceil((2 * Math.PI * r) / (13 * k)) : 0; if (r > 1e5 * k) return [];
  return [...degrees(r, turn, k).map(({ x, y }) => [x - 15 * k, y - 9 * k, x + 15 * k, y + 9 * k, 1e9] as const), ...Array.from({ length: n }, (_, i) => { const a = (2 * Math.PI * i) / n, x = (r + 6 * k) * Math.cos(a), y = (r + 6 * k) * Math.sin(a); return [x - 6 * k, y - 6 * k, x + 6 * k, y + 6 * k, 0.5] as const; })];
};

/** A rose of sixteen points: its long ones lie as the ring's quarters do. */
function rose(ctx: Ctx, x: number, y: number, r: number, turn: number, k: number): void {
  const ink = css(INK), paper = css([240, 224, 188]); ctx.lineJoin = 'round'; ctx.fillStyle = css([240, 224, 188], 0.62); ctx.strokeStyle = ink; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
  for (const [at, width] of [[1, 1.3], [0.92, 0.7], [0.5, 0.7]]) { ctx.lineWidth = width * k; ctx.beginPath(); ctx.arc(x, y, r * at, 0, 2 * Math.PI); ctx.stroke(); }
  ctx.lineWidth = 0.7 * k; ctx.beginPath(); for (let i = 0; i < 72; i++) { const a = turn + (i * Math.PI) / 36; ctx.moveTo(x + 0.92 * r * Math.cos(a), y + 0.92 * r * Math.sin(a)); ctx.lineTo(x + (i % 2 ? 0.96 : 1) * r * Math.cos(a), y + (i % 2 ? 0.96 : 1) * r * Math.sin(a)); } ctx.stroke();
  const point = (a: number, long: number, waist: number, spread: number): void => { const tip = [x + long * r * Math.cos(a), y + long * r * Math.sin(a)]; for (const s of [1, -1]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + waist * r * Math.cos(a + s * spread), y + waist * r * Math.sin(a + s * spread)); ctx.lineTo(tip[0], tip[1]); ctx.closePath(); ctx.fillStyle = s > 0 ? paper : ink; ctx.fill(); ctx.stroke(); } };
  for (let i = 0; i < 8; i++) point(turn + Math.PI / 8 + (i * Math.PI) / 4, 0.5, 0.12, Math.PI / 8); for (let i = 0; i < 4; i++) point(turn + Math.PI / 4 + (i * Math.PI) / 2, 0.7, 0.16, Math.PI / 4); for (let i = 0; i < 4; i++) point(turn + (i * Math.PI) / 2, i === 0 ? 1.16 : 0.92, 0.19, Math.PI / 4);
}

const sheet: SheetMaker = (ctx, _, said, box) => {
  const { x, y, w, h, size: k } = box, on = laying(ctx, box, CORMORANT, 13), { f, font, spaced, wide, short } = on, room = f + (WITHIN + 7) * k, foot = y + h - room, ink = css(INK);
  on.parts.push(() => { ctx.strokeStyle = css(INK, 0.8); for (const [o, width] of [[f, 0.8], [f - 4 * k, 1.7]]) { ctx.lineWidth = width * k; ctx.strokeRect(x + o, y + o, w - 2 * o, h - 2 * o); } });
  const plate = (l: number, t: number, bw: number, bh: number): void => { ctx.fillStyle = css([240, 224, 188], 0.93); ctx.fillRect(l, t, bw, bh); ctx.strokeStyle = ink; ctx.lineWidth = 1.5 * k; ctx.strokeRect(l, t, bw, bh); ctx.lineWidth = 0.7 * k; ctx.strokeRect(l + 4 * k, t + 4 * k, bw - 8 * k, bh - 8 * k); };
  if (said.title && w >= 520 * k) {
    const big = font(700, 19, false, CINZEL), small = font(600, 15, true), pad = 24 * k, most = 0.4 * w - 2 * pad, title = short(said.title.toUpperCase(), big, most, 2.6), under = said.under ? short(said.under, small, most) : '', long = wide(title, big, 2.6) - 2.6 * k, bw = Math.max(long, under ? wide(under, small) : 0) + 2 * pad, bh = (under ? 78 : 46) * k, l = x + w - room - bw, t = y + room, m = l + bw / 2;
    on.put(l, t, bw, bh, () => {
      plate(l, t, bw, bh); ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.font = big; spaced(2.6); ctx.fillText(title, m + 1.3 * k, t + 25 * k); spaced(0); if (!under) return;
      const half = Math.min(bw / 2 - pad, 74 * k), at = t + 41.5 * k, d = 2.8 * k; ctx.lineWidth = 0.8 * k; ctx.strokeStyle = ink; ctx.beginPath(); ctx.moveTo(m - half, at); ctx.lineTo(m - 2 * d, at); ctx.moveTo(m + 2 * d, at); ctx.lineTo(m + half, at); ctx.stroke(); ctx.fillStyle = css(RED); ctx.beginPath(); ctx.moveTo(m, at - d); ctx.lineTo(m + d, at); ctx.lineTo(m, at + d); ctx.lineTo(m - d, at); ctx.fill(); ctx.fillStyle = ink; ctx.font = small; ctx.fillText(under, m, t + 57 * k);
    });
  }
  if (w >= 700 * k && h >= 420 * k) { const r = 50 * k, l = x + room, t = foot - (box.free?.left ?? 0) - 2.34 * r; on.put(l, t, 2.34 * r, 2.34 * r, () => rose(ctx, l + 1.17 * r, t + 1.17 * r, r, said.turn ?? 0, k)); }
  const ly = scaleLength(box.scale, Math.min(260 * k, 0.2 * w)), words = font(600, 14.5, true);
  if (ly && w >= 520 * k) {
    const pad = 18 * k, len = ly * box.scale, text = `${ly.toLocaleString('en-GB')} light-year${ly === 1 ? '' : 's'}`, bw = Math.max(len, wide(text, words)) + 2 * pad, bh = 52 * k, l = x + w - room - (box.free?.right ?? 0) - bw, t = foot - bh, from = l + (bw - len) / 2, row = 3.2 * k, at = t + 32 * k;
    on.put(l, t, bw, bh, () => { plate(l, t, bw, bh); ctx.fillStyle = ink; ctx.font = words; ctx.textAlign = 'center'; ctx.fillText(text, l + bw / 2, t + 18 * k); for (let i = 0; i < 5; i++) ctx.fillRect(from + (i * len) / 5, at + (i % 2 ? row : 0), len / 5, row); ctx.lineWidth = 0.8 * k; ctx.strokeRect(from, at, len, 2 * row); });
  }
  return on.done();
};

const HALO: Rgb = [240, 224, 188];
/** Two swords crossed, their points up, at steps along a front. */
function swords(o: Between): void {
  const { ctx, k } = o; along(o, 74 * k, (x, y, _a, _b, grown) => {
    if (grown < 0.3) return; const r = 8.6 * k * grown; ctx.save(); ctx.translate(x, y); ctx.fillStyle = css(HALO, 0.92); ctx.beginPath(); ctx.arc(0, 0, r * 1.12, 0, 2 * Math.PI); ctx.fill(); ctx.lineCap = 'round';
    for (const s of [1, -1]) { ctx.save(); ctx.rotate((s * Math.PI) / 4); ctx.strokeStyle = css(INK); ctx.lineWidth = 1.5 * k * grown; ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, 0.92 * r); ctx.stroke(); ctx.strokeStyle = css(RED); ctx.lineWidth = 1.7 * k * grown; ctx.beginPath(); ctx.moveTo(-0.3 * r, 0.52 * r); ctx.lineTo(0.3 * r, 0.52 * r); ctx.stroke(); ctx.restore(); }
    ctx.restore();
  });
}
export const ANTIQUE: MapDesign = {
  id: 'antique', name: 'Antique chart', hint: 'Parchment, the stars engraved as fine dots, watercolour along the borders.', knobs: knobsOf({ systems: 1, soon: 2 }), paper: true, sky: PAPER, sheetOf: parchment, marks, taken, sheet,
  ground: {
    clear: true, helps: HELPS, reach: { in: 54, parts: 84 },
    galaxy: `
  vec4 f = fine(at), a = near(at), b = wide(at), c = far(at); float mid = smoothstep(1.2, 4.2, b.x), close = smoothstep(60.0, 12.0, px), whole = smoothstep(36.0, 105.0, px);
  float arms = mix(0.25, 0.55, close) * f.y + mix(0.50, 0.33, close) * a.y + mix(0.25, 0.12, close) * b.y, dust = 1.0 - exp(-0.85 * (mix(0.35, 0.7, close) * f.z + mix(0.65, 0.3, close) * a.z));
  // how dark it is to be: the arms, the disc, less where dust lies; the old middle light, darker towards its rim, as a ball is engraved
  float tone = 0.10 * min(c.x, 2.0) * (1.0 - mid) + 0.05 * c.y + 0.95 * arms * arms / (arms * arms + 2.4), old = log(1.0 + b.x); tone *= 1.0 - 0.7 * dust; tone = mix(tone, max(0.62 - 0.17 * old, 0.08) * (1.0 - 0.6 * dust), mid);
  tone = clamp(tone, 0.0, 1.0); float ink = 0.9 * dotted(at, px, mix(0.34, 0.60, whole) * pow(tone, 1.45)), wash = mix(0.30, 0.38, whole) * smoothstep(0.03, 0.75, tone) * (0.75 + 0.5 * lumpy(at, px, 60.0, 5)), gold = 0.30 * mid * (0.8 + 0.4 * lumpy(at, px, 42.0, 6)) * (1.0 - 0.5 * dust);
  vec4 o = vec4(rgb(134.0, 92.0, 50.0), 1.0) * wash; o = o * (1.0 - gold) + vec4(rgb(226.0, 176.0, 84.0), 1.0) * gold;
  return o * (1.0 - ink) + vec4(rgb(52.0, 32.0, 16.0), 1.0) * ink;`,
    power: [{ lay: `
  float in_ = within(p); if (in_ <= 0.0) return vec4(0.0); float px = uLy * uOne, wide = mix(16.0, 52.0, lumpy(place, px, 46.0, 21)), band = 1.0 - smoothstep(0.25 * wide, wide, p), pool = exp(-p * p / 7.0);
  float a = in_ * (0.09 + (0.33 * band + 0.20 * pool) * mix(0.3, 1.0, alone)) * (0.80 + 0.40 * lumpy(place, px, 7.0, 33)); return vec4(mix(own * 0.92, vec3(0.55, 0.38, 0.22), 0.16) * a, a);` }],
    parts: `
  float px = uLy * uOne, shake = lumpy(place, px, 13.0, 51) - 0.5, slow = lumpy(place, px, 40.0, 57) - 0.5, uneven = 0.72 + 0.56 * lumpy(place, px, 9.0, 61); vec2 stood = place;
  float in_ = within(min(p - 2.4, q + 2.0 * shake)); vec3 pen = mix(other, rgb(44.0, 24.0, 10.0), 0.45), wash = mix(other * 0.92, vec3(0.55, 0.38, 0.22), 0.14);
  // occupied: hatched by hand with a pen, over a wash along the line it is held to; disputed: washes in stripes; a sphere: rows of points; a neutral zone: stippled; allies: a double line in ink round them all
  if (kind == OCCUPIED) { place += px * vec2(3.0 * slow, 2.2 * shake); float h = hatch(SLANT, 7.0, 1.6); place = stood; return over(ink(wash, in_ * (0.13 + 0.32 * exp(-max(q, 0.0) / 16.0))), ink(pen, max(min(1.0, 1.1 * uneven) * in_ * h, 0.95 * line(q + 2.0 * shake, 0.0, 1.5) * within(p)))); }
  if (kind == DISPUTED) { place += px * vec2(11.0 * slow, 5.0 * shake); float b = bands(OTHER_SLANT, 25.0); place = stood; return over(ink(wash, in_ * b * 0.52 * uneven), ink(pen, 0.55 * line(q + 2.0 * shake, 0.0, 1.0) * within(p))); }
  if (kind == SPHERE) return over(ink(wash, in_ * (0.10 + 0.24 * exp(-max(min(p, q), 0.0) / 15.0))), ink(pen, in_ * 0.92 * uneven * dots(8.0, 1.1)));
  if (kind == NEUTRAL) { in_ = within(q + shake); return over(ink(rgb(244.0, 231.0, 198.0), 0.45 * in_), ink(rgb(64.0, 41.0, 22.0), max(0.85 * uneven * in_ * dots(4.6, 0.75), 0.75 * line(q + shake, 0.4, 0.8)))); }
  return over(ink(rgb(240.0, 224.0, 188.0), 0.5 * line(p, -3.0, 5.0)), ink(rgb(52.0, 32.0, 16.0), 0.95 * max(line(p + 0.7 * shake, -2.2, 1.5), line(p + 0.7 * shake, -5.0, 0.9))));`,
  },
  between: {
    // a front in red strokes with crossed swords; a wall with its battlements; small rings
    war: (o) => { stroke(o, HALO, 0.6, 5.4); stroke(o, RED, 1, 2.7, [9, 4.2]); swords(o); },
    closed: (o) => { stroke(o, HALO, 0.6, 5); stroke(o, INK, 0.95, 1.5, [], 1.5); stroke(o, INK, 0.95, 3, [3.6, 3.6], -0.6); },
    open: (o) => { const { ctx, k } = o; stroke(o, HALO, 0.55, 3.6); ctx.strokeStyle = css(INK, 0.95); ctx.lineWidth = 1 * k; ctx.beginPath(); along(o, 8 * k, (x, y, _a, _b, g) => { ctx.moveTo(x + 1.9 * k * g, y); ctx.arc(x, y, 1.9 * k * g, 0, 2 * Math.PI); }); ctx.stroke(); },
    sphere: (o) => { stroke(o, blend(o.own, [44, 24, 10], 0.5), 0.95, 1.6, [1.7, 3.6]); },
    zone: { family: CORMORANT, weight: 700, italic: true, size: 16.5, track: 0.1, colour: INK, alpha: 1, halo: { colour: [244, 231, 198], alpha: 1, width: 6 } },
  },
  rings: { colour: INK, faint: 0.2, strong: 0.45, width: 0.8, spokes: 0.4, to: 1 },
  // (ruled with the pen, a small ring where lines meet; the letters in red, as on an old sea chart)
  grid: { within: true, strokes: [{ width: 1, alpha: 0.72, colour: INK }], joint: { form: 'ring', r: 2.6, colour: INK, alpha: 0.9, fill: [240, 224, 188] }, code: { family: CORMORANT, weight: 700, italic: true, size: 15.5, colour: RED, alpha: 0.95, halo: { colour: [240, 224, 188], alpha: 0.88, width: 3.6 } } },
  lanes: { colour: (own) => (own ? blend(own, RED, 0.7) : RED), strokes: [{ width: 4.4, alpha: 0.5, colour: [240, 224, 188] }, { width: 2.3, alpha: 1 }], dash: [2.6, 3.2] },
  dots: { form: 'star', r: 3.1, colour: () => [44, 26, 12], alpha: 1 },
  capital: { form: 'star', r: 9.5, dot: 1.7, line: 1, colour: RED, fill: [246, 232, 200] },
  places: { r: 3.8, colour: [60, 38, 20] }, chosen: [168, 40, 20],
  letters: {
    power: { family: CINZEL, weight: 700, size: 22, most: 36, track: 0.95, caps: true, colour: (own) => blend(own, [38, 22, 10], 0.64), alpha: 0.96, halo: { colour: HALO, alpha: 0.6, width: 4 } },
    arm: { family: CORMORANT, weight: 600, italic: true, size: 16.5, track: 0.2, colour: [66, 42, 22], alpha: 0.95, halo: { colour: HALO, alpha: 0.72, width: 3.4 } },
    ring: { family: CORMORANT, weight: 600, italic: true, size: 14, colour: [58, 36, 18], alpha: 1, halo: { colour: HALO, alpha: 0.88, width: 3.6 } },
    capital: { family: CINZEL, weight: 700, size: 13.5, track: 0.04, caps: true, colour: [96, 26, 14], alpha: 1, halo: { colour: HALO, alpha: 0.9, width: 3.6 } },
    place: { family: CORMORANT, weight: 600, italic: true, size: 14.5, colour: [58, 36, 18], alpha: 1, halo: { colour: HALO, alpha: 0.88, width: 3.4 } },
    system: { family: CORMORANT, weight: 600, size: 14.5, colour: [44, 26, 12], alpha: 1, halo: { colour: HALO, alpha: 0.88, width: 3.4 } },
  },
};
