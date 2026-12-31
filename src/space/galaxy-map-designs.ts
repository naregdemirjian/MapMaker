// The designs of a galaxy's 2D map (D3041, D3045): each one entry of the table at the end. What a design says:
// galaxy-map-design.ts. Those of a file of their own: Relief (galaxy-map-relief.ts), Antique chart
// (galaxy-map-antique.ts), Command table (galaxy-map-command.ts), Route diagram
// (galaxy-map-route.ts), Schematic (galaxy-map-schematic.ts).
import { ANTIQUE } from './galaxy-map-antique.ts';
import { COMMAND } from './galaxy-map-command.ts';
import { blend, glsl, INTER, type MapDesign, RAJDHANI, type Rgb, WHITE } from './galaxy-map-design.ts';
import { marks, signIn, type SignLook, stroke, ticks } from './galaxy-map-lines.ts';
import { RELIEF } from './galaxy-map-relief.ts';
import { ROUTE } from './galaxy-map-route.ts';
import { SCHEMATIC } from './galaxy-map-schematic.ts';
import { atlasSheet } from './galaxy-map-sheet.ts';
import { knobsOf } from './galaxy-map-look.ts';

// ---- Luminous

const LUMINOUS: MapDesign = {
  id: 'luminous', name: 'Luminous', hint: 'Calm light: deep blue, pale blue and a golden middle.', knobs: knobsOf({ systems: 1, soon: 2 }), sky: [5, 8, 17],
  ground: {
    reach: { in: 190, parts: 48, line: 9 },
    galaxy: `
  vec4 f = fine(at), a = near(at), b = wide(at), c = far(at);
  // (close in the finer layers count for more, and the brightest stretches hold back, so that what is written there can be read)
  float mid = smoothstep(0.9, 5.5, b.x), close = smoothstep(64.0, 11.0, px);
  // the disc's own calm light, its arms, their brightest stretches
  float disc = 1.0 - exp(-0.62 * (0.5 * min(c.x, 2.5) * (1.0 - 0.8 * mid) + 0.6 * c.y));
  float y = mix(0.12, 0.42, close) * f.y + mix(0.46, 0.40, close) * a.y + mix(0.42, 0.18, close) * b.y, arms = y * y / (0.40 + y), top = smoothstep(0.9, 4.6, mix(0.25, 0.55, close) * f.y + mix(0.75, 0.45, close) * a.y);
  vec3 l = rgb(6.0, 9.0, 20.0) + rgb(10.0, 17.0, 40.0) * (1.0 - exp(-2.0 * (c.x + c.y)));
  l += rgb(24.0, 46.0, 96.0) * disc * 1.15 * (1.0 - 0.6 * mid);
  l += mix(rgb(52.0, 112.0, 196.0), rgb(104.0, 178.0, 230.0), smoothstep(0.3, 2.0, arms)) * min(arms, mix(2.6, 1.9, close)) * mix(0.47, 0.36, close) * (1.0 - 0.85 * mid);
  l += rgb(150.0, 205.0, 240.0) * top * mix(0.42, 0.12, close) * (1.0 - mid);
  // the old middle: gold, paler where it is densest
  l += mix(rgb(222.0, 142.0, 66.0), rgb(255.0, 226.0, 178.0), smoothstep(1.6, 4.1, log(1.0 + b.x))) * mid * (0.35 + 0.30 * log(1.0 + b.x));
  // dust: calm lanes, deep blue in the disc, brown before the middle
  float k = mix(0.22, 0.72, close) * f.z + mix(0.78, 0.28, close) * a.z, shade = (1.0 - exp(-0.60 * k)) * smoothstep(0.04, 0.4, disc + mid);
  l = mix(l, l * mix(rgb(52.0, 70.0, 112.0), rgb(142.0, 90.0, 56.0), mid), shade);
  // glowing clouds
  l += rgb(255.0, 84.0, 146.0) * (1.0 - exp(-0.9 * mix(a.w, 0.5 * f.w + 0.5 * a.w, close))) * mix(0.26, 0.30, close);
  return 1.04 * (1.0 - exp(-l * 1.3));`,
    power: [{ lay: `
  float in_ = within(p), q = max(p, 0.0), near_ = mix(0.35, 1.0, alone), edge = line(p, 0.6, mix(0.8, 1.3, alone)) * near_;
  vec3 lit = mix(own, vec3(1.0), 0.42), light = own * in_ * (0.05 + near_ * (0.20 * exp(-q / 9.0) + 0.16 * exp(-q / 42.0))) + own * 0.62 * near_ * exp(-p * p / 15.0);
  // (the glow lies over what is beneath as far as it is strong: beside a bright middle it stays the power's own colour)
  return vec4(light * (1.0 - edge) + lit * edge, max(max(0.06 * in_, 0.85 * max(max(light.r, light.g), light.b)), edge));` }],
    parts: `
  float in_ = within(min(p - 1.6, q)); vec3 lit = mix(other, vec3(1.0), 0.40);
  // occupied: rays of the other's light, and the line they hold it up to; disputed: both lights in broad stripes; a sphere: a breath of light and fine points
  if (kind == OCCUPIED) { float hold = line(q, 0.0, 1.4) * within(p); return over(ink(mix(other, vec3(1.0), 0.15), in_ * max(0.07, max(0.72 * hatch(SLANT, 9.0, 1.4), 0.17 * hatch(SLANT, 9.0, 5.0)))) + ink(other, 0.30 * exp(-q * q / 20.0) * within(p)) * vec4(1.0, 1.0, 1.0, 0.4), ink(lit, 0.95 * hold)); }
  if (kind == DISPUTED) { float b = bands(OTHER_SLANT, 20.0); return over(ink(mix(own, other, b), in_ * mix(0.20, 0.50, b)), ink(mix(lit, vec3(1.0), 0.3), 0.55 * line(q, 0.0, 1.1) * within(p))); }
  if (kind == SPHERE) return over(ink(other, in_ * (0.11 + 0.22 * exp(-max(min(p, q), 0.0) / 10.0))), ink(lit, in_ * 0.85 * dots(10.0, 1.15)));
  if (kind == NEUTRAL) { in_ = within(q); return over(ink(rgb(158.0, 172.0, 198.0), in_ * 0.26), ink(rgb(222.0, 230.0, 244.0), max(in_ * 0.34 * hatch(vec2(1.0, 0.0), 5.0, 1.0), 0.6 * line(q, 0.3, 1.0)))); }
  return over(ink(rgb(255.0, 214.0, 132.0), 0.34 * exp(-(p + 1.6) * (p + 1.6) / 16.0)) * vec4(1.0, 1.0, 1.0, 0.5), ink(rgb(255.0, 233.0, 184.0), line(p, -1.6, 2.1)));`,
  },
  between: {
    // a line of fire with sparks; a wall of light; a row of points
    war: (o) => { stroke(o, [255, 60, 24], 0.12, 24); stroke(o, [255, 70, 28], 0.3, 13); stroke(o, [255, 104, 44], 0.75, 6); stroke(o, [255, 232, 200], 1, 2.4); marks(o, 24, [[[-8, 0], [-1.5, 1.5], [0, 8], [1.5, 1.5], [8, 0], [1.5, -1.5], [0, -8], [-1.5, -1.5]]], [255, 240, 214]); },
    closed: (o) => { stroke(o, [190, 214, 255], 0.2, 8); stroke(o, [236, 243, 255], 1, 2.4); ticks(o, 11, [[0, -4.4, 0, 4.4]], [236, 243, 255], 1, 1.4); },
    open: (o) => { stroke(o, [236, 243, 255], 0.95, 1.6, [2.4, 6.4]); }, sphere: (o) => { stroke(o, blend(o.own, WHITE, 0.45), 0.95, 1.5, [6, 4]); },
    zone: { family: RAJDHANI, weight: 600, size: 12.5, track: 0.24, caps: true, colour: [232, 238, 250], alpha: 0.95, halo: { colour: [4, 8, 18], alpha: 0.6, width: 3 } },
  },
  rings: { colour: [150, 180, 230], faint: 0.13, strong: 0.27, width: 1 },
  // (threads of light, a spark where they meet)
  grid: { strokes: [{ width: 6, alpha: 0.07, colour: [130, 176, 255] }, { width: 1.1, alpha: 0.46, colour: [150, 184, 236] }], joint: { form: 'dot', r: 1.7, colour: [206, 224, 255], alpha: 0.85 }, code: { family: RAJDHANI, weight: 600, size: 12.5, colour: [166, 194, 238], alpha: 0.85, halo: { colour: [4, 8, 18], alpha: 0.5, width: 3 } } },
  lanes: { colour: (own) => (own ? blend([255, 226, 170], blend(own, WHITE, 0.45), 0.35) : [255, 226, 170]), strokes: [{ width: 7, alpha: 0.1 }, { width: 3.4, alpha: 0.24 }, { width: 1.5, alpha: 0.95 }] },
  dots: { r: 1.15, colour: (own) => (own ? blend(own, WHITE, 0.78) : [226, 236, 255]), alpha: 0.95, glow: 0.2 },
  capital: { form: 'ring', r: 6.5, dot: 2.9, line: 1.4, colour: [246, 250, 255], fill: null, glow: 0.3 },
  places: { r: 3.8, colour: [196, 214, 244] }, chosen: [255, 233, 166],
  letters: {
    power: { family: RAJDHANI, weight: 600, size: 24, most: 40, track: 1.05, caps: true, colour: (own) => blend(own, WHITE, 0.66), alpha: 0.94, halo: { colour: [4, 8, 18], alpha: 0.4, width: 4 } },
    arm: { family: RAJDHANI, weight: 600, size: 13, track: 0.34, caps: true, colour: [170, 196, 235], alpha: 0.72, halo: { colour: [4, 8, 18], alpha: 0.45, width: 3 } },
    ring: { family: RAJDHANI, weight: 600, size: 11.5, track: 0.04, colour: [158, 186, 232], alpha: 0.75, halo: { colour: [4, 8, 18], alpha: 0.55, width: 3 } },
    capital: { family: RAJDHANI, weight: 700, size: 16.5, colour: [252, 253, 255], alpha: 1, halo: { colour: [4, 8, 18], alpha: 0.72, width: 3.6 } },
    place: { family: INTER, weight: 400, size: 11, colour: [196, 214, 244], alpha: 0.95, halo: { colour: [4, 8, 18], alpha: 0.72, width: 3 } },
    system: { family: INTER, weight: 400, size: 11, colour: [232, 240, 255], alpha: 0.96, halo: { colour: [4, 8, 18], alpha: 0.72, width: 3 } },
  },
};

// ---- Atlas

const TINTS: readonly Rgb[] = [[233, 237, 237], [216, 226, 233], [196, 211, 226], [172, 193, 216], [147, 172, 203], [122, 149, 187]];
const FRONT: Rgb = [186, 28, 34];
const ATLAS_SIGNS: SignLook = { own: [150, 176, 206], other: [72, 84, 108], ground: 0.6, rim: { colour: [70, 84, 108], width: 1.2 }, lines: [4.6, 1.5, 0.95], stripes: [7, 0.62], dots: [5.4, 0.9, 1], sphere: 0.26, zone: { colour: [250, 248, 242], alpha: 1, mark: [62, 70, 88] }, allied: { colour: [30, 34, 44], width: 2 } };
const ATLAS: MapDesign = {
  id: 'atlas', name: 'Atlas', hint: 'Paper, flat tints by how dense the stars are, a frame and a key.', knobs: knobsOf({ systems: 1, soon: 2 }), paper: true, sky: [246, 243, 235],
  ground: {
    reach: { in: 12, parts: 4 },
    galaxy: `
  vec4 a = near(at), b = wide(at), c = far(at);
  float close = smoothstep(60.0, 12.0, px), mid = smoothstep(1.0, 4.0, b.x);
  // how dense the stars are: the arms by their young light, the disc by its old
  float s = pow(mix(0.20, 0.36, close) * a.y + mix(0.58, 0.44, close) * b.y + 0.42 * min(c.x, 3.0) * (1.0 - 0.5 * mid) + 0.12 * c.y, 0.72), g = slope(s);
  vec3 l = rgb(246.0, 243.0, 235.0), ink = rgb(88.0, 110.0, 140.0);
  ${[0.14, 0.38, 0.66, 0.94, 1.24, 1.62].map((v, i) => `l = mix(l, ${glsl(TINTS[i])}, past(s, ${v.toFixed(2)}, g));`).join('\n  ')}
  // (the middle's alone: a bright cloud of old stars out in the disc is no middle)
  float w = log(1.0 + min(b.x, 0.85 * c.x)), gw = slope(w);
  float t = max(max(max(line(s, 0.14, g, 0.9), line(s, 0.38, g, 0.9)), max(line(s, 0.66, g, 0.9), line(s, 0.94, g, 0.9))), max(line(s, 1.24, g, 0.9), line(s, 1.62, g, 0.9)));
  l = mix(l, ink, 0.42 * t);
  // dust: two soft browns
  float d = mix(0.45, 0.68, close) * a.z + mix(0.55, 0.32, close) * b.z, gd = slope(d);
  l = mix(l, rgb(206.0, 190.0, 168.0), 0.42 * past(d, 1.0, gd));
  l = mix(l, rgb(176.0, 154.0, 130.0), 0.34 * past(d, 2.0, gd));
  // the old middle
  vec3 warm = mix(rgb(238.0, 217.0, 168.0), rgb(249.0, 237.0, 204.0), past(w, 2.25, gw));
  warm = mix(warm, rgb(214.0, 184.0, 138.0), 0.55 * past(d, 1.0, gd)); warm = mix(warm, rgb(190.0, 156.0, 112.0), 0.42 * past(d, 2.0, gd));
  l = mix(l, warm, past(w, 1.45, gw));
  l = mix(l, rgb(150.0, 116.0, 62.0), 0.55 * max(line(w, 1.45, gw, 0.9), 0.6 * line(w, 2.25, gw, 0.9)));
  return l;`,
    power: [{ times: true, lay: `
  float in_ = within(p), band = in_ * (1.0 - smoothstep(9.0, 11.0, p)) * mix(0.25, 1.0, alone);
  vec3 m = mix(vec3(1.0), 0.5 * own + 0.5, 0.62) * mix(vec3(1.0), 0.6 * own + 0.4, 0.42 * band);
  return vec4(m * in_, in_);` }, { only: 3, lay: `
  float edge = line(p, mix(0.5, 0.8, alone), mix(0.9, 1.7, alone)) * mix(0.55, 1.0, alone); return vec4(own * 0.55 * edge, edge);` }],
    parts: `
  float in_ = within(min(p - 2.4, q)); vec3 paper = rgb(250.0, 248.0, 242.0), dark = other * 0.58;
  // occupied: lines in the other's ink; disputed: stripes of both tints; a sphere: a pale tint with dots; a neutral zone: dots on bare paper; allies: one more line round them all
  if (kind == OCCUPIED) return over(ink(mix(other, vec3(1.0), 0.45), 0.34 * in_), ink(dark, max(in_ * 0.92 * hatch(SLANT, 7.5, 1.9), line(q, 0.0, 1.7) * within(p))));
  if (kind == DISPUTED) { float b = bands(OTHER_SLANT, 18.0); return over(ink(mix(mix(own, vec3(1.0), 0.45), mix(other, vec3(1.0), 0.2), b), in_ * 0.72), ink(mix(own, other, 0.5) * 0.5, 0.8 * line(q, 0.0, 0.9) * within(p))); }
  if (kind == SPHERE) return over(ink(mix(other, vec3(1.0), 0.3), 0.20 * in_), ink(dark, 0.85 * in_ * dots(8.5, 1.05)));
  if (kind == NEUTRAL) { in_ = within(q); return over(ink(paper, 0.80 * in_), ink(rgb(62.0, 70.0, 88.0), max(0.9 * in_ * dots(5.5, 0.85), line(q, 0.4, 0.9)))); }
  return over(ink(paper, 0.9 * line(p, -0.9, 1.2)), ink(rgb(30.0, 34.0, 44.0), line(p, -2.5, 2.2)));`,
  },
  between: {
    // a front with teeth to both sides; a line with bars across it; short dashes
    war: (o) => { stroke(o, [250, 248, 242], 0.85, 5.4); stroke(o, FRONT, 1, 2.8); marks(o, 21, [[[-8.2, 0.6], [-0.8, 0.6], [-4.5, 6.8]], [[8.2, -0.6], [0.8, -0.6], [4.5, -6.8]]], FRONT); },
    closed: (o) => { stroke(o, [250, 248, 242], 0.8, 4.6); stroke(o, [30, 34, 44], 1, 2.2); ticks(o, 9, [[0, -4.2, 0, 4.2]], [30, 34, 44], 1, 1.5); },
    open: (o) => { stroke(o, [250, 248, 242], 0.7, 3.4); stroke(o, [30, 34, 44], 1, 1.5, [4, 5.5]); }, sphere: (o) => { stroke(o, blend(o.own, [0, 0, 0], 0.42), 1, 1.5, [5.5, 3.6]); },
    zone: { family: INTER, weight: 600, size: 10.5, track: 0.2, caps: true, colour: [44, 52, 68], alpha: 1, halo: { colour: [250, 248, 242], alpha: 0.95, width: 3.6 } },
    sign: (ctx, kind, w, h, k) => signIn(ctx, ATLAS_SIGNS, ATLAS.between, kind, w, h, k),
  },
  rings: { colour: [60, 70, 86], faint: 0.2, strong: 0.5, width: 0.9, spokes: 0.42 },
  // (a printer's hairline, its paper left a little open beside it)
  grid: { strokes: [{ width: 2.8, alpha: 0.4, colour: [250, 248, 242] }, { width: 0.9, alpha: 0.62, colour: [52, 62, 82] }], code: { family: INTER, weight: 600, size: 10, colour: [52, 62, 82], alpha: 0.95, halo: { colour: [250, 248, 242], alpha: 0.85, width: 3 } } },
  lanes: { colour: (own) => (own ? blend(own, [18, 26, 44], 0.5) : [32, 70, 146]), strokes: [{ width: 4, alpha: 0.6, colour: [250, 248, 242] }, { width: 1.7, alpha: 1 }] },
  dots: { r: 1.35, colour: () => [30, 32, 38], alpha: 1, edge: { colour: [250, 248, 242], alpha: 0.55 } },
  capital: { form: 'square', r: 5, dot: 2.1, line: 1.3, colour: [24, 27, 34], fill: [252, 251, 247] },
  places: { r: 3.6, colour: [58, 66, 82] }, chosen: [196, 60, 40],
  letters: {
    power: { family: INTER, weight: 600, size: 21, most: 36, track: 1, caps: true, colour: (own) => blend(own, [22, 24, 32], 0.52), alpha: 0.95, halo: { colour: (own) => blend(own, [252, 250, 245], 0.82), alpha: 0.62, width: 4 } },
    arm: { family: INTER, weight: 400, italic: true, size: 12, track: 0.3, caps: true, colour: [62, 80, 108], alpha: 0.95, halo: { colour: [246, 244, 238], alpha: 0.7, width: 3 } },
    ring: { family: INTER, weight: 400, size: 10, colour: [70, 80, 98], alpha: 1, halo: { colour: [246, 244, 238], alpha: 0.8, width: 3 } },
    capital: { family: INTER, weight: 700, size: 13.5, colour: [20, 22, 28], alpha: 1, halo: { colour: [250, 248, 242], alpha: 0.9, width: 3.6 } },
    place: { family: INTER, weight: 400, italic: true, size: 11, colour: [48, 56, 72], alpha: 1, halo: { colour: [250, 248, 242], alpha: 0.88, width: 3.2 } },
    system: { family: INTER, weight: 400, size: 11, colour: [26, 28, 34], alpha: 1, halo: { colour: [250, 248, 242], alpha: 0.88, width: 3.2 } },
  },
  sheet: atlasSheet({
    ink: [44, 52, 68], paper: [250, 248, 242], family: INTER, swatch: (own) => ({ fill: blend(WHITE, own, 0.42), line: blend(own, [0, 0, 0], 0.42) }),
    tints: [{ name: 'Few stars to many', of: TINTS }, { name: 'Old stars of the middle', of: [[238, 217, 168], [249, 237, 204]], needs: 'old' }, { name: 'Dust', of: [[206, 190, 168], [176, 154, 130]], needs: 'dust' }],
  }),
};

// ---- Photograph

const PHOTOGRAPH: MapDesign = {
  id: 'photograph', name: 'Photograph', hint: 'The galaxy itself, seen from straight above.', knobs: knobsOf({ systems: 1, soon: 2 }), sky: [2, 3, 7], own: true,
  ground: {
    reach: { in: 70, parts: 4 },
    // (as the 3D view lays the same picture: light over the sky's colour)
    galaxy: 'vec3 l = face(at), s = mix(12.92 * l, 1.055 * pow(max(l, vec3(1e-6)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, l)); return 1.0 - (1.0 - s) * (1.0 - uSky);',
    power: [{ lay: `
  float in_ = within(p), q = max(p, 0.0), near_ = mix(0.35, 1.0, alone), edge = line(p, 0.6, mix(0.8, 1.2, alone)) * near_;
  vec3 lit = mix(own, vec3(1.0), 0.5), l = (own * (0.12 * in_ + near_ * (0.22 * in_ * exp(-q / 14.0) + 0.42 * exp(-p * p / 26.0)))) * (1.0 - edge) + lit * edge;
  // (never lighter than it is opaque: it lies over the galaxy's own picture)
  return vec4(l, max(max(max(l.r, l.g), l.b), 0.12 * in_));` }],
    parts: `
  float in_ = within(min(p - 1.8, q)); vec3 lit = mix(other, vec3(1.0), 0.30), black = vec3(0.0);
  // all crisp and lit, on a thin shade, so that it is read over the brightest arm
  if (kind == OCCUPIED) return over(ink(black, 0.30 * in_), ink(lit, max(in_ * 0.95 * hatch(SLANT, 10.0, 2.0), line(q, 0.0, 1.8) * within(p))));
  if (kind == DISPUTED) { float b = bands(OTHER_SLANT, 24.0); return over(ink(mix(own, other, b), in_ * mix(0.34, 0.58, b)), ink(vec3(1.0), 0.7 * line(q, 0.0, 1.0) * within(p))); }
  if (kind == SPHERE) return over(over(ink(black, 0.16 * in_), ink(other, 0.22 * in_)), ink(mix(other, vec3(1.0), 0.6), in_ * 0.95 * dots(11.0, 1.35)));
  if (kind == NEUTRAL) { in_ = within(q); return over(ink(rgb(196.0, 204.0, 216.0), 0.42 * in_), ink(vec3(1.0), max(0.5 * in_ * hatch(vec2(0.0, 1.0), 6.0, 1.1), 0.9 * line(q, 0.4, 1.1)))); }
  return over(ink(black, 0.55 * line(p, -2.2, 5.2)), ink(vec3(1.0), line(p, -2.2, 2.2)));`,
  },
  between: {
    war: (o) => { stroke(o, [0, 0, 0], 0.5, 7); stroke(o, WHITE, 1, 4.4); stroke(o, [232, 34, 34], 1, 2.6); marks(o, 28, [[[-6.4, 0], [0, 6.4], [6.4, 0], [0, -6.4]]], WHITE); marks(o, 28, [[[-4.4, 0], [0, 4.4], [4.4, 0], [0, -4.4]]], [232, 34, 34]); },
    closed: (o) => { stroke(o, [0, 0, 0], 0.5, 5.4); stroke(o, WHITE, 1, 2.6); ticks(o, 13, [[-1.6, -5, -1.6, 5], [1.6, -5, 1.6, 5]], WHITE, 1, 1.3); },
    open: (o) => { stroke(o, [0, 0, 0], 0.45, 4); stroke(o, WHITE, 1, 1.8, [3, 7]); }, sphere: (o) => { stroke(o, [0, 0, 0], 0.4, 3.4); stroke(o, blend(o.own, WHITE, 0.6), 1, 1.6, [8, 5]); },
    zone: { family: INTER, weight: 600, size: 10.5, track: 0.22, caps: true, colour: WHITE, alpha: 1, halo: { colour: [0, 0, 0], alpha: 0.7, width: 3.4 } },
  },
  rings: { colour: [200, 215, 240], faint: 0.13, strong: 0.26, width: 0.9, spokes: 0.2 },
  // (as on a plate from an observatory: fine white strokes, a cross where they meet)
  grid: { strokes: [{ width: 2.6, alpha: 0.24, colour: [0, 0, 0] }, { width: 0.9, alpha: 0.6, colour: [226, 234, 250], dash: [7, 5] }], joint: { form: 'cross', r: 5.5, colour: [244, 248, 255], alpha: 0.95 }, code: { family: INTER, weight: 600, size: 10, colour: [226, 235, 252], alpha: 0.92, halo: { colour: [0, 0, 0], alpha: 0.62, width: 3 } } },
  lanes: { colour: (own) => (own ? blend(own, WHITE, 0.72) : [255, 255, 255]), strokes: [{ width: 4, alpha: 0.3, colour: [0, 0, 0] }, { width: 1.5, alpha: 0.95 }], dash: [6, 4] },
  dots: { r: 1.25, colour: () => [255, 255, 255], alpha: 0.95, edge: { colour: [0, 0, 0], alpha: 0.4 } },
  capital: { form: 'ring', r: 5.6, dot: 2.1, line: 1.5, colour: [255, 255, 255], fill: null },
  places: { r: 3.8, colour: [255, 255, 255] }, chosen: [255, 233, 166],
  letters: {
    power: { family: INTER, weight: 600, size: 20, most: 34, track: 1.05, caps: true, colour: (own) => blend(own, WHITE, 0.6), alpha: 0.95, halo: { colour: [0, 0, 0], alpha: 0.5, width: 4 } },
    arm: { family: INTER, weight: 400, italic: true, size: 12, track: 0.3, caps: true, colour: [214, 226, 246], alpha: 0.8, halo: { colour: [0, 0, 0], alpha: 0.55, width: 3 } },
    ring: { family: INTER, weight: 400, size: 10, colour: [204, 218, 242], alpha: 0.85, halo: { colour: [0, 0, 0], alpha: 0.6, width: 3 } },
    capital: { family: INTER, weight: 600, size: 13, colour: [255, 255, 255], alpha: 1, halo: { colour: [0, 0, 0], alpha: 0.78, width: 3.6 } },
    place: { family: INTER, weight: 400, size: 11, colour: [226, 234, 250], alpha: 0.96, halo: { colour: [0, 0, 0], alpha: 0.75, width: 3.2 } },
    system: { family: INTER, weight: 400, size: 11, colour: [255, 255, 255], alpha: 1, halo: { colour: [0, 0, 0], alpha: 0.75, width: 3.2 } },
  },
};

/** All of them, in the order they are offered; a map without a choice shows the first. */
export const DESIGNS: readonly MapDesign[] = [LUMINOUS, ATLAS, PHOTOGRAPH, RELIEF, ANTIQUE, COMMAND, ROUTE, SCHEMATIC];
export const designOf = (id: string | undefined): MapDesign => DESIGNS.find((d) => d.id === id) ?? DESIGNS[0];
