// A whole city in the Town tool (D8038 to D8043): its main roads and the quarters between them, worked out on a side
// thread whenever the plan changes; the building, quarter by quarter in the background while the map stays in use, with
// how far it is, Pause and Stop; and what a large build would come to, said before it. What is built goes on the map
// some squares at a time, all of it one step of Undo (`GrowingStep`).
import { store } from './store.ts';
import { guessSeconds, learnPace, startJob, type JobHandle } from './jobs.ts';
import { CancelledError, WorkerPool, type WorkerLike } from '../planet/worker/pool.ts';
import type { View } from '../render-engine/camera.ts';
import type { World } from '../world-model/world.ts';
import type { FlatChunkRow } from '../world-model/schema.ts';
import type { GrowingStep } from '../domain/commands.ts';
import { flatOf, planOf, radiusOf, type NewThing } from '../domain/flat.ts';
import { heightsOf } from '../domain/flat-ground.ts';
import { pointInRing, roadClass } from '../domain/flat-things.ts';
import { ringsBox, type Rings } from '../domain/flat-town-parts.ts';
import { townById, type Town } from '../domain/flat-town-plan.ts';
import { easeCame } from '../domain/flat-town-ground.ts';
import { asHeld, asWished, cityAsk, inQuarters, quarterAsk, roadsKey, type CityAsk, type CityFrame, type Quarter } from '../domain/flat-town-city.ts';
import { beginCity, CityLine, keptDone, keptFrame, keyOf, squaresOf, standing, type KeptDone } from '../domain/flat-town-line.ts';
import type { QuarterDone, QuarterJob } from '../domain/flat-town-job.ts';
import type { QuarterSize } from '../domain/flat-town-worker.ts';
import { fixedLayers, lockedFor, ontoHere, redrawFlat, tell, toScreen } from './flat-tool.ts';

// ------------------------------------------------------------------------------------------------ the helpers

/** Side threads: one is left to the map and one to the app's service. */
const HELPERS = Math.max(1, Math.min(8, ((typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4) - 2));
let pool: WorkerPool | null = null, using = 0, closing = 0;
function help<T>(task: 'roads' | 'quarter' | 'size', args: unknown, signal?: AbortSignal): Promise<T> {
  pool ??= new WorkerPool(() => new Worker(new URL('town-worker.js', document.baseURI), { type: 'module' }) as unknown as WorkerLike, HELPERS);
  window.clearTimeout(closing);
  using++;
  return (pool.run(task, args, signal ? { signal } : {}) as Promise<T>).finally(() => { if (--using === 0) closing = window.setTimeout(() => { pool?.dispose(); pool = null; }, 20000); });
}

// ------------------------------------------------------------------------------------------------ the main roads

export interface CityNow {
  t: Town; world: World; space: string;
  ask: CityAsk;
  /** The main roads and the quarters (null: being worked out); those shown before, until then. */
  frame: CityFrame | null; before: CityFrame | null;
  error: string;
}
interface Kept extends CityNow { key: string; roads: string; stop: AbortController | null; ready: Promise<void> }
let kept: Kept | null = null;
const groundKey = (w: World, space: string): string => { const f = flatOf(w.get('map_space', space)); return [space, w.tableRevision('flat_thing'), w.tableRevision('flat_kind'), f?.ground ? heightsOf(w, space)?.key ?? '' : '', f?.ground?.sea ?? 0, `${f?.width}x${f?.height}`].join('|'); };
const askOf = (w: World, space: string, t: Town, anew = false): CityAsk => cityAsk(w, space, t, { anew, laid: keptFrame(w, space, t.id)?.on ?? null });
/** The city's main roads and quarters as its plan is now: at once where they are known, else soon (the panel and the map are told). */
export function cityNow(t: Town | null): CityNow | null {
  const w = store.world, space = store.spaceId;
  if (!w || !t || !inQuarters(t) || !w.get('map_space', space)) return null;
  const key = groundKey(w, space);
  if (kept && kept.t === t && kept.world === w && kept.key === key) return kept;
  const was = kept && kept.world === w && kept.space === space && kept.t.id === t.id ? kept : null, ask = askOf(w, space, t), roads = roadsKey(ask);
  // (Only what a part is built as has changed: the roads and the quarters stay.)
  if (was && was.roads === roads) {
    easeCame(w, ask, was.frame?.eased);
    kept = { ...was, t, key, ask, frame: was.frame && asWished(was.frame, ask) };
    if (!was.frame) { const mine = kept; mine.ready = was.ready.then(() => { easeCame(w, ask, was.frame?.eased); if (kept === mine && was.frame) mine.frame = asWished(was.frame, ask); mine.error = was.error; }); }
    lineFollows();
    return kept;
  }
  // (D8048) Only what is kept has: at once too.
  const same = was?.frame && asHeld(was.frame, ask, was.roads, roads);
  if (was && same) { easeCame(w, ask, was.frame?.eased); kept = { ...was, t, key, ask, roads, frame: asWished(same, ask), stop: null, ready: Promise.resolve() }; lineFollows(); return kept; }
  was?.stop?.abort();
  const stop = new AbortController(), mine: Kept = { t, world: w, space, key, roads, ask, frame: null, before: was?.frame ?? was?.before ?? null, error: '', stop, ready: Promise.resolve() };
  mine.ready = help<CityFrame>('roads', ask, stop.signal).then((frame) => { easeCame(w, mine.ask, frame.eased); mine.frame = asWished(frame, mine.ask); mine.before = null; }, (e) => { if (!(e instanceof CancelledError)) mine.error = e instanceof Error ? e.message : String(e); }).then(() => { mine.stop = null; if (kept?.roads === roads) { lineFollows(); store.notify(); redrawFlat(); } });
  kept = mine;
  return mine;
}
/** (For what follows it.) The main roads worked out for the plan as it is now. */
export async function cityReady(t: Town): Promise<CityNow | null> { for (let k = 0; k < 20; k++) { const c = cityNow(t) as Kept | null; if (!c || c.frame || c.error) return c; await c.ready; if (store.world !== c.world || store.spaceId !== c.space) return null; } return null; }

/** The state of the city's quarters: how many there are, how many stand as asked for, and of each part. */
export interface CityState { all: number; built: number; /** Built once, but asked for otherwise since. */ changed: number; /** The share of what stands that a build would take up again. */ goes: number; area: number; todo: Quarter[]; parts: Map<string, { all: number; built: number; ever: number }> }
let stateKept: { frame: CityFrame; row: KeptDone; s: CityState } | null = null;
export function cityState(c: CityNow): CityState | null {
  if (!c.frame) return null;
  const k = keptDone(c.world, c.space, c.t.id);
  if (stateKept?.frame === c.frame && stateKept.row === k) return stateKept.s;
  const old = standing(c.world, c.space, c.t.id, c.frame), s: CityState = { all: c.frame.quarters.length, built: 0, changed: 0, goes: 0, area: 0, todo: [], parts: new Map() }, stand = Object.keys(k.done).length;
  for (const q of c.frame.quarters) {
    const p = s.parts.get(q.part) ?? s.parts.set(q.part, { all: 0, built: 0, ever: 0 }).get(q.part)!, has = old.has(q.id) ? keyOf(q, k.rolls) : k.done[q.id];
    p.all++;
    if (has || q.held) p.ever++;
    if (q.held || has === keyOf(q, k.rolls)) { p.built++; s.built++; } else { s.todo.push(q); s.area += q.area; if (has) s.changed++; }
  }
  if (stand) s.goes = (stand - s.built) / stand;
  stateKept = { frame: c.frame, row: k, s };
  return s;
}

// ------------------------------------------------------------------------------------------------ what it would come to

/**
 * The most letters a project's text may have to be opened again: the browser reads it as one text, of 536,870,888
 * letters at most; 457 million were opened, 539 million could not be (`trials/scale/NOTES.md`).
 */
export const PROJECT_MOST = 480e6;
/** Megabytes on the disk for a letter guessed (measured: 150 MB at 1.3 million buildings, 711 MB at 5.9 million, the step of Undo that built them among them). */
const MB_A_LETTER = 1.75e-6;
let lettersKept: { world: World; key: string; n: number; /** Those of the things kept by the square, by map. */ maps: Map<string, number> } | null = null;
const lettersOf = (r: FlatChunkRow) => r.data.length * 1.04 + r.head.length * 1.25 + 120;
/** About how long the project's text is now: its flat maps', and some for the rest. */
export function projectLetters(w: World): number {
  const key = `${w.tableRevision('flat_chunk')}|${w.tableRevision('flat_thing')}|${w.tableRevision('flat_tile')}`;
  if (lettersKept?.world === w && lettersKept.key === key) return lettersKept.n;
  let n = 5e6;
  const maps = new Map<string, number>();
  for (const r of w.rows('flat_chunk')) { const l = lettersOf(r); n += l; maps.set(r.space_id, (maps.get(r.space_id) ?? 0) + l); }
  for (const r of w.rows('flat_tile')) n += r.data.length + 100;
  for (const r of w.rows('flat_thing')) n += r.geom.length + r.props.length + 150;
  lettersKept = { world: w, key, n, maps };
  return n;
}
/** How many letters more the project takes: what stands of the city and would be taken up again makes room. */
const roomFor = (c: CityNow, s: CityState): number => PROJECT_MOST - projectLetters(c.world) + s.goes * (lettersKept?.maps.get(c.space) ?? 0);
/** Said where nothing more fits. */
export const FULL = 'This project is full: with more, it could not be opened again.';
export interface CityGuess { buildings: number; seconds: number; /** The project then, megabytes. */ mb: number; /** Not all of it fits in one project: about so many of its quarters do. */ fits: number | null }
/** What a square metre of a way comes to, from a few of its quarters built aside (by what the way is). */
const sizes = new Map<string, { buildings: number; letters: number; ms: number } | null>();
/** From this much ground on the panel says what a build comes to, m². */
const LARGE = 15e6;
/** About how much a build of what is not built yet would be: null while not known, or where it is small. */
export function cityGuess(c: CityNow): CityGuess | null {
  const s = cityState(c);
  if (!s?.todo.length || s.area < LARGE || build) return null;
  const by = new Map<string, Quarter[]>();
  for (const q of s.todo) { const l = by.get(q.part); if (l) l.push(q); else by.set(q.part, [q]); }
  let buildings = 0, letters = 0, ms = 0, known = true;
  for (const [part, list] of by) {
    const key = c.ask.wishes[part]?.key ?? '', had = sizes.get(key), area = list.reduce((n, q) => n + q.area, 0);
    if (had) { buildings += had.buildings * area; letters += had.letters * area; ms += had.ms * area; continue; }
    known = false;
    if (had === null) continue;
    sizes.set(key, null);
    // (Three of its quarters, a small, a middling and a large one.)
    const sorted = [...list].sort((a, b) => a.area - b.area), some = [...new Set([0.2, 0.55, 0.85].map((k) => sorted[Math.floor(k * sorted.length)]))];
    void Promise.all(some.map((q) => help<QuarterSize>('size', jobAside(c, q)))).then((r) => {
      const of = some.reduce((n, q) => n + q.area, 0), sum = (f: (x: QuarterSize) => number) => r.reduce((n, x) => n + f(x), 0) / of;
      sizes.set(key, { buildings: sum((x) => x.buildings), letters: sum((x) => x.letters), ms: sum((x) => x.ms) });
    }, () => { sizes.delete(key); }).then(() => store.notify());
  }
  if (!known) return null;
  const now = projectLetters(c.world), room = roomFor(c, s), helper = ms / 1000;
  return { buildings, seconds: guessSeconds('city', helper) ?? (helper / HELPERS) * 1.3 + letters * 1.2e-7, mb: (now + Math.min(letters, room)) * MB_A_LETTER, fits: letters > room ? Math.max(0, Math.floor((s.todo.length * room) / letters)) : null };
}
/** A quarter built on nothing, only to see what it comes to. */
const jobAside = (c: CityNow, q: Quarter): QuarterJob => ({ space: c.space, mine: `${c.t.id}.`, mark: `${c.t.id}.${q.part}`, quarter: q.id, ask: quarterAsk(c.ask, c.frame!, q, { lines: [], solids: [], born: [] }), ring: q.ring, others: [], fixed: [], layers: {}, more: null, squares: squaresOf(c.space, ringsBox([q.ring])), rows: [] });

// ------------------------------------------------------------------------------------------------ building

interface Build {
  line: CityLine; world: World; space: string; town: string; name: string;
  grows: GrowingStep; job: JobHandle;
  paused: boolean; stopping: boolean; ended: boolean; full: boolean;
  /** Quarters with the helpers; pieces not saved yet. */
  doing: number; saving: number; failed: number;
  /** The project's letters, and how many it may come to (a full one: no more than it had). */
  letters: number; limit: number; helped: number; t0: number; waited: number; heldAt: number;
  timer: number;
  /** The longest piece of work on the map's own thread, ms (for a test). */
  most: number; pieces: number;
}
let build: Build | null = null, last: { ms: number; most: number; pieces: number; quarters: number; buildings: number; area: number } | null = null;
export interface CityBuild { name: string; town: string; space: string; share: number; done: number; all: number; paused: boolean; stopping: boolean }
/** The build under way (one at a time). */
export const cityBuilding = (): CityBuild | null => (build ? { name: build.name, town: build.town, space: build.space, share: build.line.share, done: build.line.finished, all: build.line.all, paused: build.paused, stopping: build.stopping } : null);
/** The last build's figures, for a test. */
export const cityBuilt = () => last;
/** Whether a quarter is being built just now, or waits in the line. */
export const quarterIs = (id: string): 'now' | 'waits' | '' => (!build ? '' : build.line.now.some((q) => q.id === id) ? 'now' : build.line.waits(id) ? 'waits' : '');

/**
 * Build in the background: what is not built yet or changed since (`{}`), all of it anew, one part, one quarter;
 * `again`: with another roll. What the user does meanwhile stays; Pause and Stop keep what is built.
 */
export async function buildCity(t: Town, o: { all?: boolean; part?: string; quarter?: string; /** These quarters again (with `all`: besides what the main roads laid anew change). */ quarters?: readonly string[]; again?: boolean; /** The step it is a part of (another roll of a part). */ grows?: GrowingStep } = {}): Promise<void> {
  if (build) { tell(`${build.name} is being built: one build at a time.`); return; }
  if (lockedFor(['road', 'building'])) return;
  const c = await cityReady(t), w = store.world, space = store.spaceId;
  if (!c?.frame || !w || c.world !== w || build) { if (c?.error) store.toast(`The main roads could not be laid: ${c.error}`, 'error'); return; }
  let frame = c.frame, ask = c.ask;
  if (o.all) { ask = askOf(w, space, t, true); frame = await help<CityFrame>('roads', ask); if (store.world !== w || build) return; }
  if (!frame.quarters.length) { tell(frame.note || 'Nothing would be built there: it is under water, or too small.'); return; }
  // (A full project takes no new ground; what stands may be built another way.)
  const stands = keptDone(w, space, t.id).done, state = cityState(c), letters = projectLetters(w);
  if (state && roomFor(c, state) < 0 && (o.all ? !Object.keys(stands).length : frame.quarters.some((q) => (o.quarter ? q.id === o.quarter : !o.part || q.part === o.part) && !stands[q.id]))) { tell(FULL); return; }
  const fixed = fixedLayers(), run = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, grows: GrowingStep = o.grows ?? { seq: null };
  const mine = (q: Quarter) => (o.quarter ? q.id === o.quarter : o.part ? q.part === o.part : o.quarters && !o.all ? o.quarters.includes(q.id) : true), some = o.quarters ? [...o.quarters] : o.quarter || o.part ? frame.quarters.filter(mine).map((q) => q.id) : [];
  const begun = store.execute((x) => ({ ...beginCity(x, space, t.id, ask, frame, { run, anew: o.all, again: o.quarter && o.again ? some : [], redo: some, ok: (th) => !fixed.has(th.layer), onto: (things: NewThing[]) => ontoHere(x, things) }), grows }));
  if (!begun) return;
  // (What stands on the map now is what was worked out: it is not worked out again.)
  const now = townById(w, space, t.id)!, asked = askOf(w, space, now), laid: CityFrame = { ...frame, roads: [], goes: [] };
  kept = { t: now, world: w, space, key: groundKey(w, space), roads: roadsKey(asked), ask: asked, frame: laid, before: null, error: '', stop: null, ready: Promise.resolve() };
  const more = ontoHere(w, [{ kind: 'road', props: {}, geom: [0, 0, 1, 1] }])[0].props ?? {}, line = new CityLine(w, space, t.id, asked, laid, { run, more: Object.keys(more).length ? more : null, only: mine });
  const b: Build = {
    line, world: w, space, town: t.id, name: now.name, grows, paused: false, stopping: false, ended: false, doing: 0, saving: 0, failed: 0,
    letters, full: false, limit: Math.max(PROJECT_MOST, letters + 1e6), helped: 0, t0: performance.now(), waited: 0, heldAt: 0, timer: 0, most: 0, pieces: 0,
    job: startJob({ kind: 'city', key: `${space}#${t.id}`, name: `Building ${now.name}`, share: 0, step: 'Begun', projectId: store.projectId, keeps: true, hold: { pause: () => pauseCity(true), resume: () => pauseCity(false) },
      open: () => showCity(space, t.id), here: () => store.spaceId === space && store.tool === 'build' && store.flatTool.step === 'town' }),
  };
  build = b;
  pump(b);
  store.notify();
  redrawFlat();
}
function showCity(space: string, town: string): void {
  if (!store.world?.get('map_space', space)) return;
  if (store.spaceId !== space) store.openMap(space);
  store.set({ tool: 'build', flatTool: { ...store.flatTool, step: 'town', town: { ...store.flatTool.town, id: town } } });
}
/** Hold the build, or go on with it. */
export function pauseCity(on: boolean): void {
  const b = build;
  if (!b || b.paused === on) return;
  b.paused = on;
  if (on) b.heldAt = performance.now(); else b.waited += performance.now() - b.heldAt;
  b.job.update({ paused: on });
  store.notify();
  if (!on) pump(b);
}
/** End the build where it is: what is built stays, the rest can be built later. */
export function stopCity(): void { const b = build; if (!b) return; b.stopping = true; if (b.paused) pauseCity(false); pump(b); store.notify(); }

/** (A place in the middle of what is seen of the city's map: the quarters nearest to it are built first.) */
let middle: { space: string; at: [number, number] } | null = null;
function middleOf(b: Build): [number, number] {
  const sp = b.world.get('map_space', b.space), cam = store.spaceId === b.space ? store.camera : null;
  if (sp && cam && cam.projection === 'flat') middle = { space: b.space, at: planOf(cam.lon, cam.lat, radiusOf(sp)) };
  return middle?.space === b.space ? middle.at : [0, 0];
}
/** Quarters whose plan or ground was changed while they waited are taken out of the line: they are built when asked for again. */
function lineFollows(): void {
  const b = build, c = kept;
  if (!b || !c?.frame || c.t.id !== b.town || c.world !== b.world || c.space !== b.space) return;
  const now = new Map(c.frame.quarters.filter((q) => !q.held).map((q) => [q.id, q.key]));
  for (const q of b.line.frame.quarters) if (now.get(q.id) !== q.key) b.line.drop(q.id);
}
function pump(b: Build): void {
  if (b.ended) return;
  window.clearTimeout(b.timer);
  const w = b.world, t0 = performance.now();
  if (store.world !== w || !w.get('map_space', b.space)) { finish(b, 'gone'); return; }
  if (store.betweenSteps && keptDone(w, b.space, b.town).run !== b.line.run) { finish(b, 'undone'); return; }
  while (!b.paused && !b.stopping && b.doing < HELPERS + 1 && b.saving < 4) {
    const job = b.line.next(w, ...middleOf(b));
    if (!job) break;
    b.doing++;
    const { base: _base, ...asked } = job;
    void _base;
    help<QuarterDone>('quarter', asked).then((done) => { b.helped += done.ms; return done; }, () => { b.failed++; return null; }).then((done) => { b.doing--; if (!b.ended && store.world === w) b.line.took(w, job, done, performance.now()); pump(b); });
  }
  const end = (b.stopping || !b.line.waiting) && !b.doing;
  if (store.betweenSteps && b.saving < 4) {
    // (Held or at its end, what is made goes on the map at once; else a square waits a little for all its quarters.)
    const squares = b.line.ready(performance.now(), 2.5e6, end || (b.paused && !b.doing));
    if (squares.length || b.line.bare) {
      let grown = 0;
      store.execute((x) => { const r = b.line.step(x, squares); for (const d of r.diffs) if (d.table === 'flat_chunk') grown += (d.after ? lettersOf(d.after as FlatChunkRow) : 0) - (d.before ? lettersOf(d.before as FlatChunkRow) : 0); return { ...r, grows: b.grows }; });
      b.letters += grown;
      b.pieces++;
      b.saving++;
      void store.flush().then(() => { b.saving--; pump(b); });
      if (b.letters > b.limit && !b.stopping) { b.stopping = true; b.full = true; }
    }
  }
  b.most = Math.max(b.most, performance.now() - t0);
  b.job.update({ share: b.line.share, step: `${b.line.finished.toLocaleString('en')} of ${b.line.all.toLocaleString('en')} quarters` });
  if (b.line.over || (end && !b.saving && !b.line.ready(performance.now(), 1, true).length && !b.line.bare)) { finish(b, b.stopping && b.line.waiting ? 'stopped' : 'done'); return; }
  b.timer = window.setTimeout(() => pump(b), 300);
}
const km = (m: number) => `${(m / 1000).toLocaleString('en', { maximumFractionDigits: m < 20000 ? 1 : 0 })} km`;
function finish(b: Build, how: 'done' | 'stopped' | 'undone' | 'gone'): void {
  if (b.ended) return;
  b.ended = true;
  window.clearTimeout(b.timer);
  build = null;
  const l = b.line, ms = performance.now() - b.t0 - b.waited, n = l.notes, steep: string[] = [];
  last = { ms, most: b.most, pieces: b.pieces, quarters: l.built, buildings: l.buildings, area: l.area };
  if (how === 'done' && !b.failed) learnPace('city', b.helped / 1000, ms / 1000);
  if (n.stepsM > 50) steep.push(`${km(n.stepsM)} made steps`);
  if (n.droppedM > 50) steep.push(`${km(n.droppedM)} left out`);
  if (n.overM > 50) steep.push(`${km(n.overM)} steeper than such streets like (the steepest ${Math.round(n.steepest)} %)`);
  const what = `${l.buildings.toLocaleString('en')} building${l.buildings === 1 ? '' : 's'}, ${km(l.metres)} of street${steep.length ? `. The land is too steep for some of it: ${steep.join(', ')}` : ''}${b.failed ? `. ${b.failed} quarter${b.failed === 1 ? '' : 's'} could not be built` : ''}.`;
  if (how === 'gone') b.job.gone();
  else if (how === 'undone') b.job.stopped(`The build of ${b.name} was taken back.`);
  else if (b.full && l.built < l.all) b.job.done(`${b.name} stopped at ${l.built.toLocaleString('en')} of ${l.all.toLocaleString('en')} quarters: with more, the project would be too large to open again. What is built stays.`);
  else if (how === 'stopped') b.job.stopped(`${b.name}: ${l.built.toLocaleString('en')} of ${l.all.toLocaleString('en')} quarters are built. "Build the rest" goes on with the others.`);
  else b.job.done(`Built ${b.name}: ${what} Ordinary streets and buildings now, yours to change; one Undo takes it back.`);
  store.notify();
  redrawFlat();
}

// ------------------------------------------------------------------------------------------------ on the map

const paths = new WeakMap<CityFrame, Map<number, Path2D>>();
/** The city's main roads that are still to be laid, by width, m. */
function roadsOf(frame: CityFrame): Map<number, Path2D> {
  let m = paths.get(frame);
  if (!m) {
    paths.set(frame, (m = new Map()));
    for (const r of frame.roads) { const k = roadClass(r.cls).width, p = m.get(k) ?? m.set(k, new Path2D()).get(k)!; for (let i = 0; i < r.geom.length; i += 2) if (i) p.lineTo(r.geom[i], r.geom[i + 1]); else p.moveTo(r.geom[i], r.geom[i + 1]); }
  }
  return m;
}
/** Of a city that stands: the quarters to be built (again), as one shape. */
let todoKept: { s: CityState; p: Path2D } | null = null;
function todoOf(s: CityState): Path2D {
  if (todoKept?.s !== s) {
    const p = new Path2D();
    for (const { ring: g } of s.todo) { for (let i = 0; i < g.length; i += 2) if (i) p.lineTo(g[i], g[i + 1]); else p.moveTo(g[i], g[i + 1]); p.closePath(); }
    todoKept = { s, p };
  }
  return todoKept.p;
}
/** The quarter at a place. */
export const quarterAt = (c: CityNow | null, x: number, y: number): Quarter | null => c?.frame?.quarters.find((q) => pointInRing(q.ring, x, y)) ?? null;
/** The main roads as a sketch, the quarters being built, the one in hand. */
export function drawCity(ctx: CanvasRenderingContext2D, view: View, c: CityNow, hand: string, ink: string): void {
  const o = toScreen(view, 0, 0), e = toScreen(view, 1000, 0), n = toScreen(view, 0, 1000), k = Math.hypot(e[0] - o[0], e[1] - o[1]) / 1000, frame = c.frame ?? c.before;
  if (!frame) return;
  ctx.save();
  ctx.transform((e[0] - o[0]) / 1000, (e[1] - o[1]) / 1000, (n[0] - o[0]) / 1000, (n[1] - o[1]) / 1000, o[0], o[1]);
  const ring = (rings: Rings) => { ctx.beginPath(); for (const g of rings) { for (let i = 0; i < g.length; i += 2) if (i) ctx.lineTo(g[i], g[i + 1]); else ctx.moveTo(g[i], g[i + 1]); ctx.closePath(); } };
  // (A street moved, a part repainted, the ground changed: those of its quarters that Build would build again are marked.)
  const s = !build && cityState(c);
  if (s && s.built && s.todo.length) { ctx.globalAlpha = 0.16; ctx.fillStyle = ink; ctx.fill(todoOf(s)); ctx.globalAlpha = 1; }
  ctx.strokeStyle = ink;
  for (const [width, p] of roadsOf(frame)) { ctx.lineWidth = Math.max(width >= 18 ? 3 : 1.7, 0.8 * width * k) / k; ctx.stroke(p); }
  if (build && build.town === c.t.id && build.space === c.space) { const now = build.line.now; if (now.length) { ring(now.map((q) => q.ring)); ctx.fillStyle = 'rgba(26,115,232,0.16)'; ctx.fill(); } }
  const q = hand ? frame.quarters.find((x) => x.id === hand) : null;
  if (q) { ring([q.ring]); ctx.fillStyle = 'rgba(26,115,232,0.13)'; ctx.fill(); ctx.strokeStyle = '#1a73e8'; ctx.lineWidth = 2 / k; ctx.stroke(); }
  ctx.restore();
}
