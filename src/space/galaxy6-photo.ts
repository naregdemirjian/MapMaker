// Look 6 of the galaxies (D3010; docs/research/galaxy-look/PLAN.md, section 3): the photograph of a made galaxy, as jobs the
// engine hands to the graphics card a slice at a time (galaxy6-card.ts). The camera is given as numbers; nothing here keeps
// a list of stars. The programs: galaxy6-photo-glsl.ts. The kit it is ported from: docs/research/galaxy-look/kit5/flat8.py.
import { aroundJob } from './galaxy6-around.ts';
import { bodyValues } from './galaxy6-body.ts';
import type { Card6, MakeJob, Pic, Value } from './galaxy6-card.ts';
import { LIFTED, type Lifted6, liftedValues, metJobs, sideValues, threadParts, threadValues, upTo, type Veil6 } from './galaxy6-lifted.ts';
import type { Bare6, Made6 } from './galaxy6-making.ts';
import type { Close6 } from './galaxy6-near.ts';
import * as GLSL from './galaxy6-photo-glsl.ts';
import { Sky6 } from './galaxy6-photo-sky.ts';
import { done6, mark6 } from './galaxy6-marks.ts';
import { bendMost, type Own6 } from './galaxy6-own.ts';
import { farther, looseUnit, poorIn, slight, small6 } from './galaxy6-light.ts';
import { AGED_STARS, BIN, drawnShare, faintestOld, FROM_AFAR, LAWS_HIGH, LAWS_WIDE, lawTables, nearness, OLD_STARS, strayedShare, youngShare } from './galaxy6-photo-stars.ts';
import { Tone6 } from './galaxy6-photo-tone.ts';
import type { Print6 } from './galaxy6-print.ts';
import { type Make6, MID_DEEP, RADIUS, YOUNG_DEEP } from './galaxy6-settings.ts';

export type V3 = readonly [number, number, number];
/** The camera: its three directions, what it looks at and from how far (units of the plan), its focal length and the picture's size (pixels). */
export interface Eye6 {
  right: V3; up: V3; forward: V3; target: V3; distance: number; focal: number; width: number; height: number; /** A flat chart: no sky lies behind it. */ chart?: true;
  /** A part of a larger picture (`partOf`): its corner there (pixels from the lower left one), and the larger picture's size. */
  part?: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  /** How much of the sky's stars and far galaxies there are (1: all; an eye nearer than the map's sees more of the sky, a film's). */ sky?: number;
}
/** The part of a view's picture from x, y (pixels from its lower left corner), w by h large: the same light to the last bit wherever the picture is cut. */
export const partOf = (e: Eye6, x: number, y: number, w: number, h: number): Eye6 => ({ ...e, width: w, height: h, part: e.part ? { ...e.part, x: e.part.x + x, y: e.part.y + y } : { x, y, w: e.width, h: e.height } });
/** Where in its picture a view's lens points (pixels from the lower left corner). */
export const middleOf = (e: Eye6): readonly [number, number] => (e.part ? [e.part.w / 2 - e.part.x, e.part.h / 2 - e.part.y] : [e.width / 2, e.height / 2]);
/** What the look's dials say; 1: as the study settled it. */
export interface Look6 { exposure: number; dust: number; gas: number; young: number; core: number; stars: number; background: number; glow: number }
export const PLAIN_LOOK: Look6 = { exposure: 1, dust: 1, gas: 1, young: 1, core: 1, stars: 1, background: 1, glow: 1 };

/** The plain numbers of a made galaxy. */
export interface Facts6 {
  /** Light-years a unit of the plan; kiloparsecs a unit by which sizes and brightness go; the lot. */
  ly: number; unit: number; lot: number;
  /** How deep the old disc is, and its length; the heart's light (Suns a square parsec, a unit deep) and how wide the widest of its four bells is; the disc's warp; how deep thin hydrogen lies. */
  oldDeep: number; layers: V3; length: number; heart: readonly [number, number]; warp: readonly [number, number, number, number]; thinDeep: number; knotDeep: number;
  /** (D3024) How deep the stars of middle age lie, and the young too faint to part (units). */
  midDeep?: number; youngDeep?: number;
  /** How much younger than all old the old stars are, 0 to 1 (their colour: oldLight). */
  younger: number;
  /** Suns a square parsec for one of the glow's column. */
  glow: number;
  /** How much the clusters' stars count: from where they thin out toward the map's end, over what distance, and how much within. What share of the drawn ones' light the dust about them throws away. */
  young: V3; thrown: number;
  /** The young stars that strayed from their groups: from where on, over what distance they begin; how many for one of the middle-aged stars' light (the Milky Way: 1). */
  strays: V3;
  /** (A studio galaxy with stars born crowded in the middle, D3020) How far these reach (units). */
  burst?: number; /** (D3024) How far a burst in its middle has taken hold of all of it, 0 to 1 (`takenIn`). */ blaze?: number;
  /** How its photographs are taken and printed. */
  print: Print6;
  /** (D3025) How far its gas and young stars rise and sink from place to place, for a spiral's (not given: as much). */
  rise?: number;
  /** (D3025) How far its patches of glow and dust are torn, seen nearly edge on, 0 to 1 (not given: upright). */
  sway?: number;
  /** What a studio galaxy has beside a plain spiral's (none: null). */
  own: Own6 | null;
}
/** What a made galaxy holds on the card (the plan's section 2; lengths in light-years, light in Suns a square parsec). `near`: the finer pieces in view, in two sheets (galaxy6-near.ts). */
export interface Held6 {
  gas: Pic; light: Pic; haze: Pic; clouds: Pic; lifted: Lifted6 | null; near: Close6 | null; /** (D3023) The colours the user has laid over the light (galaxy6-touches-make.ts, `tintMap`), if any. */ tint?: Pic | null; /** (D3023) What of it the strokes painted by hand change, as it is without them. */ bare?: Bare6;
  /** The young clusters: where and how heavy (`list`), how old, and their keys (`keys`); `wide` to a row, `n` in all. */
  young: { list: Pic; keys: Pic; wide: number; n: number };
  /** The young stars brighter than this (V magnitude) are not in the haze: they are to be drawn. */
  faintest: number;
  facts: Facts6;
}
/** How deep hydrogen's thin glow lies, and a knot of dense glowing gas at least (kpc). */
const THIN_DEEP = 0.12, KNOT_DEEP = 0.006;
/** (D3024) In a small galaxy that glow stands in threads, no deeper than they are wide (units), or from aslant they would hang down like curtains; seen from its edge, as deep as all of them together. */
const THREAD_DEEP = 0.2, THREADS_DEEP = 0.7;
/** A made galaxy (galaxy6-making.ts) as the camera takes it, with the plain numbers of its plan. */
export function heldOf(m: Made6, s: Make6): Held6 {
  return {
    gas: m.gas, light: m.light, haze: m.haze, clouds: m.clouds, lifted: null, near: null, young: m.list, faintest: m.faintest, ...(m.bare ? { bare: m.bare } : {}),
    facts: {
      ly: m.ly, unit: m.unit, lot: s.lot, oldDeep: s.light.depth, layers: [s.light.barH, s.light.boxH * (1 + 0.35 * s.light.boxWaist), s.light.ball > 0 && !s.light.off[0] && !s.light.off[1] ? Math.min(0.1, s.light.barH) : s.light.barH], younger: s.light.younger, length: s.scale, warp: m.warp, thinDeep: THIN_DEEP / m.unit, knotDeep: KNOT_DEEP / m.unit, ...(s.light.midDeep ? { midDeep: s.light.midDeep } : {}), ...(s.light.youngDeep ? { youngDeep: s.light.youngDeep } : {}), ...(s.gas.taken ? { blaze: s.gas.taken } : {}), ...(s.sheet.rise !== undefined ? { rise: s.sheet.rise } : {}), ...(s.sheet.sway ? { sway: s.sheet.sway } : {}), glow: m.glow, thrown: s.thrown.share, young: [...s.births.lightOut, s.births.light], strays: [s.births.from, s.births.fromW, s.births.strays], print: s.print, own: s.own ?? null, ...(s.births.born[0] > 0 ? { burst: 2.6 * s.births.core } : {}),
      // (so many Suns, and how wide the widest of the bells is that they lie in)
      heart: [(s.light.heart / 1e6) * s.light.bulge, s.light.heartR],
    },
  };
}
/**
 * The galaxy the camera sets itself by: at its kind's usual brightness, so that a faint one stays faint (D3021); without
 * its strokes and tints, so that nothing painted by hand makes the rest of it darker or brighter (D3023).
 */
export function atUsual(h: Held6): Held6 {
  const own = h.facts.own, faint = !!own && (own.dim[0] !== 1 || own.dim[1] !== 1), { glow, ...maps } = h.bare ?? {}; if (!faint && !h.bare && !h.tint) return h;
  return { ...h, ...maps, tint: null, facts: { ...h.facts, ...(glow === undefined ? {} : { glow }), own: faint ? { ...own, dim: [1, 1] } : own } };
}
/**
 * How much of the smooth lights is left when their stars are drawn one by one: the old disc's and the bulge's, the
 * middle-aged stars' (in red, green and blue); the young stars', against the haze as it is held (1, if not given).
 * `sooner`: the same where a place is so bright that its stars end sooner, in equal steps up to the most, and the law of that (the programs' SOONER).
 */
export interface Left6 { old: V3; aged: V3; young?: number; sooner?: { law: V3; old: readonly V3[]; aged: readonly V3[] } }

/** (`soft`, D3029: the rays of a soft picture. They pass through a few coarse cells: at the price of the finished galaxy's they had a third of their share of the card beside a render.) */
export type PhotoKind = 'rays' | 'soft' | 'count' | 'stars' | 'sky' | 'tone';
export type PhotoJob = MakeJob<PhotoKind>;
type Values = Record<string, Value>;

/** What shows as light 1: so many Suns a square parsec. */
export const FULL_LIGHT = 45.3;
/** Light of this colour (B−V, V−I) as the camera shows it, for green 1. */
export const shown = (bv: number, vi: number): V3 => [10 ** (0.4 * (vi - 0.9)), 1, 10 ** (-0.4 * (bv - 0.55))];
/** The mixed light of whole populations, as measured in real galaxies. */
export const MIXED = { outer: shown(0.7, 0.95), aged: shown(0.3, 0.5), young: shown(0, 0.1) };
/** The middle's old stars, the round body's and the inner disc's: golden in round and lens-shaped galaxies, cream in spirals, whose middles hold younger stars too (`younger`, 0 to 1). (D3022: `poor`, 0 to 1: with few metals old stars are paler, `poorIn`.) */
export const oldLight = (younger: number, poor = 0): { bulge: V3; inner: V3; outer: V3 } => ({ bulge: shown(0.98 - 0.14 * younger - 0.42 * poor, 1.22 + 0.02 * younger - 0.32 * poor), inner: shown(0.92 - 0.14 * younger - 0.3 * poor, 1.15 + 0.02 * younger - 0.25 * poor), outer: poor > 0 ? shown(0.7 - 0.1 * poor, 0.95 - 0.06 * poor) : MIXED.outer });
/** The young stars' mixed light: in the smallest galaxies, where a few groups are all there is, whiter (D3022). */
const youngLight = (poor: number): V3 => (poor > 0 ? shown(0.22 * poor, 0.1 + 0.32 * poor) : MIXED.young);
/** Thin hydrogen's light, and dense hydrogen's; how much more dust dims blue than green, and red less. */
export const ROSE: V3 = [1, 0.21, 0.23], SALMON: V3 = [1, 0.28, 0.31], REDDENS: V3 = [0.594, 1, 1.335];

/** Where there are few metals gas glows as much in oxygen's blue-green: a small galaxy's is paler (D3022), the smallest's blue (D3024: I Zwicky 18's). */
const inSmall = (a: V3, unit: number): V3 => { const s = small6(unit); return s > 0 ? [a[0] * (1 - 0.72 * s), a[1] + 0.38 * s, a[2] + 0.78 * s] : a; };

const times = (a: V3, ...by: Array<V3 | number>): V3 => by.reduce<V3>((v, b) => (typeof b === 'number' ? [v[0] * b, v[1] * b, v[2] * b] : [v[0] * b[0], v[1] * b[1], v[2] * b[2]]), a);
/** Units of the plan a pixel, at what the camera looks at. */
export const perPixel = (e: Eye6): number => e.distance / e.focal;
/** How far off the eye stands, in the galaxy's own radii: a long lens, as in every photograph of a galaxy. */
export const FAR_OFF = 15;
/** The camera above `target` at a height of `lat` degrees over the disc, from the side `lon`; at `zoom` 0 the galaxy's radius takes 0.46 of the picture's shorter side, at each more twice as much. */
export function longLens(lat: number, lon: number, zoom: number, width: number, height: number, target: V3 = [0, 0, 0]): Eye6 {
  const p = (lat * Math.PI) / 180, y = (lon * Math.PI) / 180, distance = FAR_OFF * RADIUS;
  return {
    right: [-Math.sin(y), Math.cos(y), 0], up: [-Math.sin(p) * Math.cos(y), -Math.sin(p) * Math.sin(y), Math.cos(p)], forward: [-Math.cos(p) * Math.cos(y), -Math.cos(p) * Math.sin(y), -Math.sin(p)],
    target, distance, focal: ((Math.min(width, height) * 0.46) / RADIUS) * 2 ** zoom * distance, width, height,
  };
}

/** How far the disc rises and sinks for a view (galaxy6-lifted.ts, RISE): not at all from above. */
export const risenBy = (h: Held6, e: Eye6): number => (h.lifted ? (h.facts.rise ?? 1) * shownLifted(e) * Math.min(0.38 / h.facts.unit, 0.7) : 0);
/** The finer pieces as the programs take them. */
const nearValues = (n: Close6): Values => ({ u_near: n.fine, u_stands: n.stands, u_under: (n.under ?? n).half, u_underStands: (n.under ?? n).stands, u_below: !!n.under, u_wide: n.wide, u_wisps: n.wisps, u_wispsAt: n.wispsAt, u_pages: n.pages, u_page: [...n.corner, 1 / n.side] });
/** The programs' names for the way through the gas, which rays and stars share. */
export function spaceValues(h: Held6, e: Eye6, look: Look6, lifted?: Veil6 | null): Values {
  const f = h.facts, own = f.own?.side, v: Values = { ...(own ? sideValues(own) : {}), u_gas: h.gas, u_warp: f.warp, u_unit: 1 / f.ly, u_least: perPixel(e), u_dust: times(REDDENS, look.dust, f.own ? Math.min(Math.sqrt(f.own.dim[0]), 1) : 1) };          // (a faint galaxy's gas is thin too)
  if (h.near) Object.assign(v, nearValues(h.near), lifted && sways(h) ? { u_sway: [SWAY.far * f.sway! * edgeOn(e), SWAY.waves * f.unit] } : {});
  if (h.lifted && lifted) Object.assign(v, { u_rise: risenBy(h, e) }, liftedValues(h.lifted, lifted, shownLifted(e) * (h.lifted.share ?? 1) * (own?.lifted ?? 1)));
  return v;
}
export const eyeValues = (e: Eye6): Values => ({ u_middle: middleOf(e), u_half: [e.width / 2, e.height / 2], u_part: e.part ? [e.part.x, e.part.y] : [0, 0], u_right: e.right, u_up: e.up, u_forward: e.forward, u_target: e.target, u_focal: e.focal, u_distance: e.distance, u_scale: perPixel(e), u_high: e.part?.h ?? e.height });
/** Which of the programs' parts a galaxy asks for (the lifted gas only where it shows: from the side). */
export const parts = (h: Held6, lifted?: Veil6 | null): string => `${h.facts.own ? '#define OWN\n' : ''}${h.near ? '#define CLOSE\n' : ''}${lifted && h.lifted ? '#define LIFTED\n' : ''}${lifted && sways(h) ? '#define SWAYS\n' : ''}`;
/** (D3025) How far the pattern of the finer pieces drifts aside over one of the layer's depths, and how close its waves lie (for one kiloparsec a unit); whether a galaxy's does at all. */
const SWAY = { far: 0.8, waves: 1.8 } as const, sways = (h: Held6): boolean => !!(h.near && h.lifted && h.facts.sway);
export const withParts = (src: string, p: string): string => src.replace(GLSL.PHOTO_HEAD, GLSL.PHOTO_HEAD + p);

/** A drawing without data. */
const empties = new WeakMap<Card6, WebGLVertexArrayObject>();
export const emptyOf = (card: Card6): WebGLVertexArrayObject => { let v = empties.get(card); if (!v) { v = card.gl.createVertexArray()!; empties.set(card, v); } return v; };
/** Two pictures drawn into at once, or three (the others always the same for the first: the frame is kept with that). */
export function intoBoth(card: Card6, a: Pic, ...others: Pic[]): void {
  const gl = card.gl;
  let f = a.both;
  if (!f) {
    f = a.both = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    const all = [a, ...others]; all.forEach((p, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, p.tex, 0));
    gl.drawBuffers(all.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.viewport(0, 0, a.w, a.h); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.colorMask(true, true, true, true);
}

/** Its bodies of old stars, and how much of its usual light the disc and the middle have. */
const ownValues = (card: Card6, own: Own6 | null): Values => (own ? { ...bodyValues('ball', own.body, card), ...bodyValues('halo', own.glow, card), u_boxy: [own.side.boxy, own.side.bar, ...own.side.way], u_seenTo: [own.side.flare, bendMost(own.side)] } : {});
const dimOf = (f: Facts6): readonly [number, number] => f.own?.dim ?? [1, 1];
/** A round body's old light: warm in its middle, cream far out; the glow round it. */
/** How far from the plane such a galaxy is still looked for light (units): a thick disc and a puffed-up middle fade out before it, or they would end in a straight edge. */
const SLAB = 10;
const BALL = { inner: shown(1.0, 1.24), outer: shown(0.86, 1.1), halo: shown(0.75, 1.1) };

/** The thick disc's light beside the thin one's: its stars are older, the redder the more of them. */
/** (D3021) A faint galaxy of old stars holds few metals: its old light is paler than a bright one's (of 1: not at all). */
const PALER = (dim: number): V3 => { const k = 1 - Math.min(Math.sqrt(dim), 1); return [1 - 0.2 * k, 1, 1 + 0.3 * k]; };
const REDDER = (share: number): V3 => { const k = Math.min(Math.max(share - 0.22, 0) / 0.4, 1); return [1 + 0.03 * k, 1 - 0.03 * k, 1 - 0.14 * k]; };

/** How deep the thin glow lies, seen from here (units). */
const thinDeepOf = (f: Facts6, e: Eye6): number => f.thinDeep + (Math.min(THREAD_DEEP + (THREADS_DEEP - THREAD_DEEP) * edgeOn(e), f.thinDeep) - f.thinDeep) * slight(f.unit);
/** (D3031) Whether a moving view looks the raised gas up thread by thread (a soft picture's has none), and the part of its programs which does. */
export const threaded = (h: Held6): boolean => !!h.lifted && !h.lifted.high;
export const THREADED = (l: Lifted6): string => `#define THREADS\n${threadParts(l)}`;
/** The rays' program for a galaxy with tints. */
const TINTED = '#define TINTED\n';
/** The parts of the rays' program that this galaxy has (`threads`: with the raised gas looked up thread by thread, a moving view's); and that program. */
export const raysParts = (h: Held6, lifted?: Veil6 | null, threads = false): string => parts(h, lifted) + (h.tint ? TINTED : '') + (threads && lifted && threaded(h) ? THREADED(h.lifted!) : '');
export const raysText = (h: Held6, lifted?: Veil6 | null): string => withParts(GLSL.RAYS_FS, raysParts(h, lifted));
/** What the rays' program, and those of a moving view made from it, are given. `shift`: another start of every ray; `wide`: how wide a ray is (units; not given: as far as the next is off). */
export function rayValues(card: Card6, h: Held6, e: Eye6, look: Look6, left: Left6, o: { shift?: number; lifted?: Veil6 | null; wide?: number } = {}): Values {
  const f = h.facts, old = oldLight(f.younger, poorIn(f.unit)), one = 1 / FULL_LIGHT, [dim, dimIn] = dimOf(f), pink = one * look.gas * f.print.pink * dim, row = (a: readonly V3[]): number[] => Array.from({ length: GLSL.SHARES }, (_, i) => a[Math.min(i, a.length - 1)]).flat();
  return {
    ...spaceValues(h, e, look, o.lifted), ...(o.wide ? { u_least: o.wide } : {}), ...eyeValues(e), u_light: h.light, u_haze: h.haze, ...(h.tint ? { u_tint: h.tint } : {}), u_shift: o.shift ?? 0, u_picture: [e.width, e.height],
    u_left: row(left.sooner?.old ?? [left.old]), u_less: row(left.sooner?.aged ?? [left.aged]), u_sooner: left.sooner?.law ?? [0, 1, 0],
    u_in: times(old.inner, one * dim), u_out: times(old.outer, one * dim), u_body: times(old.bulge, one * look.core * dimIn), u_heart: times(old.bulge, f.heart[0] * one * look.core * dimIn),
    ...ownValues(card, f.own), ...(f.own ? { u_ballIn: times(BALL.inner, PALER(dimIn), one * look.core * dimIn), u_ballOut: times(BALL.outer, PALER(dimIn), one * look.core * dimIn), u_haloLit: times(BALL.halo, one * look.core * dimIn), u_thick: f.own.side.thick, u_thickLit: REDDER(f.own.side.thick), u_slab: SLAB + bendMost(f.own.side) + 1.5 * (f.own.side.flare - 1) } : {}),
    u_aged: times(MIXED.aged, one * dim), u_young: times(youngLight(poorIn(f.unit)), one * dim * look.young * (left.young ?? 1)), u_thin: times(inSmall(ROSE, f.unit), pink), u_rose: times(inSmall(ROSE, f.unit), pink * f.glow), u_salmon: times(inSmall(SALMON, f.unit), pink * f.glow),
    u_layers: f.layers, u_old: [f.oldDeep, 0.3 * f.length, 3.3 * f.length, f.heart[1]], u_deep: [f.midDeep ?? MID_DEEP, (f.youngDeep ?? YOUNG_DEEP) * (1 + (h.lifted && o.lifted ? 1.3 * edgeOn(e) : 0)), thinDeepOf(f, e), f.knotDeep],          // (D3022, edge on: a thin bright layer of young light before the dust would show as a drawn line)
  };
}
/** The rays (galaxy6-photo-glsl.ts, RAYS_FS) into two pictures of the view's size. `shift`: another start of every ray, for the mean of several pictures; `soft`: through the foundation alone. */
export function raysJob(card: Card6, h: Held6, e: Eye6, look: Look6, left: Left6, out: { light: Pic; through: Pic }, o: { shift?: number; lifted?: Veil6 | null; soft?: boolean; wide?: number } = {}): PhotoJob {
  const gl = card.gl, fs = raysText(h, o.lifted), values = rayValues(card, h, e, look, left, o);
  return {
    kind: o.soft ? 'soft' : 'rays', units: e.width * e.height, step: e.width, weight: 1, ready: () => card.ahead(GLSL.WHOLE_VS, fs),
    draw: (from, n) => {
      const p = card.program(GLSL.WHOLE_VS, fs);
      intoBoth(card, out.light, out.through); card.use(p, values); gl.bindVertexArray(emptyOf(card));
      gl.enable(gl.SCISSOR_TEST); gl.scissor(0, from / e.width, e.width, n / e.width); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST);
    },
  };
}

/** Which of a photograph's programs a small galaxy has for itself (D3024: PALE). */
export const paled = (unit: number): string => (small6(unit) > 0 ? '#define PALE\n' : '');
/** Those of them that a photograph of one needs beside the usual ones. */
export const palePrograms = (): Array<readonly [string, string]> => ['', '#define LIFTED\n'].map((p) => `${p}${paled(0.01)}`).flatMap((p) => [[GLSL.FIELD_VS(p), GLSL.LAY_FS], [GLSL.YOUNG_VS(p), GLSL.LAY_FS]] as const);
/** The programs of a galaxy's photographs (`near`: with finer pieces close in; `own`: one that has something of its own beside a plain spiral, D3021), to be begun before they are asked for: a card takes up to a second over one. */
export const photoPrograms = (near = false, own = false, sways = false): Array<readonly [string, string]> => ['', `#define LIFTED\n${near && sways ? '#define SWAYS\n' : ''}`].map((p) => (own ? '#define OWN\n' : '') + (near ? '#define CLOSE\n' : '') + p).flatMap((p) => [[GLSL.WHOLE_VS, withParts(GLSL.RAYS_FS, p)], [GLSL.FIELD_VS(p), GLSL.LAY_FS], [GLSL.YOUNG_VS(p), GLSL.LAY_FS]] as const)
  .concat((near ? [] : [...[GLSL.COUNT_FIELD_FS, GLSL.COUNT_YOUNG_FS].map((fs) => (own ? withParts(fs, '#define OWN\n') : fs)), GLSL.SUMS_FS]).map((fs) => [GLSL.WHOLE_VS, fs] as const));
/** Something small, done at once. */
export const once = (draw: () => void, ready?: () => boolean): PhotoJob => ({ kind: 'count', units: 1, step: 1, weight: 1, draw, ready });
/** Numbers brought back from the card without holding it up: one job asks for a piece of a picture, the next waits until it has come. */
function backJobs(card: Card6, p: () => Pic, at: () => readonly [number, number, number, number], whole: boolean, then: (a: Float32Array | Uint32Array) => void): PhotoJob[] {
  const gl = card.gl;
  let buf: WebGLBuffer | null = null, sync: WebGLSync | null = null, n = 0;
  return [
    once(() => {
      const [x, y, w, h] = at(); n = w * h * 4; card.into(p());
      buf = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.bufferData(gl.PIXEL_PACK_BUFFER, n * 4, gl.STREAM_READ);
      gl.readPixels(x, y, w, h, whole ? gl.RGBA_INTEGER : gl.RGBA, whole ? gl.UNSIGNED_INT : gl.FLOAT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); sync = mark6(gl); gl.flush();
    }),
    once(() => {
      const a = whole ? new Uint32Array(n) : new Float32Array(n);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, a); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(buf); gl.deleteSync(sync); then(a);
    }, () => done6(gl, sync)),
  ];
}
/** Counts in a square of cells, summed up two by two to one number (galaxy6-photo-glsl.ts, SUMS_FS): all the sums side by side in one picture, by which each point finds its own cell. */
export class Sums6 {
  readonly all: Pic; readonly at: number[] = []; readonly size: Array<readonly [number, number]> = [];
  /** How many there are, once they have been counted. */
  total = 0;
  private small: Pic; private card: Card6;
  constructor(card: Card6, w: number, h: number) {
    this.card = card;
    let a = Math.ceil(w / 2), b = Math.ceil(h / 2), x = 0;
    const first = [a, b] as const;
    this.size.push(first); this.at.push(0, 0);
    while (a > 1 || b > 1) { a = Math.ceil(a / 2); b = Math.ceil(b / 2); this.size.push([a, b]); this.at.push(x, first[1]); x += a; }
    const second = this.size[1] ?? [1, 1];
    this.all = card.pic(Math.max(first[0], x), first[1] + second[1], card.gl.RGBA32UI, false); this.small = card.pic(second[0], second[1], card.gl.RGBA32UI, false);
  }
  /** What the points' programs ask. */
  values(share = 0, shares = 1): Values { return { u_sums: this.all, u_at: this.at.concat(new Array(2 * GLSL.MOST_SUMS - this.at.length).fill(0)), u_tops: this.size.length, u_share: share, u_shares: shares }; }
  /** The first sums by a program of their own, or from a picture of counts; then the others, and their end brought back. */
  jobs(first: { fs: string; values: () => Values; weight: number } | { from: Pic }): PhotoJob[] {
    const card = this.card, gl = card.gl, [w, h] = this.size[0], one = 'fs' in first ? first : { fs: GLSL.SUMS_FS, values: (): Values => ({ u_from: first.from, u_off: [0, 0], u_size: [first.from.w, first.from.h], u_how: 1 }), weight: 1 };
    return [
      cellsJob(card, this.all, w, h, one.fs, one.values, one.weight),
      once(() => {
        for (let k = 1; k < this.size.length; k++) {
          cellsJob(card, this.small, ...this.size[k], GLSL.SUMS_FS, () => ({ u_from: this.all, u_off: this.at.slice(2 * k - 2, 2 * k), u_size: this.size[k - 1], u_how: 0 }), 1).draw(0, this.size[k][0] * this.size[k][1]);
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.all.tex); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, this.at[2 * k], this.at[2 * k + 1], 0, 0, ...this.size[k]);
        }
      }),
      ...backJobs(card, () => this.all, () => [this.at[this.at.length - 2], this.at[this.at.length - 1], 1, 1], true, (a) => { this.total = a[3]; }),
    ];
  }
  free(): void { this.card.free(this.all, this.small); }
}
/** A program over the first w by h cells of a picture, some rows at a time. */
export function cellsJob(card: Card6, target: Pic | (() => Pic), w: number, h: number, fs: string, values: () => Values, weight: number): PhotoJob {
  const gl = card.gl;
  return {
    kind: 'count', units: w * h, step: w, weight, ready: () => card.ahead(GLSL.WHOLE_VS, fs),
    draw: (from, n) => {
      const p = card.program(GLSL.WHOLE_VS, fs);
      card.into(typeof target === 'function' ? target() : target); card.use(p, values()); gl.bindVertexArray(emptyOf(card)); gl.disable(gl.BLEND);
      gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, from / w, w, n / w); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST);
    },
  };
}
/** Points without data, added up in a picture. */
export function pointsJob(card: Card6, target: Pic, vs: string, fs: string, units: () => number, values: () => Values, weight = 1): PhotoJob {
  const gl = card.gl;
  return {
    kind: 'stars', get units() { return units(); }, step: 1, weight, ready: () => card.ahead(vs, fs),
    draw: (from, n) => {
      if (n <= 0) return;
      const p = card.program(vs, fs);
      card.into(target); card.use(p, values()); gl.bindVertexArray(emptyOf(card));
      gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, from, n); gl.disable(gl.BLEND);
    },
  };
}

/**
 * How faint a star of each kind is drawn: the old and the middle-aged (I magnitude), the young (V). `before`: where a
 * place is brighter than this (Suns a square parsec), its old and middle-aged stars end the sooner, for fainter ones would
 * not show before it; not given, they end alike everywhere, as the study's. `strays`: how many young ones that strayed
 * from their groups stand among the middle-aged (Facts6; not given: none).
 */
export interface Deep6 { old: number; aged: number; young: number; before?: number; strays?: number }
/** The law of that for the programs: bins for twice the light, one over the light from which on, how many at most (never sooner than from afar). */
const soonerOf = (d: Deep6): V3 => (d.before ? [(2.5 * Math.log10(2)) / BIN, 1 / d.before, Math.max(d.old - FROM_AFAR, 0) / BIN] : [0, 1, 0]);
let lastLeft: { key: string; left: Left6 } | null = null;
/**
 * What is left of the smooth lights when their stars down to there are drawn, `much` times as bright as they are (the dial
 * "single stars"): what the points are given or lose, the haze loses or is given, so the galaxy keeps its light and its
 * colour. (Never less than nothing: nearer than a parsec and a half a pixel the drawn stars are a little redder than their
 * light.) `thrown`: the share of the young drawn stars' light that is in the haze as it is, thrown about by the dust. What the
 * strayed stars bring is taken off the middle-aged stars' light.
 */
export function leftOf(d: Deep6, much = 1, thrown = 0.5): Left6 {
  const key = [d.old, d.aged, d.young, d.before ?? 0, d.strays ?? 0, much, thrown].join(); if (lastLeft?.key === key) return lastLeft.left;
  const rest = (l: typeof OLD_STARS, deep: number): V3 => { const v = drawnShare(l, deep), w = l === AGED_STARS && d.strays ? strayedShare(deep) : [0, 0, 0]; return v.map((x, i) => Math.max(1 - much * (x + (d.strays ?? 0) * w[i]), 0)) as unknown as V3; };
  const on = much === 1 ? 0 : (1 - thrown) * youngShare(d.young), left: Left6 = { old: rest(OLD_STARS, d.old), aged: rest(AGED_STARS, d.aged), young: Math.max((1 - much * on) / (1 - on), 0) }, law = soonerOf(d);
  if (law[2] > 0) { const by = (l: typeof OLD_STARS, deep: number): V3[] => Array.from({ length: GLSL.SHARES }, (_, i) => rest(l, deep - (BIN * law[2] * i) / (GLSL.SHARES - 1))); left.sooner = { law, old: by(OLD_STARS, d.old), aged: by(AGED_STARS, d.aged) }; }
  lastLeft = { key, left }; return left;
}

/** The stars of a galaxy in one view (galaxy6-photo-stars.ts): counted once for a view and a depth, then drawn, all of them or a share. */
export class Stars6 {
  protected card: Card6; protected cells: Pic; private laws: Pic; protected field: Sums6; protected young: Sums6;
  constructor(card: Card6, h: Held6) {
    const gl = card.gl;
    this.card = card; this.cells = card.pic(h.light.w, h.light.h, gl.RGBA16UI, false); this.field = new Sums6(card, h.light.w, h.light.h);
    this.young = new Sums6(card, h.young.wide, Math.ceil(h.young.n / h.young.wide)); this.laws = card.pic(LAWS_WIDE, LAWS_HIGH, gl.RGBA32F, false);
  }
  /** How many stars there are to draw (once counted). */
  get many(): { field: number; young: number } { return { field: this.field.total, young: this.young.total }; }
  protected laws6(h: Held6, d: Deep6, only: readonly number[]): Values {
    const cell = ((40 / h.light.w) * 1000 * h.facts.unit) ** 2, [dim, dimIn] = dimOf(h.facts), thick = h.facts.own?.side.thick ?? 0.22;
    return {
      u_layers: h.facts.layers, u_laws: this.laws, u_light: h.light, u_lot: 1000 * h.facts.lot, u_have: [(thick === 0.22 ? 0.78 : 1 - thick) * cell * dim, thick * cell * dim, cell * dimIn, cell * dim].map((v, i) => v * only[i]), u_deepest: [d.old, d.old, d.old, d.aged].map((m, i) => (m - (i === 3 ? AGED_STARS : OLD_STARS).from) / BIN), u_sooner: soonerOf(d),
      u_list: h.young.list, u_keys: h.young.keys, u_row: [h.young.wide, h.young.n], u_young: [h.facts.young[0], h.facts.young[1], h.facts.young[2] * Math.max(dim, 1) * only[4]], ...(h.facts.own ? { ...ownValues(this.card, h.facts.own), u_fewer: dim } : {}), u_size: h.facts.unit, u_loose: looseUnit(h.facts.unit), u_faintest: d.young, u_kept: 1 - h.facts.thrown,
      u_strays: [h.facts.strays[0], h.facts.strays[1], d.strays ?? 0],
    };
  }
  /** The tables of the stars' laws, for this faintness of the young ones. */
  protected tables(h: Held6, d: Deep6): PhotoJob { const gl = this.card.gl; return once(() => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.laws.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LAWS_WIDE, LAWS_HIGH, gl.RGBA, gl.FLOAT, lawTables(d.young, poorIn(h.facts.unit))); }); }
  /** Counts the stars that may be in the picture. `only`: tests ask for some kinds alone (thin disc, thick, body, middle-aged, young). */
  count(h: Held6, e: Eye6, d: Deep6, only: readonly number[] = [1, 1, 1, 1, 1]): PhotoJob[] {
    const card = this.card, v = (): Values => ({ ...eyeValues(e), ...this.laws6(h, d, only), u_unit: 1 / h.facts.ly }), own = h.facts.own ? '#define OWN\n' : '';
    return [
      this.tables(h, d), cellsJob(card, this.cells, this.cells.w, this.cells.h, withParts(GLSL.COUNT_FIELD_FS, own), v, 8), ...this.field.jobs({ from: this.cells }),
      ...this.young.jobs({ fs: withParts(GLSL.COUNT_YOUNG_FS, own), values: v, weight: 60 }),
    ];
  }
  /** All a star's place, light and colour hang on, and the dust before it. */
  protected starValues(h: Held6, e: Eye6, look: Look6, d: Deep6, only: readonly number[], lifted?: Veil6 | null): Values {
    const f = h.facts, small = small6(f.unit), old = oldLight(f.younger, poorIn(f.unit));
    return {
      ...spaceValues(h, e, look, lifted), ...eyeValues(e), ...this.laws6(h, d, only), u_top: f.own ? (h.lifted && lifted ? upTo(f.own.side) : 0.4 * f.own.side.flare + bendMost(f.own.side)) : h.lifted && lifted ? LIFTED.top : 0.4, u_round: nearness(1000 * f.unit * farther(f.unit) * perPixel(e)), u_sun: look.stars / (FULL_LIGHT * (1000 * f.unit) ** 2), u_cells: this.cells,
      u_in: old.inner, u_out: old.outer, u_body: f.own ? times(old.bulge, PALER(f.own.dim[1]), look.core) : times(old.bulge, look.core), u_aged: MIXED.aged, u_old: [f.oldDeep, 0.3 * f.length, 3.3 * f.length, f.heart[1]], u_deep: [f.midDeep ?? MID_DEEP, f.youngDeep ?? YOUNG_DEEP, f.thinDeep, 1], u_glare: Array<number>(3).fill(look.young * (1 - 0.7 * small)), ...(small > 0 ? { u_pale: 1 - 0.55 * small } : {}),          // (the smallest are photographed at the telescope's limit: their stars spread, and only the brightest burn, D3024)
    };
  }
  /** Draws them (or every `shares`-th, beginning with number `share`) into a picture, added to what is there. */
  draw(h: Held6, e: Eye6, look: Look6, d: Deep6, into: Pic, o: { lifted?: Veil6 | null; share?: number; shares?: number; only?: readonly number[] } = {}): PhotoJob[] {
    const card = this.card, p = parts(h, o.lifted) + paled(h.facts.unit), share = o.share ?? 0, shares = o.shares ?? 1, of = (s: Sums6): number => Math.max(Math.ceil((s.total - share) / shares), 0), v = this.starValues(h, e, look, d, o.only ?? [1, 1, 1, 1, 1], o.lifted);
    return [
      pointsJob(card, into, GLSL.FIELD_VS(p), GLSL.LAY_FS, () => of(this.field), () => ({ ...v, ...this.field.values(share, shares) })),
      pointsJob(card, into, GLSL.YOUNG_VS(p), GLSL.LAY_FS, () => of(this.young), () => ({ ...v, ...this.young.values(share, shares) })),
    ];
  }
  free(): void { this.field.free(); this.young.free(); this.card.free(this.cells, this.laws); }
}
/** Its star clusters and little galaxies, added to a picture of points (`through`: what the galaxy's dust leaves of what lies behind). */
export const aroundJobs = (card: Card6, h: Held6, e: Eye6, through: Pic, into: Pic, points = 1, few: readonly [number, number, number, number] | null = null): PhotoJob[] => { const f = h.facts, a = f.own?.around; return a ? [aroundJob(card, a, f.ly, f.unit, e, eyeValues(e), through, into, FULL_LIGHT, points, few) as PhotoJob] : []; };
/** How faint the stars are drawn in a view (the young: as far as the haze has left them out). */
export const deepIn = (h: Held6, e: Eye6): Deep6 => { const m = faintestOld(1000 * h.facts.unit * farther(h.facts.unit) * perPixel(e)); return { old: m, aged: m, young: h.faintest, before: BRIGHT * Math.max(Math.abs(e.forward[2]), 0.1), strays: h.facts.strays[2] }; };
/** From what light on, along the line of sight (Suns a square parsec), the faintest stars are left to the haze: one at the limit is then a twenty-fifth of its pixel's light. (Without it 94 million stars were asked for close in at the middle, with it 27.) */
const BRIGHT = 64;
/** A cautious first guess of what a unit costs (ms), without a graphics card and with one: measured in the test browser (four processor cores), raised by half; a card's a tenth of that. */
export function guessPhotoCosts(soft: boolean): Record<PhotoKind, number> {
  const f = soft ? 1.5 : 0.15;
  return { rays: 3e-3 * f, soft: 2e-3 * f, count: 3e-5 * f, stars: 2.2e-3 * f, sky: 200 * f, tone: 1.4e-5 * f };
}
/** A photograph of a made galaxy: its pictures on the card, for one size, and the work of a whole still, in order. */
export class Photo6 {
  readonly stars: Stars6; readonly sky: Sky6; readonly tone: Tone6;
  /** The smooth light and the points (their fourth number: the young stars' and the pink clouds' light), the sky, and what the dust leaves of what lies behind. */
  readonly smooth: Pic; readonly points: Pic; readonly heaven: Pic; readonly through: Pic;
  private card: Card6; private h: Held6;
  constructor(card: Card6, h: Held6, width: number, height: number) {
    const f = card.gl.RGBA16F;
    this.card = card; this.h = h;
    this.stars = new Stars6(card, h); this.sky = new Sky6(card, h.facts); this.tone = new Tone6(card, width, height);
    this.smooth = card.pic(width, height, f, true); this.points = card.pic(width, height, f, true); this.heaven = card.pic(width, height, f, true); this.through = card.pic(width, height, f, false);
  }
  /** The finished picture. */
  get picture(): Pic { return this.tone.picture; }
  /** All the work of one still. `lifted`: with the gas above the layer (it shows only from the side). */
  still(e: Eye6, look: Look6 = PLAIN_LOOK, o: { deep?: Deep6; lifted?: boolean; colour?: number; grain?: number } = {}): PhotoJob[] {
    const { card, h } = this, d = o.deep ?? deepIn(h, e), lifted = h.lifted && (o.lifted ?? showsLifted(e)) ? 'still' : null, met = lifted ? metJobs(card, h.lifted!, e, eyeValues(e), h.facts.warp, '', h.facts.own?.side) : [];
    return [
      ...met,
      raysJob(card, h, e, look, leftOf(d, look.stars, h.facts.thrown), { light: this.smooth, through: this.through }, { lifted }), emptyJob(card, this.points), emptyJob(card, this.heaven),
      ...this.stars.count(h, e, d), ...this.stars.draw(h, e, look, d, this.points, { lifted }), ...aroundJobs(card, h, e, this.through, this.points),
      this.sky.draw(e, this.through, 1, this.heaven), ...this.develop(look, o),
    ];
  }
  /** The developing alone: all there is to do anew for another brightness, glow or sky. */
  develop(look: Look6, o: { colour?: number; grain?: number } = {}): PhotoJob[] {
    const x = { smooth: this.smooth, points: this.points, sky: this.heaven };
    return [...this.tone.measure(x), ...this.tone.develop(x, look, this.h.facts, o)];
  }
  free(): void { this.stars.free(); this.sky.free(); this.tone.free(); this.card.free(this.smooth, this.points, this.heaven, this.through); }
}
const SIDE = [Math.sin((10 * Math.PI) / 180), Math.sin((25 * Math.PI) / 180)] as const;
/** How much of the gas lifted above the layer shows: all of it from the side, up to 10 degrees over the disc, from 25 on none (from there up it lies over its own place, and the layer has it all): it comes in as the eye goes down. */
export const shownLifted = (e: Eye6): number => { const x = Math.min(Math.max((SIDE[1] - Math.abs(e.forward[2])) / (SIDE[1] - SIDE[0]), 0), 1); return x * x * (3 - 2 * x); };
/** How nearly edge on the disc is seen: wholly up to 3 degrees over it, from 9 on not (higher up a deep layer would show each patch of young light as an upright stroke). */
const edgeOn = (e: Eye6): number => { const x = Math.min(Math.max((0.156 - Math.abs(e.forward[2])) / (0.156 - 0.052), 0), 1); return x * x * (3 - 2 * x); };
export const showsLifted = (e: Eye6): boolean => shownLifted(e) > 0;
/** One sample more in a picture's mean (`share`: how much of the mean it is). */
export function addedJob(card: Card6, from: Pic, into: Pic, share: number): PhotoJob {
  const gl = card.gl, j = card.pass<PhotoKind>('tone', into, GLSL.WHOLE_VS, GLSL.SAME_FS, () => ({ u_from: from }), 1);
  return { ...j, draw: (a, n) => { const p = card.program(GLSL.WHOLE_VS, GLSL.SAME_FS); card.into(into); card.use(p, { u_from: from }); gl.bindVertexArray(emptyOf(card)); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendColor(0, 0, 0, share); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, a / into.w, into.w, n / into.w); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); } };
}
/** A picture emptied. */
export const emptyJob = (card: Card6, p: Pic): PhotoJob => ({ kind: 'tone', units: 1, step: 1, weight: 1, draw: () => { card.into(p); card.gl.clearColor(0, 0, 0, 0); card.gl.clear(card.gl.COLOR_BUFFER_BIT); } });
