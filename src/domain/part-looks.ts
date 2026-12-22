// Looks with names of countries, cities, people, areas, lines and points (D7006). Such a look holds some of its kind's
// parts (a border, a name, a colour), each a list of settings by name. A thing wears it part by part: its style keeps
// its whole values as ever, and beside them `wears: { border: <the look> }`. A look therefore never touches a part it
// does not hold, nor a part a thing wears another look in, or none. One table says what every part is (PARTS).
import type { Tx, World } from '../world-model/world.ts';
import { parseJSON } from '../temporal-engine/engine.ts';
import { cityStyle, generalLabelStyle, run, type CommandResult } from './commands.ts';
import { groupStyle, groupLooked } from './group-looks.ts';
import { cityNamesSize, citySizes, nameSeen, peopleLabel } from './name-looks.ts';
import { countryLookOf, effectListOf, layerLookOf, type CountryLook, type LookPreset } from '../render-engine/country-look.ts';
import { DEFAULT_BORDER, borderStyleOf, layerBordersOf, type BorderStyle } from '../render-engine/border-look.ts';
import { LABEL_PLACE_KEYS, resolveLabelStyle } from '../render-engine/label-style.ts';
import { featureColor, featureStyle, isFeatureKind, type FeatureKind } from '../render-engine/feature-style.ts';
import { lookKind, lookNamed, ownOver, wearersOf, type LookKind, type NamedLook, type Settings, type Wearer } from './looks-store.ts';

export type LookedKind = 'country' | 'city' | 'person' | 'area' | 'line' | 'point';
/** A look: each part it holds, with its settings by name ("width", "fill.asset", "glow:0.size"). One not said is left as each thing has it. */
export interface PartLook { parts: Record<string, Settings> }
/** The things that wear such looks; `layer`: the one whose looks a country without its own is drawn with. */
export type Looked = 'entity' | 'group' | 'layer' | 'feature' | 'names' | 'cities' | 'people';
type Obj = Record<string, unknown>;
const plain = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);

// ---- What each part is

/** `keys`: single settings of the style, by name, with what they are where none is said. `whole`: a thing of several settings (a border, a picture), kept or replaced as one. */
interface Part {
  name: string;
  keys?: Array<{ n: string; at: string[]; def?: unknown }>;
  whole?: { at: string; prefix: string; defs: Obj };
  /** Settings each alone, some of them one's own (a name's text and place). */
  open?: { at: string; but: readonly string[] };
  effects?: string[];
  border?: 'border' | 'coast';
}
const key = (n: string, def?: unknown, ...at: string[]) => ({ n, at: at.length ? at : [n], def });
const COLOUR: Part = { name: 'Colour' }, FX: Part = { name: 'Effects', effects: ['look', 'effects'] }, FX_OWN: Part = { name: 'Effects', effects: ['effects'] };
const ICON = { at: 'icon', prefix: 'icon', defs: { set: '', asset: '', look: 'plain', size: 1, turn: 'auto' } };
/** (D7008) A name's letters, of whatever kind: each setting alone; its text and its place are its own. */
const NAME: Part = { name: 'Name', open: { at: 'label', but: ['text', 'effects', ...LABEL_PLACE_KEYS] }, effects: ['label', 'effects'] }, NAME_SHOWN: Part = { ...NAME, keys: [key('showName')] };
/** What each kind of thing's look can hold, in the order of the panel's strip. */
export const PARTS: Record<LookedKind, Record<string, Part>> = {
  country: {
    fill: { name: 'Fill', keys: [key('opacity', undefined, 'look', 'opacity')], whole: { at: 'fill', prefix: 'fill', defs: { kind: '', asset: '', fit: 'fill', pieces: 'auto', gapKm: 500, tileSize: 120, play: 'loop', speed: 1, start: 0, off: false } } },
    border: { name: 'Border', border: 'border' }, coast: { name: 'Coast', border: 'coast' },
    effects: { ...FX, keys: [key('elevation', undefined, 'look', 'elevation')] },
    name: NAME, colour: COLOUR,
  },
  city: {
    dot: { name: 'Dot', keys: [key('dot', 'all', 'cityLook', 'dot'), key('dotScale', undefined, 'cityLook', 'dotScale'), key('alwaysShown', false)] }, effects: FX,
    name: NAME, symbol: { name: 'Symbol', whole: ICON }, colour: COLOUR,
  },
  person: { marker: { name: 'Marker', keys: [key('markerSize', 1)], whole: ICON }, effects: FX, name: NAME, route: { name: 'Route', keys: [key('route', '')] }, colour: COLOUR },
  area: { line: { name: 'Line', keys: [key('width'), key('dash')] }, fill: { name: 'Fill', keys: [key('fillOpacity'), key('hatch')] }, effects: FX_OWN, name: NAME_SHOWN, colour: COLOUR },
  line: { line: { name: 'Line', keys: [key('look'), key('width'), key('dash')] }, ends: { name: 'Ends and marks', keys: [key('arrow'), key('teeth'), key('flow'), key('flowSpeed')] }, effects: FX_OWN, name: NAME_SHOWN, colour: COLOUR },
  point: { symbol: { name: 'Symbol', keys: [key('symbol'), key('size')] }, effects: FX_OWN, name: NAME_SHOWN, colour: COLOUR },
};
/** The parts of it that a group, a layer of countries, all names, all cities, all people can wear. */
const FEWER: Record<string, string[]> = { group: ['fill', 'border', 'coast', 'effects', 'name', 'colour'], layer: ['border', 'coast', 'effects'], names: ['name'], cities: ['dot', 'effects', 'name'], people: ['name'] };
/** What is of a whole kind: where it is kept, whose looks it wears, its name. */
const WHOLE: Record<string, { meta: string; kind: LookedKind; one: string; all: string }> = { names: { meta: 'label_style', kind: 'country', one: 'every name', all: 'All names' }, cities: { meta: 'city_style', kind: 'city', one: 'every city', all: 'All cities' }, people: { meta: 'people_style', kind: 'person', one: 'every person', all: 'All people' } };

/** Which kind of look a thing can wear (null: none). */
export function lookedKind(w: World, at: Wearer): LookedKind | null {
  if (WHOLE[at.on]) return WHOLE[at.on].kind;
  if (at.on === 'group') return w.get('entity_group', at.id) ? 'country' : null;
  if (at.on === 'entity') { const t = w.get('entity', at.id)?.type_id; return t === 'polity' || t === 'faction' ? 'country' : t === 'settlement' ? 'city' : t === 'character' ? 'person' : null; }
  const k = at.on === 'feature' ? w.get('layer', w.get('feature', at.id)?.layer_id ?? '')?.kind : at.on === 'layer' ? w.get('layer', at.id)?.kind : undefined;
  return k === 'partition' && at.on === 'layer' ? 'country' : k && isFeatureKind(k) ? k : null;
}
/** The parts a thing can wear a look in. */
export function partsFor(w: World, at: Wearer): string[] {
  const kind = lookedKind(w, at);
  if (!kind) return [];
  const all = Object.keys(PARTS[kind]);
  return at.on === 'layer' && kind !== 'country' ? all : FEWER[at.on] ? all.filter((p) => FEWER[at.on].includes(p)) : all;
}

// ---- Effects as settings by name: which there are, in their order ("fx"), and each one's ("glow:0.size")

function fxOut(list: unknown, out: Settings): void {
  const seen: Record<string, number> = {}, order: string[] = [];
  for (const e of effectListOf(list) as unknown as Obj[]) {
    const kind = String(e.kind), id = `${kind}:${(seen[kind] = (seen[kind] ?? -1) + 1)}`;
    order.push(id);
    for (const [k, v] of Object.entries(e)) if (k !== 'kind' && v !== undefined) out[`${id}.${k}`] = v;
  }
  out.fx = order.join('|');
}
const fxIn = (s: Settings): Obj[] => String(s.fx ?? '').split('|').filter(Boolean).map((id) => ({ kind: id.split(':')[0], ...Object.fromEntries(Object.entries(s).filter(([k]) => k.startsWith(`${id}.`)).map(([k, v]) => [k.slice(id.length + 1), v])) }));

// ---- A thing's style, read and written

const TABLE = { entity: 'entity', group: 'entity_group', layer: 'layer', feature: 'feature' } as const;
const rowOf = (w: World, at: Wearer) => w.get(TABLE[at.on as 'entity'] ?? 'entity', at.id) as (Obj & { style: string; color?: string; name: string }) | undefined;
const USUAL = 'looks_usual';
const usual = (w: World): Record<string, Record<string, string>> => parseJSON(w.get('meta', USUAL)?.value ?? '{}', {}) ?? {};
const styles = new WeakMap<object, Obj>();
/** (Never changed: read for many, written on a copy.) */
function styleOf(row: { style?: string } | undefined): Obj {
  if (!row) return {};
  let s = styles.get(row);
  if (!s) styles.set(row, (s = parseJSON<Obj>(row.style || '{}', {}) ?? {}));
  return s;
}
/** What a thing keeps its looks in, as a country's or a city's own style is laid out: a layer's and those of all names and cities are told in the same words. */
function styleAs(w: World, at: Wearer): Obj {
  if (at.on === 'names') return { label: generalLabelStyle(w) };
  if (at.on === 'cities') { const c = cityStyle(w), size = cityNamesSize(c); return { cityLook: { dot: c.dotStyle === 'map' ? 'all' : c.dotStyle, ...(c.dotSize !== 1 ? { dotScale: c.dotSize } : {}) }, ...(c.effects ? { look: { effects: c.effects } } : {}), ...(c.label || size !== 1 ? { label: { ...c.label, ...(size !== 1 || c.label?.sizeScale !== undefined ? { sizeScale: size } : {}) } } : {}) }; }
  if (at.on === 'people') return { label: peopleLabel(w) };
  return told(w, at, styleOf(rowOf(w, at)));
}
/** A stored style in those words: a layer's borders, and a city's sizes as they are seen. */
function told(w: World, at: Wearer, st: Obj): Obj {
  if (at.on === 'layer') return bordersAs(st);
  return at.on === 'entity' && plain(st.cityLook) ? citySizes(cityStyle(w), st) : st;
}
const deep = (o: Obj, at: string[]): unknown => { let v: unknown = o; for (const k of at) v = plain(v) ? v[k] : undefined; return v; };

/** The settings one part of a style has (null: none of its own there). */
function settingsAt(st: Obj, p: Part): Settings | null {
  const out: Settings = {};
  let own = false;
  if (p.border) { const b = borderStyleOf(st[p.border]); return b && { ...b }; }
  for (const k of p.keys ?? []) { const v = deep(st, k.at); if (v !== undefined && v !== null && v !== k.def) { out[k.n] = v; own = true; } else if (k.def !== undefined) out[k.n] = k.def; }
  if (p.whole) { const v = st[p.whole.at]; if (plain(v)) { own = true; for (const [k, d] of Object.entries(p.whole.defs)) out[`${p.whole.prefix}.${k}`] = v[k] ?? d; } }
  if (p.open) { const v = st[p.open.at]; if (plain(v)) for (const [k, x] of Object.entries(v)) if (!p.open.but.includes(k) && x !== undefined && x !== null) { out[k] = x; own = true; } }
  if (p.effects) { const v = deep(st, p.effects); if (Array.isArray(v)) { fxOut(v, out); own = true; } }
  return own ? out : null;
}
/** One part of a thing, by its settings (null: none of its own). */
export function partOf(w: World, at: Wearer, part: string): Settings | null {
  const kind = lookedKind(w, at), p = kind && PARTS[kind][part];
  if (!p) return null;
  if (part !== 'colour') return settingsAt(styleAs(w, at), p);
  const row = rowOf(w, at), st = styleOf(row);
  if (at.on === 'feature' || at.on === 'layer') return typeof st.color === 'string' && st.color ? { color: st.color } : null;
  if (!row?.color || (at.on === 'group' && !st.colorMembers) || (kind === 'city' && !(st.cityLook as Obj | undefined)?.colored)) return null;
  return { color: row.color };
}

/** The look a country without one of its own is drawn with: that of its layer. */
function layerBase(w: World, layer?: string): CountryLook {
  const of = (id?: string) => layerLookOf(styleOf(w.get('layer', id ?? '')).look), l = of(layer) ?? (layer ? null : w.all('layer').filter((x) => x.kind === 'partition').map((x) => of(x.id)).find((x) => x) ?? null);
  return l ? { elevation: l.elevation, opacity: l.opacity, effects: l.effects } : { elevation: 0, opacity: 1, effects: [] };
}

/** One part of a thing as it is seen now, whether that is its own or not: what a look made on it holds. */
export function partSeen(w: World, at: Wearer, part: string): Settings {
  const kind = lookedKind(w, at)!, own = partOf(w, at, part), p = PARTS[kind][part], row = rowOf(w, at);
  if (at.on === 'feature' || at.on === 'layer' && kind !== 'country') {
    const layer = at.on === 'feature' ? w.get('layer', (row as { layer_id?: string } | undefined)?.layer_id ?? '') : undefined, k = kind as FeatureKind, below = at.on === 'feature' ? layer?.style : row?.style, mine = at.on === 'feature' ? row?.style : undefined;
    if (part === 'colour') return { color: featureColor(k, below, mine, w.get('entity', (row as { entity_id?: string } | undefined)?.entity_id ?? '')?.color) };
    const seen = settingsAt(featureStyle(k, below, mine) as Obj, p) ?? (p.effects && !p.open ? { fx: '' } : {});
    return p.open && Object.keys(seen).every((n) => n === 'showName') ? { ...plainLetters(w, at), ...seen } : seen;
  }
  if (own) return own;
  if (part === 'colour') return { color: row?.color ?? cityStyle(w).color };
  if (p.border) return { ...(borderStyleOf((group(w, at)?.[p.border])) ?? layerBordersOf(styleOf(w.get('layer', at.layer ?? '')).borders)?.[p.border === 'border' ? 'between' : 'coast'] ?? DEFAULT_BORDER) };
  if (kind === 'country' && at.on === 'entity' && part === 'effects') return settingsAt({ look: layerBase(w, at.layer) }, p)!;
  if (part === 'fill') return { opacity: (at.on === 'entity' ? layerBase(w, at.layer) : null)?.opacity ?? 1 };
  // (Letters none of its own: as they are written, so that those given the look are written alike.)
  if (p.open && kind !== 'country') return plainLetters(w, at);
  if (p.open) { const all = generalLabelStyle(w), from = group(w, at)?.label, fx = (from as Obj | undefined)?.effects ?? all.effects; return settingsAt({ label: { ...resolveLabelStyle(all, from), ...(fx ? { effects: fx } : {}) } }, p) ?? {}; }
  if (part === 'effects') return settingsAt({ look: { effects: kind === 'city' ? cityStyle(w).effects ?? [] : [] } }, p)!;
  // (All settings that have a usual value, at it.)
  return Object.fromEntries((p.keys ?? []).filter((k) => k.def !== undefined).map((k) => [k.n, k.def]));
}
/** The letters of a name with none of its own, for a look: how it is written and how large; its font and outline as all of its kind until said. */
function plainLetters(w: World, at: Wearer): Settings {
  const s = nameSeen(w, WHOLE[at.on] ? { table: at.on as 'cities', ids: [] } : { table: at.on as 'entity', ids: [at.id] }), all = at.on === 'entity' ? (lookedKind(w, at) === 'city' ? cityStyle(w).label : peopleLabel(w)) : undefined;
  return { italic: s.italic, uppercase: s.uppercase, letterSpacing: s.letterSpacing, sizeScale: s.sizeScale, color: s.color, ...settingsAt({ label: all }, NAME) };
}
const group = (w: World, at: Wearer) => { const id = at.on === 'entity' ? w.get('entity', at.id)?.group_id : null, g = groupLooked(w, id); return g && groupStyle(g); };

/** The style with one part of it other (null: none of its own there). `was`: what it keeps of itself. */
function withPart(st: Obj, p: Part, s: Settings | null, base: () => CountryLook, set: number): Obj {
  const out = { ...st };
  if (p.border) {
    if (!s) delete out[p.border]; else out[p.border] = { ...borderStyleOf(s)!, set };
    return out;
  }
  const inLook = p.keys?.some((k) => k.at[0] === 'look' && k.at.length > 1) ? p.keys.find((k) => k.at[0] === 'look')!.n : null;
  if (inLook) {
    // (Elevation, strength and effects are one look, instead of the layer's: a part given keeps the rest as it is seen.)
    const b = base(), had = countryLookOf(st.look), next = { ...(plain(st.look) ? st.look : {}), ...(had ?? b) } as unknown as Obj;
    next[inLook] = s && s[inLook] !== undefined ? s[inLook] : s ? next[inLook] : (b as unknown as Obj)[inLook];
    if (p.effects) next.effects = s && s.fx !== undefined ? fxIn(s) : s ? next.effects : b.effects;
    const same = JSON.stringify(countryLookOf(next)) === JSON.stringify(countryLookOf(b));
    if (!s && same) delete out.look; else if (s ? Object.keys(s).some((k) => k === inLook || k === 'fx') : had) out.look = next;
  } else {
    for (const k of p.keys ?? []) {
      const v = s?.[k.n], [a, b] = k.at, none = v === undefined || v === null || v === k.def;
      if (!b) { if (none) delete out[a]; else out[a] = v; continue; }
      const { [b]: _was, ...rest } = plain(out[a]) ? out[a] as Obj : {}, to = none ? rest : { ...rest, [b]: v };
      if (Object.keys(to).length) out[a] = to; else delete out[a];
    }
    if (p.effects) {
      const [a, b] = p.effects, list = s?.fx !== undefined ? fxIn(s) : null;
      if (!b) { if (list) out[a] = list; else delete out[a]; }
      else if (a === 'look') { if (list) out.look = { elevation: 0, opacity: 1, ...(plain(out.look) ? out.look : {}), effects: list }; else delete out.look; }
      else { const { effects: _e, ...rest } = plain(out[a]) ? out[a] as Obj : {}, to = list ? { ...rest, effects: list } : rest; if (Object.keys(to).length) out[a] = to; else delete out[a]; }
    }
  }
  if (p.whole) {
    const { at, prefix, defs } = p.whole, v = s && s[`${prefix}.${Object.keys(defs)[0]}`] !== undefined ? s : null, had = plain(st[at]) ? st[at] as Obj : {};
    // (What was kept without its usual value said stays so.)
    if (v) out[at] = Object.fromEntries([...new Set([...Object.keys(had).filter((k) => !(k in defs)), ...Object.keys(defs)])].flatMap((k) => { const x = k in defs ? v[`${prefix}.${k}`] : had[k]; return x === undefined || x === '' || x === false || (x === defs[k] && had[k] === undefined) ? [] : [[k, x]]; }));
    else delete out[at];
  }
  if (p.open) {
    const { at, but } = p.open, had = plain(out[at]) ? out[at] as Obj : {}, stays = Object.fromEntries(Object.entries(had).filter(([k]) => but.includes(k)));
    const to = { ...stays, ...Object.fromEntries(Object.entries(s ?? {}).filter(([k, v]) => k !== 'fx' && !k.includes(':') && !p.keys?.some((x) => x.n === k) && v !== undefined && v !== null)) };
    if (Object.keys(to).length) out[at] = to; else delete out[at];
  }
  return out;
}

const sets = new WeakMap<Tx, number>();
/** The number of a border set now: over every one set before it, and one for all given in the same step. */
function setNow(tx: Tx): number {
  let n = sets.get(tx);
  if (n === undefined) {
    n = 0;
    for (const t of ['entity', 'entity_group'] as const) for (const r of tx.world.rows(t)) if (r.style?.includes('"set"')) for (const k of ['border', 'coast']) n = Math.max(n, Number((styleOf(r)[k] as Obj | undefined)?.set) || 0);
    sets.set(tx, ++n);
  }
  return n;
}

const marksIn = (st: Obj): Record<string, string> => (plain(st.wears) ? st.wears as Record<string, string> : {});
/** The looks a thing bears the mark of, by part; also of looks no longer there. */
const marksOf = (w: World, at: Wearer): Record<string, string> => (WHOLE[at.on] ? usual(w)[at.on] ?? {} : marksIn(styleOf(rowOf(w, at))));

function writePart(tx: Tx, at: Wearer, part: string, s: Settings | null, look: string | null, quiet?: boolean): void {
  const w = tx.world, kind = lookedKind(w, at), p = kind && PARTS[kind][part];
  if (!p || !partsFor(w, at).includes(part)) return;
  const marks = marksOf(w, at), { [part]: was, ...others } = marks, wears = look ? { ...others, [part]: look } : others;
  const now = partOf(w, at, part), change = JSON.stringify(sorted(now)) !== JSON.stringify(sorted(s && Object.keys(s).length ? s : null));
  if (WHOLE[at.on]) {
    if (change) {
      const next = withPart(styleAs(w, at), p, s, () => ({ elevation: 0, opacity: 1, effects: [] }), 0), c = next.cityLook as { dot?: string; dotScale?: number } | undefined, fx = (next.look as Obj | undefined)?.effects, label = plain(next.label) && Object.keys(next.label).length ? next.label : undefined;
      const { effects: _e, label: _l, ...plainCity } = cityStyle(w);
      put(tx, WHOLE[at.on].meta, at.on === 'names' ? label ?? {} : at.on === 'people' ? (label ? { label } : {})
        : { ...plainCity, dotStyle: c?.dot && c.dot !== 'all' ? c.dot : 'map', dotSize: c?.dotScale ?? 1, nameSize: 1, ...(Array.isArray(fx) && fx.length ? { effects: fx } : {}), ...(label ? { label } : {}) });
    }
    if (was !== wears[part]) put(tx, USUAL, { ...usual(w), [at.on]: wears });
    return;
  }
  const row = rowOf(w, at)!, had = styleOf(row);
  let st = { ...had }, color: string | undefined;
  if (part === 'colour') {
    const c = typeof s?.color === 'string' ? s.color : null;
    if (at.on === 'feature' || at.on === 'layer') { if (c) st.color = c; else delete st.color; }
    else {
      if (c && (row.color !== c || !now)) color = c;
      if (kind === 'city') { const { colored: _c, ...rest } = (st.cityLook ?? {}) as Obj; if (c) st.cityLook = { ...rest, colored: true }; else if (Object.keys(rest).length) st.cityLook = rest; else delete st.cityLook; }
      else if (c && change) { if (at.on === 'group') st.colorMembers = true; else st.ownColor = true; }
    }
  } else if (change) {
    if (at.on === 'layer' && p.border) {
      const b = layerBordersOf(st.borders) ?? { between: null, coast: null, pairs: [] }, next = { ...b, [p.border === 'border' ? 'between' : 'coast']: s ? borderStyleOf(s) : null };
      if (next.between || next.coast || next.pairs.length) st.borders = next; else delete st.borders;
    } else {
      // (Of two neighbours' borders the one given last is drawn; one that only takes a look for what it had stays where it was.)
      const set = p.border ? Number((had[p.border] as Obj | undefined)?.set) || 0 : 0;
      // (A city's size set before D7008 is moved, with the part it is in.)
      if (kind === 'city' && at.on === 'entity' && (part === 'name' || part === 'dot') && plain(st.cityLook)) { const { [part === 'name' ? 'nameSize' : 'dotSize']: _old, ...rest } = st.cityLook; if (Object.keys(rest).length) st.cityLook = rest; else delete st.cityLook; }
      st = withPart(st, p, s, () => (at.on === 'entity' && kind === 'country' ? layerBase(w, at.layer) : { elevation: 0, opacity: 1, effects: [] }), p.border && s ? (quiet || (now && look && was === look) ? set : setNow(tx)) : set);
    }
  }
  delete st.wears;
  if (Object.keys(wears).length) st.wears = wears;
  const style = JSON.stringify(st);
  if (style !== row.style || (color !== undefined && color !== row.color)) tx.patch(TABLE[at.on as 'entity'], at.id, { style, ...(color !== undefined ? { color } : {}) });
}
const sorted = (v: unknown): unknown => (Array.isArray(v) ? v.map(sorted) : plain(v) ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, sorted(v[k])])) : v);
function put(tx: Tx, k: string, v: Obj): void {
  const value = JSON.stringify(v), had = tx.world.get('meta', k);
  if (!had) tx.insert('meta', { key: k, value }); else if (had.value !== value) tx.update('meta', { key: k, value });
}

// ---- The six kinds of look

const NOUN: Record<string, [string, string]> = { country: ['country', 'countries'], city: ['city', 'cities'], person: ['person', 'people'], area: ['area', 'areas'], line: ['line', 'lines'], point: ['point', 'points'] };
export const kindWords = (kind: string, n: number): string => NOUN[kind]?.[n === 1 ? 0 : 1] ?? 'things';
const parted = (v: PartLook): string[] => Object.keys(v.parts);

function kindOf(id: LookedKind): LookKind<PartLook> {
  return {
    id,
    clean(v) {
      const parts = (v as Partial<PartLook> | null)?.parts;
      if (!plain(parts)) return null;
      const out: PartLook = { parts: {} };
      for (const p of Object.keys(PARTS[id])) if (plain(parts[p])) out.parts[p] = Object.fromEntries(Object.entries(parts[p] as Obj).filter(([, x]) => x !== undefined));
      // (A look of cities made before D7008: its sizes, beside all cities' then, are what they say now.)
      if (id === 'city') for (const [p, old, now] of [['dot', 'dotSize', 'dotScale'], ['name', 'nameSize', 'sizeScale']]) { const x = out.parts[p]; if (x && old in x) { const { [old]: v, ...rest } = x; out.parts[p] = v === 1 || now in rest ? rest : { ...rest, [now]: v }; } }
      return parted(out).length ? out : null;
    },
    settings: (v) => Object.fromEntries(Object.entries(v.parts).flatMap(([p, s]) => Object.entries(s).map(([k, x]) => [`${p}/${k}`, x]))),
    over(v, some) {
      const parts = Object.fromEntries(Object.entries(v.parts).map(([p, s]) => [p, { ...s }]));
      for (const [n, x] of Object.entries(some)) { const i = n.indexOf('/'), p = n.slice(0, i), k = n.slice(i + 1); if (!parts[p]) continue; if (x === undefined) delete parts[p][k]; else parts[p][k] = x; }
      return { parts };
    },
    parts: parted,
    only: (v, part) => ({ parts: v.parts[part] ? { [part]: v.parts[part] } : {} }),
    takes: (w, at) => (lookedKind(w, at) === id ? partsFor(w, at) : []),
    // (A picture or a symbol is replaced whole, the letters of a name, and effects with their order: nothing of the one there stays with it. Whether a name shows is each one's own.)
    apart: (n) => { const [p, k] = n.split('/'), whole = PARTS[id][p]?.whole?.prefix; if (PARTS[id][p]?.open) return k === 'hidden' || k === 'showName' ? null : `${p}/`; return whole && k.startsWith(`${whole}.`) ? `${p}/${whole}.` : k === 'fx' || k.includes(':') ? `${p}/fx` : null; },
    marked(w) {
      const out: Array<{ at: Wearer; look: string }> = [];
      const from = (on: Looked, ids: Iterable<[string, Record<string, string>]>) => { for (const [i, marks] of ids) for (const [part, look] of Object.entries(marks)) if (look) out.push({ at: { on, id: i, part }, look }); };
      const rows = (t: 'entity' | 'entity_group' | 'layer' | 'feature'): Array<[string, Record<string, string>]> => (w.rows(t) as ReadonlyArray<{ id: string; style?: string }>).filter((r) => r.style?.includes('"wears"')).map((r) => [r.id, marksIn(styleOf(r))]);
      // (All six kinds' at once would be read six times: told apart by the kind of the thing.)
      const mine = (on: Looked, l: Array<[string, Record<string, string>]>) => l.filter(([i]) => lookedKind(w, { on, id: i }) === id);
      if (id === 'country' || id === 'city' || id === 'person') from('entity', mine('entity', rows('entity'))); else from('feature', mine('feature', rows('feature')));
      if (id === 'country') from('group', rows('entity_group'));
      if (id !== 'city' && id !== 'person') from('layer', mine('layer', rows('layer')));
      for (const on of Object.keys(WHOLE) as Looked[]) if (WHOLE[on].kind === id && usual(w)[on]) from(on, [['', usual(w)[on]]]);
      return out;
    },
    read: (w, at) => (at.part && (WHOLE[at.on] || rowOf(w, at)) ? { parts: { [at.part]: partOf(w, at, at.part) ?? {} } } : null),
    write(tx, at, v, look, quiet) { if (at.part) writePart(tx, at, at.part, v ? v.parts[at.part] ?? {} : null, look, quiet); },
    nameOf: (w, at) => (WHOLE[at.on] ? WHOLE[at.on].one : `"${rowOf(w, at)?.name || 'Unnamed'}"`),
    words: (n) => kindWords(id, n),
    ...(id === 'country' ? { saved: savedLooks, forget } : {}),
  };
}

// ---- The looks saved before there were looks with names (D185): a country's effects, elevation and strength

const PRESETS = 'look_presets';
/** One saved so, as a look: it holds effects, and the fill where its strength is not the whole. */
export const fromPreset = (l: CountryLook): PartLook => ({ parts: { effects: settingsAt({ look: l }, PARTS.country.effects)!, ...(l.opacity < 1 ? { fill: { opacity: l.opacity } } : {}) } });
function savedLooks(w: World): Array<NamedLook<PartLook>> {
  const raw = w.get('meta', PRESETS)?.value;
  if (!raw) return [];
  return (parseJSON<LookPreset[]>(raw, []) ?? []).flatMap((p) => { const look = countryLookOf(p?.look); return look && typeof p.id === 'string' && typeof p.name === 'string' ? [{ id: p.id, name: p.name, kind: 'country', value: fromPreset(look), used: 0 }] : []; });
}
/** One of them taken over among the looks with names: no longer kept twice. */
function forget(tx: Tx, id: string): void {
  const raw = tx.world.get('meta', PRESETS)?.value, list = raw ? parseJSON<LookPreset[]>(raw, []) ?? [] : [];
  if (!list.some((p) => p?.id === id)) return;
  const value = JSON.stringify(list.filter((p) => p?.id !== id));
  tx.update('meta', { key: PRESETS, value });
}

export const PART_LOOKS: Record<LookedKind, LookKind<PartLook>> = { country: lookKind(kindOf('country')), city: lookKind(kindOf('city')), person: lookKind(kindOf('person')), area: lookKind(kindOf('area')), line: lookKind(kindOf('line')), point: lookKind(kindOf('point')) };
export const isPartLook = (l: NamedLook | undefined): l is NamedLook<PartLook> => !!l && l.kind in PART_LOOKS;

/** A part with nothing of its own, in its settings' usual words. */
const usualOf = (p: Part): Settings => Object.fromEntries((p.keys ?? []).filter((k) => k.def !== undefined).map((k) => [k.n, k.def]));
/** The look a thing wears in a part (undefined: none, or one no longer there), and what is otherwise on it. */
export function wornIn(w: World, at: Wearer, part: string): { look: NamedLook<PartLook>; changed: string[] } | undefined {
  const look = lookNamed<PartLook>(w, marksOf(w, at)[part]), kind = lookedKind(w, at);
  if (!look || look.kind !== kind || !look.value.parts[part]) return undefined;
  const a = { parts: { [part]: look.value.parts[part] } }, b = { parts: { [part]: partOf(w, at, part) ?? usualOf(PARTS[kind][part]) } }, k = PART_LOOKS[kind], says = k.settings(a);
  return { look, changed: Object.keys(ownOver(k, a, b)).filter((n) => { const g = k.apart!(n); return says[n] !== undefined || (!!g && Object.keys(says).some((x) => says[x] !== undefined && k.apart!(x) === g)); }) };
}

/** (D7009) A thing as a small picture draws it: what is its own, in the colour it has on the map (`color`: with its group's looks). */
export function pictured(w: World, at: Wearer, color?: string): PartLook {
  const shape = at.on === 'feature', parts: Record<string, Settings> = {};
  for (const p of partsFor(w, at)) { const s = p === 'name' ? null : shape ? partSeen(w, at, p) : partOf(w, at, p); if (s) parts[p] = s; }
  if (!shape && lookedKind(w, at) !== 'city') parts.colour = { color: color ?? rowOf(w, at)?.color };
  else if (!shape && !parts.colour) parts.colour = { color: cityStyle(w).color };
  return { parts };
}
const wearings = new WeakMap<object, { of: string; is: { looks: string[]; byHand: boolean } }>();
/** (D7009) The looks a thing wears, each once, and whether anything else of its looks is set on it by hand (its colour aside: every country has one). */
export function wearing(w: World, at: Wearer): { looks: string[]; byHand: boolean } {
  const row = rowOf(w, at), of = `${w.serial}|${w.tableRevision('meta')}`, had = row && wearings.get(row);
  if (!row || had?.of === of) return had?.is ?? { looks: [], byHand: false };
  const looks: string[] = [];
  let byHand = false;
  if ((row.style ?? '{}') !== '{}') for (const p of partsFor(w, at)) {
    const worn = wornIn(w, at, p);
    if (worn) { if (!looks.includes(worn.look.id)) looks.push(worn.look.id); if (worn.changed.length) byHand = true; } else if (p !== 'colour' && partOf(w, at, p)) byHand = true;
  }
  const is = { looks, byHand };
  wearings.set(row, { of, is });
  return is;
}

/** Nothing of its own again on things, in some parts (their looks there taken off with it). */
export function bareParts(w: World, at: Wearer[], parts: string[], name: string): CommandResult {
  return run(w, `${at.length === 1 ? nameOfThing(w, at[0]) : `${at.length} ${kindWords(lookedKind(w, at[0]) ?? '', at.length)}`}: ${name}`, (tx) => { for (const a of at) for (const p of parts) writePart(tx, a, p, null, null); });
}
const nameOfThing = (w: World, at: Wearer) => (WHOLE[at.on] ? WHOLE[at.on].all : `"${rowOf(w, at)?.name || 'Unnamed'}"`);
/** A thing's own row as it stands, and one put back so (a look in hand pressed a second time). */
export interface ThingRow { on: string; row: Record<string, unknown> }
export const thingRows = (w: World, at: Wearer): ThingRow[] => { const row = rowOf(w, at); return row ? [{ on: at.on, row: { ...row } as Record<string, unknown> }] : []; };
export function putBack(w: World, rows: ThingRow[], label: string): CommandResult {
  const table: Record<string, 'entity' | 'entity_group' | 'layer' | 'feature'> = { entity: 'entity', group: 'entity_group', layer: 'layer', feature: 'feature' };
  // (Its look only: its colour and its style.)
  return run(w, label, (tx) => { for (const { on, row } of rows) { const now = rowOf(w, { on, id: String(row.id) }) as Record<string, unknown> | undefined; if (table[on] && now) tx.update(table[on], { ...now, ...('color' in row ? { color: row.color } : {}), style: row.style } as never); } });
}
/** Things that have in a part what the first of them has (made alike): in the look it wears there, too. */
export function markedAs(w: World, first: Wearer, others: Wearer[], parts: string[], r: CommandResult): CommandResult {
  const more = run(w, r.label, (tx) => {
    for (const p of parts) {
      const has = partOf(w, first, p), look = marksOf(w, first)[p] ?? null;
      for (const at of others) if ((marksOf(w, at)[p] ?? null) !== look && JSON.stringify(sorted(partOf(w, at, p))) === JSON.stringify(sorted(has))) writePart(tx, at, p, has, look);
    }
  });
  return { ...r, diffs: [...r.diffs, ...more.diffs] };
}
/** A look's parts as they are on a stand-in or on a thing that wears it whole; effects all taken away are none, not those of its layer. */
export function readParts(w: World, at: Wearer, parts: string[]): PartLook {
  const kind = lookedKind(w, at);
  return { parts: Object.fromEntries(parts.map((p) => [p, partOf(w, at, p) ?? (kind && PARTS[kind][p]?.effects && !PARTS[kind][p].open ? { fx: '' } : {})])) };
}

/** What a change that is no giving of a look leaves of the marks: where a thing has nothing of its own any more in a part, it wears no look there. */
export function tidied(w: World, r: CommandResult): CommandResult {
  const TO: Record<string, Looked> = { entity: 'entity', entity_group: 'group', layer: 'layer', feature: 'feature' }, off: Wearer[] = [], seen = new Set<string>();
  for (const d of r.diffs) {
    const on = TO[d.table], b = d.before as { id: string; style?: string } | null;
    if (!on || !b || !d.after || !b.style?.includes('"wears"') || seen.has(`${on}${b.id}`)) continue;
    seen.add(`${on}${b.id}`);
    const kind = lookedKind(w, { on, id: b.id });
    if (kind) for (const part of Object.keys(marksIn(styleOf(b)))) if (part !== 'colour' && PARTS[kind][part] && settingsAt(told(w, { on, id: b.id }, styleOf(b)), PARTS[kind][part]) && !partOf(w, { on, id: b.id }, part)) off.push({ on, id: b.id, part });
  }
  for (const d of r.diffs) {
    const k = d.table === 'meta' ? ({ label_style: 'names', city_style: 'cities', people_style: 'people' } as const)[(d.before as { key?: string } | null)?.key ?? ''] : undefined;
    if (k) for (const part of Object.keys(marksOf(w, { on: k, id: '' }))) if (!partOf(w, { on: k, id: '' }, part)) off.push({ on: k, id: '', part });
  }
  if (!off.length) return r;
  const more = run(w, r.label, (tx) => { for (const at of off) writePart(tx, at, at.part!, null, null); });
  return { ...r, diffs: [...r.diffs, ...more.diffs] };
}
const bordersAs = (st: Obj): Obj => (plain(st.borders) ? { ...st, border: st.borders.between ?? undefined, coast: st.borders.coast ?? undefined } : st);

/** The settings a change made on a thing did to the parts of it a look holds: by the look's own names (undefined: taken away). */
export function changedIn(k: LookKind<PartLook>, before: PartLook, after: PartLook): Settings { return ownOver(k, before, after); }

/** A stand-in to design a look on where nothing wears it: a thing of its kind with the look and nothing else, on a copy of the world. Its id. */
export function standIn(w: World, look: NamedLook<PartLook>): { world: World; at: Wearer } {
  const world = w.lookCopy(), id = 'look-stand-in', kind = look.kind as LookedKind, feature = kind === 'area' || kind === 'line' || kind === 'point';
  const at: Wearer = { on: feature ? 'feature' : 'entity', id }, colour = '#8b95a1';
  const row = { style: '{}', name: look.name, notes: '', color: colour, group_id: '', type_id: kind === 'country' ? 'polity' : kind === 'city' ? 'settlement' : 'character' };
  const layer = feature ? w.all('layer').find((l) => l.kind === kind) : undefined;
  if (feature) {
    if (!layer) world.applyDiffs([{ table: 'layer', before: null, after: { ...(w.all('layer')[0] as object), id: 'look-stand-in-layer', kind, style: '{}', visible: 0 } as never }]);
    world.applyDiffs([{ table: 'feature', before: null, after: { ...(w.all('feature')[0] as object ?? {}), id, layer_id: layer?.id ?? 'look-stand-in-layer', entity_id: '', name: look.name, notes: '', style: '{}' } as never }]);
  } else world.applyDiffs([{ table: 'entity', before: null, after: { ...(w.all('entity')[0] as object ?? {}), ...row, id } as never }]);
  run(world, '', (tx) => { for (const [part, s] of Object.entries(look.value.parts)) writePart(tx, { ...at, part }, part, s, look.id); });
  return { world, at };
}

/** How many things wear a look, in words: "9 countries", "all names". */
export function wornWords(w: World, l: NamedLook): string {
  const all = wearersOf(w, l.id), n = all.filter((a) => a.on === 'entity' || a.on === 'feature').length, others = all.filter((a) => a.on !== 'entity' && a.on !== 'feature');
  const more = others.map((a) => (WHOLE[a.on] ? WHOLE[a.on].all.toLowerCase() : a.on === 'group' ? `the group ${w.get('entity_group', a.id)?.name}` : `the layer ${w.get('layer', a.id)?.name}`));
  return [...(n || !more.length ? [n ? `${n} ${kindWords(l.kind, n)}` : 'none'] : []), ...more].join(', ');
}
export type { BorderStyle };
