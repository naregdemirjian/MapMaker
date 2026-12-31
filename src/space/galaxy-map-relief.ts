// The Relief (D3045): the galaxy's 2D map as a map of a land. How dense the stars are is how high it lies: the arms are its
// ranges, the disc its lowlands, the dust its valleys, the old middle a high massif; the emptiness round it is the sea. The
// light falls from the upper left.
import { blend, CORMORANT, glsl, type MapDesign, type Rgb } from './galaxy-map-design.ts';
import type { MadeStep } from './galaxy-map-ground.ts';
import { signIn, type SignLook, stroke, ticks } from './galaxy-map-lines.ts';
import { css, laying, scaleLength, type SheetMaker, SIGNS, WITHIN } from './galaxy-map-sheet.ts';
import { knobsOf } from './galaxy-map-look.ts';

/** The land's shape, worked out once for a galaxy: how dense its stars are, as a height; how it slopes (a height by a thousand light-years); its hollows. */
export const LAND: readonly MadeStep[] = [
  // What stands in it: the arms, by their young light (its clumps held back: they are no hills), the disc, the middle.
  { n: 1024, make: `
  vec4 a = near(at), b = wide(at), c = far(at);
  float mid = smoothstep(1.0, 4.0, b.x);
  return vec4(pow(0.4 * a.y + 0.6 * b.y, 0.62), 0.0, mid, log(1.0 + min(b.x, 0.9 * c.x + 0.4)));` },
  // Which way the arms run: the way across which they change least, told by twice its angle, so that it can be smoothed.
  { n: 512, make: `
  float h = ly(260.0), x = step0(at + vec2(h, 0.0)).x - step0(at - vec2(h, 0.0)).x, y = step0(at + vec2(0.0, h)).x - step0(at - vec2(0.0, h)).x; vec2 r = at / max(length(at), 1.0);
  return vec4(vec2(x * x - y * y, 2.0 * x * y) + 0.0006 * vec2(r.x * r.x - r.y * r.y, 2.0 * r.x * r.y), x * x + y * y, 1.0);` },
  { blur: 1300 },
  // The arms smoothed along that way: ranges with a crest, not rows of lumps.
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
  // How much the outskirts are raised, so that the land goes as far as the galaxy does (thin ones would end half-way out): the disc's share at its rim.
  { n: 4, make: `
  float s = 0.0, t = 0.0; for (int i = 0; i < 72; i++) { float a = float(i) * 0.08726646; vec2 p = 0.77 * uRadius * vec2(cos(a), sin(a)); vec4 c = far(p); s += 0.29 * c.x; t += 0.20 * c.y + 0.60 * step3(p).x; }
  return vec4(clamp((0.21 * 72.0 - t) / max(s, 0.001), 1.0, 5.0));` },
  // How high it lies; the dust's valleys are cut into it.
  { n: 2048, make: `
  vec4 r = step3(at), f = fine(at), a = near(at), b = wide(at), c = far(at);
  float valley = 1.0 - exp(-0.55 * (0.45 * f.z + 0.55 * a.z)), small = pow(0.5 * f.y + 0.5 * a.y, 0.6), disc = c.x * mix(step4(at).x, 1.0, smoothstep(0.0, 1.2, c.x));
  float h = 0.29 * min(disc, 2.4) * (1.0 - 0.7 * r.z) + 0.20 * c.y + (0.60 * r.x + 0.10 * (small - r.x)) * (1.0 - 0.6 * r.z) + 0.80 * smoothstep(0.95, 1.75, r.w) + 0.50 * max(r.w - 1.5, 0.0);
  return vec4(h - 0.28 * valley * smoothstep(0.1, 0.7, h), valley, 0.0, 0.0);` },
  // And how it slopes, a height by a thousand light-years; what lies lower than all round it.
  { n: 2048, make: `
  float e = ly(64.0), h = step5(at).x, x = step5(at + vec2(e, 0.0)).x - step5(at - vec2(e, 0.0)).x, y = step5(at + vec2(0.0, e)).x - step5(at - vec2(0.0, e)).x, round_ = 0.0;
  for (int i = 0; i < 8; i++) { float t = float(i) * 0.7853982; round_ += step5(at + ly(700.0) * vec2(cos(t), sin(t))).x; }
  return vec4(h, vec2(x, y) * 1000.0 / 128.0, round_ / 8.0 - h);` },
];

/** The land's colours by how high it lies over the shore: from where to where each comes in. */
const TINTS: ReadonlyArray<readonly [number, number, Rgb]> = [[0, 0, [134, 165, 138]], [0, 0.18, [164, 186, 146]], [0.14, 0.4, [205, 209, 161]], [0.36, 0.66, [228, 209, 160]], [0.62, 1.0, [207, 173, 128]], [0.98, 1.36, [226, 207, 186]], [1.3, 1.72, [253, 251, 247]]];

const DEEP: Rgb = [27, 49, 70], IVORY: Rgb = [250, 244, 226], FRONT: Rgb = [164, 20, 14], DARK: Rgb = [46, 34, 24];
/** Its frame: a narrow margin of deep sea with a fine double line, the title, what its heights mean, the scale. */
const sheet: SheetMaker = (ctx, _, said, box) => {
  const { x, y, w, h, size: k } = box, on = laying(ctx, box, CORMORANT, 15), { f, font, spaced, wide, short } = on, room = f + (WITHIN + 5) * k, pad = 14 * k, foot = y + h - room;
  on.parts.push(() => { ctx.fillStyle = css(DEEP); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.rect(x + f, y + f, w - 2 * f, h - 2 * f); ctx.fill('evenodd'); for (const [o, a, width] of [[f, 0.9, 1.3], [f - 5 * k, 0.45, 0.8]]) { ctx.strokeStyle = css(IVORY, a); ctx.lineWidth = width * k; ctx.strokeRect(x + o, y + o, w - 2 * o, h - 2 * o); } });
  const plate = (l: number, t: number, bw: number, bh: number, within: () => void): void => on.put(l, t, bw, bh, () => { ctx.fillStyle = css(DEEP, 0.86); ctx.fillRect(l, t, bw, bh); ctx.strokeStyle = css(IVORY, 0.38); ctx.lineWidth = 0.9 * k; ctx.strokeRect(l, t, bw, bh); ctx.fillStyle = css(IVORY); within(); });
  if (said.title && w >= 520 * k) {
    const big = font(700, 22), small = font(600, 14.5, true), most = 0.4 * w - 2 * pad, title = short(said.title.toUpperCase(), big, most, 3), under = said.under ? short(said.under, small, most) : '', bw = Math.max(wide(title, big, 3) - 3 * k, under ? wide(under, small) : 0) + 2 * pad, bh = (under ? 60 : 40) * k, l = x + w - room - bw, t = y + room;
    plate(l, t, bw, bh, () => { ctx.textAlign = 'left'; ctx.font = big; spaced(3); ctx.fillText(title, l + pad, t + (under ? 22 : 21) * k); spaced(0); ctx.font = small; ctx.fillText(under, l + pad, t + 43 * k); });
  }
  const words = font(600, 14, true);
  if ((said.has !== null || said.signs?.length) && w >= 700 * k && h >= 420 * k) {
    const heights = said.has !== null, dust = heights && (!said.has || said.has.includes('dust')), long = 190 * k, signs = said.signs ?? [], row = 20 * k, land = heights ? (dust ? 64 : 46) * k : 8 * k, bw = long + 2 * pad, bh = land + (signs.length ? signs.length * row + 6 * k : 0), l = x + room, t = foot - (box.free?.left ?? 0) - bh, top = TINTS[TINTS.length - 1][1];
    plate(l, t, bw, bh, () => {
      ctx.font = words; ctx.textAlign = 'left'; signs.forEach((q, i) => { const at = t + land + (i + 0.5) * row; ctx.save(); ctx.translate(l + pad, at - 5.5 * k); signIn(ctx, SIGN_LOOK, RELIEF.between, q, 30 * k, 11 * k, k); ctx.restore(); ctx.fillStyle = css(IVORY); ctx.fillText(SIGNS[q], l + pad + 40 * k, at); }); if (!heights) return;
      ctx.fillText('Few stars', l + pad, t + 15 * k); ctx.textAlign = 'right'; ctx.fillText('Many', l + pad + long, t + 15 * k); if (dust) { ctx.textAlign = 'left'; ctx.fillText('Dust lies in the valleys', l + pad, t + 50 * k); }
      const g = ctx.createLinearGradient(l + pad, 0, l + pad + long, 0); for (const [, to, c] of TINTS) g.addColorStop(to / top, css(c)); ctx.fillStyle = g; ctx.fillRect(l + pad, t + 26 * k, long, 9 * k); ctx.strokeStyle = css(IVORY, 0.7); ctx.lineWidth = 0.8 * k; ctx.strokeRect(l + pad, t + 26 * k, long, 9 * k);
    });
  }
  const ly = scaleLength(box.scale, Math.min(260 * k, 0.2 * w));
  if (ly && w >= 520 * k) {
    const len = ly * box.scale, text = `${ly.toLocaleString('en-GB')} light-year${ly === 1 ? '' : 's'}`, bw = Math.max(len, wide(text, words)) + 2 * pad, bh = 44 * k, l = x + w - room - (box.free?.right ?? 0) - bw, t = foot - bh, from = l + (bw - len) / 2;
    plate(l, t, bw, bh, () => { ctx.font = words; ctx.textAlign = 'center'; ctx.fillText(text, l + bw / 2, t + 15 * k); for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? css(IVORY) : css(DEEP); ctx.fillRect(from + (i * len) / 4, t + 27 * k, len / 4, 5.5 * k); } ctx.strokeStyle = css(IVORY); ctx.lineWidth = 0.9 * k; ctx.strokeRect(from, t + 27 * k, len, 5.5 * k); });
  }
  return on.done();
};

const SIGN_LOOK: SignLook = { own: [196, 168, 122], other: [104, 62, 44], ground: 0.9, rim: { colour: [250, 244, 226], width: 1 }, lines: [4.6, 1.5, 0.95], stripes: [8, 0.75], dots: [5.6, 0.95, 1], sphere: 0.45, zone: { colour: IVORY, alpha: 0.9, mark: DARK }, allied: { colour: [255, 252, 240], width: 2.4 }, land: [206, 180, 134], level: 'occupied' };
export const RELIEF: MapDesign = {
  id: 'relief', name: 'Relief', hint: 'The stars as a land: arms as mountain ranges, the emptiness as the sea.', knobs: knobsOf({ systems: 1, soon: 2 }), paper: true, sky: [31, 56, 79],
  ground: {
    made: LAND, reach: { in: 16, parts: 24 },
    galaxy: `
  vec4 m = made(at), c = far(at); float h = m.x, g = slope(h), shore = 0.22, v = h - shore, close = smoothstep(46.0, 14.0, px); vec2 tilt = m.yz;
  // (close in the dust's finest threads cut in too)
  if (close > 0.0) { float e = max(ly(26.0), 0.8 * px); vec4 k = vec4(fine(at + vec2(e, 0.0)).z, fine(at - vec2(e, 0.0)).z, fine(at + vec2(0.0, e)).z, fine(at - vec2(0.0, e)).z); k = 1.0 - exp(-0.6 * k); tilt -= close * 0.075 * smoothstep(0.0, 0.5, v) * vec2(k.x - k.y, k.z - k.w) * ly(1000.0) / (2.0 * e); }
  // the land's colours, from its lowlands to its tops
  vec3 l = ${glsl(TINTS[0][2])}; ${TINTS.slice(1).map(([from, to, c]) => `l = mix(l, ${glsl(c)}, smoothstep(${from.toFixed(2)}, ${to.toFixed(2)}, v));`).join(' ')}
  // the light, from the sheet's upper left however the map is turned; the ranges steeper with the whole galaxy in sight, as on a map of the world
  vec3 n = normalize(vec3(-tilt * mix(1.5, 2.7, smoothstep(36.0, 105.0, px)), 1.0)), sun = vec3(vec2(-uSheet.x - uSheet.y, uSheet.x - uSheet.y) * 0.5, 0.7071); float s = dot(n, sun) / 0.7071 - 1.0;
  l = mix(l, rgb(255.0, 249.0, 228.0), 0.72 * clamp(1.5 * s, 0.0, 1.0)); l *= mix(vec3(1.0), rgb(98.0, 102.0, 132.0), 0.85 * (1.0 - exp(-1.9 * max(-s, 0.0))));
  l *= 1.0 - 0.30 * clamp(2.0 * m.w, 0.0, 1.0);
  // fine lines of equal height, a darker one at every fourth; none where they would crowd
  float q = v / 0.09, gq = max(g / 0.09, 1e-6), near_ = abs(fract(q - 0.5) - 0.5) / gq, main_ = step(abs(floor(q + 0.5) - 4.0 * floor((q + 0.5) / 4.0)), 0.5), open_ = smoothstep(4.0, 9.0, 1.0 / (gq * uOne));
  l = mix(l, l * rgb(150.0, 116.0, 92.0), (0.26 + 0.24 * main_) * open_ * clamp(0.45 * uOne + 0.5 - near_, 0.0, 1.0));
  // the sea, deeper outwards, in steps
  float deep = -log(max(c.x + 0.8 * c.y, 0.0008)), gd = slope(deep); vec3 w = rgb(116.0, 157.0, 170.0);
  w = mix(w, rgb(91.0, 134.0, 154.0), past(deep, 1.55, gd)); w = mix(w, rgb(69.0, 111.0, 136.0), past(deep, 2.15, gd)); w = mix(w, rgb(51.0, 89.0, 115.0), past(deep, 2.85, gd)); w = mix(w, rgb(39.0, 70.0, 95.0), past(deep, 3.7, gd)); w = mix(w, rgb(31.0, 56.0, 79.0), past(deep, 4.8, gd));
  w += rgb(26.0, 30.0, 30.0) * max(max(line(deep, 1.55, gd, 0.8), line(deep, 2.15, gd, 0.8)), max(line(deep, 2.85, gd, 0.8), max(line(deep, 3.7, gd, 0.8), line(deep, 4.8, gd, 0.8))));
  l = mix(w, l, past(h, shore, g)); return mix(l, rgb(36.0, 52.0, 66.0), 0.85 * line(h, shore, g, 1.2));`,
    power: [{ times: true, lay: `
  float in_ = within(p), band = in_ * (1.0 - smoothstep(6.0, 15.0, p)) * mix(0.3, 1.0, alone); vec3 m = mix(vec3(1.0), 0.72 * own + 0.28, 0.85 * band); return vec4(m * in_, in_);` }, { only: 3, lay: `
  float edge = line(p, mix(0.5, 0.9, alone), mix(1.0, 1.9, alone)) * mix(0.55, 1.0, alone); return vec4(own * 0.42 * edge, edge);` }],
    parts: `
  float in_ = within(min(p - 2.6, q)), rim = min(p, q); vec3 dark = other * 0.46, ivory = rgb(250.0, 244.0, 226.0);
  // occupied: level lines and a ribbon along the line it is held to; disputed: a ribbon and stripes of both colours; a sphere: a dotted ribbon; a neutral zone: a pale strip, dotted; allies: a cased pale line round them all
  if (kind == OCCUPIED) return over(ink(mix(other, vec3(1.0), 0.15), in_ * (0.16 + 0.40 * (1.0 - smoothstep(5.0, 13.0, q)))), ink(dark, max(0.88 * in_ * hatch(vec2(0.0, 1.0), 6.5, 1.8), line(q, 0.0, 2.0) * within(p))));
  if (kind == DISPUTED) { float b = bands(OTHER_SLANT, 21.0); return over(ink(mix(mix(own, ivory, 0.25), other, b), in_ * (0.46 + 0.30 * (1.0 - smoothstep(6.0, 15.0, rim)))), ink(mix(own, other, 0.5) * 0.45, 0.8 * line(q, 0.0, 1.1) * within(p))); }
  if (kind == SPHERE) return over(ink(mix(other, ivory, 0.25), in_ * (0.17 + 0.20 * (1.0 - smoothstep(8.0, 22.0, rim)))), ink(dark, 0.9 * in_ * dots(9.0, 1.2)));
  if (kind == NEUTRAL) { in_ = within(q); return over(ink(ivory, 0.66 * in_), ink(rgb(70.0, 54.0, 40.0), max(0.9 * in_ * dots(6.0, 0.95), line(q, 0.4, 1.1)))); }
  return over(ink(rgb(46.0, 34.0, 24.0), line(p, -2.6, 4.6)), ink(ivory, line(p, -2.6, 2.2)));`,
  },
  between: {
    // a front as a line of trenches, short strokes to both sides; a border closed by crosses, as old sheets mark it; an open one in dashes and points
    war: (o) => { stroke(o, IVORY, 0.8, 6); stroke(o, FRONT, 1, 3); ticks(o, 9.5, [[-2.2, 0, -2.2, 6.6], [2.2, 0, 2.2, -6.6]], FRONT, 1, 1.9); },
    closed: (o) => { stroke(o, IVORY, 0.75, 4.8); stroke(o, DARK, 1, 1.5); ticks(o, 13, [[0, -4.6, 0, 4.6], [-3.4, 0, 3.4, 0]], DARK, 1, 2.6); },
    open: (o) => { stroke(o, IVORY, 0.7, 3.8); stroke(o, DARK, 1, 1.7, [8, 4, 1.8, 4]); }, sphere: (o) => { stroke(o, blend(o.own, [0, 0, 0], 0.5), 1, 1.8, [7, 4]); },
    zone: { family: CORMORANT, weight: 700, italic: true, size: 16, track: 0.1, colour: DARK, alpha: 1, halo: { colour: IVORY, alpha: 0.95, width: 3.8 } },
    sign: (ctx, kind, w, h, k) => signIn(ctx, SIGN_LOOK, RELIEF.between, kind, w, h, k),
  },
  rings: { colour: [255, 255, 250], faint: 0.16, strong: 0.36, width: 0.9, spokes: 0.22 },
  // (cut into the land: its shadow on the side the light comes from, its light beside it)
  grid: { strokes: [{ width: 1.2, alpha: 0.5, colour: [24, 34, 44], by: -0.6 }, { width: 1.1, alpha: 0.78, colour: IVORY, by: 0.5 }], code: { family: CORMORANT, weight: 700, italic: true, size: 15, colour: [255, 251, 238], alpha: 1, halo: { colour: [34, 48, 60], alpha: 0.72, width: 3.4 } } },
  lanes: { colour: (own) => (own ? blend(own, [150, 30, 22], 0.6) : [168, 38, 28]), strokes: [{ width: 4.2, alpha: 0.85, colour: [255, 250, 238] }, { width: 1.9, alpha: 1 }] },
  dots: { r: 1.35, colour: () => [34, 30, 26], alpha: 1, edge: { colour: [255, 251, 240], alpha: 0.55 } },
  capital: { form: 'ring', r: 5.6, dot: 2.2, line: 1.7, colour: [140, 28, 20], fill: [255, 251, 242] },
  places: { r: 3.7, colour: [52, 44, 36] }, chosen: [186, 34, 24],
  letters: {
    power: { family: CORMORANT, weight: 700, size: 26, most: 42, track: 0.9, caps: true, colour: (own) => blend(own, [26, 20, 16], 0.68), alpha: 0.96, halo: { colour: [255, 250, 236], alpha: 0.55, width: 4 } },
    arm: { family: CORMORANT, weight: 600, italic: true, size: 16, track: 0.2, colour: [62, 48, 34], alpha: 0.95, halo: { colour: [255, 250, 236], alpha: 0.55, width: 3 } },
    ring: { family: CORMORANT, weight: 600, italic: true, size: 14, colour: [40, 36, 32], alpha: 1, halo: { colour: [255, 250, 238], alpha: 0.82, width: 3.2 } },
    far: { from: 0.88, family: CORMORANT, weight: 600, italic: true, size: 14, colour: [228, 238, 240], alpha: 0.95, halo: { colour: [38, 72, 98], alpha: 0.55, width: 3 } },
    capital: { family: CORMORANT, weight: 700, size: 18, colour: [28, 20, 14], alpha: 1, halo: { colour: [255, 251, 240], alpha: 0.85, width: 3.6 } },
    place: { family: CORMORANT, weight: 600, italic: true, size: 14.5, colour: [44, 36, 28], alpha: 1, halo: { colour: [255, 251, 240], alpha: 0.8, width: 3.2 } },
    system: { family: CORMORANT, weight: 600, size: 14.5, colour: [26, 20, 14], alpha: 1, halo: { colour: [255, 251, 240], alpha: 0.82, width: 3.2 } },
  },
  sheet,
};
