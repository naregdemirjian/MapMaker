// Looks of one's own, with names (D7004): made once, worn by as many things as wanted. A look is a row `look:<id>` of
// the `meta` table (its name, its kind, its value). What wears one keeps its whole values as ever and beside them a mark
// of whose they are (`wears`): the drawing, films and older versions see nothing new. A look changed is carried to all
// that wear it setting by setting, in the same undo step: what one of them was given by hand stays there.
// Every kind of look (a border change's now; a country's, a city's, a strike's later) is one `LookKind`, described in
// one small place: where such things are, how their values are read and written, and what their settings are.
import type { Tx, World } from '../world-model/world.ts';
import { newId } from '../world-model/world.ts';
import { run, type CommandResult } from './commands.ts';

/** A thing that can wear a look: `on` which kind of thing (an event, a shot, the whole project), and which. */
export interface Wearer { on: string; id: string }
export type Settings = Record<string, unknown>;

export interface LookKind<V = unknown> {
  id: string;
  /** Read from a file: null where it is no such look. */
  clean(v: unknown): V | null;
  /** Each setting worked out, by name; `undefined`: the look says nothing of it, and what wears it has its own way. */
  settings(v: V): Settings;
  /** A value with some of its settings other. */
  over(v: V, some: Settings): V;
  /** Everything that bears a mark, and whose. */
  marked(w: World): Array<{ at: Wearer; look: string }>;
  /** A thing's own values (null: none of its own, or no such thing). */
  read(w: World, at: Wearer): V | null;
  /** A thing given values and a mark, or (null) nothing of its own again. */
  write(tx: Tx, at: Wearer, v: V | null, look: string | null): void;
  /** What it is called, in the words of a message. */
  nameOf(w: World, at: Wearer): string;
}

/** A look with a name. `used`: the last one made or given has the greatest. */
export interface NamedLook<V = unknown> { id: string; name: string; kind: string; value: V; used: number }

const PREFIX = 'look:', key = (id: string) => PREFIX + id;
const kinds = new Map<string, LookKind>();
/** Makes a kind of look known. */
export function lookKind<V>(k: LookKind<V>): LookKind<V> { kinds.set(k.id, k as LookKind); return k; }

const read = new WeakMap<World, { revision: number; all: Map<string, NamedLook> }>();
function looks(w: World): Map<string, NamedLook> {
  const revision = w.tableRevision('meta');
  let kept = read.get(w);
  if (kept?.revision !== revision) {
    const all = new Map<string, NamedLook>();
    for (const r of w.all('meta')) {
      if (!r.key.startsWith(PREFIX)) continue;
      try {
        const o = JSON.parse(r.value) as Partial<NamedLook>, id = r.key.slice(PREFIX.length), value = kinds.get(o.kind ?? '')?.clean(o.value);
        if (value && typeof o.name === 'string') all.set(id, { id, name: o.name, kind: o.kind!, value, used: Number(o.used) || 0 });
      } catch { /* a row that cannot be read is no look */ }
    }
    read.set(w, (kept = { revision, all }));
  }
  return kept.all;
}
/** The looks of a kind, by name. */
export const looksOf = <V>(w: World, kind: LookKind<V>): Array<NamedLook<V>> => ([...looks(w).values()].filter((l) => l.kind === kind.id) as Array<NamedLook<V>>).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
/** One look (undefined: no longer there). */
export const lookNamed = <V = unknown>(w: World, id: string | null | undefined): NamedLook<V> | undefined => (id ? (looks(w).get(id) as NamedLook<V> | undefined) : undefined);

const worn = new WeakMap<World, { sig: string; by: Map<string, Wearer[]> }>();
/** The things that wear a look. */
export function wearersOf(w: World, id: string): Wearer[] {
  const sig = `${w.revision}`;
  let kept = worn.get(w);
  if (kept?.sig !== sig) {
    const by = new Map<string, Wearer[]>();
    for (const k of kinds.values()) for (const { at, look } of k.marked(w)) (by.get(look) ?? by.set(look, []).get(look)!).push(at);
    worn.set(w, (kept = { sig, by }));
  }
  return kept.by.get(id) ?? [];
}

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
/** What a thing has otherwise than the look says. */
export function ownOver<V>(k: LookKind<V>, look: V, has: V): Settings {
  const a = k.settings(look), b = k.settings(has), out: Settings = {};
  for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) if (!same(a[n], b[n])) out[n] = b[n];
  return out;
}
/** Whether what wears a look has a setting of its own over it (what the look says nothing of is none). */
export function ownWay<V>(k: LookKind<V>, look: V, has: V): boolean { const a = k.settings(look); return Object.keys(ownOver(k, look, has)).some((n) => a[n] !== undefined); }
/** A look put on a thing whole: what the look says nothing of stays as the thing has it. */
export function putOn<V>(k: LookKind<V>, look: V, has: V | null): V {
  if (!has) return look;
  const a = k.settings(look), keep = Object.fromEntries(Object.entries(k.settings(has)).filter(([n, v]) => a[n] === undefined && v !== undefined));
  return Object.keys(keep).length ? k.over(look, keep) : look;
}

const kindOf = (l: NamedLook): LookKind => kinds.get(l.kind)!;
function named(w: World, id: string): NamedLook { const l = lookNamed(w, id); if (!l) throw new Error('That look is no longer there.'); return l; }
function keep(tx: Tx, l: NamedLook): void {
  const { id, ...rest } = l, value = JSON.stringify(rest), had = tx.world.get('meta', key(id));
  if (!had) tx.insert('meta', { key: key(id), value }); else if (had.value !== value) tx.update('meta', { key: key(id), value });
}
const nextUse = (w: World) => [...looks(w).values()].reduce((m, l) => Math.max(m, l.used), 0) + 1;
/** A name as kept, no other look of the kind having it. */
function goodName(w: World, kind: string, name: string, but?: string): string {
  const n = name.replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!n) throw new Error('Give the look a name.');
  if ([...looks(w).values()].some((l) => l.id !== but && l.kind === kind && l.name.toLowerCase() === n.toLowerCase())) throw new Error(`There is already a look called "${n}".`);
  return n;
}

/** A new look; `wearer` (what it was designed on) wears it at once. Its id. */
export function makeLook<V>(world: World, k: LookKind<V>, name: string, value: V, wearer?: Wearer): CommandResult<string> {
  const n = goodName(world, k.id, name), id = newId('lk'), clean = k.clean(value);
  if (!clean) throw new Error('That is not a look.');
  return run(world, `New look "${n}"`, (tx) => {
    keep(tx, { id, name: n, kind: k.id, value: clean, used: nextUse(world) });
    if (wearer) k.write(tx, wearer, putOn(k, clean, k.read(world, wearer)), id);
    return id;
  });
}

/** A look given to things: they wear it whole. */
export function wearLook(world: World, id: string, to: Wearer[]): CommandResult {
  const l = named(world, id), k = kindOf(l);
  if (!to.length) throw new Error('Choose something to give the look to.');
  return run(world, `${to.length === 1 ? k.nameOf(world, to[0]) : `${to.length} things`} in the look "${l.name}"`, (tx) => {
    keep(tx, { ...l, used: nextUse(world) });
    for (const at of to) k.write(tx, at, putOn(k, l.value, k.read(world, at)), id);
  });
}

/** A look changed, and all that wear it with it. `on`: the thing it was changed on takes these settings whatever it had of its own (`all`: every one). */
export function changeNamedLook<V>(world: World, id: string, value: V, on?: { at: Wearer; settings: string[] | 'all' }): CommandResult {
  const l = named(world, id), k = kindOf(l), next = k.clean(value);
  if (!next) throw new Error('That is not a look.');
  const all = wearersOf(world, id);
  return run(world, `Look "${l.name}" changed${all.length > 1 ? `, on all ${all.length} that wear it` : ''}`, (tx) => {
    keep(tx, { ...l, value: next });
    for (const at of all) {
      const has = k.read(world, at);
      if (!has) continue;
      const own = ownOver(k, l.value, has), here = on && on.at.on === at.on && on.at.id === at.id;
      if (here) for (const n of on.settings === 'all' ? Object.keys(k.settings(next)).filter((x) => k.settings(next)[x] !== undefined) : on.settings) delete own[n];
      k.write(tx, at, Object.keys(own).length ? k.over(next, own) : next, id);
    }
  });
}

export function renameLook(world: World, id: string, name: string): CommandResult {
  const l = named(world, id), n = goodName(world, l.kind, name, id);
  return run(world, `Look "${l.name}" renamed "${n}"`, (tx) => keep(tx, { ...l, name: n }));
}

/** A copy of a look, worn by nothing yet: "Slow advance 2". Its id. */
export function copyNamedLook(world: World, id: string): CommandResult<string> {
  const l = named(world, id), names = new Set(looksOf(world, kindOf(l)).map((x) => x.name.toLowerCase())), stem = l.name.replace(/ \d+$/, '').slice(0, 56), to = newId('lk');
  let n = 2;
  while (names.has(`${stem} ${n}`.toLowerCase())) n++;
  return run(world, `Copy of the look "${l.name}"`, (tx) => { keep(tx, { ...l, id: to, name: `${stem} ${n}`, used: nextUse(world) }); return to; });
}

/** A look deleted: what wore it keeps what it has, as its own. How many those are. */
export function deleteNamedLook(world: World, id: string): CommandResult<number> {
  const l = named(world, id), k = kindOf(l), all = wearersOf(world, id);
  return run(world, `Look "${l.name}" deleted`, (tx) => {
    for (const at of all) { const has = k.read(world, at); if (has) k.write(tx, at, has, null); }
    tx.remove('meta', key(id));
    return all.length;
  });
}

/** A look taken off a thing, which has none of its own then. */
export function takeLookOff(world: World, id: string, at: Wearer): CommandResult {
  const l = named(world, id), k = kindOf(l);
  return run(world, `The look "${l.name}" taken off ${k.nameOf(world, at)}`, (tx) => k.write(tx, at, null, null));
}
