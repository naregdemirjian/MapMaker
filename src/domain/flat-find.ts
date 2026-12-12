// Find (D411): the user asks by rule, the app finds what answers: of a kind, bigger or smaller than, taller than,
// built before, on ground higher or steeper than, inside an area, within so many metres of a kind, made by a fill
// or by hand, locked, named. All the rules given must hold. What is found is then chosen, and everything that can
// be done to many chosen things can be done to it. A question can be kept on its map under a name; its count is
// worked out afresh whenever it is looked at. The app asks no question of its own.
import type { World } from '../world-model/world.ts';
import { newId } from '../world-model/world.ts';
import { run, type CommandResult } from './commands.ts';
import { flatOf, eachThing, shownThing, type FlatKind, type Thing } from './flat.ts';
import { kindOfThing, heightOf } from './flat-kinds.ts';
import { heightsOf, heightAt } from './flat-ground.ts';
import { lineLength, pointInRing, ringArea, segDist } from './flat-things.ts';

export interface Question {
  /** Which things: any, or one sort. */
  what: 'any' | FlatKind;
  /** Of this kind (buildings, lines, areas). */
  kind?: string;
  /** Its size: the area of a building, an area or a lake (m²), the length of a line or a river (m). */
  sizeMin?: number; sizeMax?: number;
  /** How high it stands (buildings), m. */
  highMin?: number; highMax?: number;
  /** Built before this year; built in this year or after. */
  builtBefore?: number; builtFrom?: number;
  /** The ground at its middle: its height (m), and steeper than so many per cent. */
  groundMin?: number; groundMax?: number; steeper?: number;
  /** Its middle inside one of these outlines. */
  inside?: number[][];
  /** Within so many metres of a thing of this sort (and kind). */
  near?: { what: FlatKind; kind?: string; within: number };
  /** Drawn by hand (`hand`), made by a fill (`fill`), or by the fill with this id. */
  made?: string;
  locked?: boolean;
  /** Its name holds this (any case). */
  name?: string;
}
export const FIND_WHAT: Array<{ id: Question['what']; name: string; size: 'area' | 'length' | null }> = [
  { id: 'any', name: 'Anything', size: null }, { id: 'building', name: 'Buildings', size: 'area' }, { id: 'road', name: 'Lines', size: 'length' },
  { id: 'area', name: 'Areas of land', size: 'area' }, { id: 'river', name: 'Rivers', size: 'length' }, { id: 'lake', name: 'Lakes', size: 'area' },
  { id: 'symbol', name: 'Symbols', size: null }, { id: 'name', name: 'Names', size: null },
];
const SORTS = new Set<string>(FIND_WHAT.map((w) => w.id));
const KINDED = new Set<string>(['building', 'road', 'area']);
/** Whether a sort of thing has kinds to ask for. */
export const hasKinds = (what: string) => KINDED.has(what);

/** A question as kept: checked, nothing in it that is not a rule. */
export function questionFrom(json: unknown): Question {
  const j = (json && typeof json === 'object' && !Array.isArray(json) ? json : {}) as Record<string, unknown>;
  const q: Question = { what: typeof j.what === 'string' && SORTS.has(j.what) ? (j.what as Question['what']) : 'any' };
  const id = (v: unknown) => (typeof v === 'string' && /^[\w-]{1,60}$/.test(v) ? v : undefined);
  const num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : undefined);
  const put = <K extends keyof Question>(k: K, v: Question[K] | undefined) => { if (v !== undefined) q[k] = v; };
  if (hasKinds(q.what)) put('kind', id(j.kind));
  put('sizeMin', num(j.sizeMin, 0, 1e12)); put('sizeMax', num(j.sizeMax, 0, 1e12));
  put('highMin', num(j.highMin, 0, 1e5)); put('highMax', num(j.highMax, 0, 1e5));
  put('builtBefore', num(j.builtBefore, -1e9, 1e9)); put('builtFrom', num(j.builtFrom, -1e9, 1e9));
  put('groundMin', num(j.groundMin, -1e5, 1e5)); put('groundMax', num(j.groundMax, -1e5, 1e5)); put('steeper', num(j.steeper, 0, 1e4));
  if (Array.isArray(j.inside)) { const rings = j.inside.filter((r): r is number[] => Array.isArray(r) && r.length >= 6 && r.length % 2 === 0 && r.every((v) => typeof v === 'number' && Number.isFinite(v))).slice(0, 200); if (rings.length) q.inside = rings.map((r) => r.slice()); }
  const n = j.near as Record<string, unknown> | undefined;
  if (n && typeof n === 'object' && typeof n.what === 'string' && SORTS.has(n.what) && n.what !== 'any') { const within = num(n.within, 0, 1e6); if (within !== undefined) q.near = { what: n.what as FlatKind, within, ...(hasKinds(n.what) && id(n.kind) ? { kind: id(n.kind) } : {}) }; }
  put('made', id(j.made));
  if (typeof j.locked === 'boolean') q.locked = j.locked;
  if (typeof j.name === 'string' && j.name.trim()) q.name = j.name.trim().slice(0, 80);
  return q;
}
/** How many rules a question has beyond the sort of thing. */
export const ruleCount = (q: Question) => Object.keys(questionFrom(q)).length - 1;

const middle = (g: number[]): [number, number] => { let x = 0, y = 0; for (let i = 0; i < g.length; i += 2) { x += g[i]; y += g[i + 1]; } const n = g.length / 2 || 1; return [x / n, y / n]; };
const closed = (kind: string) => kind === 'building' || kind === 'area' || kind === 'lake';

/** What is near: the pieces of the things asked for, in squares, so that each thing asks only its own neighbourhood. */
function nearIndex(world: World, spaceId: string, near: NonNullable<Question['near']>, shown: (t: Thing) => boolean) {
  const cell = Math.max(20, near.within), by = new Map<string, number[]>(), ids: string[] = [];
  // (What lies inside an area or a lake is near it, however far its edge.)
  const rings: Array<{ id: string; g: number[]; box: [number, number, number, number] }> = [];
  const key = (i: number, j: number) => `${i},${j}`;
  eachThing(world, spaceId, (t) => {
    if (t.kind !== near.what || !shown(t) || (near.kind && kindOfThing(t)?.id !== near.kind)) return;
    const g = t.geom, n = g.length / 2, at = ids.length;
    ids.push(t.id);
    const piece = (ax: number, ay: number, bx: number, by2: number) => {
      const i0 = Math.floor((Math.min(ax, bx) - near.within) / cell), i1 = Math.floor((Math.max(ax, bx) + near.within) / cell), j0 = Math.floor((Math.min(ay, by2) - near.within) / cell), j1 = Math.floor((Math.max(ay, by2) + near.within) / cell);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = key(i, j); let list = by.get(k); if (!list) by.set(k, (list = [])); list.push(ax, ay, bx, by2, at); }
    };
    if (n === 1) piece(g[0], g[1], g[0], g[1]);
    for (let i = 0; i + 1 < n; i++) piece(g[2 * i], g[2 * i + 1], g[2 * i + 2], g[2 * i + 3]);
    if (closed(t.kind) && n > 2) piece(g[2 * n - 2], g[2 * n - 1], g[0], g[1]);
    if ((t.kind === 'area' || t.kind === 'lake') && n > 2) { const b: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < g.length; i += 2) { b[0] = Math.min(b[0], g[i]); b[1] = Math.min(b[1], g[i + 1]); b[2] = Math.max(b[2], g[i]); b[3] = Math.max(b[3], g[i + 1]); } rings.push({ id: t.id, g, box: b }); }
  });
  return (t: Thing): boolean => {
    const g = t.geom, pts: number[] = [];
    for (let i = 0; i < g.length; i += 2) { pts.push(g[i], g[i + 1]); if (i + 3 < g.length) pts.push((g[i] + g[i + 2]) / 2, (g[i + 1] + g[i + 3]) / 2); }
    const m = middle(g);
    pts.push(m[0], m[1]);
    for (let p = 0; p < pts.length; p += 2) {
      const list = by.get(key(Math.floor(pts[p] / cell), Math.floor(pts[p + 1] / cell)));
      if (!list) continue;
      for (let k = 0; k < list.length; k += 5) if (ids[list[k + 4]] !== t.id && segDist(pts[p], pts[p + 1], list[k], list[k + 1], list[k + 2], list[k + 3]) <= near.within) return true;
    }
    for (const r of rings) if (r.id !== t.id && m[0] >= r.box[0] && m[0] <= r.box[2] && m[1] >= r.box[1] && m[1] <= r.box[3] && pointInRing(r.g, m[0], m[1])) return true;
    return false;
  };
}

const kept = new WeakMap<World, { rev: string; by: Map<string, string[]> }>();
/** The things of a map that answer a question: their ids (those on shown layers). Kept until the map changes. */
export function findThings(world: World, spaceId: string, question: Question): string[] {
  const space = world.get('map_space', spaceId), f = flatOf(space);
  if (!f) return [];
  const q = questionFrom(question), rev = `${world.tableRevision('flat_thing')}/${world.tableRevision('flat_chunk')}/${world.tableRevision('flat_tile')}/${world.tableRevision('map_space')}/${world.tableRevision('flat_kind')}`;
  let c = kept.get(world);
  if (!c || c.rev !== rev) kept.set(world, (c = { rev, by: new Map() }));
  const ground = q.groundMin !== undefined || q.groundMax !== undefined || q.steeper !== undefined, hs = ground ? heightsOf(world, spaceId) : null;
  // (A question of the ground is answered for the ground of the year shown, D426.)
  const key = `${spaceId}|${JSON.stringify(q)}|${hs?.key ?? ''}`, had = c.by.get(key);
  if (had) return had;
  const shown = (t: Thing) => shownThing(f, t);
  const near = q.near ? nearIndex(world, spaceId, q.near, shown) : null;
  const text = q.name?.toLowerCase(), sizeAsked = q.sizeMin !== undefined || q.sizeMax !== undefined, highAsked = q.highMin !== undefined || q.highMax !== undefined, builtAsked = q.builtBefore !== undefined || q.builtFrom !== undefined;
  const ids: string[] = [];
  eachThing(world, spaceId, (t) => {
    if (q.what !== 'any' && t.kind !== q.what) return;
    if (!shown(t)) return;
    if (q.kind && kindOfThing(t)?.id !== q.kind) return;
    if (q.locked !== undefined && (t.props.locked === true) !== q.locked) return;
    if (q.made === 'hand' ? 'fill' in t.props : q.made === 'fill' ? !('fill' in t.props) : q.made ? t.props.fill !== q.made : false) return;
    if (text && !t.name.toLowerCase().includes(text)) return;
    if (builtAsked) { const b = t.props.built; if (typeof b !== 'number' || (q.builtBefore !== undefined && !(b < q.builtBefore)) || (q.builtFrom !== undefined && !(b >= q.builtFrom))) return; }
    if (highAsked) { const h = t.kind === 'building' ? heightOf(t) : null; if (h === null || (q.highMin !== undefined && h < q.highMin) || (q.highMax !== undefined && h > q.highMax)) return; }
    if (sizeAsked) {
      const s = closed(t.kind) ? ringArea(t.geom) : t.kind === 'road' || t.kind === 'river' ? lineLength(t.geom) : null;
      if (s === null || (q.sizeMin !== undefined && s < q.sizeMin) || (q.sizeMax !== undefined && s > q.sizeMax)) return;
    }
    if (q.inside || ground) {
      const m = middle(t.geom);
      if (q.inside && !q.inside.some((r) => pointInRing(r, m[0], m[1]))) return;
      if (ground) {
        if (!hs) return;
        const h = heightAt(hs, m[0], m[1]);
        if ((q.groundMin !== undefined && h < q.groundMin) || (q.groundMax !== undefined && h > q.groundMax)) return;
        if (q.steeper !== undefined) { const d = hs.cell, sx = (heightAt(hs, m[0] + d, m[1]) - heightAt(hs, m[0] - d, m[1])) / (2 * d), sy = (heightAt(hs, m[0], m[1] + d) - heightAt(hs, m[0], m[1] - d)) / (2 * d); if (!(Math.hypot(sx, sy) * 100 > q.steeper)) return; }
      }
    }
    if (near && !near(t)) return;
    ids.push(t.id);
  });
  c.by.set(key, ids);
  return ids;
}

// ------------------------------------------------------------------------------------------------ questions kept

/** A question kept on its map: a counter of the user's own. */
export interface KeptQuestion { id: string; name: string; q: Question; n: number }
const findSpace = (spaceId: string) => `${spaceId}#find`;
const findRow = (spaceId: string, id: string) => `${spaceId}#find#${id}`;
const keptCache = new WeakMap<World, { rev: number; by: Map<string, KeptQuestion[]> }>();
/** The questions kept on a map, in the order they were kept. */
export function keptQuestions(world: World, spaceId: string): readonly KeptQuestion[] {
  const rev = world.tableRevision('flat_tile');
  let c = keptCache.get(world);
  if (!c || c.rev !== rev) keptCache.set(world, (c = { rev, by: new Map() }));
  let list = c.by.get(spaceId);
  if (!list) {
    list = [];
    const space = findSpace(spaceId);
    for (const row of world.rows('flat_tile')) {
      if (row.space_id !== space) continue;
      try { const j = JSON.parse(row.data) as { name?: unknown; q?: unknown }; list.push({ id: row.id.slice(row.id.lastIndexOf('#') + 1), name: String(j.name ?? 'A question'), q: questionFrom(j.q), n: row.i }); } catch { /* not a question: left out */ }
    }
    list.sort((a, b) => a.n - b.n);
    c.by.set(spaceId, list);
  }
  return list;
}
/** Keep a question under a name (a name kept already: that one is written over). */
export function keepQuestion(world: World, spaceId: string, name: string, question: Question): CommandResult<string> {
  const nm = name.trim().replace(/\s+/g, ' ').slice(0, 60);
  if (!nm) throw new Error('A question needs a name to be kept under.');
  if (!flatOf(world.get('map_space', spaceId))) throw new Error('That is not a flat map.');
  const all = keptQuestions(world, spaceId), old = all.find((k) => k.name.toLowerCase() === nm.toLowerCase()), data = JSON.stringify({ name: nm, q: questionFrom(question) });
  return run(world, `Keep the question ${nm}`, (tx) => {
    if (old) { const row = tx.world.get('flat_tile', findRow(spaceId, old.id)); if (row) tx.update('flat_tile', { ...row, data }); return old.id; }
    const id = newId('fq');
    tx.insert('flat_tile', { id: findRow(spaceId, id), space_id: findSpace(spaceId), i: all.reduce((m, k) => Math.max(m, k.n), 0) + 1, j: 0, data });
    return id;
  });
}
/** Let a kept question go. */
export function dropQuestion(world: World, spaceId: string, id: string): CommandResult<void> {
  const k = keptQuestions(world, spaceId).find((x) => x.id === id);
  if (!k) throw new Error('That question is not kept.');
  return run(world, `Let the question ${k.name} go`, (tx) => { tx.remove('flat_tile', findRow(spaceId, id)); });
}
