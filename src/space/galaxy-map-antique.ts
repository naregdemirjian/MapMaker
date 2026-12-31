// The Antique chart (D3046; made over in D3068): the galaxy's 2D map as an engraver of the seventeenth century would have cut it and
// a painter coloured it. The stars are not drawn one by one: they are lines cut round the middle as the arms wind, that swell where
// the stars stand dense and break into strokes and points where they are few. Washes of watercolour under them; the powers' grounds
// tinted along their borders; a ring of degrees and the net of wind lines; round it a measured frame, a title in scrolled leather
// with what the galaxy measures, the powers by their shields, a rose of thirty-two winds, dividers over the scale. The vellum
// belongs to the sheet and lies still; lines and washes belong to the galaxy and move with it.
import { billows, lot, lumps } from '../star-look/chart-marks.ts';
import { blend, FELL, FELL_CAPS, type MapDesign, type Marked, type Rgb } from './galaxy-map-design.ts';
import { round3 } from './galaxy-map-facts.ts';
import { cartouche, dividers, type Pen, REACH, shield, winds, windNet } from './galaxy-map-furniture.ts';
import { along, type Between, signIn, type SignLook, stroke } from './galaxy-map-lines.ts';
import { knobsOf, type Look, many, strength } from './galaxy-map-look.ts';
import { css, type Ctx, laying, scaleLength, type SheetMaker, SIGNS } from './galaxy-map-sheet.ts';

const INK: Rgb = [54, 34, 18], PAPER: Rgb = [234, 216, 176], CREAM: Rgb = [244, 231, 200], RED: Rgb = [148, 44, 26], HALO: Rgb = [236, 219, 180];
/** The painter's colours: ochre, rose, green, blue. */
const WASHES: readonly Rgb[] = [[204, 156, 78], [178, 78, 56], [116, 138, 92], [58, 82, 118]];

/** Lots for a cell (two numbers from 0 to 1), lumps by them, and the engraver's lines. */
const HELPS = `
vec2 lots(ivec3 c) { uvec3 v = uvec3(c) * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; return vec2(v.xy) / 4294967295.0; }
float lump(vec2 p, int seed) { ivec2 i = ivec2(floor(p)); vec2 f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(lots(ivec3(i, seed)).x, lots(ivec3(i + ivec2(1, 0), seed)).x, f.x), mix(lots(ivec3(i + ivec2(0, 1), seed)).x, lots(ivec3(i + 1, seed)).x, f.x), f.y); }
/** Lumps about \`size\` of the design's pixels across at any nearness, that stand still on the galaxy. */
float lumpy(vec2 at, float px, float size, int seed) { float l = log2(px * size), i = floor(l); return mix(lump(at / exp2(i), seed + 7 * int(i)), lump(at / exp2(i + 1.0), seed + 7 * int(i) + 7), l - i); }
/** Lines cut round the galaxy's middle as its arms wind, \`tone\` of the paper covered: they swell where it is darker and break into strokes and points where it is light. From \`every\` of the design's pixels apart to twice that; the nearer the map is brought, others grow in between, so that none ever moves. \`winds\`: \`uWinds\`, or another way across those; \`push\`: how far they are bent aside (of the way round); \`u\`: how far out it is, by powers of e of the galaxy’s radius. */
float engraved(float r, float u, float a, float px, float winds, float every, float tone, float push, int seed) {
  float lean = sqrt(1.0 + winds * winds), whole = 6.2831853 * r * abs(winds) / (lean * px), l = log2(max(whole / every, 1.0)), i = min(floor(l), 13.0), f = l - i, many = exp2(i), wide = whole / many;
  float turn = fract(u / (winds * 6.2831853) - a / 6.2831853 + push), q = turn * many, no = floor(q + 0.5), off = abs(q - no) * wide, between = abs(fract(q) - 0.5) * wide, more = smoothstep(0.25, 1.0, f);
  // strokes along them: as long as the tone lets them be, each line's begun somewhere else
  float along = 6.2831853 * r * lean / px, m = log2(max(along / 11.0, 1.0)), n = floor(m), way = (winds * u + a) / 6.2831853 * exp2(n), part = along / exp2(n), full = smoothstep(0.10, 0.34, tone);
  vec2 s = vec2(way) + 7.0 * vec2(lots(ivec3(int(mod(no, many)), int(i), seed)).x, lots(ivec3(int(mod(floor(q), many)), int(i) + 20, seed)).x), e = abs(fract(s) - 0.5) * part;
  vec2 cut = clamp(0.5 * part - 0.5 * mix(0.42 * part, -1.0, full) - e + 0.5, 0.0, 1.0);
  float cover = tone * wide, base = cover * (1.0 - 0.5 * more), extra = cover * 0.5 * more;
  return max(clamp(0.5 * max(base, 0.7) + 0.5 - off, 0.0, 1.0) * min(1.0, base / 0.7) * cut.x, clamp(0.5 * max(extra, 0.6) + 0.5 - between, 0.0, 1.0) * min(1.0, extra / 0.6) * cut.y);
}
`;

/** The vellum: patches, the tooth of the skin; as old as it is set to be: darker towards its edges, a few stains and spots, and the folds it was kept in. */
function vellum(ctx: Ctx, w: number, h: number, k: number, look: Look): void {
  const age = look.age ?? 1, cols = 480, rows = Math.max(8, Math.round((cols * h) / w)), small = new OffscreenCanvas(cols, rows), g = small.getContext('2d')!, img = g.createImageData(cols, rows), W = w / k, H = h / k, by = Math.min(1.4, Math.max(0.5, Math.min(W, H) / 1000)), dark: Rgb = [122, 82, 38], pale: Rgb = [252, 241, 214];
  const stains = Array.from({ length: 5 }, (_, i) => ({ x: lot(i, 1, 77) * W, y: lot(i, 2, 77) * H, r: (60 + 170 * lot(i, 3, 77) ** 1.5) * by, s: 0.4 + 0.6 * lot(i, 4, 77) })), spots = Array.from({ length: 46 }, (_, i) => ({ x: lot(i, 5, 78) * W, y: lot(i, 6, 78) * H, r: (2 + 7 * lot(i, 7, 78) ** 3) * by, s: lot(i, 8, 78) }));
  for (let j = 0, o = 0; j < rows; j++) for (let i = 0; i < cols; i++, o += 4) {
    const x = ((i + 0.5) / cols) * W, y = ((j + 0.5) / rows) * H, soft = (billows(x / (330 * by) + 11, y / (330 * by) + 5, 5, 4) - 0.5) * 2, fine = billows(x / (60 * by), y / (60 * by), 405, 3) - 0.5, d = Math.min(x, y, W - x, H - y) + (billows(x / (240 * by) + 3, y / (240 * by) + 9, 905, 4) - 0.5) * 190 * by, corner = Math.hypot((2 * x) / W - 1, (2 * y) / H - 1);
    let v = 0.06 * soft + 0.03 * fine + age * (0.07 * soft + 0.05 * fine + 0.27 * Math.max(0, 1 - Math.max(0, d) / (230 * by)) ** 1.8 + 0.16 * Math.max(0, corner - 0.7) ** 1.4);
    if (age > 0) { for (const b of stains) { const r = Math.hypot(x - b.x, y - b.y) / b.r + (lumps(x / (46 * by) + b.x, y / (46 * by) + b.y, 1305) - 0.5) * 0.34; if (r < 1) v += 0.02 * b.s * age; v += 0.035 * b.s * age * Math.exp(-(((r - 1) / 0.03) ** 2)); } for (const b of spots) { const r = Math.hypot(x - b.x, y - b.y) / b.r; if (r < 3) v += 0.12 * b.s * age * Math.exp(-r * r); } }
    const c = v > 0 ? dark : pale; img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = Math.round(255 * Math.min(1, Math.abs(v)));
  }
  g.putImageData(img, 0, 0); ctx.fillStyle = css(PAPER); ctx.fillRect(0, 0, w, h); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(small, 0, 0, w, h);
  // the folds: three down, one across, each a little darker on one side and worn pale on its ridge
  if (age > 0) { const fold = (x0: number, y0: number, x1: number, y1: number): void => { const across = x0 === x1, long = across ? h : w; for (const [off, wide, c, a] of [[0, 26, dark, 0.055], [-13, 13, dark, 0.05], [0.6, 1.5, pale, 0.42], [-0.7, 1, dark, 0.2]] as const) { const o = off * k, b = wide * k, grad = across ? ctx.createLinearGradient(x0 + o, 0, x0 + o + b, 0) : ctx.createLinearGradient(0, y0 + o, 0, y0 + o + b); const full = css(c, a * age), none = css(c, 0); if (wide > 5) { grad.addColorStop(off < 0 ? 1 : 0, full); grad.addColorStop(off < 0 ? 0 : 1, none); ctx.fillStyle = grad; } else ctx.fillStyle = full; if (across) ctx.fillRect(x0 + o, y0, b, long); else ctx.fillRect(x0, y0 + o, long, b); } void x1; void y1; }; for (const q of [0.25, 0.5, 0.75]) fold(Math.round(w * q), 0, Math.round(w * q), h); fold(0, Math.round(h / 2), w, Math.round(h / 2)); }
  const n = 160, tooth = new OffscreenCanvas(n, n), q = tooth.getContext('2d')!, grain = q.createImageData(n, n); for (let i = 0; i < n * n; i++) { const v = lot(i % n, Math.floor(i / n), 31) + lot(Math.floor((i % n) / 2), Math.floor(i / n / 2), 32) - 1, a = Math.abs(v); grain.data.set(v > 0 ? [96, 60, 26, 24 * a] : [255, 246, 222, 32 * a], 4 * i); }
  q.putImageData(grain, 0, 0); const p = ctx.createPattern(tooth, 'repeat'); if (p) { ctx.fillStyle = p; ctx.fillRect(0, 0, w, h); }
}

/** How wide the ring of degrees is, inwards from the galaxy's edge (the design's pixels), and which of its degrees have a number. */
const BAND = 21, numbered = (r: number, k: number): number => [90, 30, 10, 5, 2, 1].filter((d) => (d * Math.PI * r) / 180 >= 46 * k).pop() ?? 90;
const pen = (ctx: Ctx, k: number): Pen => ({ ctx, k, ink: INK, paper: CREAM, washes: WASHES });
/** The net of winds, the borders as fine rows of points, the ring of degrees at the galaxy's edge. */
function marks(o: Marked): void {
  const { ctx, size: k, turn, middle: [mx, my], width: W, height: H, look } = o, r = o.radius * o.scale, TAU = 2 * Math.PI, far = Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => Math.hypot(x - mx, y - my))), near = Math.hypot(Math.max(0, mx - W, -mx), Math.max(0, my - H, -my)), seen = r < far + 30 * k && r + 8 * k > near, rad = Math.PI / 180, on = (deg: number): number => -deg * rad + turn;
  // the winds: strong outside the galaxy, a breath of them over it
  const w = look.winds ?? 1; if (w > 0 && !o.few && r < 60 * Math.max(W, H)) {
    const net = (inside: boolean, alpha: number): void => { ctx.save(); ctx.beginPath(); if (inside) ctx.arc(mx, my, Math.max(0, r - BAND * k), 0, TAU); else { ctx.rect(0, 0, W, H); ctx.arc(mx, my, r, 0, TAU, true); } ctx.clip(); windNet(ctx, [mx, my], r, turn, [W, H], k, [INK, [74, 104, 62], [158, 60, 40]], alpha); ctx.restore(); }; if (seen) net(false, Math.min(1, 0.46 * w)); if (near < r) net(true, Math.min(1, 0.10 * w));
  }
  ctx.save(); ctx.lineCap = 'round'; ctx.setLineDash([0.01, 3.1 * k]); ctx.lineWidth = 1.7 * k; for (const p of o.powers) { const b = o.border(p.id); if (b) { ctx.strokeStyle = css(blend(p.colour, [40, 22, 10], 0.62), 0.95); ctx.stroke(b); } } ctx.restore();
  if ((look.degrees ?? 1) < 1 || !seen) return; const a = r - BAND * k, ring = (at: number, width: number): void => { ctx.lineWidth = width * k; ctx.beginPath(); ctx.arc(mx, my, at, 0, TAU); ctx.stroke(); }; ctx.save(); ctx.lineCap = 'butt';
  ctx.beginPath(); ctx.arc(mx, my, r, 0, TAU); ctx.arc(mx, my, a, 0, TAU, true); ctx.fillStyle = css(CREAM, 0.72); ctx.fill(); ctx.beginPath(); ctx.arc(mx, my, r, 0, TAU); ctx.arc(mx, my, r - 5.5 * k, 0, TAU, true); ctx.fillStyle = css(WASHES[0], 0.45); ctx.fill();
  ctx.strokeStyle = css(INK, 0.95); ctx.fillStyle = css(INK, 0.95); ring(r, 1.5); ring(r - 5.5 * k, 0.8); ring(a, 1.1); ring(a - 2.4 * k, 0.55);
  // blocks of five degrees, a stroke for each, every fifth longer; so near that a block is longer than the sheet, single degrees and tenths
  const least = [5, 1, 0.5, 0.1, 0.05].find((d) => d * rad * r < 90 * k) ?? 0.05, tick = [1, 0.5, 0.1, 0.05, 0.01].find((d) => d * rad * r < 14 * k && d < least) ?? least / 5, facing = Math.atan2(-(H / 2 - my), W / 2 - mx) / rad + turn / rad, half = near > 0 || r > Math.max(W, H) ? Math.min(180, (Math.asin(Math.min(1, Math.hypot(W, H) / 2 / Math.max(r, 1))) / rad) * 1.6 + 2) : 180, from = Math.floor((facing - half) / (2 * least)) * 2, to = Math.ceil((facing + half) / least), full = half >= 180;
  ctx.beginPath(); for (let i = full ? 0 : from; i < (full ? 360 / least : to); i += 2) { const p = on(i * least), q = on((i + 1) * least); ctx.moveTo(mx + r * Math.cos(p), my + r * Math.sin(p)); ctx.arc(mx, my, r, p, q, true); ctx.arc(mx, my, r - 5.5 * k, q, p); ctx.closePath(); } ctx.fill();
  if (rad * tick * r > 3.2 * k) { ctx.lineWidth = 0.6 * k; ctx.beginPath(); const n = Math.round(least / tick); for (let i = full ? 0 : from * n; i < (full ? Math.round(360 / tick) : to * n); i++) { const p = on(i * tick), deep = r - (i % n ? 8 : 10) * k; ctx.moveTo(mx + (r - 5.5 * k) * Math.cos(p), my + (r - 5.5 * k) * Math.sin(p)); ctx.lineTo(mx + deep * Math.cos(p), my + deep * Math.sin(p)); } ctx.stroke(); }
  if (!o.few) { const each = numbered(r, k); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `400 ${(11.5 * k).toFixed(1)}px ${FELL}`; for (let d = 0; d < 360; d += each) { const p = on(d), x = mx + (r - 15 * k) * Math.cos(p), y = my + (r - 15 * k) * Math.sin(p); if (x < -30 || y < -30 || x > W + 30 || y > H + 30) continue; ctx.save(); ctx.translate(x, y); ctx.rotate(p + (Math.sin(p) > 0.02 ? -Math.PI / 2 : Math.PI / 2)); ctx.fillText(`${d}°`, 0, 0.5 * k); ctx.restore(); } }
  ctx.restore();
}

/** The ring of degrees, that no name may lie on. */
const taken: MapDesign['taken'] = ({ scale, turn, size: k, radius }) => {
  const r = radius * scale - 0.5 * BAND * k; if (r > 1e5 * k) return []; const n = r < 12000 * k ? Math.ceil((2 * Math.PI * r) / (18 * k)) : 0; void turn;
  return Array.from({ length: n }, (_, i) => { const a = (2 * Math.PI * i) / n, x = r * Math.cos(a), y = r * Math.sin(a); return [x - 11 * k, y - 11 * k, x + 11 * k, y + 11 * k, 1e9] as const; });
};

// ---- what stands round it

/** Pictures of the furniture, each drawn once for a size and kept: the last few. (Where there is no canvas for that: drawn each time.) */
const kept = new Map<string, OffscreenCanvas>();
function once(ctx: Ctx, key: string, l: number, t: number, w: number, h: number, draw: (ctx: Ctx, l: number, t: number) => void): void {
  if (typeof OffscreenCanvas === 'undefined' || !(w > 0 && h > 0) || w * h > 4e7) { draw(ctx, l, t); return; }
  let c = kept.get(key); if (!c) { c = new OffscreenCanvas(Math.ceil(w), Math.ceil(h)); const g = c.getContext('2d'); if (!g) { draw(ctx, l, t); return; } draw(g, 0, 0); }
  kept.delete(key); kept.set(key, c); if (kept.size > 12) kept.delete(kept.keys().next().value!); ctx.drawImage(c, Math.round(l), Math.round(t));
}

const number = (v: number): string => Math.round(v).toLocaleString('en-GB'), EDGE = 24;
const sheet: SheetMaker = (ctx, _, said, box) => {
  const { x, y, w, h, size: k, scale: S } = box, on = laying(ctx, box, FELL, EDGE), { f, font, spaced, wide, short } = on, room = f + 13 * k, foot = y + h - room, ink = css(INK), beside = said.look?.beside ?? 3, facts = said.facts, [mx, my] = said.middle ?? [x + w / 2, y + h / 2], r = (said.radius ?? 0) * S, plain = font(400, 13.5), slant = font(400, 13.5, true), caps = font(400, 15, false, FELL_CAPS);
  /** Whether a box stands clear of the galaxy: what is written on the bare vellum is there only as long as it does. */
  const clear = (l: number, t: number, bw: number, bh: number): boolean => r > 0 && Math.hypot(Math.max(0, l - mx, mx - l - bw), Math.max(0, t - my, my - t - bh)) > r + 8 * k;
  /** The vellum left bare round something written, so that no line runs through it. */
  const bare = (l: number, t: number, bw: number, bh: number): void => { const e = 9 * k, off = w + 4 * bw; ctx.save(); ctx.beginPath(); ctx.rect(l - 2 * e, t - 2 * e, bw + 4 * e, bh + 4 * e); ctx.clip(); ctx.shadowColor = css(PAPER, 0.8); ctx.shadowBlur = 2.4 * e; ctx.shadowOffsetX = off; ctx.fillStyle = '#000'; ctx.fillRect(l - off, t, bw, bh); ctx.restore(); };
  const ornament = (m: number, t: number, half: number): void => { const d = 2.8 * k; ctx.strokeStyle = ink; ctx.lineWidth = 0.8 * k; ctx.beginPath(); ctx.moveTo(m - half, t); ctx.lineTo(m - 2.2 * d, t); ctx.moveTo(m + 2.2 * d, t); ctx.lineTo(m + half, t); ctx.stroke(); ctx.fillStyle = css(RED); ctx.beginPath(); ctx.moveTo(m, t - d); ctx.lineTo(m + d, t); ctx.lineTo(m, t + d); ctx.lineTo(m - d, t); ctx.fill(); };

  // ---- the frame: a band measured in light-years by blocks, corners with a star in each
  const ly = scaleLength(S, Math.min(260 * k, 0.2 * w));
  on.parts.push(() => {
    ctx.fillStyle = css(PAPER); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.rect(x + f, y + f, w - 2 * f, h - 2 * f); ctx.fill('evenodd'); ctx.fillStyle = css(WASHES[0], 0.3); ctx.beginPath(); ctx.rect(x + 5 * k, y + 5 * k, w - 10 * k, h - 10 * k); ctx.rect(x + f, y + f, w - 2 * f, h - 2 * f); ctx.fill('evenodd');
    const a = 8 * k, b = 14 * k, part = Math.max(ly * S * 0.25, 9 * k), lines: Array<[number, number]> = [[5, 1.7], [8, 0.7], [14, 0.7], [20.5, 0.7], [24, 1.5]]; ctx.fillStyle = ink; ctx.beginPath();
    for (const [long, wide_, across] of [[w, h, true], [h, w, false]] as const) { const n = Math.ceil((long / 2 - f) / part); for (let i = -n; i < n; i++) { if (((i % 2) + 2) % 2) continue; const p = Math.max(f, long / 2 + i * part), q = Math.min(long - f, long / 2 + (i + 1) * part); if (q <= p) continue; for (const at of [a, wide_ - b]) if (across) ctx.rect(x + p, y + at, q - p, b - a); else ctx.rect(x + at, y + p, b - a, q - p); } } ctx.fill();
    ctx.strokeStyle = ink; for (const [o, width] of lines) { ctx.lineWidth = width * k; ctx.strokeRect(x + o * k, y + o * k, w - 2 * o * k, h - 2 * o * k); }
    for (const cx of [x + 5 * k, x + w - f]) for (const cy of [y + 5 * k, y + h - f]) { const s = f - 5 * k, mxx = cx + s / 2, myy = cy + s / 2; ctx.fillStyle = css(CREAM); ctx.fillRect(cx, cy, s, s); ctx.fillStyle = css(WASHES[1], 0.75); ctx.fillRect(cx, cy, s, s); ctx.lineWidth = 1.2 * k; ctx.strokeRect(cx, cy, s, s); ctx.fillStyle = css(CREAM); ctx.beginPath(); for (let i = 0; i < 16; i++) { const p = (i * Math.PI) / 8 - Math.PI / 2, u = (i % 2 ? 2.4 : i % 4 ? 5.4 : 8) * k; ctx.lineTo(mxx + u * Math.cos(p), myy + u * Math.sin(p)); } ctx.closePath(); ctx.fill(); ctx.lineWidth = 0.7 * k; ctx.stroke(); }
  });

  // ---- the title in its frame of leather, in the right upper corner; under it what the galaxy measures
  let down = y + room;
  if (said.title && w >= 520 * k) {
    const big = font(400, 27, false, FELL_CAPS), sub = font(400, 14.5, true), title = short(said.title.toUpperCase(), big, Math.min(0.34 * w, 420 * k), 2.4), held = said.counts ? [`${number(said.counts.systems)} systems`, ...(said.powers.length ? [`${number(said.powers.length)} power${said.powers.length === 1 ? '' : 's'}`] : []), ...(said.counts.lanes ? [`${number(said.counts.lanes)} lane${said.counts.lanes === 1 ? '' : 's'}`] : [])].join(', ') : '', date = said.date ?? (said.counts ? '' : said.under);
    const long = wide(title, big, 2.4), bw = Math.max(long, held ? wide(held, sub) : 0, 210 * k) + 44 * k, bh = (held ? 72 : 52) * k, ribbon = date ? wide(date, sub) + 34 * k : 0, side = REACH.side * k, top = REACH.top * k, under = (ribbon ? REACH.foot : 12) * k, l = x + w - room - side - bw, t = y + room + top - 4 * k;
    on.put(l - side, t - top, bw + 2 * side, bh + top + under, () => {
      once(ctx, `title|${bw.toFixed(1)}|${bh.toFixed(1)}|${ribbon.toFixed(1)}|${k}`, l - side, t - top, bw + 2 * side, bh + top + under, (c, cl, ct) => cartouche(pen(c, k), cl + side, ct + top, bw, bh, ribbon));
      const m = Math.round(l - side) + side + bw / 2, base = Math.round(t - top) + top; ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.font = big; spaced(2.4); ctx.fillText(title, m - long / 2 + 1.2 * k, base + (held ? 27 : 27.5) * k); spaced(0); ctx.textAlign = 'center';
      if (held) { ornament(m, base + 45.5 * k, Math.min(bw / 2 - 24 * k, 84 * k)); ctx.font = sub; ctx.fillStyle = ink; ctx.fillText(held, m, base + 57.5 * k); } if (ribbon) { ctx.font = sub; ctx.fillStyle = ink; ctx.fillText(date, m, base + bh + 14.5 * k); }
    }); down = t + bh + under + 14 * k;
    // (in whole words of the chart's own age, and every number of it measured)
    if (beside > 2 && facts && facts.light > 0) {
      const about = [`Its stars give the light of ${facts.light >= 1e9 ? `${round3(facts.light / 1e6)} million` : round3(facts.light)} Suns, half of it within ${round3(facts.half)} light-years of its middle.`, `From edge to edge it measures ${round3(2 * facts.rim)} light-years${facts.bar ? `, and the bar across its middle ${round3(2 * facts.bar.half)}` : ''}.`, ...(facts.arms.length ? [`Its arms: ${facts.arms.map((q) => q.name.replace(/ Arm$/, '')).reduce((s, n, i, all) => (i ? `${s}${i === all.length - 1 ? ' & ' : ', '}${n}` : n), '')}.`] : [])].join(' ');
      const width = 286 * k, words = about.split(' '), lines: string[] = []; let line_ = ''; for (const v of words) { const next = line_ ? `${line_} ${v}` : v; if (line_ && wide(next, slant) > width) { lines.push(line_); line_ = v; } else line_ = next; } lines.push(line_);
      const row = 17.5 * k, th = lines.length * row, cl = x + w - room - side - bw / 2 - width / 2, left = Math.min(cl, x + w - room - width - 8 * k); if (clear(left, down, width, th)) { const at = down; on.put(left - 6 * k, at, width + 12 * k, th, () => { bare(left, at + 4 * k, width, th - 8 * k); ctx.font = slant; ctx.fillStyle = ink; ctx.textAlign = 'center'; lines.forEach((v, i) => ctx.fillText(v, left + width / 2, at + (i + 0.5) * row)); }); down += th + 16 * k; }
    }
  }

  // ---- the powers by their shields, and what the signs mean: on the vellum where it is bare, on a plate of their own where it is not
  const signs = said.signs ?? [], row = 21 * k, powers = said.powers, headed = beside > 1 && w >= 700 * k && h >= 420 * k && (powers.length > 0 || signs.length > 0);
  if (headed) {
    const fit = Math.max(1, Math.floor((0.44 * h) / row) - 2 - signs.length), shown = powers.length > fit ? powers.slice(0, Math.max(1, fit - 1)) : powers, more = powers.length > shown.length ? `and ${powers.length - shown.length} more` : '', texts = shown.map((p) => short(p.name, caps, 210 * k)), figures = shown.some((p) => p.held !== undefined), pad = 14 * k;
    const inner = Math.max(...texts.map((v) => 26 * k + wide(v, caps) + (figures ? 52 * k : 0)), ...signs.map((q) => 40 * k + wide(SIGNS[q], plain)), 150 * k), rows = shown.length + (more ? 1 : 0), head = rows ? 38 * k : 6 * k, bh = head + rows * row + (signs.length ? signs.length * 18.5 * k + (rows ? 16 * k : 6 * k) : 4 * k), bw = inner + 2 * pad, high = Math.max(y + room, y + 78 * k), open = clear(x + room, high, bw, bh), l = x + room + (open ? 6 * k : 0), t = open ? high : foot - (box.free?.left ?? 0) - bh, from = l + pad;
    on.put(l, t, bw, bh, () => {
      if (open) bare(l + 8 * k, t + 6 * k, bw - 16 * k, bh - 12 * k); else { ctx.fillStyle = css(CREAM, 0.95); ctx.fillRect(l, t, bw, bh); ctx.strokeStyle = ink; ctx.lineWidth = 1.5 * k; ctx.strokeRect(l, t, bw, bh); ctx.lineWidth = 0.7 * k; ctx.strokeRect(l + 3.6 * k, t + 3.6 * k, bw - 7.2 * k, bh - 7.2 * k); }
      let at = t + head; if (rows) { ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.font = font(400, 17, false, FELL_CAPS); spaced(1); ctx.fillText('The Powers', l + bw / 2, t + 16 * k); spaced(0); ornament(l + bw / 2, t + 29.5 * k, Math.min(70 * k, inner / 2)); }
      shown.forEach((p, i) => { const c = at + 0.5 * row; shield(pen(ctx, k), from, c - 8.4 * k, 14.5 * k, p.colour); ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.font = caps; ctx.fillText(texts[i], from + 25 * k, c + 0.5 * k); if (p.held !== undefined) { ctx.textAlign = 'right'; ctx.font = plain; ctx.fillText(number(p.held), l + bw - pad, c + 0.5 * k); } at += row; });
      if (more) { ctx.textAlign = 'left'; ctx.font = slant; ctx.fillStyle = ink; ctx.fillText(more, from + 25 * k, at + 0.5 * row); at += row; } if (signs.length && rows) { ctx.strokeStyle = css(INK, 0.6); ctx.lineWidth = 0.7 * k; ctx.beginPath(); ctx.moveTo(from, at + 6 * k); ctx.lineTo(from + inner, at + 6 * k); ctx.stroke(); at += 11 * k; }
      for (const q of signs) { const c = at + 9.25 * k; ctx.save(); ctx.translate(from, c - 5.5 * k); signIn(ctx, SIGN_LOOK, ANTIQUE.between, q, 29 * k, 11 * k, k); ctx.restore(); ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.font = plain; ctx.fillText(SIGNS[q], from + 40 * k, c + 0.5 * k); at += 18.5 * k; }
    });
  }

  // ---- the rose of the winds, large where the vellum is bare, else small
  if (beside > 0 && w >= 700 * k && h >= 420 * k) {
    const place = (q: number): [number, number, number, number] => { const s = q * k, l = x + room, t = foot - (box.free?.left ?? 0) - 2 * s; return [l, t - 0.36 * s, 2 * s, 2.36 * s]; }, size = [118, 100, 84].find((q) => clear(...place(q))) ?? (headed && !clear(x + room, y + 78 * k, 200 * k, 200 * k) ? 0 : 54); if (size) { const [l, t, bw, bh] = place(size), s = size * k, turn = said.turn ?? 0; on.put(l, t, bw, bh, () => once(ctx, `rose|${s}|${turn.toFixed(3)}`, l - 4 * k - 0.36 * s, t, 2.8 * s + 8 * k, 2.8 * s + 8 * k, (c, cl, ct) => winds(pen(c, k), cl + 4 * k + 1.36 * s, ct + 1.36 * s, s - 2 * k, turn))); }
  }

  // ---- the scale, a pair of dividers standing on it
  if (ly && w >= 520 * k) {
    const pad = 20 * k, len = ly * S, text = `${number(ly)} light-year${ly === 1 ? '' : 's'}`, bw = Math.max(len, wide(text, slant)) + 2 * pad, high = beside > 0 ? 60 * k : 0, bh = 45 * k + high, l = x + w - room - (box.free?.right ?? 0) - bw, t = foot - bh, open = clear(l, t, bw, bh), from = l + (bw - len) / 2, bar = t + high + 9 * k, step = len / 4;
    on.put(l, t, bw, bh, () => {
      if (open) bare(l + 8 * k, t + 8 * k, bw - 16 * k, bh - 14 * k); else { ctx.fillStyle = css(CREAM, 0.95); ctx.fillRect(l, t, bw, bh); ctx.strokeStyle = ink; ctx.lineWidth = 1.5 * k; ctx.strokeRect(l, t, bw, bh); ctx.lineWidth = 0.7 * k; ctx.strokeRect(l + 3.6 * k, t + 3.6 * k, bw - 7.2 * k, bh - 7.2 * k); }
      ctx.fillStyle = css(CREAM); ctx.fillRect(from, bar, len, 8 * k); ctx.fillStyle = css(WASHES[0], 0.5); ctx.fillRect(from, bar, len, 8 * k); ctx.fillStyle = ink; for (let i = 0; i < 4; i++) ctx.fillRect(from + i * step, bar + (i % 2 ? 4 * k : 0), step, 4 * k); ctx.strokeStyle = ink; ctx.lineWidth = 1 * k; ctx.strokeRect(from, bar, len, 8 * k); ctx.lineWidth = 0.7 * k; ctx.beginPath(); for (let i = 0; i <= 4; i++) { ctx.moveTo(from + i * step, bar + 8 * k); ctx.lineTo(from + i * step, bar + (i % 4 ? 10.5 : 12) * k); } ctx.stroke();
      ctx.font = slant; ctx.textAlign = 'center'; ctx.fillStyle = ink; ctx.fillText(text, l + bw / 2, bar + 22 * k); if (high) dividers(pen(ctx, k), from + step, from + 3 * step, bar, 52 * k);
    });
  }
  return on.done();
};

/** Two swords crossed, their points up, at steps along a front. */
function swords(o: Between): void {
  const { ctx, k } = o; along(o, 74 * k, (x, y, _a, _b, grown) => {
    if (grown < 0.3) return; const r = 8.6 * k * grown; ctx.save(); ctx.translate(x, y); ctx.fillStyle = css(HALO, 0.92); ctx.beginPath(); ctx.arc(0, 0, r * 1.12, 0, 2 * Math.PI); ctx.fill(); ctx.lineCap = 'round';
    for (const s of [1, -1]) { ctx.save(); ctx.rotate((s * Math.PI) / 4); ctx.strokeStyle = css(INK); ctx.lineWidth = 1.4 * k * grown; ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, 0.92 * r); ctx.stroke(); ctx.strokeStyle = css(RED); ctx.lineWidth = 1.6 * k * grown; ctx.beginPath(); ctx.moveTo(-0.3 * r, 0.52 * r); ctx.lineTo(0.3 * r, 0.52 * r); ctx.stroke(); ctx.restore(); }
    ctx.restore();
  });
}
const SIGN_LOOK: SignLook = { own: [86, 112, 150], other: [178, 88, 60], ground: 0.42, rim: { colour: INK, width: 0.9 }, lines: [4, 1.1, 0.95], stripes: [8, 0.6], dots: [4.4, 0.8, 0.95], sphere: 0.24, zone: { colour: CREAM, alpha: 0.9, mark: INK }, allied: { colour: INK, width: 1.2, twice: true } };
const halo = (width: number, alpha = 0.86): { colour: Rgb; alpha: number; width: number } => ({ colour: HALO, alpha, width });

export const ANTIQUE: MapDesign = {
  id: 'antique', name: 'Antique chart', hint: 'An engraving on vellum, painted by hand: the stars as fine lines, wind lines, shields and a rose.', paper: true, sky: PAPER, measured: true, sheetOf: vellum, marks, taken, sheet,
  knobs: knobsOf({ systems: 0, soon: 2 }, [
    strength('fine', 'Fineness of the lines', 'How close together the lines of the engraving lie'), strength('wash', 'Watercolour', 'How strongly the galaxy itself is coloured: gold for its middle, blue for its arms, rose for its glowing gas'),
    strength('winds', 'Wind lines', 'How strongly the net of wind lines is ruled'), strength('age', 'Age of the vellum', 'How old it looks: its patches, stains and folds'),
    many('degrees', 'Ring of degrees', 'Whether a ring of degrees runs round the galaxy', 1), many('beside', 'Beside it', 'Its title and scale alone; with a rose and dividers; with the powers and the signs; with what the galaxy measures', 3),
  ]),
  ground: {
    clear: true, helps: HELPS, reach: { in: 54, parts: 84 },
    galaxy: `
  vec4 v = fine(at), n = near(at), b = wide(at), o = far(at); float by = px / (uHalf / MEANT), close = 1.0 - smoothstep(12.0, 60.0, by), r = max(length(at), 1.0), u = log(r / uRadius), a = atan(at.y, at.x);
  // how dark it is to be: the old stars by powers of how many there are, the arms by their young light and by how it stands out from what lies round it; both paler where dust lies in lanes
  float old = clamp(log(1.0 + b.x * uNorm.x / 4.0) / log(1.0 + 640.0 / 4.0), 0.0, 1.0), y = mix(0.75 * b.y + 0.25 * n.y, 0.4 * b.y + 0.4 * n.y + 0.2 * v.y, close), arms = 0.92 * y / (0.9 + y) * (0.30 + 0.70 * smoothstep(0.55, 1.6, b.y / (o.y + 0.06))), lane = clamp(n.z / (o.z + 0.12) - 1.0, 0.0, 1.5) / 1.5;
  float tone = clamp((0.74 * pow(old, 1.8) + 0.80 * arms) * (1.0 - 0.5 * lane) * look_galaxy, 0.0, 0.9);
  float winds = abs(uWinds) > 0.03 ? uWinds : 0.10, every = 2.7 / (0.4 + 0.6 * look_fine), push = 0.010 * log(1.0 + 2.0 * b.y) + 0.006 * old;
  float ink = engraved(r, u, a, px, winds, every, tone * 0.82, push, 3) * smoothstep(0.012, 0.05, tone);
  ink = max(ink, 0.85 * engraved(r, u, a, px, -2.6 * winds, 1.3 * every, 0.34 * smoothstep(0.66, 0.95, tone), 0.0, 5) * smoothstep(0.66, 0.74, tone));
  // washes under the lines: sepia, blue where the stars are young, gold in the middle, rose for the gas
  float w = (0.75 + 0.5 * lumpy(at, px, 60.0, 5)) * smoothstep(0.01, 0.6, tone), gold = smoothstep(0.42, 0.95, old) * (0.8 + 0.4 * lumpy(at, px, 42.0, 6)), gas = (1.0 - exp(-0.40 * n.w)) * (0.7 + 0.6 * lumpy(at, px, 24.0, 7));
  vec4 c = vec4(mix(rgb(176.0, 130.0, 74.0), rgb(96.0, 134.0, 150.0), smoothstep(0.1, 0.5, arms)), 1.0) * 0.46 * w; c = c * (1.0 - 0.30 * gas) + vec4(rgb(204.0, 104.0, 84.0), 1.0) * 0.30 * gas; c = c * (1.0 - 0.6 * gold) + vec4(rgb(222.0, 160.0, 54.0), 1.0) * 0.6 * gold; c *= min(look_wash, 1.6);
  return c * (1.0 - ink) + vec4(rgb(44.0, 26.0, 13.0), 1.0) * ink;`,
    power: [{ lay: `
  float in_ = within(p); if (in_ <= 0.0) return vec4(0.0); float px = uLy * uOne, wide = mix(9.0, 20.0, lumpy(place, px, 46.0, 21)), band = 1.0 - smoothstep(0.3 * wide, wide, p), pool = exp(-p * p / 5.0);
  float a = min(in_ * (0.13 + (0.34 * band + 0.16 * pool) * mix(0.3, 1.0, alone)) * (0.80 + 0.40 * lumpy(place, px, 7.0, 33)) * look_powers, 0.92); return vec4(mix(own * 0.86, vec3(0.50, 0.34, 0.18), 0.14) * a, a);` }],
    parts: `
  float px = uLy * uOne, shake = lumpy(place, px, 13.0, 51) - 0.5, slow = lumpy(place, px, 40.0, 57) - 0.5, uneven = 0.72 + 0.56 * lumpy(place, px, 9.0, 61); vec2 stood = place;
  float in_ = within(min(p - 2.4, q + 2.0 * shake)); vec3 pen = mix(other, rgb(44.0, 24.0, 10.0), 0.45), wash = mix(other * 0.88, vec3(0.50, 0.34, 0.18), 0.14);
  // occupied: hatched by hand with a pen, over a wash along the line it is held to; disputed: washes in stripes; a sphere: rows of points; a neutral zone: stippled; allies: a double line in ink round them all
  if (kind == OCCUPIED) { place += px * vec2(3.0 * slow, 2.2 * shake); float h = hatch(SLANT, 6.0, 1.3); place = stood; return over(ink(wash, in_ * look_powers * (0.13 + 0.32 * exp(-max(q, 0.0) / 14.0))), ink(pen, max(min(1.0, 1.1 * uneven) * in_ * h, 0.95 * line(q + 2.0 * shake, 0.0, 1.3) * within(p)))); }
  if (kind == DISPUTED) { place += px * vec2(9.0 * slow, 4.0 * shake); float b = bands(OTHER_SLANT, 16.0); place = stood; return over(ink(wash, in_ * b * 0.5 * uneven * look_powers), ink(pen, 0.55 * line(q + 2.0 * shake, 0.0, 1.0) * within(p))); }
  if (kind == SPHERE) return over(ink(wash, in_ * look_powers * (0.10 + 0.24 * exp(-max(min(p, q), 0.0) / 13.0))), ink(pen, in_ * 0.92 * uneven * dots(7.0, 1.0)));
  if (kind == NEUTRAL) { in_ = within(q + shake); return over(ink(rgb(244.0, 231.0, 198.0), 0.45 * in_), ink(rgb(54.0, 34.0, 18.0), max(0.85 * uneven * in_ * dots(4.4, 0.7), 0.75 * line(q + shake, 0.4, 0.8)))); }
  return over(ink(rgb(240.0, 224.0, 188.0), 0.5 * line(p, -3.0, 5.0)), ink(rgb(48.0, 30.0, 15.0), 0.95 * max(line(p + 0.7 * shake, -2.2, 1.3), line(p + 0.7 * shake, -4.8, 0.8))));`,
  },
  between: {
    // a front in red strokes with crossed swords; a wall with its battlements; small rings
    war: (o) => { stroke(o, HALO, 0.6, 5); stroke(o, RED, 1, 2.3, [9, 4.2]); swords(o); },
    closed: (o) => { stroke(o, HALO, 0.6, 5); stroke(o, INK, 0.95, 1.4, [], 1.5); stroke(o, INK, 0.95, 2.8, [3.4, 3.4], -0.6); },
    open: (o) => { const { ctx, k } = o; stroke(o, HALO, 0.55, 3.6); ctx.strokeStyle = css(INK, 0.95); ctx.lineWidth = 0.9 * k; ctx.beginPath(); along(o, 8 * k, (x, y, _a, _b, g) => { ctx.moveTo(x + 1.8 * k * g, y); ctx.arc(x, y, 1.8 * k * g, 0, 2 * Math.PI); }); ctx.stroke(); },
    sphere: (o) => { stroke(o, blend(o.own, [44, 24, 10], 0.5), 0.95, 1.4, [1.6, 3.4]); },
    zone: { family: FELL, weight: 400, italic: true, size: 15.5, track: 0.1, colour: INK, alpha: 1, halo: { colour: [244, 231, 198], alpha: 1, width: 5 } },
  },
  rings: { colour: INK, faint: 0.2, strong: 0.42, width: 0.7, spokes: 0.3, to: 0.965 },
  // (ruled with the pen, a small ring where lines meet; the letters in red, as on an old sea chart)
  grid: { within: true, strokes: [{ width: 0.9, alpha: 0.7, colour: INK }], joint: { form: 'ring', r: 2.4, colour: INK, alpha: 0.9, fill: CREAM }, code: { family: FELL, weight: 400, italic: true, size: 14.5, colour: RED, alpha: 0.95, halo: halo(3.2) } },
  lanes: { colour: (own) => (own ? blend(own, RED, 0.7) : RED), strokes: [{ width: 4, alpha: 0.5, colour: HALO }, { width: 1.9, alpha: 1 }], dash: [2.4, 3] },
  dots: { form: 'star', r: 3.2, colour: () => [40, 22, 10], alpha: 1 },
  capital: { form: 'star', r: 9.5, dot: 1.7, line: 1, colour: RED, fill: [246, 232, 200] },
  places: { r: 3.8, colour: [56, 34, 18] }, chosen: [168, 40, 20],
  letters: {
    power: { family: FELL_CAPS, weight: 400, size: 23, most: 38, track: 0.8, caps: true, colour: (own) => blend(own, [36, 20, 8], 0.66), alpha: 0.97, halo: halo(4, 0.62) },
    arm: { family: FELL, weight: 400, italic: true, size: 17, track: 0.24, colour: [58, 36, 18], alpha: 0.96, halo: halo(3.2, 0.74) },
    ring: { family: FELL, weight: 400, italic: true, size: 13, colour: [58, 36, 18], alpha: 1, halo: halo(3) },
    capital: { family: FELL_CAPS, weight: 400, size: 16, track: 0.03, colour: [104, 26, 14], alpha: 1, halo: halo(3.2) },
    place: { family: FELL, weight: 400, italic: true, size: 13.5, colour: [54, 32, 16], alpha: 1, halo: halo(3) },
    system: { family: FELL, weight: 400, size: 13.5, colour: [40, 22, 10], alpha: 1, halo: halo(3) },
  },
};
