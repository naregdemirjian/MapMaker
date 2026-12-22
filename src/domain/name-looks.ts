// The names of countries, cities, people, areas, lines and points (D7008): whose name it is, in which letters it is
// seen, and one way to change it, wherever each keeps it: a thing, a group and a layer in the `label` of their style,
// all cities' in the project's style of cities, all people's in a row of their own. Pure.
import type { World } from '../world-model/world.ts';
import { parseJSON } from '../temporal-engine/engine.ts';
import { cityStyle, entityStyle, generalLabelStyle, run, setCityStyle, type CityLook, type CommandResult } from './commands.ts';
import { changeStyles, kept, type Wearers } from './look-commands.ts';
import { groupStyle } from './group-looks.ts';
import { featureStyle, isFeatureKind } from '../render-engine/feature-style.ts';
import { DEFAULT_CITY_STYLE, resolveLabelStyle, type CityStyle, type CountryLabel, type LabelStyle } from '../render-engine/label-style.ts';
import { FEATURE_NAME, NAME_SIZE, baseLetters, cityName, lettersIn, personName } from '../render-engine/own-name.ts';

/** Whose names: things, a group, a layer of areas, lines or points; or those of all cities, or of all people. */
export type NameAt = Wearers | { table: 'cities' | 'people'; ids: [] };
export type NameKind = 'country' | 'city' | 'person' | 'area' | 'line' | 'point';

export function nameKind(w: World, t: NameAt): NameKind {
  if (t.table === 'cities') return 'city';
  if (t.table === 'people') return 'person';
  const id = t.ids[0];
  if (t.table === 'feature' || t.table === 'layer') { const k = w.get('layer', t.table === 'layer' ? id : w.get('feature', id)?.layer_id ?? '')?.kind; return k && isFeatureKind(k) ? k : 'country'; }
  const type = t.table === 'entity' ? w.get('entity', id)?.type_id : undefined;
  return type === 'settlement' ? 'city' : type === 'character' ? 'person' : 'country';
}

/** The letters of all people's names, as stored. */
export const peopleLabel = (w: World): CountryLabel | undefined => parseJSON<{ label?: CountryLabel }>(w.get('meta', 'people_style')?.value ?? '{}', {})?.label;
export function setPeopleLabel(w: World, label: CountryLabel | undefined, what = 'Change all people\'s names'): CommandResult {
  const value = JSON.stringify(label ? { label } : {}), had = w.get('meta', 'people_style');
  return run(w, what, (tx) => { if (!had) { if (label) tx.insert('meta', { key: 'people_style', value }); } else if (had.value !== value) tx.update('meta', { key: 'people_style', value }); });
}

/** The size of all cities' names. */
export const cityNamesSize = (cs: CityStyle): number => cs.label?.sizeScale ?? cs.nameSize;
const round = (v: number) => Math.round(v * 1000) / 1000;
/**
 * A city's style with its sizes as they are seen. Sizes set before D7008 were beside those of all cities ("twice all
 * cities'"); a size is now what it says, whatever all cities have. Until one is moved here it is drawn as it was.
 */
export function citySizes<S extends { cityLook?: unknown; label?: unknown }>(cs: CityStyle, st: S): S {
  const c = st.cityLook as CityLook | undefined;
  if (!c || (c.dotSize === undefined && c.nameSize === undefined)) return st;
  const { dotSize, nameSize, ...rest } = c, label = st.label as CountryLabel | undefined, { cityLook: _c, ...others } = st;
  if (dotSize !== undefined && rest.dotScale === undefined) rest.dotScale = round(cs.dotSize * dotSize);
  return { ...others, ...(Object.keys(rest).length ? { cityLook: rest } : {}), ...(nameSize !== undefined && label?.sizeScale === undefined ? { label: { ...label, sizeScale: round(cityNamesSize(cs) * nameSize) } } : {}) } as S;
}

/** Of a whole kind: not of things with rows of their own. */
export const isWhole = (t: NameAt): t is Extract<NameAt, { ids: [] }> => t.table === 'cities' || t.table === 'people';
const rowOf = (w: World, t: Wearers, id: string) => w.get(t.table, id) as { style: string; color?: string; group_id?: string; layer_id?: string } | undefined;

/** The settings of a name of its own (of the first of several), its size as it is seen. */
export function nameOwn(w: World, t: NameAt, id = (t.ids as string[])[0]): CountryLabel {
  if (isWhole(t)) {
    if (t.table === 'people') return peopleLabel(w) ?? {};
     const cs = cityStyle(w); return { ...(cs.nameSize !== 1 ? { sizeScale: cs.nameSize } : {}), ...cs.label };
  }
  const row = rowOf(w, t, id);
  if (!row) return {};
  if (t.table === 'entity_group') return groupStyle(row).label ?? {};
  const st = parseJSON<{ label?: CountryLabel }>(row.style || '{}', {}) ?? {};
  return (nameKind(w, { table: t.table, ids: [id] }) === 'city' ? citySizes(cityStyle(w), st) : st).label ?? {};
}

/** The letters a name is seen in, all said: its own, else its group's or its layer's, else those of all of its kind. */
export function nameSeen(w: World, t: NameAt, id = (t.ids as string[])[0]): LabelStyle {
  const kind = nameKind(w, isWhole(t) ? t : { table: t.table, ids: [id] }), own = nameOwn(w, t, id);
  if (kind === 'country') { const g = t.table === 'entity' ? w.get('entity_group', w.get('entity', id)?.group_id ?? '') : undefined; return resolveLabelStyle(generalLabelStyle(w), g ? groupStyle(g).label : undefined, own); }
  if (kind === 'city') {
    const cs = cityStyle(w), e = t.table === 'entity' ? w.get('entity', id) : undefined, color = e && entityStyle(e).cityLook?.colored ? e.color : undefined;
    return resolveLabelStyle(baseLetters(cityName(cs), NAME_SIZE.city), { sizeScale: cityNamesSize(cs) }, lettersIn(cs.label), color ? { color } : null, lettersIn(own));
  }
  if (kind === 'person') return resolveLabelStyle(baseLetters(personName(), NAME_SIZE.person), lettersIn(peopleLabel(w)), lettersIn(own));
  const layer = t.table === 'feature' ? w.get('layer', w.get('feature', id)?.layer_id ?? '') : undefined;
  return resolveLabelStyle(baseLetters(FEATURE_NAME, NAME_SIZE.feature), layer ? lettersIn(parseJSON<{ label?: CountryLabel }>(layer.style || '{}', {})?.label) : null, lettersIn(own));
}

/** Whether a name is on the map. */
export function nameShown(w: World, t: NameAt, id = (t.ids as string[])[0]): boolean {
  if (t.table === 'feature' || t.table === 'layer') {
    const kind = nameKind(w, { table: t.table, ids: [id] }), row = rowOf(w, t, id), layer = t.table === 'feature' ? w.get('layer', row?.layer_id ?? '')?.style : row?.style;
    return kind !== 'country' && !!featureStyle(kind as 'area', layer, t.table === 'feature' ? row?.style : undefined).showName;
  }
  const own = nameOwn(w, t, id).hidden, kind = nameKind(w, isWhole(t) ? t : { table: t.table, ids: [id] });
  return !(own ?? (kind === 'city' ? cityStyle(w).label?.hidden : kind === 'person' ? peopleLabel(w)?.hidden : t.table === 'entity' ? groupStyle(w.get('entity_group', rowOf(w, t, id)?.group_id ?? '')).label?.hidden : false));
}

/** The names of everything given changed alike (`fn`: from each one's own settings; nothing left: none of its own). `bare`: as all of its kind again, its size with it. One undo step. */
export function changeName(w: World, t: NameAt, what: string, fn: (label: CountryLabel) => CountryLabel | undefined, bare = false): CommandResult {
  const of = (l: CountryLabel | undefined) => { const n = fn({ ...(l ?? {}) }); return n && kept(n); };
  if (isWhole(t)) {
    if (t.table === 'people') return setPeopleLabel(w, of(peopleLabel(w)), `${what} of all people`);
    const cs = cityStyle(w), label = of(cs.label);
    return { ...setCityStyle(w, { label, ...(label?.sizeScale !== undefined || bare ? { nameSize: 1 } : {}), ...(bare ? { font: DEFAULT_CITY_STYLE.font, haloWidth: DEFAULT_CITY_STYLE.haloWidth } : {}) }), label: `${what} of all cities` };
  }
  return changeStyles(w, t, what, (st) => {
    const { label, cityLook, ...rest } = st, next = of(label), look = cityLook && (bare || next?.sizeScale !== undefined) ? kept({ ...cityLook, nameSize: undefined }) : cityLook;
    return { ...rest, ...(look ? { cityLook: look } : {}), ...(next ? { label: next } : {}) };
  });
}

/** Names shown on the map or not. */
export const showNames = (w: World, t: NameAt, on: boolean): CommandResult => {
  const what = on ? 'Name shown' : 'Name hidden';
  if (t.table === 'feature' || t.table === 'layer') return changeStyles(w, t, what, (st) => ({ ...st, showName: on }) as typeof st);
  // (One whose group, or all of its kind, are hidden is said to be shown.)
  const above = t.table === 'entity' && !nameShown(w, { table: 'entity', ids: t.ids }) && nameOwn(w, t).hidden !== true;
  return changeName(w, t, what, (l) => ({ ...l, hidden: on ? (above ? false : undefined) : true }));
};
