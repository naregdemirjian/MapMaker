// The nuclear strikes the Looks page's stage plays (D7007): one, several one after another, many; or one of the map's
// own (an attack brushed at once whole), in a small world of its own, placed with the app's own commands and drawn by
// the map's own renderer, so that the stage shows what a film shows. Where each lies and how large it is drawn follow
// the stage: what a setting makes larger is seen to grow, whatever the size of the bomb.
import { World } from '../world-model/world.ts';
import { Engine } from '../temporal-engine/engine.ts';
import * as cmd from '../domain/commands.ts';
import { disasterThings, type DisasterThing } from '../domain/disaster-things.ts';
import { setStrikes } from '../domain/disaster-sets.ts';
import { dangerZones, defaultLook, nuclearRings, strikeLook, type DisasterLook } from '../domain/disasters.ts';
import { arrivalSeconds, strikeLot, PLAY_SECONDS, RING_SECONDS, SIGN_SIZE, WAVES, WAVE_REACH } from '../domain/disaster-looks.ts';
import { wholeStrikeLook, type StrikeLook } from '../domain/strike-look-commands.ts';
import { spanText } from '../domain/disaster-things.ts';
import { daysBetween } from '../domain/fields.ts';
import { compare, gregorian, type Instant } from '../core-time/index.ts';
import { makeView, type View } from '../render-engine/camera.ts';
import { DEFAULT_TRANSITIONS } from '../presentation/sequence.ts';
import type { ShotTransitionOptions } from '../render-engine/map-renderer.ts';

export type StrikeSample = 'one' | 'several' | 'many';
export const STRIKE_SAMPLES: Array<{ id: StrikeSample; name: string }> = [{ id: 'one', name: 'One strike' }, { id: 'several', name: 'Several, one after another' }, { id: 'many', name: 'Many' }];
export const SAMPLE_YIELDS: Array<[number, string]> = [[15, '15 kt'], [100, '100 kt'], [1000, '1 Mt'], [10000, '10 Mt']];

// ---- The time of a loop

const DAY = 86_400_000;
export const daysOn = (t: Instant, days: number): Instant => { const ms = t.ms + Math.round(days * DAY), d = Math.floor(ms / DAY); return { day: t.day + d, ms: ms - d * DAY }; };
/** The slowest any strike plays, by its own lot. */
const SLOWEST = 0.8;
/** How long what stays is seen before it comes again. */
const REST = 1.2;
/** How long a look plays, in seconds, for a strike of a pace (its own lot's). */
export function strikeSeconds(l: StrikeLook, pace = SLOWEST): number {
  if (l.appearance === 'realistic') return (l.style.playSeconds ?? PLAY_SECONDS) / pace;
  return l.appearance === 'symbol' ? arrivalSeconds(l.style) + REST : (l.style.ringSeconds ?? RING_SECONDS) + REST;
}
/** An attack's hours on the screen (as the map plays one over). */
const fallSeconds = (n: number) => Math.min(7, 2.5 + n / 150);

/** The loop of some strikes: how long, and the date and the seconds of each at a moment of it. `days`: the days after instead of the seconds. */
export interface StrikeTimes { length: number; says?: (at: number) => string; at(sec: number): { t: Instant; transitions: ShotTransitionOptions } }
export function strikeTimes(l: StrikeLook, o: { t0: Instant; span: number; over: number; pace: number; days: boolean; burst: 'air' | 'ground' }): StrikeTimes {
  const transitions = (since: (t: Instant) => number): ShotTransitionOptions => ({ ...DEFAULT_TRANSITIONS, front: { ...DEFAULT_TRANSITIONS.front }, secondsSince: since });
  if (o.days) {
    // (To a little past its stay, so that it is seen to go; one for good: as long as what is shown with it takes to go.)
    const zone = l.extras.zone ? (o.burst === 'ground' ? 10 : 1) * 365.25 : 0, from = 1 / 24, to = (l.style.stays ? Math.max(l.style.stays, 1) : Math.max(60, zone)) * 1.12, length = 9;
    const day = (sec: number) => from * (to / from) ** Math.max(0, Math.min(1, sec / length));
    const said = (sec: number) => { const d = day(sec); return `${d >= 365.25 ? spanText(Math.floor(d / 365.25) * 365.25) : spanText(d < 2 ? d : Math.round(d))} later`; };
    return { length, says: said, at: (sec) => ({ t: daysOn(o.t0, o.span + day(sec)), transitions: transitions(() => Infinity) }) };
  }
  const end = daysOn(o.t0, o.span);
  return {
    length: o.over + strikeSeconds(l, o.pace),
    at: (sec) => ({ t: end, transitions: transitions((x) => (compare(x, o.t0) < 0 ? Infinity : compare(x, end) > 0 ? -Infinity : sec - (o.span > 0 ? (daysBetween(o.t0, x) / o.span) * o.over : 0))) }),
  };
}
/** The loop of a strike of the map. */
export function timesOfThing(th: DisasterThing, l: StrikeLook, days: boolean): StrikeTimes {
  const set = th.set ? setStrikes(th.set) : null;
  return strikeTimes(l, { t0: th.t!, span: set?.span ?? 0, over: set && set.span > 0 ? fallSeconds(set.n) : 0, pace: set ? SLOWEST : strikeLot(th.parts[0]?.source.seed ?? 1).pace, days, burst: th.look?.burst ?? 'air' });
}

// ---- What is played

/** Room kept free for the bar, under the example (and as much over it, so that it lies in the middle). */
const BAR_ROOM = 72;
export interface StrikeScene { world: World; engine: Engine; spaceId: string; view: View; times: StrikeTimes }
export interface StrikeWish {
  look: StrikeLook; sample: StrikeSample; kt: number;
  /** One of the map's own, and what its event is called. */
  own?: { thing: DisasterThing; event: string };
  /** As large as the stage has room for, or as the map has it now (`mapPpk`: points for a kilometre there). */
  large: boolean; mapPpk: number;
  /** The days after, instead of the seconds. */
  days: boolean;
}

/** A lot like the middle of all: a strike that plays as long as is said and is as large as is true. */
const PLAIN_SEED = (() => { let best = 1, off = Infinity; for (let n = 1; n < 400; n++) { const l = strikeLot(n), d = Math.abs(l.pace - 1) + Math.abs(l.scale - 1) + 0.1 * Math.abs(l.reach - 5); if (d < off) { best = n; off = d; } } return best; })();
const SEVERAL: Array<[number, number]> = [[-0.3, 0.12], [-0.15, -0.24], [0.01, 0.2], [0.16, -0.16], [0.31, 0.14]];
const T0 = gregorian.parse('2000-01-01')!.instant;

/** How large what is measured in kilometres is drawn (points for a kilometre) and what is measured on the screen (the picture's unit). */
function sizes(o: StrikeWish, kt: number, burst: 'air' | 'ground', W: number, h: number): { ppk: number; unit: number; aside: boolean } {
  const l = o.look, u = W / 1920, n = o.own?.thing.set ? 'many' : o.own ? 'one' : o.sample, larger = l.appearance === 'realistic' ? l.style.larger ?? 1 : 1;
  const zone = o.days && l.extras.zone ? dangerZones('nuclear', kt, { ...defaultLook('nuclear'), burst })!.nogo : 0, rings = nuclearRings(kt, burst);
  const shown = rings.filter((r) => l.style.ringsShown?.[r.key] !== false), outer = l.appearance === 'rings' ? (shown[0] ?? rings[0]).km : rings[0].km * larger;
  // (A larger bomb and one drawn larger than life are larger here too, but not beyond the stage.)
  const share = { one: l.appearance === 'realistic' ? 0.5 : 0.42, several: 0.15, many: 0.055 }[n] * (Math.min(kt, 1e4) / 1e4) ** 0.12 * larger ** 0.3;
  let ppk = (share * h) / outer, aside = false;
  if (zone) ppk = Math.min(ppk, (0.42 * h) / (zone * 1.05));
  // (What drifts with the wind: the strike at the side, farther off.)
  const drift = o.days && n === 'one' ? Math.max(l.extras.smoke ? 330 : 0, l.extras.fallout ? 9 * Math.cbrt(kt) * (burst === 'ground' ? 1.6 : 1) : 0) : 0;
  if (drift) { ppk = Math.min(ppk, (0.74 * W) / drift); aside = true; }
  const waves = (l.style.waves ?? WAVES) > 0 && !o.days ? l.style.waveReach ?? WAVE_REACH : 0;
  const unit = l.appearance === 'symbol' ? { one: Math.min(o.days ? 3.4 : 5, (0.5 * h) / (SIGN_SIZE * u * Math.max(0.9, waves))), several: Math.min(2.4, (0.42 * h) / (SIGN_SIZE * u * Math.max(0.9, waves))), many: 1.15 }[n] : { one: 1.6, several: 1.25, many: 1 }[n];
  return o.large ? { ppk, unit: unit * u, aside } : { ppk: Math.max(o.mapPpk, W / 24_000), unit: u, aside };
}

let kept: { key: string; scene: StrikeScene } | null = null;
let place: { key: string; world: World; engine: Engine; spaceId: string; ids: string[]; look: string } | null = null;
export function strikeScene(o: StrikeWish, W: number, H: number): StrikeScene {
  const th = o.own?.thing, set = th?.set ? setStrikes(th.set) : null, h = H - 2 * BAR_ROOM, kt = th ? th.size : o.kt, base: DisasterLook = th?.look ?? defaultLook('nuclear'), burst = base.burst ?? 'air', windDeg = th?.windDeg ?? 90;
  let { ppk, unit, aside } = sizes(o, kt, burst, W, h);
  // Where the middle of the stage is: the attack's own place, else nowhere on Earth in particular.
  let lon = 0, lat = 0;
  if (set) {
    const [w, s, e, n] = set.box, cos = Math.max(0.1, Math.cos((((s + n) / 2) * Math.PI) / 180));
    lon = (((w + e) / 2 + 540) % 360) - 180; lat = (s + n) / 2;
    ppk = Math.min(ppk * 6, (0.8 * W) / Math.max(1, (e - w) * 111.2 * cos), (0.76 * h) / Math.max(1, (n - s) * 111.2));
  }
  const several = !th && o.sample === 'several', many = !th && o.sample === 'many', key = JSON.stringify([th ? [th.id, th.size, th.windDeg, base.wind, base.burst, th.parts[0]?.source.seed, th.set, th.t, o.own!.event] : [o.sample, kt], several || many ? [W, h, ppk] : 0]);
  if (place?.key !== key) {
    const world = new World(), spaceId = cmd.seedProject(world, 'Example').result.spaceId as string, look = strikeLook({ ...base, wind: base.wind }, 'symbol'), at = (x: number, y: number): [number, number] => [x / ppk / 111.2, -y / ppk / 111.2];
    const one = (p: [number, number], t: Instant, seed: number, size = kt) => cmd.addDisaster(world, { spaceId, disaster: 'nuclear', size, windDeg, at: p, t, seed, look });
    if (th?.set) cmd.addDisasterScatter(world, { spaceId, disaster: 'nuclear', least: th.set.least, most: th.set.most, windDeg, path: th.set.scatter.path, widthKm: th.set.scatter.widthKm, count: th.set.count, spreadDays: th.set.scatter.spreadDays, t: th.t!, seed: th.set.scatter.seed, look });
    else if (th) {
      one([0, 0], th.t!, th.parts[0]?.source.seed ?? 1);
      // (Its event's own name, for where it is written under it.)
      const ev = world.get('event', [...disasterThings(world).values()][0].eventId ?? '');
      if (ev && o.own!.event) world.applyDiffs([{ table: 'event', before: ev, after: { ...ev, name: o.own!.event } }]);
    } else if (several) SEVERAL.forEach(([x, y], i) => one(at(x * W, y * h), daysOn(T0, i / 24), PLAIN_SEED + 7 * i));
    else if (many) cmd.addDisasterScatter(world, { spaceId, disaster: 'nuclear', least: kt / 5, most: kt, windDeg, path: [at(-0.26 * W, 0.03 * h), at(0.26 * W, -0.03 * h)], widthKm: (0.42 * h) / ppk, count: 60, spreadDays: 0.5, t: T0, seed: 5, look });
    else one([0, 0], T0, PLAIN_SEED);
    place = { key, world, engine: new Engine(world), spaceId, ids: [...disasterThings(world).keys()], look: '' };
    kept = null;
  }
  const wears = JSON.stringify(o.look);
  if (place.look !== wears) { cmd.setDisasterLooks(place.world, place.ids, wholeStrikeLook(o.look, null)); place.look = wears; kept = null; }
  const all = `${W}x${H}|${ppk}|${unit}|${aside}|${o.days}`;
  if (kept?.key !== all) {
    if (aside) { const w = (windDeg * Math.PI) / 180, k = 1 / ppk / 111.2; lon += Math.sin(w) * 0.36 * W * k; lat += Math.cos(w) * 0.34 * h * k; }
    const flat = Math.abs(lat) > 80 || !set, zoom = Math.log2((ppk * 40_030 * (flat ? 1 : Math.cos((lat * Math.PI) / 180))) / (0.96 * W));
    const view = { ...makeView({ lon, lat, zoom, rotation: 0, projection: flat ? 'equirectangular' : 'mercator' }, W, H), unit };
    const times = th ? timesOfThing(th, o.look, o.days) : strikeTimes(o.look, { t0: T0, span: several ? 4 / 24 : many ? 0.5 : 0, over: several ? 4 * (o.look.appearance === 'realistic' ? 1.6 : 0.7) : many ? 3 : 0, pace: several || many ? SLOWEST : 1, days: o.days, burst });
    kept = { key: all, scene: { world: place.world, engine: place.engine, spaceId: place.spaceId, view, times } };
  }
  return kept.scene;
}
