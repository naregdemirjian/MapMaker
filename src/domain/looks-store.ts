// Looks of one's own, with names (D7004): made once, worn by as many things as wanted. A look is a row `look:<id>` of
// the `meta` table (its name, its kind, its value). What wears one keeps its whole values as ever and beside them a mark
// of whose they are (`wears`): the drawing, films and older versions see nothing new. A look changed is carried to all
// that wear it setting by setting, in the same undo step: what one of them was given by hand stays there.
// Every kind of look (a border change's; D7006 a country's, a city's …; a strike's later) is one `LookKind`, described
// in one small place: where such things are, how their values are read and written, and what their settings are. A kind
// whose looks have parts (`parts`) is worn part by part: each is a mark of its own (`Wearer.part`).
import type { Tx, World } from '../world-model/world.ts';
import { newId } from '../world-model/world.ts';
import { run, type CommandResult } from './commands.ts';

/** A thing that can wear a look: `on` which kind of thing (an event, a shot, the whole project), and which. `part`: the part it wears it in (none said: every one the look holds); `layer`: the layer whose looks it has where it has none. */
export interface Wearer { on: string; id: string; part?: string; layer?: string }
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
  /** A thing given values and a mark, or (null) nothing of its own again. `quiet`: the values are what it shows already. */
  write(tx: Tx, at: Wearer, v: V | null, look: string | null, quiet?: boolean): void;
  /** (D7007) Many written at once, where one by one would be slow. Whatever is read of them is read before. */
  writeAll?(tx: Tx, list: Array<{ at: Wearer; v: V | null; look: string | null }>): void;
  /** What it is called, in the words of a message; and several of them ("events"). */
  nameOf(w: World, at: Wearer): string;
  words(n: number): string;
  /** (D7006) The parts a look holds; the look of one of them alone; those a thing can wear. */
  parts?(v: V): string[];
  only?(v: V, part: string): V;
  takes?(w: World, at: Wearer): string[];
  /** A setting that is replaced together with others: how the names of those begin (null: by itself). */
  apart?(n: string): string | null;
  /** Looks kept another way by an older version, and one of them taken over. */
  saved?(w: World): Array<NamedLook<V>>;
  forget?(tx: Tx, id: string): void;
}

/** A look with a name. `used`: the last one made or given has the greatest. (D7009) `group`: the group it is in; `note`: the user's words on it. */
export interface NamedLook<V = unknown> { id: string; name: string; kind: string; value: V; used: number; group?: string; note?: string }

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
        if (value && typeof o.name === 'string') all.set(id, { id, name: o.name, kind: o.kind!, value, used: Number(o.used) || 0, ...(typeof o.group === 'string' && o.group ? { group: o.group } : {}), ...(typeof o.note === 'string' && o.note ? { note: o.note } : {}) });
      } catch { /* a row that cannot be read is no look */ }
    }
    for (const k of kinds.values()) for (const l of k.saved?.(w) ?? []) if (!all.has(l.id)) all.set(l.id, l);
    read.set(w, (kept = { revision, all }));
  }
  return kept.all;
}
/** The looks of a kind, by name. */
export const looksOf = <V>(w: World, kind: LookKind<V>): Array<NamedLook<V>> => ([...looks(w).values()].filter((l) => l.kind === kind.id) as Array<NamedLook<V>>).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
/** One look (undefined: no longer there). */
export const lookNamed = <V = unknown>(w: World, id: string | null | undefined): NamedLook<V> | undefined => (id ? (looks(w).get(id) as NamedLook<V> | undefined) : undefined);

const worn = new WeakMap<World, { sig: string; by: Map<string, Wearer[]>; things: Map<string, Wearer[]> }>();
/** The things that wear a look, each once. */
export function wearersOf(w: World, id: string): Wearer[] {
  const marks = marksFor(w, id), { things } = worn.get(w)!;
  let of = things.get(id);
  if (!of) { const seen = new Set<string>(); things.set(id, (of = marks.flatMap((m) => { const k = `${m.on}|${m.id}`; return seen.has(k) ? [] : [seen.add(k) && (m.part ? { on: m.on, id: m.id } : m)]; }))); }
  return of;
}
/** Every mark of a look: a thing as often as it wears it in parts. */
export function marksFor(w: World, id: string): Wearer[] {
  const sig = `${w.revision}`;
  let kept = worn.get(w);
  if (kept?.sig !== sig) {
    const by = new Map<string, Wearer[]>();
    for (const k of kinds.values()) for (const { at, look } of k.marked(w)) (by.get(look) ?? by.set(look, []).get(look)!).push(at);
    worn.set(w, (kept = { sig, by, things: new Map() }));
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
  const a = k.settings(look), whole = (n: string) => { const g = k.apart?.(n); return !!g && Object.keys(a).some((x) => x.startsWith(g) && k.apart!(x) === g); };
  const keep = Object.fromEntries(Object.entries(k.settings(has)).filter(([n, v]) => a[n] === undefined && v !== undefined && !whole(n)));
  return Object.keys(keep).length ? k.over(look, keep) : look;
}

const kindOf = (l: NamedLook): LookKind => kinds.get(l.kind)!;
function named(w: World, id: string): NamedLook { const l = lookNamed(w, id); if (!l) throw new Error('That look is no longer there.'); return l; }
function keep(tx: Tx, l: NamedLook): void {
  const { id, ...rest } = l, value = JSON.stringify(rest), had = tx.world.get('meta', key(id));
  if (!had) kinds.get(l.kind)?.forget?.(tx, id);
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

/** (D7009) The looks that are in groups, and which. */
export const looksInGroups = (w: World): Array<[string, string]> => [...looks(w).values()].filter((l) => l.group).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })).map((l) => [l.id, l.group!]);
/** A look put in a group ('' in none) or given a note, inside another change. */
export function keepLookIn(tx: Tx, id: string, to: { group?: string; note?: string }): void {
  const l = lookNamed(tx.world, id);
  if (!l) return;
  const { group, note, ...rest } = { ...l, ...to };
  if ((group ?? '') !== (l.group ?? '') || (note ?? '') !== (l.note ?? '')) keep(tx, { ...rest, ...(group ? { group } : {}), ...(note ? { note } : {}) });
}
/** The user's words on a look. */
export function setLookNote(world: World, id: string, note: string): CommandResult {
  const l = named(world, id);
  return run(world, `Note on the look "${l.name}"`, (tx) => keepLookIn(tx, id, { note }));
}

/** Values and marks written: all read first where the kind writes them at once. */
function writeEach(tx: Tx, k: LookKind, at: Wearer[], of: (at: Wearer) => { v: unknown; look: string | null } | null): void {
  const list = (some: Wearer[]) => some.flatMap((x) => { const o = of(x); return o ? [{ at: x, ...o }] : []; });
  if (k.writeAll) k.writeAll(tx, list(at)); else for (const x of at) for (const o of list([x])) k.write(tx, x, o.v, o.look);
}
/** Each part of a look a thing is to wear, as a wearer of its own (a look without parts: the thing itself). */
function byPart(w: World, k: LookKind, v: unknown, at: Wearer): Wearer[] {
  if (!k.parts) return [at];
  const has = k.takes!(w, at);
  return k.parts(v).filter((p) => has.includes(p) && (!at.part || at.part === p)).map((part) => ({ ...at, part }));
}
const cut = (k: LookKind, v: unknown, at: Wearer): unknown => (at.part ? k.only!(v, at.part) : v);

/** A new look; `wearer` (what it was designed on) wears it at once, and looks as before. Its id. */
export function makeLook<V>(world: World, k: LookKind<V>, name: string, value: V, wearer?: Wearer): CommandResult<string> {
  const n = goodName(world, k.id, name), id = newId('lk'), clean = k.clean(value);
  if (!clean) throw new Error('That is not a look.');
  return run(world, `New look "${n}"`, (tx) => {
    keep(tx, { id, name: n, kind: k.id, value: clean, used: nextUse(world) });
    if (wearer) for (const at of byPart(world, k as LookKind, clean, wearer)) k.write(tx, at, putOn(k, cut(k as LookKind, clean, at) as V, k.read(world, at)), id, true);
    return id;
  });
}

/** A look given to things: they wear it whole. */
export function wearLook(world: World, id: string, to: Wearer[]): CommandResult {
  const l = named(world, id), k = kindOf(l);
  if (!to.length) throw new Error('Choose something to give the look to.');
  const parts = to.flatMap((at) => byPart(world, k, l.value, at));
  if (!parts.length) throw new Error(`The look "${l.name}" is for ${k.words(2)}.`);
  return run(world, `${to.length === 1 ? k.nameOf(world, to[0]) : `${to.length} ${k.words(to.length)}`} in the look "${l.name}"`, (tx) => {
    keep(tx, { ...l, used: nextUse(world) });
    writeEach(tx, k, parts, (at) => ({ v: putOn(k, cut(k, l.value, at), k.read(world, at)), look: id }));
  });
}

/** A look changed, and all that wear it with it. `on`: the thing it was changed on takes these settings whatever it had of its own (`all`: every one). */
export function changeNamedLook<V>(world: World, id: string, value: V, on?: { at: Wearer; settings: string[] | 'all' }): CommandResult {
  const l = named(world, id), k = kindOf(l), next = k.clean(value);
  if (!next) throw new Error('That is not a look.');
  const all = wearersOf(world, id), marks = [...marksFor(world, id)], held = k.parts?.(l.value) ?? [], holds = k.parts?.(next) ?? [], more = holds.filter((p) => !held.includes(p));
  return run(world, `Look "${l.name}" changed${all.length > 1 ? `, on all ${all.length} that wear it` : ''}`, (tx) => {
    keep(tx, { ...l, value: next });
    // (A part the look holds from now on: worn by those that wore it whole.)
    if (more.length) for (const at of all) { const wears = marks.filter((m) => m.on === at.on && m.id === at.id).map((m) => m.part), can = k.takes!(world, at); if (held.every((p) => !can.includes(p) || wears.includes(p))) for (const x of byPart(world, k, next, at)) if (more.includes(x.part!)) k.write(tx, x, putOn(k, cut(k, next, x), k.read(world, x)), id); }
    writeEach(tx, k, marks, (at) => {
      const has = k.read(world, at);
      if (!has) return null;
      // (A part it holds no more: what wore it there keeps what it has.)
      if (at.part && !holds.includes(at.part)) return { v: has, look: null };
      const own = ownOver(k, cut(k, l.value, at), has), here = on && on.at.on === at.on && on.at.id === at.id, to = cut(k, next, at);
      if (here) for (const n of on.settings === 'all' ? Object.keys(k.settings(next)).filter((x) => k.settings(next)[x] !== undefined) : on.settings) delete own[n];
      return { v: Object.keys(own).length ? k.over(to, own) : to, look: id };
    });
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
    writeEach(tx, k, [...marksFor(world, id)], (at) => { const has = k.read(world, at); return has ? { v: has, look: null } : null; });
    tx.remove('meta', key(id));
    k.forget?.(tx, id);
    return all.length;
  });
}

/** A look taken off things (one part of them, or all they wear it in), which have none of their own there then. */
export function takeLookOff(world: World, id: string, at: Wearer | Wearer[]): CommandResult {
  const l = named(world, id), k = kindOf(l), of = Array.isArray(at) ? at : [at], marks = marksFor(world, id);
  const from = k.parts ? marks.filter((m) => of.some((x) => x.on === m.on && x.id === m.id && (!x.part || x.part === m.part))).map((m) => ({ ...m, layer: of[0]?.layer })) : of;
  return run(world, `The look "${l.name}" taken off ${of.length === 1 ? k.nameOf(world, of[0]) : `${of.length} ${k.words(of.length)}`}`, (tx) => writeEach(tx, k, from, () => ({ v: null, look: null })));
}
