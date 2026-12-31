// The Command table (D3047): the galaxy's 2D map as a lit display in a dark room. Glowing lines of equal star density draw the
// galaxy; rings and wedges cut it into sectors, each with its code, and into parts of sectors the nearer it is seen; the powers
// are hatched. What its corners tell is so: the date, what the map holds, where and how much of it is in sight.
import { blend, glsl, type MapDesign, type Marked, MONO, RAJDHANI, type Rgb } from './galaxy-map-design.ts';
import { sight } from './galaxy-map-grid.ts';
import { signIn, type SignLook, stroke, ticks } from './galaxy-map-lines.ts';
import { LAND } from './galaxy-map-relief.ts';
import { codeOf, sectorOf } from './galaxy-map-sectors.ts';
import { css, type Ctx, laying, scaleLength, type SheetMaker, SIGNS, WITHIN } from './galaxy-map-sheet.ts';
import { knobsOf } from './galaxy-map-look.ts';

const DARK: Rgb = [4, 11, 16], LIGHT: Rgb = [104, 236, 224], GRID: Rgb = [86, 196, 196], AMBER: Rgb = [255, 190, 84], PALE: Rgb = [222, 250, 247], ALARM: Rgb = [255, 74, 62];

// ---- sectors: rings lettered from the middle outwards, twelve wedges numbered from the right round to the left as bearings are; nearer in each is four, told by a figure more

/** A sector's ring (light-years): the widest round number that a galaxy of this radius has five of. */
export function sectorRing(radius: number): number { let best = 0; for (let p = 10 ** Math.floor(Math.log10(radius / 5)); p <= radius / 5; p *= 10) for (const m of [1, 2, 5]) if (m * p <= radius / 5) best = Math.max(best, m * p); return best || radius / 5; }
/** How often a sector is cut in two each way at a nearness. */
const cutsOf = (scale: number, size: number, radius: number): number => Math.max(0, Math.floor(Math.log2((sectorRing(radius) * scale) / (150 * size))));
/** The code of a sector, or of a part of one: ring `i`, wedge `j` where each has been cut in two `n` times. */
export function sectorCode(i: number, j: number, n: number): string {
  let ring = i >> n, letters = ''; do { letters = String.fromCharCode(65 + (ring % 26)) + letters; ring = Math.floor(ring / 26) - 1; } while (ring >= 0);
  let parts = ''; for (let b = n - 1; b >= 0; b--) parts += 1 + ((j >> b) & 1) + 2 * ((i >> b) & 1); return `${letters}${String((j >> n) + 1).padStart(2, '0')}${parts && `-${parts}`}`;
}
/** The sector a place lies in (none beyond the galaxy's edge). */
export function sectorAt(x: number, y: number, radius: number, n: number): string | null {
  const r = Math.hypot(x, y); if (r >= radius) return null; const a = ((Math.atan2(y, x) / (2 * Math.PI)) + 1) % 1; return sectorCode(Math.floor((r / sectorRing(radius)) * 2 ** n), Math.min(12 * 2 ** n - 1, Math.floor(a * 12 * 2 ** n)), n);
}

/** Its own grid, unless one is set for the map (`MapDesign.grid` draws that), and the edge round all. */
function grid(o: Marked): void {
  const { ctx, scale: S, size: k, turn, middle: [mx, my], radius } = o, n = o.few ? 0 : cutsOf(S, k, radius), base = sectorRing(radius), step = base / 2 ** n, edge = radius * S, { near, far, from, to } = sight(o), out = Math.min(edge, far + 2);
  ctx.lineCap = 'butt'; const ring = (r: number, alpha: number, width: number): void => { if (r < near || r > far) return; ctx.strokeStyle = css(GRID, alpha); ctx.lineWidth = width * k; ctx.beginPath(); ctx.arc(mx, my, r, turn - to - 0.02, turn - from + 0.02); ctx.stroke(); };
  const strong = (i: number): number => { let v = 0.34; for (let b = n; b > 0 && i & ((1 << b) - 1); b--) v *= 0.62; return v; };
  if (!o.sectors) for (let i = Math.max(1, Math.ceil(near / (step * S))); i * step < radius * 0.999 && i * step * S <= far; i++) ring(i * step * S, strong(i), 0.9);
  // (each line of bearing begins where it is no closer to the next than reads well)
  const all = 12 * 2 ** n, by = (2 * Math.PI) / all; if (!o.sectors) for (let j = Math.ceil(from / by - 1e-6); j * by <= to; j++) {
    let b = n; while (b > 0 && j & ((1 << b) - 1)) b--; const every = (2 * Math.PI) / (12 * 2 ** (n - b)), main = b === n, start = Math.max(near - 2, main ? (j % (3 * 2 ** n) ? 34 * k : 14 * k) : 0, main ? 0 : (30 * k) / every); if (start >= out) continue;
    const a = turn - j * by; ctx.strokeStyle = css(GRID, strong(j)); ctx.lineWidth = 0.9 * k; ctx.beginPath(); ctx.moveTo(mx + start * Math.cos(a), my + start * Math.sin(a)); ctx.lineTo(mx + out * Math.cos(a), my + out * Math.sin(a)); ctx.stroke();
  }
  // The edge: a line, a finer one outside it, a tick every two degrees, longer at ten and thirty.
  if (edge > far || edge + 16 * k < near) return; ring(edge, 0.75, 1.3); ring(edge + 5 * k, 0.3, 0.8); const two = Math.PI / 90;
  for (const [each, long, alpha] of [[1, 3.5, 0.45], [5, 6.5, 0.7], [15, 10, 0.95]] as const) { if (each * two * edge < 5 * k) continue; ctx.strokeStyle = css(GRID, alpha); ctx.lineWidth = (each === 15 ? 1.6 : 1) * k; ctx.beginPath(); for (let d = Math.ceil(from / two / each); d * each * two <= to + 1e-9; d++) { const a = turn - d * each * two; ctx.moveTo(mx + (edge + 5 * k) * Math.cos(a), my + (edge + 5 * k) * Math.sin(a)); ctx.lineTo(mx + (edge + (5 + long) * k) * Math.cos(a), my + (edge + (5 + long) * k) * Math.sin(a)); } ctx.stroke(); }
}
/** The sectors' codes: each in its sector where nothing else stands, or not at all. */
const codes: NonNullable<MapDesign['small']> = (o, free) => {
  const { ctx, scale: S, size: k, turn, middle: [mx, my], width: W, height: H, radius } = o, n = cutsOf(S, k, radius), step = (sectorRing(radius) / 2 ** n) * S, by = (2 * Math.PI) / (12 * 2 ** n), { near, far, from, to } = sight(o);
  ctx.font = `400 ${(9 * k).toFixed(1)}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = css(LIGHT, 0.62); const wide = ctx.measureText(sectorCode(0, 0, n)).width / 2 + 2 * k, h = 6 * k;
  for (let i = Math.max(0, Math.floor(near / step)); i * step < Math.min(far, radius * S); i++) for (let j = Math.floor(from / by); j * by < to; j++) {
    const end = Math.min((i + 1) * step, radius * S), long = end - i * step; if (long < 24 * k || (i * step + long / 2) * by < 2 * wide + 8 * k) continue;
    for (const [u, v] of [[0.5, 0.5], [0.76, 0.3], [0.76, 0.7], [0.3, 0.5], [0.8, 0.5]]) {
      const r = i * step + u * long, a = turn - (j + v) * by, x = mx + r * Math.cos(a), y = my + r * Math.sin(a); if (x < 0 || y < 0 || x > W || y > H) break; if (!free(x - wide, y - h, x + wide, y + h)) continue; ctx.fillText(sectorCode(i, ((j % (12 * 2 ** n)) + 12 * 2 ** n) % (12 * 2 ** n), n), x, y); break;
    }
  }
};

/** The glass of the display: fine lines across it, darker towards its corners. */
function pane(ctx: Ctx, w: number, h: number, k: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; for (let y = 0; y < h; y += 3 * k) ctx.fillRect(0, Math.round(y), w, Math.max(1, Math.round(k)));
  const g = ctx.createRadialGradient(w / 2, h / 2, 0.42 * Math.min(w, h), w / 2, h / 2, 0.56 * Math.hypot(w, h)); g.addColorStop(0, 'rgba(0,4,7,0)'); g.addColorStop(1, 'rgba(0,4,7,0.72)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

/** Its read-outs: the map's name and date, what it holds, where and how much of it is in sight; the powers with how many systems each holds; the scale. */
const sheet: SheetMaker = (ctx, _, said, box) => {
  const { x, y, w, h, size: k } = box, on = laying(ctx, box, RAJDHANI, 8), { f, font, spaced, wide, short } = on, room = f + (WITHIN + 12) * k, foot = y + h - room, line = css(LIGHT, 0.8), number = (v: number): string => Math.round(v).toLocaleString('en-GB');
  on.parts.push(() => { ctx.strokeStyle = line; ctx.lineWidth = 1.6 * k; ctx.lineCap = 'butt'; const o = f + 5 * k, l = 26 * k; ctx.beginPath(); for (const [cx, cy, sx, sy] of [[x + o, y + o, 1, 1], [x + w - o, y + o, -1, 1], [x + o, y + h - o, 1, -1], [x + w - o, y + h - o, -1, -1]]) { ctx.moveTo(cx + sx * l, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * l); } ctx.stroke(); ctx.lineCap = 'round'; });
  const panel = (l: number, t: number, bw: number, bh: number): void => { ctx.fillStyle = css(DARK, 0.8); ctx.fillRect(l, t, bw, bh); ctx.strokeStyle = css(GRID, 0.42); ctx.lineWidth = 1 * k; ctx.strokeRect(l, t, bw, bh); ctx.fillStyle = css(LIGHT, 0.9); ctx.fillRect(l, t, 2.4 * k, bh); };
  const small = font(400, 10.5, false, MONO), key = css(GRID, 0.95), value = css(PALE), row = 15.5 * k, pad = 13 * k;
  if (said.title && w >= 520 * k) {
    const big = font(700, 23), across = w / box.scale, sector = said.at && said.radius ? said.sectors ? Math.hypot(...said.at) < said.radius ? codeOf(said.sectors, sectorOf(said.sectors, ...said.at), said.radius) : null : sectorAt(said.at[0], said.at[1], said.radius, cutsOf(box.scale, k, said.radius)) : null, rows: Array<[string, string]> = [...(said.date ? [['DATE', said.date]] as Array<[string, string]> : []), ...(said.counts ? [['SYSTEMS', number(said.counts.systems)], ...(said.powers.length ? [['POWERS', number(said.powers.length)]] : []), ...(said.counts.lanes ? [['LANES', number(said.counts.lanes)]] : [])] as Array<[string, string]> : []), ['ACROSS', `${number(across > 5000 ? Math.round(across / 100) * 100 : across)} light-years`], ...(sector ? [['MIDDLE', `sector ${sector}`]] as Array<[string, string]> : [])];
    const shown = h >= 420 * k ? rows : rows.slice(0, 1), most = 0.4 * w - 2 * pad, title = short(said.title.toUpperCase(), big, most, 2.4), gap = 62 * k, bw = Math.max(wide(title, big, 2.4) - 2.4 * k, 216 * k, ...shown.map(([, v]) => gap + wide(v, small))) + 2 * pad, bh = 42 * k + shown.length * row + 5 * k, l = x + w - room - bw, t = y + room;
    on.put(l, t, bw, bh, () => { panel(l, t, bw, bh); ctx.textAlign = 'left'; ctx.fillStyle = value; ctx.font = big; spaced(2.4); ctx.fillText(title, l + pad, t + 21 * k); spaced(0); ctx.fillStyle = css(GRID, 0.42); ctx.fillRect(l + pad, t + 36 * k, bw - 2 * pad, 1 * k); ctx.font = small; shown.forEach(([a, b], i) => { const at = t + 42 * k + (i + 0.5) * row; ctx.fillStyle = key; ctx.fillText(a, l + pad, at); ctx.fillStyle = value; ctx.fillText(b, l + pad + gap, at); }); });
  }
  const signs = said.signs ?? [], powers = said.powers.filter((p) => p.held !== undefined), fit = Math.max(0, Math.floor((0.46 * h) / row) - 2 - signs.length), shown = powers.length > fit ? powers.slice(0, Math.max(0, fit - 1)) : powers;
  if (shown.length && w >= 700 * k && h >= 420 * k) {
    const name = font(600, 14), more = powers.length > shown.length ? `and ${powers.length - shown.length} more` : '', most = 190 * k, texts = shown.map((p) => short(p.name.toUpperCase(), name, most, 0.6)), longest = Math.max(...texts.map((v) => wide(v, name, 0.6)), wide('SYSTEMS HELD', small)), figures = Math.max(...shown.map((p) => wide(number(p.held!), small))), bw = Math.max(2 * pad + 18 * k + longest + 26 * k + figures, ...signs.map((q) => 2 * pad + 32 * k + wide(SIGNS[q].toUpperCase(), name, 0.6))), list = 24 * k + (shown.length + (more ? 1 : 0)) * row * 1.12, bh = list + 6 * k + (signs.length ? signs.length * row * 1.12 + 7 * k : 0), l = x + room, t = foot - (box.free?.left ?? 0) - bh;
    on.put(l, t, bw, bh, () => {
      panel(l, t, bw, bh); ctx.textAlign = 'left'; ctx.font = small; ctx.fillStyle = key; ctx.fillText('SYSTEMS HELD', l + pad, t + 14 * k);
      shown.forEach((p, i) => { const at = t + 24 * k + (i + 0.5) * row * 1.12, c = bright(p.colour); ctx.fillStyle = css(c, 0.28); ctx.fillRect(l + pad, at - 4.5 * k, 9 * k, 9 * k); ctx.strokeStyle = css(c); ctx.lineWidth = 1.2 * k; ctx.strokeRect(l + pad, at - 4.5 * k, 9 * k, 9 * k); ctx.fillStyle = value; ctx.font = name; spaced(0.6); ctx.fillText(texts[i], l + pad + 18 * k, at); spaced(0); ctx.font = small; ctx.textAlign = 'right'; ctx.fillText(number(p.held!), l + bw - pad, at); ctx.textAlign = 'left'; });
      if (more) { ctx.font = small; ctx.fillStyle = key; ctx.fillText(more, l + pad + 18 * k, t + 24 * k + (shown.length + 0.5) * row * 1.12); }
      if (signs.length) { ctx.fillStyle = css(GRID, 0.42); ctx.fillRect(l + pad, t + list + 3 * k, bw - 2 * pad, 1 * k); }
      signs.forEach((q, i) => { const at = t + list + 7 * k + (i + 0.5) * row * 1.12; ctx.save(); ctx.translate(l + pad, at - 4.5 * k); signIn(ctx, SIGN_LOOK, COMMAND.between, q, 23 * k, 9 * k, k); ctx.restore(); ctx.textAlign = 'left'; ctx.fillStyle = value; ctx.font = name; spaced(0.6); ctx.fillText(SIGNS[q].toUpperCase(), l + pad + 32 * k, at); spaced(0); });
    });
  }
  const ly = scaleLength(box.scale, Math.min(260 * k, 0.2 * w));
  if (ly && w >= 520 * k) {
    const len = ly * box.scale, text = `${number(ly)} light-year${ly === 1 ? '' : 's'}`, bw = Math.max(len, wide(text, small)) + 2 * pad, bh = 41 * k, l = x + w - room - (box.free?.right ?? 0) - bw, t = foot - bh, from = l + (bw - len) / 2, at = t + 31 * k;
    on.put(l, t, bw, bh, () => { panel(l, t, bw, bh); ctx.textAlign = 'center'; ctx.font = small; ctx.fillStyle = value; ctx.fillText(text, l + bw / 2, t + 13 * k); ctx.fillStyle = line; ctx.fillRect(from, at, len, 1.4 * k); for (let i = 0; i <= 10; i++) { const u = (i % 5 ? 3.5 : 7) * k; ctx.fillRect(from + (i * len) / 10 - 0.6 * k, at - u, 1.2 * k, u); } });
  }
  return on.done();
};

/** A power's colour as this display shows it: light enough for the dark. */
const bright = (c: Rgb): Rgb => { const most = Math.max(...c, 1), up = Math.max(1, 225 / most); return blend([c[0] * up, c[1] * up, c[2] * up], [255, 255, 255], 0.16); };

const SIGN_LOOK: SignLook = { own: [70, 132, 140], other: [212, 246, 242], ground: 0.5, rim: { colour: [120, 206, 206], width: 1.2 }, lines: [4.4, 1.2, 0.95], stripes: [7, 0.55], dots: [5, 0.9, 1], sphere: 0.3, zone: { colour: DARK, alpha: 1, mark: PALE, as: 'level' }, allied: { colour: LIGHT, width: 1.2, twice: true }, level: 'disputed' };
export const COMMAND: MapDesign = {
  id: 'command', name: 'Command table', hint: 'A lit display: the galaxy in glowing lines, sectors with codes, the powers hatched.', knobs: knobsOf({ systems: 1, soon: 2 }), sky: DARK, pane, marks: grid, small: codes, sheet,
  ground: {
    made: LAND, reach: { out: 31, in: 286, parts: 52 },
    galaxy: `
  // (smoothed a little, so that no line breaks up into crumbs)
  float h = smooth4(uMade, spot(at), 2.0).x, g = max(slope(h) * uOne, 1e-7), near_ = clamp(1.2 + 0.62 * log2(117.0 / px), 0.0, 7.0), step_ = 0.32 * exp2(-floor(near_)), some = smoothstep(0.05, 0.15, h);
  // how far off the next line of a set is, in the design's pixels; how far its lines stand apart
  #define OFF(s) (abs(fract(h / (s) - 0.5) - 0.5) * (s) / g)
  #define APART(s, few, many) smoothstep(few, many, (s) / g)
  #define LIT(d, w) clamp((0.5 * (w) - (d)) * uOne + 0.5, 0.0, 1.0)
  vec3 l = ${glsl(DARK)} + rgb(4.0, 26.0, 30.0) * smoothstep(0.02, 0.5, h); float band = floor(h / 0.32 + 0.5) * 0.32;
  l += rgb(8.0, 44.0, 46.0) * smoothstep(0.35, 2.5, mix(h, band, 0.55)); l += rgb(20.0, 76.0, 74.0) * 0.55 * smoothstep(1.0, 4.5, fine(at).y) * smoothstep(90.0, 20.0, px);
  float a = OFF(0.32), b = OFF(step_), c = OFF(0.5 * step_), main_ = LIT(a, 1.3), rest = LIT(b, 1.0) * APART(step_, 3.0, 6.0), more = LIT(c, 0.9) * fract(near_) * APART(0.5 * step_, 4.0, 8.0);
  float glow_ = exp(-a * a / 30.0) * 0.42 + exp(-a / 11.0) * 0.12 + exp(-b * b / 12.0) * 0.12 * APART(step_, 4.0, 9.0), up = 0.55 + 0.45 * smoothstep(0.2, 1.8, h);
  return l + ${glsl(LIGHT)} * some * up * (0.62 * max(main_, max(0.44 * rest, 0.28 * more)) + 0.44 * glow_);`,
    power: [{ lay: `
  float in_ = within(p), px = uLy * uOne, l = log2(px * 6.0), i = ceil(l), big = exp2(i), q = (place.x + place.y) * 0.70710678 / big;
  // hatched on the slant; the lines stand still on the galaxy, and between them others come in as it is brought nearer
  float a = abs(fract(q + 0.5) - 0.5) * big / px, b = abs(fract(q) - 0.5) * big / px, hatch = max(clamp((0.55 - a) * uOne + 0.5, 0.0, 1.0), smoothstep(0.3, 1.0, i - l) * clamp((0.55 - b) * uOne + 0.5, 0.0, 1.0));
  float most = max(max(own.r, own.g), max(own.b, 0.004)); vec3 lit = mix(own * max(1.0, 0.88 / most), vec3(1.0), 0.12);
  float near_ = mix(0.35, 1.0, alone), edge = line(p, mix(0.6, 1.0, alone), mix(1.2, 2.3, alone)) * near_, halo = near_ * exp(-max(p, 0.0) / 11.0), out_ = near_ * (1.0 - in_) * exp(min(p, 0.0) / 6.0), amount = in_ * (0.10 + hatch * (0.24 + 0.22 * exp(-p / 60.0)) + 0.36 * halo) + 0.30 * out_;
  return vec4(lit * max(amount, edge), max(0.9 * amount, edge));` }],
    parts: `
  float in_ = within(min(p - 2.4, q)), px = uLy * uOne, most = max(max(other.r, other.g), max(other.b, 0.004)), mine = max(max(own.r, own.g), max(own.b, 0.004)); vec3 lit = mix(other * max(1.0, 0.92 / most), vec3(1.0), 0.18), base = mix(own * max(1.0, 0.88 / mine), vec3(1.0), 0.12), dark = rgb(4.0, 11.0, 16.0);
  // occupied: hatched across by the other; disputed: bars of both; a sphere: a raster of points; a neutral zone: level lines; allies: a double line round them all
  if (kind == OCCUPIED) return over(ink(lit, in_ * (0.12 + 0.30 * exp(-max(q, 0.0) / 10.0))), ink(lit, max(in_ * 0.95 * hatch(SLANT, 6.0, 1.5), line(q, 0.0, 2.2) * within(p))));
  if (kind == DISPUTED) { float b = bands(vec2(0.0, 1.0), 17.0); return over(ink(dark, 0.55 * in_), ink(mix(base, lit, b), max(in_ * mix(0.22, 0.62, b), 0.8 * line(q, 0.0, 1.2) * within(p)))); }
  if (kind == SPHERE) return over(ink(lit, in_ * (0.07 + 0.20 * exp(-max(min(p, q), 0.0) / 9.0))), ink(lit, in_ * dots(8.5, 1.15)));
  if (kind == NEUTRAL) { in_ = within(q); return over(ink(dark, 0.72 * in_), ink(rgb(222.0, 250.0, 247.0), max(0.55 * in_ * hatch(vec2(0.0, 1.0), 3.6, 1.0), 0.95 * line(q, 0.5, 1.2)))); }
  return ink(rgb(104.0, 236.0, 224.0), max(max(line(p, -1.9, 1.3), line(p, -5.0, 1.3)), 0.16 * line(p, -3.4, 8.0)));`,
  },
  between: {
    // arrows that meet on a red line; a barred line; lines apart
    war: (o) => { stroke(o, ALARM, 0.22, 11); stroke(o, ALARM, 1, 2.4); ticks(o, 19, [[-4, 9.4, 0, 4], [4, 9.4, 0, 4], [-4, -9.4, 0, -4], [4, -9.4, 0, -4]], [255, 150, 130], 1, 2); },
    closed: (o) => { stroke(o, DARK, 0.75, 6); stroke(o, PALE, 1, 1.2, [], 1.8); stroke(o, PALE, 1, 1.2, [], -1.8); ticks(o, 8, [[0, -1.8, 0, 1.8]], PALE, 1, 1.6); },
    open: (o) => { stroke(o, DARK, 0.6, 4); stroke(o, PALE, 1, 1.7, [12, 9]); }, sphere: (o) => { stroke(o, blend(bright(o.own), [255, 255, 255], 0.2), 1, 1.7, [9, 5]); },
    zone: { family: MONO, weight: 400, size: 10.5, track: 0.16, caps: true, colour: PALE, alpha: 1, halo: { colour: DARK, alpha: 0.9, width: 4 } },
    sign: (ctx, kind, w, h, k) => signIn(ctx, SIGN_LOOK, COMMAND.between, kind, w, h, k),
  },
  // (its own lines, a point of light where they meet)
  grid: { within: true, strokes: [{ width: 5, alpha: 0.08, colour: LIGHT }, { width: 1, alpha: 0.5, colour: GRID }], joint: { form: 'cross', r: 4, colour: LIGHT, alpha: 0.8 }, code: { family: MONO, weight: 400, size: 10, colour: [150, 242, 232], alpha: 0.92, halo: { colour: DARK, alpha: 0.72, width: 3 } } },
  rings: { colour: GRID, faint: 0, strong: 0, width: 1, bare: true, step: (scale, size, radius) => sectorRing(radius) / 2 ** cutsOf(scale, size, radius) },
  lanes: { colour: () => AMBER, strokes: [{ width: 9, alpha: 0.1 }, { width: 5, alpha: 0.2 }, { width: 1.9, alpha: 1 }] },
  dots: { form: 'square', r: 1.45, colour: (own) => (own ? blend(bright(own), [255, 255, 255], 0.45) : [150, 214, 212]), alpha: 0.95 },
  capital: { form: 'diamond', r: 7, dot: 1.7, line: 1.7, colour: [240, 255, 252], fill: DARK },
  places: { r: 3.8, colour: PALE }, chosen: AMBER,
  letters: {
    power: { family: RAJDHANI, weight: 700, size: 25, most: 40, track: 0.95, caps: true, colour: (own) => blend(bright(own), [255, 255, 255], 0.42), alpha: 0.98, halo: { colour: DARK, alpha: 0.72, width: 5 } },
    arm: { family: RAJDHANI, weight: 600, size: 14.5, track: 0.34, caps: true, colour: LIGHT, alpha: 0.86, halo: { colour: DARK, alpha: 0.8, width: 4 } },
    ring: { family: MONO, weight: 400, size: 10, colour: GRID, alpha: 0.9, halo: { colour: DARK, alpha: 0.8, width: 3 } },
    capital: { family: RAJDHANI, weight: 700, size: 17, track: 0.05, caps: true, colour: [255, 255, 255], alpha: 1, halo: { colour: DARK, alpha: 0.86, width: 4 } },
    place: { family: RAJDHANI, weight: 600, size: 14, colour: PALE, alpha: 0.95, halo: { colour: DARK, alpha: 0.84, width: 3.6 } },
    system: { family: RAJDHANI, weight: 600, size: 14, track: 0.02, colour: [236, 250, 248], alpha: 0.97, halo: { colour: DARK, alpha: 0.84, width: 3.6 } },
  },
};
