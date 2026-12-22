// The solar system side by side (D133, D192, D208, D216; laid out anew D5000): not where the bodies are but who they
// are, in order: the Sun at the left, the planets in a row, each one's large moons in a column below it, inner first
// (as a poster, only the Sun's edge at the left, and the dwarf planets in a line of their own below). Every body keeps
// its id, so who holds what and the lanes between them stay; distances from the Sun stay true for the panels.
//
// It is one picture in the map's own units: where a body stands and how large it is drawn are both in them, so two
// bodies clear of each other are so at every zoom and turn, in a window of any shape, in shots and exports alike.
// (Before D5000 places were in the map's units and sizes in the screen's pixels: the two never fitted for long.)
// The row lies along y = 0 with its middle at the origin: a view with no place of its own shows the whole of it.
import type { Instant } from '../core-time/index.ts';
import type { Camera } from '../render-engine/camera.ts';
import type { Star, StarCatalogue } from './catalogue.ts';
import { BODIES, MOONS, RADIUS_KM, bodyAt, centuriesSinceJ2000, type Body } from './solar.ts';
import { DEFAULT_SKY, presetLook, type SkyLook } from './sky-look.ts';
import { ownFrame, type SpaceView, type Vec3 } from './space-view.ts';

/** From body to body at even steps (map units), the row's length at a Spacing of 100 %, and the map's radius. */
export const ROW_STEP = 10;
const LONG = BODIES.length * ROW_STEP;
export const ROW_RADIUS = 33;
/** How far below its planet the first moon stands, from moon to moon, and how far down the dwarf planets' line is: at least. */
const MOON_FIRST = 4.6, MOON_STEP = 3.4, DWARFS_DOWN = 6;
/** What the Sun's edge takes of a poster's row, at its left. */
const SUN_EDGE = 5.5;
/** The gaps between the bodies, all together, when the sizes fit (a share of the row's length); and the least each may be. */
const GAPS = 0.27, LEAST_GAP = 0.006;
/** A body's `size` (design pixels) in map units: as a picture 1920 by 1080 showed it before D5000. */
const SIZE_UNIT = ROW_RADIUS / (1080 * 0.46);
/** How much larger than its `size` a body is drawn when photographed. */
const PHOTO_SIZE = 1.25;
/** Saturn's rings, in its radii: how far out they reach, and how much of that is seen from the side (they are tipped). */
export const RINGS = { out: 2.3, tilt: 0.32 };

/**
 * Sizes: as drawn before (picked to read well), all alike, true to each other, or compressed (by the square root);
 * or as a poster (D208): true to each other, the Sun too (only its edge showing at the left), and the dwarf planets
 * (Ceres, Pluto, Eris) in a line of their own below.
 */
export type RowSizes = 'styled' | 'equal' | 'true' | 'compressed' | 'poster';
/** Spacing: even, true to the distances from the Sun, or compressed (by the square root). */
export type RowSpacing = 'even' | 'true' | 'compressed';
/** A row's settings: how sizes and spacing are worked out, how much larger and how far apart than that (D216), which moons. */
export interface SolarRow {
  sizes: RowSizes; spacing: RowSpacing; moons: 'all' | 'none' | 'chosen'; chosen: number[];
  /** How much larger every body is drawn: 1 as large as fits (`fitted`), or as before D5000. */
  scale: number;
  /** How far apart they stand: 1 the row as long as it is made. */
  gap: number;
  /**
   * No overlapping (D5000): even spacing leaves the same gap between every two neighbours, edge to edge; at the
   * distances from the Sun, a body that would stand on the one before it moves out until it is clear. Off: every
   * body's middle exactly at its place, whatever it covers.
   */
  apart: boolean;
  /** Whether `scale` counts from the size that fits (D5000) or, in a row kept from before, from the size bodies had then. */
  fitted: boolean;
}
/** A row nobody chose anything for (a map made before D192). */
export const DEFAULT_SOLAR_ROW: SolarRow = { sizes: 'styled', spacing: 'even', moons: 'all', chosen: [], scale: 1, gap: 1, apart: true, fitted: false };
/** A new map's row (D208, D5000): a poster, its sizes as large as fit, no two bodies touching. */
export const NEW_SOLAR_ROW: SolarRow = { sizes: 'poster', spacing: 'even', moons: 'none', chosen: [], scale: 1, gap: 1, apart: true, fitted: true };
/** The range of the size and spacing multiples (D216). */
export const ROW_SCALE = { min: 0.1, max: 10 }, ROW_GAP = { min: 0.25, max: 6 };
const within = (v: number, r: { min: number; max: number }) => Math.max(r.min, Math.min(r.max, v));

/** A side-by-side solar system's settings as stored, checked. */
export function solarRowOf(v: unknown): SolarRow {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<SolarRow>;
  const ids = new Set(MOONS.map((m) => m.id));
  const num = (x: unknown, r: { min: number; max: number }) => (typeof x === 'number' && Number.isFinite(x) ? within(x, r) : 1);
  const row: SolarRow = {
    sizes: (['styled', 'equal', 'true', 'compressed', 'poster'] as const).includes(o.sizes as RowSizes) ? (o.sizes as RowSizes) : 'styled',
    spacing: (['even', 'true', 'compressed'] as const).includes(o.spacing as RowSpacing) ? (o.spacing as RowSpacing) : 'even',
    moons: o.moons === 'none' || o.moons === 'chosen' ? o.moons : 'all',
    chosen: Array.isArray(o.chosen) ? [...new Set(o.chosen.filter((x): x is number => typeof x === 'number' && ids.has(x)))] : [],
    scale: num(o.scale, ROW_SCALE), gap: num(o.gap, ROW_GAP), apart: o.apart !== false, fitted: o.fitted === true,
  };
  // (A map made before D5000 whose row nobody changed is seen as a new map's is.)
  if (o.fitted === undefined && row.apart && row.sizes === 'poster' && row.spacing === 'even' && row.moons === 'none' && row.scale === 1 && row.gap === 1) return { ...NEW_SOLAR_ROW, chosen: row.chosen };
  return row;
}

/** The dwarf planets shown in a poster row besides Pluto (D208): only there. Mean distances from the Sun (au). */
export const DWARFS: Array<{ id: number; name: string; color: string; au: number }> = [
  { id: 101, name: 'Ceres', color: '#a8a29a', au: 2.7675 },
  { id: 102, name: 'Eris', color: '#dcd6cf', au: 67.86 },
];

/**
 * How large a body is drawn beside the others: true sizes have Jupiter 13 and the rest to scale (the Sun held at three
 * Jupiters, or as a poster to scale too); compressed by the square root of that; equal all alike; styled as before.
 */
export function rowSize(id: number, sizes: RowSizes, styled: number): number {
  const rel = (RADIUS_KM[id] ?? 1000) / RADIUS_KM[5];
  if (sizes === 'styled') return styled;
  if (sizes === 'equal') return id === 0 ? 9 : id > 10 ? 3 : 6;
  if (sizes === 'true') return id === 0 ? 39 : 13 * rel;
  if (sizes === 'poster') return 13 * rel;
  return id === 0 ? 26 : Math.max(id > 10 ? 1.2 : 2, 13 * Math.sqrt(rel));
}
const styledSize = (id: number): number => (id === 0 ? 15 : id > 100 ? 2 : id > 10 ? 2.8 : BODIES[id - 1].size * 1.5);

/** What the row takes of how the map looks: its Size, its bodies' shape, and whether they are photographed. */
export type RowLook = Pick<SkyLook, 'preset' | 'size' | 'shape' | 'photo'>;
/** How far each shape reaches from its middle, in its radii: along the row, and up and down (they turn with the row). */
const SHAPE_REACH: Partial<Record<SkyLook['shape'], [number, number]>> = { soft: [1.4, 1.4], sparkle4: [1.9, 1.9], sparkle6: [1.56, 1.8], diamond: [1, 1.35], square: [0.9, 0.9], dot: [0.55, 0.55], ring: [1.35, 1.35], cross: [1.7, 1.7] };
/** How far a body reaches along the row, in its radii: Saturn with its rings, and the shapes that have points (a poster's Sun, `limb`, is round in every look). */
export function rowReach(id: number, look: Pick<SkyLook, 'shape' | 'photo'>, limb = false): number {
  if (limb) return 1;
  if (look.photo) return id === 6 ? RINGS.out : 1;
  return SHAPE_REACH[look.shape]?.[0] ?? 1;
}
/** How far it reaches up and down from the row, in its radii. */
export const rowRise = (look: Pick<SkyLook, 'shape' | 'photo'>): number => (look.photo ? 1 : SHAPE_REACH[look.shape]?.[1] ?? 1);

/** The planets standing in the row itself (as a poster, Pluto is with the dwarf planets below). */
const lineOf = (sizes: RowSizes): Body[] => (sizes === 'poster' ? BODIES.filter((b) => b.id !== 9) : BODIES);
const FAR = Math.max(...BODIES.map((b) => b.el[0]));
/** How far along the row a distance from the Sun is (0 the Sun, 1 Pluto). */
const share = (au: number, spacing: RowSpacing) => (spacing === 'true' ? au / FAR : Math.sqrt(au / FAR));
/** Where the bodies stand along the row, how long it came out, where its Sun ends, and where each planet's distance alone would have it. */
interface Along { x: Map<number, number>; long: number; edge: number; wanted: Map<number, number> }

/** Where each body of the row stands along it, at a Spacing of 100 %, its Sun's left end (as a poster, its edge's strip) at 0. */
function along(row: Pick<SolarRow, 'sizes' | 'spacing' | 'apart'>, half: (id: number) => number): Along {
  const poster = row.sizes === 'poster', even = row.spacing === 'even', line = lineOf(row.sizes), n = line.length;
  const x = new Map<number, number>(), wanted = new Map<number, number>();
  if (!row.apart) {
    // Each middle exactly at its place: counted from the Sun's middle, a poster's distances from its edge.
    const edge = poster ? SUN_EDGE : half(0), from = poster && !even ? edge : 0;
    x.set(0, edge - half(0));
    line.forEach((b, i) => x.set(b.id, from + (LONG - from) * (even ? (i + 1) / BODIES.length : share(b.el[0], row.spacing))));
    return { x, long: LONG, edge, wanted: x };
  }
  const strip = SUN_EDGE / LONG;
  if (even) {
    // The same gap between every two, edge to edge; the row grows only when the least gap is not left.
    const bodies = line.reduce((w, b) => w + 2 * half(b.id), poster ? 0 : 2 * half(0));
    const long = Math.max(LONG, bodies / (1 - n * LEAST_GAP - (poster ? strip : 0)));
    const edge = poster ? strip * long : 2 * half(0), gap = (long - bodies - (poster ? edge : 0)) / n;
    x.set(0, edge - half(0));
    let at = edge;
    for (const b of line) { at += gap + half(b.id); x.set(b.id, at); at += half(b.id); }
    return { x, long, edge, wanted: x };
  }
  // At the distances from the Sun (a poster's: from its edge), each moved out until it is clear of the one before.
  let long = LONG, edge = 0;
  for (let pass = 0; pass < 8; pass++) {
    edge = poster ? strip * long : 2 * half(0);
    x.set(0, edge - half(0));
    const from = poster ? edge : half(0), span = LONG - from - (poster ? 5.1 : half(9));
    let at = edge;
    for (const b of line) {
      const w = from + span * share(b.el[0], row.spacing), to = Math.max(w, at + LEAST_GAP * long + half(b.id));
      wanted.set(b.id, w); x.set(b.id, to);
      at = to + half(b.id);
    }
    if (Math.abs(Math.max(LONG, at) - long) < 1e-6) break;
    long = Math.max(LONG, at);
  }
  return { x, long, edge, wanted };
}

const fittingKept = new Map<string, number>();
/**
 * The size that fits (map units to a `size` of 1, at a Spacing of 100 %): evenly spaced, the gaps take a quarter of the
 * row and the bodies the rest; at the distances from the Sun, as large as leaves the outer planets at their places and
 * the inner ones near theirs.
 */
function fittingSize(row: Pick<SolarRow, 'sizes' | 'spacing'>, look: RowLook): number {
  const key = `${row.sizes}|${row.spacing}|${look.photo}|${look.photo ? '' : look.shape}`, kept = fittingKept.get(key);
  if (kept !== undefined) return kept;
  const one = (id: number) => rowSize(id, row.sizes, styledSize(id)) * rowReach(id, look), poster = row.sizes === 'poster';
  let k: number;
  if (row.spacing === 'even') k = ((1 - GAPS) * LONG - (poster ? SUN_EDGE : 0)) / (lineOf(row.sizes).reduce((w, b) => w + 2 * one(b.id), poster ? 0 : 2 * one(0)));
  else {
    const fine = (size: number) => { const a = along({ ...row, apart: true }, (id) => one(id) * size); return [...a.wanted].every(([id, w]) => a.x.get(id)! - w <= (id < 5 ? 0.06 * LONG : 0.003 * LONG)); };
    let lo = 0, hi = 2;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (fine(mid)) lo = mid; else hi = mid; }
    k = lo;
  }
  fittingKept.set(key, k);
  return k;
}
/** The size at which no gap can be made smaller: larger, the row only gets longer with its bodies. */
const tightestSize = (row: Pick<SolarRow, 'sizes'>, look: RowLook): number => {
  const one = (id: number) => rowSize(id, row.sizes, styledSize(id)) * rowReach(id, look), poster = row.sizes === 'poster', line = lineOf(row.sizes);
  return (LONG * (1 - line.length * LEAST_GAP) - (poster ? SUN_EDGE : 0)) / line.reduce((w, b) => w + 2 * one(b.id), poster ? 0 : 2 * one(0));
};
/** The look's own Size (Looks, Stars): a share of what the look came with, for a row whose sizes fit whatever the look. */
const lookShare = (look: RowLook) => look.size / presetLook(look.preset).size;
/** A row's size as drawn: map units to a `size` of 1. */
const drawnSize = (row: SolarRow, look: RowLook) => (row.fitted ? fittingSize(row, look) * lookShare(look) : SIZE_UNIT * look.size * (look.photo ? PHOTO_SIZE : 1)) * row.scale;

/** The row laid out: its bodies, the lines between them, and how much of the map the whole of it takes (map units, with its margins). */
export interface LaidRow { cat: StarCatalogue; lines: Array<{ color: string; points: Vec3[] }>; fit: [number, number] }

export function solarRow(t: Instant, given: Partial<SolarRow> = DEFAULT_SOLAR_ROW, look: RowLook = DEFAULT_SKY): LaidRow {
  const row: SolarRow = { ...DEFAULT_SOLAR_ROW, ...given }, poster = row.sizes === 'poster', g = row.gap;
  // Worked out at a Spacing of 100 %, and then made as many times larger, sizes and all.
  const k = drawnSize(row, look) / g;
  const radius = (id: number) => rowSize(id, row.sizes, styledSize(id)) * k, half = (id: number) => radius(id) * rowReach(id, look, poster && id === 0), rise = (id: number) => radius(id) * rowRise(look);
  const a = along(row, half), q = a.long / LONG, line = lineOf(row.sizes);
  const shown = MOONS.filter((m) => row.moons === 'all' || (row.moons === 'chosen' && row.chosen.includes(m.id)));
  const at = new Map<number, [number, number]>([...a.x].map(([id, x]) => [id, [x, 0]]));
  /** A planet's moons in a column below it: clear of it, and of each other. */
  const column = (planet: number, first: number) => {
    const [x, y0] = at.get(planet)!;
    let y = y0, above = rise(planet), step = first * q, room = 0.9 * q;
    for (const m of shown.filter((v) => v.planet === planet).sort((v, w) => v.days - w.days)) {
      y -= Math.max(step, above + rise(m.id) + room);
      at.set(m.id, [x, y]);
      above = rise(m.id); step = MOON_STEP * q; room = 0.6 * q;
    }
  };
  for (const b of line) column(b.id, MOON_FIRST);
  // (Half a short name's width where the whole row is in view: what a dwarf planet's place leaves for its name.)
  const nameHalf = 1.7 * q;
  let lowest = Math.max(0, ...shown.filter((m) => at.has(m.id)).map((m) => -at.get(m.id)![1] + rise(m.id) + 0.6 * q));
  if (poster) {
    // Ceres between Mars and Jupiter, Pluto past Neptune, Eris past Pluto: in one line below, clear of what hangs there.
    const from = a.x.get(4)! + half(4), to = a.x.get(5)! - half(5), mid = (from + to) / 2, even = row.spacing === 'even';
    const ceres = !row.apart ? (even ? 4.5 * ROW_STEP : a.edge + (LONG - a.edge) * share(DWARFS[0].au, row.spacing)) : even ? mid : Math.max(Math.min(mid, from + nameHalf), Math.min(Math.max(mid, to - nameHalf), a.edge + (LONG - a.edge - 5.1) * share(DWARFS[0].au, row.spacing)));
    const pluto = !row.apart ? (even ? 8.6 * ROW_STEP : LONG) : even ? a.long - 4.6 * q : Math.max(LONG - 5.1, a.x.get(8)! + 0.4 * q), eris = !row.apart ? pluto + 0.8 * ROW_STEP : pluto + 3.3 * q;
    let down = DWARFS_DOWN * q;
    for (const [id, x] of [[101, ceres], [9, pluto], [102, eris]] as const) {
      const w = Math.max(half(id), nameHalf);
      for (const b of line) {
        const reach = Math.max(rise(b.id), radius(b.id) * (look.photo ? 1 : rowReach(b.id, look))) + 0.4 * q, aside = Math.max(0, Math.abs(a.x.get(b.id)! - x) - w);
        if (aside < reach) down = Math.max(down, Math.sqrt(reach * reach - aside * aside) + rise(id) + 0.3 * q);
      }
      // (A moon with its name to the right of it.)
      for (const m of shown) { const p = at.get(m.id); if (p && x + w > p[0] - half(m.id) - 0.4 * q && x - w < p[0] + half(m.id) + 4 * q) down = Math.max(down, -p[1] + rise(m.id) + rise(id) + 1.1 * q); }
    }
    at.set(101, [ceres, -down]); at.set(9, [pluto, -down]); at.set(102, [eris, -down]);
    column(9, MOON_STEP);
    lowest = Math.max(lowest, down + 1.8 * q, ...(at.has(91) ? [-at.get(91)![1] + rise(91) + 0.6 * q] : []));
  }

  // How much of the map the whole takes: from the Sun's end (a poster's Sun runs on past the edge) to the last body, with
  // a margin; above and below the row's own line alike, so that the line runs through the middle and the row turns round it.
  const inLine = [0, ...line.map((b) => b.id)], tall = Math.max(...inLine.filter((id) => !(poster && id === 0)).map(rise));
  const left = poster ? 0 : Math.min(...inLine.map((id) => at.get(id)![0] - half(id)));
  // (A moon's name stands to the right of it: Pluto's, at the end of the row, is in view too.)
  const right = Math.max(...line.map((b) => at.get(b.id)![0] + half(b.id)), ...(poster ? [9, 101, 102].map((id) => at.get(id)![0] + Math.max(half(id), 1.3 * q)) : []), ...shown.map((m) => at.get(m.id)![0] + half(m.id) + 3.6 * q));
  const margin = 0.03 * (right - left), centred = !poster && !row.apart;
  const wide = centred ? 2 * Math.max(LONG / 2 - left, right - LONG / 2) + 2 * margin : right - left + (poster ? 1 : 2) * margin;
  const middle = centred ? LONG / 2 : poster ? left + wide / 2 : (left + right) / 2;
  const fit: [number, number] = [wide * g, (2 * Math.max(tall + 3.4 * q, lowest) + margin) * g];

  /** What a realm holding a body takes in (D132): the body and a little round it, Saturn's rings too; neighbours held by one realm join. */
  const space = (id: number, r: number, more: number): Array<[number, number, number]> => (id === 6 && look.photo ? [[0, 0, r + more], [-1.5 * r, 0, 0.8 * r + more], [1.5 * r, 0, 0.8 * r + more]] : [[0, 0, r * rowReach(id, look) + more]]);
  const T = centuriesSinceJ2000(t), one = SIZE_UNIT * look.size * (look.photo ? PHOTO_SIZE : 1);
  const place = (id: number, more: Pick<Star, 'name' | 'alt' | 'dist' | 'absmag' | 'spect'> & Partial<Star>): Star => {
    const [x, y] = at.get(id)!, r = radius(id) * g;
    return { id, x: (x - middle) * g, y: y * g, z: 0, system: 0, size: r / one, radius: r, space: space(id, r, (more.around === undefined ? 2.6 : 2) * q * g), ...(more.limb ? {} : { close: (6 * r) / fit[0] }), ...more };
  };
  const stars: Star[] = [place(0, { name: 'Sun', alt: '', dist: 0, absmag: 4.83, spect: 'G2V', color: '#ffd76a', ...(poster ? { limb: true } : {}) })];
  for (const b of BODIES) stars.push(place(b.id, { name: b.name, alt: '', dist: Math.hypot(...bodyAt(b, T)), absmag: 0, spect: '', color: b.color, ...(poster && b.id === 9 ? { dwarf: true } : {}) }));
  if (poster) for (const d of DWARFS) stars.push(place(d.id, { name: d.name, alt: 'a dwarf planet', dist: d.au, absmag: 0, spect: '', color: d.color, dwarf: true }));
  for (const m of shown) { const planet = stars[m.planet]; stars.push(place(m.id, { name: m.name, alt: `a moon of ${planet.name}`, dist: planet.dist, absmag: 0, spect: '', color: m.color, kind: 'moon', minor: true, around: m.planet })); }
  const cat: StarCatalogue = { radiusLy: ROW_RADIUS, stars, byId: new Map(stars.map((s) => [s.id, s])) };
  return { cat, lines: solarRowLines(cat), fit };
}

export const solarRowCatalogue = (t: Instant, given: Partial<SolarRow> = DEFAULT_SOLAR_ROW, look: RowLook = DEFAULT_SKY): StarCatalogue => solarRow(t, given, look).cat;

/** The lines of the side-by-side solar system (D133): the row from the Sun to the last planet, and each planet's column of moons. */
export function solarRowLines(cat: StarCatalogue): Array<{ color: string; points: Vec3[] }> {
  const sun = cat.byId.get(0)!, last = [...BODIES].reverse().map((b) => cat.byId.get(b.id)!).find((s) => !s.dwarf)!;
  const out: Array<{ color: string; points: Vec3[] }> = [{ color: 'rgba(170,190,220,0.6)', points: [[sun.x, sun.y, 0], [last.x, last.y, 0]] }];
  for (const b of BODIES) {
    const moons = cat.stars.filter((s) => s.around === b.id);
    if (!moons.length) continue;
    const p = cat.byId.get(b.id)!, low = Math.min(...moons.map((m) => m.y));
    out.push({ color: 'rgba(170,190,220,0.45)', points: [[p.x, p.y, 0], [p.x, low, 0]] });
  }
  return out;
}

// ---------------------------------------------------------------- fitting (D216, D5000)

/** A row kept from before D5000, its sizes as they are, told as a row whose sizes count from what fits. */
export const fittedRow = (row: SolarRow, look: RowLook): SolarRow => (row.fitted ? row : { ...row, fitted: true, scale: within(drawnSize(row, look) / (fittingSize(row, look) * lookShare(look)), ROW_SCALE) });

/** How large (`scale`) the bodies are when they fit: as large as reads well with this spacing; at their exact places, as large as no two touch. */
export function fitRowScale(row: SolarRow, look: RowLook): number {
  const most = row.gap / lookShare(look);
  if (row.apart) return within(most, ROW_SCALE);
  const clear = (scale: number) => {
    const k = drawnSize({ ...row, fitted: true, scale }, look) / row.gap, half = (id: number) => rowSize(id, row.sizes, styledSize(id)) * k * rowReach(id, look, row.sizes === 'poster' && id === 0);
    const { x } = along(row, half), ids = [...x.keys()];
    return ids.every((i, m) => ids.slice(m + 1).every((j) => Math.abs(x.get(i)! - x.get(j)!) >= half(i) + half(j) + LEAST_GAP * LONG * 0.5));
  };
  let lo = 0, hi = most * 2;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (clear(mid)) lo = mid; else hi = mid; }
  return within(lo, ROW_SCALE);
}
/** How large the bodies can be before the row only gets longer with them (`scale`), and how near they can stand (`gap`): the ends of the two sliders. */
export function rowLimits(row: SolarRow, look: RowLook): { scale: number; gap: number } {
  if (!row.apart) return { scale: ROW_SCALE.max, gap: ROW_GAP.min };
  const most = tightestSize(row, look) / (fittingSize(row, look) * lookShare(look));
  return { scale: within(most * row.gap, ROW_SCALE), gap: within(row.scale / most, ROW_GAP) };
}

/** Pixels to a map unit for the whole row to be in view, `turn` degrees round, in a view `w` by `h` pixels. */
export function wholeRow(fit: readonly [number, number], w: number, h: number, turn = 0): number {
  const c = Math.abs(Math.cos((turn * Math.PI) / 180)), s = Math.abs(Math.sin((turn * Math.PI) / 180));
  return Math.min(w / (fit[0] * c + fit[1] * s), h / (fit[0] * s + fit[1] * c));
}

/**
 * How far apart (`gap`) the bodies must stand for the whole row to fill a view `w` by `h` pixels with each of them as
 * large as it is seen now, at `scale` pixels to a map unit; as near as they can stand where that is not room enough.
 */
export function fitRowGap(t: Instant, row: SolarRow, look: RowLook, w: number, h: number, scale: number): number {
  const seen = (gap: number) => wholeRow(solarRow(t, { ...row, gap }, look).fit, w, h);
  const nearest = rowLimits(row, look).gap, want = Math.min(scale, seen(nearest) * (1 - 1e-6));
  if (seen(ROW_GAP.max) >= want) return ROW_GAP.max;
  let lo = nearest, hi: number = ROW_GAP.max;
  for (let i = 0; i < 40; i++) { const mid = Math.sqrt(lo * hi); if (seen(mid) >= want) lo = mid; else hi = mid; }
  return lo;
}

// ---------------------------------------------------------------- moving about the row (D5000)

/**
 * What the row turns round when it is not seen whole: the body in the middle of the view, else the point of the row (or
 * of a planet's column of moons) nearest it; null when none of it is anywhere near.
 */
export function rowPivot(view: SpaceView, cat: StarCatalogue, lines: Array<{ points: Vec3[] }>): Vec3 | null {
  const o = ownFrame(view), cx = o.x + o.w / 2, cy = o.y + o.h / 2;
  let best: Vec3 | null = null, d = Math.max(o.w, o.h) * 0.6, held = Infinity;
  for (const l of lines) for (let i = 0; i + 1 < l.points.length; i++) {
    const a = l.points[i], b = l.points[i + 1], p = view.project(a), q = view.project(b);
    if (!p || !q) continue;
    const dx = q[0] - p[0], dy = q[1] - p[1], n = dx * dx + dy * dy, f = n ? Math.max(0, Math.min(1, ((cx - p[0]) * dx + (cy - p[1]) * dy) / n)) : 0;
    const far = Math.hypot(p[0] + dx * f - cx, p[1] + dy * f - cy);
    if (far < d) { d = far; best = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 0]; }
  }
  for (const s of cat.stars) {
    // (Not a poster's Sun: its middle is far off to the left, only its edge is in the picture.)
    const p = s.limb ? null : view.project([s.x, s.y, s.z]);
    if (!p) continue;
    const r = Math.max((s.radius ?? 0) * view.scale, 6 * view.unit), far = Math.hypot(p[0] - cx, p[1] - cy) - r;
    if (far <= 0 ? r < held : held === Infinity && far + r < d) { best = [s.x, s.y, s.z]; d = far + r; if (far <= 0) held = r; }
  }
  return best;
}

/** A turn held where the row stands level or upright: a little of the drag gives nothing there, and the next few degrees make it up. */
const HOLD = 1.2, HOLD_TO = 5;
const heldTurn = (turn: number): number => { const right = Math.round(turn / 90) * 90, d = turn - right, m = Math.abs(d); return m >= HOLD_TO ? turn : right + Math.sign(d) * Math.max(0, m - HOLD) * (HOLD_TO / (HOLD_TO - HOLD)); };
const freeTurn = (held: number): number => { const right = Math.round(held / 90) * 90, d = held - right, m = Math.abs(d); return m >= HOLD_TO || m < 1e-9 ? held : right + Math.sign(d) * (HOLD + m * ((HOLD_TO - HOLD) / HOLD_TO)); };
/**
 * The row turned by a drag from (x0, y0) to (x1, y1), as far round as the pointer went round what it turns about: seen
 * whole, the middle of the row, and it stays whole in view; closed in on, `pivot`, which stays where it is on the screen
 * with everything as large as it was. `reach`: how far the map reaches (makeSpaceView's radius) at a turn.
 */
export function turnRow(cam: Camera, view: SpaceView, pivot: Vec3 | null, reach: (turn: number) => number, x0: number, y0: number, x1: number, y1: number): Camera {
  const o = ownFrame(view), whole = !cam.target && !cam.zoom, mid: [number, number] = [o.x + o.w / 2, o.y + o.h / 2];
  const p = (!whole && pivot && view.project(pivot)) || [...mid, 1];
  // (Taken hold of close to what it turns about, the pointer would swing it wildly: as if taken a little further out.)
  let ax = x0 - p[0], ay = y0 - p[1];
  const far = Math.hypot(ax, ay), least = 60;
  if (far < least) { const f = far > 1 ? least / far : 0; ax = f ? ax * f : least; ay *= f; }
  const by = Math.atan2(ay + y1 - y0, ax + x1 - x0) - Math.atan2(ay, ax);
  const turn = ((((heldTurn(freeTurn(cam.rotation) + (by * 180) / Math.PI) % 360) + 540) % 360) - 180) + 0;
  if (whole) return { ...cam, rotation: turn };
  const at = pivot && view.project(pivot) ? pivot : view.target, sx = p[0] - mid[0], sy = p[1] - mid[1];
  const c = Math.cos((turn * Math.PI) / 180), s = Math.sin((turn * Math.PI) / 180);
  const target: Vec3 = [at[0] - (sx * c + sy * s) / view.scale, at[1] + (-sx * s + sy * c) / view.scale, 0];
  return { ...cam, rotation: turn, zoom: cam.zoom + Math.log2(reach(turn) / reach(cam.rotation)), target };
}

/**
 * The view kept where it was after the row was laid out anew (its sizes, spacing or moons changed): seen whole it stays
 * whole; closed in on, the body nearest its middle stays in its place and the picture as large as it was.
 */
export function followRow(cam: Camera, before: LaidRow, after: LaidRow, w: number, h: number): Camera {
  if (!cam.target) return cam;
  const [x, y] = cam.target;
  let best: Star | null = null, d = Infinity;
  for (const s of before.cat.stars) { const far = Math.hypot(s.x - x, s.y - y) - (s.radius ?? 0); if (!s.limb && far < d && after.cat.byId.has(s.id)) { d = far; best = s; } }
  const to = best && after.cat.byId.get(best.id)!;
  return { ...cam, target: to ? [x + to.x - best!.x, y + to.y - best!.y, 0] : cam.target, zoom: cam.zoom + Math.log2(wholeRow(before.fit, w, h, cam.rotation) / wholeRow(after.fit, w, h, cam.rotation)) };
}
