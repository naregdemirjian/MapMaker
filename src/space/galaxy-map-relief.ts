// The Celestial plate (D3069; before it the Relief, D3045, whose id it keeps): the galaxy's 2D map as a goldsmith of another age
// would have made it. A plate of dark blued steel, raised where the stars stand dense; wires of gold and silver are hammered into
// it, as the galaxy's arms wind: gold for the old stars, silver for the young, thicker and closer the more there are; dust is the
// dark steel left bare. The powers' grounds are clear enamel over the metal, their borders gold wire. Round it a gilt ring of
// degrees, as on an astrolabe; beside it plates of dark enamel. The light falls from the sheet's upper left, however it is turned.
import { blend, CINZEL, CORMORANT, type MapDesign, type Marked, type Rgb } from './galaxy-map-design.ts';
import { dial } from './galaxy-map-frame.ts';
import { sight } from './galaxy-map-grid.ts';
import type { MadeStep } from './galaxy-map-ground.ts';
import { along, type Between, signIn, type SignLook, stroke, ticks } from './galaxy-map-lines.ts';
import { knobsOf, many, strength } from './galaxy-map-look.ts';
import { css, type Ctx, laying, scaleLength, type SheetMaker, SIGNS } from './galaxy-map-sheet.ts';
import { LINES, LOTS, POINTS } from './galaxy-map-strokes.ts';

const STEEL: Rgb = [10, 16, 31], DEEP: Rgb = [6, 9, 18], IVORY: Rgb = [246, 235, 208], GOLD: Rgb = [214, 164, 84], PALE: Rgb = [255, 228, 160], BROWN: Rgb = [84, 50, 18], SILVER: Rgb = [190, 206, 230], RED: Rgb = [226, 66, 50];

/** The plate's shape, worked out once for a galaxy: how high it is raised, how it slopes (a height by a thousand light-years), the arms' light along their crests. */
const RAISED: readonly MadeStep[] = [
  // What stands in it: the arms, by their young light (its clumps held back), the disc, the middle.
  { n: 1024, make: `
  vec4 a = near(at), b = wide(at), c = far(at);
  float mid = smoothstep(1.0, 4.0, b.x);
  return vec4(pow(0.4 * a.y + 0.6 * b.y, 0.62), 0.0, mid, log(1.0 + min(b.x, 0.9 * c.x + 0.4)));` },
  // Which way the arms run: the way across which they change least, told by twice its angle, so that it can be smoothed.
  { n: 512, make: `
  float h = ly(260.0), x = step0(at + vec2(h, 0.0)).x - step0(at - vec2(h, 0.0)).x, y = step0(at + vec2(0.0, h)).x - step0(at - vec2(0.0, h)).x; vec2 r = at / max(length(at), 1.0);
  return vec4(vec2(x * x - y * y, 2.0 * x * y) + 0.0006 * vec2(r.x * r.x - r.y * r.y, 2.0 * r.x * r.y), x * x + y * y, 1.0);` },
  { blur: 1300 },
  // The arms smoothed along that way: ridges with a crest, not rows of lumps.
  { n: 1024, make: `
  vec4 first = step0(at); float s = first.x, w = 1.0;
  for (int way = 0; way < 2; way++) {
    vec2 p = at, d = vec2(0.0);
    for (int i = 1; i <= 14; i++) {
      vec2 q = textureLod(uStep2, spot(p), 0.0).xy; float t = 0.5 * atan(q.y, q.x) + 1.5707963; vec2 e = vec2(cos(t), sin(t)); if (i == 1) d = way == 0 ? e : -e; else d = dot(d, e) < 0.0 ? -e : e;
      p += d * ly(190.0); float k = exp(-float(i * i) / 90.0); s += k * textureLod(uStep0, spot(p), 0.0).x; w += k;
    }
  }
  return vec4(s / w, first.yzw);` },
  // How high it is raised: the old middle a dome, the arms ridges, dust a shallow hollow; nothing small, that is for the wires.
  { n: 1024, make: `
  vec4 r = step3(at), b = wide(at), c = far(at); float old = clamp(log(1.0 + mix(b.x, c.x, 0.3) * uNorm.x / 4.0) / log(161.0), 0.0, 1.0), lane = clamp(b.z / (c.z + 0.12) - 1.0, 0.0, 1.5) / 1.5;
  return vec4(1.15 * pow(old, 2.2) + 0.62 * r.x * (1.0 - 0.6 * r.z) - 0.16 * lane * smoothstep(0.1, 0.6, old + r.x), 0.0, 0.0, 0.0);` },
  // And how it slopes; and the arms' light along their crests.
  { n: 1024, make: `
  float e = ly(128.0); return vec4(step4(at).x, vec2(step4(at + vec2(e, 0.0)).x - step4(at - vec2(e, 0.0)).x, step4(at + vec2(0.0, e)).x - step4(at - vec2(0.0, e)).x) * 1000.0 / 256.0, step3(at).x);` },
];

/** Metal under a broad light from the sheet's upper left and a dim one from its lower right, in a dark room: how it shines where it leans so (`up`, in the sheet's own axes). */
const HELPS = `${LOTS}${POINTS}${LINES}
vec3 metal(vec3 up, vec3 low, vec3 mid, vec3 high, float shine) {
  vec3 r = vec3(2.0 * up.z * up.xy, 2.0 * up.z * up.z - 1.0); float a = dot(r, vec3(-0.502, 0.602, 0.621)), b = dot(r, vec3(0.62, -0.55, 0.56)), v = 0.5 + 0.5 * a;
  vec3 c = mix(low, mid, smoothstep(0.22, 0.82, v)); c = mix(c, high, 0.85 * smoothstep(0.82, 0.985, v)); return c + shine * (0.55 * high * pow(clamp(a, 0.0, 1.0), 48.0) + 0.22 * mid * smoothstep(0.72, 1.0, b));
}
/** A pattern turned into the plate round the galaxy's middle: lines \`every\` light-years apart, each a wave against the next one's; a groove has a dark side and a bright one, by where the light comes from (\`out_\`: outwards, in the sheet's axes). */
vec3 turned(vec3 plate, float r, float a, float px, float every, float much, vec2 out_) {
  float petals = 0.5 + 0.5 * cos(24.0 * a), s = r + every * 5.0 * petals * exp(-r / (180.0 * every)), i = floor(s / every), best = 1e9, side = 0.0;
  for (int n = -1; n <= 1; n++) { float at = i + float(n) + 0.5, d = s - every * (at + 0.27 * sin(240.0 * a + 3.14159265 * mod(at - 0.5, 2.0))); if (abs(d) < abs(best)) best = d; }
  float w = every / px, there = smoothstep(2.2, 4.0, w), off = best / px, wide_ = clamp(0.16 * w, 0.8, 1.6), dark = exp(-0.5 * off * off / (wide_ * wide_)), lit = exp(-0.5 * (off - 1.5 * wide_) * (off - 1.5 * wide_) / (wide_ * wide_)), gleam = pow(abs(dot(out_, vec2(-0.64, 0.77))), 5.0);
  // (a picture too rough for them has their mean tone)
  float fine_ = smoothstep(1.6, 2.8, every / uLy), mean = min(1.0, 2.5 * wide_ / w); dark = mix(mean, dark, fine_); lit = mix(0.8 * mean, lit, fine_);
  return plate * (1.0 - 0.5 * much * there * dark) + much * there * lit * vec3(0.092, 0.118, 0.168) * (0.28 + 1.05 * gleam) + much * vec3(0.026, 0.038, 0.064) * gleam;
}`;

// ---- the ring of degrees

/** Gilt metal turned on a lathe, as it gleams round a place: bright towards the light and away from it. */
function gilt(ctx: Ctx, x: number, y: number, dim = 0): CanvasGradient | string {
  const g = ctx.createConicGradient(-0.75 * Math.PI, x, y) as CanvasGradient | undefined, of = (a: Rgb, b: Rgb, t: number): string => css(blend(blend(a, b, t), DEEP, dim)); if (!g) return css(GOLD);
  for (const [at, c] of [[0, of(PALE, IVORY, 0.4)], [0.07, of(GOLD, PALE, 0.5)], [0.17, of(BROWN, GOLD, 0.66)], [0.27, of(BROWN, GOLD, 0.42)], [0.4, of(GOLD, PALE, 0.2)], [0.5, of(GOLD, PALE, 0.8)], [0.6, of(GOLD, PALE, 0.16)], [0.73, of(BROWN, GOLD, 0.38)], [0.84, of(BROWN, GOLD, 0.7)], [0.94, of(GOLD, PALE, 0.55)], [1, of(PALE, IVORY, 0.4)]] as const) g.addColorStop(at, c); return g;
}
/** How wide the ring is, outwards from the galaxy's edge. */
const RING = 27;
function marks(o: Marked): void {
  const { ctx, scale: S, size: k, turn, middle: [mx, my], radius, look } = o, r = radius * S, { near, far, from, to } = sight(o); if (!look.ring || r - 4 * k > far || r + RING * k < near) return;
  const a0 = turn - to - 0.03, a1 = turn - from + 0.03, band = (inner: number, outer: number, fill: CanvasGradient | string): void => { ctx.beginPath(); ctx.arc(mx, my, outer, a0, a1); ctx.arc(mx, my, inner, a1, a0, true); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }, ring = (at: number, colour: string, width: number): void => { ctx.strokeStyle = colour; ctx.lineWidth = width * k; ctx.beginPath(); ctx.arc(mx, my, at, a0, a1); ctx.stroke(); };
  ctx.save(); ctx.lineCap = 'butt';
  // (its shadow on the plate, outside and in)
  for (const [at, w, a] of [[r - 1.5 * k, 7, 0.16], [r - 0.5 * k, 3.5, 0.3], [r + (RING + 1) * k, 8, 0.16], [r + RING * k, 4, 0.3]]) ring(at, css([0, 0, 4], a), w);
  band(r, r + RING * k, gilt(ctx, mx, my)); band(r + 5 * k, r + (RING - 5) * k, gilt(ctx, mx, my, 0.16)); ring(r + 0.5 * k, css(BROWN, 0.9), 1); ring(r + (RING - 0.5) * k, css(BROWN, 0.9), 1); for (const at of [5, RING - 5]) { ring(r + at * k, css([52, 30, 10], 0.95), 0.9); ring(r + (at + 0.9) * k, css([255, 240, 200], 0.4), 0.7); }
  ctx.strokeStyle = css([48, 27, 8], 0.95); dial(o, r, [{ each: 1, from: 5, to: 8.4, width: 0.7 }, { each: 5, from: 5, to: 10, width: 1 }, { each: 10, from: 0.6, to: 5, width: 1 }]);
  if (o.few) { ctx.restore(); return; }
  const each = [90, 30, 10, 5, 2, 1].filter((d) => (d * Math.PI * r) / 180 >= 46 * k).pop() ?? 90; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `700 ${(10.5 * k).toFixed(1)}px ${CINZEL}`;
  for (let d = 0; d < 360; d += each) { const a = turn - (d * Math.PI) / 180, at = r + 15.4 * k, x = mx + at * Math.cos(a), y = my + at * Math.sin(a); if (x < -30 || y < -30 || x > o.width + 30 || y > o.height + 30) continue; ctx.save(); ctx.translate(x, y); ctx.rotate(a + (Math.sin(a) > 0.02 ? -Math.PI / 2 : Math.PI / 2)); ctx.fillStyle = css([255, 242, 206], 0.5); ctx.fillText(`${d}°`, 0, 0.9 * k); ctx.fillStyle = css([44, 24, 6]); ctx.fillText(`${d}°`, 0, 0); ctx.restore(); }
  ctx.restore();
}
/** That ring, that no name may lie on. */
const taken: MapDesign['taken'] = ({ scale, size: k, radius }) => {
  const r = radius * scale + 0.5 * RING * k; if (r > 1e5 * k) return []; const n = r < 12000 * k ? Math.ceil((2 * Math.PI * r) / (24 * k)) : 0; return Array.from({ length: n }, (_, i) => { const a = (2 * Math.PI * i) / n, x = r * Math.cos(a), y = r * Math.sin(a), e = 0.5 * RING * k; return [x - e, y - e, x + e, y + e, 1e9] as const; });
};
/** Darker towards the corners. */
function pane(ctx: Ctx, w: number, h: number): void { const g = ctx.createRadialGradient(0.46 * w, 0.42 * h, 0.4 * Math.min(w, h), w / 2, h / 2, 0.62 * Math.hypot(w, h)); g.addColorStop(0, 'rgba(1,2,7,0)'); g.addColorStop(1, 'rgba(1,2,7,0.6)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }

// ---- what stands beside it

const number = (v: number): string => Math.round(v).toLocaleString('en-GB');
/** The sheet's edge: a gilt line, within it a finer one that steps round a small sun in each corner. */
function edging(ctx: Ctx, x: number, y: number, w: number, h: number, k: number, gold: CanvasGradient): void {
  const outer = 4.5 * k, inner = 9 * k, notch = 15 * k, l = x + inner, r = x + w - inner, t = y + inner, b = y + h - inner; ctx.fillStyle = css(DEEP, 0.86); for (const [px, py, pw, ph] of [[x, y, w, inner], [x, y + h - inner, w, inner], [x, y, inner, h], [x + w - inner, y, inner, h]]) ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = gold; ctx.lineWidth = 2 * k; ctx.strokeRect(x + outer, y + outer, w - 2 * outer, h - 2 * outer);
  const corners = [[l, t, 0], [r, t, 1], [r, b, 2], [l, b, 3]] as const; for (const [px, py, q] of corners) { ctx.beginPath(); ctx.moveTo(px, py); ctx.arc(px, py, notch, (q * Math.PI) / 2, ((q + 1) * Math.PI) / 2); ctx.closePath(); ctx.fillStyle = css(DEEP, 0.86); ctx.fill(); }
  ctx.lineWidth = 0.9 * k; ctx.beginPath(); ctx.moveTo(l + notch, t); ctx.lineTo(r - notch, t); ctx.arc(r, t, notch, Math.PI, Math.PI / 2, true); ctx.lineTo(r, b - notch); ctx.arc(r, b, notch, -Math.PI / 2, -Math.PI, true); ctx.lineTo(l + notch, b); ctx.arc(l, b, notch, 0, -Math.PI / 2, true); ctx.lineTo(l, t + notch); ctx.arc(l, t, notch, Math.PI / 2, 0, true); ctx.closePath(); ctx.stroke();
  ctx.fillStyle = gold; for (const [px, py, q] of corners) { const cx = px + (q === 0 || q === 3 ? 4 : -4) * k, cy = py + (q < 2 ? 4 : -4) * k; ctx.beginPath(); for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12, d = (i % 2 ? 3.4 : i % 4 ? 5.4 : 7.4) * k; ctx.lineTo(cx + d * Math.cos(a), cy + d * Math.sin(a)); } ctx.closePath(); ctx.fill(); ctx.fillStyle = css(DEEP); ctx.beginPath(); ctx.arc(cx, cy, 2.5 * k, 0, 2 * Math.PI); ctx.fill(); ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(cx, cy, 1.4 * k, 0, 2 * Math.PI); ctx.fill(); }
}
const EDGE = 12;
const sheet: SheetMaker = (ctx, _, said, box) => {
  const { x, y, w, h, size: k, scale: S } = box, on = laying(ctx, box, CORMORANT, EDGE), { f, font, spaced, wide, short } = on, room = f + 18 * k, foot = y + h - room, right = x + w - room, much = said.look?.beside ?? 2, has = said.has === null ? null : (said.facts?.has ?? said.has), words = font(600, 15), small = font(600, 14, true), pad = 16 * k;
  const gold = (l: number, t: number, bw: number, bh: number): CanvasGradient => { const g = ctx.createLinearGradient(l, t, l + bw, t + bh); for (const [at, c] of [[0, PALE], [0.3, GOLD], [0.55, blend(BROWN, GOLD, 0.5)], [0.8, GOLD], [1, blend(GOLD, PALE, 0.6)]] as const) g.addColorStop(at, css(c)); return g; };
  /** A plate of dark enamel in a gilt rim, a pin in each of its corners. */
  const plate = (l: number, t: number, bw: number, bh: number, draw: () => void): void => on.put(l, t, bw, bh, () => {
    ctx.save(); ctx.shadowColor = 'rgba(0,0,6,0.7)'; ctx.shadowBlur = 12 * k; ctx.shadowOffsetX = 2 * k; ctx.shadowOffsetY = 3 * k; ctx.fillStyle = css(DEEP); ctx.fillRect(l, t, bw, bh); ctx.restore(); const e = ctx.createLinearGradient(l, t, l, t + bh); e.addColorStop(0, css([20, 30, 58])); e.addColorStop(1, css([10, 16, 34])); ctx.fillStyle = e; ctx.fillRect(l, t, bw, bh);
    ctx.strokeStyle = gold(l, t, bw, bh); ctx.lineWidth = 2.2 * k; ctx.strokeRect(l, t, bw, bh); ctx.lineWidth = 0.7 * k; ctx.strokeRect(l + 4.5 * k, t + 4.5 * k, bw - 9 * k, bh - 9 * k); for (const px of [l + 4.5 * k, l + bw - 4.5 * k]) for (const py of [t + 4.5 * k, t + bh - 4.5 * k]) { ctx.fillStyle = css(DEEP); ctx.beginPath(); ctx.arc(px, py, 3.2 * k, 0, 2 * Math.PI); ctx.fill(); ctx.fillStyle = css(GOLD); ctx.beginPath(); ctx.arc(px, py, 2.2 * k, 0, 2 * Math.PI); ctx.fill(); ctx.fillStyle = css(IVORY, 0.9); ctx.beginPath(); ctx.arc(px - 0.6 * k, py - 0.6 * k, 0.8 * k, 0, 2 * Math.PI); ctx.fill(); } draw();
  });
  const rule = (l: number, t: number, bw: number): void => { const g = ctx.createLinearGradient(l, 0, l + bw, 0); g.addColorStop(0, css(GOLD, 0)); g.addColorStop(0.5, css(GOLD, 0.9)); g.addColorStop(1, css(GOLD, 0)); ctx.fillStyle = g; ctx.fillRect(l, t, bw, 1 * k); };
  // ---- its edge, and the ornaments in its corners
  on.parts.push(() => edging(ctx, x, y, w, h, k, gold(x, y, w, h)));

  // ---- its name, its date, what it holds; what the metals mean
  if (said.title && w >= 520 * k) {
    const big = font(700, 21, false, CINZEL), title = short(said.title.toUpperCase(), big, Math.min(0.34 * w, 420 * k), 3), date = said.date ?? (said.counts ? '' : said.under), held = said.counts ? [`${number(said.counts.systems)} systems`, ...(said.powers.length ? [`${number(said.powers.length)} power${said.powers.length === 1 ? '' : 's'}`] : []), ...(said.counts.lanes ? [`${number(said.counts.lanes)} lane${said.counts.lanes === 1 ? '' : 's'}`] : [])].join(', ') : '';
    const lines = [date, held].filter(Boolean), metals = much > 1 && h >= 420 * k && w >= 700 * k && has !== null ? ([['Old stars', PALE, GOLD, 'old'], ['Young stars', [240, 247, 255], SILVER, 'young'], ['Dust', [70, 88, 124], [16, 25, 46], 'dust']] as const).filter((q) => !has || has.includes(q[3])) : [], long = wide(title, big, 3), bw = Math.max(long, ...lines.map((v) => wide(v, words)), 220 * k) + 2 * pad, head = 46 * k + lines.length * 18 * k, bh = head + (metals.length ? 10 * k + metals.length * 19 * k : 0) + 4 * k, l = right - bw, t = y + room, m = l + bw / 2;
    plate(l, t, bw, bh, () => {
      ctx.textAlign = 'left'; ctx.font = big; spaced(3); ctx.fillStyle = css(DEEP); ctx.fillText(title, m - long / 2 + 1.5 * k, t + 26 * k); const g = ctx.createLinearGradient(0, t + 13 * k, 0, t + 34 * k); g.addColorStop(0, css([255, 246, 214])); g.addColorStop(0.5, css(PALE)); g.addColorStop(1, css(GOLD)); ctx.fillStyle = g; ctx.fillText(title, m - long / 2 + 1.5 * k, t + 25 * k); spaced(0);
      ctx.textAlign = 'center'; lines.forEach((v, i) => { ctx.font = i || !date ? small : words; ctx.fillStyle = css(IVORY, i || !date ? 0.8 : 1); ctx.fillText(v, m, t + 48 * k + i * 18 * k); }); if (metals.length) rule(l + pad, t + head - 3 * k, bw - 2 * pad);
      metals.forEach(([name, high, low], i) => { const c = t + head + 8 * k + (i + 0.5) * 19 * k, from = l + pad + 92 * k, to = l + bw - pad; ctx.textAlign = 'left'; ctx.font = words; ctx.fillStyle = css(IVORY); ctx.fillText(name, l + pad, c); if (i > 1 || name === 'Dust') { ctx.fillStyle = css(low); ctx.fillRect(from, c - 5 * k, to - from, 10 * k); ctx.strokeStyle = css(high, 0.7); ctx.lineWidth = 0.7 * k; ctx.strokeRect(from, c - 5 * k, to - from, 10 * k); return; } for (let j = 0; j < 4; j++) { const q = c + (j - 1.5) * 2.9 * k, s = ctx.createLinearGradient(from, 0, to, 0); s.addColorStop(0, css(low, 0.15)); s.addColorStop(0.7, css(low)); s.addColorStop(0.86, css(high)); s.addColorStop(1, css(low)); ctx.fillStyle = s; ctx.fillRect(from, q - 0.75 * k, to - from, 1.5 * k); } });
    });
  }

  // ---- the powers, each a drop of enamel, and the signs
  const row = 20 * k, signs = said.signs ?? [], powers = said.powers, fit = Math.max(0, Math.floor((0.46 * h) / row) - 1 - signs.length), shown = powers.length > fit ? powers.slice(0, Math.max(0, fit - 1)) : powers, name = font(600, 13, false, CINZEL);
  if (much > 0 && (shown.length || signs.length) && w >= 700 * k && h >= 420 * k) {
    const more = powers.length > shown.length ? `and ${powers.length - shown.length} more` : '', texts = shown.map((p) => short(p.name, name, 200 * k, 0.4)), figures = shown.some((p) => p.held !== undefined), inner = Math.max(...texts.map((v) => 24 * k + wide(v, name, 0.4) + (figures ? 56 * k : 0)), ...signs.map((q) => 40 * k + wide(SIGNS[q], words)), 130 * k), rows = shown.length + (more ? 1 : 0), bw = inner + 2 * pad, bh = 11 * k + rows * row + (signs.length ? signs.length * row + (rows ? 12 * k : 0) : 0) + 9 * k, l = x + room, from = l + pad, to = l + bw - pad, t = foot - (box.free?.left ?? 0) - bh;
    plate(l, t, bw, bh, () => {
      let at = t + 11 * k; shown.forEach((p, i) => { const c = at + 0.5 * row, q = from + 7 * k; ctx.fillStyle = css(GOLD); ctx.beginPath(); ctx.arc(q, c, 7 * k, 0, 2 * Math.PI); ctx.fill(); ctx.fillStyle = css(blend(p.colour, DEEP, 0.25)); ctx.beginPath(); ctx.arc(q, c, 5.6 * k, 0, 2 * Math.PI); ctx.fill(); ctx.fillStyle = css(blend(p.colour, IVORY, 0.3), 0.85); ctx.beginPath(); ctx.arc(q + 0.8 * k, c + 1 * k, 3.6 * k, 0, 2 * Math.PI); ctx.fill(); ctx.fillStyle = css([255, 255, 255], 0.85); ctx.beginPath(); ctx.arc(q - 2 * k, c - 2.2 * k, 1.3 * k, 0, 2 * Math.PI); ctx.fill(); ctx.textAlign = 'left'; ctx.font = name; ctx.fillStyle = css(IVORY); spaced(0.4); ctx.fillText(texts[i], from + 23 * k, c + 0.5 * k); spaced(0); if (p.held !== undefined) { ctx.textAlign = 'right'; ctx.font = words; ctx.fillStyle = css(PALE); ctx.fillText(number(p.held), to, c); } at += row; });
      if (more) { ctx.textAlign = 'left'; ctx.font = small; ctx.fillStyle = css(IVORY, 0.8); ctx.fillText(more, from + 23 * k, at + 0.5 * row); at += row; } if (signs.length && rows) { rule(from, at + 5 * k, inner); at += 12 * k; }
      for (const q of signs) { const c = at + 0.5 * row; ctx.save(); ctx.translate(from, c - 5.5 * k); signIn(ctx, SIGN_LOOK, RELIEF.between, q, 30 * k, 11 * k, k); ctx.restore(); ctx.textAlign = 'left'; ctx.font = words; ctx.fillStyle = css(IVORY); ctx.fillText(SIGNS[q], from + 40 * k, c); at += row; }
    });
  }

  // ---- the scale, a gilt rule
  const ly = scaleLength(S, Math.min(260 * k, 0.2 * w)); if (ly && w >= 520 * k) {
    const len = ly * S, text = `${number(ly)} light-year${ly === 1 ? '' : 's'}`, bw = Math.max(len, wide(text, words)) + 2 * pad, bh = 48 * k, l = right - (box.free?.right ?? 0) - bw, t = foot - bh, from = l + (bw - len) / 2, at = t + 28 * k;
    plate(l, t, bw, bh, () => { ctx.textAlign = 'center'; ctx.font = words; ctx.fillStyle = css(IVORY); ctx.fillText(text, l + bw / 2, t + 17 * k); ctx.fillStyle = gold(from, at, len, 8 * k); ctx.fillRect(from, at, len, 8 * k); ctx.fillStyle = css([44, 24, 6]); for (let i = 0; i <= 20; i++) { const u = (i % 5 ? 3 : 8) * k; if (len / 20 < 3 * k && i % 5) continue; ctx.fillRect(from + (i * len) / 20 - 0.4 * k, at, 0.8 * k, u); } });
  }
  return on.done();
};

/** Drops of red enamel along a front, each pointing the way it was driven, in turn to either side. */
function drops(o: Between): void { const { ctx, k } = o; ctx.fillStyle = css(RED); let side = 1; along(o, 15 * k, (x, y, a, b, g) => { side = -side; const s = 4.6 * k * g, nx = -b * side, ny = a * side; ctx.beginPath(); ctx.moveTo(x + nx * 1.9 * s, y + ny * 1.9 * s); ctx.lineTo(x + a * 0.8 * s, y + b * 0.8 * s); ctx.lineTo(x - a * 0.8 * s, y - b * 0.8 * s); ctx.closePath(); ctx.fill(); }); }
const SIGN_LOOK: SignLook = { own: [70, 104, 176], other: [206, 120, 66], ground: 0.62, rim: { colour: GOLD, width: 1.2 }, lines: [4.4, 1.1, 0.95], stripes: [7.5, 0.7], dots: [5, 0.95, 1], sphere: 0.3, zone: { colour: [40, 56, 92], alpha: 0.9, mark: SILVER }, allied: { colour: PALE, width: 1.4, twice: true } };
const halo = (alpha: number, width: number): { colour: Rgb; alpha: number; width: number } => ({ colour: DEEP, alpha, width });

export const RELIEF: MapDesign = {
  id: 'relief', name: 'Celestial plate', measured: true, hint: 'Gold and silver worked into dark steel: old stars in gold, young ones in silver, the powers in enamel.', sky: STEEL,
  knobs: knobsOf({ systems: 0, soon: 2 }, [
    strength('height', 'Height', 'How high the galaxy is raised out of the plate'), strength('shine', 'Polish', 'How brightly its metals gleam'), strength('fine', 'Fineness of the wires', 'How close together the wires lie that are hammered into it'),
    strength('dust', 'Bare steel for dust', 'How far the dust leaves the dark steel bare'), strength('grains', 'Punched stars', 'How many fine points are punched for the stars'), strength('turned', 'Engine turning', 'How deep the pattern is that is turned into the steel outside the ring'),
    many('ring', 'Ring of degrees', 'Whether a gilt ring of degrees runs round the galaxy', 1), many('beside', 'Beside it', 'Its title and scale alone; with the powers and the signs; with what the metals mean', 2),
  ]),
  ground: {
    made: RAISED, helps: HELPS, reach: { in: 34, parts: 24 }, beyond: true,
    galaxy: `
  vec4 m = made(at), n = near(at), b = wide(at), o = far(at), v = fine(at); float by = px / (uHalf / MEANT), close = 1.0 - smoothstep(12.0, 60.0, by), r = max(length(at), 1.0), u = log(r / uRadius), a = atan(at.y, at.x);
  // how much metal lies there: old stars by powers of how many there are, the arms by their young light and by how it stands out from what lies round it; none where dust lies in lanes
  float old = clamp(log(1.0 + b.x * uNorm.x / 4.0) / log(161.0), 0.0, 1.0), crest = pow(max(m.w, 0.0), 1.613), y = 0.55 * mix(0.7 * b.y + 0.3 * n.y, 0.4 * b.y + 0.4 * n.y + 0.2 * v.y, close) + 0.62 * crest, arms = 0.94 * y / (0.8 + y) * (0.26 + 0.74 * smoothstep(0.55, 1.6, (0.45 * b.y + 0.62 * crest) / (o.y + 0.06))), lane = clamp(n.z / (o.z + 0.12) - 1.0, 0.0, 1.5) / 1.5;
  float tone = clamp((0.88 * pow(old, 1.6) + 0.86 * arms) * (1.0 - min(0.62 * lane * look_dust, 0.95)) * look_galaxy, 0.0, 0.95), silver = smoothstep(0.25, 0.75, arms / (arms + 1.5 * old * old + 0.10));
  // the wires, and how the plate leans under them; each is round, so that all of them gleam where they lie across the light
  float winds = abs(uWinds) > 0.03 ? uWinds : 0.10, push = 0.010 * log(1.0 + 2.0 * b.y) + 0.006 * old, wire = engraved(r, u, a, px, winds, 2.7 / (0.4 + 0.6 * look_fine), tone, push, 3) * smoothstep(0.012, 0.05, tone);
  vec2 tilt = m.yz * mix(1.0, 2.6, smoothstep(30.0, 105.0, by)) * look_height, out_ = at / r, across = (out_ - winds * vec2(-out_.y, out_.x)) / sqrt(1.0 + winds * winds);
  vec2 lean = -vec2(dot(tilt, uSheet.xy), dot(tilt, vec2(-uSheet.y, uSheet.x))), cross_ = vec2(dot(across, uSheet.xy), dot(across, vec2(-uSheet.y, uSheet.x)));
  vec3 up = normalize(vec3(lean, 1.0)), left_ = normalize(vec3(lean + 0.55 * cross_, 1.0)), right_ = normalize(vec3(lean - 0.55 * cross_, 1.0));
  vec3 gl = rgb(66.0, 38.0, 12.0), gm = rgb(200.0, 142.0, 60.0), gh = rgb(255.0, 226.0, 152.0), sl = rgb(36.0, 46.0, 64.0), sm = rgb(146.0, 164.0, 190.0), sh = rgb(240.0, 247.0, 255.0); vec3 l0 = mix(gl, sl, silver), m0 = mix(gm, sm, silver), h0 = mix(gh, sh, silver);
  // (the steel is turned as well: it has the same gleam, faintly)
  vec3 pl = rgb(3.0, 6.0, 14.0), pm = rgb(15.0, 24.0, 46.0), ph = rgb(58.0, 82.0, 128.0), plate = 0.35 * metal(up, pl, pm, ph, 0.3) + 0.325 * (metal(left_, pl, pm, ph, 0.5) + metal(right_, pl, pm, ph, 0.5));
  // (and outside the ring a pattern is turned into it, line by line, as watchmakers did: each line waves against the next, and all swell in petals)
  float far_ = smoothstep(1.0, 1.04, r / uRadius); if (far_ > 0.0 && look_turned > 0.0) plate = turned(plate, r, a, px, ly(500.0), far_ * look_turned, vec2(dot(out_, uSheet.xy), dot(out_, vec2(-uSheet.y, uSheet.x))));
  vec3 leaf = metal(up, l0, m0, h0, 0.5 * look_shine), wires = 0.5 * (metal(left_, l0, m0, h0, look_shine) + metal(right_, l0, m0, h0, look_shine));
  float laid = smoothstep(0.10, 0.75, tone); vec3 c = mix(plate, leaf * mix(0.62, 0.44, silver), 0.8 * laid); c = mix(c, wires * mix(1.12, 1.02, silver), wire);
  vec2 s = stars(at, px, clamp(look_grains * (0.03 + 0.16 * arms + 0.12 * old) * smoothstep(0.02, 0.5, o.x + o.y), 0.0, 0.9)); return c + s.x * mix(rgb(255.0, 226.0, 160.0), rgb(236.0, 244.0, 255.0), silver) * 0.9 * min(1.0, 2.0 * look_grains);`,
    // clear enamel over the metal, which shines through it; deeper towards its rim; a gold wire round it
    power: [{ times: true, lay: `
  vec3 hue = pow(own / max(max(own.r, own.g), max(own.b, 0.01)), vec3(1.25)); float in_ = within(p), s = clamp(0.78 * look_powers * mix(0.5, 1.0, alone), 0.0, 1.0);
  return vec4(mix(vec3(1.0), 0.12 + 1.10 * hue, s) * in_, in_);` }, { lay: `
  float in_ = within(p), q = max(p, 0.0), near_ = mix(0.35, 1.0, alone), a = clamp(in_ * look_powers * (0.24 + near_ * (0.24 * exp(-q / 11.0) + 0.16 * exp(-q / 3.0))), 0.0, 0.9);
  float dark = line(p, 1.2, 4.2) * near_, gold = line(p, 1.1, mix(0.9, 1.5, alone)) * mix(0.55, 1.0, alone); vec4 c = vec4(own * 0.74 * a, a); c = c * (1.0 - 0.75 * dark) + vec4(vec3(0.012, 0.016, 0.035), 1.0) * 0.75 * dark; vec3 of = mix(vec3(0.93, 0.74, 0.42), own * 0.6 + 0.4, 0.42);
  return c * (1.0 - gold) + vec4(of, 1.0) * gold;` }],
    parts: `
  float in_ = within(min(p - 2.4, q)), rim = max(min(p, q), 0.0); vec3 lit = mix(other, vec3(1.0, 0.94, 0.80), 0.42), gold = vec3(0.95, 0.78, 0.46);
  // occupied: the other's enamel cut in fine lines, a wire along the line it is held to; disputed: stripes of the other's enamel; a sphere: grains of its colour; a neutral zone: bare steel, punched; allies: two gold wires round them all
  if (kind == OCCUPIED) return over(ink(other * 0.66, in_ * look_powers * (0.30 + 0.25 * exp(-rim / 9.0))), ink(lit, max(in_ * 0.72 * hatch(SLANT, 6.0, 1.1), 0.95 * line(q, 0.0, 1.3) * within(p))));
  if (kind == DISPUTED) { float b = bands(OTHER_SLANT, 15.0); return over(ink(other * 0.70, in_ * b * 0.62 * look_powers), ink(gold, 0.9 * line(q, 0.0, 1.0) * within(p))); }
  if (kind == SPHERE) return over(ink(other * 0.66, in_ * look_powers * (0.12 + 0.22 * exp(-rim / 10.0))), ink(lit, in_ * dots(8.0, 1.0)));
  if (kind == NEUTRAL) { in_ = within(q); return over(ink(rgb(44.0, 60.0, 96.0), 0.72 * in_), ink(rgb(206.0, 220.0, 242.0), max(0.9 * in_ * dots(5.0, 0.8), 0.85 * line(q, 0.4, 1.0)))); }
  return over(ink(rgb(4.0, 6.0, 12.0), 0.8 * line(p, -3.4, 7.0)), ink(gold, max(line(p, -2.2, 1.3), line(p, -5.0, 1.3))));`,
  },
  marks, pane, taken, sheet,
  between: {
    // a front: a red wire with drops of red enamel to either side; closed: two gold wires, bars between them; open: grains of gold
    war: (o) => { stroke(o, DEEP, 0.7, 6); stroke(o, RED, 1, 2.2); drops(o); },
    closed: (o) => { stroke(o, DEEP, 0.7, 6); stroke(o, PALE, 1, 1.3, [], 1.9); stroke(o, PALE, 1, 1.3, [], -1.9); ticks(o, 8, [[0, -1.9, 0, 1.9]], PALE, 1, 1.3); },
    open: (o) => { stroke(o, DEEP, 0.6, 4.4); stroke(o, PALE, 1, 2.2, [0.01, 6]); }, sphere: (o) => { stroke(o, blend(o.own, IVORY, 0.35), 1, 1.5, [4.5, 3.2]); },
    zone: { family: CORMORANT, weight: 700, italic: true, size: 15.5, track: 0.1, colour: IVORY, alpha: 1, halo: { colour: [30, 42, 72], alpha: 0.9, width: 4 } },
  },
  rings: { colour: [232, 196, 128], faint: 0.13, strong: 0.3, width: 0.8, spokes: 0.14, to: 1 },
  // (a gold thread, a grain where two meet)
  grid: { strokes: [{ width: 2.4, alpha: 0.4, colour: DEEP }, { width: 0.9, alpha: 0.72, colour: GOLD }], joint: { form: 'dot', r: 1.7, colour: PALE, alpha: 0.95 }, code: { family: CINZEL, weight: 600, size: 11, colour: PALE, alpha: 0.95, halo: halo(0.75, 3.2) } },
  lanes: { colour: (own) => (own ? blend(PALE, blend(own, IVORY, 0.4), 0.3) : PALE), strokes: [{ width: 4.6, alpha: 0.6, colour: DEEP }, { width: 2, alpha: 1 }], dash: [3.6, 1.3] },
  dots: { r: 1.35, colour: (own) => (own ? blend(own, IVORY, 0.72) : IVORY), alpha: 1, edge: { colour: DEEP, alpha: 0.75 } },
  capital: { form: 'star', r: 9.4, dot: 1.7, line: 1.1, colour: PALE, fill: DEEP },
  places: { r: 3.6, colour: SILVER }, chosen: [255, 150, 90],
  letters: {
    power: { family: CINZEL, weight: 700, size: 21, most: 34, track: 0.9, caps: true, colour: (own) => blend(own, IVORY, 0.62), alpha: 0.98, halo: halo(0.66, 4.4) },
    arm: { family: CORMORANT, weight: 600, italic: true, size: 16.5, track: 0.22, colour: [214, 226, 244], alpha: 0.95, halo: halo(0.72, 3.4) },
    ring: { family: CORMORANT, weight: 600, italic: true, size: 13.5, colour: [236, 210, 156], alpha: 0.95, halo: halo(0.75, 3) },
    capital: { family: CINZEL, weight: 700, size: 13.5, track: 0.04, colour: PALE, alpha: 1, halo: halo(0.85, 3.6) },
    place: { family: CORMORANT, weight: 600, italic: true, size: 14.5, colour: [214, 224, 240], alpha: 1, halo: halo(0.8, 3.2) },
    system: { family: CORMORANT, weight: 600, size: 14.5, colour: IVORY, alpha: 1, halo: halo(0.8, 3.2) },
  },
};
