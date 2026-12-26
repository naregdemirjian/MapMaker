// The user's own solar system for the globe (D1150), read from the project: which system a map stands in; the list
// of its worlds and their maps; the whole as one space (src/globe3d/system-view.ts), with true sizes or enlarged ones;
// its orbits' lines; and a world's face as a ball, a small picture of its own map. Reads only, changes nothing, and
// knows nothing of the open map or the store: every map of the project alike. (With the open map: globe-system-state.ts.)
import type { World } from '../world-model/world.ts';
import type { MapSpaceRow } from '../world-model/schema.ts';
import type { Instant } from '../core-time/index.ts';
import { linkOf, mapsOfThing } from '../domain/links.ts';
import { ownSystemOn } from '../domain/own-system.ts';
import { ownCatalogue, ownOrbits, ownRadius, ownScalePoint, placesAt, type OwnBody, type OwnSystem } from '../space/own-system.ts';
import { AU_KM, type Vec3 } from '../globe3d/astro.ts';
import { earthWorn, inventedWorld, type InventedSpec } from '../globe3d/worlds.ts';
import type { StarOf } from '../globe3d/bodies.ts';
import type { Listed, Seat, Space } from '../globe3d/system-view.ts';
import { instantOf, systemRound } from './globe-bodies.ts';
import { isEarthMap, isInventedMap, specOf } from './globe-paint.ts';

/** Sizes as they are, or the bodies large and their distances drawn together, as on the system's own map. */
export type Sizes = 'true' | 'enlarged';

// ---------------------------------------------------------------- the system and its list
/** The solar system of the user's own a map stands in: the map itself, or the one it is linked to as a planet or moon there (`home`: which). Null: none. */
export function systemHere(world: World, space: MapSpaceRow | null | undefined): { on: MapSpaceRow; sys: OwnSystem; home: number | null } | null {
  const own = ownSystemOn(space);
  if (space && own) return { on: space, sys: own, home: null };
  const l = linkOf(world, space), sys = l?.link.kind === 'body' ? ownSystemOn(l.on) : null, body = l?.link.body;
  return l && sys && sys.bodies.some((b) => b.id === body && b.kind !== 'star') ? { on: l.on, sys, home: body! } : null;
}

/** (D1187) Whether the globe can wear a map as one of a system's worlds: an invented planet's, or the real Earth's. */
const canWear = (m: MapSpaceRow | null | undefined): m is MapSpaceRow => isInventedMap(m) || isEarthMap(m);
/** The map linked to a body of a system (the first in the project's order; one of an invented planet before any other: the globe can wear that; then one of the real Earth). */
export function mapOfBody(world: World, on: string, body: number): MapSpaceRow | null {
  const maps = mapsOfThing(world, { body, name: '' }, on);
  return maps.find(isInventedMap) ?? maps.find(isEarthMap) ?? maps[0] ?? null;
}

/** The bodies of a system for the list of its worlds (`worldList`). */
export function listedOf(world: World, on: MapSpaceRow): Listed[] {
  return (ownSystemOn(on)?.bodies ?? []).map((b) => {
    const map = b.kind === 'star' ? null : mapOfBody(world, on.id, b.id);
    return { id: b.id, name: b.name, kind: b.kind, around: b.around, au: b.orbit.au, map: map?.id ?? null, worn: canWear(map) };
  });
}

// ---------------------------------------------------------------- the system as one space
/** A body no one made, to ask for a system as seen from none of its own (a system may hold nothing but a star). */
const NOBODY: OwnBody = { id: -1, kind: 'planet', name: '', around: 0, orbit: { au: 1, e: 0, tilt: 0, node: 0, peri: 0, start: 0 }, radiusKm: 1, color: '#000000' };
/** The number of the light lent to a system that has no star (`lent`). */
export const LENT = 0;

export interface OwnSpace {
  space: Space;
  /** A world's globe in it: that of the map linked to the body (null: a star, or a body whose map the globe cannot wear). */
  seat(id: number): Seat | null;
  /** The orbits' lines at a moment (ms), each running through its body: km from the middle; the body and what it goes round. */
  lines(time: number): Array<{ id: number; around: number; color: string; points: Vec3[] }>;
  /** The system has no star: its worlds are lit by one lent to it (`LENT`), as the first world with a map has it, else as the Sun. */
  lent: StarOf | null;
}

/**
 * A system of the project as one space. `sizes` 'enlarged': the bodies large, their distances drawn together (`enlargedOf`).
 * `spec`: how a map's planet is read (its size, day, year, star and air: globe-paint.ts). (D1200) `rings`: how far out a body's rings
 * reach (its radii), for the room they need there.
 */
export function spaceOf(world: World, on: MapSpaceRow, sizes: Sizes = 'true', spec: (map: MapSpaceRow) => InventedSpec = specOf, rings: ReadonlyMap<number, number> = new Map()): OwnSpace | null {
  const sys = ownSystemOn(on);
  if (!sys) return null;
  const maps = new Map(sys.bodies.filter((b) => b.kind !== 'star').map((b) => [b.id, mapOfBody(world, on.id, b.id)])), mapOf = (id: number) => maps.get(id)?.id ?? null;
  const any = systemRound({ ...sys, bodies: [...sys.bodies, NOBODY] }, NOBODY.id, mapOf)!, big = sizes === 'enlarged' ? enlargedOf(sys, rings) : null;
  const worn = (id: number): MapSpaceRow | null => { const m = maps.get(id) ?? null; return canWear(m) ? m : null; };
  // (Without a star nothing would be seen. The planet maker gives each planet a star; one space has one light: the first's.)
  const first = sys.bodies.map((b) => worn(b.id)).find((m) => !!m), star = first ? spec(first).star : undefined;
  const lent: StarOf | null = any.stars.length ? null : { id: LENT, name: '', lightSun: star?.lightSun ?? 1, teffK: star?.teffK ?? 5772, massSun: star?.massSun ?? 1, seed: star?.seed ?? 1 };
  const reach = ownRadius(sys), places = (time: number): Map<number, Vec3> => {
    const p = big ? big.places(instantOf(time)) : any.places(time);
    p.delete(NOBODY.id);
    // (In the middle; beside it where a planet stands there.)
    if (lent) p.set(LENT, [...p.values()].some((q) => Math.hypot(...q) < 0.02 * AU_KM) ? [-reach * AU_KM, 0, 0] : [0, 0, 0]);
    return p;
  };
  const R = (id: number, km: number) => big?.radius.get(id) ?? km, seats = new Map<number, Seat | null>();
  return {
    space: {
      stars: lent ? [lent] : any.stars, bodies: any.bodies.filter((b) => b.id !== NOBODY.id).map((b) => ({ ...b, R: R(b.id, b.R) })), places,
      ...(big ? { even: true, starR: (id: number) => (id === LENT && lent ? 0.02 * reach * AU_KM : big.radius.get(id)), ownR: (id: number) => any.bodies.find((b) => b.id === id)?.R } : {}),
      ...(sys.bodies.length ? {} : { empty: true }),
    },
    seat: (id) => {
      if (!seats.has(id)) { const m = worn(id), round = m && systemRound(sys, id, mapOf); seats.set(id, m && round ? { world: isEarthMap(m) ? earthWorn(spec(m)) : inventedWorld(spec(m)), sys: { ...round, places } } : null); }
      return seats.get(id)!;
    },
    lines: (time) => {
      const t = instantOf(time), by = new Map(sys.bodies.map((b) => [b.id, b])), of = big?.points(t);
      return ownOrbits(sys, t, 'true', reach).map((o) => {
        const b = by.get(o.id)!;
        return { id: o.id, around: b.around, color: o.color, points: of ? of(b, o.points) : o.points.map((p) => [p[0] * AU_KM, p[1] * AU_KM, p[2] * AU_KM] as Vec3) };
      });
    },
    lent,
  };
}

type P3 = [number, number, number];
/** One dot of the sizes the system's own map draws its bodies with (own-system.ts), as a share of the space's reach. */
const DOT = 0.011;
/** Where the moons of an enlarged planet stand (its radii): the first, and the most from one to the next; at most so far in all. */
const STEP = { first: 2.1, next: 1.15, most: 6.6 };
/** The room an enlarged star keeps free about it for its glow (its radii). */
const GLOW = 1.7;
/**
 * The enlarged sizes: what goes round the middle stands where the system's own map draws it (distances by their square
 * root, `ownScalePoint`), as large against one another as that map's dots; what goes round a planet, or round a star that
 * is not in the middle, beside it, in its true direction, a step further out for each. (D1171) Where two would meet, the
 * room between their orbits is drawn wider, and the whole made to fit again (before, both were made small there: dots, no
 * map to be known on them); only worlds whose orbits cross are made small. (D1200) The first moon stands clear of rings.
 */
function enlargedOf(sys: OwnSystem, ringed: ReadonlyMap<number, number>): { radius: Map<number, number>; places(t: Instant): Map<number, Vec3>; points(t: Instant): (b: OwnBody, line: readonly P3[]) => Vec3[] } {
  const reach = ownRadius(sys), by = new Map(sys.bodies.map((b) => [b.id, b])), size = new Map(ownCatalogue(sys, instantOf(0), 'compressed', reach).stars.map((s) => [s.id, s.size ?? 3]));
  /** What a body stands beside (null: it goes round the middle, or round what stands still there). */
  const beside = (b: OwnBody): OwnBody | null => { const c = by.get(b.around); return c && c.id !== b.id && (c.orbit.au > 0 || c.kind !== 'star') ? c : null; };
  const under = (b: OwnBody) => sys.bodies.filter((x) => beside(x) === b).sort((p, q) => p.orbit.au - q.orbit.au || p.id - q.id);
  const step = (rank: number, n: number, of: OwnBody) => { const first = Math.max(STEP.first, (ringed.get(of.id) ?? 0) + 0.65); return first + rank * Math.min(STEP.next, (STEP.most - STEP.first) / Math.max(1, n - 1)); };
  const share = (b: OwnBody, of: OwnBody) => (of.kind === 'star' ? 0.3 : Math.max(0.14, Math.min(0.5, (b.radiusKm / Math.max(1, of.radiusKm)) ** 0.6)));
  const room = (b: OwnBody): number => { const u = under(b); return u.reduce((m, x, i) => Math.max(m, step(i, u.length, b) + share(x, b) * room(x)), Math.max(1, ringed.get(b.id) ?? 0)); };
  // About the middle: how near and far each is drawn, those whose orbits cross as one ring; from ring to ring the room their worlds need.
  const far = (au: number) => Math.hypot(...ownScalePoint([au, 0, 0], 'compressed', reach));
  const mid = sys.bodies.filter((b) => !beside(b)).map((b) => ({ b, lo: far(b.orbit.au * (1 - b.orbit.e)), hi: far(b.orbit.au * (1 + b.orbit.e)), r: (size.get(b.id) ?? 3) * DOT * reach }));
  const rings: Array<{ lo: number; hi: number; all: typeof mid }> = [];
  for (const m of [...mid].sort((p, q) => p.lo - q.lo)) { const last = rings[rings.length - 1]; if (last && m.lo <= last.hi) { last.hi = Math.max(last.hi, m.hi); last.all.push(m); } else rings.push({ lo: m.lo, hi: m.hi, all: [m] }); }
  for (const g of rings) if (g.all.length > 1) for (const m of g.all) m.r *= 0.3;
  const needs = (g: (typeof rings)[number]) => Math.max(...g.all.map((m) => m.r * Math.max(room(m.b), m.b.kind === 'star' ? GLOW : 1))), knots: Array<[was: number, is: number]> = [];
  let end = 0;
  rings.forEach((g, i) => { const p = rings[i - 1], lo = p ? end + Math.max(g.lo - p.hi, (needs(p) + needs(g)) / 0.92) : g.lo; end = lo + g.hi - g.lo; knots.push([g.lo, lo], [g.hi, end]); });
  const fit = end > 0 ? rings[rings.length - 1].hi / end : 1;
  /** How far from the middle what is that far on the system's own map is drawn. */
  const drawn = (d: number): number => {
    let i = 1; while (i < knots.length - 1 && d > knots[i][0]) i++;
    const [a, p] = knots[i - 1], [b, q] = knots[i];
    return fit * (d <= a ? (a > 0 ? (d * p) / a : p) : d >= b || b <= a ? q + d - b : p + ((q - p) * (d - a)) / (b - a));
  };
  const radius = new Map<number, number>(), off = new Map<number, number>();
  const size1 = (b: OwnBody, r: number, seen: number) => {
    radius.set(b.id, r * AU_KM);
    if (seen < 4) under(b).forEach((x, i, all) => { off.set(x.id, step(i, all.length, b) * r); size1(x, share(x, b) * r, seen + 1); });
  };
  for (const n of mid) size1(n.b, Math.max(n.r * fit, 1e-5 * reach), 0);
  const dir = (o: P3, d: number): P3 => { const l = Math.hypot(...o); return l > 0 ? [(o[0] / l) * d, (o[1] / l) * d, (o[2] / l) * d] : [d, 0, 0]; };
  const plus = (a: P3, b: P3): P3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], minus = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const round = (p: P3): P3 => { const d = Math.hypot(...p); return d > 0 ? dir(p, drawn(d)) : p; };
  const km = (p: P3): Vec3 => [p[0] * AU_KM, p[1] * AU_KM, p[2] * AU_KM];
  const draw = (t: Instant) => {
    const at = placesAt(sys, t) as Map<number, P3>;
    /** A place of a body's (true, au) as it is drawn: beside what it goes round, or about the middle. */
    const put = (b: OwnBody, p: P3): P3 => { const c = off.has(b.id) ? beside(b) : null; return c ? plus(put(c, at.get(c.id) ?? [0, 0, 0]), dir(minus(p, at.get(c.id) ?? [0, 0, 0]), off.get(b.id)!)) : round(ownScalePoint(p, 'compressed', reach) as P3); };
    return { at, put };
  };
  return {
    radius,
    places: (t) => { const { at, put } = draw(t); return new Map(sys.bodies.flatMap((b) => { const p = at.get(b.id); return p && p.every(Number.isFinite) ? [[b.id, km(put(b, p))] as [number, Vec3]] : []; })); },
    points: (t) => { const { put } = draw(t); return (b, line) => line.map((p) => km(put(b, p as P3))); },
  };
}

// ---------------------------------------------------------------- a world's face as a ball
/** How large a ball's face is (longitude -180 to 180 across, rows from the north). */
export const FACE_W = 512, FACE_H = 256;
/** What ground of a colour as the globe's picture has it sends back of the light (0 to 1), by its byte: the drawing's own reading of it (shaders.ts groundOf: the Blue Marble's stretch undone, D1021). */
const SENT = Float64Array.from({ length: 256 }, (_, v) => {
  const part = (from: number, to: number) => Math.min(Math.max(v - from, 0), to - from);
  return Math.min(0.94, (part(0, 110) * (30 / 110) + part(110, 160) * 0.6 + part(160, 210) * 1.2 + part(210, 240) * (70 / 30) + part(240, 255) * (65 / 15)) * (1.1 / 255));
});
const SRGB = Uint8Array.from({ length: 4096 }, (_, i) => { const x = (i / 4095) ** 2; return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)); });
const byte = (x: number) => SRGB[Math.round(Math.sqrt(Math.max(0, Math.min(1, x))) * 4095)];

/**
 * A world's face: the picture its globe wears (its ground's colours, its sea by its depth: globe-planet.ts) made small, as
 * the light each place sends back, the mean of all it stands for (written as sRGB, for a picture the card reads back
 * linear). `mean`: its mean light, each place by its area: the light a ball too small for a face is drawn with. (The clouds
 * its climate has on average in the month were tried over it and left out: an even grey veil in which no world is known.)
 */
export function faceOf(p: Picture, W = FACE_W, H = FACE_H): Face {
  const steps = faceSteps(p, W, H);
  for (;;) { const r = steps.next(); if (r.done) return r.value; }
}
interface Picture { width: number; height: number; data: Uint8ClampedArray | Uint8Array }
/** A ball's face, and its mean light. */
export interface Face { width: number; height: number; data: Uint8ClampedArray<ArrayBuffer>; mean: Vec3; /** (D1200) How much of each dot is water (0 to 255), where that was known; (D1207) whether clouds are on the picture. */ sea?: Uint8ClampedArray<ArrayBuffer>; clouded?: boolean }
/** (D1170) The same, a few milliseconds at a time, the page answering between. (D1200) `water`: where water stands (its red), on a picture of any size. */
export async function faceSoon(p: Picture, ms = 6, water?: Picture): Promise<Face> {
  const steps = faceSteps(p, FACE_W, FACE_H, water);
  for (let t = performance.now();;) {
    const r = steps.next();
    if (r.done) return r.value;
    if (performance.now() - t > ms) { await new Promise((go) => setTimeout(go, 0)); t = performance.now(); }
  }
}
function* faceSteps(p: Picture, W: number, H: number, water?: Picture): Generator<void, Face, void> {
  const data = new Uint8ClampedArray(W * H * 4), mean: Vec3 = [0, 0, 0], sea = water && new Uint8ClampedArray(W * H);
  let all = 0;
  // (Any size of picture: the places each dot takes in, whole ones; at least one.)
  const span = (i: number, n: number, of: number): [number, number] => { const a = Math.min(of - 1, Math.floor((i * of) / n)); return [a, Math.max(a + 1, Math.min(of, Math.floor(((i + 1) * of) / n)))]; };
  for (let y = 0; y < H; y++) {
    if (y % 4 === 3) yield;
    const [y0, y1] = span(y, H, p.height), area = Math.cos(((y + 0.5) / H - 0.5) * Math.PI);
    for (let x = 0; x < W; x++) {
      const [x0, x1] = span(x, W, p.width), c: Vec3 = [0, 0, 0], n = (x1 - x0) * (y1 - y0), o = 4 * (y * W + x);
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const q = 4 * (j * p.width + i); c[0] += SENT[p.data[q]]; c[1] += SENT[p.data[q + 1]]; c[2] += SENT[p.data[q + 2]]; }
      for (let k = 0; k < 3; k++) { const v = c[k] / n; data[o + k] = byte(v); mean[k] += v * area; }
      data[o + 3] = 255; all += area;
      if (sea) {
        const [r0, r1] = span(y, H, water.height), [c0, c1] = span(x, W, water.width); let wet = 0;
        for (let j = r0; j < r1; j++) for (let i = c0; i < c1; i++) wet += water.data[4 * (j * water.width + i)];
        sea[y * W + x] = wet / ((r1 - r0) * (c1 - c0));
      }
    }
  }
  return { width: W, height: H, data, mean: [mean[0] / all, mean[1] / all, mean[2] / all], ...(sea ? { sea } : {}) };
}
