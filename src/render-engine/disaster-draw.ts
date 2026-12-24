// The ready-made looks of a disaster, drawn (D13001, the overhaul's step 1). A nuclear strike with a look named
// (`domain/disaster-looks.ts`) is drawn here, over the map's conditions and under its names:
//   Symbol     a plain sign in a dark disc with a soft glow and its yield in words; a fixed size on the screen, so it is
//              seen at any distance; where many crowd together, points of light that add up.
//   Realistic  from straight above. What takes seconds (flash, fireball, shock wave, the cloud's top) plays on the
//              screen's clock: a film's own seconds, or on the working map from when it is set going; what stays (the
//              burnt ground, its fires dying down over days) follows the dates. True to size; far out a point of light
//              and a dark dot, so that it is never unseen.
//   Rings      a named ring for each effect, their tint on the land only.
// With any of them, when chosen: a danger zone and its name (smoke and fallout are conditions: `domain/disasters.ts`).
// What lies on the ground keeps to the land (the map's own picture of its land); light and cloud cross the coast.
// Small ready pictures are made once and stamped; each strike takes its own by lot from its number, so no two are alike
// and a frame of a film is the same whenever it is made. A disaster without a look named is not drawn here at all:
// it is one kept from before, drawn as before by the conditions and `drawStrikeRings`.
import type { Instant } from '../core-time/index.ts';
import { compare } from '../core-time/index.ts';
import type { World } from '../world-model/world.ts';
import { calendarOfSpace } from '../world-model/world-settings.ts';
import type { View } from './camera.ts';
import { projectPoint, type Sheet } from './plane.ts';
import { disasterThings, lookJobs, type DisasterPart, type DisasterThing } from '../domain/disaster-things.ts';
import { lotsOf, oneStrike, setSeconds, setStrikes, type Lots, type Strikes } from '../domain/disaster-sets.ts';
import { Crowd, CROWD_CELL, signRoom, signShares, thinOf, yieldShare } from '../domain/disaster-many.ts';
import { Sheet as PictureSheet, StampLayers, stampGL, type Slot } from './disaster-stamps.ts';
import { drawReal, realHalf } from './disaster-real.ts';
import { drawRealPicture } from './disaster-pictures.ts';
import { RealLayers, realGL } from './disaster-real-gl.ts';
import { fullAfter, isSlow, lifeAge, realReachKm, slowNow, LIFE_SECONDS } from '../domain/disaster-real.ts';
import { DEFAULT_SOURCES, aliveAt, daysBetween, fieldLayerStyleOf, fieldSourceOf, lifespan, onsetOf, sourcesShown, type ActiveSource, type FieldSource, type FieldType } from '../domain/fields.ts';
import { conditionsOn, type ConditionThing } from '../domain/condition-looks.ts';
import { scatterItems } from '../domain/scatter.ts';
import { nuclearRings, dangerZones, strikeLookAfter, natureOf, type DisasterId, type DisasterLook, type LookChange } from '../domain/disasters.ts';
import { arrivalSeconds, firesAt, lotNumber, partOf, partSize, playLength, signArrival, signSize, staysAt, strikeLot, strikeMoment, yieldText, colourOfKind, signOfKind, sizeAsYield, sizeText, signWords, KIND_LOOKS, PLAY_SECONDS, RINGS, RING_SECONDS, RING_WIDTH, SIGN_COLOUR, STRIKE_SECONDS, type Appearance, type LookStyle, type StrikeLot, type StrikeMoment, type StrikeSign } from '../domain/disaster-looks.ts';
import { imageNow } from './assets.ts';

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Picture = OffscreenCanvas | HTMLCanvasElement;

// ---- The screen's clock on the working map. A film brings its own (`secondsSince`); here a strike's seconds run from
// when it is set going: placed, given the look, the date passing its moment, or "Play" pressed.
const going = new Map<string, { t0: number; len: number }>();
const wallMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
// (D13010) A picture can be told to be the working map's at a moment of its own, though it brings a film's clock: the
// globe's picture of the map is set up as a film's frame, and shows what is set going here as the flat map does.
let liveAt: number | null = null;
const nowMs = () => liveAt ?? wallMs();
/** Draws as the working map at the moment `at` (ms of the screen's clock): what is set going plays, whatever clock the frame brings. */
export function asWorkingMap<T>(at: number, draw: () => T): T { const was = liveAt; liveAt = at; try { return draw(); } finally { liveAt = was; } }
/** (D13010) Counts what changes outside the project and is seen all the same: a look being tried, seconds held. */
let outside = 0;
export const looksOutside = (): number => outside;
/** Sets strikes' seconds going from now (the working map); `seconds`: how long each one's look plays (a look made longer plays longer). */
export function playLooks(ids: Iterable<string>, at = nowMs(), seconds: (id: string) => number = () => STRIKE_SECONDS): void { for (const id of ids) going.set(id, { t0: at, len: Math.max(STRIKE_SECONDS, seconds(id)) }); }
let held: number | { perDay: number } | null = null;
/**
 * (For photographs and tests: every strike's seconds held at one value, or at so many seconds for each day since it
 * struck, so that a war's strikes are each at their own moment by the date alone; null lets them run again.)
 */
export function holdLooksAt(sec: number | { perDay: number } | null): void { held = sec; outside++; }
/** Seconds on the screen since a strike was set going (infinite: not going, only what stays is shown). */
export function liveSeconds(id: string, at = nowMs()): number {
  if (typeof held === 'number') return held;
  const g = going.get(id);
  if (g === undefined) return Infinity;
  const sec = (at - g.t0) / 1000;
  if (sec > g.len) { going.delete(id); return Infinity; }
  return Math.max(0, sec);
}
/** Whether any strike's seconds are running (the working map is then drawn again and again). */
export function looksPlaying(at = nowMs()): boolean {
  for (const [id, g] of going) if ((at - g.t0) / 1000 > g.len) going.delete(id);
  for (const [id, g] of goingSets) if (at > g.until) goingSets.delete(id);
  return going.size > 0 || goingSets.size > 0;
}
// A set's strikes each have a start of their own on the screen's clock (not a number: not going).
const goingSets = new Map<string, { at: Float64Array; until: number; len: number }>();
/** Sets strikes of a set of `n` going: strike `j` in `after(j)` seconds from now (not a number: it is left as it is); `seconds`: how long its look plays. */
export function playSetLooks(id: string, n: number, after: (j: number) => number, at = nowMs(), seconds = STRIKE_SECONDS): void {
  let g = goingSets.get(id);
  const len = Math.max(STRIKE_SECONDS, seconds);
  if (!g || g.at.length !== n) { g = { at: new Float64Array(n).fill(NaN), until: 0, len }; goingSets.set(id, g); }
  g.len = len;
  for (let j = 0; j < n; j++) { const a = after(j); if (a === a) { g.at[j] = at + 1000 * a; if (g.at[j] + 1000 * len > g.until) g.until = g.at[j] + 1000 * len; } }
}
/** Seconds on the screen since strike `j` of a set was set going (infinite: not going; below 0: it is yet to come in a playing over). */
function liveSecondsOf(id: string, j: number, at: number): number {
  const g = goingSets.get(id);
  if (!g) return Infinity;
  const t0 = g.at[j];
  if (t0 !== t0) return Infinity;
  const sec = (at - t0) / 1000;
  return sec > g.len ? Infinity : sec;
}

// ---- (D13007) A slow one's life on the screen: a flood, a fire or a drought just placed or played is shown from its
// first day to its full extent in some seconds, stands there a while, and goes back to the date viewed. On the working
// map alone: a film follows its dates.
/** Seconds since a slow thing was set going (a set's by its first); infinite: it is not. */
function slowSeconds(th: DisasterThing, at: number): number {
  if (!th.set) return liveSeconds(th.id, at);
  const g = goingSets.get(th.id);
  if (!g) return Infinity;
  let t0 = Infinity;
  for (let j = 0; j < g.at.length; j++) if (g.at[j] < t0) t0 = g.at[j];
  return Math.max(0, (at - t0) / 1000);
}
/**
 * How old a slow thing is shown on the working map: as old as it is, or as far as its life has played. One whose look
 * from above is being tried is shown at its full extent, where it is not there yet or is gone. (D13008: one of a set
 * yet to begin by the date viewed, `age` below 0, lives its life with the others while they play, and is gone again.)
 */
function shownAge(th: DisasterThing, age: number, at: number, film: boolean): number {
  if (film || held !== null || !isSlow(th.kind)) return age;
  const main = slowOf(th);
  if (!main) return age;
  if (preview?.ids.has(th.id)) {
    if (age < 0) return age;
    const full = fullAfter(main.source);
    return lookNow(th)?.appearance !== 'realistic' || (age >= full && aliveAt(main.source, age) > 0.3) ? age : full;
  }
  if (th.look?.appearance !== 'realistic') return age;
  const sec = slowSeconds(th, at);
  if (!Number.isFinite(sec)) return age;
  const play = LIFE_SECONDS * ((th.look.style?.playSeconds ?? PLAY_SECONDS) / PLAY_SECONDS);
  return sec >= play ? age : lifeAge(sec, play, fullAfter(main.source), age);
}

/**
 * The conditions of a layer as the working map shows them: those in force at the date viewed (`active`), but a slow
 * disaster just placed or played lives its life on the screen, and one whose look is being tried shows that look.
 */
export function conditionsShown(world: World, spaceId: string, layerId: string, type: FieldType, t: Instant, most: number, film: boolean, active: ActiveSource[]): ActiveSource[] {
  if (liveAt !== null) film = false;
  if (film || held !== null || (!preview && !going.size && !goingSets.size)) return active;
  const things = disasterThings(world), at = nowMs();
  let out = active;
  for (const id of new Set([...going.keys(), ...goingSets.keys(), ...(preview?.ids ?? [])])) {
    const th = things.get(id);
    if (!th || th.kind === 'nuclear' || th.spaceId !== spaceId || !th.t || !th.look?.appearance) continue;
    const tried = preview?.ids.has(id) ? preview.change : null, age = daysBetween(th.t, t);
    if (age < 0 || (!tried && (!isSlow(th.kind) || th.look.appearance !== 'realistic' || !Number.isFinite(slowSeconds(th, at))))) continue;
    const parts = tried ? triedParts(world, th, tried) : th.parts, mine = new Set(th.parts.map((p) => p.featureId));
    out = out.filter((a) => { const h = a.id.indexOf('#'); return !mine.has(h < 0 ? a.id : a.id.slice(0, h)); });
    for (const p of parts) if (p.layerId === layerId && p.type === type && !p.source.hidden) out.push(...sourcesShown(p.featureId, p.name, type, p.source, th.at[0], th.at[1], age, most, (a) => shownAge(th, a, at, false)));
  }
  return goingConditions.size ? placedShown(layerId, type, t, most, at, out) : out;
}
// ---- (D13010) A condition placed by itself lives its first days on the screen when it is placed, as a slow disaster
// does, and then the date holds again: at its very moment it has not begun, and only its name was seen.
const goingConditions = new Map<string, { layerId: string; name: string; type: FieldType; source: FieldSource; lon: number; lat: number; onset: Instant; full: number; /** The date viewed while it plays: moved, the date holds at once. */ viewed?: Instant }>();
/** Sets a placed condition's first days going on the working map: `lon`, `lat` where it lies, `onset` when it begins. */
export function playCondition(c: Pick<ConditionThing, 'id' | 'layerId' | 'name' | 'type' | 'source'>, lon: number, lat: number, onset: Instant, at = nowMs()): void {
  const s = c.source;
  // (What travels with the wind has no full extent: as far as it has come when it is at its strongest.)
  goingConditions.set(c.id, { layerId: c.layerId, name: c.name, type: c.type, source: s, lon, lat, onset, full: s.shape === 'plume' ? Math.max(0.05, s.rise + s.hold) : fullAfter(s) });
  going.set(c.id, { t0: at, len: LIFE_SECONDS });
}
function placedShown(layerId: string, type: FieldType, t: Instant, most: number, at: number, active: ActiveSource[]): ActiveSource[] {
  let out = active;
  for (const [id, c] of goingConditions) {
    const sec = liveSeconds(id, at);
    c.viewed ??= t;
    if (!Number.isFinite(sec) || daysBetween(c.viewed, t) !== 0) { goingConditions.delete(id); going.delete(id); continue; }
    const age = daysBetween(c.onset, t);
    if (c.layerId !== layerId || c.type !== type || age < 0) continue;
    out = out.filter((a) => a.id !== id && !a.id.startsWith(`${id}#`));
    out.push(...sourcesShown(id, c.name, type, c.source, c.lon, c.lat, age, most, (a) => lifeAge(sec, LIFE_SECONDS, c.full, a)));
  }
  return out;
}

/** A thing's conditions as a look being tried would have them (worked out once for each trying). */
let triedNow: { th: DisasterThing; change: LookChange; parts: DisasterPart[] } | null = null;
function triedParts(world: World, th: DisasterThing, change: LookChange): DisasterPart[] {
  if (triedNow?.th === th && triedNow.change === change) return triedNow.parts;
  const job = lookJobs([th], change)[0], named = (n: string) => n.toLowerCase();
  let parts: DisasterPart[];
  if (th.set) parts = th.parts.map((p) => ({ ...p, source: job.setSource(p) }));
  else parts = job.plan.sources.flatMap((q, i) => {
    const has = th.parts.find((p) => named(p.name) === named(q.name)), seed = (has ?? th.parts[0]).source.seed;
    const layerId = has?.layerId ?? world.rows('layer').filter((l) => l.space_id === th.spaceId && l.kind === 'field' && fieldLayerStyleOf(l.style).type === q.type).sort((a, b) => a.sort_order - b.sort_order)[0]?.id;
    if (!layerId) return [];
    const hidden = !has || job.asPlanned(q.type, q.name) ? q.source.hidden : has.source.hidden;
    return [{ featureId: has?.featureId ?? `${th.id}:${i}`, effectId: null, layerId, type: q.type, part: i, name: q.name, source: fieldSourceOf({ ...DEFAULT_SOURCES[q.type], ...q.source, hidden: undefined, seed, ...(hidden ? { hidden: true } : {}) }, q.type) }];
  });
  triedNow = { th, change, parts };
  return parts;
}

// ---- A look tried before it is kept (pointing at a picture in the row): these strikes drawn as if changed so.
let preview: { ids: Set<string>; change: LookChange } | null = null;
export function previewLooks(p: { ids: Iterable<string>; change: LookChange } | null): void { preview = p ? { ids: new Set(p.ids), change: p.change } : null; outside++; }
export const looksPreviewed = () => preview !== null;
/** The look a strike is drawn with: its own, or the one being tried (only for strikes that have a look already). */
function lookNow(th: DisasterThing): DisasterLook | null {
  if (!th.look?.appearance) return null;
  return preview?.ids.has(th.id) ? strikeLookAfter(th, preview.change) : th.look;
}

// ---- Lots and noise for the ready pictures (whole numbers hashed: the same on every computer).
const hash = (n: number) => { let s = Math.imul(n | 0, 2654435761) >>> 0; s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0; s ^= s >>> 13; s = Math.imul(s, 3266489917) >>> 0; s ^= s >>> 16; return (s >>> 0) / 4294967296; };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t, clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x); };
function noise2(x: number, y: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = smooth(x - xi), fy = smooth(y - yi);
  const h = (a: number, b: number) => hash(Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(seed, 83492791));
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), fx), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), fx), fy);
}
const fbm = (x: number, y: number, seed: number, o = 4) => { let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { v += a * noise2(x * f, y * f, seed + i * 17); n += a; a *= 0.5; f *= 2; } return v / n; };

// ---- Ready pictures, made once.
const pictures = new Map<string, Picture>();
function canvasOf(w: number, h: number): Picture {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
const ctxOf = (c: Picture) => c.getContext('2d') as Ctx;
function picture(key: string, size: number, draw: (x: Ctx, s: number) => void): Picture {
  let c = pictures.get(key);
  if (!c) { c = canvasOf(size, size); draw(ctxOf(c), size); pictures.set(key, c); }
  return c;
}
const glow = (name: string, stops: Array<[number, string]>) => picture(`glow:${name}`, 64, (x, s) => { const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); for (const [t, c] of stops) g.addColorStop(t, c); x.fillStyle = g; x.fillRect(0, 0, s, s); });
const DOT = () => glow('dot', [[0, 'rgba(255,250,225,1)'], [0.16, 'rgba(255,214,90,0.95)'], [0.34, 'rgba(255,120,30,0.42)'], [0.62, 'rgba(230,50,10,0.12)'], [1, 'rgba(200,30,0,0)']]);
const FLASH = () => glow('flash', [[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,252,230,0.9)'], [0.5, 'rgba(255,236,170,0.35)'], [1, 'rgba(255,220,140,0)']]);
const FIRE = () => glow('fire', [[0, 'rgba(255,255,235,1)'], [0.3, 'rgba(255,225,110,1)'], [0.55, 'rgba(255,130,25,0.9)'], [0.8, 'rgba(170,30,10,0.5)'], [1, 'rgba(90,10,0,0)']]);
const EMBER = () => glow('ember', [[0, 'rgba(255,176,70,0.95)'], [0.4, 'rgba(240,84,22,0.45)'], [1, 'rgba(180,30,0,0)']]);
const SOOT = () => glow('soot', [[0, 'rgba(20,16,14,0.95)'], [0.6, 'rgba(20,16,14,0.8)'], [0.82, 'rgba(20,16,14,0.3)'], [1, 'rgba(20,16,14,0)']]);
/** A sign's halo in its own colour (a soft glow that adds up). */
function halo(colour: string): Picture {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
  return glow(`halo:${colour}`, [[0, `rgba(${r},${g},${b},0.85)`], [0.25, `rgba(${r},${Math.round(g * 0.8)},${Math.round(b * 0.6)},0.5)`], [0.6, `rgba(${r},${Math.round(g * 0.5)},${Math.round(b * 0.3)},0.14)`], [1, `rgba(${r},${Math.round(g * 0.4)},0,0)`]]);
}

/** (D13004) A point of light in a sign's colour: what a sign of another kind than a strike turns into far out and in a crowd. */
function pointOf(colour: string): Picture {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16)), w = (v: number, t: number) => Math.round(v + (255 - v) * t);
  return glow(`point:${colour}`, [[0, `rgba(${w(r, 0.8)},${w(g, 0.8)},${w(b, 0.8)},1)`], [0.16, `rgba(${w(r, 0.25)},${w(g, 0.25)},${w(b, 0.25)},0.95)`], [0.36, `rgba(${r},${g},${b},0.4)`], [0.64, `rgba(${r},${g},${b},0.1)`], [1, `rgba(${r},${g},${b},0)`]]);
}

/** The marks of the signs, drawn in a box from -1 to 1 in one colour. */
const MARKS: Record<StrikeSign, (x: Ctx) => void> = {
  trefoil(x) {
    x.beginPath(); x.arc(0, 0, 0.17, 0, 7); x.fill();
    for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3; x.beginPath(); x.arc(0, 0, 0.78, a - Math.PI / 6, a + Math.PI / 6); x.arc(0, 0, 0.27, a + Math.PI / 6, a - Math.PI / 6, true); x.closePath(); x.fill(); }
  },
  cloud(x) {
    for (const [cx, cy, r] of [[0, -0.36, 0.36], [-0.36, -0.2, 0.26], [0.36, -0.2, 0.26]]) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
    x.beginPath(); x.moveTo(-0.13, -0.1); x.lineTo(0.13, -0.1); x.lineTo(0.2, 0.56); x.lineTo(0.44, 0.74); x.lineTo(-0.44, 0.74); x.lineTo(-0.2, 0.56); x.closePath(); x.fill();
  },
  burst(x) { x.beginPath(); for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, r = i % 2 ? 0.34 : 0.84; x.lineTo(r * Math.cos(a), r * Math.sin(a)); } x.closePath(); x.fill(); },
  target(x) { x.lineWidth = 0.16; x.beginPath(); x.arc(0, 0, 0.62, 0, 7); x.stroke(); x.beginPath(); x.arc(0, 0, 0.22, 0, 7); x.fill(); },
  dot(x) { x.beginPath(); x.arc(0, 0, 0.4, 0, 7); x.fill(); },
  // (D13004) One for each other kind of disaster, in the same plain hand: filled shapes and round-ended lines.
  quake(x) {
    x.lineWidth = 0.15; x.lineCap = 'round';
    x.beginPath(); x.arc(0, 0, 0.17, 0, 7); x.fill();
    for (const r of [0.44, 0.76]) for (const a of [0, Math.PI]) { x.beginPath(); x.arc(0, 0, r, a - 0.95, a + 0.95); x.stroke(); }
  },
  cone(x) {
    x.beginPath(); x.moveTo(-0.84, 0.72); x.lineTo(-0.24, -0.16); x.lineTo(-0.08, -0.02); x.lineTo(0.08, -0.16); x.lineTo(0.24, -0.16); x.lineTo(0.84, 0.72); x.closePath(); x.fill();
    for (const [cx, cy, r] of [[0, -0.52, 0.17], [-0.34, -0.7, 0.1], [0.34, -0.7, 0.1]]) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
  },
  water(x) {
    x.lineWidth = 0.15; x.lineCap = 'round'; x.lineJoin = 'round';
    for (const y of [-0.44, 0, 0.44]) { x.beginPath(); for (let i = 0; i <= 24; i++) { const px = -0.76 + (1.52 * i) / 24; x.lineTo(px, y - 0.13 * Math.sin((i / 24) * 4 * Math.PI)); } x.stroke(); }
  },
  flame(x) {
    x.beginPath(); x.moveTo(0.06, -0.9);
    x.bezierCurveTo(0.12, -0.46, 0.66, -0.2, 0.66, 0.32); x.bezierCurveTo(0.66, 0.68, 0.36, 0.9, 0, 0.9); x.bezierCurveTo(-0.36, 0.9, -0.66, 0.68, -0.66, 0.32);
    x.bezierCurveTo(-0.66, 0.02, -0.46, -0.14, -0.4, -0.44); x.bezierCurveTo(-0.32, -0.26, -0.22, -0.2, -0.12, -0.2); x.bezierCurveTo(-0.2, -0.5, -0.06, -0.76, 0.06, -0.9);
    x.closePath(); x.fill();
  },
  falling(x) {
    x.beginPath(); x.arc(0.3, 0.3, 0.32, 0, 7); x.fill();
    x.lineWidth = 0.13; x.lineCap = 'round';
    for (const o of [-0.34, 0, 0.34]) { const sx = 0.3 + 0.707 * o - 0.25, sy = 0.3 - 0.707 * o - 0.25, len = 0.98 - 0.9 * Math.abs(o); x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx - 0.707 * len, sy - 0.707 * len); x.stroke(); }
  },
  sun(x) {
    x.beginPath(); x.arc(0, -0.12, 0.25, 0, 7); x.fill();
    x.lineWidth = 0.12; x.lineCap = 'round';
    for (let i = 0; i < 5; i++) { const a = Math.PI + (i * Math.PI) / 4; x.beginPath(); x.moveTo(0.42 * Math.cos(a), -0.12 + 0.42 * Math.sin(a)); x.lineTo(0.64 * Math.cos(a), -0.12 + 0.64 * Math.sin(a)); x.stroke(); }
    x.beginPath(); x.moveTo(-0.8, 0.34); x.lineTo(0.8, 0.34); x.stroke();
    x.lineWidth = 0.09;
    for (const [ax, bx, cx] of [[-0.36, -0.22, -0.3], [0.14, 0.3, 0.22]]) { x.beginPath(); x.moveTo(ax, 0.34); x.lineTo(bx, 0.56); x.lineTo(cx, 0.8); x.stroke(); }
  },
  warning(x) {
    x.lineWidth = 0.14; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(0, -0.82); x.lineTo(0.86, 0.66); x.lineTo(-0.86, 0.66); x.closePath(); x.stroke();
    x.save(); x.translate(0, 0.2); x.scale(0.42, 0.42); MARKS.trefoil(x); x.restore();
  },
  bombs(x) {
    for (const [cx, cy, r] of [[-0.42, 0.34, 0.36], [0.44, 0.3, 0.3], [0.02, -0.42, 0.42]]) { x.beginPath(); for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6, q = i % 2 ? 0.42 * r : r; x.lineTo(cx + q * Math.cos(a), cy + q * Math.sin(a)); } x.closePath(); x.fill(); }
  },
};
/** A sign as a ready picture: a dark disc, a thin edge of its colour, the mark in its colour. */
function signPicture(sign: StrikeSign, colour: string): Picture {
  return picture(`sign:${sign}:${colour}`, 160, (x, s) => {
    x.translate(s / 2, s / 2); x.scale(s / 2, s / 2);
    x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = s / 20; x.shadowOffsetY = s / 80;
    x.beginPath(); x.arc(0, 0, 0.86, 0, 7);
    x.fillStyle = 'rgba(18,19,22,0.94)'; x.fill(); x.shadowColor = 'transparent';
    x.lineWidth = 0.07; x.strokeStyle = colour; x.stroke();
    x.fillStyle = colour; x.strokeStyle = colour;
    x.scale(0.62, 0.62);
    MARKS[sign](x);
  });
}
/** (D13003) A sign without its disc: the mark alone, larger, with a dark edge round it so that it reads on any ground. */
function barePicture(sign: StrikeSign, colour: string): Picture {
  return picture(`bare:${sign}:${colour}`, 160, (x, s) => {
    x.translate(s / 2, s / 2); x.scale(s / 2, s / 2); x.scale(0.84, 0.84);
    // (The mark in black, blurred and drawn a few times: an even dark rim.)
    const mark = canvasOf(s, s), m = ctxOf(mark);
    m.translate(s / 2, s / 2); m.scale(s / 2, s / 2); m.scale(0.84, 0.84); m.fillStyle = '#0c0d0f'; m.strokeStyle = '#0c0d0f'; MARKS[sign](m);
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.filter = `blur(${(s / 42).toFixed(1)}px)`; x.globalAlpha = 0.9;
    for (let i = 0; i < 3; i++) x.drawImage(mark, 0, 0);
    x.restore();
    x.fillStyle = colour; x.strokeStyle = colour;
    MARKS[sign](x);
  });
}
/**
 * (D13003) The user's own picture as the sign: fitted whole into the disc (a thin edge of the sign's colour round it), or
 * alone without it. Null while the picture is still being fetched (the usual sign is drawn meanwhile, and the map is
 * drawn again when it has come).
 */
function ownPicture(file: string, colour: string, disc: boolean): Picture | null {
  const key = `own:${file}:${colour}:${disc ? 1 : 0}`, kept = pictures.get(key);
  if (kept) return kept;
  const img = imageNow(file);
  if (!img || !img.width || !img.height) return null;
  return picture(key, 160, (x, s) => {
    const most = Math.max(img.width, img.height), put = (across: number) => { const f = (across * (s / 2)) / most; x.drawImage(img, s / 2 - (img.width * f) / 2, s / 2 - (img.height * f) / 2, img.width * f, img.height * f); };
    if (!disc) { put(1.9); return; }
    x.save(); x.translate(s / 2, s / 2); x.scale(s / 2, s / 2);
    x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = s / 20; x.shadowOffsetY = s / 80;
    x.beginPath(); x.arc(0, 0, 0.86, 0, 7); x.fillStyle = 'rgba(18,19,22,0.94)'; x.fill(); x.shadowColor = 'transparent';
    x.lineWidth = 0.07; x.strokeStyle = colour; x.stroke(); x.restore();
    // (Within the disc's edge, its longer side across the disc.)
    x.save(); x.beginPath(); x.arc(s / 2, s / 2, 0.8 * (s / 2), 0, 7); x.clip(); put(1.6); x.restore();
  });
}
/** The sign of a look as a ready picture, and the word it is kept under: the user's own picture, the mark alone, or the mark in its disc. */
function signOf(style: LookStyle | undefined, colour: string, kind: DisasterId = 'nuclear'): { key: string; pic: () => Picture } {
  const sign = signOfKind(kind, style), disc = style?.disc !== false;
  if (style?.image) { const own = ownPicture(style.image, colour, disc); if (own) return { key: `own:${style.image}:${colour}:${disc ? 1 : 0}`, pic: () => own }; }
  return disc ? { key: `sign:${sign}:${colour}`, pic: () => signPicture(sign, colour) } : { key: `bare:${sign}:${colour}`, pic: () => barePicture(sign, colour) };
}
/** (D13003) The fireball in a colour of the user's: white at its heart, through the colour to its dark. */
function fireOf(colour: string): Picture {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16)), mix = (v: number, w: number) => Math.round(v + (255 - v) * w), dark = (v: number, k: number) => Math.round(v * k);
  return glow(`fire:${colour}`, [[0, 'rgba(255,255,255,1)'], [0.3, `rgba(${mix(r, 0.55)},${mix(g, 0.55)},${mix(b, 0.55)},1)`], [0.55, `rgba(${r},${g},${b},0.9)`], [0.8, `rgba(${dark(r, 0.6)},${dark(g, 0.45)},${dark(b, 0.45)},0.5)`], [1, `rgba(${dark(r, 0.3)},${dark(g, 0.2)},${dark(b, 0.2)},0)`]]);
}

const CLOUD_PX = 224;
/**
 * A cloud's top as heights (0: none) at every point of its picture: a heap of round billows, large and high in the
 * middle, smaller and lower towards an uneven edge (stretched and lobed by lot), so that it is a cauliflower with
 * creases, not a plate. Eight of them.
 */
const cloudKept = new Map<number, Float32Array>();
function cloudHeights(v: number): Float32Array {
  const kept = cloudKept.get(v);
  if (kept) return kept;
  const s = CLOUD_PX, hgt = new Float32Array(s * s), st = 0.8 + 0.4 * hash(v * 5 + 1), ang = 7 * hash(v * 5 + 2), ca = Math.cos(ang), sa = Math.sin(ang);
  const lumps: Array<[number, number, number, number]> = [];
  for (let i = 0; i < 64; i++) {
    const h = (k: number) => hash(v * 977 + i * 31 + k), a = h(1) * 2 * Math.PI, far = i < 7 ? 0.3 * h(2) : Math.sqrt(h(2)), lobe = 0.72 + 0.56 * fbm(3 + 1.3 * Math.cos(a), 3 + 1.3 * Math.sin(a), 300 + v, 3);
    const d = 0.42 * far * lobe, ux = d * Math.cos(a) * st, uy = (d * Math.sin(a)) / st, r = (i < 7 ? 0.19 : lerp(0.17, 0.09, far)) * (0.8 + 0.5 * h(3));
    // (Its middle's height: a dome over the whole, so the rim's billows lie lower.)
    lumps.push([ux * ca - uy * sa, ux * sa + uy * ca, r, 0.34 * (1 - far * far)]);
  }
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
    const ux = (i + 0.5 - s / 2) / (s / 2), uy = (j + 0.5 - s / 2) / (s / 2);
    let top = 0;
    for (const [cx, cy, r, z] of lumps) { const q = r * r - (ux - cx) * (ux - cx) - (uy - cy) * (uy - cy); if (q > 0) { const hh = z + Math.sqrt(q); if (hh > top) top = hh; } }
    hgt[j * s + i] = top > 0 ? top + 0.02 * (fbm(i / 7, j / 7, 450 + v, 2) - 0.5) : 0;
  }
  cloudKept.set(v, hgt);
  return hgt;
}
/**
 * A cloud's top from above: lit from the north-west, shaded in its creases and towards the south-east, a thin uneven
 * veil round it. `tone`: 0 white, 1 a paler dust, 2 dust (each strike takes one by lot).
 */
function cloudPicture(v: number, tone: number): Picture {
  return picture(`cloud:${v}:${tone}`, CLOUD_PX, (x, s) => {
    const hgt = cloudHeights(v), im = x.createImageData(s, s), k = tone / 2, px = 2 / s;
    // (Lit and shaded colours: white to a warm dust.)
    const hi = [lerp(255, 246, k), lerp(254, 235, k), lerp(250, 214, k)], lo = [lerp(126, 112, k), lerp(124, 98, k), lerp(134, 88, k)], veilC = [lerp(222, 206, k), lerp(218, 192, k), lerp(212, 170, k)];
    const at = (i: number, j: number) => hgt[Math.max(0, Math.min(s - 1, j)) * s + Math.max(0, Math.min(s - 1, i))];
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      const h = at(i, j), p = 4 * (j * s + i);
      // (The slope over two points each way; the light from the north-west and above.)
      const gx = (at(i + 2, j) - at(i - 2, j)) / (4 * px), gy = (at(i, j + 2) - at(i, j - 2)) / (4 * px), n = 1 / Math.hypot(gx, gy, 1);
      const lit = clamp((-gx * -0.56 + -gy * -0.56 + 0.61) * n), deep = clamp(h / 0.5);
      // (Its edge: the share of the points around that are cloud, so it is neither a stair nor a blur.)
      let al = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (at(i + a, j + b) > 0) al++;
      al /= 9;
      const shade = clamp(0.08 + 1.08 * lit ** 1.15) * lerp(0.74, 1, deep);
      const ux = (i - s / 2) / (s / 2), uy = (j - s / 2) / (s / 2), d = Math.hypot(ux, uy), veil = 0.14 * smooth((0.95 - d) / 0.3) * smooth((d - 0.2) / 0.3) * (0.4 + 0.9 * fbm(i / 40, j / 40, 500 + v, 3));
      const A = al + (1 - al) * veil, w = ((1 - al) * veil) / Math.max(A, 1e-3);
      for (let c = 0; c < 3; c++) im.data[p + c] = lerp(lerp(lo[c], hi[c], shade), veilC[c], w);
      im.data[p + 3] = 255 * clamp(A);
    }
    x.putImageData(im, 0, 0);
  });
}
/** A cloud's shadow: its outline, dark and soft. */
function shadowPicture(v: number): Picture {
  return picture(`shadow:${v}`, CLOUD_PX, (x, s) => {
    const dark = canvasOf(s, s), d = ctxOf(dark);
    d.drawImage(cloudPicture(v, 0), 0, 0); d.globalCompositeOperation = 'source-in'; d.fillStyle = '#05070a'; d.fillRect(0, 0, s, s);
    x.filter = `blur(${Math.round(s / 28)}px)`; x.drawImage(dark, 0, 0);
  });
}
/** The ground after: a dark burn with an uneven edge, darker and lighter inside. Four of them. */
function burnPicture(v: number): Picture {
  return picture(`burn:${v}`, 192, (x, s) => {
    const im = x.createImageData(s, s);
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      const dx = (i - s / 2) / (s / 2), dy = (j - s / 2) / (s / 2), d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      const edge = 0.62 + 0.22 * (fbm(2 + 1.6 * Math.cos(a), 2 + 1.6 * Math.sin(a), 50 + v) - 0.5) * 2, t = clamp((edge - d) / 0.32);
      const al = smooth(t) * (0.62 + 0.38 * fbm(i / 18, j / 18, 70 + v)) * (0.75 + 0.25 * smooth((0.5 - d) / 0.5)), p = 4 * (j * s + i);
      im.data[p] = 20; im.data[p + 1] = 16; im.data[p + 2] = 14; im.data[p + 3] = 255 * clamp(al);
    }
    x.putImageData(im, 0, 0);
  });
}

/** A ready picture stamped at a place: `size` across, turned, see-through. */
function stamp(ctx: Ctx, sp: Picture, x: number, y: number, size: number, rot = 0, alpha = 1): void {
  if (!(alpha > 0.004) || !(size > 0)) return;
  const was = ctx.globalAlpha;
  ctx.globalAlpha = was * Math.min(1, alpha);
  if (rot) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.drawImage(sp, -size / 2, -size / 2, size, size); ctx.restore(); } else ctx.drawImage(sp, x - size / 2, y - size / 2, size, size);
  ctx.globalAlpha = was;
}
function words(ctx: Ctx, text: string, x: number, y: number, px: number, o: { colour?: string; bold?: boolean; alpha?: number; shape?: ArrayLike<number> | null } = {}): void {
  ctx.save();
  if (o.shape) { ctx.transform(o.shape[0], o.shape[1], o.shape[2], o.shape[3], x, y); x = 0; y = 0; }
  ctx.globalAlpha *= o.alpha ?? 1;
  ctx.font = `${o.bold ? '600 ' : ''}${px.toFixed(1)}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, px / 4.2); ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(text, x, y);
  ctx.fillStyle = o.colour ?? '#f4f2ea'; ctx.fillText(text, x, y);
  ctx.restore();
}

// ---- One strike from above. Sizes are screen points, true to the map: `R` its fireball's radius at its largest, `H`
// how far most houses fell (the burnt ground reaches about there, the cloud's top spreads a little wider), `L` how far
// windows broke (the shock wave runs out to there). `shape`: how the map stretches the ground there (a circle on the
// ground is an ellipse on most maps), as a matrix of area 1.
type Shape = [number, number, number, number];
interface Above { x: number; y: number; R: number; H: number; L: number; shape: Shape; lot: StrikeLot; m: StrikeMoment; fires: number; stays: number; wind: number | null; seed: number; least: boolean; unit: number }

/** How near a strike is, by how far its houses fell on the screen: 0 far out (a point of light, a dark dot), 1 where its cloud and its fires have room. */
const nearOf = (H: number, unit: number) => smooth((H / unit - 5) / 7);
const shaped = (ctx: Ctx, a: Above, draw: () => void) => { ctx.save(); ctx.transform(a.shape[0], a.shape[1], a.shape[2], a.shape[3], a.x, a.y); draw(); ctx.restore(); };

/** The burnt ground (stays): out to about where most houses fell, its edge uneven, each turned its own way. Far out a dark dot. */
function drawBurn(ctx: Ctx, a: Above): number {
  const near = nearOf(a.H, a.unit), half = Math.max(a.least ? 4.2 * a.unit : 0, 1.8 * a.H), alpha = a.m.ground * a.stays * lerp(0.86, 0.92, near);
  if (alpha <= 0.004 || half < 0.2) return 0;
  // (Far out the uneven burn is too small to tell from a blot: a plain dark dot there, so that it reads.)
  const dot = a.least ? 1 - smooth((half / a.unit - 6) / 8) : 0;
  shaped(ctx, a, () => {
    if (dot < 1) stamp(ctx, burnPicture(a.lot.burn), 0, 0, 2 * half, a.lot.turn, alpha * (1 - dot));
    if (dot > 0) stamp(ctx, SOOT(), 0, 0, Math.max(11 * a.unit, 2.2 * half), 0, alpha * dot);
  });
  return half;
}
/** Fires in the ruins: small points, each strike its own scatter, dying down over days; far out one faint glow. */
function drawFires(ctx: Ctx, a: Above): number {
  const on = a.m.fires * a.fires * a.stays;
  if (on <= 0.004) return 0;
  const near = nearOf(a.H, a.unit), reach = 1.15 * a.H;
  shaped(ctx, a, () => {
    // (Far out: one bright point in its dark dot, as a town burning is seen from space.)
    if (near < 1 && a.least) stamp(ctx, DOT(), 0, 0, Math.max(9 * a.unit, 1.4 * a.H), 0, Math.min(1, 1.6 * on) * (1 - near));
    if (near > 0) for (let i = 0; i < a.lot.fires; i++) {
      const h = (k: number) => lotNumber(a.seed, 4 * i + k), ang = h(0) * 2 * Math.PI, d = Math.sqrt(h(1)) * reach;
      // (Each fire dies at its own time: the weaker ones first.)
      const own = lerp(0.5, 1, h(3)), left = clamp((on - (1 - own) * 0.9) / 0.35);
      stamp(ctx, EMBER(), d * Math.cos(ang), d * Math.sin(ang), Math.max(2.5 * a.unit, lerp(0.08, 0.2, h(2)) * a.H), 0, near * left * own);
    }
  });
  return Math.max(reach + 0.2 * a.H, 3 * a.unit);
}
/** The shock wave: a thin pale ring running out once. */
function drawShock(ctx: Ctx, a: Above): void {
  const s = a.m.shock, near = nearOf(a.H, a.unit);
  if (!s || near <= 0) return;
  shaped(ctx, a, () => {
    // (The moment's sizes are in fourteenths of its reach.)
    const k = a.L / 14, rr = s.radius * k;
    ctx.strokeStyle = `rgba(255,255,255,${(s.alpha * near).toFixed(3)})`; ctx.lineWidth = Math.max(1.2 * a.unit, s.width * k); ctx.beginPath(); ctx.arc(0, 0, rr, 0, 7); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${(0.21 * s.alpha * near).toFixed(3)})`; ctx.lineWidth = Math.max(3 * a.unit, 1.1 * k); ctx.beginPath(); ctx.arc(0, 0, Math.max(0.1, rr - 0.6 * k), 0, 7); ctx.stroke();
  });
}
/** The cloud's top from above with its shadow to the south-east: it rises (grows), drifts a little with the wind, stretches along it and thins. */
function drawCloud(ctx: Ctx, a: Above, colour?: string): void {
  const c = a.m.cloud, near = nearOf(a.H, a.unit);
  if (!c || near <= 0) return;
  // (The moment's sizes are such that a cloud of the middle lot spreads, at its widest, a little past where houses fell.)
  const k = a.H / 2.35, cr = c.radius * k, w = a.wind, dx = w === null ? 0 : c.drift * k * Math.sin(w), dy = w === null ? 0 : -c.drift * k * Math.cos(w);
  const st = w === null ? 1 : c.stretch, wa = w === null ? 0 : Math.PI / 2 - w, tone = a.lot.tone < 0.45 ? 0 : a.lot.tone < 0.8 ? 1 : 2;
  const put = (pic: Picture, px: number, py: number, alpha: number) => {
    if (alpha <= 0.004) return;
    ctx.save(); ctx.globalAlpha *= Math.min(1, alpha); ctx.translate(px, py); ctx.rotate(-wa); ctx.scale(st, 1 / Math.sqrt(st)); ctx.rotate(wa + a.lot.turn); ctx.drawImage(pic, -cr, -cr, 2 * cr, 2 * cr); ctx.restore();
  };
  shaped(ctx, a, () => {
    put(shadowPicture(a.lot.cloud), dx + 0.5 * cr, dy + 0.5 * cr, c.shadow * near);
    put(colour ? tinted(`cloud:${a.lot.cloud}:${tone}`, cloudPicture(a.lot.cloud, tone), colour) : cloudPicture(a.lot.cloud, tone), dx, dy, c.alpha * near);
  });
}
/** A ready picture in a colour (each point's colour times it), for the small pictures of a look. */
function tinted(key: string, pic: Picture, colour: string): Picture {
  return picture(`tinted:${colour}:${key}`, pic.width, (x, s) => {
    x.drawImage(pic, 0, 0, s, s); x.globalCompositeOperation = 'multiply'; x.fillStyle = colour; x.fillRect(0, 0, s, s);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(pic, 0, 0, s, s);
  });
}
/** The fireball (white, then yellow, orange, dark red) and the flash (half a second of white over everything near); both add light. */
function drawLight(ctx: Ctx, a: Above): void {
  const f = a.m.fireball, fl = a.m.flash, min = a.least ? a.unit : 0;
  if (f) stamp(ctx, FIRE(), a.x, a.y, 2.6 * Math.max(2.2 * min, f.radius * a.R), 0, f.alpha);
  if (fl) stamp(ctx, FLASH(), a.x, a.y, 2 * Math.max(7 * min, (fl.radius / 15) * 1.15 * a.L), 0, fl.alpha);
}

// ---- The frame (D13002): every strike of the map with a look named, a single one or one of a brushed set, as rows of
// stamps for the graphics card (`disaster-stamps.ts`), far out and close in by the same rules; words and dashed lines
// are drawn after, on the map's own picture.
export interface LooksFrame {
  world: World; spaceId: string; t: Instant; view: View; sheet: Sheet;
  /** A film's clock: screen seconds since the frame that shows a moment (absent: the working map, where strikes are set going). */
  secondsSince?: (t0: Instant) => number;
  /** Screen seconds into a film (0 on the working map): for what flickers. */
  mediaSeconds?: number;
  /**
   * The map's land as a picture over the whole frame, and a word that changes when it does (null: the map has none;
   * nothing is cut). Asked for only when needed. `whole`: of all of a large picture of which a piece is drawn.
   */
  land: (whole?: boolean) => { canvas: CanvasImageSource; key: string } | null;
  /** The layers shown (absent: all): a look is drawn while any layer its disaster lies on is; `alone`: one layer is exported by itself. */
  layers?: readonly string[]; alone?: boolean;
  /** (D13009) The project's shapes over time: where a placed condition lies at the moment drawn (absent: no names of such are written). */
  engine?: { featuresAt(layerId: string, t: Instant): Array<{ feature: string; parts: number[][]; since: Instant }>; featureHistory(featureId: string): Array<{ t: Instant; parts: number[][] | null }> };
  /** The picture is laid on a globe: what is drawn round on the screen elsewhere (a sign, a point of light) is round on the ground here, so that it is round on the globe. */
  onSphere?: boolean;
}

/** (For tests: what the last frame drew, and what it cost: `ms` all of ours, `card` the graphics card's share of it.) */
export const lastLooks = { symbols: 0, points: 0, realistic: 0, rings: 0, zones: 0, names: 0, playing: 0, strikes: 0, seen: 0, stamps: 0, ms: 0, card: 0, sphere: false, /** (D13005) Brushed signs not shown because they would stand in the sea. */ atSea: 0 };

const pictureSheet = { now: null as PictureSheet | null };
const layers = new StampLayers(), realLayers = new RealLayers();
const slotOf = (key: string, size: number, pic: () => Picture): Slot | null => {
  const sh = pictureSheet.now ?? (pictureSheet.now = new PictureSheet());
  return sh.slot(key, size, (c, s) => c.drawImage(pic() as CanvasImageSource, 0, 0, s, s));
};
/** A soft round spot (for what is summed: far fires, the pall). */
const SOFT = () => glow('soft', [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.72)'], [0.55, 'rgba(255,255,255,0.26)'], [0.8, 'rgba(255,255,255,0.06)'], [1, 'rgba(255,255,255,0)']]);
/** A hard small spot with a soft rim (a fire's bright point from far). */
const CORE = () => glow('core', [[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,0.9)'], [0.75, 'rgba(255,255,255,0.25)'], [1, 'rgba(255,255,255,0)']]);
/** Fallout lying downwind of a strike (the wind to the right): a streak, widest a third of the way out, patchy, thinning to nothing. Four of them. */
function streakPicture(v: number): Picture {
  return picture(`streak:${v}`, 160, (x, s) => {
    const im = x.createImageData(s, s);
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      const u = (i + 0.5) / s, w = ((j + 0.5) / s - 0.5) * 2;
      // (Its middle line wavers; its half-width swells then narrows; hot spots along it.)
      const mid = 0.16 * (fbm(u * 3 + 5, 1.5, 800 + v, 3) - 0.5) * u * 2, half = 0.07 + 0.3 * Math.sin(Math.PI * Math.min(1, u * 1.25)) ** 0.7 * (0.7 + 0.6 * fbm(u * 4, 7, 820 + v, 2));
      const across = Math.max(0, 1 - Math.abs(w - mid) / half), along = smooth(u / 0.06) * (1 - smooth((u - 0.45) / 0.55)) ** 1.3;
      const patch = 0.35 + 0.95 * fbm(i / 13, j / 9, 840 + v, 4), al = smooth(across) * along * patch, p = 4 * (j * s + i);
      im.data[p] = im.data[p + 1] = im.data[p + 2] = 255; im.data[p + 3] = 255 * clamp(al);
    }
    x.putImageData(im, 0, 0);
  });
}

// (Rows kept from frame to frame for the strikes in view: where each is, how the map stretches the ground there, which
// group and which of its strikes, its age and its seconds.)
let room = 0, vx = new Float32Array(0), vy = new Float32Array(0), vk = new Float32Array(0), vsh = new Float32Array(0), vage = new Float64Array(0), vsec = new Float64Array(0), vgroup = new Int32Array(0), vj = new Int32Array(0), vthin = new Float32Array(0);
function roomFor(n: number): void {
  if (n <= room) return;
  const m = Math.max(1024, 2 * room, n), grow = <T extends Float32Array | Float64Array | Int32Array>(a: T, k = 1): T => { const b = new (a.constructor as new (n: number) => T)(m * k); b.set(a); return b; };
  vx = grow(vx); vy = grow(vy); vk = grow(vk); vsh = grow(vsh, 4); vage = grow(vage); vsec = grow(vsec); vgroup = grow(vgroup); vj = grow(vj); vthin = grow(vthin);
  room = m;
}
const DAY = 86_400_000;
const after = (t: Instant, days: number): Instant => { const ms = t.ms + Math.round(days * DAY), d = Math.floor(ms / DAY); return { day: t.day + d, ms: ms - d * DAY }; };
const ones = new WeakMap<DisasterThing, Strikes>();
/** A thing's strikes as rows: a set's, or the one it is. */
export function strikesOfThing(th: DisasterThing): Strikes {
  if (th.set && th.kind === 'nuclear') return setStrikes(th.set);
  let s = ones.get(th);
  if (!s) {
    // (D13004) Another kind: its sizes as the yields whose signs are as large (`sizeAsYield`), so that all kinds are sized and thinned out by one rule.
    if (th.set) { const real = setStrikes(th.set), kt = new Float32Array(real.n); for (let j = 0; j < real.n; j++) kt[j] = sizeAsYield(th.kind, real.kt[j]); s = { ...real, kt }; }
    else s = oneStrike(th.at, sizeAsYield(th.kind, th.size), th.parts[0]?.source.seed ?? 1);
    ones.set(th, s);
  }
  return s;
}
/** The size of strike `j` of a thing in its own unit (a yield, a magnitude, kilometres). */
const sizeOf = (th: DisasterThing, j: number): number => (th.set ? setStrikes(th.set).kt[j] : th.size);
const hex = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16) / 255, parseInt(c.slice(3, 5), 16) / 255, parseInt(c.slice(5, 7), 16) / 255];
const mul = (A: readonly number[], b0: number, b1: number, b2: number, b3: number, o: number[]) => { o[0] = A[0] * b0 + A[2] * b1; o[1] = A[1] * b0 + A[3] * b1; o[2] = A[0] * b2 + A[2] * b3; o[3] = A[1] * b2 + A[3] * b3; return o; };

interface Group {
  th: DisasterThing; look: DisasterLook; /** (D13004) Not a nuclear strike: a Symbol whatever is named. */ other: boolean; s: Strikes; lots: Lots; age0: number; sec: (j: number, age: number) => number; wind: number | null; ground: boolean; tried: boolean;
  /** (D13003) How long its look plays on the screen; a strike past its seconds (only what stays), by its settings. */
  len: number; settled: StrikeMoment;
  /** (D13007) Another kind as it is seen from above; a slow one's main condition (its life says how far it is), and the size it is planned for. */
  real: boolean; slow: { source: FieldSource; size: number } | null; /** Of a set, only what stands on land is there. */ onLand?: boolean;
}
/** (D13007) A slow kind's main condition: its fire, its floodwater, its dried land. */
const slowOf = (th: DisasterThing): Group['slow'] => {
  if (!isSlow(th.kind)) return null;
  const type = th.kind === 'wildfire' ? 'fire' : th.kind === 'flood' ? 'flood' : 'drought', p = th.parts.find((q) => q.type === type);
  return p ? { source: p.source, size: th.size } : null;
};

/**
 * Every nuclear strike of the map with a look named, as it is at `t`, drawn on `ctx`. Those kept from before (no look
 * named) are left to the drawing of before.
 */
/** (D13005) The map's land read small (kept while it stays), to tell whether a brushed sign stands on land: 384 points across. */
let landSmall: { key: string; w: number; h: number; a: Uint8ClampedArray } | null = null;
function landReader(land: { canvas: CanvasImageSource; key: string }, W: number, H: number): (x: number, y: number) => boolean {
  if (landSmall?.key !== land.key) {
    const w = 384, h = Math.max(1, Math.round((384 * H) / W)), c = canvasOf(w, h), x = ctxOf(c);
    x.drawImage(land.canvas, 0, 0, w, h);
    landSmall = { key: land.key, w, h, a: x.getImageData(0, 0, w, h).data };
  }
  const L = landSmall;
  return (x, y) => { const i = Math.floor((x / W) * L.w), j = Math.floor((y / H) * L.h); return i < 0 || j < 0 || i >= L.w || j >= L.h || L.a[4 * (j * L.w + i) + 3] > 96; };
}
/** (D13007) Of each brushed set, the members not drawn because they would lie in the sea, as far as a picture has asked: the mark of a chosen set leaves them out. */
const seaOf = new Map<string, Set<number>>();
export const membersAtSea = (id: string): ReadonlySet<number> | undefined => seaOf.get(id);
/** (D13005) Whether a thing's signs keep to the land: a brushed set of a kind that lies on the ground, placed by the new ways and not told "land and sea". */
const signsOnLand = (th: DisasterThing, look: DisasterLook): boolean => !!th.set && th.kind !== 'nuclear' && look.ways === 4 && (look.ground === 'land' || (look.ground === 'nature' && !!th.parts[0] && natureOf(th.parts[0].type, th.parts[0].name) === 'land'));
/**
 * (D13007) Whether a disaster's look goes with the layers shown: with any it lies on; with one exported by itself only
 * where that is the topmost of its own (of those where something of it is drawn as a condition, if there are any), or it
 * would be there again in every layer's pictures.
 */
export function withLayers(th: DisasterThing, f: Pick<LooksFrame, 'world' | 'layers' | 'alone'>): boolean {
  if (!f.layers || !th.parts.length) return true;
  let any = false, top: string | null = null, high = -Infinity;
  for (const p of th.parts) {
    if (f.layers.includes(p.layerId)) any = true;
    if (!f.alone) { if (any) return true; continue; }
    const l = f.world.get('layer', p.layerId), at = (l?.sort_order ?? 0) + (p.source.hidden ? 0 : 1e6);
    if (l?.visible && at > high) { high = at; top = l.id; }
  }
  return any && (top === null || f.layers.includes(top));
}
const named = new WeakMap<World, { revision: number; of: Map<string, ConditionThing[]> }>();
/** The conditions placed by themselves whose name is written on the map (worked out once for each state of the project). */
function namedConditions(world: World, spaceId: string): ConditionThing[] {
  let k = named.get(world);
  if (!k || k.revision !== world.revision) named.set(world, (k = { revision: world.revision, of: new Map() }));
  let list = k.of.get(spaceId);
  if (!list) k.of.set(spaceId, (list = conditionsOn(world, spaceId).filter((c) => c.source.label && !c.source.hidden)));
  return list;
}
/** (D13009) A placed condition's name, written where it lies while it is there. */
function drawConditionNames(ctx: CanvasRenderingContext2D, f: LooksFrame): void {
  const { world, spaceId, t, view, sheet, engine } = f, list = engine ? namedConditions(world, spaceId) : [];
  if (!list.length || !engine) return;
  const [pk, pe, pf] = sheet.placement(view), m = ctx.getTransform().multiply(new DOMMatrix([pk, 0, 0, pk, pe, pf]));
  const maxLat = sheet.kind === 'mercator' ? 85.05 : 90, u = view.unit, W = ctx.canvas.width, H = ctx.canvas.height;
  const at = new Map<string, Array<{ feature: string; parts: number[][]; since: Instant }>>();
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const c of list) {
    if (f.layers && !f.layers.includes(c.layerId)) continue;
    let here = at.get(c.layerId);
    if (!here) at.set(c.layerId, (here = engine.featuresAt(c.layerId, t)));
    const fa = here.find((x) => x.feature === c.id);
    if (!fa?.parts.length) continue;
    const age = daysBetween(onsetOf(engine.featureHistory(c.id), t, compare) ?? fa.since, t), items = c.source.scatter ? scatterItems(c.source.scatter) : null;
    if (!(age >= 0) || age > lifespan(c.source) + (c.source.scatter?.spreadDays ?? 0)) continue;
    // (Many brushed at once: named at their middle.)
    let lon = fa.parts[0][0], lat = fa.parts[0][1];
    if (items?.length) { lon = 0; lat = 0; for (const it of items) { lon += ((it.lon - items[0].lon + 540) % 360) - 180; lat += it.lat; } lon = items[0].lon + lon / items.length; lat /= items.length; }
    for (const copy of sheet.copies([lon - 1, lat - 1, lon + 1, lat + 1])) {
      const [px, py] = projectPoint(sheet.kind, lon + 360 * copy - sheet.lonRef, Math.max(-maxLat, Math.min(maxLat, lat)));
      if (!Number.isFinite(px) || !Number.isFinite(py)) continue;
      const sx = (px - sheet.ox) * sheet.S, sy = (py - sheet.oy) * sheet.S, x = m.a * sx + m.c * sy + m.e, y = m.b * sx + m.d * sy + m.f;
      if (x < -200 || y < -40 || x > W + 200 || y > H + 40) continue;
      words(ctx, c.name, x, y, 12 * u);
      lastLooks.names++;
    }
  }
  ctx.restore();
}

/**
 * (D13010) The graphics card draws the looks on a picture of at most 4,096 points a side (a larger one was drawn
 * smaller and stretched: softer, in an 8K film's frame, a large still, the globe's close picture). A larger frame is
 * drawn in pieces of at most that size, as a poster's pieces are (what lies over a join is the same from both sides).
 */
const MOST_SIDE = 4096;
let pieceCanvas: OffscreenCanvas | null = null;
export function drawDisasterLooks(ctx: CanvasRenderingContext2D, f: LooksFrame): void {
  const W = ctx.canvas.width, H = ctx.canvas.height, own = ctx.getTransform();
  // (Not a piece of a poster, which is small already, nor a turned or sheared frame; nor where a picture cannot be made apart.)
  if ((W <= MOST_SIDE && H <= MOST_SIDE) || own.b || own.c || Math.abs(own.e) > 0.5 || Math.abs(own.f) > 0.5 || own.a * f.view.width > W + 1 || own.d * f.view.height > H + 1 || typeof OffscreenCanvas === 'undefined') { drawLooksWhole(ctx, f); return; }
  const nx = Math.ceil(W / MOST_SIDE), ny = Math.ceil(H / MOST_SIDE), tw = Math.ceil(W / nx), th = Math.ceil(H / ny);
  const sum = { ...lastLooks, ms: 0, card: 0 };
  let whole: ReturnType<LooksFrame['land']> | undefined, cut: { canvas: OffscreenCanvas; key: string } | null = null;
  const landWhole = () => (whole === undefined ? (whole = f.land(false)) : whole);
  for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) {
    const x0 = ix * tw, y0 = iy * th, w = Math.min(tw, W - x0), h = Math.min(th, H - y0);
    const c = (pieceCanvas ??= new OffscreenCanvas(w, h));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext('2d') as unknown as CanvasRenderingContext2D;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
    g.setTransform(own.a, 0, 0, own.d, own.e - x0, own.f - y0);
    drawLooksWhole(g, {
      ...f,
      // (The land under this piece, cut from the whole frame's; for where each of a set stands, the whole frame's itself.)
      land: (all) => {
        const L = landWhole();
        if (!L || all) return L;
        const src = L.canvas as OffscreenCanvas, kx = src.width / W, ky = src.height / H, key = `${L.key}|piece${x0},${y0},${w},${h}`;
        if (cut?.key === key) return cut;
        const cw = Math.max(1, Math.round(w * kx)), ch = Math.max(1, Math.round(h * ky)), lc = new OffscreenCanvas(cw, ch);
        (lc.getContext('2d') as OffscreenCanvasRenderingContext2D).drawImage(src, x0 * kx, y0 * ky, w * kx, h * ky, 0, 0, cw, ch);
        return (cut = { canvas: lc, key });
      },
    });
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(c, x0, y0); ctx.restore();
    for (const k of Object.keys(sum) as Array<keyof typeof lastLooks>) { if (k === 'ms' || k === 'card') sum[k] += lastLooks[k]; else if (k === 'sphere') sum.sphere = lastLooks.sphere; else if (ix + iy === 0 || (lastLooks[k] as number) > (sum[k] as number)) (sum[k] as number) = lastLooks[k] as number; }
  }
  Object.assign(lastLooks, sum);
}
function drawLooksWhole(ctx: CanvasRenderingContext2D, f: LooksFrame): void {
  Object.assign(lastLooks, { symbols: 0, points: 0, realistic: 0, rings: 0, zones: 0, names: 0, playing: 0, strikes: 0, seen: 0, stamps: 0, ms: 0, card: 0, atSea: 0 });
  const began = wallMs();
  // (D13010: a picture told to be the working map's is not a film's, whatever clock it brings.)
  const filmClock = liveAt === null ? f.secondsSince : undefined;
  const { world, spaceId, t, view, sheet } = f;
  const space = world.get('map_space', spaceId);
  if (!space || space.kind !== 'sphere' || sheet.kind === 'flat') return;
  const groups: Group[] = [];
  const at = nowMs();
  for (const th of disasterThings(world).values()) {
    if (th.spaceId !== spaceId || !th.t || !th.look?.appearance || th.look.flat || compare(th.t, t) > 0 || !withLayers(th, f)) continue;
    const look = lookNow(th);
    if (!look?.appearance) continue;
    const s = strikesOfThing(th), t0 = th.t, tried = !!preview?.ids.has(th.id);
    let sec: Group['sec'];
    if (tried) { const v = preview!.change.appearance === 'realistic' ? 6.5 * ((look.style?.playSeconds ?? PLAY_SECONDS) / PLAY_SECONDS) : Infinity; sec = () => v; }
    else if (held !== null) { const h = held; sec = typeof h === 'number' ? () => h : (_j, age) => age * h.perDay; }
    else if (filmClock) { const since = filmClock, of = setSeconds(s.span, (d) => since(d > 0 ? after(t0, d) : t0)); sec = (j) => of(s.delay[j]); }
    else { const id = th.id; sec = th.set ? (j) => liveSecondsOf(id, j, at) : () => liveSeconds(id, at); }
    groups.push({ th, look, other: th.kind !== 'nuclear', s, lots: lotsOf(s), age0: daysBetween(t0, t), sec, wind: look.wind === 'none' ? null : th.windDeg * (Math.PI / 180), ground: look.burst === 'ground', tried, len: playLength(look.style), settled: look.style?.parts ? strikeMoment(Infinity, PACE_1, look.style) : SETTLED, ...(th.kind !== 'nuclear' && look.appearance === 'realistic' ? { real: true, slow: slowOf(th), onLand: signsOnLand(th, look) } : { real: false, slow: null }) });
    lastLooks.strikes += s.n;
  }
  // (D13009) The names of conditions placed by themselves, where one is asked for.
  drawConditionNames(ctx, f);
  if (!groups.length) return;
  const Rkm = (space.radius_m ?? 6371008.8) / 1000, u = view.unit, rad = Math.PI / 180;
  const [pk, pe, pf] = sheet.placement(view);
  const m = ctx.getTransform().multiply(new DOMMatrix([pk, 0, 0, pk, pe, pf]));
  const W = ctx.canvas.width, H = ctx.canvas.height, maxLat = sheet.kind === 'mercator' ? 85.05 : 90, kind = sheet.kind, S = sheet.S;
  // (D13007) A large picture is drawn in pieces, and what lies over a join must be the same from both sides: every piece
  // works through all that is in the whole picture (how crowded a place is, how finely each one is made, which of a set
  // would stand in the sea), and draws what falls on it. The whole lies on this canvas from (`ox`, `oy`), `PW` × `PH`; on
  // the working map and in a film it is the canvas itself.
  const own = ctx.getTransform(), ww = own.a * view.width, wh = own.d * view.height;
  const part = !own.b && !own.c && (Math.abs(own.e) > 0.5 || Math.abs(own.f) > 0.5 || ww > W + 1 || wh > H + 1);
  const ox = part ? own.e : 0, oy = part ? own.f : 0, PW = part ? ww : W, PH = part ? wh : H;
  let PX = 0, PY = 0;
  const toScreen = (lon: number, lat: number): boolean => {
    const [px, py] = projectPoint(kind, lon - sheet.lonRef, lat > maxLat ? maxLat : lat < -maxLat ? -maxLat : lat);
    if (!Number.isFinite(px) || !Number.isFinite(py)) return false;
    const sx = (px - sheet.ox) * S, sy = (py - sheet.oy) * S;
    PX = m.a * sx + m.c * sy + m.e; PY = m.b * sx + m.d * sy + m.f;
    return true;
  };
  // (About how many screen points a kilometre is, at the middle of the picture: for what is left out before it is placed exactly.)
  const k0 = (S * Math.hypot(m.a, m.b)) / Rkm, perDeg = Rkm * rad;

  // ---- Which strikes are in the picture, where, and how the map stretches the ground there.
  const wrapped = !!f.onSphere;
  let nv = 0;
  for (let g = 0; g < groups.length; g++) {
    const G = groups[g], s = G.s, ex = G.look.extras, long = (ex?.smoke ? 420 : 0) + (ex?.fallout ? 260 : 0);
    // (D13007: another kind seen from above reaches as far as its own waves, plume or shock.)
    const realKm = G.real ? realReachKm(G.th.kind, G.th.set ? G.th.set.most : G.th.size) * (G.look.style?.larger ?? 1) : 0;
    const reachDeg = Math.min(60, Math.max(long + 400, realKm) / perDeg + 60 * u / (k0 * perDeg));
    const copies = sheet.copies([s.box[0] - reachDeg * 2, Math.max(-90, s.box[1] - reachDeg), s.box[2] + reachDeg * 2, Math.min(90, s.box[3] + reachDeg)]);
    for (const copy of copies) for (let j = 0; j < s.n; j++) {
      let age = G.age0 - s.delay[j];
      // (D13008: one of a set yet to come by the date viewed is drawn while a playing over on the working map shows it.)
      if (age < 0) { if (!G.th.set || G.tried || held !== null || filmClock || !(liveSecondsOf(G.th.id, j, at) < Infinity)) continue; age = 0; }
      const lon = s.lon[j] + 360 * copy, lat = s.lat[j];
      if (!toScreen(lon, lat)) continue;
      const x = PX, y = PY, c = Math.cbrt(s.kt[j]);
      // (Its light reaches about one and a half kilometres for each kiloton's cube root; three times that for the map's stretch.)
      const far = (G.real ? realKm : 4.8 * c * (G.look.style?.larger ?? 1) + long) * k0 * 2 + 70 * u;
      if (x < ox - far || y < oy - far || x > ox + PW + far || y > oy + PH + far) continue;
      // (A step east and a step north of it on the picture: how many screen points a kilometre is there, each way.)
      const dLat = lat > 80 ? -0.04 : 0.04, dLon = 0.04 / Math.max(0.05, Math.cos(lat * rad));
      if (!toScreen(lon + dLon, lat)) continue;
      const ax = (PX - x) / (0.04 * perDeg), ay = (PY - y) / (0.04 * perDeg);
      if (!toScreen(lon, lat + dLat)) continue;
      const bx = (PX - x) / (dLat * perDeg), by = (PY - y) / (dLat * perDeg), k = Math.sqrt(Math.abs(ax * by - ay * bx));
      if (!(k > 0) || !Number.isFinite(k)) continue;
      roomFor(nv + 1);
      const sec = G.sec(j, age);
      // (In a playing over on the working map: yet to come.)
      if (sec < 0) continue;
      vx[nv] = x; vy[nv] = y; vk[nv] = k; vage[nv] = age; vsec[nv] = sec; vgroup[nv] = g; vj[nv] = j;
      // (East to the right, south down, as a matrix of area 1.)
      vsh[4 * nv] = ax / k; vsh[4 * nv + 1] = ay / k; vsh[4 * nv + 2] = -bx / k; vsh[4 * nv + 3] = -by / k;
      nv++;
    }
  }
  lastLooks.seen = nv; lastLooks.sphere = wrapped;
  if (!nv) { lastLooks.ms = wallMs() - began; return; }
  // How crowded each place is: a point of light is smaller and fainter the more crowd round it.
  const crowd = new Crowd(PW, PH, CROWD_CELL * u);
  for (let i = 0; i < nv; i++) crowd.add(vx[i] - ox, vy[i] - oy);
  for (let i = 0; i < nv; i++) vthin[i] = thinOf(crowd.near(vx[i] - ox, vy[i] - oy));

  layers.clear(); realLayers.clear();
  // (D13007: how finely each of the others is made, by how many of them are in view.)
  let reals = 0;
  for (let i = 0; i < nv; i++) if (groups[vgroup[i]].real) reals++;
  const detail = Math.min(1, Math.max(0.12, Math.sqrt(9 / Math.max(1, reals)))); realLayers.finely = detail >= 1;
  const L = layers, sh4 = [1, 0, 0, 1], M = [0, 0, 0, 0], M2 = [0, 0, 0, 0];
  const dotS = slotOf('dot', 64, DOT), flashS = slotOf('flash', 64, FLASH), fireS = slotOf('fire', 64, FIRE), emberS = slotOf('ember', 64, EMBER), sootS = slotOf('soot', 64, SOOT), softS = slotOf('soft', 64, SOFT), coreS = slotOf('core', 64, CORE);
  const cal = calendarOfSpace(space);
  const labels: Array<{ x: number; y: number; text: string; px: number; alpha: number; colour?: string; shape?: number[] | null }> = [];
  const zones: Array<{ x: number; y: number; shape: number[]; r: number; km: number; sign: boolean }> = [];
  const signs: number[] = [];
  const named: Array<{ i: number; r: number[]; rings: ReturnType<typeof nuclearRings>; colours: string[] | null }> = [];
  let smokeWind = 0, smokeWinds = 0;
  let ringNear = 0, ringCount = 0;
  const seenIn = new Set<number>();
  let onLand: ((x: number, y: number) => boolean) | null | undefined;
  const isLand = (x: number, y: number): boolean => { if (onLand === undefined) { const land = f.land(part); onLand = land ? landReader(land, PW, PH) : null; } return onLand ? onLand(x - ox, y - oy) : true; };
  const ashore = (id: string, j: number, x: number, y: number): boolean => {
    if (isLand(x, y)) { seaOf.get(id)?.delete(j); return true; }
    let sea = seaOf.get(id);
    if (!sea) seaOf.set(id, sea = new Set());
    sea.add(j); lastLooks.atSea++;
    return false;
  };

  for (let i = 0; i < nv; i++) {
    const g = vgroup[i], G = groups[g], j = vj[i], look = G.look, s = G.s, lots = G.lots, x = vx[i], y = vy[i], k = vk[i], age = vage[i], sec = vsec[i], kt = s.kt[j], style = look.style, thin = vthin[i];
    const stays = staysAt(style, age);
    if (!seenIn.has(g)) { seenIn.add(g); if (seaOf.size && G.th.set && !G.onLand && !signsOnLand(G.th, look)) seaOf.delete(G.th.id); if (G.other && !G.real) { /* a sign */ } else if (look.appearance === 'realistic') lastLooks.realistic += s.n; else if (look.appearance === 'rings') lastLooks.rings += s.n; }
    const c = Math.cbrt(kt), gr = G.ground, least = !style?.trueSize, yf = yieldShare(kt);
    const shape = [vsh[4 * i], vsh[4 * i + 1], vsh[4 * i + 2], vsh[4 * i + 3]];
    // (What is round on the screen far out: on a globe's picture, round on the ground.)
    const rd = wrapped ? shape : ROUND;
    const playing = Number.isFinite(sec) && sec < G.len && !G.tried;

    if (G.real) {
      // (D13007) Another kind as it is seen from above; one of a set that would lie in the sea is not there, as with its sign.
      if (G.onLand && !ashore(G.th.id, j, x, y)) continue;
      const size = sizeOf(G.th, j), slow = G.slow ? slowNow(G.th.kind, G.slow.source, shownAge(G.th, age, at, !!filmClock)) : null, seed = s.seed[j];
      // (A set's quakes each break their own way, about the way chosen.)
      const wind = G.th.kind === 'earthquake' ? G.th.windDeg * rad + (G.th.set ? 1.1 * (lots.stretch[j] - 0.5) : 0) : G.wind;
      if (playing && !slow) lastLooks.playing++;
      drawReal(realLayers, { kind: G.th.kind, size, seed, x, y, k, shape, round: rd, age, sec: playing ? sec : Infinity, pace: lots.pace[j], wind, style, extras: look.extras, stays, thin, share: yf, unit: u, detail, land: isLand, ...(slow ? { reach: slow.reach * (G.th.set ? size / G.slow!.size : 1), runs: slow.runs, left: slow.left } : {}) });
      if (look.extras?.name && !G.th.set && stays > 0) labels.push({ x, y: y + realHalf({ kind: G.th.kind, size, k, style, unit: u }) + 12 * u, text: nameOf(world, G.th, cal), px: 12 * u, alpha: stays, shape: wrapped ? shape : null });
    }
    else if (look.appearance === 'symbol' || G.other) {
      // (D13005) A brushed sign of a kind that lies on the ground is not shown where it would stand in the sea.
      if (stays > 0 && G.other && G.th.set && signsOnLand(G.th, look) && !ashore(G.th.id, j, x, y)) continue;
      if (stays > 0) { signs.push(i); if (playing && sec < arrivalSeconds(style)) lastLooks.playing++; }
    }
    else if (look.appearance === 'realistic') {
      // From above. Sizes on the screen, true to the map: `R` the fireball at its largest, `Hs` how far most houses fell,
      // `Ls` how far windows broke. Far out each has a least size, by its yield and by the crowd round it.
      // (D13003: so many times larger than life, where chosen.)
      const big = style?.larger ?? 1, scale = lots.scale[j] * big, R = 0.07 * kt ** 0.4 * scale * k, Hs = 0.59 * c * (gr ? 0.7 : 1) * scale * k, Ls = 1.56 * c * (gr ? 0.65 : 1) * k * big;
      const near = nearOf(Hs, u), small = least ? yf * thin * u : 0;
      if (playing) lastLooks.playing++;
      // (Far out a round point; nearer, stretched as the map stretches the ground.)
      sh4[0] = lerp(rd[0], shape[0], near); sh4[1] = lerp(rd[1], shape[1], near); sh4[2] = lerp(rd[2], shape[2], near); sh4[3] = lerp(rd[3], shape[3], near);
      const pace = lots.pace[j];
      const mo = playing ? strikeMoment(sec, { pace, reach: lots.reach[j], stretch: lots.stretch[j] }, style) : G.settled;
      // The burnt ground (stays): out to about where most houses fell, its edge uneven, each turned its own way; far out a soft dark spot.
      const trueHalf = 1.8 * Hs * partSize(partOf(style, 'ground')), half = Math.max(5.2 * small, trueHalf), burnA = mo.ground * stays * lerp(0.8, 0.92, near);
      if (burnA > 0.004 && half > 0.2) {
        const spot = least ? 1 - smooth((trueHalf / u - 5) / 7) : 0;
        if (spot < 1) { const v = lots.burn[j], tn = lots.turn[j]; mul(sh4, half * Math.cos(tn), half * Math.sin(tn), -half * Math.sin(tn), half * Math.cos(tn), M); L.put(L.burn, slotOf(`burn:${v}`, 192, () => burnPicture(v)), x, y, M[0], M[1], M[2], M[3], burnA * (1 - spot)); }
        if (spot > 0) L.spot(L.burn, sootS, x, y, 2.9 * half, burnA * spot, rd);
      }
      // Fires in the ruins, dying down over days: close in small points, each strike its own scatter; far out one glow,
      // as a town burning is seen at night, and where many burn their light adds up.
      const on = mo.fires * firesAt(age) * stays;
      if (on > 0.004) {
        if (near < 1 && least) {
          L.spot(L.fire, softS, x, y, Math.max(21 * small, 3.2 * Hs), 0.4 * on * (1 - near), rd);
          L.spot(L.fire, coreS, x, y, Math.max(7.5 * small, 1.1 * Hs), Math.min(1, 1.7 * on) * (1 - near), rd);
        }
        if (near > 0) {
          let st = (s.seed[j] * 2654435761) >>> 0 || 1;
          const h = () => { st = (st + 0x6d2b79f5) >>> 0; let q = st; q = Math.imul(q ^ (q >>> 15), q | 1); q ^= q + Math.imul(q ^ (q >>> 7), q | 61); return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
          const reach = 1.15 * Hs * partSize(partOf(style, 'fires')), count = Math.ceil(lots.fires[j] * Math.min(1, 0.35 + near));
          for (let e = 0; e < count; e++) {
            const ang = h() * 2 * Math.PI, d = Math.sqrt(h()) * reach, sz = h(), own = lerp(0.5, 1, h()), left = clamp((on - (1 - own) * 0.9) / 0.35);
            const ex = d * Math.cos(ang), ey = d * Math.sin(ang);
            L.dot(L.fire, emberS, x + sh4[0] * ex + sh4[2] * ey, y + sh4[1] * ex + sh4[3] * ey, Math.max(2.6 * u, lerp(0.08, 0.2, sz) * Hs), near * left * own);
          }
        }
      }
      if (playing) {
        // The shock wave: a thin pale ring running out once; far out it still runs out a little way, so that it is seen.
        const sw = mo.shock, show = Math.max(near, least ? 0.62 : 0);
        if (sw && show > 0) {
          const kk = Math.max(Ls, 15 * small) / 14, rr = sw.radius * kk;
          L.ring(L.shock, x, y, sh4, rr, Math.max(1.2 * u, sw.width * kk), 1, 1, 1, sw.alpha * show);
          L.ring(L.shock, x, y, sh4, Math.max(0.1, rr - 0.6 * kk), Math.max(3 * u, 1.1 * kk), 1, 1, 1, 0.21 * sw.alpha * show);
        }
        // The cloud's top from above with its shadow to the south-east: it rises (grows), drifts with the wind, stretches along it and thins.
        const cl = mo.cloud;
        if (cl && near > 0) {
          const kk = Hs / 2.35, cr = cl.radius * kk, w = G.wind, dx = w === null ? 0 : cl.drift * kk * Math.sin(w), dy = w === null ? 0 : -cl.drift * kk * Math.cos(w);
          const stc = w === null ? 1 : cl.stretch, wa = w === null ? 0 : Math.PI / 2 - w, tone = lots.tone[j] < 0.45 ? 0 : lots.tone[j] < 0.8 ? 1 : 2, v = lots.cloud[j], tn = wa + lots.turn[j];
          // (Turned its own way, stretched along the wind, laid as the map stretches the ground.)
          mul([Math.cos(-wa), Math.sin(-wa), -Math.sin(-wa), Math.cos(-wa)], stc * Math.cos(tn), Math.sin(tn) / Math.sqrt(stc), -stc * Math.sin(tn), Math.cos(tn) / Math.sqrt(stc), M2);
          mul(sh4, cr * M2[0], cr * M2[1], cr * M2[2], cr * M2[3], M);
          const cx = x + sh4[0] * dx + sh4[2] * dy, cy = y + sh4[1] * dx + sh4[3] * dy, ox = 0.5 * cr, oy = 0.5 * cr;
          L.put(L.shadow, slotOf(`shadow:${v}`, CLOUD_PX, () => shadowPicture(v)), cx + sh4[0] * ox + sh4[2] * oy, cy + sh4[1] * ox + sh4[3] * oy, M[0], M[1], M[2], M[3], cl.shadow * near);
          const cc = style?.cloudColour ? hex(style.cloudColour) : WHITE;
          L.put(L.cloud, slotOf(`cloud:${v}:${tone}`, CLOUD_PX, () => cloudPicture(v, tone)), cx, cy, M[0], M[1], M[2], M[3], cl.alpha * near, cc[0], cc[1], cc[2]);
        }
        // The fireball (white, then yellow, orange, dark red) and the flash (half a second of white): both add light.
        if (mo.fireball) { const fc = style?.fireColour; L.spot(L.light, fc ? slotOf(`fire:${fc}`, 64, () => fireOf(fc)) : fireS, x, y, 2.6 * Math.max(3.6 * small, mo.fireball.radius * R), mo.fireball.alpha, sh4); }
        if (mo.flash) L.spot(L.light, flashS, x, y, 2 * Math.max(13 * small, (mo.flash.radius / 15) * 1.15 * Ls), mo.flash.alpha, sh4);
      }
      if (look.extras?.name && !G.th.set && stays > 0) labels.push({ x, y: y + Math.max(1.3 * Hs, 4 * u) + 12 * u, text: nameOf(world, G.th, cal), px: 12 * u, alpha: stays, shape: wrapped ? shape : null });
    } else if (stays > 0) {
      // Rings: each effect's reach. Summed over all the strikes, so that where they overlap there is one outline and one
      // tint for each effect. Far out a strike's rings keep a least size, so that the attack's reach is still seen.
      // Far out, where four rings would be one blot, two are left: how far the damage reaches (larger than true, so
      // that it is seen, and joined where strikes crowd) and, inside it, the heavy damage.
      // (D13003) Which rings, their colours, their line and tint, and in how long they run out, as chosen: the usual
      // ones all in one sum; those with settings of their own in a sum for each such look.
      const runs = style?.ringSeconds ?? RING_SECONDS, come = Number.isFinite(sec) && runs > 0 ? smooth(sec / runs) : 1, rings = ringKm(kt, gr), rs = ringStyle(style);
      const outer = rings[rs.outer > 3 ? 4 : rs.outer] * k, near = least ? smooth((outer / u - 7) / 9) : 1, floor = 7.5 * yf * u;
      const r0 = rs.outer > 3 ? 0 : Math.max(outer, least ? floor : 0) * come;
      if (r0 >= 0.5 * u || (rs.outer > 3 && rs.on[4])) {
        sh4[0] = lerp(rd[0], shape[0], near); sh4[1] = lerp(rd[1], shape[1], near); sh4[2] = lerp(rd[2], shape[2], near); sh4[3] = lerp(rd[3], shape[3], near);
        // (Every ring by the outermost shown; far out the ones between leave, and the innermost stays inside it, so that two are left.)
        const q = rs.outer > 3 ? k * come : r0 / rings[rs.outer], rr = RR;
        for (let l = 0; l < 4; l++) rr[l] = !rs.on[l] ? 0 : l === rs.outer ? r0 : l === rs.inner ? lerp(0.42 * r0, rings[l] * q, near) : rings[l] * q * near;
        if (rs.outer <= 3) {
          L.rings(x, y, sh4, rr[0], rr[1], rr[2], rr[3], stays, rs.key ? L.ringRows(rs.key, rs.colours, rs.line, rs.tint) : L.ringed);
          ringNear += near; ringCount++;
        }
        // (The fireball: a small disc in its own colour, over the rest.)
        const fb = rs.on[4] ? Math.max(rings[4] * q, least ? 1.2 * u : 0) : 0;
        if (fb > 0.4) L.ring(L.mark, x, y, sh4, fb / 2, fb, rs.ball[0], rs.ball[1], rs.ball[2], stays * lerp(0.85, 1, near));
        if (style?.ringNames !== false && come >= 1 && outer >= 22 * u && rs.outer <= 3) named.push({ i, r: [rr[0], rr[1], rr[2], rr[3], rs.on[4] ? rings[4] * q : 0], rings: nuclearRings(kt, gr ? 'ground' : 'air'), colours: rs.names });
        if (look.extras?.name && !G.th.set) labels.push({ x, y: y + Math.max(8 * u, r0 * Math.abs(sh4[3])) + 12 * u, text: nameOf(world, G.th, cal), px: 12 * u, alpha: stays, shape: wrapped ? shape : null });
      }
    }

    // With any look, when chosen. (A single strike's smoke and fallout are conditions of its own; a set's are drawn here.)
    const ex = look.extras;
    if (ex?.zone && stays > 0) {
      const z = dangerZones(G.th.kind, G.other ? sizeOf(G.th, j) : kt, look);
      if (z && age <= z.years * 365.25 && z.nogo * k >= 9 * u) { zones.push({ x, y, shape, r: z.nogo * k, km: z.nogo, sign: look.appearance !== 'symbol' && !G.other }); }
    }
    if (G.th.set && ex?.fallout && !G.other) {
      // Fallout lying on the land downwind: a faint streak, coming over hours, fading over weeks.
      const rb = 0.9 * c, str = (age < 0.08 ? age / 0.08 : age < 3.08 ? 1 : 0.5 ** ((age - 3.08) / 30)) * (gr ? 1 : 0.62);
      if (str > 0.02) {
        const len = Math.min((gr ? 16 : 9) * rb, 90 * age + 0.6 * rb) * k, wide = (0.55 * rb * k + 0.2 * len) * (0.8 + 0.4 * lots.stretch[j]), w = G.wind ?? lots.turn[j], v = lots.burn[j];
        const hl = 0.5 * len + 0.55 * rb * k, cs = Math.sin(w), sn = -Math.cos(w);
        mul(shape, hl * cs, hl * sn, -wide * sn, wide * cs, M);
        const ox = (0.5 * len - 0.2 * rb * k) * cs, oy = (0.5 * len - 0.2 * rb * k) * sn;
        L.put(L.fallout, slotOf(`streak:${v}`, 160, () => streakPicture(v)), x + shape[0] * ox + shape[2] * oy, y + shape[1] * ox + shape[3] * oy, M[0], M[1], M[2], M[3], 0.95 * str);
      }
    }
    if (G.th.set && ex?.smoke && !G.other) {
      // Smoke: each burning town feeds one pall that drifts downwind, widens and thins over a day or two.
      const str = age < 0.06 ? age / 0.06 : age < 1.06 ? 1 : 0.5 ** ((age - 1.06) / 0.8);
      if (str > 0.02) {
        const rb = 0.9 * c, w = G.wind, run = w === null ? 0 : 160 * Math.min(age, 2.4) * k, wide = (1.6 * rb + (w === null ? 60 : 26) * Math.min(age, 2.4)) * k * (0.8 + 0.5 * lots.stretch[j]);
        const hl = 0.5 * run + wide, wd = w ?? 0, cs = Math.sin(wd), sn = -Math.cos(wd);
        mul(shape, hl * cs, hl * sn, -wide * sn, wide * cs, M);
        const ox = 0.5 * run * cs, oy = 0.5 * run * sn;
        // (As much smoke however far it has spread: thinner the wider it lies.)
        const amount = 1.15 * str * yf * Math.min(1, (22 * rb * k * rb * k) / (hl * wide) + 0.06);
        L.put(L.pall, softS, x + shape[0] * ox + shape[2] * oy, y + shape[1] * ox + shape[3] * oy, M[0], M[1], M[2], M[3], amount);
        if (w !== null) { smokeWind += w; smokeWinds++; }
      }
    }
  }

  // ---- Symbol: a sign of a fixed size on the screen. Where signs would touch, the largest keep theirs and the others
  // shrink and turn into points of light; in a throng all are points of light, each smaller and fainter by the crowd.
  const full: number[] = [];
  if (signs.length) {
    const n = signs.length, sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n), allow = new Float32Array(n), kts = new Float32Array(n);
    for (let q = 0; q < n; q++) {
      const i = signs[q], G = groups[vgroup[i]];
      sx[q] = vx[i]; sy[q] = vy[i]; kts[q] = G.s.kt[vj[i]]; sz[q] = signSize(G.look.style, kts[q]) * u; allow[q] = signRoom(crowd.near(vx[i] - ox, vy[i] - oy));
    }
    const order = Array.from({ length: n }, (_, q) => q).sort((a, b) => kts[b] - kts[a] || groups[vgroup[signs[a]]].s.seed[vj[signs[a]]] - groups[vgroup[signs[b]]].s.seed[vj[signs[b]]]);
    const { scale, share } = signShares(sx, sy, sz, order, allow, n);
    const colours = new Map<string, { rgb: [number, number, number]; halo: Slot | null; point: Slot | null }>();
    for (let q = 0; q < n; q++) {
      const i = signs[q], G = groups[vgroup[i]], j = vj[i], look = G.look, style = look.style, x = sx[q], y = sy[q], size = sz[q], sec = vsec[i], stays = staysAt(style, vage[i]);
      const colour = colourOfKind(G.th.kind, style), arrive = signArrival(sec, style, G.lots.flicker[j]), flick = f.mediaSeconds ? 1 + 0.14 * Math.sin(2 * Math.PI * (f.mediaSeconds / 2.6 + G.lots.flicker[j])) : 1;
      // (A strike makes no coloured point: its sheet of pictures, and so every pixel of it, stays as before D13004.)
      const ck = G.other ? `${colour}|o` : colour;
      let col = colours.get(ck);
      if (!col) { col = { rgb: hex(colour), halo: slotOf(`halo:${colour}`, 64, () => halo(colour)), point: G.other ? slotOf(`point:${colour}`, 64, () => pointOf(colour)) : null }; colours.set(ck, col); }
      const a = share[q], thin = vthin[i], rd = wrapped ? [vsh[4 * i], vsh[4 * i + 1], vsh[4 * i + 2], vsh[4 * i + 3]] : ROUND;
      if (a > 0.004) {
        const drawn = size * scale[q];
        // (D13003) As chosen: where it is while it drops in or trembles, how much of it is there, its glow's strength,
        // its waves, a flash first, its own picture or the mark without its disc.
        let px = x, py = y;
        if (arrive.lift || arrive.shift) { const ox = (arrive.shift?.[0] ?? 0) * drawn, oy = ((arrive.shift?.[1] ?? 0) - arrive.lift) * drawn; px = x + rd[0] * ox + rd[2] * oy; py = y + rd[1] * ox + rd[3] * oy; }
        const g = style?.glow ?? 1;
        if (g > 0) L.spot(L.halo, col.halo, px, py, 3.2 * drawn * (g > 1 ? 1 + 0.25 * (g - 1) : 1), 0.42 * a * stays * arrive.glow * flick * arrive.alpha * g, rd);
        if (arrive.waves) {
          const wc = style?.waveColour ? hex(style.waveColour) : col.rgb;
          for (const wv of arrive.waves) L.ring(L.arrive, x, y, rd, wv.radius * drawn * 0.5, Math.max(1.2 * u, 0.06 * drawn), wc[0], wc[1], wc[2], wv.alpha * a * stays);
        }
        if (arrive.flash) L.spot(L.light, flashS, x, y, arrive.flash.size * drawn, arrive.flash.alpha * a * stays, rd);
        const sg = signOf(style, colour, G.th.kind);
        L.spot(L.sign, slotOf(sg.key, 160, sg.pic), px, py, drawn * arrive.scale, a * stays * arrive.alpha, rd);
        lastLooks.symbols++;
        if (a > 0.98 && scale[q] > 0.98) full.push(q);
      }
      if (a < 0.996) {
        const r = (5 + 3.2 * Math.cbrt(kts[q] / 100)) * thin * u;
        // (D13004: another kind's point of light in its sign's colour, so that kinds are told apart far out too.)
        L.spot(L.point, G.other ? col.point : dotS, x, y, 2 * r * (Number.isFinite(sec) ? arrive.scale : 1), 0.85 * clamp(0.45 + 0.55 * thin) * (1 - a) * stays * flick * (Number.isFinite(sec) ? Math.min(2, arrive.glow) : 1), rd);
        lastLooks.points++;
      }
    }
    // Their yields and names in words, only where a whole sign has room for them: not over another sign nor over words already placed.
    if (full.length && full.length <= 400) {
      const placed: Array<[number, number, number, number]> = [];
      for (let q = 0; q < n; q++) if (share[q] > 0.3) placed.push([sx[q] - (sz[q] * scale[q]) / 2, sy[q] - (sz[q] * scale[q]) / 2, sx[q] + (sz[q] * scale[q]) / 2, sy[q] + (sz[q] * scale[q]) / 2]);
      const own = new Map<number, number>(); let pi = 0;
      for (let q = 0; q < n; q++) if (share[q] > 0.3) own.set(q, pi++);
      for (const q of full.sort((a, b) => sz[b] - sz[a])) {
        const i = signs[q], G = groups[vgroup[i]], look = G.look, fs = 12 * u, lines: string[] = [], sec = vsec[i];
        // (D13006: one with no name of its own is named by its size, said once.)
        const named = !!look.extras?.name && !G.th.set;
        lines.push(...signWords({ size: G.other ? sizeText(G.th.kind, sizeOf(G.th, vj[i])) : yieldText(kts[q]), sizeShown: look.style?.yieldText !== false && sz[q] >= 15 * u, nameShown: named, ownName: named ? ownNameOf(world, G.th) : null, day: named && G.th.t ? cal.format(G.th.t, 'day') : null }));
        lines.forEach((text, li) => {
          const y = sy[q] + sz[q] / 2 + (0.75 + 1.25 * li) * fs, half = 0.3 * fs * text.length + 2;
          const rect: [number, number, number, number] = [sx[q] - half, y - 0.6 * fs, sx[q] + half, y + 0.6 * fs];
          if (placed.some((p, k) => k !== own.get(q) && p[0] < rect[2] && p[2] > rect[0] && p[1] < rect[3] && p[3] > rect[1])) return;
          placed.push(rect);
          labels.push({ x: sx[q], y, text, px: fs, alpha: staysAt(look.style, vage[i]) * (Number.isFinite(sec) ? smooth((sec - (look.style?.arrive === 'drop' ? look.style.arriveSeconds ?? 0.32 : 0) - 0.25) / 0.4) : 1) * (look.style?.faint === undefined ? 1 : signArrival(sec, look.style).alpha), shape: wrapped ? [vsh[4 * i], vsh[4 * i + 1], vsh[4 * i + 2], vsh[4 * i + 3]] : null });
        });
      }
    }
  }

  // ---- Laid on: the stamps as one picture from the graphics card, then words and dashed lines on the map's own picture.
  const frameAt = ctx.getTransform();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  lastLooks.stamps = L.count + realLayers.count;
  // (D13007: the other kinds seen from above, on a canvas of their own, under the strikes'.)
  // (Twice at most: where the graphics card lets everything go in the middle, a driver's reset, once more.)
  for (let turn = 0; turn < 2 && !realLayers.empty; turn++) {
    const RL = realLayers, rgl = realGL();
    if (!rgl) break;
    let land: ReturnType<LooksFrame['land']> = null;
    if (RL.grounded) { ctx.save(); ctx.setTransform(frameAt); land = f.land(); ctx.restore(); }
    const t1 = wallMs(), scale = rgl.draw(RL, { width: W, height: H, unit: u, part, land: land ? { canvas: land.canvas as TexImageSource, key: land.key } : null });
    if (rgl.lost) continue;
    if (scale === 1) ctx.drawImage(rgl.canvas, 0, 0); else ctx.drawImage(rgl.canvas, 0, 0, W, H);
    lastLooks.card = wallMs() - t1;
    break;
  }
  for (let turn = 0; turn < 2 && !L.empty && pictureSheet.now; turn++) {
    const gl = stampGL();
    if (!gl) break;
    const needsLand = L.burn.n + L.fallout.n + L.fire.n + L.ringed.n > 0;
    let land: ReturnType<LooksFrame['land']> = null;
    // (Asked for with the frame's own placing: the map makes its land's picture by it.)
    if (needsLand) { ctx.save(); ctx.setTransform(frameAt); land = f.land(); ctx.restore(); }
    const inv = new DOMMatrix([m.a, m.b, m.c, m.d, m.e, m.f]).inverse();
    // (Far out the reaches are small: their tint is stronger there, so that they read as areas.)
    L.ringFill = lerp(0.3, 0.15, ringCount ? ringNear / ringCount : 1);
    L.pallWind = smokeWinds ? smokeWind / smokeWinds : 1.05;
    L.pallDrift = ((t.day % 4096) + t.ms / DAY) * (160 / Rkm);
    const t1 = wallMs();
    const scale = gl.draw(L, pictureSheet.now, { width: W, height: H, unit: u, land: land ? { canvas: land.canvas as TexImageSource, key: land.key } : null, plane: [inv.a / S, inv.b / S, inv.c / S, inv.d / S, inv.e / S + sheet.ox, inv.f / S + sheet.oy] });
    if (gl.lost) continue;
    if (scale === 1) ctx.drawImage(gl.canvas, 0, 0); else ctx.drawImage(gl.canvas, 0, 0, W, H);
    lastLooks.card += wallMs() - t1;
    break;
  }
  // A danger zone, when chosen: a dashed line round the area kept out of, a small sign on it, while it stands.
  for (const z of zones) {
    ctx.save(); ctx.transform(z.shape[0], z.shape[1], z.shape[2], z.shape[3], z.x, z.y);
    ctx.beginPath(); ctx.arc(0, 0, z.r, 0, 7);
    ctx.setLineDash([]); ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 3 * u; ctx.stroke();
    ctx.setLineDash([7 * u, 5 * u]); ctx.strokeStyle = SIGN_COLOUR; ctx.lineWidth = 1.6 * u; ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
    const nx = z.x + (z.shape[0] - z.shape[2]) * z.r * Math.SQRT1_2, ny = z.y + (z.shape[1] - z.shape[3]) * z.r * Math.SQRT1_2;
    if (z.r > 26 * u && z.sign) stamp(ctx, signPicture('trefoil', SIGN_COLOUR), nx, ny, 20 * u);
    if (z.r > 60 * u) words(ctx, `Danger zone · ${z.km >= 10 ? z.km.toFixed(0) : z.km.toFixed(1)} km`, z.x - z.shape[2] * z.r, z.y - z.shape[3] * z.r - 9 * u, 11.5 * u, { colour: SIGN_COLOUR, shape: wrapped ? z.shape : null });
    lastLooks.zones++;
  }
  // The rings' names, each at the top of its ring where it has room (not over the ring inside it, nor the one outside): the largest strikes' first, a few dozen at most.
  if (named.length) {
    const fs = 11.5 * u;
    for (const g of named.sort((a, b) => b.r[0] - a.r[0]).slice(0, 40)) {
      const i = g.i, top = Math.abs(vsh[4 * i + 3]);
      let above0 = -Infinity;
      for (let l = 4; l >= 0; l--) {
        const r = g.r[l], inner = l + 1 < 5 ? g.r[l + 1] : 0, d = g.rings[l];
        if (!(r > 0)) continue;
        if (r < 22 * u || r - inner < 1.5 * fs || r - above0 < 1.5 * fs) continue;
        const short = RING_NAMES[d.key], km = d.km >= 10 ? `${d.km.toFixed(0)} km` : `${d.km.toFixed(1)} km`;
        words(ctx, r > 62 * u ? `${short} · ${km}` : short, vx[i] - vsh[4 * i + 2] * r, vy[i] - top * r + 0.85 * fs, fs, { colour: g.colours ? g.colours[RING_ORDER[d.key]] : d.color, shape: wrapped ? [vsh[4 * i], vsh[4 * i + 1], vsh[4 * i + 2], vsh[4 * i + 3]] : null });
        above0 = r;
      }
    }
  }
  for (const n of labels) { words(ctx, n.text, n.x, n.y, n.px, { alpha: n.alpha, colour: n.colour, shape: n.shape }); lastLooks.names++; }
  ctx.restore();
  lastLooks.ms = wallMs() - began;
}

const ROUND: readonly number[] = [1, 0, 0, 1];
const WHITE: readonly number[] = [1, 1, 1];
const PACE_1 = { pace: 1, reach: 5, stretch: 0 };
const RR = [0, 0, 0, 0];
const RING_ORDER: Record<string, number> = { light: 0, burns: 1, houses: 2, heavy: 3, fireball: 4 };
/**
 * (D13003) The Rings look's settings worked out once for a look: which rings are shown, the outermost and innermost of
 * the four reaches shown (5: none), the word its batch is kept under (empty: the usual colours, line and tint, summed
 * with all the other usual ones), its colours, its line (half its width) and tint, and the fireball's colour.
 */
interface RingStyle { on: boolean[]; outer: number; inner: number; key: string; colours: () => Array<[number, number, number]>; line: number; tint: number; ball: readonly number[]; names: string[] | null }
const USUAL_RINGS: RingStyle = { on: [true, true, true, true, true], outer: 0, inner: 3, key: '', colours: () => [], line: 0.75, tint: 1, ball: [0.96, 0.84, 0.28], names: null };
const ringStyles = new WeakMap<LookStyle, RingStyle>();
function ringStyle(style: LookStyle | undefined): RingStyle {
  if (!style || (!style.ringsShown && !style.ringColours && style.ringWidth === undefined && style.ringTint === undefined)) return USUAL_RINGS;
  let r = ringStyles.get(style);
  if (r) return r;
  const on = RINGS.map((g) => style.ringsShown?.[g.id] !== false), names = RINGS.map((g) => style.ringColours?.[g.id] ?? g.colour), shown = [0, 1, 2, 3].filter((l) => on[l]);
  const line = 0.5 * (style.ringWidth ?? RING_WIDTH), tint = style.ringTint ?? 1, own = !!style.ringColours || style.ringWidth !== undefined || style.ringTint !== undefined;
  const cols = () => names.slice(0, 4).map((c) => hex(c).map((v) => Math.round(v * 255)) as [number, number, number]);
  r = { on, outer: shown.length ? shown[0] : 5, inner: shown.length > 1 ? shown[shown.length - 1] : 5, key: own ? `${names.slice(0, 4).join('')}|${line}|${tint}` : '', colours: cols, line, tint, ball: style.ringColours?.fireball ? hex(style.ringColours.fireball) : USUAL_RINGS.ball, names: style.ringColours ? names : null };
  ringStyles.set(style, r);
  return r;
}
/** A strike past its seconds, or where no clock runs: only what stays. */
const SETTLED: StrikeMoment = { flash: null, fireball: null, shock: null, cloud: null, ground: 1, fires: 1 };
/** The reaches of a strike's effects, km (as `nuclearRings`, without its words): light damage, burns, houses, heavy damage, fireball. */
const ringsOut = [0, 0, 0, 0, 0];
function ringKm(kt: number, ground: boolean): number[] {
  const c = Math.cbrt(kt);
  ringsOut[0] = 1.56 * c * (ground ? 0.65 : 1); ringsOut[1] = 0.66 * kt ** 0.41 * (ground ? 0.75 : 1); ringsOut[2] = 0.59 * c * (ground ? 0.7 : 1); ringsOut[3] = 0.29 * c * (ground ? 0.85 : 1); ringsOut[4] = 0.07 * kt ** 0.4;
  return ringsOut;
}

/** A ring's name on the map, short. */
const RING_NAMES: Record<string, string> = { light: 'Light damage', burns: 'Burns', houses: 'Houses fall', heavy: 'Heavy damage', fireball: 'Fireball' };

/** The name a disaster's own event was given (null: none but the one it was planned with). */
function ownNameOf(world: World, th: DisasterThing): string | null {
  const ev = th.ownEvent && th.eventId ? world.get('event', th.eventId) : undefined;
  return ev && ev.name !== th.name ? ev.name : null;
}
/** A strike's name and date as written under it: its own event's name where that was given one, else its yield, and the day it struck. */
function nameOf(world: World, th: DisasterThing, cal: ReturnType<typeof calendarOfSpace>): string {
  const name = ownNameOf(world, th) ?? (th.kind === 'nuclear' ? yieldText(th.size) : th.name);
  return th.t ? `${name} · ${cal.format(th.t, 'day')}` : name;
}

/**
 * A small picture of a look, for the row that picks it: the very thing (a strike of `kt`, its sign and colour), drawn
 * by the look's own drawing on a plain ground. 'before': the look of before the ready-made ones.
 */
export function drawLookPicture(ctx: Ctx, w: number, h: number, look: Appearance | 'before', o: { kt: number; style?: LookStyle; seed?: number; burst?: 'air' | 'ground'; kind?: DisasterId }): void {
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  // (A plain ground in the terrain's own middle tone, so that dark and light both read.)
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5d6b52'); g.addColorStop(1, '#526046');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const x = w / 2, y = h / 2, seed = o.seed ?? 3, unit = h / 70;
  const kind = o.kind ?? 'nuclear';
  // (D13007: another kind as it is seen from above, on a piece of hilly ground.)
  if (look === 'realistic' && kind !== 'nuclear') { drawRealPicture(ctx, w, h, kind, o.style); ctx.restore(); return; }
  if (look === 'symbol') {
    const colour = colourOfKind(kind, o.style), size = Math.min(0.62 * h, 0.62 * h * (signSize(o.style, o.kt) / signSize(o.style, 1000)) ** 0.5), g = o.style?.glow ?? 1;
    // (D13004) A kind that covers ground: its area's quiet outline round the sign.
    if (KIND_LOOKS[kind].area && o.style?.area !== false) {
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) { const a = (i / 48) * 2 * Math.PI, r = 0.4 * h * (1 + 0.1 * Math.sin(3 * a + 1) + 0.06 * Math.sin(7 * a + 2)); ctx.lineTo(x + 1.15 * r * Math.cos(a), y + r * Math.sin(a)); }
      ctx.closePath(); ctx.fillStyle = `${colour}26`; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2.6 * unit; ctx.stroke(); ctx.strokeStyle = colour; ctx.lineWidth = 1.3 * unit; ctx.stroke();
    }
    ctx.globalCompositeOperation = 'lighter'; stamp(ctx, halo(colour), x, y, 2.9 * size, 0, Math.min(1, 0.5 * g)); ctx.globalCompositeOperation = 'source-over';
    stamp(ctx, signOf(o.style, colour, kind).pic(), x, y, size, 0, o.style?.faint ?? 1);
  } else if (look === 'realistic') {
    const lot = strikeLot(seed), a: Above = { x, y: y + 0.02 * h, R: 0.05 * h, H: 0.2 * h, L: 0.7 * h, shape: [1, 0, 0, 1], lot: { ...lot, scale: 1, reach: 4.4 }, m: strikeMoment(6.4, { pace: 1, reach: 4.4, stretch: 0 }), fires: 1, stays: 1, wind: null, seed, least: false, unit: h / 200 };
    // (D13003: the parts switched off are left out of the picture; the cloud in its colour.)
    const part = (id: Parameters<typeof partOf>[1]) => partOf(o.style, id) > 0;
    if (part('ground')) drawBurn(ctx, a);
    if (part('fires')) { ctx.globalCompositeOperation = 'lighter'; drawFires(ctx, a); ctx.globalCompositeOperation = 'source-over'; }
    if (part('cloud')) drawCloud(ctx, a, o.style?.cloudColour);
  } else if (look === 'rings') {
    // (D13003: the rings shown, in their colours and line width.)
    const st = o.style, all = nuclearRings(o.kt, o.burst ?? 'air'), rings = all.filter((r) => st?.ringsShown?.[r.key] !== false), k = (0.44 * h) / (rings[0] ?? all[0]).km, wide = (st?.ringWidth ?? RING_WIDTH) / RING_WIDTH;
    const tint = Math.round(Math.min(0.9, 0.15 * (st?.ringTint ?? 1)) * 255).toString(16).padStart(2, '0');
    for (const r of rings) { const c = st?.ringColours?.[r.key] ?? r.color; ctx.beginPath(); ctx.arc(x, y, r.km * k, 0, 7); ctx.fillStyle = `${c}${tint}`; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = (1.4 * wide + 1.2) * unit; ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = 1.4 * wide * unit; ctx.stroke(); }
  } else if (kind !== 'nuclear') {
    // (D13004: another kind by its conditions: a soft patch in its colour, uneven, as the conditions' colours lie.)
    const c = KIND_LOOKS[kind].colour, b = ctx.createRadialGradient(x, y, 0, x, y, 0.42 * h);
    b.addColorStop(0, `${c}e6`); b.addColorStop(0.55, `${c}99`); b.addColorStop(1, `${c}00`);
    ctx.fillStyle = b; ctx.beginPath(); ctx.ellipse(x, y, 0.5 * h, 0.4 * h, -0.3, 0, 7); ctx.fill();
  } else {
    // (Before: the burn as a soft orange patch with its fallout as a yellow-green smear downwind.)
    ctx.save(); ctx.translate(x - 0.12 * w, y + 0.04 * h); ctx.rotate(-0.3);
    const p = ctx.createLinearGradient(0, 0, 0.6 * w, 0); p.addColorStop(0, 'rgba(226,214,90,0.7)'); p.addColorStop(1, 'rgba(226,214,90,0)');
    ctx.fillStyle = p; ctx.beginPath(); ctx.moveTo(0, -0.08 * h); ctx.lineTo(0.6 * w, -0.3 * h); ctx.lineTo(0.6 * w, 0.3 * h); ctx.lineTo(0, 0.08 * h); ctx.closePath(); ctx.fill(); ctx.restore();
    const b = ctx.createRadialGradient(x - 0.12 * w, y + 0.04 * h, 0, x - 0.12 * w, y + 0.04 * h, 0.2 * h);
    b.addColorStop(0, 'rgba(255,196,90,0.95)'); b.addColorStop(0.55, 'rgba(226,96,36,0.9)'); b.addColorStop(1, 'rgba(150,50,20,0)');
    ctx.fillStyle = b; ctx.beginPath(); ctx.arc(x - 0.12 * w, y + 0.04 * h, 0.2 * h, 0, 7); ctx.fill();
  }
  ctx.restore();
}

/** A sign alone, for the row of signs to choose from. */
export function drawSignPicture(ctx: Ctx, size: number, sign: StrikeSign, colour: string, disc = true): void {
  ctx.clearRect(0, 0, size, size);
  stamp(ctx, disc ? signPicture(sign, colour) : barePicture(sign, colour), size / 2, size / 2, 0.92 * size);
}

/** (D13003) The pictures of the project that the looks of a map's strikes use as signs: fetched before a film's frames are made. */
export function disasterImages(world: World): string[] {
  const out = new Set<string>();
  for (const th of disasterThings(world).values()) if (th.look?.style?.image) out.add(th.look.style.image);
  return [...out];
}

/** (For judging the ready pictures by eye, large: `docs/research/disasters/overhaul/step-1/pictures.mjs`.) */
export const __test = {
  cloud(ctx: Ctx, x: number, y: number, r: number, v: number, tone: number): void { stamp(ctx, shadowPicture(v), x + 0.5 * r, y + 0.5 * r, 2 * r, 0, 0.4); stamp(ctx, cloudPicture(v, tone), x, y, 2 * r); },
  burn(ctx: Ctx, x: number, y: number, r: number, v: number): void { stamp(ctx, burnPicture(v), x, y, 2 * r); },
  strike(ctx: Ctx, x: number, y: number, R: number, sec: number, seed: number, fires: number): void {
    const lot = strikeLot(seed), a: Above = { x, y, R: R * lot.scale, H: 5.3 * R * lot.scale, L: 14 * R, shape: [1, 0, 0, 1], lot, m: strikeMoment(sec, lot), fires, stays: 1, wind: 1.05, seed, least: true, unit: 1 };
    drawBurn(ctx, a); ctx.globalCompositeOperation = 'lighter'; drawFires(ctx, a); ctx.globalCompositeOperation = 'source-over'; drawShock(ctx, a); drawCloud(ctx, a);
    ctx.globalCompositeOperation = 'lighter'; drawLight(ctx, a); ctx.globalCompositeOperation = 'source-over';
  },
};

// (For the app's tests and photographs, as window.__mapmaker is: the clock to hold, what the last frame drew.)
if (typeof window !== 'undefined') (window as unknown as { __disasterLooks: unknown }).__disasterLooks = { playLooks, playSetLooks, holdLooksAt, previewLooks, looksPlaying, lastLooks, strikes: strikesOfThing, things: (world: World) => [...disasterThings(world).values()] };
