// Star systems that ride the galaxy (systems 1 and names 2, D902; the plan D488, section 5, "Star systems ride the
// galaxy" and "Realms, lanes, names, undo"), for studio galaxies made after step 3b:
// 1. A system is its number: its own random numbers, from the star systems' seed and its number, so a new count
//    changes no other.
// 2. Carriers: the disc, each arm, the bar and the middle beyond its heart. Each system picks one by rendezvous hashing
//    on the carriers' keys, weighted by where the systems lie and by the parts' extent, never by light or look.
// 3. A system keeps its place on its carrier (along, across, up), so it rides it when the galaxy changes: one degree
//    more winding turns it with its arm.
// 4. Realms stay whole (`pinHeld`, at every change of a kept map): each held (or laned) system is kept on its carrier;
//    a realm (a holder's systems, apart where far apart) rides one carrier as one piece, from an anchor on its most
//    common carrier, turned as that carrier is there, so that it is never drawn out or cut; a removed carrier's realms
//    stay where they are and ride the nearest remaining one of its kind from then on. Held systems never switch to an
//    added part, and stay on the map when the count goes below them.
// 5. The arms' push is ported: the 3D draws each arm where its place, pushed about by a gentle noise, lies on the
//    spiral (galaxy-glsl.ts), so each system is drawn where its push takes it onto its place.
// 6. Each system's name comes from the names seed and its number alone (today's syllables, a frozen copy), never
//    shared with a smaller number's, so nothing but Other names renames one.
// Frozen with systems 1 and names 2 once released: a change is systems 2 or names 3.
import { SYSTEM_ID_BASE, type GalaxyArm } from './legacy/galaxy-v1.ts';
import { seeded, nameMaker } from './legacy/frozen.ts';
import type { Star, StarCatalogue } from './catalogue.ts';
import type { Vec3 } from './space-view.ts';
import { copyDesign, type GalaxyDesign, type PinEntry, type RealmAnchor } from './galaxy-design.ts';
import { hash4, type RideArm, type StudioModel } from './galaxy-shape.ts';
import { betaOfPlace, cornerFactor } from './galaxy-arms.ts';
import { warpZ } from './galaxy-side.ts';

const RAD = Math.PI / 180;
type Kind = 'arm' | 'disc' | 'bar' | 'middle';
/** A place on a carrier: along, across, up (in the carrier's own measures). */
export type Local = [number, number, number];

// ---------- The 3D's noise, ported (galaxy-glsl.ts, NOISE: keep them alike) ----------

function hsh(x: number): number {
  x = (x ^ (x >>> 16)) >>> 0; x = Math.imul(x, 0x7feb352d) >>> 0;
  x = (x ^ (x >>> 15)) >>> 0; x = Math.imul(x, 0x846ca68b) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}
const hsh2 = (cx: number, cy: number, s: number): number => hsh((Math.imul(cx, 0x8da6b343) ^ hsh((Math.imul(cy, 0xd8163841) ^ s) >>> 0)) >>> 0);
function g2(h: number, fx: number, fy: number): number {
  h &= 7;
  const u = h < 4 ? fx : fy, v = h < 4 ? fy : fx;
  return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? 0.5 * v : -0.5 * v);
}
/** The 3D's 2D gradient noise (noise2), in JavaScript. */
export function noise2(px: number, py: number, s: number): number {
  const ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy;
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10), ux = fade(fx), uy = fade(fy);
  const a = g2(hsh2(ix, iy, s), fx, fy), b = g2(hsh2(ix + 1, iy, s), fx - 1, fy);
  const d = g2(hsh2(ix, iy + 1, s), fx, fy - 1), e = g2(hsh2(ix + 1, iy + 1, s), fx - 1, fy - 1);
  const ab = a + (b - a) * ux, de = d + (e - d) * ux;
  return (ab + (de - ab) * uy) * 1.2;
}
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How the 3D pushes a place about (MAP_FS: "the place, pushed about a little so that nothing is a perfect spiral"). */
export function pushAt(m: StudioModel, x: number, y: number): [number, number] {
  const R = m.radiusLy, S = R / 60000, s = (Math.imul(m.ride.noise + 11, 7) + 1) >>> 0;
  const a = 13000 * S, b = 2600 * S;
  const w1x = noise2(x / a, y / a, s), w1y = noise2(x / a + 37.7, y / a - 11.3, s);
  const w2x = noise2(x / b + 5.1, y / b + 8.7, s), w2y = noise2(x / b - 21.4, y / b + 44.2, s);
  const push = smooth(0.05, 0.3, Math.hypot(x, y) / R);
  return [(w1x * 2300 + w2x * 260) * S * push, (w1y * 2300 + w2y * 260) * S * push];
}
/** Where a place is drawn: the point the push takes onto it (p + push(p) = q). */
export function unpush(m: StudioModel, q: Vec3): Vec3 {
  let x = q[0], y = q[1];
  for (let i = 0; i < 24; i++) {
    const [dx, dy] = pushAt(m, x, y), ex = x + dx - q[0], ey = y + dy - q[1];
    if (Math.hypot(ex, ey) < 1e-3 * (m.radiusLy / 60000)) break;
    x -= ex * 0.8; y -= ey * 0.8;
  }
  return [x, y, q[2]];
}
/** The place a drawn point shows (its push added). */
export const pushed = (m: StudioModel, p: Vec3): Vec3 => { const [dx, dy] = pushAt(m, p[0], p[1]); return [p[0] + dx, p[1] + dy, p[2]]; };

// ---------- Random numbers of a system ----------

/** A system's random number `k` in (0, 1), from the star systems' seed and its number (frozen with systems 1). */
const own = (seed: number, id: number, k: number): number => (hash4(seed, id, k, 0x51) + 0.5) / 4294967296;
const gauss = (a: number, b: number) => Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * b);
/** A carrier key's number for the rendezvous (FNV-1a). */
function keyHash(key: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}
const kindOf = (key: string): Kind => (key[0] === 'a' ? 'arm' : key[0] === 'b' ? 'bar' : key[0] === 'm' ? 'middle' : 'disc');

/**
 * A system's own place on a carrier of a kind (from its random numbers: the same on every carrier of that kind). On an
 * arm: along (0 where it starts, 1 where it ends), across (in the arm's widths, off its middle line at the same radius)
 * and up (in the disc's thickness).
 */
export function naturalPlace(seed: number, id: number, kind: Kind): Local {
  const u = (k: number) => own(seed, id, k);
  if (kind === 'arm') return [u(1), gauss(u(3), u(4)) * 0.55, gauss(u(5), u(6)) * 0.35];
  if (kind === 'bar') return [u(1) * 2 - 1, gauss(u(3), u(4)) * 0.45, gauss(u(5), u(6)) * 0.875];
  return [u(1), u(2), gauss(u(5), u(6)) * (kind === 'disc' ? 0.5 : 0.6)];
}

// ---------- Carriers ----------

export interface Carrier { key: string; kind: Kind; weight: number; arm?: GalaxyArm; ride?: RideArm }

/** A galaxy's carriers (`weight`: its share of the systems not held; 0 carries held ones alone). */
export function carriersOf(m: StudioModel, d: GalaxyDesign): Carrier[] {
  const lie = d.map.lie ?? 0.4, clear = d.map.clear ?? 1;
  const mid = (1 - clear) * 0.12, A = m.arms.length ? 1 - lie : 0;
  let total = 0;
  m.arms.forEach((a, k) => { total += a.weight * Math.max(1, m.ride.arms[k].r1 - m.ride.arms[k].r0); });
  const out: Carrier[] = m.arms.map((a, k) => ({ key: m.ride.arms[k].key, kind: 'arm' as const, weight: total > 0 ? (1 - mid) * A * a.weight * Math.max(1, m.ride.arms[k].r1 - m.ride.arms[k].r0) / total : 0, arm: a, ride: m.ride.arms[k] }));
  out.push({ key: m.ride.disc, kind: 'disc', weight: (1 - mid) * (1 - A) });
  if (m.ride.bar) out.push({ key: m.ride.bar, kind: 'bar', weight: mid * 0.5 });
  out.push({ key: m.ride.middle, kind: 'middle', weight: mid * (m.ride.bar ? 0.5 : 1) });
  return out;
}

/** The carrier a system not held rides: the highest of its own random numbers raised to one over each carrier's weight. */
export function rendezvous(seed: number, id: number, carriers: Carrier[]): Carrier {
  let best = carriers[0], score = Infinity;
  for (const c of carriers) {
    if (!(c.weight > 0)) continue;
    const s = -Math.log((hash4(seed, id, keyHash(c.key), 0x52) + 0.5) / 4294967296) / c.weight;
    if (s < score) { score = s; best = c; }
  }
  return best;
}

// ---------- A place on a carrier, and back ----------

/** How wide an arm is drawn at a radius (as the 3D draws it). */
const armWidth = (m: StudioModel, a: GalaxyArm, r: number) => a.width * (0.6 + 0.5 * Math.min(1, r / (m.radiusLy * 0.5))) * (0.8 + 0.55 * a.weight);
/** The disc's inner and outer radius for star systems (light-years): clear of the middle, or into it. */
function discSpan(m: StudioModel, d: GalaxyDesign): [number, number] {
  const clear = d.map.clear ?? 1;
  return [m.ride.size * (0.035 + 0.065 * clear), m.ride.size];
}
/** The share of the disc's systems within x (of the size): their number falls off as e^(−x / 0.3) a unit of area. */
const discTables = new Map<number, Float64Array>();
function discTable(x0: number): Float64Array {
  const k = Math.round(x0 * 1e6) / 1e6;
  let t = discTables.get(k);
  if (!t) {
    const N = 256; t = new Float64Array(N + 1);
    let acc = 0;
    for (let i = 1; i <= N; i++) { const x = k + ((1 - k) * (i - 0.5)) / N; acc += x * Math.exp(-x / 0.3); t[i] = acc; }
    for (let i = 1; i <= N; i++) t[i] /= acc;
    discTables.set(k, t);
  }
  return t;
}
/** The share of the way out (0 to 1, past either end straight on) for a share of the disc's systems `s`, and back. */
function discX(x0: number, s: number): number {
  const t = discTable(x0), N = t.length - 1, at = (i: number) => x0 + ((1 - x0) * i) / N;
  if (s <= 0) return x0 + s * (at(1) - x0) / Math.max(1e-9, t[1]);
  if (s >= 1) return 1 + (s - 1) * (1 - at(N - 1)) / Math.max(1e-9, 1 - t[N - 1]);
  let lo = 0, hi = N;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (t[mid] <= s) lo = mid; else hi = mid; }
  return at(lo) + (at(hi) - at(lo)) * (s - t[lo]) / Math.max(1e-12, t[hi] - t[lo]);
}
function discS(x0: number, x: number): number {
  const t = discTable(x0), N = t.length - 1, at = (i: number) => x0 + ((1 - x0) * i) / N;
  if (x <= x0) return (x - x0) * t[1] / Math.max(1e-9, at(1) - x0);
  if (x >= 1) return 1 + (x - 1) * (1 - t[N - 1]) / Math.max(1e-9, 1 - at(N - 1));
  const f = (x - x0) / (1 - x0) * N, i = Math.min(N - 1, Math.floor(f));
  return t[i] + (t[i + 1] - t[i]) * (f - i);
}
/** The disc's own frame: the angle (as an arm's beta) its systems turn from at a radius, wound as the arms are, from half way out. */
const frameBeta = (m: StudioModel, r: number) => m.ride.base - Math.log(Math.max(1, r) / m.ride.rA) / Math.tan(Math.max(0.5, m.ride.winding) * RAD) / RAD;
/** An arm's angle (as its beta, degrees) at a radius. */
const armBeta = (a: GalaxyArm, r: number) => a.betaRef - Math.log(Math.max(1, r) / a.rRef) / Math.tan(a.pitch * RAD) / RAD;
/** Radians round the middle for one of an arm's widths off it at a radius (its perpendicular distance, at least as at 4°). */
const acrossTurn = (m: StudioModel, a: GalaxyArm, r: number) => armWidth(m, a, r) / (Math.max(1, r) * Math.max(Math.sin(4 * RAD), Math.sin(a.pitch * RAD)));
/** The middle's span for star systems: beyond its heart. */
const middleSpan = (m: StudioModel): [number, number] => [m.bulge * 1.1, m.bulge * 3.5];
const barAxis = (m: StudioModel) => Math.PI - (m.bar?.angle ?? m.ride.base) * RAD;

/**
 * (Step 9a, D915) How far an angular arm's course lies from the middle at a place's angle, as a share of its spiral's
 * radius (galaxy-arms.ts `cornerFactor`): its star systems are moved in or out with it, so they ride the straight sides.
 * 1 on curved arms, so every galaxy made before rides as it did.
 */
function armBend(m: StudioModel, a: GalaxyArm, x: number, y: number): number {
  const p = m.pattern;
  return p && p.angular > 0 ? cornerFactor({ corners: Math.round(p.corners), angular: p.angular, pitch: a.pitch, phase: m.ride.base }, betaOfPlace(x, y)) : 1;
}

/** Where a place on a carrier is, in the galaxy (before the push). */
export function onCarrier(m: StudioModel, d: GalaxyDesign, c: Carrier, at: Local): Vec3 {
  if (c.kind === 'arm') {
    // (Its own radius along the arm; off it round the middle by so many of its widths: so it turns as the arm does there.)
    const a = c.arm!, ra = c.ride!, r = Math.max(1, ra.r0 + (ra.r1 - ra.r0) * at[0]);
    const th = Math.PI - armBeta(a, r) * RAD + at[1] * acrossTurn(m, a, r);
    const x = r * Math.cos(th), y = r * Math.sin(th), f = armBend(m, a, x, y);
    return [x * f, y * f, at[2] * m.thickness];
  }
  if (c.kind === 'bar') {
    const th = barAxis(m), half = m.bar?.half ?? m.bulge * 3, w = m.bar?.width ?? m.bulge;
    const t = at[0] * half, q = at[1] * w;
    return [t * Math.cos(th) - q * Math.sin(th), t * Math.sin(th) + q * Math.cos(th), at[2] * m.thickness];
  }
  if (c.kind === 'middle') {
    const [r0, r1] = middleSpan(m), r = r0 + (r1 - r0) * at[0], th = barAxis(m) - at[1] * 2 * Math.PI;
    return [r * Math.cos(th), r * Math.sin(th), at[2] * m.bulge];
  }
  const [r0] = discSpan(m, d), r = Math.max(1, discX(r0 / m.ride.size, at[0]) * m.ride.size);
  const th = Math.PI - (frameBeta(m, r) + 360 * at[1]) * RAD;
  return [r * Math.cos(th), r * Math.sin(th), at[2] * m.thickness];
}

/** A place in the galaxy (before the push) as a place on a carrier: the inverse of `onCarrier`. */
export function toCarrier(m: StudioModel, d: GalaxyDesign, c: Carrier, p: Vec3): Local {
  const r = Math.max(1, Math.hypot(p[0], p[1])), th = Math.atan2(p[1], p[0]);
  if (c.kind === 'arm') {
    // (An angular arm's place moved back onto its spiral first: D915.)
    const a = c.arm!, ra = c.ride!, rs = Math.max(1, r / armBend(m, a, p[0], p[1]));
    let off = th - (Math.PI - armBeta(a, rs) * RAD);
    off -= 2 * Math.PI * Math.round(off / (2 * Math.PI));
    return [(rs - ra.r0) / Math.max(1, ra.r1 - ra.r0), off / acrossTurn(m, a, rs), p[2] / m.thickness];
  }
  if (c.kind === 'bar') {
    const ax = barAxis(m), half = m.bar?.half ?? m.bulge * 3, w = m.bar?.width ?? m.bulge;
    return [(p[0] * Math.cos(ax) + p[1] * Math.sin(ax)) / half, (-p[0] * Math.sin(ax) + p[1] * Math.cos(ax)) / w, p[2] / m.thickness];
  }
  if (c.kind === 'middle') {
    const [r0, r1] = middleSpan(m);
    let turn = (barAxis(m) - th) / (2 * Math.PI);
    turn -= Math.floor(turn);
    return [(r - r0) / (r1 - r0), turn, p[2] / m.bulge];
  }
  const [r0] = discSpan(m, d);
  let turn = ((Math.PI - th) / RAD - frameBeta(m, r)) / 360;
  turn -= Math.floor(turn);
  return [discS(r0 / m.ride.size, r / m.ride.size), turn, p[2] / m.thickness];
}

// ---------- Systems ----------

/** A system as placed: its number, its carrier and its place on it, where it lies (before the push) and where it is drawn. */
export interface Placed { id: number; key: string; at: Local; place: Vec3; p: Vec3 }

/** Home's place by default: half way out on the first arm (on the disc without arms). */
function homeDefault(m: StudioModel, d: GalaxyDesign, carriers: Carrier[]): [string, number, number, number] {
  const r = m.ride.size * 0.55, arm = carriers.find((c) => c.kind === 'arm');
  if (arm) return [arm.key, (r - arm.ride!.r0) / Math.max(1, arm.ride!.r1 - arm.ride!.r0), 0, 0];
  const disc = carriers.find((c) => c.kind === 'disc')!;
  return [disc.key, discS(discSpan(m, d)[0] / m.ride.size, 0.55), 0, 0];
}

/**
 * A carrier's own directions at a place on it (in the plane): along it (as its first measure grows) and across it, unit
 * vectors; a realm's systems lie from its anchor along these, so the realm turns as its carrier does there.
 */
function frameAt(m: StudioModel, d: GalaxyDesign, c: Carrier, at: Local): { o: Vec3; u: [number, number]; v: [number, number] } {
  const o = onCarrier(m, d, c, at), e = 1e-4, q = onCarrier(m, d, c, [at[0] + e, at[1], at[2]]);
  let ux = q[0] - o[0], uy = q[1] - o[1];
  const n = Math.hypot(ux, uy);
  if (n > 0) { ux /= n; uy /= n; } else { const r = Math.hypot(o[0], o[1]) || 1; ux = o[0] / r || 1; uy = o[1] / r; }
  return { o, u: [ux, uy], v: [-uy, ux] };
}

/** Where a held system's pin puts it (null when its carrier or realm is not there); `p`, where it is drawn, for a realm's member. */
function pinned(m: StudioModel, d: GalaxyDesign, pin: PinEntry, id: number, byKey: (k: string) => Carrier | undefined): { key: string; at: Local; place: Vec3; p?: Vec3 } | null {
  if (typeof pin === 'string') {
    const c = byKey(pin);
    if (!c) return null;
    const at = naturalPlace(d.seeds.systems, id, c.kind);
    return { key: c.key, at, place: onCarrier(m, d, c, at) };
  }
  if (typeof pin[0] === 'string') {
    const c = byKey(pin[0]);
    if (!c) return null;
    const at: Local = [pin[1], pin[2], pin[3]];
    return { key: c.key, at, place: onCarrier(m, d, c, at) };
  }
  const r = d.map.realms?.[pin[0]], c = r ? byKey(r[0]) : undefined;
  if (!r || !c) return null;
  // (Its own place on the carrier as well, for when it is pinned again alone or as an anchor.)
  const p = fromAnchor(m, d, c, [r[1], r[2], r[3]], [pin[1], pin[2], pin[3]]), place = pushed(m, p);
  return { key: c.key, at: toCarrier(m, d, c, place), place, p };
}

/**
 * Where a realm's member is drawn, from its anchor (`off`: along and across the anchor's carrier there, in the
 * galaxy's size; up, in the disc's thickness): the realm is one piece as drawn, turned as its carrier is at its anchor,
 * so that it rides its arm whatever the winding and is never drawn out or cut.
 */
function fromAnchor(m: StudioModel, d: GalaxyDesign, c: Carrier, at: Local, off: Local): Vec3 {
  const f = frameAt(m, d, c, at), o = unpush(m, f.o), S = m.ride.size;
  return [o[0] + (off[0] * f.u[0] + off[1] * f.v[0]) * S, o[1] + (off[0] * f.u[1] + off[1] * f.v[1]) * S, off[2] * m.thickness];
}
/** The inverse of `fromAnchor`: where a drawn point lies from an anchor. */
function toAnchor(m: StudioModel, d: GalaxyDesign, c: Carrier, at: Local, p: Vec3): Local {
  const f = frameAt(m, d, c, at), o = unpush(m, f.o), S = m.ride.size, dx = p[0] - o[0], dy = p[1] - o[1];
  return [(dx * f.u[0] + dy * f.u[1]) / S, (dx * f.v[0] + dy * f.v[1]) / S, p[2] / m.thickness];
}

/** One system placed: a held one where its pin says (while its carrier is there), else by the rendezvous; home (0) where the map says. */
export function placeSystem(m: StudioModel, d: GalaxyDesign, id: number, carriers = carriersOf(m, d)): Placed {
  const byKey = (k: string) => carriers.find((c) => c.key === k);
  const pin: PinEntry | undefined = id === 0 ? d.map.home ?? homeDefault(m, d, carriers) : d.map.pins?.[String(id)];
  let got = pin ? pinned(m, d, pin, id, byKey) : null;
  if (!got && id === 0) got = pinned(m, d, homeDefault(m, d, carriers), 0, byKey);
  if (!got) {
    const c = rendezvous(d.seeds.systems, id, carriers), at = naturalPlace(d.seeds.systems, id, c.kind);
    got = { key: c.key, at, place: onCarrier(m, d, c, at) };
  }
  return { id, key: got.key, at: got.at, place: got.place, p: got.p ?? unpush(m, got.place) };
}

/** The numbers of a galaxy's star systems: its count from the first number, and every held one beyond (in order). */
export function systemIds(d: GalaxyDesign): number[] {
  const first = d.map.first ?? SYSTEM_ID_BASE, n = Math.max(0, Math.min(5000, Math.round(d.map.systems)));
  const ids = new Set<number>();
  for (let i = 0; i < n; i++) ids.add(first + i);
  for (const k of Object.keys(d.map.pins ?? {})) ids.add(Number(k));
  return [...ids].sort((a, b) => a - b);
}

/** Every star system placed (home first). */
export function rideSystems(m: StudioModel, d: GalaxyDesign): Placed[] {
  const carriers = carriersOf(m, d);
  return [0, ...systemIds(d)].map((id) => placeSystem(m, d, id, carriers));
}

// ---------- Names (names 2) ----------

/** Names made so far for a names seed: home's, then each number's from SYSTEM_ID_BASE up, never one a smaller number has. */
const namesMade = new Map<number, { list: string[]; used: Set<string> }>();
/** The name of each number (0: home) for a names seed: from its own random numbers, unlike every smaller number's. */
export function systemName(names: number, id: number): string {
  let n = namesMade.get(names);
  if (!n) {
    const make = nameMaker(seeded(hash4(names, 0, 0x4e41, 1)));
    const home = make(true);
    n = { list: [home], used: new Set([home]) };
    namesMade.set(names, n);
    if (namesMade.size > 8) namesMade.delete(namesMade.keys().next().value!);
  }
  if (id === 0) return n.list[0];
  const want = id - SYSTEM_ID_BASE + 1;
  while (n.list.length <= want) {
    const k = SYSTEM_ID_BASE + n.list.length - 1, make = nameMaker(seeded(hash4(names, k, 0x4e41, 2)));
    let name = make(false);
    for (let tries = 0; n.used.has(name) && tries < 60; tries++) name = make(false);
    // (Past every syllable's turn: its number.)
    if (n.used.has(name)) name = `KX-${k}`;
    n.used.add(name);
    n.list.push(name);
  }
  return n.list[want];
}

/** A studio galaxy's catalogue (systems 1, names 2): home (0), then each star system, named by its number. */
export function rideCatalogue(m: StudioModel, d: GalaxyDesign): StarCatalogue {
  // (D919: on bent edges each system rides them, lifted as the disc's middle plane is where it is drawn; without them, as before.)
  const w = m.side?.warp ?? 0, R = m.radiusLy;
  const placed = rideSystems(m, d).map((s) => (w > 0 ? { ...s, p: [s.p[0], s.p[1], s.p[2] + warpZ(w, R, s.p[0], s.p[1])] as Vec3 } : s)), home = placed[0].p;
  const stars: Star[] = placed.map((s) => s.id === 0
    ? { id: 0, name: systemName(d.seeds.names, 0), alt: 'Home', x: s.p[0], y: s.p[1], z: s.p[2], dist: 0, absmag: 4.83, spect: 'G2V', system: 0, color: '#fff1c9', size: 4.2, kind: 'home system' }
    : { id: s.id, name: systemName(d.seeds.names, s.id), alt: '', x: s.p[0], y: s.p[1], z: s.p[2], dist: Math.hypot(s.p[0] - home[0], s.p[1] - home[1], s.p[2] - home[2]), absmag: 8, spect: '', system: 0, color: '#dfe7ff', size: 2.1, kind: 'star system', minor: true });
  return { radiusLy: m.radiusLy, stars, byId: new Map(stars.map((s) => [s.id, s])) };
}

// ---------- Realms kept whole ----------

/** A held (or laned) system and its realm: the holder it was last given to ('' for a lane's alone). */
export interface HeldStar { id: number; realm: string }

/** Held systems grouped into realms: by holder, then into groups no further apart than a few systems' spacing. */
export function realmsOf(placed: Map<number, Placed>, held: HeldStar[], spacing: number): number[][] {
  const by = new Map<string, number[]>();
  for (const h of held) if (placed.has(h.id)) { const l = by.get(h.realm) ?? []; l.push(h.id); by.set(h.realm, l); }
  const out: number[][] = [];
  for (const ids of by.values()) {
    const seen = new Set<number>();
    for (const id of ids) {
      if (seen.has(id)) continue;
      const group = [id], q = [id];
      seen.add(id);
      while (q.length) {
        const a = placed.get(q.pop()!)!.p;
        for (const j of ids) {
          if (seen.has(j)) continue;
          const b = placed.get(j)!.p;
          if (Math.hypot(a[0] - b[0], a[1] - b[1]) <= spacing) { seen.add(j); group.push(j); q.push(j); }
        }
      }
      out.push(group);
    }
  }
  return out;
}
/** About how far apart a galaxy's star systems lie (light-years). */
export const spacingOf = (m: StudioModel, d: GalaxyDesign): number => (0.9 * m.radiusLy) / Math.sqrt(Math.max(1, d.map.systems));

/**
 * A changed design with its held systems kept whole (`before`: the map's design and model; `after`: the new). Each
 * realm (a holder's systems, apart where far apart) rides one carrier as one piece: its anchor (the system nearest its
 * middle) on its most common carrier, the rest where they lie from it, along and across that carrier, so that the realm
 * turns, moves and grows with the galaxy and is never drawn out or cut. A lone held system keeps its own place on its
 * carrier. A removed carrier's realms stay where they are and ride the nearest remaining carrier of its kind (else the
 * disc) from then on: moved onto another arm, one might land on a neighbour's realm. Home goes with its realm.
 */
export function pinHeld(bd: GalaxyDesign, bm: StudioModel, ad: GalaxyDesign, am: StudioModel, held: HeldStar[]): GalaxyDesign {
  const bc = carriersOf(bm, bd), ac = carriersOf(am, ad), byB = new Map(bc.map((c) => [c.key, c])), inA = new Set(ac.map((c) => c.key));
  const list = held.some((h) => h.id === 0) ? held : [...held, { id: 0, realm: '\u0000home' }];
  const placed = new Map<number, Placed>();
  for (const h of list) if (!placed.has(h.id)) placed.set(h.id, placeSystem(bm, bd, h.id, bc));
  // (A holder's systems together, unless far apart: a realm and its far colonies each ride their own carrier.)
  const groups = realmsOf(placed, list, Math.max(spacingOf(bm, bd) * 3, bm.ride.size * 0.35));
  const pins: Record<string, PinEntry> = {}, realms: RealmAnchor[] = [];
  let home: PinEntry | undefined;
  for (const g of groups) {
    // (Its most common carrier, of those it rides now; if that is gone, the nearest remaining one of its kind, else the disc.)
    const count = new Map<string, number>();
    for (const id of g) { const k = placed.get(id)!.key; count.set(k, (count.get(k) ?? 0) + 1); }
    const major = [...count.entries()].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))[0][0];
    let to = byB.get(major)!;
    if (!inA.has(major)) {
      const mid = centroid(g.map((id) => placed.get(id)!.place));
      const same = bc.filter((c) => c.kind === to.kind && inA.has(c.key));
      to = same.length ? same.map((c) => ({ c, gap: gapTo(bm, bd, c, mid) })).sort((x, y) => x.gap - y.gap)[0].c : bc.find((c) => c.kind === 'disc' && inA.has(c.key))!;
    }
    const own = (id: number): PinEntry => {
      const s = placed.get(id)!, natural = id !== 0 && s.key === to.key && (bd.map.pins?.[String(id)] === undefined || typeof bd.map.pins[String(id)] === 'string');
      return natural ? to.key : [to.key, ...(s.key === to.key ? s.at : toCarrier(bm, bd, to, s.place))] as PinEntry;
    };
    let entries: Array<[number, PinEntry]>;
    if (g.length === 1) entries = [[g[0], own(g[0])]];
    else {
      // (Its anchor: the member nearest its middle, on the realm's carrier; the rest from it.)
      const mid = centroid(g.map((id) => placed.get(id)!.place));
      const anchor = g.reduce((a, b) => (dist2(placed.get(b)!.place, mid) < dist2(placed.get(a)!.place, mid) ? b : a));
      const sa = placed.get(anchor)!, at: Local = sa.key === to.key ? sa.at : toCarrier(bm, bd, to, sa.place), r = realms.length;
      realms.push([to.key, ...at]);
      entries = g.map((id) => [id, [r, ...toAnchor(bm, bd, to, at, placed.get(id)!.p)] as PinEntry]);
    }
    for (const [id, e] of entries) { if (id === 0) home = e; else pins[String(id)] = e; }
  }
  const out = copyDesign(ad);
  if (Object.keys(pins).length) out.map.pins = pins; else delete out.map.pins;
  if (realms.length) out.map.realms = realms; else delete out.map.realms;
  // (Home is kept where the map put it, or with its realm; by default (half way out on the first arm) while that is there.)
  const homeHeld = held.some((h) => h.id === 0);
  if (home && (homeHeld || bd.map.home || (typeof home !== 'string' && typeof home[0] === 'string' && !inA.has(home[0])) || (typeof home === 'string' && !inA.has(home)))) out.map.home = home; else delete out.map.home;
  return out;
}
const dist2 = (a: Vec3, b: Vec3) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
const centroid = (ps: Vec3[]): Vec3 => { const s = ps.reduce((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]], [0, 0, 0]); return [s[0] / ps.length, s[1] / ps.length, s[2] / ps.length]; };
/** How far a place is from a carrier (light-years): across it, and past its ends. */
function gapTo(m: StudioModel, d: GalaxyDesign, c: Carrier, p: Vec3): number {
  if (c.kind === 'bar') { const [t, q] = toCarrier(m, d, c, p); return Math.abs(q) * (m.bar?.width ?? 0) + Math.max(0, Math.abs(t) - 1) * (m.bar?.half ?? 0); }
  if (c.kind !== 'arm') return 0;
  const [t, q] = toCarrier(m, d, c, p), ra = c.ride!, r = Math.max(1, ra.r0 + (ra.r1 - ra.r0) * t);
  return Math.abs(q) * acrossTurn(m, c.arm!, r) * r * Math.max(Math.sin(4 * RAD), Math.sin(c.arm!.pitch * RAD)) + (t < 0 ? -t : t > 1 ? t - 1 : 0) * (ra.r1 - ra.r0);
}

/**
 * Other star systems (the Map step): another star systems' seed, so that every system nobody holds is placed anew,
 * numbered past every number used (numbers are never reused); held and laned systems stay where they are, with their
 * numbers and names.
 */
export function otherSystems(d: GalaxyDesign, seed: number): GalaxyDesign {
  const out = copyDesign(d), pins: Record<string, PinEntry> = {};
  // (A held system placed by its own random numbers keeps that place: written out, as they change with the seed.)
  for (const [k, v] of Object.entries(d.map.pins ?? {})) pins[k] = typeof v === 'string' ? [v, ...naturalPlace(d.seeds.systems, Number(k), kindOf(v))] as PinEntry : v;
  const ids = Object.keys(pins).map(Number), first = d.map.first ?? SYSTEM_ID_BASE;
  out.seeds.systems = Math.max(1, Math.round(seed) >>> 0 || 1);
  if (ids.length) { out.map.pins = pins; out.map.first = Math.max(first + Math.round(d.map.systems), ...ids.map((x) => x + 1)); }
  return out;
}

/** Home put at a place on the map (the Map step's "Put home here"): on the arm it lies on, else the disc, where it is. */
export function homeAt(m: StudioModel, d: GalaxyDesign, p: Vec3): GalaxyDesign {
  // (D919: a place on bent edges taken back to the flat disc it rides, first.)
  const w = m.side?.warp ?? 0, flat: Vec3 = w > 0 ? [p[0], p[1], p[2] - warpZ(w, m.radiusLy, p[0], p[1])] : p;
  const carriers = carriersOf(m, d), q = pushed(m, flat);
  let c = carriers.find((x) => x.kind === 'disc')!;
  for (const x of carriers) if (x.kind === 'arm' && gapTo(m, d, x, q) < armWidth(m, x.arm!, Math.hypot(q[0], q[1])) * 1.5) { c = x; break; }
  const out = copyDesign(d);
  out.map.home = [c.key, ...toCarrier(m, d, c, q)] as [string, number, number, number];
  return out;
}
