// Look 6 in the app (D3011): the processor's part of a galaxy's making, done by the app's workers so that the map goes on
// meanwhile (planet/worker/tasks.ts; ui/galaxy-workers.ts hands them over): its foundation; the clusters of two groups of
// ages at a time, each as soon as the card has brought its gas back; all of them gathered, as the card takes them.
import { type GroundsAsked, type HeldSystem, type MapGrounds, mapGrounds } from './galaxy-map-borders.ts';
import { layersRead } from './galaxy-map-layers.ts';
import { type FlowAsked, flowOf, type MapFlow } from './galaxy-map-motion.ts';
import { olderParts, type OlderParts } from './galaxy-older.ts';
import type { GalaxySettings } from './galaxy.ts';
import { AGES, birthGround, gathered, groundFor, groupBorn, oneIn, type BirthGround, type Clusters6, type GasMap, type Group6 } from './galaxy6-births.ts';
import type { Course6 } from './galaxy6-courses.ts';
import { between, KEPT_SIDE } from './galaxy6-fields.ts';
import { foundation6, type Foundation6, GROUND_PARTS, type GroundPart, type GroundParts } from './galaxy6-foundation.ts';
import { type Beside6, cloudWidths, gleanedIn, type Gleaned, packed, type Born6, unpacked } from './galaxy6-make.ts';
import type { Maps6, Work6 } from './galaxy6-making.ts';
import { clustersGiven, clusterTable } from './galaxy6-light.ts';
import { skyDirections, skyGiven, skyKnown, skyOf } from './galaxy6-photo-sky.ts';
import { strayedGiven, strayedTable } from './galaxy6-photo-stars.ts';
import type { Make6 } from './galaxy6-settings.ts';
import { BROWSER, type Cells } from './galaxy6-shelf.ts';
import { measured, shrunk } from './galaxy6-view-eye.ts';
import { softLot, softTop, type SoftMaps6 } from './galaxy6-soft.ts';
import { paintedClusters, starry, withPainted } from './galaxy6-touches.ts';
import { wispBody } from './galaxy6-wisps.ts';

/** Numbers at half their length, as the card keeps its pictures (to the nearest, a half to the even one): half the memory, and nothing to work out as they go to the card. */
export function halves(a: Float32Array): Uint16Array {
  const from = new Uint32Array(a.buffer, a.byteOffset, a.length), out = new Uint16Array(a.length);
  for (let i = 0; i < from.length; i++) {
    const x = from[i], sign = (x >>> 16) & 0x8000, v = x & 0x7fffffff;
    if (v >= 0x477ff000) out[i] = sign | (v > 0x7f800000 ? 0x7e00 : 0x7c00);
    else if (v >= 0x38800000) out[i] = sign | ((v - 0x38000000 + 0xfff + ((v >>> 13) & 1)) >>> 13);
    else if (v < 0x33000000) out[i] = sign;
    else { const m = (v & 0x7fffff) | 0x800000, by = 126 - (v >>> 23), q = m >>> by, rest = m - q * 2 ** by, half = 2 ** (by - 1); out[i] = sign | (q + (rest > half || (rest === half && (q & 1)) ? 1 : 0)); }
  }
  return out;
}

/** A foundation as it travels and is kept: the card's maps, and what the births ask of it. */
export interface Kept6 extends Maps6 { ask: Pick<BirthGround, 'n' | 'may' | 'height' | 'ringed'> }
type Ground = { s: Make6; courses: readonly Course6[]; cells: number; given?: GroundParts };
/** How high a galaxy's gas stands: asked for where stars are painted by hand (D3023). */
type High = Pick<BirthGround, 'n' | 'height'>;
/** A galaxy's own clusters and those painted beside them, as the card takes them. */
const listed = (s: Make6, own: Clusters6, high?: High): Born6 => packed(s, high ? withPainted(own, paintedClusters(s, (x, y) => between(high.height, high.n, x, y))) : own);
const mapsOf = (f: Foundation6): Maps6 => ({ plan: halves(f.plan), sheet: halves(f.sheet), more: halves(f.more), lights: halves(f.lights), bends: halves(f.bends) });
/** What the workers can be asked: all plain numbers and lists. */
export const GALAXY6_TASKS = {
  galaxy6Ground: (a: Ground): Kept6 => { const f = foundation6(a.s, a.courses, a.cells, a.given); return { ...mapsOf(f), ask: groundFor(f) }; },
  // (D3030: a part of it by itself, for a finished galaxy's: what the rest asks of it; what is a map of the card's already, but for rings laid by hand, which change the old light's; how high the cold gas lies)
  galaxy6Part: (a: Ground & { part: GroundPart }): { given: Array<Float32Array | null>; map?: Uint16Array; high?: Float32Array } => {
    const given: Array<Float32Array | null> = [...GROUND_PARTS[a.part](a.s, a.courses, a.cells)], one = given[0]; if (!one || (a.part !== 'light' && a.part !== 'sheets') || (a.part === 'light' && a.s.rings?.length)) return { given };
    given[0] = new Float32Array(0); return { given, map: halves(one), ...(a.part === 'sheets' ? { high: oneIn(one, 0) } : {}) };
  },
  // (D3020: the studio's soft picture's: its foundation; what hangs on the lot alone)
  galaxy6Soft: (a: Ground): Omit<SoftMaps6, 'uneven'> => { const f = foundation6(a.s, a.courses, a.cells); return { ...mapsOf(f), top: softTop(a.s, f), ...(f.born ? { born: { map: halves(f.born), mean: f.born.reduce((t, v) => t + v, 0) / f.born.length, most: f.born.reduce((t, v) => Math.max(t, v), 0) } } : {}) }; },
  galaxy6Lot: (a: { lot: number }): Uint16Array[] => softLot(a.lot).map(halves),
  galaxy6Born: (a: { s: Make6; ask: Kept6['ask']; from: number; gas: GasMap[] }): Group6[] => { const g = birthGround(a.s, a.ask); return a.gas.map((m, i) => groupBorn(a.s, g, m, a.from + i)); },
  galaxy6Gather: (a: { s: Make6; groups: Group6[]; high?: High }): Born6 => listed(a.s, gathered(a.s, a.groups), a.high),
  // (D3023: the same galaxy with other strokes: its own clusters are the ones it had)
  galaxy6Paint: (a: { s: Make6; had: Born6; high?: High }): Born6 => listed(a.s, unpacked(a.had), a.high),
  // (D3030: what the page did itself between two of the card's pictures, and stood still for: the haze's light weighed, how wide its pink clouds are, how bright it is from a height; a small picture made out of a larger one)
  galaxy6Haze: (a: { s: Make6; hand: number; a: Float32Array }): Gleaned => gleanedIn(a.s, a.hand, a.a),
  galaxy6Clouds: (a: { s: Make6; glow: Float32Array; n: number }): Float32Array => cloudWidths(a.s, a.glow, a.n),
  galaxy6Bright: (a: { of: Parameters<typeof measured> }): ReturnType<typeof measured> => measured(...a.of),
  galaxy6Shrunk: (a: { of: Parameters<typeof shrunk> }): ReturnType<typeof shrunk> => shrunk(...a.of),
  // (D3030: what every galaxy with finer pieces needs once; a part of a finished galaxy laid away on this computer, of a picture's four numbers a cell the first `few`, at half their length; parts fetched)
  galaxy6Wisps: (_: object): Uint8Array => wispBody(),
  galaxy6Tables: (_: object): { stars: ReturnType<typeof clusterTable>; strayed: ReturnType<typeof strayedTable> } => ({ stars: clusterTable(), strayed: strayedTable() }),
  galaxy6Sky: (a: ReturnType<typeof skyOf>): Float32Array => skyDirections(a.lot, undefined, a.stars),
  // (D3030: the processor's part of a galaxy of a look before look 6)
  galaxyOlder: (a: { g: GalaxySettings; stars: number; clusters: boolean; front: boolean }): OlderParts => olderParts(a.g, a.stars, a.clusters, a.front),
  galaxy6Lay: async (a: { name: string; cells: Cells; few: number }): Promise<number> => { const v = a.few ? halves(firstOf(a.cells as Float32Array, a.few)) : a.cells; await BROWSER.put(a.name, v); return v.byteLength; },
  // (D3041, D3042, D3056: the 2D map's: the layers that come with the software, out of their pictures; the powers' grounds; the way from some to others)
  galaxyMapLayers: (a: { files: readonly string[]; n: number }): Promise<Uint8Array> => layersRead(a.files, a.n),
  galaxyMapGrounds: (a: { held: HeldSystem[]; reach: number; free: Array<{ x: number; y: number }>; more?: GroundsAsked }): MapGrounds => mapGrounds(a.held, a.reach, a.free, a.more),
  galaxyMapFlow: (a: FlowAsked): MapFlow => flowOf(a),
  galaxy6Fetch: (a: { names: readonly string[] }): Promise<Array<Cells | undefined>> => Promise.all(a.names.map((n) => BROWSER.get(n) as Promise<Cells | undefined>)),
};
/** Of four numbers a cell the first few. */
function firstOf(a: Float32Array, few: number): Float32Array { if (few === 4) return a; const out = new Float32Array((a.length / 4) * few); for (let i = 0, o = 0; i < a.length; i += 4) for (let c = 0; c < few; c++) out[o++] = a[i + c]; return out; }
type Tasks6 = typeof GALAXY6_TASKS;
/** Has a worker do a task (`signal`: no longer wanted; `gently`: then let it finish, the worker being worth more warm). */
export type Run6 = (task: string, args: unknown, signal?: AbortSignal, gently?: boolean) => Promise<unknown>;

/** Without workers (Node, or where they fail): here and now. */
const here: Run6 = async (task, args) => (GALAXY6_TASKS[task as keyof Tasks6] as (a: unknown) => unknown)(args);
let run: Run6 = here;
export function workGalaxies6With(f: Run6 | null): void { run = f ?? here; }
async function ask<K extends keyof Tasks6>(task: K, args: Parameters<Tasks6[K]>[0], signal?: AbortSignal, gently = true): Promise<Awaited<ReturnType<Tasks6[K]>>> {
  try { return await run(task, args, signal, gently) as Awaited<ReturnType<Tasks6[K]>>; }
  catch (e) { if (signal?.aborted || run === here) throw e; return here(task, args) as Promise<Awaited<ReturnType<Tasks6[K]>>>; }
}
/** (D3030) Lays a part of a galaxy away on this computer, and how many bytes it has there; fetches some. */
export const askLay = (a: { name: string; cells: Cells; few: number }): Promise<number> => ask('galaxy6Lay', a);
export const askFetch = (a: { names: readonly string[] }): Promise<Array<Cells | undefined>> => ask('galaxy6Fetch', a);
export const askMapLayers = (files: readonly string[], n: number): Promise<Uint8Array> => ask('galaxyMapLayers', { files, n });
export const askMapGrounds = (held: HeldSystem[], reach: number, free: Array<{ x: number; y: number }>, more?: GroundsAsked): Promise<MapGrounds> => ask('galaxyMapGrounds', { held, reach, free, more });
export const askMapFlow = (a: FlowAsked): Promise<MapFlow> => ask('galaxyMapFlow', a);
export const BESIDE: Beside6 = { haze: (s, hand, a) => ask('galaxy6Haze', { s, hand, a }), clouds: (s, glow, n) => ask('galaxy6Clouds', { s, glow, n }) };
export const askShrunk = (...of: Parameters<typeof shrunk>): Promise<ReturnType<typeof shrunk>> => ask('galaxy6Shrunk', { of });
export const askBright = (...of: Parameters<typeof measured>): Promise<ReturnType<typeof measured>> => ask('galaxy6Bright', { of });
let wisps: Promise<Uint8Array> | null = null;
/** (D3030) The wisps' body (galaxy6-wisps.ts), worked out once: a second of the page's own time until then. */
export const askWisps = (): Promise<Uint8Array> => (wisps ??= ask('galaxy6Wisps', {}).catch((e: unknown) => { wisps = null; throw e; }));
/** (D3030) The processor's part of a galaxy of a look before look 6. */
export const askOlder = (g: GalaxySettings, stars: number, clusters: boolean, front: boolean): Promise<OlderParts> => ask('galaxyOlder', { g, stars, clusters, front });
let tables: Promise<void> | null = null;
/** (D3030) What every galaxy's light is reckoned from, worked out once beside the page; and the sky about a galaxy of this lot. */
export const askTables = (): Promise<void> => (tables ??= ask('galaxy6Tables', {}).then((t) => { clustersGiven(t.stars); strayedGiven(t.strayed); }, () => { tables = null; }));
export const askSky = (...of: Parameters<typeof skyOf>): Promise<void> => { const s = skyOf(...of); return skyKnown(s) ? Promise.resolve() : ask('galaxy6Sky', s).then((D) => skyGiven(s, D), () => {}); };

/** A galaxy's foundation, `cells` a side. (D3030) A finished galaxy's takes seconds: its parts are worked out by as many workers as are free, and what hangs on all of them last. (One no longer wanted is left to finish what it is at, under a second: a worker stopped would have to learn everything anew.) */
export async function askGround(s: Make6, courses: readonly Course6[], cells: number, signal?: AbortSignal, apart = cells > KEPT_SIDE && run !== here): Promise<Kept6> {
  if (!apart) return ask('galaxy6Ground', { s, courses, cells }, signal);
  const parts = {} as Record<GroundPart, Awaited<ReturnType<Tasks6['galaxy6Part']>>>, given = {} as GroundParts;
  await Promise.all((Object.keys(GROUND_PARTS) as GroundPart[]).map(async (part) => { const p = await ask('galaxy6Part', { s, courses, cells, part }, signal); parts[part] = p; given[part] = p.given; }));
  const got = await ask('galaxy6Ground', { s, courses, cells, given }, signal);
  return { ...got, sheet: parts.sheets.map!, lights: parts.light.map ?? got.lights, ask: { ...got.ask, height: parts.sheets.high! } };
}
/** What hangs on a lot alone, of the last few. */
const lots = new Map<number, Promise<Uint16Array[]>>();
function lotOf(lot: number): Promise<Uint16Array[]> {
  const had = lots.get(lot); if (had) return had;
  const one = ask('galaxy6Lot', { lot }); lots.set(lot, one); one.catch(() => lots.delete(lot)); if (lots.size > 4) lots.delete(lots.keys().next().value!); return one;
}
/** The last soft foundations: a dial of light changes none of it, and a dial turned back asks for it again. */
const softs = new Map<string, Promise<SoftMaps6>>();
/** What the soft picture's galaxy starts from (galaxy6-soft.ts). `key`: what it hangs on. */
export function askSoft(key: string, s: Make6, courses: readonly Course6[], cells: number): Promise<SoftMaps6> {
  // (never stopped: it takes a tenth of a second, and another galaxy may wait for the same one)
  const had = softs.get(key); if (had) { softs.delete(key); softs.set(key, had); return had; }
  const uneven = lotOf(s.lot), one = ask('galaxy6Soft', { s, courses, cells }).then(async (maps) => ({ ...maps, uneven: await uneven }));
  softs.set(key, one); one.catch(() => { if (softs.get(key) === one) softs.delete(key); }); if (softs.size > 3) softs.delete(softs.keys().next().value!); return one;
}
/** The births of a galaxy with this foundation, for its making. `had`: its own are known, made for other strokes than it has now (D3023). */
export function birthsWork(s: Make6, ground: Promise<Kept6>, signal?: AbortSignal, had?: Born6): Work6 {
  const gas: GasMap[] = [], pairs: Promise<Group6[]>[] = [], groups = AGES.length - 1, high = async (): Promise<{ high?: High }> => (starry(s) ? { high: await ground.then((f) => ({ n: f.ask.n, height: f.ask.height })) } : {});
  if (had) return { own: true, beside: BESIDE, births: async () => ask('galaxy6Paint', { s, had, ...(await high()) }, signal) };
  return {
    beside: BESIDE,
    early: (group, map) => {
      gas[group] = map;
      const from = group - (group & 1), two = Math.min(from + 2, groups);
      for (let g = from; g < two; g++) if (!gas[g]) return;
      const maps = gas.slice(from, two); pairs[from >> 1] = ground.then((f) => ask('galaxy6Born', { s, ask: f.ask, from, gas: maps }, signal));
      pairs[from >> 1].catch(() => {});          // (told where it is waited for)
    },
    births: async () => ask('galaxy6Gather', { s, groups: (await Promise.all(pairs)).flat(), ...(await high()) }, signal),
  };
}
