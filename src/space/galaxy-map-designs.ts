// The designs of a galaxy's 2D map (D3041, D3045): each one entry of the table at the end. What a design says:
// galaxy-map-design.ts. Each has a file of its own: Luminous (galaxy-map-luminous.ts), Atlas (galaxy-map-atlas.ts), Celestial plate
// (galaxy-map-relief.ts: it took the Relief's place), Antique chart (galaxy-map-antique.ts), Command table (galaxy-map-command.ts),
// Route diagram (galaxy-map-route.ts), Schematic (galaxy-map-schematic.ts); but for the Photograph, which stands here.
import { ANTIQUE } from './galaxy-map-antique.ts';
import { ATLAS } from './galaxy-map-atlas.ts';
import { COMMAND } from './galaxy-map-command.ts';
import { blend, INTER, type MapDesign, WHITE } from './galaxy-map-design.ts';
import { marks, stroke, ticks } from './galaxy-map-lines.ts';
import { LUMINOUS } from './galaxy-map-luminous.ts';
import { RELIEF } from './galaxy-map-relief.ts';
import { ROUTE } from './galaxy-map-route.ts';
import { SCHEMATIC } from './galaxy-map-schematic.ts';
import { knobsOf } from './galaxy-map-look.ts';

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
