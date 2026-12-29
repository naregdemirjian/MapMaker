// The designs of a galaxy's 2D map (D3041): each one entry of the table at the end, that says how the card draws the galaxy and
// the powers' grounds (galaxy-map-ground.ts), and how the rings, lanes, signs and names stand over them (galaxy-map-draw.ts).
import type { GroundPaint } from './galaxy-map-ground.ts';
import type { LayerName } from './galaxy-map-layers.ts';
import type { Lettering } from './galaxy-map-names.ts';

/** A colour, red, green and blue from 0 to 255. */
export type Rgb = readonly [number, number, number];
export const blend = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const WHITE: Rgb = [255, 255, 255];
/** How a kind of name looks: its letters, its colour (of the power whose it is, where it is one's), and what keeps it clear of what is under it: a colour, how strong, how wide (pixels). */
export interface Written extends Lettering { colour: Rgb | ((own: Rgb) => Rgb); alpha: number; halo: { colour: Rgb | ((own: Rgb) => Rgb); alpha: number; width: number } }
/** A line drawn in strokes laid over one another: how wide (pixels), how strong, in what colour (else the line's own). */
export type Strokes = ReadonlyArray<{ width: number; alpha: number; colour?: Rgb }>;

export interface MapDesign {
  id: string; name: string; hint: string;
  /** Whether it is ink on paper (else light on a dark sky); the colour round the galaxy, seen alone until the ground is there. */
  paper?: boolean; sky: Rgb;
  /** The galaxy itself is drawn as in the 3D view, from straight above; `ground` then only when that is not to be had. */
  own?: boolean;
  ground: GroundPaint;
  /** The rings round the middle and the lines of bearing (`spokes`: how strong, none without). */
  rings: { colour: Rgb; faint: number; strong: number; width: number; spokes?: number };
  lanes: { colour(own: Rgb | null): Rgb; strokes: Strokes; dash?: readonly [number, number] };
  /** The star systems: how large (pixels), in what colour (of whom they are held), the light round them. */
  dots: { r: number; colour(own: Rgb | null): Rgb; alpha: number; glow?: number; edge?: { colour: Rgb; alpha: number } };
  /** A power's first system: a ring or a square round its dot. */
  capital: { form: 'ring' | 'square'; r: number; dot: number; line: number; colour: Rgb; fill: Rgb | null; glow?: number };
  /** The famous places' signs (all in one colour, or each kind in its own). */
  places: { r: number; colour: Rgb | null };
  /** What is chosen. */
  chosen: Rgb;
  letters: { power: Written & { most: number }; arm: Written; ring: Written; capital: Written; place: Written; system: Written };
  /** A map sheet's frame, title, key and scale (galaxy-map-sheet.ts): its ink, its paper, its letters; in the key a power's colours, and what the ground's own mean, each in one or more tints (`needs`: said only of a galaxy that has it). */
  sheet?: { ink: Rgb; paper: Rgb; family: string; swatch(own: Rgb): { fill: Rgb; line: Rgb }; tints: ReadonlyArray<{ name: string; of: readonly Rgb[]; needs?: LayerName }> };
}

const INTER = 'Inter, "Helvetica Neue", Arial, sans-serif', RAJDHANI = 'Rajdhani, Inter, Arial, sans-serif';

// ---- Luminous

const LUMINOUS: MapDesign = {
  id: 'luminous', name: 'Luminous', hint: 'Calm light: deep blue, pale blue and a golden middle.', sky: [5, 8, 17],
  ground: {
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
  float in_ = within(p), q = max(p, 0.0), edge = line(p, 0.6, 1.3);
  vec3 lit = mix(own, vec3(1.0), 0.42), light = own * in_ * (0.05 + 0.20 * exp(-q / 9.0) + 0.16 * exp(-q / 42.0)) + own * 0.62 * exp(-p * p / 15.0);
  return vec4(light * (1.0 - edge) + lit * edge, max(0.06 * in_, edge));` }],
  },
  rings: { colour: [150, 180, 230], faint: 0.13, strong: 0.27, width: 1 },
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
const glsl = (c: Rgb): string => `rgb(${c.map((v) => v.toFixed(1)).join(', ')})`;
const ATLAS: MapDesign = {
  id: 'atlas', name: 'Atlas', hint: 'Paper, flat tints by how dense the stars are, a frame and a key.', paper: true, sky: [246, 243, 235],
  ground: {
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
  float in_ = within(p), band = in_ * (1.0 - smoothstep(9.0, 11.0, p));
  vec3 m = mix(vec3(1.0), 0.5 * own + 0.5, 0.62) * mix(vec3(1.0), 0.6 * own + 0.4, 0.42 * band);
  return vec4(m * in_, in_);` }, { lay: `
  float edge = line(p, 0.8, 1.7); return vec4(own * 0.55 * edge, edge);` }],
  },
  rings: { colour: [60, 70, 86], faint: 0.2, strong: 0.5, width: 0.9, spokes: 0.42 },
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
  sheet: {
    ink: [44, 52, 68], paper: [250, 248, 242], family: INTER, swatch: (own) => ({ fill: blend(WHITE, own, 0.42), line: blend(own, [0, 0, 0], 0.42) }),
    tints: [{ name: 'Few stars to many', of: TINTS }, { name: 'Old stars of the middle', of: [[238, 217, 168], [249, 237, 204]], needs: 'old' }, { name: 'Dust', of: [[206, 190, 168], [176, 154, 130]], needs: 'dust' }],
  },
};

// ---- Photograph

const PHOTOGRAPH: MapDesign = {
  id: 'photograph', name: 'Photograph', hint: 'The galaxy itself, seen from straight above.', sky: [2, 3, 7], own: true,
  ground: {
    galaxy: 'vec3 l = face(at); return pow(l, vec3(1.0 / 2.2)) * 0.92;',
    power: [{ lay: `
  float in_ = within(p), q = max(p, 0.0), edge = line(p, 0.6, 1.2);
  vec3 lit = mix(own, vec3(1.0), 0.5), l = (own * (0.12 * in_ + 0.22 * in_ * exp(-q / 14.0) + 0.42 * exp(-p * p / 26.0))) * (1.0 - edge) + lit * edge;
  // (never lighter than it is opaque: it lies over the galaxy's own picture)
  return vec4(l, max(max(max(l.r, l.g), l.b), 0.12 * in_));` }],
  },
  rings: { colour: [200, 215, 240], faint: 0.13, strong: 0.26, width: 0.9, spokes: 0.2 },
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
export const DESIGNS: readonly MapDesign[] = [LUMINOUS, ATLAS, PHOTOGRAPH];
export const designOf = (id: string | undefined): MapDesign => DESIGNS.find((d) => d.id === id) ?? DESIGNS[0];
