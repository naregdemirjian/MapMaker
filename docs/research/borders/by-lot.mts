// Histories by lot on a board of forty small countries, three empires taking them and setting them free, as the film of the whole
// history and as Play show them, picture by picture. So the parent session found in its check of step 8 what no scene of the
// yardstick held (mended: D9030, D9031, D9033). No build and no browser; three or four side by side with --lots= shared out.
//   node --disable-warning=ExperimentalWarning docs/research/borders/by-lot.mts [--lots=1-60] [--ways=film,play1,play5]
//     --told=0.3   so many of the changes are told "Later by"        --own=0    so many events take seconds of their own on the screen
//     --free=0.15  so many events set countries free                 --show=10  so many cases of each kind are printed
//     --hist       how long changes are on their way, all together   --tell     every change of every history, with its seconds
//     --names      the names instead of the times: does a picture fail, does a name stand on another's land, does one leap
// It asserts nothing; `test/border-waits` holds some of these lots. (play5: Play at five years a second.)
import { World } from '../../../src/world-model/world.ts';
import { Engine, type TransitionSpec } from '../../../src/temporal-engine/engine.ts';
import * as cmd from '../../../src/domain/commands.ts';
import { setBorderMoves } from '../../../src/domain/border-switches.ts';
import { gregorian, addMs, instant, type Instant } from '../../../src/core-time/index.ts';
import { MapRenderer, type ShotTransitionOptions } from '../../../src/render-engine/map-renderer.ts';
import { underOf } from '../../../src/render-engine/front-layers.ts';
import { makeView } from '../../../src/render-engine/camera.ts';
import { defaultShot, timeAt } from '../../../src/presentation/sequence.ts';
import { transitionOptions } from '../../../src/presentation/export-driver.ts';
import { movingFilm, secondsFor } from '../../../src/presentation/film-moves.ts';
import { playTransitions } from '../../../src/ui/border-play.ts';
import { ring } from '../../../test/helpers.ts';
import { namesSeen, type Seen } from '../../../test/names-seen.ts';

const arg = (n: string, o: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? o, has = (n: string) => process.argv.includes(`--${n}`);
const [from, to] = arg('lots', '1-60').split('-').map(Number), ways = arg('ways', 'film,play1').split(','), show = Number(arg('show', '10'));
const how = { told: Number(arg('told', '0.3')), own: Number(arg('own', '0')), free: Number(arg('free', '0.15')) };
const FPS = 24, YEAR_MS = 365.2425 * 86_400_000, NX = 8, NY = 5, base = gregorian.fromCivil({ year: 1900, month: 1, day: 1 });
const at = (d: number): Instant => ({ day: base.day + Math.round(d), ms: 0 }), s2 = (n: number) => n.toFixed(2);

/** `near`: its taker holds land beside it as the event begins. */
interface Change { block: number; to: string; later?: number; free?: boolean; near: boolean }
interface Ev { day: number; own?: number; changes: Change[] }
/** Whose a block is at first: an empire's at the left, the right and the top, else a small country's of its own. */
const home = (b: number): string => { const x = b % NX, y = Math.floor(b / NX); return x === 0 ? 'E0' : x === NX - 1 ? 'E1' : y === 0 && x > 2 && x < 5 ? 'E2' : `c${b}`; };
const beside = (b: number) => [b % NX ? b - 1 : -1, b % NX < NX - 1 ? b + 1 : -1, b - NX, b + NX].filter((q) => q >= 0 && q < NX * NY);

/** A history by lot, as a plain list. */
function draw(lot: number): Ev[] {
  let seed = (lot * 7919 + 17) >>> 0;
  const r = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const holds = Array.from({ length: NX * NY }, (_, b) => home(b)), scale = [15, 60, 200, 700][Math.floor(r() * 4)], out: Ev[] = [];
  let day = 200;
  for (let k = 0, n = 4 + Math.floor(r() * 7); k < n; k++) {
    const was = [...holds], e: Ev = { day, changes: [] }, own = r() < how.own ? [0.5, 1, 2, 4, 6][Math.floor(r() * 5)] : 0;
    const take = (block: number, to: string, free = false) => { e.changes.push({ block, to, near: beside(block).some((q) => was[q] === to), ...(free ? { free } : {}) }); holds[block] = to; };
    const taken = holds.map((h, b) => (h !== home(b) ? b : -1)).filter((b) => b >= 0);
    if (taken.length && r() < how.free) for (const b of taken.sort(() => r() - 0.5).slice(0, 1 + Math.floor(r() * 2))) take(b, home(b), true);
    else {
      const E = `E${Math.floor(r() * 3)}`;
      for (let i = 0, much = 1 + Math.floor(r() * 4); i < much; i++) {
        const can = holds.map((h, b) => (h !== E && (!h.startsWith('E') || r() < 0.15) && beside(b).some((q) => holds[q] === E) ? b : -1)).filter((b) => b >= 0);
        if (!can.length) break;
        take(can[Math.floor(r() * can.length)], E);
      }
    }
    if (!e.changes.length) continue;
    if (own) e.own = own; else for (const c of e.changes) if (r() < how.told) c.later = Math.max(5, Math.round((0.1 + 2.5 * r() * r()) * scale));
    out.push(e); day += (0.05 + 1.2 * r()) * scale * (r() < 0.12 ? 6 : 1);
  }
  return out;
}

function make(evs: Ev[]) {
  const w = new World(), spaceId = cmd.seedProject(w, 'Lots').result.spaceId, layerId = w.all('layer')[0].id, engine = new Engine(w), ids = new Map<string, string>();
  const id = (n: string) => ids.get(n) ?? ids.set(n, cmd.createEntity(w, { type_id: 'polity', name: n }).result).get(n)!;
  const paint = (b: number, value: string, mode: cmd.EditMode, transition: TransitionSpec | null = null) => { const x = (b % NX) * 4 - 16, y = Math.floor(b / NX) * 4 - 10; cmd.paintTerritory(w, engine, { spaceId, layerId, ring: ring([[x, y], [x + 4, y], [x + 4, y + 4], [x, y + 4]]), value: id(value), snap: 1e-7, mode, transition }); };
  for (let b = 0; b < NX * NY; b++) paint(b, home(b), { kind: 'correct', t: instant(-Infinity, 0) });
  /** The record of each change. */
  const records = evs.map((e) => {
    const eventId = cmd.createEvent(w, { name: `d${e.day}`, start: at(e.day), end: null }).result;
    const its = e.changes.map((c) => { const had = new Set(w.all('effect').map((q) => q.id)); paint(c.block, c.to, { kind: 'new', eventId }, c.later ? { style: 'border', easing: 'smooth', inTurn: true, later: { n: c.later, unit: 'day' } } : null); return w.all('effect').find((q) => !had.has(q.id))?.id ?? ''; });
    if (e.own) cmd.setEventScreenSeconds(w, eventId, e.own);
    return its;
  });
  setBorderMoves(w, spaceId, { play: true }, 'The map');
  return { w, engine, spaceId, layerId, arr: w.arrangements.get(spaceId)!, records };
}
type Made = ReturnType<typeof make>;

/** The pictures of the film of the whole history, or of Play from twenty days before the first change. */
function* pictures(g: Made, evs: Ev[], way: string): Generator<{ t: Instant; tr: ShotTransitionOptions }> {
  const first = evs[0].day, last = evs[evs.length - 1].day;
  if (way === 'film') {
    const years = (last - first) / 365.2425 + 0.1, shot = movingFilm(g.w, g.engine, defaultShot(g.spaceId, { lon: 0, lat: 0, zoom: 3, rotation: 0, projection: 'equirectangular' }, at(first - 5), at(last + 5), FPS, secondsFor(Math.max(1, years))));
    for (let f = 0; f < shot.frames; f++) yield { t: timeAt(shot, f), tr: transitionOptions(shot, f) };
  } else {
    const rate = Number(way.slice(4)), begun = at(first - 20), n = Math.min(1500, ((last - first + 20) / 365.2425 / rate + 25) * FPS);
    for (let f = 0; f < n; f++) { const t = addMs(begun, Math.round((f / FPS) * rate * YEAR_MS)); yield { t, tr: playTransitions(g.w, g.spaceId, t, rate, begun) }; }
  }
}

/** For every change its first and last picture on its way, and the first in which a later change of its land goes over it. */
function onTheWay(g: Made, evs: Ev[], way: string) {
  const r = new MapRenderer() as unknown as { bordersAt: (...a: unknown[]) => { states: Map<number, any>; changing: number[] } }, look = { roughness: 0, terrain: 0 }, seen = new Map<string, [number, number]>(), over = new Map<string, number>();
  let n = 0;
  const put = (id: string, p: number) => { if (!(p > 1e-6 && p < 1)) return; const o = seen.get(id); if (o) o[1] = n; else seen.set(id, [n, n]); };
  for (const { t, tr } of pictures(g, evs, way)) {
    const { states, changing } = r.bordersAt(g.w, g.engine, g.spaceId, g.layerId, t, g.arr, tr, { eventLooks: new Map(), project: null, own: true, lookOf: () => look });
    for (const f of changing) {
      const st = states.get(f); if (!st) continue;
      put(st.assignment.effectId, st.transition?.progress ?? 0);
      let above = (st.transition?.progress ?? 0) > 1e-6;
      for (const u of underOf(st) ?? []) { put(u.a.effectId, u.progress); if (above && u.progress > 1e-6 && u.progress < 1 && !over.has(u.a.effectId)) over.set(u.a.effectId, n); above ||= u.progress > 1e-6; }
    }
    n++;
  }
  return { seen, over };
}

function times() {
  const asked = new Map<string, { n: number; bad: string[] }>(), all: number[] = [], sec = (x: [number, number]) => (x[1] - x[0] + 1) / FPS;
  const ask = (what: string, ok: boolean, says: string) => { const a = asked.get(what) ?? asked.set(what, { n: 0, bad: [] }).get(what)!; a.n++; if (!ok) a.bad.push(says); };
  for (let lot = from; lot <= to; lot++) {
    const evs = draw(lot);
    if (evs.length < 2) continue;
    const g = make(evs);
    for (const way of ways) {
      const { seen, over } = onTheWay(g, evs, way), its = (i: number, k: number) => seen.get(g.records[i][k]), says = (i: number, k: number) => `lot ${lot} ${way}, event ${i} (day ${evs[i].day.toFixed(0)}), block ${evs[i].changes[k].block} to ${evs[i].changes[k].to}`;
      if (has('tell')) { console.log(`lot ${lot} ${way}`); evs.forEach((e, i) => console.log(`  ${i} day ${e.day.toFixed(0)}${e.own ? ` (${e.own} s of its own)` : ''}: ${e.changes.map((c, k) => { const x = its(i, k); return `${c.block}>${c.to}${c.later ? `(+${c.later})` : ''} ${x ? `${s2(x[0] / FPS)}-${s2(x[1] / FPS)}` : 'never'}`; }).join(', ')}`)); }
      for (const x of seen.values()) all.push(sec(x));
      const told: Array<[number, number]> = [];
      evs.forEach((e, i) => e.changes.forEach((c, k) => {
        const x = its(i, k);
        ask('never seen on its way', !!x, says(i, k));
        if (c.later) told.push([i, k]);
        if (!x) return;
        if (c.later && c.near) e.changes.forEach((b, q) => { const o = its(i, q); if (q !== k && !b.later && b.near && b.to === c.to && o) ask('told longer, there before one that set off with it with nothing told', x[1] >= o[1] - 1, `${says(i, k)} told ${c.later} days: ${s2(sec(x))} s; block ${b.block}, nothing told: ${s2(sec(o))} s`); });
        if (e.own) { const was = Math.max(0, Math.min(x[1], (over.get(g.records[i][k]) ?? Infinity) - 1) - x[0] + 1) / FPS; ask("an event's own seconds, shown for less", was >= 0.95 * e.own - 2 / FPS, `${says(i, k)}: ${e.own} s told, ${s2(was)} s shown`); }
        // What a country took earlier is there no later than what it took afterwards elsewhere (nothing told for either).
        if (!e.own && !c.later && !c.free) for (let j = i + 1; j < evs.length; j++) if (!evs[j].own) evs[j].changes.forEach((d, q) => { const y = its(j, q); if (d.to === c.to && !d.later && !d.free && y && y[0] <= x[1]) ask('set off earlier, there after what the same country took later elsewhere', x[1] <= y[1] + 6, `${says(i, k)} ${s2(x[0] / FPS)} to ${s2(x[1] / FPS)} s; ${says(j, q)} ${s2(y[0] / FPS)} to ${s2(y[1] / FPS)} s`); });
      }));
      // The same history with one of the told ones told nothing.
      for (const [i, k] of told.slice(0, 2)) {
        const evs2 = evs.map((e, a) => (a === i ? { ...e, changes: e.changes.map((c, b) => (b === k ? { ...c, later: undefined } : c)) } : e)), g2 = make(evs2), x = its(i, k), y = onTheWay(g2, evs2, way).seen.get(g2.records[i][k]);
        if (x && y) ask('told longer, shown for less than with nothing told', sec(x) >= sec(y) - 1.5 / FPS, `${says(i, k)} told ${evs[i].changes[k].later} days: ${s2(sec(x))} s; with nothing told ${s2(sec(y))} s`);
      }
    }
  }
  for (const [what, a] of asked) { console.log(`${what}: ${a.bad.length} of ${a.n}`); for (const x of a.bad.slice(0, show)) console.log('   ', x); }
  if (has('hist')) { let was = 0; console.log('seconds on the screen:', [0.2, 0.3, 0.4, 0.5, 0.75, 1, 1.4, 1.6, 2, Infinity].map((b) => { const k = all.filter((x) => x > was && x <= b).length, out = `${was} to ${b}: ${((100 * k) / all.length).toFixed(1)} %`; was = b; return out; }).join('  ')); }
}

function names() {
  const view = makeView({ lon: 0, lat: 0, zoom: Math.log2(360 / 36), rotation: 0, projection: 'equirectangular' }, 1916, 1118), fails: string[] = [], away: string[] = [], leaps: Array<[number, string]> = [];
  let count = 0;
  for (let lot = from; lot <= to; lot++) {
    const evs = draw(lot);
    if (evs.length < 2) continue;
    const g = make(evs), look = namesSeen(g.w, g.engine, g.spaceId, g.layerId, view);
    for (const way of ways) {
      const r = new MapRenderer(), moved = new Map<string, number[]>();
      let was = new Map<string, Seen>(), n = 0, failed = false;
      for (const { t, tr } of pictures(g, evs, way)) {
        const when = `lot ${lot} ${way}, ${s2(n / FPS)} s`;
        let now = new Map<string, Seen>();
        try { now = look(r, t, tr).names; } catch (e) { if (!failed) fails.push(`${when}: ${(e as Error).message}`); failed = true; }
        for (const [name, l] of now) if (++count && l.clear > 0.35 && l.on !== name) away.push(`${when}: ${name} on the land of ${l.on}`);
        // (How far a name moves on the screen from one picture to the next, as far as it can be seen; one that comes or goes at once counts 60 points.)
        for (const name of new Set([...was.keys(), ...now.keys()])) { const a = was.get(name), b = now.get(name); (moved.get(name) ?? moved.set(name, []).get(name)!)[n] = (a && b ? Math.hypot(a.x - b.x, a.y - b.y) * Math.min(a.clear, b.clear) : 0) + 60 * Math.abs((a?.clear ?? 0) - (b?.clear ?? 0)); }
        was = now; n++;
      }
      // A leap: much further than in the pictures before and after it.
      for (const [name, l] of moved) for (let k = 1; k < l.length; k++) { const d = l[k] ?? 0, a = Math.max(l[k - 1] ?? 0, l[k - 2] ?? 0), b = Math.max(l[k + 1] ?? 0, l[k + 2] ?? 0); if (d > 25 && d > 3 * Math.min(a, b) + 10 && d > 1.6 * Math.max(a, b)) leaps.push([d, `lot ${lot} ${way}, ${s2(k / FPS)} s: ${name} ${d.toFixed(0)} points (before ${a.toFixed(0)}, after ${b.toFixed(0)})`]); }
    }
  }
  console.log(`${count} names; films and playings with a picture that failed: ${fails.length}; names on another's land: ${away.length}; leaps of more than 60 points: ${leaps.filter(([d]) => d > 60.5).length} (of more than 25: ${leaps.length})`);
  for (const x of [...fails.slice(0, show), ...away.slice(0, show), ...leaps.sort((a, b) => b[0] - a[0]).slice(0, show).map(([, x]) => x)]) console.log('   ', x);
}

if (has('names')) names(); else times();
