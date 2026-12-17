// Names from your lists (D412). A list of names is the user's own: one name to a line, kept in the project's library
// (and so in a pack). Many things are named from it in one step: each takes a name no other thing on the map
// carries; the biggest thing takes the first name, or the names go by lot. Nothing is named by the app itself: when a
// list runs out the rest stay without a name, unless the user asks for more "like these", and then new names are
// put together from the parts of the user's own (the words of names of several words; the letters of single words).
import type { World } from '../world-model/world.ts';
import { newId } from '../world-model/world.ts';
import { run, type CommandResult } from './commands.ts';
import { flatOf, eachThing, layerFor, ownProps, type Thing } from './flat.ts';
import { thingsByIds } from './flat-stamps.ts';
import { changePacked, isPackedId } from './flat-chunks.ts';
import { lineLength, pointInRing, ringArea } from './flat-things.ts';
import { nameKind, sizeForMap } from './flat-kinds.ts';

export const NAMES_BLOCK = 'names';
/** The most names a list holds. */
export const NAMES_MOST = 20_000;
export interface NameList { id: string; name: string; names: string[] }

const clean = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, 200);
/** The names in a text, one to a line, each once (the first spelling wins). */
export function namesFromText(text: string): string[] {
  const out: string[] = [], seen = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    const n = clean(line), k = n.toLowerCase();
    if (!n || seen.has(k)) continue;
    seen.add(k); out.push(n);
    if (out.length >= NAMES_MOST) break;
  }
  return out;
}
/** The lists of names kept in the project, oldest first. */
export function nameLists(world: World): NameList[] {
  const out: NameList[] = [];
  for (const row of [...world.rows('flat_kind')].sort((a, b) => a.created_seq - b.created_seq)) {
    if (row.block !== NAMES_BLOCK || row.gone) continue;
    try { const p = JSON.parse(row.props); if (Array.isArray(p?.names)) out.push({ id: row.kind_id, name: row.name, names: namesFromText(p.names.filter((x: unknown) => typeof x === 'string').join('\n')) }); } catch { /* a row that cannot be read is left out */ }
  }
  return out;
}
/** Keep a list of names in the library; a list of the same name is written over. Gives its id. */
export function saveNameList(world: World, name: string, names: readonly string[]): CommandResult<string> {
  const n = clean(name).slice(0, 60), list = namesFromText(names.join('\n'));
  if (!n) throw new Error('A list needs a name.');
  if (!list.length) throw new Error('The list has no names yet: write one to a line.');
  return run(world, `Save the list of names ${n}`, (tx) => {
    const was = tx.world.rows('flat_kind').find((x) => x.block === NAMES_BLOCK && !x.gone && x.name.toLowerCase() === n.toLowerCase());
    const props = JSON.stringify({ names: list });
    if (was) { tx.update('flat_kind', { ...was, props }); return was.kind_id; }
    let id = n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'names';
    for (let k = 2; tx.world.get('flat_kind', `${NAMES_BLOCK}:${id}`); k++) id = `${id.replace(/-\d+$/, '')}-${k}`;
    tx.insert('flat_kind', { id: `${NAMES_BLOCK}:${id}`, block: NAMES_BLOCK, kind_id: id, name: n, props, gone: 0, into_id: '', created_seq: tx.world.rows('flat_kind').reduce((m, x) => Math.max(m, x.created_seq), 0) + 1 });
    return id;
  });
}
export function deleteNameList(world: World, id: string): CommandResult<void> {
  const row = world.get('flat_kind', `${NAMES_BLOCK}:${id}`);
  if (!row) throw new Error('That list is no longer there.');
  return run(world, `Delete the list of names ${row.name}`, (tx) => { tx.remove('flat_kind', row.id); });
}

function mulberry(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shuffle<T>(a: T[], rnd: () => number): T[] { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const once = (a: string[]) => { const seen = new Set<string>(); return a.filter((x) => { const k = x.toLowerCase(); if (!x || seen.has(k)) return false; seen.add(k); return true; }); };

/**
 * More names like the user's own, none of them among the samples or the names taken. Names of several words are
 * taken apart and put together anew ("Mill Lane" and "Church Street" give "Mill Street"): the part that repeats
 * (Street, Lane; or Rue, Avenue, at the front) is found by counting. Names of one word give new words from their own
 * runs of letters, no shorter or longer than the samples. Fewer come back than asked when the samples allow no more.
 */
export function moreLike(samples: readonly string[], count: number, taken: ReadonlySet<string>, seed = 1): string[] {
  const rnd = mulberry(seed * 2654435761 + 17), has = new Set(taken);
  const list = namesFromText(samples.join('\n'));
  for (const s of list) has.add(s.toLowerCase());
  if (count <= 0 || list.length < 2) return [];
  const words = list.map((s) => s.split(' ')), several = words.filter((w) => w.length > 1);
  if (several.length >= 2 && several.length * 2 >= words.length) {
    const firsts = new Set(several.map((w) => w[0].toLowerCase())), lasts = new Set(several.map((w) => w[w.length - 1].toLowerCase()));
    const atEnd = lasts.size <= firsts.size;
    const own = once(several.map((w) => (atEnd ? w.slice(0, -1) : w.slice(1)).join(' '))), type = once(several.map((w) => (atEnd ? w[w.length - 1] : w[0])));
    const all: string[] = [];
    for (const o of own) for (const t of type) { const n = atEnd ? `${o} ${t}` : `${t} ${o}`; if (!has.has(n.toLowerCase())) all.push(n); }
    return shuffle(all, rnd).slice(0, count);
  }
  // Single words: which letter follows which two, counted in the samples.
  const single = list.filter((s) => !s.includes(' ')).map((s) => s.toLowerCase());
  if (single.length < 2) return [];
  const next = new Map<string, string[]>();
  let short = Infinity, long = 0;
  for (const s of single) {
    short = Math.min(short, s.length); long = Math.max(long, s.length);
    const t = `^^${s}$`;
    for (let i = 2; i < t.length; i++) { const k = t.slice(i - 2, i); let a = next.get(k); if (!a) next.set(k, (a = [])); a.push(t[i]); }
  }
  const out: string[] = [];
  for (let tries = 0; tries < count * 300 + 300 && out.length < count; tries++) {
    let s = '^^';
    for (;;) { const a = next.get(s.slice(-2)); if (!a) break; const c = a[Math.floor(rnd() * a.length)]; if (c === '$' || s.length > long + 2) break; s += c; }
    const n = s.slice(2);
    if (n.length < short || n.length > long || has.has(n)) continue;
    has.add(n);
    out.push(n[0].toUpperCase() + n.slice(1));
  }
  return out;
}

export interface NamingOptions {
  /** The names go by lot, not in the list's order. */
  lot?: boolean;
  /** When the list runs out: more like its names. */
  more?: boolean;
  /** Things that have a name are named anew. */
  again?: boolean;
  /** The kind of name to put on the map at each area, lake and building named (lines carry their names themselves). */
  show?: string;
  seed?: number;
}
/** Up to `count` names from a list that none on the map carries (`taken`, in small letters). */
export function namesFor(list: readonly string[], count: number, taken: ReadonlySet<string>, o: NamingOptions = {}): string[] {
  const free = namesFromText(list.join('\n')).filter((n) => !taken.has(n.toLowerCase()));
  if (o.lot) shuffle(free, mulberry((o.seed ?? 1) * 7919 + 5));
  const out = free.slice(0, Math.max(0, count));
  if (out.length < count && o.more) {
    const has = new Set(taken);
    for (const n of out) has.add(n.toLowerCase());
    out.push(...moreLike(list, count - out.length, has, o.seed ?? 1));
  }
  return out;
}
const useCache = new WeakMap<World, { rev: string; by: Map<string, number> }>();
/** How many things on a map carry each name (in small letters): read once per change. */
function nameCounts(world: World, spaceId: string): Map<string, number> {
  const rev = `${spaceId}/${world.tableRevision('flat_thing')}/${world.tableRevision('flat_chunk')}`, c = useCache.get(world);
  if (c && c.rev === rev) return c.by;
  const by = new Map<string, number>();
  eachThing(world, spaceId, (t) => { if (t.name) { const k = t.name.toLowerCase(); by.set(k, (by.get(k) ?? 0) + 1); } });
  useCache.set(world, { rev, by });
  return by;
}
/** The names carried on a map, in small letters; those of the things in `but` not counted. */
export function namesInUse(world: World, spaceId: string, but?: readonly Thing[]): Set<string> {
  const by = nameCounts(world, spaceId), less = new Map<string, number>();
  for (const t of but ?? []) if (t.name) { const k = t.name.toLowerCase(); less.set(k, (less.get(k) ?? 0) + 1); }
  const out = new Set<string>();
  for (const [k, n] of by) if (n > (less.get(k) ?? 0)) out.add(k);
  return out;
}
const closed = (t: Thing) => t.kind === 'area' || t.kind === 'lake' || t.kind === 'building';
/** How big a thing is, to say which comes first: a line by its length, an outline by its way round. */
const weight = (t: Thing) => (closed(t) && t.geom.length >= 6 ? Math.sqrt(Math.abs(ringArea(t.geom))) * 4 : t.geom.length >= 4 ? lineLength(t.geom) : 0);
/** A place inside an outline for its name: its middle, or where its widest row at that height has its middle. */
export function insideOf(ring: readonly number[]): [number, number] {
  let x = 0, y = 0, a = 0;
  const n = ring.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, c = ring[i * 2] * ring[j * 2 + 1] - ring[j * 2] * ring[i * 2 + 1];
    a += c; x += (ring[i * 2] + ring[j * 2]) * c; y += (ring[i * 2 + 1] + ring[j * 2 + 1]) * c;
  }
  if (Math.abs(a) < 1e-9) return [ring[0], ring[1]];
  x /= 3 * a; y /= 3 * a;
  if (pointInRing(ring as number[], x, y)) return [x, y];
  const xs: number[] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, y0 = ring[i * 2 + 1], y1 = ring[j * 2 + 1];
    if ((y0 > y) !== (y1 > y)) xs.push(ring[i * 2] + ((y - y0) / (y1 - y0)) * (ring[j * 2] - ring[i * 2]));
  }
  xs.sort((p, q) => p - q);
  let best: [number, number] = [ring[0], ring[1]], wide = 0;
  for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > wide) { wide = xs[i + 1] - xs[i]; best = [(xs[i] + xs[i + 1]) / 2, y]; }
  return best;
}
export interface Named { named: number; left: number; shown: number }
/**
 * Name many things from a list in one step. Names (the texts on the map), pictures and locked things are left; so
 * are things that have a name, unless `again`. No name is given twice, and none that another thing on the map
 * carries. `left` says how many stayed without a name because the list ran out.
 */
export function nameThings(world: World, spaceId: string, ids: readonly string[], list: readonly string[], o: NamingOptions = {}): CommandResult<Named> {
  const f = flatOf(world.get('map_space', spaceId));
  if (!f) throw new Error('That is not a flat map.');
  const things = thingsByIds(world, ids).filter((t): t is Thing => !!t && t.kind !== 'name' && t.kind !== 'picture' && t.props.locked !== true && (o.again || !t.name));
  if (!things.length) throw new Error(ids.length ? 'Nothing chosen can be named: what has a name stays as it is (tick "Also those with a name" to name it anew), and what is locked stays.' : 'Choose what to name first.');
  things.sort((a, b) => weight(b) - weight(a) || a.seq - b.seq);
  const names = namesFor(list, things.length, namesInUse(world, spaceId, things), o);
  if (!names.length) throw new Error('Every name of the list is on the map already.');
  const k = o.show ? nameKind(o.show) : null, size = k ? sizeForMap(k.size, Math.max(f.width, f.height)) : 0;
  return run(world, `Name ${names.length === 1 ? `the ${things[0].kind}` : `${names.length.toLocaleString('en')} things`} from a list`, (tx) => {
    const packed = new Map<string, Partial<Pick<Thing, 'name' | 'props'>>>();
    let shown = 0, seq = tx.world.nextSeq('flat_thing');
    names.forEach((name, i) => {
      const t = things[i];
      if (isPackedId(t.id)) packed.set(t.id, { name, props: ownProps(t.props) });
      else { const row = tx.world.get('flat_thing', t.id); if (row) tx.update('flat_thing', { ...row, name, props: JSON.stringify(ownProps(t.props)) }); }
      if (k && closed(t) && t.geom.length >= 6) {
        const [x, y] = insideOf(t.geom);
        tx.insert('flat_thing', { id: newId('ft'), space_id: spaceId, layer: layerFor(f, 'name'), kind: 'name', name, props: JSON.stringify({ nk: k.id, size }), geom: JSON.stringify([Math.round(x * 100) / 100, Math.round(y * 100) / 100]), created_seq: seq++ });
        shown++;
      }
    });
    if (packed.size) changePacked(tx, packed);
    return { named: names.length, left: things.length - names.length, shown };
  });
}
