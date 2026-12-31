// The rows of the Cast (D656, D674, D675): countries, people, cities, in order of their names with the user's own groups, or the
// countries by the date viewed (on the map now, gone before it, yet to come), each with its land over time drawn small.
// (Moved here from Lists.tsx, whose panels are made of them.)
import { memo, useRef } from 'react';
import { useStore, store } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import type { World } from '../../world-model/world.ts';
import { lonLatToVec } from '../../geo-kernel/vec.ts';
import { FillSwatch } from '../components/CountryFill.tsx';
import { lookedEntity } from '../../domain/group-looks.ts';
import { openMenu, entityMenu, featureMenu, groupMenu } from '../components/ContextMenu.tsx';
import { showOnMap } from '../go-there.ts';
import { carryThing, intoGroup, takesInto } from '../list-drag.ts';
import { groupTree, groupWithin, heldWithin, isEmptyGroup } from '../../domain/groups.ts';
import { nameMatches } from '../name-match.ts';
import { fmt } from '../inputs.tsx';
import { Fold } from '../components/Icon.tsx';
import { asRow } from '../rows.ts';
import { chapterNow, spanNow } from '../chapter.ts';
import { eventsHere } from '../events-here.ts';
import { landPath, landShort, landUnit, landWords } from '../land.ts';
import { landAt, spellsOf, standAt, type LandChange, type LandLedger, type LandStand } from '../../domain/land-ledger.ts';
import { pins } from '../../domain/pins.ts';
import { statusOf, type Status } from '../../domain/status.ts';
import { StatusMark } from '../status.tsx';
import { compare, type Instant } from '../../core-time/index.ts';
import { featureColor, type FeatureKind } from '../../render-engine/feature-style.ts';
import { isBaseEvent } from '../../world-model/schema.ts';
import { isSpaceMap } from '../../world-model/world-settings.ts';
import { holdersAt } from '../../space/system-standing.ts';

/** Which country each city stands in at the date viewed: worked out once per state of the project and date. */
let cityMemo: { key: string; map: Map<string, string> } | null = null;

const cityFaces = new Map<string, { arr: unknown; lon: number; lat: number; face: number; stamp: number }>();

export function citiesInCountries(s: ReturnType<typeof useStore>): Map<string, string> {
  const w = s.world!;
  const key = `${w.revision}|${s.spaceId}|${s.layerId}|${s.time.day}:${s.time.ms}`;
  if (cityMemo?.key === key) return cityMemo.map;
  const map = new Map<string, string>();
  if (s.layerId) {
    const arr = w.arrangement(s.spaceId);
    for (const c of s.engine!.charactersAt(s.spaceId, s.time)) {
      if (w.get('entity', c.entity)?.type_id !== 'settlement') continue;
      // The parcel a city stands in is looked up once, and again only when that parcel's outline has
      // changed (finding it is the slow part, and most edits are nowhere near most cities).
      let at = cityFaces.get(c.entity);
      if (!at || at.arr !== arr || at.lon !== c.lon || at.lat !== c.lat || !arr.faces.get(at.face)?.is_leaf || arr.faceStamp(at.face) !== at.stamp) {
        const face = arr.locate(lonLatToVec(c.lon, c.lat));
        cityFaces.set(c.entity, (at = { arr, lon: c.lon, lat: c.lat, face, stamp: arr.faceStamp(face) }));
      }
      const owner = s.engine!.valueAtPoint(s.spaceId, s.layerId, lonLatToVec(c.lon, c.lat), s.time, at.face);
      if (owner) map.set(c.entity, owner);
    }
  }
  cityMemo = { key, map };
  return map;
}

export type Ent = ReturnType<World['all']>[number] & { id: string; name: string; type_id: string; group_id?: string | null; color: string; style?: string };
type EntGroup = { id: string; name: string; color: string; sort_order: number; created_seq: number };
type OutlinerItem = { kind: 'group'; g: EntGroup; members: string[]; /** (D7009) How many of them this list shows; how far in it stands. */ shown: number; depth: number } | { kind: 'entity'; e: Ent; depth: number; cities: number };

/**
 * What the lists of countries, characters and cities show, worked out once for each state of it:
 * the things themselves in order of their names, the groups (folders) of the user's own, and each
 * country's cities (at the date viewed). `sig` changes whenever any of it does.
 */
let outlinerMemo: { key: string; value: ReturnType<typeof buildOutlinerLists> } | null = null;

export function outlinerLists(s: ReturnType<typeof useStore>) {
  const w = s.world!;
  const cityIn = citiesInCountries(s); // city -> the country holding the place it stands on
  let where = '';
  for (const [city, country] of cityIn) where += `${city}>${country},`;
  const key = `${w.serial}|${w.tableRevision('entity')}|${w.tableRevision('entity_group')}|${groupTree(w).filter((n) => isEmptyGroup(w, n.id)).map((n) => n.id).join(',')}|${s.collapsed.join(',')}|${where}`;
  if (!outlinerMemo || outlinerMemo.key !== key) outlinerMemo = { key, value: buildOutlinerLists(w, cityIn, s.collapsed, key) };
  return outlinerMemo.value;
}

function buildOutlinerLists(w: World, cityIn: Map<string, string>, collapsed: string[], sig: string) {
  const all = w.all('entity') as Ent[];
  const byName = (a: Ent, b: Ent) => a.name.localeCompare(b.name);
  const political = all.filter((e) => e.type_id === 'polity' || e.type_id === 'faction').sort(byName);
  const characters = all.filter((e) => e.type_id === 'character').sort(byName);
  const others = all.filter((e) => e.type_id !== 'polity' && e.type_id !== 'faction' && e.type_id !== 'body' && e.type_id !== 'character').sort((a, b) => (a.type_id === 'settlement' ? 0 : 1) - (b.type_id === 'settlement' ? 0 : 1) || byName(a, b));
  const groups = groupTree(w);
  const citiesOf = new Map<string, Ent[]>();
  for (const e of all) {
    const owner = e.type_id === 'settlement' ? cityIn.get(e.id) : undefined;
    if (owner && w.get('entity', owner)) { const l = citiesOf.get(owner) ?? []; l.push(e); citiesOf.set(owner, l); }
  }
  for (const l of citiesOf.values()) l.sort(byName);
  const looseOthers = others.filter((e) => !(e.type_id === 'settlement' && cityIn.has(e.id) && w.get('entity', cityIn.get(e.id)!)));
  // (D539, history-57) Places lists every city: those in no country first, then by their country (named in grey).
  const countryName = (e: Ent) => { const c = e.type_id === 'settlement' ? cityIn.get(e.id) : undefined; return c ? w.get('entity', c)?.name ?? '' : ''; };
  const placesOrder = [...others].sort((a, b) => countryName(a).localeCompare(countryName(b)) || (a.type_id === 'settlement' ? 0 : 1) - (b.type_id === 'settlement' ? 0 : 1) || byName(a, b));
  /** Rows for a section: its groups (with their members), then what is in no group. */
  const itemsFor = (members: Ent[], showEmptyGroups: boolean): OutlinerItem[] => {
    const out: OutlinerItem[] = [];
    const add = (e: Ent, depth: number) => {
      const kids = citiesOf.get(e.id) ?? [];
      out.push({ kind: 'entity', e, depth, cities: kids.length });
      if (kids.length && collapsed.includes(`open:${e.id}`)) for (const c of kids) out.push({ kind: 'entity', e: c, depth: depth + 1, cities: 0 });
    };
    const inGroup = new Map<string, Ent[]>();
    for (const e of members) if (e.group_id) { const l = inGroup.get(e.group_id); if (l) l.push(e); else inGroup.set(e.group_id, [e]); }
    // (D7009) Under the heading of what it holds: one with nothing of this list in it, nor in the groups in it, is not here,
    // but for one that holds nothing at all yet. A group in another stands under it, moved in; one folded hides them too.
    let folded = Infinity;
    for (const { row: g, depth } of groups) {
      if (depth > folded) continue;
      folded = Infinity;
      const within = groupWithin(w, g.id), shown = [...within].reduce((n, x) => n + (inGroup.get(x)?.length ?? 0), 0);
      if (!shown && !(showEmptyGroups && isEmptyGroup(w, g.id))) { folded = depth; continue; }
      out.push({ kind: 'group', g, members: heldWithin(w, g.id).entities, shown, depth });
      if (collapsed.includes(`grp:${g.id}`)) folded = depth; else for (const e of inGroup.get(g.id) ?? []) add(e, depth + 1);
    }
    for (const e of members) if (!e.group_id || !w.get('entity_group', e.group_id)) add(e, 0);
    return out;
  };
  return { sig, political, characters, others, looseOthers, citiesOf, items: { countries: itemsFor(political, true), characters: itemsFor(characters, false), cities: itemsFor(placesOrder, false) } };
}

/** A locked country or group (D87). */
function LockMark({ testId }: { testId?: string }) {
  return (
    <span className="lock-mark" title="Lock its land and borders" data-testid={testId}>
      <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true"><path d="M4 7V5a4 4 0 0 1 8 0v2h1v8H3V7Zm2 0h4V5a2 2 0 0 0-4 0Z" fill="currentColor" /></svg>
    </span>
  );
}

/** (D675) The size of the small graphs, and the days they go from and to: the chapter gone into, else the whole story (null: nothing ever changes). */
const GRAPH = { w: 56, h: 14 };
export interface LandSpan { from: number; to: number }
let spanMemo: { key: string; land: LandLedger; span: LandSpan | null } | null = null;
export function landSpan(land: LandLedger | null): LandSpan | null {
  if (!land) return null;
  const w = store.world!, id = chapterNow(), key = `${w.serial}|${w.tableRevision('event')}|${w.tableRevision('event_group')}|${w.tableRevision('event_group_member')}|${store.engine?.branch}|${id}`;
  if (spanMemo?.key === key && spanMemo.land === land) return spanMemo.span;
  const day = (t: Instant) => t.day + t.ms / 864e5, span = id ? spanNow(id) : null;
  let a = Infinity, b = -Infinity;
  if (span) { a = day(span.from); b = day(span.to); } else {
    for (const c of land.changes) if (Number.isFinite(c.t.day)) { a = Math.min(a, day(c.t)); b = Math.max(b, day(c.end)); }
    if (b >= a) for (const e of eventsHere()) { a = Math.min(a, e.start_day); b = Math.max(b, e.end_day ?? e.start_day); }
  }
  const out = !(b >= a) ? null : b - a > 1 ? { from: a, to: b } : { from: a - 183, to: b + 183 };
  spanMemo = { key, land, span: out && spanMemo?.span?.from === out.from && spanMemo.span.to === out.to ? spanMemo.span : out };
  return spanMemo.span;
}
/** Where the date viewed lies on them (`--land-at` of the list they stand in; out of sight where it is outside). */
export function landAtNow(span: LandSpan | null, t: Instant): string {
  const x = span ? (t.day + t.ms / 864e5 - span.from) / (span.to - span.from) : -1;
  return x >= 0 && x <= 1 ? `${(x * (GRAPH.w - 1)).toFixed(1)}px` : '-9px';
}
/** A country's land over that time. */
export function LandMini({ d }: { d: string }) {
  return <span className="land-mini" aria-hidden="true"><svg viewBox={`0 0 ${GRAPH.w} ${GRAPH.h}`} width={GRAPH.w} height={GRAPH.h}><path className="held" d={`${d}V${GRAPH.h}H0Z`} /><path d={d} /></svg><i /></span>;
}

/** What stands at the end of a country's row: what it holds at the date viewed, or until or from when it held land. */
export function landEnd(w: World, land: LandLedger, id: string, t: Instant, span: LandSpan | null): { d: string; side: string; hint: string; dim: boolean } {
  const l = land.lines.get(id), at: LandStand = standAt(l, t);
  if (!l || at.is === 'never') return { d: '', side: '', hint: '', dim: true };
  const by = (c: LandChange | null | undefined) => { const n = c && !isBaseEvent(c.eventId) ? w.get('event', c.eventId)?.name : null; return n ? `: ${n}` : ''; }, all = spellsOf(l);
  const d = span ? landPath(l, span.from, span.to, GRAPH.w, GRAPH.h) : '';
  if (at.is === 'now') {
    const m2 = landAt(l, t), sp = all.find((x) => x.to === null || compare(x.to, t) > 0);
    return { d, side: landShort(m2, landUnit(land)), hint: `${landWords(m2)}${sp?.from ? `, since ${fmt(sp.from)}` : ''}${sp?.to ? `, until ${fmt(sp.to)}` : ''}`, dim: false };
  }
  if (at.is === 'gone') {
    const sp = all.filter((x) => x.to && compare(x.to, t) <= 0).pop(), back = all.find((x) => x.from && compare(x.from, t) > 0);
    // (Lost for a while only: when it comes back says more.)
    return { d, side: back ? `back ${fmt(back.from!, 'year')}` : `until ${fmt(at.t, 'year')}`, hint: `Land until ${fmt(at.t)}${by(sp?.ended)}${back ? `; again from ${fmt(back.from!)}` : ''}`, dim: true };
  }
  return { d, side: `from ${fmt(at.t, 'year')}`, hint: `Land from ${fmt(at.t)}${by(all[0]?.began)}`, dim: true };
}

/**
 * One row: its colour, its name (and the one it bears at the date viewed), then at the right a country's land drawn small and
 * how much it is, or a few words. (D538) One line, a long name cut with … (whole on hover). Drawn again only when something
 * it shows has changed.
 */
const EntityRow = memo(function EntityRow({ e, said, at, depth, cities, open, sel, dim, locked, d, side, sideId, hint, order }: { e: Ent; said: Status | null; looks: number; at: string | null; depth: number; cities: number; open: boolean; sel: boolean; dim: boolean; locked: boolean; d: string; side: string; sideId?: string; hint: string; order: { current: string[] } }) {
  const s = store, w = s.world!;
  return (
    <div {...asRow} data-looks="" className={`row one-line cast-row${sel ? ' sel' : ''}${dim ? ' no-land' : ''}`} style={{ paddingLeft: 8 + depth * 14 }} data-testid={`entity-row-${e.name}`} data-drop={`entity:${e.id}`} draggable onDragStart={(ev) => carryThing(ev, e.id)}
      onClick={(ev) => s.pick('entity', e.id, ev, order.current)}
      // (D537, history-47) A double-click goes there, and to a date when it is there.
      onDoubleClick={() => showOnMap('entity', e.id)}
      onContextMenu={(ev) => {
        const cur = s.chosen('entity'), ids = cur.includes(e.id) ? cur : [e.id];
        if (!cur.includes(e.id)) s.pick('entity', e.id, {}, order.current);
        openMenu(ev, entityMenu(s.world!, ids), ids.length === 1 ? e.name : `${ids.length} chosen`);
      }}>
      {cities > 0
        ? <span className="twisty" title={`${open ? 'Hide' : 'Show'} its ${cities === 1 ? 'city' : `${cities} cities`}`} onClick={(ev) => { ev.stopPropagation(); s.toggleCollapsed(`open:${e.id}`); }} data-testid={`cities-of-${e.name}`}><Fold open={open} /></span>
        : <span className="twisty blank" aria-hidden="true" />}
      <FillSwatch entity={lookedEntity(w, e)} /><span className="row-name" title={at ? `${e.name} (at this date: ${at})` : e.name}>{e.name}{at && <span className="muted" data-testid="name-at-date">{at.startsWith(e.name) ? at.slice(e.name.length) : ` · ${at}`}</span>}</span>
      <StatusMark at={said} />
      {locked && <LockMark testId={`locked-${e.name}`} />}
      {d && <span className="land-of" style={{ color: e.color }}><LandMini d={d} /></span>}
      {side && <span className={`muted row-count${sideId === 'land-at-date' ? ' land-size' : ''}`} title={hint || undefined} data-testid={sideId}>{side}</span>}
    </div>
  );
});

/** What every row of a list is made with. */
function rowsWith(land: LandLedger | null, t: Instant, span: LandSpan | null) {
  const s = store, w = s.world!, chosen = new Set(s.chosen('entity')), looks = w.tableRevision('entity_group');
  return (e: Ent, key: string, order: { current: string[] }, o: { depth?: number; cities?: number; dim?: boolean; side?: string; sideId?: string } = {}) => {
    const at = s.engine?.nameAt(e.id, t), country = e.type_id === 'polity' || e.type_id === 'faction', end = country && land ? landEnd(w, land, e.id, t, span) : null;
    return <EntityRow key={key} e={e} said={statusOf(w, 'entity', e.id)} looks={looks} at={at && at !== e.name ? at : null} depth={o.depth ?? 0} cities={o.cities ?? 0} open={s.collapsed.includes(`open:${e.id}`)} sel={chosen.has(e.id)} dim={o.dim ?? end?.dim ?? false} locked={cmd.isLocked(w, e.id)}
      d={end?.d ?? ''} side={o.side ?? end?.side ?? ''} sideId={o.sideId ?? (end?.side ? 'land-at-date' : undefined)} hint={end?.hint ?? ''} order={order} />;
  };
}

/**
 * The rows of one of the lists of countries, characters or cities. Drawn again only when `sig`
 * changes (what the lists show, and what is chosen in them): not for every stroke on the map.
 */
export const EntityRows = memo(function EntityRows({ section, filter, land, span, byDate, only }: { sig: string; section: 'countries' | 'characters' | 'cities'; filter: string; land: LandLedger | null; span: LandSpan | null; byDate?: boolean; /** (D676) These alone: what is in view. */ only?: ReadonlySet<string> }) {
  const s = store, w = s.world!;
  // (With a filter the list is flat: the things whose names answer it, cities in countries among them, without the groups.)
  const lists = outlinerLists(s);
  const cityIn = citiesInCountries(s);
  // (D518, scale-1) Every name a country, city or person has had answers the filter, as in the Search box.
  const named = (e: { id: string; name: string }) => nameMatches(e.name, filter) || (store.engine?.namesOf(e.id) ?? []).some((n) => nameMatches(n.name, filter));
  const flat = (): OutlinerItem[] => (section === 'countries' ? lists.political : section === 'characters' ? lists.characters : lists.others).filter((e) => named(e) && (!only || only.has(e.id))).map((e) => ({ kind: 'entity', e, depth: 0, cities: 0 }));
  let items = filter.trim() || only ? flat() : lists.items[section];
  // (D519, scale-7) Countries holding no land on the date viewed are dimmed (as areas not there); (scale-3) one called otherwise at
  // that date has that name after its own, in grey. (D3061) On a map of space, those that hold nothing there. (D675) People and cities not on the map then are dimmed too, and by date after the others.
  const there = section !== 'countries' && s.engine ? new Set(s.engine.charactersAt(s.spaceId, s.time).map((c) => c.entity)) : null;
  if (there && byDate && !filter.trim() && !items.some((it) => it.kind === 'group')) items = [...items.filter((it) => it.kind === 'entity' && there.has(it.e.id)), ...items.filter((it) => it.kind === 'entity' && !there.has(it.e.id))];
  const order = useRef<string[]>([]);
  order.current = items.filter((it): it is Extract<OutlinerItem, { kind: 'entity' }> => it.kind === 'entity').map((it) => it.e.id);
  if (only && !items.length) return <div className="muted pad" data-testid="list-none-in-view">None in view.</div>;
  if (filter.trim() && !items.length) return <div className="muted list-none" data-testid="list-nothing">Nothing called “{filter.trim()}”.</div>;
  const row = rowsWith(land, s.time, span), held = section === 'countries' && s.engine && isSpaceMap(w.get('map_space', s.spaceId)) ? holdersAt(s.engine, s.spaceId, s.time) : !land && section === 'countries' && s.engine && s.layerId && w.get('layer', s.layerId)?.kind === 'partition' ? new Set([...s.engine.partitionState(s.spaceId, s.layerId, s.time).values()].map((x) => x.value)) : null;
  return <>{items.map((it) => {
    if (it.kind === 'group') {
      const folded = s.collapsed.includes(`grp:${it.g.id}`);
      return (
        <div {...asRow} {...takesInto(it.g.id)} draggable onDragStart={(ev) => intoGroup(ev, { on: 'group', id: it.g.id })} style={it.depth ? { paddingLeft: 8 + it.depth * 14 } : undefined} data-looks="" key={`g-${it.g.id}`} className={`row group-head ${s.selection?.kind === 'group' && s.selection.id === it.g.id ? 'sel' : ''}`} data-testid={`entity-group-${it.g.name}`} data-drop={`group:${it.g.id}`}
          title="The group: its members in Properties, its looks in the Looks panel"
          onClick={() => { if (!s.inHand?.('group', it.g.id)) s.set({ selection: { kind: 'group', id: it.g.id }, multi: null }); }}
          onContextMenu={(ev) => openMenu(ev, groupMenu(w, it.g.id, it.members), it.g.name)}>
          <span className="twisty" title={folded ? 'Show its members' : 'Fold it away'} onClick={(ev) => { ev.stopPropagation(); s.toggleCollapsed(`grp:${it.g.id}`); }} data-testid={`entity-group-fold-${it.g.name}`}><Fold open={!folded} /></span><span className="swatch" style={{ background: it.g.color }} /><b>{it.g.name}</b><span className="muted"> · {it.shown}</span>
          {it.members.length > 0 && it.members.every((m) => cmd.isLocked(w, m)) && <LockMark testId={`locked-group-${it.g.name}`} />}
        </div>
      );
    }
    // (D539, history-57) In Places, a city's country in grey.
    const c = section === 'cities' && (only || !filter.trim()) ? cityIn.get(it.e.id) : undefined, place = it.e.type_id === 'settlement' || it.e.type_id === 'character';
    return row(it.e, it.e.id, order, { depth: it.depth, cities: it.cities, ...(there && place ? { dim: !there.has(it.e.id) } : held && !place ? { dim: !held.has(it.e.id) } : {}), ...(c ? { side: s.engine?.nameAt(c, s.time) ?? w.get('entity', c)?.name ?? '', sideId: 'city-country' } : {}) });
  })}</>;
});

/** (D675) The countries by the date viewed. In a chapter, those that went or come in its years; else in the whole story. */
export interface ByDate { now: Ent[]; gone: Ent[]; later: Ent[]; none: Ent[] }
export function countriesByDate(land: LandLedger, t: Instant, countries: Ent[], largest: boolean): ByDate {
  const id = chapterNow(), span = id ? spanNow(id) : null, out: ByDate = { now: [], gone: [], later: [], none: [] }, when = new Map<string, Instant>();
  for (const e of countries) {
    const at = standAt(land.lines.get(e.id), t);
    if (at.is === 'now') out.now.push(e);
    else if (at.is === 'never') out.none.push(e);
    else if (!span || (at.is === 'gone' ? compare(at.t, span.from) >= 0 : compare(at.t, span.to) <= 0)) { when.set(e.id, at.t); out[at.is].push(e); }
  }
  // (The last to go and the first to come nearest the ones on the map.)
  out.gone.sort((a, b) => compare(when.get(b.id)!, when.get(a.id)!));
  out.later.sort((a, b) => compare(when.get(a.id)!, when.get(b.id)!));
  if (largest) { const m = new Map(out.now.map((e) => [e.id, landAt(land.lines.get(e.id), t)])); out.now.sort((a, b) => m.get(b.id)! - m.get(a.id)!); }
  return out;
}

/** Some countries in the order given, each with its cities where it is unfolded. (`sig`: as above.) */
export const CountryRows = memo(function CountryRows({ list, land, span }: { sig: string; list: Ent[]; land: LandLedger; span: LandSpan | null }) {
  const s = store, cities = outlinerLists(s).citiesOf, order = useRef<string[]>([]), row = rowsWith(land, s.time, span), open = (e: Ent) => s.collapsed.includes(`open:${e.id}`);
  order.current = list.flatMap((e) => [e.id, ...(open(e) ? (cities.get(e.id) ?? []).map((c) => c.id) : [])]);
  return <>{list.flatMap((e) => { const own = cities.get(e.id) ?? []; return [row(e, e.id, order, { cities: own.length }), ...(own.length && open(e) ? own.map((c) => row(c, `${e.id}/${c.id}`, order, { depth: 1, dim: false })) : [])]; })}</>;
});

/** What is pinned, in the order it was: countries, people, cities, areas. */
export const PinnedRows = memo(function PinnedRows({ land, span }: { sig: string; land: LandLedger | null; span: LandSpan | null }) {
  const s = store, w = s.world!, all = pins(w), order = useRef<string[]>([]), row = rowsWith(land, s.time, span), cityIn = citiesInCountries(s), there = new Set(s.engine?.charactersAt(s.spaceId, s.time).map((c) => c.entity));
  order.current = all.filter((p) => p.kind === 'entity').map((p) => p.id);
  const features = all.filter((p) => p.kind === 'feature').map((p) => p.id), chosen = new Set(s.chosen('feature'));
  return <>{all.map((p) => {
    if (p.kind === 'entity') {
      const e = w.get('entity', p.id) as Ent, c = cityIn.get(e.id), place = e.type_id === 'settlement' || e.type_id === 'character';
      return row(e, e.id, order, place ? { dim: !there.has(e.id), ...(c ? { side: s.engine?.nameAt(c, s.time) ?? '', sideId: 'city-country' } : {}) } : {});
    }
    const f = w.get('feature', p.id)!, l = w.get('layer', f.layer_id);
    return (
      <div {...asRow} data-looks="" key={f.id} className={`row one-line cast-row${chosen.has(f.id) ? ' sel' : ''}`} draggable onDragStart={(ev) => intoGroup(ev, { on: 'feature', id: f.id })} data-testid="pinned-feature" data-drop={`feature:${f.id}`} title={f.name}
        onClick={(ev) => s.pick('feature', f.id, ev, features)} onDoubleClick={() => showOnMap('feature', f.id)}
        onContextMenu={(ev) => { if (!chosen.has(f.id)) s.pick('feature', f.id, {}, features); openMenu(ev, featureMenu(w, [f.id]), f.name); }}>
        <span className="twisty blank" aria-hidden="true" /><span className="swatch" style={{ background: l ? featureColor(l.kind as FeatureKind, l.style, f.style, f.entity_id ? w.get('entity', f.entity_id)?.color : null) : undefined }} /><span className="row-name">{f.name}</span><StatusMark at={statusOf(w, 'feature', f.id)} />
        {l && <span className="muted row-count">{l.name}</span>}
      </div>
    );
  })}</>;
});
