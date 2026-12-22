// One change of looks carried on to everything chosen together (D7005): made on the first, then read off it and made
// on each of the others, so that only the setting changed goes over and all else on each stays. Pure: the panel's
// changes go through look-edit.ts; no part of the panel has a way of its own for many.
import type { World } from '../world-model/world.ts';
import type { AnyRow, RowDiff } from '../world-model/schema.ts';
import type { Engine } from '../temporal-engine/engine.ts';
import { run, cityStyle, entityStyle, type CommandResult } from '../domain/commands.ts';
import { groupStyle } from '../domain/group-looks.ts';
import { parseJSON } from '../temporal-engine/engine.ts';
import { effectsFor, layerLookOf, type EffectKind, type EffectWearer } from '../render-engine/country-look.ts';
import { DEFAULT_BORDER, layerBordersOf } from '../render-engine/border-look.ts';
import { LABEL_PLACE_KEYS } from '../render-engine/label-style.ts';
import { citySizes, nameSeen, nameShown } from '../domain/name-looks.ts';
import { featureColor, featureStyle, isFeatureKind } from '../render-engine/feature-style.ts';
import type { PathStep } from '../presentation/shot-looks.ts';

export type ManyTable = 'entity' | 'feature';
/** Several things chosen together: `ids[0]` is the one whose settings are shown, `table` where it is kept; (D7009) the others may be kept in the other. */
export interface Many { table: ManyTable; ids: string[]; /** The layer whose looks a country without its own is drawn with. */ layerId?: string }

type Obj = Record<string, unknown>;
type Fx = Obj & { kind: string };
const plain = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const same = (a: unknown, b: unknown): boolean => a === b || JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const sorted = (v: unknown): unknown => (Array.isArray(v) ? v.map(sorted) : plain(v) ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, sorted(v[k])])) : v);
const styleOf = (row: AnyRow | undefined): Obj => { const v = parseJSON<unknown>((row as { style?: string } | undefined)?.style || '{}', {}); return plain(v) ? v : {}; };
const rowOf = (w: World, table: ManyTable, id: string) => w.get(table, id) as (AnyRow & { id: string; name: string; color?: string; style: string; type_id?: string; layer_id?: string; entity_id?: string; group_id?: string }) | undefined;

/** (D7009) Where a thing is kept (no id is in both). */
export const tableOf = (w: World, id: string): ManyTable => (w.get('entity', id) ? 'entity' : 'feature');

/** What kind of thing a row is: a country, a city, a person, an area, a line, a point. */
export type ThingKind = 'country' | 'city' | 'person' | 'thing' | 'area' | 'line' | 'point';
export function thingKind(w: World, table: ManyTable, id: string): ThingKind | null {
  const r = rowOf(w, table, id);
  if (!r) return null;
  if (table === 'feature') { const k = w.get('layer', r.layer_id ?? '')?.kind; return k && isFeatureKind(k) ? k : null; }
  return r.type_id === 'polity' || r.type_id === 'faction' ? 'country' : r.type_id === 'settlement' ? 'city' : r.type_id === 'character' ? 'person' : 'thing';
}

/** The settings of a style each kind of thing has: what is changed on a city and means nothing on a person is not put on it. */
const TAKES: Record<string, ThingKind[]> = {
  look: ['country', 'city', 'person', 'line'], fill: ['country'], border: ['country'], coast: ['country'], label: ['country', 'city', 'person', 'area', 'line', 'point'], showName: ['area', 'line', 'point'], ownColor: ['country', 'person', 'thing'],
  cityLook: ['city'], alwaysShown: ['city'], icon: ['city', 'person'], markerSize: ['person'], route: ['person'], side: ['person'],
  width: ['area', 'line'], dash: ['area', 'line'], fillOpacity: ['area'], hatch: ['area'], contested: ['area'],
  arrow: ['line'], teeth: ['line'], flow: ['line'], flowSpeed: ['line'], symbol: ['point'], size: ['point'],
};
const takes = (key: string, kind: ThingKind): boolean => TAKES[key]?.includes(kind) ?? true;

/** Settings that say which picture, flag or symbol a thing has: changed, they go over; the rest of it only to one that has the same kind. */
const WHICH: Record<string, string[]> = { fill: ['kind', 'asset'], icon: ['set', 'asset'] };

// ---- What a thing without a setting of its own starts from

const NO_LOOK = { elevation: 0, opacity: 1, effects: [] };
/** What the panel starts from when a thing has none of its own of a part (more than one: with and without its layer's). */
function starts(w: World, m: Many, key: string, table: ManyTable = m.table): Obj[] {
  const layer = parseJSON<Obj>(w.get('layer', m.layerId ?? '')?.style ?? '{}', {});
  if (table === 'entity' && key === 'look') { const l = layerLookOf(layer.look); return [NO_LOOK, ...(l ? [{ elevation: l.elevation, opacity: l.opacity, effects: l.effects }] : [])]; }
  if (key === 'border' || key === 'coast') { const b = layerBordersOf(layer.borders)?.[key === 'border' ? 'between' : 'coast']; return [...(b ? [b as unknown as Obj] : []), DEFAULT_BORDER as unknown as Obj]; }
  return [{}];
}

// ---- Effects: matched by their kind and their place among those of it

const nthOf = (list: Fx[], i: number) => list.slice(0, i).filter((x) => x.kind === list[i].kind).length;
const findFx = (list: Fx[], kind: string, nth: number) => { let k = 0; for (let i = 0; i < list.length; i++) if (list[i].kind === kind && k++ === nth) return i; return -1; };
const countFx = (list: Fx[], kind: string) => list.filter((x) => x.kind === kind).length;
type FxOp = { do: 'add'; fx: Fx; upTo: number } | { do: 'remove'; kind: string; nth: number } | { do: 'set'; kind: string; nth: number; to: Obj } | { do: 'order'; as: Array<{ kind: string; nth: number }> } | { do: 'whole'; list: Fx[] };

function fxChange(b: Fx[], a: Fx[]): FxOp[] {
  if (same(b, a)) return [];
  if (a.length === b.length && a.every((x, i) => x.kind === b[i].kind)) {
    const moved = a.filter((x, i) => !same(x, b[i]));
    // (Two of a kind that changed places are an order, not two effects changed.)
    if (!(moved.length > 1 && sameSet(a, b))) return a.flatMap((x, i): FxOp[] => {
      const to: Obj = {};
      for (const k of new Set([...Object.keys(x), ...Object.keys(b[i])])) if (!same(x[k], b[i][k])) to[k] = x[k];
      return Object.keys(to).length ? [{ do: 'set', kind: x.kind, nth: nthOf(a, i), to }] : [];
    });
  }
  if (a.length === b.length && sameSet(a, b)) {
    const left = b.map((x, i) => ({ x, i }));
    return [{ do: 'order', as: a.map((x) => { const at = left.findIndex((l) => same(l.x, x)), [l] = left.splice(at, 1); return { kind: x.kind, nth: nthOf(b, l.i) }; }) }];
  }
  if (a.length > b.length) {
    const left = [...b], more: Fx[] = [];
    for (const x of a) { const at = left.findIndex((l) => same(l, x)); if (at >= 0) left.splice(at, 1); else more.push(x); }
    if (!left.length) return more.map((fx) => ({ do: 'add', fx, upTo: countFx(a, fx.kind) }));
  } else if (a.length < b.length) {
    const gone: FxOp[] = [], left = [...a];
    b.forEach((x, i) => { if (left.length && same(left[0], x)) left.shift(); else gone.push({ do: 'remove', kind: x.kind, nth: nthOf(b, i) }); });
    if (!left.length) return gone.reverse();
  }
  return [{ do: 'whole', list: a }];
}
const sameSet = (a: Fx[], b: Fx[]) => { const k = (l: Fx[]) => l.map((x) => JSON.stringify(sorted(x))).sort().join('\n'); return k(a) === k(b); };

function fxCarried(had: Fx[], ops: FxOp[], wearer: EffectWearer): Fx[] {
  const works = (kind: string) => effectsFor(wearer).some((f) => f.kinds.includes(kind as EffectKind));
  let list = [...had];
  for (const op of ops) {
    if (op.do === 'whole') list = op.list.filter((x) => works(x.kind));
    // (One that has such an effect already keeps it: none is doubled.)
    else if (op.do === 'add') { if (works(op.fx.kind) && countFx(list, op.fx.kind) < op.upTo) list.push({ ...op.fx }); }
    else if (op.do === 'order') {
      const at = op.as.map((x) => findFx(list, x.kind, x.nth)).filter((i) => i >= 0), slots = [...at].sort((x, y) => x - y), next = [...list];
      slots.forEach((slot, k) => { next[slot] = list[at[k]]; });
      list = next;
    } else {
      const i = findFx(list, op.kind, op.nth);
      if (i < 0) continue;
      if (op.do === 'remove') list.splice(i, 1);
      else { const x: Obj = { ...list[i], ...op.to }; for (const [k, v] of Object.entries(op.to)) if (v === undefined) delete x[k]; list[i] = x as Fx; }
    }
  }
  return list.slice(-16);
}
const isFx = (key: string, a: unknown, b: unknown) => key === 'effects' && [a, b].every((v) => v === undefined || Array.isArray(v));

// ---- One thing's change, read off it

type Op = { path: string[]; value?: unknown; fx?: FxOp[]; /** Where a part is missing: made from this, or (undefined) left out. */ from?: Obj; which?: string[] };

function changesIn(path: string[], b: Obj, a: Obj, from: Obj | undefined, out: Op[]): Op[] {
  for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) {
    if (same(b[k], a[k])) continue;
    const p = [...path, k];
    if (isFx(k, a[k], b[k]) && a[k] !== undefined) out.push({ path: p, fx: fxChange((b[k] ?? []) as Fx[], a[k] as Fx[]), from });
    else if (plain(b[k]) && plain(a[k])) changesIn(p, b[k], a[k], from, out);
    else out.push({ path: p, value: a[k], from });
  }
  return out;
}

/** What a change did to one thing's style, setting by setting. */
export function changesOf(w: World, m: Many, before: Obj, after: Obj): Op[] {
  const out: Op[] = [];
  for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const b = before[k], a = after[k];
    // (`wears`: whose looks it wears, D7006, is each one's own.)
    if (k === 'wears' || same(b, a)) continue;
    if (isFx(k, a, b)) { out.push(a === undefined ? { path: [k] } : { path: [k], fx: fxChange((b ?? []) as Fx[], a as Fx[]) }); continue; }
    const which = WHICH[k];
    if (which && plain(a) && (!plain(b) || which.some((x) => b[x] !== a[x]))) { out.push({ path: [k], value: a, which }); continue; }
    if (which && plain(a) && plain(b)) { changesIn([k], b, a, undefined, out); continue; }
    if (!plain(a) || (b !== undefined && !plain(b))) { out.push({ path: [k], value: a }); continue; }
    // (A first setting makes the whole part: what it was started from is taken off again, and only the setting goes over.)
    const from = starts(w, m, k);
    if (plain(b)) changesIn([k], b, a, from[0], out);
    else out.push(...from.map((f) => changesIn([k], f, a, f, [])).sort((x, y) => size(x) - size(y))[0]);
  }
  return out;
}
const size = (ops: Op[]) => ops.reduce((n, o) => n + (o.fx ? o.fx.length : 1), 0);

/** Another thing's style with those changes made on it. */
export function changed(style: Obj, ops: Op[], kind: ThingKind): Obj {
  const out = structuredClone(style), wearer: EffectWearer = kind === 'thing' ? 'other' : kind;
  for (const op of ops) {
    const [k, ...rest] = op.path;
    if (!takes(k, kind)) continue;
    if (op.which && plain(op.value)) {
      // (Another picture: how the one here is laid stays; none here, or one of another kind: as given.)
      const had = out[k], v = op.value;
      out[k] = plain(had) && had.kind === v.kind ? { ...Object.fromEntries(Object.entries(had).filter(([x]) => !op.which!.includes(x))), ...Object.fromEntries(op.which.filter((x) => v[x] !== undefined).map((x) => [x, v[x]])) } : { ...v };
      continue;
    }
    // (How a video plays is nothing for a picture.)
    if (k === 'fill' && ['play', 'speed', 'start'].includes(rest[0]) && (out[k] as Obj | undefined)?.kind !== 'video') continue;
    if (rest.length && !plain(out[k])) { if (!op.from || (op.value === undefined && !op.fx)) continue; out[k] = structuredClone(op.from); }
    let at = out;
    for (const step of op.path.slice(0, -1)) { if (!plain(at[step])) at[step] = {}; at = at[step] as Obj; }
    const last = op.path[op.path.length - 1];
    if (op.fx) { const had = Array.isArray(at[last]) ? at[last] as Fx[] : []; const next = fxCarried(had, op.fx, k === 'label' ? 'name' : wearer); if (next.length || had.length || k === 'look') at[last] = next; }
    else if (op.value === undefined) delete at[last];
    else at[last] = structuredClone(op.value);
    if ((k === 'label' || k === 'cityLook') && plain(out[k]) && !Object.keys(out[k] as Obj).length) delete out[k];
  }
  // (D7008: a size that says what it is takes the place of one kept beside all cities'.)
  if (kind === 'city' && plain(out.cityLook) && ops.some((o) => o.path[0] === 'label' || o.path[0] === 'cityLook')) {
    const c = out.cityLook as Obj;
    if (plain(out.label) && (out.label as Obj).sizeScale !== undefined) delete c.nameSize;
    if (c.dotScale !== undefined) delete c.dotSize;
    if (!Object.keys(c).length) delete out.cityLook;
  }
  return out;
}

/** A thing's row in another colour, drawn in it: a city's shown on its dot, another's kept where its group has one. */
function coloured(style: Obj, table: ManyTable, kind: ThingKind): Obj {
  if (table === 'feature') return style;
  return kind === 'city' ? { ...style, cityLook: { ...(style.cityLook as Obj ?? {}), colored: true } } : { ...style, ownColor: true };
}

// ---- (D7009) From a country, a city or a person to an area, a line or a point, and back: the same setting has its own place in each

/** A setting's place in the other table (null: it has none there). A name shown or not is asked for as `hidden` of its letters. */
function placeIn(table: ManyTable, path: PathStep[]): PathStep[] | null {
  const [a, b, c] = path;
  if (table === 'feature') return a === 'color' ? ['style', 'color'] : b === 'look' ? (c === 'effects' ? ['style', 'effects', ...path.slice(3)] : null) : path;
  if (a === 'style' && b === 'color') return ['color'];
  if (b === 'effects') return ['style', 'look', ...path.slice(1)];
  return b === 'showName' ? ['style', 'label', 'hidden'] : b === 'label' ? path : null;
}
/** What was changed on the first, as changes of a thing of the other table. */
function across(w: World, m: Many, id: string, kind: ThingKind, ops: Op[], colour?: string): { ops: Op[]; color?: string } {
  const feature = m.table === 'entity', out: Op[] = [], had = (op: Op): FxOp[] => op.fx ?? [{ do: 'whole', list: [] }];
  const none = feature ? undefined : (kind === 'country' ? starts(w, m, 'look', 'entity').at(-1)! : NO_LOOK);
  let color: string | undefined;
  const shown = (on: boolean) => { if (feature) out.push({ path: ['showName'], value: on }); else { const is = nameShown(w, { table: 'entity', ids: [id] }); if (is !== on) out.push({ path: ['label', 'hidden'], value: on ? undefined : true, from: {} }, ...(on && styleHidden(w, id) === undefined ? [{ path: ['label', 'hidden'], value: false, from: {} }] : [])); } };
  for (const op of ops) {
    const [a, b] = op.path;
    if (feature) {
      if (a === 'look') { if (b === 'effects' || op.value === undefined) out.push({ path: ['effects'], fx: had(op) }); }
      else if (a === 'label' && b === 'hidden') shown(op.value !== true);
      else if (a === 'label') out.push(op);
    } else if (a === 'color') color = typeof op.value === 'string' ? op.value : undefined;
    else if (a === 'effects') out.push({ path: ['look', 'effects'], fx: had(op), from: none });
    else if (a === 'showName') shown(op.value !== false);
    else if (a === 'label') out.push(op);
  }
  if (feature && colour !== undefined) out.push({ path: ['color'], value: colour });
  return { ops: out, color };
}
const styleHidden = (w: World, id: string) => (styleOf(w.get('entity', id) as AnyRow | undefined).label as Obj | undefined)?.hidden;

// ---- The change carried over

const NOUNS: Record<ThingKind, [string, string]> = { country: ['country', 'countries'], city: ['city', 'cities'], person: ['person', 'people'], thing: ['thing', 'things'], area: ['area', 'areas'], line: ['line', 'lines'], point: ['point', 'points'] };
/** "6 cities"; of different kinds "2 cities, 1 person". */
export function manyWords(kinds: Array<ThingKind | null>): string {
  const n = new Map<ThingKind, number>();
  for (const k of kinds) if (k) n.set(k, (n.get(k) ?? 0) + 1);
  return (Object.keys(NOUNS) as ThingKind[]).flatMap((k) => (n.has(k) ? [[k, n.get(k)!] as const] : [])).map(([k, c]) => `${c} ${NOUNS[k][c === 1 ? 0 : 1]}`).join(', ');
}
export const kindsOf = (w: World, m: Many): Array<ThingKind | null> => m.ids.map((id) => thingKind(w, tableOf(w, id), id));

const put = (w: World, label: string, next: Map<string, { color?: string; style: string }>): RowDiff[] => run(w, label, (tx) => {
  for (const [id, n] of next) { const t = tableOf(w, id), r = rowOf(w, t, id); if (r && (r.style !== n.style || (n.color !== undefined && r.color !== n.color))) tx.patch(t, id, n.color === undefined ? { style: n.style } : { color: n.color, style: n.style }); }
}).diffs;

/**
 * A change made on the first of several, and on all the others with it: one result, one undo step. `whole`: a look
 * given whole (a ready-made one, an effect): made on each from what it is itself, not read off the first. `name`: the
 * setting, for the undo step ("36 cities: Size"). A change of something else than the first's own look goes nowhere further.
 */
export function carried<T>(w: World, e: Engine, fn: (w: World, e: Engine) => CommandResult<T>, m: Many, opt: { whole?: boolean; name?: string | null } = {}): CommandResult<T> {
  const id = m.ids[0], was = rowOf(w, m.table, id);
  if (!was || m.ids.length < 2) return fn(w, e);
  const before = { ...was }, at = opt.whole ? w.lookCopy() : null;
  const r = fn(w, e), touched = r.diffs.some((d) => d.table === m.table), own = r.diffs.filter((d) => d.table === m.table && (d.after as { id?: string } | null)?.id === id);
  const elsewhere = r.diffs.length > 0 && !touched;
  if (elsewhere || (!own.length && !opt.whole)) return r;
  const now = rowOf(w, m.table, id)!, next = new Map<string, { color?: string; style: string }>();
  const ops = changesOf(w, m, styleOf(before), styleOf(now)), colour = now.color !== before.color ? now.color : undefined;
  for (const other of m.ids.slice(1)) {
    const table = tableOf(w, other), row = rowOf(w, table, other), kind = thingKind(w, table, other);
    if (!row || !kind || other === id) continue;
    if (table !== m.table) {
      // (D7009: kept in the other table: the same settings, where it has them.)
      const to = across(w, m, other, kind, ops, colour), st = changed(styleOf(row), to.ops, kind);
      next.set(other, to.color !== undefined && table === 'entity' ? { color: to.color, style: JSON.stringify(coloured(st, table, kind)) } : { style: JSON.stringify(st) });
      continue;
    }
    if (at) {
      // (The other one in the first's place, on a copy: the change is made on it as it is.)
      const there = rowOf(at, m.table, id)!, asIt = { ...row, id } as AnyRow;
      at.applyDiffs([{ table: m.table, key: id, before: there, after: asIt } as unknown as RowDiff]);
      fn(at, e);
      const got = rowOf(at, m.table, id)!;
      next.set(other, { ...(m.table === 'entity' && got.color !== row.color ? { color: got.color } : {}), style: JSON.stringify(fitting(styleOf(row), styleOf(got), styleOf(now), kind)) });
    } else {
      let st = changed(styleOf(row), ops, kind);
      if (colour !== undefined) st = coloured(st, m.table, kind);
      next.set(other, { ...(colour !== undefined ? { color: colour } : {}), style: JSON.stringify(st) });
    }
  }
  const more = put(w, r.label, next);
  return { ...r, diffs: [...r.diffs, ...more], label: `${manyWords(kindsOf(w, m))}: ${opt.name || plainLabel(r.label)}` };
}
/** A look given whole, as it fits another thing: only what its kind has, only effects that work on it, none doubled. */
function fitting(had: Obj, got: Obj, first: Obj, kind: ThingKind): Obj {
  const out: Obj = {};
  for (const [k, v] of Object.entries(got)) if (takes(k, kind) || same(had[k], v)) out[k] = v;
  const wearer: EffectWearer = kind === 'thing' ? 'other' : kind;
  const list = (o: Obj, k: string | null) => { const v = k ? (o[k] as Obj | undefined)?.effects : o.effects; return (Array.isArray(v) ? v : []) as Fx[]; };
  for (const k of ['look', 'label', null]) {
    const b = list(had, k), a = list(out, k), f = list(first, k);
    if (a.length <= b.length) continue;
    const kept = a.filter((x, i) => i < b.length || (countFx(a.slice(0, i + 1), x.kind) <= countFx(f, x.kind) && effectsFor(k === 'label' ? 'name' : wearer).some((t) => t.kinds.includes(x.kind as EffectKind))));
    if (kept.length === a.length) continue;
    if (kept.length === b.length) { if (!k) { if (had.effects === undefined) delete out.effects; else out.effects = had.effects; } else if (had[k] === undefined) delete out[k]; else out[k] = had[k]; }
    else if (k) out[k] = { ...(out[k] as Obj), effects: kept }; else out.effects = kept;
  }
  return out;
}
const plainLabel = (l: string) => l.replace(/ of (".*"|\d+ things)$/, '').replace(/^Change ".*"$/, 'Look').replace(/^The marker of .*$/, 'Marker').replace(/^Colour of .*$/, 'Colour');

// ---- Whether they have the same, and making them alike

/** A row read once, for many settings. */
export interface Read { id: string; table?: ManyTable; color: string; style: Obj; shown: Obj }
/** Each one's settings: its own (`style`), and as they show with what it takes from its layer, its group or all of its kind (`shown`). */
export function readMany(w: World, m: Many): Read[] {
  const cities = cityStyle(w), named = (table: ManyTable, id: string) => ({ hidden: !nameShown(w, { table, ids: [id] }), ...nameSeen(w, { table, ids: [id] }) });
  const start = { look: starts(w, m, 'look', 'entity').at(-1)!, border: starts(w, m, 'border', 'entity')[0], coast: starts(w, m, 'coast', 'entity')[0] };
  return m.ids.flatMap((id) => {
    const table = tableOf(w, id), r = rowOf(w, table, id), from = table === 'entity' ? start : null;
    if (!r) return [];
    const style = r.type_id === 'settlement' ? citySizes(cities, styleOf(r)) : styleOf(r);
    if (!from) {
      const l = w.get('layer', r.layer_id ?? ''), kind = l && isFeatureKind(l.kind) ? l.kind : 'area';
      const color = featureColor(kind, l?.style, r.style, w.get('entity', r.entity_id ?? '')?.color);
      return [{ id, table, color, style, shown: { ...featureStyle(kind, l?.style, r.style), effects: style.effects ?? [], color, label: { ...named(table, id), effects: (style.label as Obj | undefined)?.effects } } as Obj }];
    }
    const g = w.get('entity_group', r.group_id ?? ''), gs = g ? groupStyle(g) : undefined, st = entityStyle(r);
    const city = r.type_id === 'settlement', color = city && !st.cityLook?.colored ? cities.color : g && gs?.colorMembers && !st.ownColor ? g.color : r.color ?? '';
    const own = (k: string) => (plain(style[k]) ? style[k] as Obj : null);
    return [{ id, table, color, style, shown: {
      ...style, look: own('look') ?? from.look, border: own('border') ?? from.border, coast: own('coast') ?? from.coast,
      // (A city's name in the colour of its dot: the dot's, not the name's own.)
      label: { ...named(table, id), ...(city && st.cityLook?.colored && own('label')?.color === undefined ? { color: cities.label?.color ?? cities.color } : {}), effects: own('label')?.effects },
      cityLook: { dotScale: cities.dotSize, ...own('cityLook') }, markerSize: st.markerSize ?? 1, alwaysShown: st.alwaysShown === true,
      icon: st.icon && { size: 1, look: 'plain', turn: 'auto', ...st.icon }, fill: st.fill && { fit: 'fill', pieces: 'auto', play: 'loop', speed: 1, start: 0, gapKm: 500, tileSize: 120, off: false, ...st.fill },
    } }];
  });
}

/** What of a part is each one's own: not compared, and not made alike with the rest of it. */
const KEEP: Record<string, readonly string[]> = { label: ['text', ...LABEL_PLACE_KEYS] };
const bare = (k: string, v: unknown): unknown => (plain(v) ? Object.fromEntries(Object.entries(v).filter(([x]) => x !== 'set' && !KEEP[k]?.includes(x))) : v);
/** A setting of one, as it shows; `none`: it has nothing there to compare (an effect it does not wear, a picture of another kind). */
const NONE = Symbol('none');
function at(r: Read, path: PathStep[]): unknown {
  if (path[0] === 'color' || (path.length === 2 && path[1] === 'color' && r.shown.color !== undefined && path[0] === 'style')) return r.color;
  let v: unknown = r.shown;
  for (const step of path.slice(1)) {
    if (typeof step === 'string') { if (!plain(v)) return path.length > 2 ? NONE : undefined; v = v[step]; }
    else { const list = (Array.isArray(v) ? v : []) as Fx[], i = findFx(list, step.where.kind, step.nth); if (i < 0) return NONE; v = list[i]; }
  }
  return path.length === 2 && typeof path[1] === 'string' ? bare(path[1], v) : v;
}
/** Whether a setting is not the same on all of them. */
export function differ(rows: Read[], path: PathStep[]): boolean {
  if (rows.length < 2) return false;
  // (D7009: of both tables: each asked where it keeps it; whether a name shows is asked of all alike.)
  const home = rows[0].table, both = rows.some((r) => r.table !== home), seen = both && path[1] === 'showName' ? ['style', 'label', 'hidden'] as PathStep[] : path;
  const first = JSON.stringify(sorted(at(rows[0], seen)) ?? null);
  if (at(rows[0], seen) === NONE) return false;
  return rows.some((r) => { const p = r.table === home ? seen : placeIn(r.table!, seen), v = p ? at(r, p) : NONE; return v !== NONE && JSON.stringify(sorted(v) ?? null) !== first; });
}

const raw = (r: Read, path: PathStep[]): unknown => { let v: unknown = r.style; for (const s of path.slice(1)) { if (typeof s === 'string') v = plain(v) ? v[s] : undefined; else v = Array.isArray(v) ? v[findFx(v as Fx[], s.where.kind, s.nth)] : undefined; } return v; };

/** The first one's value of some settings given to all the others: one undo step. */
export function madeAlike(w: World, m: Many, paths: PathStep[][], name: string): CommandResult {
  const rows = readMany(w, m), first = rows[0], next = new Map<string, { color?: string; style: string }>();
  for (const r of rows.slice(1)) {
    const kind = thingKind(w, tableOf(w, r.id), r.id)!;
    let st = structuredClone(r.style), color: string | undefined;
    if (r.table !== m.table) {
      // (D7009) Of the other table: what the first has there, as if just given it.
      const ops = paths.flatMap((path): Op[] => {
        const [a, k, x] = path as string[];
        if (a === 'color' || k === 'color') return m.table === 'feature' ? [{ path: ['color'], value: first.color }] : [];
        if (k === 'showName' || (k === 'label' && x === 'hidden')) return [m.table === 'feature' ? { path: ['showName'], value: !(first.shown.label as Obj).hidden } : { path: ['label', 'hidden'], value: (first.shown.label as Obj).hidden === true || undefined }];
        if (k === 'effects' || (k === 'look' && x === 'effects')) {
          const list = (k === 'effects' ? first.style.effects : (first.shown.look as Obj | undefined)?.effects) as Fx[] | undefined ?? [], step = path[k === 'effects' ? 2 : 3] as Extract<PathStep, object> | undefined, key = path.at(-1) as string;
          if (!step) return [{ path: k === 'effects' ? ['effects'] : ['look', 'effects'], fx: [{ do: 'whole', list }] }];
          const i = findFx(list, step.where.kind, step.nth);
          return i < 0 ? [] : [{ path: k === 'effects' ? ['effects'] : ['look', 'effects'], fx: [{ do: 'set', kind: step.where.kind, nth: step.nth, to: { [key]: list[i][key] } }] }];
        }
        if (k !== 'label') return [];
        const own = (first.style.label ?? {}) as Obj;
        if (x) return [{ path: ['label', x], value: own[x], from: {} }];
        const mine = plain(st.label) ? Object.fromEntries(Object.entries(st.label).filter(([y]) => KEEP.label.includes(y))) : {};
        st.label = { ...(bare('label', own) as Obj), ...mine }; delete (st.label as Obj).hidden;
        return m.table === 'entity' ? [{ path: ['label', 'hidden'], value: (first.shown.label as Obj).hidden === true || undefined }] : [];
      }), to = across(w, m, r.id, kind, ops, m.table === 'entity' && paths.some((p) => p[0] === 'color') ? first.color : undefined);
      st = changed(st, to.ops, kind);
      if (plain(st.label) && !Object.keys(st.label).length) delete st.label;
      if (to.color !== undefined && r.table === 'entity') { color = to.color; st = coloured(st, 'entity', kind); }
      next.set(r.id, { ...(color !== undefined ? { color } : {}), style: JSON.stringify(st) });
      continue;
    }
    for (const path of paths) {
      if (path[0] === 'color') {
        // (A city drawn as all cities are: the others too.)
        if (kind === 'city' && thingKind(w, m.table, first.id) === 'city' && !(first.style.cityLook as Obj | undefined)?.colored) { const { colored: _c, ...rest } = (st.cityLook ?? {}) as Obj; if (Object.keys(rest).length) st.cityLook = rest; else delete st.cityLook; continue; }
        color = first.color; st = coloured(st, m.table, kind); continue;
      }
      const k = path[1] as string;
      if (!takes(k, kind) || at(r, path) === NONE) continue;
      // (A part whole: as the first has it, or none of its own as the first; what is each one's own there stays.)
      if (path.length === 2) {
        const v = first.style[k] ?? (m.table === 'feature' && k !== 'effects' ? first.shown[k] : undefined), mine = plain(st[k]) && KEEP[k] ? Object.fromEntries(Object.entries(st[k] as Obj).filter(([x]) => KEEP[k].includes(x))) : {};
        const to = plain(v) ? { ...(KEEP[k] ? bare(k, v) as Obj : v), ...mine } : v === undefined && Object.keys(mine).length ? mine : v;
        if (to === undefined || (plain(to) && !Object.keys(to).length)) delete st[k]; else st[k] = structuredClone(to);
        continue;
      }
      // (Nothing of its own said there: as all names or all cities; of another part, what is seen on the first.)
      const own = raw(first, path), v = own !== undefined || k === 'label' || k === 'cityLook' ? own : at(first, path);
      if (!plain(st[k])) { const from = starts(w, m, k); if (v === undefined || WHICH[k] || !differ([first, r], path)) continue; st[k] = structuredClone(k === 'look' ? from[from.length - 1] : from[0]); }
      let to: unknown = st;
      for (const s of path.slice(1, -1)) to = typeof s === 'string' ? (to as Obj)[s] ??= {} : (to as Fx[])[findFx(to as Fx[], s.where.kind, s.nth)];
      const last = path[path.length - 1] as string;
      if (v === undefined) delete (to as Obj)[last]; else (to as Obj)[last] = structuredClone(v);
      if ((k === 'label' || k === 'cityLook') && !Object.keys(st[k] as Obj).length) delete st[k];
    }
    next.set(r.id, { ...(color !== undefined && m.table === 'entity' ? { color } : {}), style: JSON.stringify(st) });
  }
  const words = manyWords(kindsOf(w, m));
  return { label: `${words}: ${name} alike`, diffs: put(w, name, next), result: undefined };
}

/** What a part shared by different kinds holds. */
export const sharedPaths = (table: ManyTable, part: string): PathStep[][] => (table === 'entity' ? (part === 'colour' ? [['color']] : part === 'effects' ? [['style', 'look', 'effects']] : part === 'symbol' ? [['style', 'icon']] : part === 'name' ? [['style', 'label']] : [])
  : part === 'effects' ? [['style', 'effects']] : part === 'name' ? [['style', 'showName'], ['style', 'label']] : part === 'line' ? [['style', 'color'], ['style', 'width'], ['style', 'dash']] : [['style', 'color']]);

/** What a part of the panel holds, for *Make all alike* and for finding those with the same look there. */
export function partPaths(kind: ThingKind, part: string, border: 'border' | 'coast' = 'border'): PathStep[][] {
  const st = (...keys: string[]): PathStep[][] => keys.map((k) => ['style', k]), look = (...keys: string[]): PathStep[][] => keys.map((k) => ['style', 'look', k]);
  if (part === 'name' && kind !== 'thing') return kind === 'country' || kind === 'city' || kind === 'person' ? st('label') : st('showName', 'label');
  if (kind === 'country') return part === 'border' ? st(border) : part === 'effects' ? look('effects', 'elevation') : part === 'fill' ? [['color'], ...look('opacity'), ...st('fill')] : [];
  if (part === 'effects') return kind === 'city' || kind === 'person' ? look('effects') : st('effects');
  if (kind === 'city') return part === 'dot' ? [['color'], ['style', 'cityLook', 'dot'], ['style', 'cityLook', 'dotScale'], ...st('alwaysShown')] : part === 'symbol' ? st('icon') : [];
  if (kind === 'person') return part === 'marker' ? [['color'], ...st('icon', 'markerSize')] : part === 'route' ? st('route', 'side') : [];
  if (kind === 'thing') return [['color']];
  const colour: PathStep[][] = [['style', 'color']];
  if (kind === 'area') return part === 'line' ? [...colour, ...st('width', 'dash')] : [...colour, ...st('fillOpacity', 'hatch', 'contested')];
  if (kind === 'line') return part === 'ends' ? st('arrow', 'teeth', 'flow', 'flowSpeed') : [...colour, ...st('look', 'width', 'dash')];
  return [...colour, ...st('symbol', 'size')];
}

/** Those of some things that look as the first of them in a part. (Of a country's fill, a flag or a picture; its colour is its own.) */
export function alikeWith(w: World, m: Many, paths: PathStep[][]): string[] {
  const rows = readMany(w, m), of = (r: Read) => JSON.stringify(paths.map((p) => { const v = at(r, p); return v === NONE ? null : sorted(v) ?? null; })), first = of(rows[0]);
  return rows.filter((r) => of(r) === first).map((r) => r.id);
}
