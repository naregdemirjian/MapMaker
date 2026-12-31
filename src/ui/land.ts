// Every country's land over time on the map viewed (D675), for the lists, the timeline and the pages: read when first
// asked for and again after a change of the history, between two frames where it takes long. Until it is read again, the one
// before stands (a stroke of the brush is not waited for).
import { useSyncExternalStore } from 'react';
import { store } from './store.ts';
import { landAt, readLand, type LandLedger, type LandLine } from '../domain/land-ledger.ts';
import { addMs, compare, type Instant } from '../core-time/index.ts';
import { isSpaceMap } from '../world-model/world-settings.ts';

/** (Milliseconds at a time.) */
const SLICE = 5;
let kept: { key: string; where: string; ledger: LandLedger } | null = null;
let reading: { key: string; where: string; r: Generator<undefined, LandLedger>; timer: ReturnType<typeof setTimeout> | null } | null = null;
let version = 0;
const listeners = new Set<() => void>();

/** The layer of countries viewed and the state of its history, or null where there is none (a map of space, no map). */
function asked(): { where: string; key: string; layer: string } | null {
  const w = store.world, e = store.engine, layer = store.layerId, l = layer ? w?.get('layer', layer) : undefined;
  if (!w || !e || !l || l.kind !== 'partition' || l.space_id !== store.spaceId || !w.arrangements.has(store.spaceId) || isSpaceMap(w.get('map_space', store.spaceId))) return null;
  const where = `${w.serial}|${e.branch}|${store.spaceId}|${layer}`;
  return { where, layer, key: `${where}|${e.revision}|${w.arrangement(store.spaceId).revision}` };
}

function go(): void {
  const job = reading;
  if (!job) return;
  job.timer = null;
  const until = performance.now() + SLICE;
  do {
    const s = job.r.next();
    if (s.done) { kept = { key: job.key, where: job.where, ledger: s.value }; reading = null; return; }
  } while (performance.now() < until);
  job.timer = setTimeout(() => {
    // (The history has changed meanwhile: from the beginning, for what it is now.)
    if (asked()?.key !== job.key) { if (reading === job) reading = null; if (listeners.size) landNow(); return; }
    go();
    if (!reading) { version++; for (const f of listeners) f(); }
  }, 0);
}

/** The land of every country over time on the map viewed; null until it is first read, or where there is none. */
export function landNow(): LandLedger | null {
  const a = asked();
  if (!a) return null;
  if (kept?.key === a.key) return kept.ledger;
  if (reading?.key !== a.key) {
    if (reading?.timer) clearTimeout(reading.timer);
    reading = { key: a.key, where: a.where, r: readLand(store.world!, store.engine!, store.spaceId, a.layer), timer: null };
    go();
  }
  // (Read at once, where it is short.)
  return kept?.where === a.where ? kept.ledger : null;
}

/** The same, for a part of the window (`want`: whether it shows it now): drawn again when it has been read. */
export function useLand(want = true): LandLedger | null {
  useSyncExternalStore(want ? hear : deaf, () => version);
  return want ? landNow() : null;
}
const hear = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
const deaf = () => () => {};

const units = new WeakMap<LandLedger, { name: string; m2: number }>();
/** What a map's land is counted in: square kilometres, or square metres where nobody holds more than a few of those (a town). */
export function landUnit(land: LandLedger): { name: string; m2: number } {
  let u = units.get(land);
  if (!u) { let most = 0; for (const l of land.lines.values()) most = Math.max(most, l.most); units.set(land, (u = most > 0 && most < 5e6 ? { name: 'm²', m2: 1 } : { name: 'km²', m2: 1e6 })); }
  return u;
}
/** How much, short, in that unit: "8.3M", "412k", "9,400", "38", "0.4". */
export function landShort(m2: number, unit: { m2: number }): string {
  const k = m2 / unit.m2, one = (x: number) => x.toFixed(1).replace(/\.0$/, '');
  if (k >= 9.95e6) return `${Math.round(k / 1e6)}M`;
  if (k >= 999_500) return `${one(k / 1e6)}M`;
  if (k >= 9_950) return `${Math.round(k / 1000)}k`;
  if (k >= 995) return (Math.round(k / 100) * 100).toLocaleString('en');
  if (k >= 9.95) return String(Math.round(k));
  if (k >= 0.95) return one(k);
  return k <= 0 ? '0' : k >= 0.095 ? k.toFixed(1) : '<0.1';
}
/** How much, in words: "8.3 million km²", "412,000 km²", "0.4 km²", "9,400 m²". */
export function landWords(m2: number): string {
  const k = m2 / 1e6;
  if (k >= 999_500) return `${(k / 1e6).toFixed(k >= 9.95e6 ? 0 : 1).replace(/\.0$/, '')} million km²`;
  const three = (x: number) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(x)) - 2); return (Math.round(x / p) * p).toLocaleString('en'); };
  return k >= 9.95 ? `${three(k)} km²` : k >= 0.095 ? `${Number(k.toFixed(1))} km²` : m2 >= 1 ? `${three(m2)} m²` : '0 km²';
}

const day = (t: Instant) => t.day + t.ms / 864e5;
/** (One for each size it is drawn at: the lists' and a page's.) */
const paths = new WeakMap<LandLine, Map<string, { key: string; d: string }>>();
/**
 * A country's land from one day to another as the line of a small graph, `w` by `h`: level between its changes, a step at
 * each, a slope where one takes a while; as high as the most it holds in that time. '' where it holds none in it.
 */
export function landPath(l: LandLine | undefined, from: number, to: number, w: number, h: number): string {
  if (!l || !(to > from)) return '';
  const key = `${from}|${to}`, size = `${w}|${h}`, had = paths.get(l)?.get(size);
  if (had?.key === key) return had.d;
  // Where its line turns: each change's start and, where it takes a while, its end (they may overlap).
  const turns = l.marks.flatMap((m) => (compare(m.end, m.t) > 0 ? [m.t, m.end] : [m.t])).filter((t) => day(t) > from && day(t) < to).sort(compare).filter((t, i, all) => !i || compare(t, all[i - 1]) !== 0);
  const first = landAt(l, { day: Math.floor(from), ms: 0 } as Instant), at = turns.map((t) => ({ t, was: landAt(l, addMs(t, -1)), now: landAt(l, t) }));
  const most = Math.max(first, ...at.flatMap((p) => [p.was, p.now])), x = (t: number) => Math.round(Math.max(0, Math.min(1, (t - from) / (to - from))) * w * 10) / 10;
  const y = (a: number) => Math.round((h - 1 - (a / most) * (h - 2)) * 10) / 10;
  let d = '';
  if (most > 0) {
    d = `M0 ${y(first)}`;
    for (const p of at) { const was = y(p.was), now = y(p.now), X = x(day(p.t)); d += `L${X} ${was}${now === was ? '' : `L${X} ${now}`}`; }
    d += `H${w}`;
  }
  let mine = paths.get(l);
  if (!mine) paths.set(l, (mine = new Map()));
  mine.set(size, { key, d });
  return d;
}
