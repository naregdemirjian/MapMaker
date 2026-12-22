// The lists (D199), each a panel of its own (S1, D234): maps, layers, countries, people and places, areas, events; each
// with its "+" button, and a filter where the list is long (tidy stage, D213: moved here from Panels.tsx).
import { MAP_DRAG_TYPE } from '../own-maps.ts';
import { mapTree, linkOf, linkText, LINK_KIND_NAMES } from '../../domain/links.ts';
import { useState, useRef, useEffect, memo } from 'react';
import { flatOf, flatSizeText } from '../../domain/flat.ts';
import { FlatLayers } from '../components/FlatBuild.tsx';
import { useStore, store } from '../store.ts';
import { useKeptScroll } from '../kept-scroll.ts';
import { toolIfHere } from '../tools.ts';
import * as cmd from '../../domain/commands.ts';
import { fromStore, add } from '../../core-time/index.ts';
import { listedHere } from '../events-here.ts';
import { basemapSourceOf, isSpaceMap, spaceSettingsOf } from '../../world-model/world-settings.ts';
import { isStarMap } from '../../world-model/star-map.ts';
import type { MapSpaceRow } from '../../world-model/schema.ts';
import type { World } from '../../world-model/world.ts';
import { lonLatToVec } from '../../geo-kernel/vec.ts';
import { eventVisible, hiddenByHand } from '../components/EventGroups.tsx';
import { filterKey } from '../chapter.ts';
import { FillSwatch } from '../components/CountryFill.tsx';
import { lookedEntity } from '../../domain/group-looks.ts';
import { openMenu, entityMenu, groupMenu, eventMenu } from '../components/ContextMenu.tsx';
import { sortedGroups } from '../components/EventGroups.tsx';
import { showOnMap } from '../go-there.ts';
import type { MenuItem } from '../store.ts';
import { mapMenuItems } from '../link-actions.ts';
import { deleteWorldLayer, moveWorldLayer, orderMaps, layerHoldings, showLayers } from '../../domain/map-ops.ts';
import { renameMap } from '../../domain/links.ts';
import { fieldLayerStyleOf, FIELD_TYPES } from '../../domain/fields.ts';
import { FeatureRows, featureLayers, featuresListed } from '../components/Features.tsx';
import { typeColor } from '../../domain/event-types.ts';
import { isFeatureKind } from '../../render-engine/feature-style.ts';
import { nameMatches } from '../name-match.ts';
import { fmt } from '../inputs.tsx';
import { Icon, Fold, signed } from '../components/Icon.tsx';
import { asRow } from '../rows.ts';
import { keyWords } from '../keys.ts';

/**
 * `quiet` (D530, mapstudio-97): no heading line where the panel's tab already names it; its + stays at the right.
 * (D537, history-45) `menu`: the section's rarer actions in a small ▾ beside its + button.
 */
function Section({ title, onAdd, addLabel, addHint, addOff, addTestId, quiet, menu, menuTestId, children }: { title: string; onAdd?: () => void; addLabel?: string; addHint?: string; addOff?: string; addTestId?: string; quiet?: boolean; menu?: () => MenuItem[]; menuTestId?: string; children: React.ReactNode }) {
  return (
    <section className="section">
      {/* (D538, history-98) The heading on one line, cut with … where it must be (whole on hover). */}
      <div className={`section-head list-head${quiet ? ' quiet' : ''}`}><span className="list-title" title={title}>{quiet ? '' : title}</span>{onAdd && <button className="small" onClick={onAdd} disabled={!!addOff} title={addOff ?? addHint} data-testid={addTestId ?? (quiet ? `add-${title.toLowerCase()}` : undefined)}>+ {signed(addLabel ?? 'New')}</button>}
        {menu && <button className="small list-more icon-only" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); openMenu({ clientX: r.left, clientY: r.bottom + 2, preventDefault: () => {} }, menu(), title); }} aria-haspopup="menu" title="More for this list" data-testid={menuTestId}><Icon name="down" size={12} /></button>}</div>
      <div className="section-body">{children}</div>
    </section>
  );
}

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

type Ent = ReturnType<World['all']>[number] & { id: string; name: string; type_id: string; group_id?: string | null; color: string; style?: string };
type EntGroup = { id: string; name: string; color: string; sort_order: number; created_seq: number };
type OutlinerItem = { kind: 'group'; g: EntGroup; members: string[] } | { kind: 'entity'; e: Ent; depth: number; cities: number };

/** The events of the timeline being viewed in order of their dates, kept until an event or a branch changes (D150). */
const eventLists = new WeakMap<World, { key: string; list: ReturnType<World['all']> }>();

function sortedEvents(w: World) {
  let kept = eventLists.get(w);
  const key = `${w.tableRevision('event')}|${w.tableRevision('branch')}|${store.branch}`;
  if (!kept || kept.key !== key) eventLists.set(w, (kept = { key, list: w.all('event').filter(listedHere).sort((a, b) => a.start_day - b.start_day || a.start_ms - b.start_ms) }));
  return kept.list as ReturnType<typeof w.all<'event'>>;
}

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
  const key = `${w.serial}|${w.tableRevision('entity')}|${w.tableRevision('entity_group')}|${s.collapsed.join(',')}|${where}`;
  if (!outlinerMemo || outlinerMemo.key !== key) outlinerMemo = { key, value: buildOutlinerLists(w, cityIn, s.collapsed, key) };
  return outlinerMemo.value;
}

function buildOutlinerLists(w: World, cityIn: Map<string, string>, collapsed: string[], sig: string) {
  const all = w.all('entity') as Ent[];
  const byName = (a: Ent, b: Ent) => a.name.localeCompare(b.name);
  const political = all.filter((e) => e.type_id === 'polity' || e.type_id === 'faction').sort(byName);
  const characters = all.filter((e) => e.type_id === 'character').sort(byName);
  const others = all.filter((e) => e.type_id !== 'polity' && e.type_id !== 'faction' && e.type_id !== 'body' && e.type_id !== 'character').sort((a, b) => (a.type_id === 'settlement' ? 0 : 1) - (b.type_id === 'settlement' ? 0 : 1) || byName(a, b));
  const groups = w.all('entity_group').sort((a, b) => a.sort_order - b.sort_order || a.created_seq - b.created_seq) as EntGroup[];
  const groupMembers = new Map<string, string[]>();
  for (const e of all) if (e.group_id) { const l = groupMembers.get(e.group_id); if (l) l.push(e.id); else groupMembers.set(e.group_id, [e.id]); }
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
    for (const g of groups) {
      const inside = inGroup.get(g.id) ?? [];
      if (!inside.length && !showEmptyGroups) continue;
      out.push({ kind: 'group', g, members: groupMembers.get(g.id) ?? [] });
      if (!collapsed.includes(`grp:${g.id}`)) for (const e of inside) add(e, 1);
    }
    for (const e of members) if (!e.group_id || !w.get('entity_group', e.group_id)) add(e, 0);
    return out;
  };
  return { sig, political, characters, others, looseOthers, items: { countries: itemsFor(political, true), characters: itemsFor(characters, false), cities: itemsFor(placesOrder, false) } };
}

/**
 * The rows of one of the lists of countries, characters or cities. Drawn again only when `sig`
 * changes (what the lists show, and what is chosen in them): not for every stroke on the map.
 */
/** A locked country or group (D87). */
function LockMark({ testId }: { testId?: string }) {
  return (
    <span className="lock-mark" title="Lock its land and borders" data-testid={testId}>
      <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true"><path d="M4 7V5a4 4 0 0 1 8 0v2h1v8H3V7Zm2 0h4V5a2 2 0 0 0-4 0Z" fill="currentColor" /></svg>
    </span>
  );
}

const EntityRows = memo(function EntityRows({ section, filter }: { sig: string; section: 'countries' | 'characters' | 'cities'; filter: string }) {
  const s = store, w = s.world!;
  // (With a filter the list is flat: the things whose names answer it, cities in countries among them, without the groups.)
  const lists = outlinerLists(s);
  const cityIn = citiesInCountries(s);
  // (D518, scale-1) Every name a country, city or person has had answers the filter, as in the Search box.
  const named = (e: { id: string; name: string }) => nameMatches(e.name, filter) || (store.engine?.namesOf(e.id) ?? []).some((n) => nameMatches(n.name, filter));
  const flat = (): OutlinerItem[] => (section === 'countries' ? lists.political : section === 'characters' ? lists.characters : lists.others).filter(named).map((e) => ({ kind: 'entity', e, depth: 0, cities: 0 }));
  const items = filter.trim() ? flat() : lists.items[section];
  const order = items.filter((it): it is Extract<OutlinerItem, { kind: 'entity' }> => it.kind === 'entity').map((it) => it.e.id);
  const chosen = new Set(s.chosen('entity'));
  // (D519, scale-7) Countries holding no land on the date viewed are dimmed (as areas not there); (scale-3) one called
  // otherwise at that date has that name after its own, in grey.
  const land = section === 'countries' && s.engine && s.layerId && w.get('layer', s.layerId)?.kind === 'partition' ? new Set([...s.engine.partitionState(s.spaceId, s.layerId, s.time).values()].map((f) => f.value)) : null;
  if (filter.trim() && !items.length) return <div className="muted list-none" data-testid="list-nothing">Nothing called “{filter.trim()}”.</div>;
  return <>{items.map((it) => {
    if (it.kind === 'group') {
      const folded = s.collapsed.includes(`grp:${it.g.id}`);
      return (
        <div {...asRow} key={`g-${it.g.id}`} className={`row group-head ${s.selection?.kind === 'group' && s.selection.id === it.g.id ? 'sel' : ''}`} data-testid={`entity-group-${it.g.name}`} data-drop={`group:${it.g.id}`}
          title="The group: its members in Properties, its looks in the Looks panel"
          onClick={() => { if (!s.inHand?.('group', it.g.id)) s.set({ selection: { kind: 'group', id: it.g.id }, multi: null }); }}
          onContextMenu={(ev) => openMenu(ev, groupMenu(w, it.g.id, it.members), it.g.name)}>
          <span className="twisty" title={folded ? 'Show its members' : 'Fold it away'} onClick={(ev) => { ev.stopPropagation(); s.toggleCollapsed(`grp:${it.g.id}`); }} data-testid={`entity-group-fold-${it.g.name}`}><Fold open={!folded} /></span><span className="swatch" style={{ background: it.g.color }} /><b>{it.g.name}</b><span className="muted"> · {it.members.length}</span>
          {it.members.length > 0 && it.members.every((m) => cmd.isLocked(w, m)) && <LockMark testId={`locked-group-${it.g.name}`} />}
        </div>
      );
    }
    const e = it.e;
    const open = s.collapsed.includes(`open:${e.id}`);
    return (
      <div {...asRow} key={e.id} className={`row one-line ${chosen.has(e.id) ? 'sel' : ''}${land && !land.has(e.id) ? ' no-land' : ''}`} style={{ paddingLeft: 8 + it.depth * 14 }} data-testid={`entity-row-${e.name}`} data-drop={`entity:${e.id}`}
        onClick={(ev) => s.pick('entity', e.id, ev, order)}
        // (D537, history-47) A double-click goes there, and to a date when it is there.
        onDoubleClick={() => showOnMap('entity', e.id)}
        onContextMenu={(ev) => {
          const cur = s.chosen('entity');
          const ids = cur.includes(e.id) ? cur : [e.id];
          if (!cur.includes(e.id)) s.pick('entity', e.id, {}, order);
          openMenu(ev, entityMenu(s.world!, ids), ids.length === 1 ? e.name : `${ids.length} chosen`);
        }}>
        {it.cities > 0 && <span className="twisty" title={open ? 'Hide its cities' : 'Show its cities'} onClick={(ev) => { ev.stopPropagation(); s.toggleCollapsed(`open:${e.id}`); }} data-testid={`cities-of-${e.name}`}><Fold open={open} /></span>}
        {it.cities === 0 && <span className="twisty blank" aria-hidden="true" />}
        {/* (D538, history-100) One line: the name cut with … (whole on hover), the count of cities in grey at the right;
            (D539, history-57) in Places, a city's country in grey. */}
        <FillSwatch entity={lookedEntity(w, e)} /><span className="row-name" title={e.name}>{e.name}{(() => { const at = s.engine?.nameAt(e.id, s.time); return at && at !== e.name ? <span className="muted" data-testid="name-at-date"> · {at}</span> : null; })()}</span>
        {section === 'cities' && !filter.trim() && (() => { const c = cityIn.get(e.id), n = c ? s.engine?.nameAt(c, s.time) ?? w.get('entity', c)?.name : null; return n ? <span className="muted row-count" data-testid="city-country">{n}</span> : null; })()}
        {it.cities > 0 && <span className="muted row-count">{it.cities} {it.cities === 1 ? 'city' : 'cities'}</span>}
        {cmd.isLocked(w, e.id) && <LockMark testId={`locked-${e.name}`} />}
      </div>
    );
  })}</>;
});

/** The rows of the list of events (those the group filter shows). Drawn again only when `sig` changes. */
const EventRows = memo(function EventRows({ filter }: { sig: string; filter: string }) {
  const s = store, w = s.world!;
  const shown = sortedEvents(w).filter((e) => eventVisible(w, e.id) && (!filter.trim() || nameMatches(e.name, filter)));
  const order = shown.map((e) => e.id);
  const chosenEv = new Set(s.chosen('event'));
  // (D537, history-46) A thin red line where the date viewed falls among them (the list is scrolled there).
  const after = shown.findIndex((e) => e.start_day > s.time.day || (e.start_day === s.time.day && e.start_ms > s.time.ms));
  const problems = s.problemEvents();
  const nowLine = <div key="now-line" className="events-now-line" data-testid="events-now-line" title={`The date viewed: ${fmt(s.time)}`} />;
  // (scale-25, D587) A small heading over each year's events (each decade's in a story of more than 300 years); the
  // rows under a year's heading give only the day and the month.
  const yearOf = (e: (typeof shown)[number]) => fmt(fromStore(e.start_day, e.start_ms), 'year');
  const years = shown.map(yearOf), plain = years.every((y) => /^-?\d+$/.test(y));
  const span = plain && shown.length ? Math.abs(Number(years[years.length - 1]) - Number(years[0])) : 0;
  const byDecade = span > 300;
  const headOf = (y: string) => (byDecade ? `${Math.floor(Number(y) / 10) * 10}s` : y);
  const rowDate = (e: (typeof shown)[number], y: string) => {
    if (byDecade) return fmt(fromStore(e.start_day, e.start_ms), e.precision === 'year' ? 'year' : 'day');
    if (e.precision === 'year') return '';
    const full = fmt(fromStore(e.start_day, e.start_ms), 'day');
    return full.endsWith(y) ? full.slice(0, -y.length).replace(/[\s,]+$/, '') : full;
  };
  return <>{shown.map((e, i) => [i === after ? nowLine : null, (i === 0 || headOf(years[i]) !== headOf(years[i - 1])) ? <div key={`y-${i}`} className="events-year" data-testid="events-year">{headOf(years[i])}</div> : null, (
    <div {...asRow} key={e.id} className={`row one-line event-row ${chosenEv.has(e.id) ? 'sel' : ''} ${e.variant_group && !e.variant_active ? 'dim' : ''}`} data-testid={`event-row-${e.name}`} data-drop={`event:${e.id}`}
      onClick={(ev) => { s.pick('event', e.id, ev, order); if (!ev.ctrlKey && !ev.metaKey && !ev.shiftKey) s.setTime(fromStore(e.start_day, e.start_ms)); }}
      onDoubleClick={() => showOnMap('event', e.id)}
      onContextMenu={(ev) => {
        const cur = s.chosen('event');
        const ids = cur.includes(e.id) ? cur : [e.id];
        if (!cur.includes(e.id)) s.pick('event', e.id, {}, order);
        openMenu(ev, eventMenu(s.world!, ids), ids.length === 1 ? e.name : `${ids.length} events`);
      }}>
      {/* (D538, history-80) One line: the date in a column of its own, the name cut with … (whole on hover). */}
      <span className="date" title={fmt(fromStore(e.start_day, e.start_ms), e.precision === 'year' ? 'year' : 'day')}>{rowDate(e, years[i])}</span>{(() => { const c = typeColor(w, e.type_id); return c ? <span className="swatch" style={{ background: c }} title={`Type: ${w.get('event_type', e.type_id)?.name ?? e.type_id}`} data-testid={`event-type-swatch-${e.name}`} /> : null; })()}<span className="row-name" title={e.name}>{e.name}{e.variant_group && !e.variant_active ? <span className="muted"> (inactive)</span> : null}</span>
      {/* (D580, feedback-21) A History Health problem marked on its row. */}
      {problems.has(e.id) && <span className="problem-mark" title={`A problem in History Health${problems.get(e.id)!.length ? `: clashes with ${problems.get(e.id)!.map((n) => `“${n}”`).join(', ')}` : ''}`} data-testid={`event-problem-${e.name}`}>!</span>}
    </div>
  )])}{after < 0 && shown.length > 0 ? nowLine : null}</>;
});

export type ListKind = 'maps' | 'layers' | 'countries' | 'places' | 'areas' | 'events';

/** (D7005) All a list shows, chosen together. */
function listed(s: ReturnType<typeof useStore>, list: ListKind, filter: string): { kind: 'entity' | 'event' | 'feature'; ids: string[] } | null {
  const w = s.world!;
  if (list === 'events') return { kind: 'event', ids: sortedEvents(w).filter((e) => eventVisible(w, e.id) && (!filter.trim() || nameMatches(e.name, filter))).map((e) => e.id) };
  if (list === 'areas') return { kind: 'feature', ids: featuresListed(s, filter) };
  if (list !== 'countries' && list !== 'places') return null;
  const l = outlinerLists(s), named = (e: { id: string; name: string }) => !filter.trim() || nameMatches(e.name, filter) || (s.engine?.namesOf(e.id) ?? []).some((n) => nameMatches(n.name, filter));
  return { kind: 'entity', ids: (list === 'countries' ? l.political : [...l.characters, ...l.others]).filter(named).map((e) => e.id) };
}

/** One of the lists, as a panel (S1, D234). */
export function ListPanel({ list }: { list: ListKind }) {
  const s = useStore();
  const w = s.world!;
  const [newEntity, setNewEntity] = useState<null | { name: string; type: string }>(null);
  const layers = w.all('layer').filter((l) => l.space_id === s.spaceId).sort((a, b) => a.sort_order - b.sort_order);
  const types = w.all('entity_type');
  const currentSpace = w.get('map_space', s.spaceId);
  // (D533, looks-46) On the Looks page things are designed, not made: no making buttons there.
  const looksPage = s.pageNow() === 'looks';
  const lists = outlinerLists(s);
  const { political, characters, others, looseOthers } = lists;
  // Long lists are drawn again only when what they show changes (see EntityRows and EventRows).
  const entitySig = `${lists.sig}|${s.time.day}|${s.engine?.revision ?? 0}|${s.chosen('entity').join(',')}|${s.selection?.kind === 'group' ? s.selection.id : ''}`;
  const eventSig = [s.time.day, s.time.ms, w.serial, w.tableRevision('event'), w.tableRevision('event_type'), w.tableRevision('event_group'), w.tableRevision('event_group_member'), w.tableRevision('branch'), s.branch, filterKey(), s.chosen('event').join(',')].join('|');
  const events = sortedEvents(w);
  const hiddenEvents = s.eventFilter ? events.reduce((n, e) => n + (hiddenByHand(w, e.id) ? 1 : 0), 0) : 0;
  const createEntity = () => {
    if (!newEntity || !newEntity.name.trim()) return;
    const id = s.execute((wd) => cmd.createEntity(wd, { type_id: newEntity.type, name: newEntity.name }));
    if (id) {
      if (newEntity.type === 'character' || newEntity.type === 'settlement') s.set({ selection: { kind: 'entity', id }, placeValue: id, tool: 'place' });
      // (D537, history-32) A new country: the Territory brush in hand at once, to draw its land (as + City and
      // + Character put their tool in hand); on a page without the brush, only chosen.
      else if (newEntity.type === 'polity' || newEntity.type === 'faction') s.set({ selection: { kind: 'entity', id }, paintValue: id, tool: s.tool === 'lasso' || s.tool === 'polygon' || s.tool === 'pen' ? s.tool : toolIfHere('lasso', s.pageNow(), s.tool) });
      else s.set({ selection: { kind: 'entity', id } });
    }
    setNewEntity(null);
  };
  // The form for a new entity shows in the section it was asked for from.
  const sectionOf = (type: string) => (type === 'character' ? 'characters' : type === 'settlement' ? 'cities' : 'countries');
  const newEntityForm = (section: 'countries' | 'characters' | 'cities') => newEntity && sectionOf(newEntity.type) === section && (
    <div className="new-entity">
      <input autoFocus placeholder="Name" value={newEntity.name} onChange={(e) => setNewEntity({ ...newEntity, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && createEntity()} data-testid={section === 'characters' ? 'new-character-name' : section === 'cities' ? 'new-city-name' : 'new-entity-name'} />
      {/* (D522, session-27) Labelled as Properties labels the same choice. */}
      {section === 'countries' && <label className="new-entity-type">Type <select value={newEntity.type} onChange={(e) => setNewEntity({ ...newEntity, type: e.target.value })} data-testid="new-entity-type">
        {types.filter((t) => t.id !== 'body' && t.id !== 'character' && t.id !== 'settlement').map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select></label>}
      <button onClick={createEntity} data-testid={section === 'characters' ? 'new-character-create' : section === 'cities' ? 'new-city-create' : 'new-entity-create'}>Create</button>
      <button onClick={() => setNewEntity(null)}>Cancel</button>
    </div>
  );
  const filter = s.listFilters[list] ?? '';
  // (D518, journeys-15) Back from another page, where it was scrolled.
  const listBox = useRef<HTMLDivElement>(null);
  useKeptScroll(`list:${s.pageNow()}:${list}`, listBox);
  const on = (...kinds: ListKind[]) => kinds.includes(list);
  // (D537, history-48) What is chosen on the map brought into view in its list; (history-46) the Events list kept at
  // the date viewed (its red line).
  const chosenKey = s.selection && 'id' in s.selection ? String(s.selection.id) : '';
  useEffect(() => {
    const box = listBox.current;
    if (!box || !chosenKey) return;
    const row = box.querySelector<HTMLElement>('.row.sel');
    if (row) { const r = row.getBoundingClientRect(), b = box.getBoundingClientRect(); if (r.top < b.top + 30 || r.bottom > b.bottom) row.scrollIntoView({ block: 'center' }); }
  }, [chosenKey]);
  useEffect(() => {
    const box = listBox.current;
    if (!box || list !== 'events' || s.selection?.kind === 'event') return;
    const line = box.querySelector<HTMLElement>('.events-now-line');
    if (line) { const r = line.getBoundingClientRect(), b = box.getBoundingClientRect(); if (r.top < b.top + 30 || r.bottom > b.bottom - 10) line.scrollIntoView({ block: 'center' }); }
  }, [list, s.time.day]);
  const filtered = list === 'countries' || list === 'places' || list === 'events' || list === 'areas';
  const setFilter = (v: string) => s.set({ listFilters: { ...s.listFilters, [list]: v } });
  // (D7005) Ctrl+A in the list, or in its filter with something typed: all it shows, the one chosen staying first.
  const all = filtered && filter.trim() ? listed(s, list, filter) : null;
  const chooseListed = (m = listed(s, list, filter)) => {
    if (!m?.ids.length) return;
    const now = s.selection?.kind === m.kind && m.ids.includes(s.selection.id) ? s.selection.id : m.ids[0];
    s.set({ selection: { kind: m.kind, id: now }, multi: m.ids.length > 1 ? m : null, designAll: null });
  };
  return (
    <div className="list-panel" data-list={list} ref={listBox} onKeyDown={(e) => {
      if (!filtered || !(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== 'a') return;
      if (e.target instanceof HTMLInputElement && !(filter.trim() && e.target.type === 'search')) return;
      e.preventDefault(); e.stopPropagation(); chooseListed();
    }}>
      {filtered && (
        <div className="list-filter">
          <input type="search" placeholder="Filter by name" value={filter} onChange={(e) => setFilter(e.target.value)} onKeyDown={(e) => { if (e.key !== 'Escape') return; if (filter) setFilter(''); else { e.stopPropagation(); e.currentTarget.blur(); } }} data-testid={`list-filter-${list}`} aria-label="Filter the list by name" />
          {all && all.ids.length > 1 && <button className="small" onClick={() => chooseListed(all)} title={keyWords('All the filter shows (Ctrl+A)')} data-testid={`choose-listed-${list}`}>Choose all {all.ids.length}</button>}
          {/* (scale-26, D587) Which chapters the Events list shows, here too (the same choice as the Timeline page's Chapters). */}
          {list === 'events' && s.world && sortedGroups(s.world).length > 0 && <button className={`small${s.eventFilter ? ' on' : ''}`} onClick={(ev) => {
            const groups = sortedGroups(s.world!), all = [...groups.map((g) => g.id), cmd.UNGROUPED], chosen = new Set(s.eventFilter ?? all);
            const toggle = (id: string) => { const next = all.filter((g) => (g === id ? !chosen.has(g) : chosen.has(g))); s.set({ eventFilter: next.length === all.length ? null : next }); };
            openMenu(ev, [
              { label: 'Every chapter', checked: !s.eventFilter, run: () => s.set({ eventFilter: null }), testId: 'events-groups-all' },
              ...groups.map((g): MenuItem => ({ label: g.name, checked: chosen.has(g.id), run: () => toggle(g.id), testId: `events-group-${g.name}` })),
              { label: 'Unsorted', checked: chosen.has(cmd.UNGROUPED), run: () => toggle(cmd.UNGROUPED), testId: 'events-group-none' },
            ], 'Chapters shown');
          }} title="Show only some chapters (as the Timeline page's Chapters do)" data-testid="events-groups">Chapters <Icon name="down" size={12} /></button>}
        </div>
      )}
      {/* (D519, scale-9) Events hidden by the choice of chapters said under the filter box, not after the last event. */}
      {on('events') && hiddenEvents > 0 && (
        <div className="muted pad" data-testid="events-hidden">{hiddenEvents} hidden by the choice of chapters · <button className="small" onClick={() => s.set({ eventFilter: null })}>show all</button></div>
      )}
      <div className="lists">
      {on('maps') && <Section title="Maps" onAdd={() => s.openGallery()} addLabel="Map" addHint="Choose a kind of map in the New map window" quiet>
        {/* (D441) Linked maps stand under the map they are on. */}
        <MapRows />
        {/* (D530, mapstudio-99) No map yet: said in the list. (dialogs-120) Export data is in the File menu only. */}
        {!w.all('map_space').length && <div className="muted pad" data-testid="maps-none">No map yet: choose one in the gallery.</div>}
      </Section>}
      {on('layers') && <Section title="Layers" onAdd={looksPage ? undefined : () => s.set({ dialog: 'new-layer' })} addLabel="Layer" addHint="Another layer of this map: borders, areas or terrain" addOff={currentSpace ? undefined : 'Make a map first: a layer belongs to a map'} quiet>
        {currentSpace?.kind === 'plane' && flatOf(currentSpace) && <FlatLayers />}
        {currentSpace?.kind === 'plane' && layers.length > 0 && <div className="flat-group-head flat-owners-head"><span className="flat-group-name">Districts and owners</span></div>}
        {layers.map((l) => <LayerRow key={l.id} id={l.id} />)}
      </Section>}
      {on('countries') && (() => {
        // (D538, history-77, -98, -99) One word for the list and its button: countries; powers on maps of space;
        // districts on flat and city maps. (D537, history-45) Its rarer actions in a ▾ beside "+ Country".
        // (D533) On the Looks page nothing is made here: only the label style of them all.
        const space = isSpaceMap(currentSpace), plane = currentSpace?.kind === 'plane';
        const word = plane ? 'District' : space ? 'Power' : 'Country';
        const groupNew = async () => { const name = await s.askText('New group', 'Name (e.g. Europe)', '', 'Create group'); if (name) s.execute((wd) => cmd.createEntityGroup(wd, name, s.chosen('entity'))); };
        const labelStyle = { label: `Label style for all ${plane ? 'districts' : space ? 'powers' : 'countries'}…`, testId: 'open-label-style', run: () => (looksPage ? s.set({ selection: null, multi: null, designAll: 'labels' }) : s.set({ dialog: 'label-style' })) };
        const more = (): MenuItem[] => looksPage ? (political.length ? [labelStyle] : []) : [
          { label: `New group${s.chosen('entity').length > 1 ? ` of the ${s.chosen('entity').length} chosen` : ''}…`, testId: 'new-entity-group', run: groupNew },
          ...(political.length ? [labelStyle] : []),
          ...(currentSpace && basemapSourceOf(currentSpace) === 'natural-earth' ? [{ label: 'Add today\'s countries…', testId: 'open-add-countries', run: () => s.set({ dialog: 'add-countries' }) }] : []),
          ...(currentSpace && !isSpaceMap(currentSpace) ? [{ label: 'Import borders from files…', testId: 'open-import-borders', run: () => s.set({ dialog: 'import-borders' }) }] : []),
        ];
        const add = () => setNewEntity({ name: '', type: 'polity' });
        return <Section title={plane ? 'Districts and owners' : space ? 'Powers' : 'Countries'} onAdd={looksPage ? undefined : add} addLabel={word} addHint={`A new ${word.toLowerCase()}; then draw its land`} addTestId="new-country" menu={looksPage && !political.length ? undefined : more} menuTestId="countries-more">
        {newEntityForm('countries')}
        {/* (D538, history-79) Empty: "None yet" and one clear button first. */}
        {!political.length && !newEntity && <div className="muted pad list-empty" data-testid="countries-empty">No {plane ? 'districts' : space ? 'powers' : 'countries'} yet{looksPage ? ': they are made in History.' : <>: <button className="small primary" onClick={add} data-testid="new-country-first">+ {word}</button> makes one.</>}</div>}
        <EntityRows sig={entitySig} section="countries" filter={filter} />
      </Section>;
      })()}
      {/* (space-107, D583) A map of space draws no characters or cities: they are the project's, shown on its land maps. */}
      {on('places') && isSpaceMap(currentSpace) && <div className="muted pad" data-testid="places-space-note">Characters and cities are not drawn on a map of space: they belong to the whole project and show on its land maps.</div>}
      {on('places') && <Section title="Characters" onAdd={looksPage ? undefined : () => setNewEntity({ name: '', type: 'character' })} addLabel="Character" addHint="A new character, put on the map with a click">
        {newEntityForm('characters')}
        <EntityRows sig={entitySig} section="characters" filter={filter} />
        {!characters.length && !(newEntity?.type === 'character') && <div className="muted pad">None yet.{looksPage || isSpaceMap(currentSpace) ? '' : ' Characters are points on the map that move over time.'}</div>}
      </Section>}
      {/* (flatcity-77) On a flat or city map a place is "+ Place". */}
      {on('places') && <Section title="Cities and others" onAdd={looksPage ? undefined : () => setNewEntity({ name: '', type: 'settlement' })} addLabel={currentSpace?.kind === 'plane' ? 'Place' : 'City'} addHint="Put on the map with a click" menu={!looksPage && currentSpace && basemapSourceOf(currentSpace) === 'natural-earth' ? () => [{ label: 'Add today\'s cities…', testId: 'open-add-cities', run: () => s.set({ dialog: 'add-cities' }) }] : undefined} menuTestId="cities-more">
        {newEntityForm('cities')}
        <EntityRows sig={entitySig} section="cities" filter={filter} />
        {!others.length && newEntity?.type !== 'settlement' && <div className="muted pad">None yet.{looksPage || isSpaceMap(currentSpace) ? '' : ' Cities are points on the map, founded and abandoned at dates.'}</div>}
      </Section>}
      {on('areas') && <Section title="Areas, lines and points" onAdd={looksPage ? undefined : () => { if (!featureLayers(s).length) { s.set({ dialog: 'new-layer', newLayerKind: 'line' }); return; } if (s.pageNow() !== 'history') s.jumpTo('history'); s.set({ tool: 'feature' }); }} addLabel={!featureLayers(s).length ? 'Area…' : s.pageNow() === 'history' ? 'Area' : 'Area in History ↗'} addHint={!featureLayers(s).length ? 'First a layer to hold areas, lines and points (New layer), then draw' : 'Takes the Areas, lines and points tool'}>
        <FeatureRows filter={filter} />
      </Section>}
      {/* (D538, history-123) In History the Time bar has "+ Event": the list's own waits in its ▾ (elsewhere it keeps the button). */}
      {on('events') && <Section title="Events" quiet onAdd={looksPage || (s.pageNow() === 'history' && s.panelOpen('timebar')) ? undefined : () => s.set({ dialog: 'new-event' })} addLabel="Event" addHint="A new event at the date being viewed"
        // (words-28) The list's occasional commands in its ▾, not as links under it.
        menu={looksPage ? undefined : () => [...(s.pageNow() === 'history' && s.panelOpen('timebar') ? [{ label: 'New event…', shortcut: 'Ctrl+E', testId: 'events-new', run: () => s.set({ dialog: 'new-event' }) }] : []), { label: 'Event types…', testId: 'open-event-types', run: () => s.panelOrDialog('types', 'event-types') }]} menuTestId="events-more">
        <EventRows sig={eventSig} filter={filter} />
        {!events.length && <div className="muted pad">No events yet.</div>}
      </Section>}
      </div>
    </div>
  );
}

/**
 * What kind of map a row of the Maps list is, in a few words (D530, mapstudio-36): its kind, and, on hover, more. Left
 * out where the name says it already ('The solar system · the solar system').
 */
function mapKindNote(sp: MapSpaceRow): { short: string; long: string } {
  const say = (short: string, long = short) => ({ short: sp.name.toLowerCase().includes(short.toLowerCase().replace(/^(a|the) /, '')) ? '' : short, long });
  if (isStarMap(sp)) return say('star map', 'A star map with borders');
  if (sp.kind === 'plane') return say(flatSizeText(sp), `A flat map, ${flatSizeText(sp)}`);
  const space = spaceSettingsOf(sp);
  if (space) {
    if (space.catalogue === 'galaxy') return say('galaxy', space.galaxy?.kind === 'invented' ? 'A galaxy of its own' : 'A galaxy');
    if (space.catalogue === 'solar') return say('solar system', space.own ? 'A solar system of your own' : 'The solar system');
    return say('stars', `Stars within ${Math.round(space.radiusLy).toLocaleString()} light-years`);
  }
  return say('globe', `A globe, radius ${Math.round((sp.radius_m ?? 0) / 1000).toLocaleString()} km`);
}

/**
 * The Maps list's rows (D530): a click views a map; a double-click renames it in place (mapstudio-28, dialogs-119); a
 * small ⋯ on the row under the pointer and on the chosen one opens its menu (mapstudio-37); a row dragged above or
 * below another puts the maps in that order (mapstudio-41), onto its middle links it there (mapstudio-42).
 */
function MapRows() {
  const s = useStore();
  const w = s.world!;
  const [editing, setEditing] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; over: string | null; where: 'above' | 'below' | 'on' } | null>(null);
  const rows = mapTree(w);
  const view = (id: string) => { const before = s.spaceId; s.set({ selection: null, spaceId: id, layerId: w.all('layer').find((l) => l.space_id === id && l.kind === 'partition')?.id ?? '' }); s.mapChanged(before); s.showMap(); };
  const drop = () => {
    if (!drag?.over || drag.over === drag.id) { setDrag(null); return; }
    if (drag.where === 'on') s.askLink({ mode: 'map', spaceId: drag.id, onSpaceId: drag.over });
    else {
      const order = rows.map((r) => r.space.id).filter((id) => id !== drag.id);
      order.splice(order.indexOf(drag.over) + (drag.where === 'below' ? 1 : 0), 0, drag.id);
      s.execute((wd) => orderMaps(wd, order));
    }
    setDrag(null);
  };
  return <>{rows.map(({ space: sp, depth }) => {
    const note = linkOf(w, sp) ? { short: LINK_KIND_NAMES[linkOf(w, sp)!.link.kind], long: `${sp.name} is ${linkText(w, sp)}` } : mapKindNote(sp);
    const over = drag && drag.over === sp.id && drag.id !== sp.id ? ` drop-${drag.where}` : '';
    return (
      <div {...asRow} key={sp.id} className={`row map-row ${sp.id === s.spaceId ? 'sel' : ''}${depth ? ' map-under' : ''}${over}`} style={depth ? { paddingLeft: 10 + 14 * depth } : undefined} data-depth={depth} data-testid={`map-row-${sp.name}`}
        onContextMenu={(ev) => openMenu(ev, mapMenuItems(sp.id), sp.name)} title={`${note.long}. A click views it; a double-click renames it; drag it to put it in order, onto another map to link it there, or onto a city, country or area on the map to link it as that place`}
        onClick={() => { if (editing !== sp.id) view(sp.id); }} onDoubleClick={() => setEditing(sp.id)}
        draggable={editing !== sp.id} onDragStart={(e) => { e.dataTransfer.effectAllowed = 'copyMove'; e.dataTransfer.setData('text/plain', sp.name); e.dataTransfer.setData(MAP_DRAG_TYPE, sp.id); setDrag({ id: sp.id, over: null, where: 'on' }); }}
        onDragOver={(e) => { if (!drag) return; e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(), f = (e.clientY - r.top) / r.height; const where = f < 0.3 ? 'above' : f > 0.7 ? 'below' : 'on'; if (drag.over !== sp.id || drag.where !== where) setDrag({ ...drag, over: sp.id, where }); }}
        onDrop={(e) => { e.preventDefault(); drop(); }} onDragEnd={() => setDrag(null)}>
        {depth > 0 && <span className="map-under-mark" aria-hidden="true">└ </span>}
        {editing === sp.id
          ? <input className="row-rename" autoFocus defaultValue={sp.name} onClick={(e) => e.stopPropagation()} data-testid="map-rename-input"
              onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); else if (e.key === 'Escape') { (e.target as HTMLInputElement).value = sp.name; (e.target as HTMLInputElement).blur(); } }}
              onBlur={(e) => { const v = e.target.value.trim(); setEditing(null); if (v && v !== sp.name) s.execute((wd) => renameMap(wd, sp.id, v)); }} />
          : <span className="map-row-name">{sp.name}{note.short && <span className="muted"> · {note.short}</span>}</span>}
        <button className="row-more icon-only" onClick={(e) => { e.stopPropagation(); openMenu(e, mapMenuItems(sp.id), sp.name); }} title="This map's menu: rename, copy, link, delete…" aria-label={`Menu of ${sp.name}`} data-testid={`map-more-${sp.name}`}><Icon name="more" /></button>
      </div>
    );
  })}</>;
}

/** Field layers' own kinds (D530, mapstudio-101): 'radiation', 'floods', 'heatmap'. */
const fieldKindWord = (style: string): string => { const t = fieldLayerStyleOf(style).type; return (FIELD_TYPES[t]?.name ?? 'conditions').toLowerCase(); };
/** The tools that draw territory: only with one in hand is a territory layer drawn on (mapstudio-45). */
const TERRITORY_TOOLS = ['lasso', 'pen', 'polygon', 'vertex', 'split', 'regions'];

/**
 * A row of the Layers list (D530): its box (Alt+click: this layer alone, and again: the others back, mapstudio-48); its
 * name (a double-click renames it in place, mapstudio-47) and kind ('territory', mapstudio-100; a condition layer's own
 * kind, -101), cut with … where long (-46); '· drawing here' on the one layer drawn on now, in History only (-44, -45);
 * its right-click menu: Rename, Move up, Move down, Delete (-4).
 */
function LayerRow({ id }: { id: string }) {
  const s = useStore();
  const w = s.world!;
  const l = w.get('layer', id);
  const [editing, setEditing] = useState(false);
  if (!l) return null;
  const sp = w.get('map_space', l.space_id);
  const siblings = w.all('layer').filter((x) => x.space_id === l.space_id).sort((a, b) => a.sort_order - b.sort_order);
  const feat = isFeatureKind(l.kind), field = l.kind === 'field';
  const history = s.pageNow() === 'history' && !isStarMap(sp);
  const here = history && (field ? s.tool === 'field' && s.fieldLayerId === l.id : feat ? s.tool === 'feature' && s.featureLayerId === l.id : l.id === s.layerId && TERRITORY_TOOLS.includes(s.tool));
  const chosen = s.selection?.kind === 'layer' && s.selection.id === l.id;
  const kind = feat ? (l.kind === 'area' ? 'areas' : l.kind === 'line' ? 'lines' : 'points') : field ? fieldKindWord(l.style) : 'territory';
  // (D538, history-104) A click only chooses the layer (and the one drawn on next); its drawing tool is taken up by the
  // row's small "Draw" (History), so the next click on the map does not draw unasked. A double-click renames (D530).
  const choose = () => { if (s.inHand?.('layer', l.id)) return; if (chosen) { s.set({ selection: null }); return; } (field ? s.set({ selection: { kind: 'layer', id: l.id }, fieldLayerId: l.id, fieldSource: s.fieldLayerId === l.id ? s.fieldSource : {} }) : feat ? s.set({ selection: { kind: 'layer', id: l.id }, featureLayerId: l.id, reshapeId: null }) : s.set({ selection: { kind: 'layer', id: l.id }, layerId: l.id, tool: s.tool === 'feature' || s.tool === 'field' ? 'select' : s.tool })); };
  const drawOn = () => { const pg = s.pageNow(); if (field) s.set({ selection: { kind: 'layer', id: l.id }, fieldLayerId: l.id, fieldSource: s.fieldLayerId === l.id ? s.fieldSource : {}, tool: toolIfHere('field', pg, s.tool) }); else if (feat) s.set({ selection: { kind: 'layer', id: l.id }, featureLayerId: l.id, tool: toolIfHere('feature', pg, s.tool), reshapeId: null }); else s.set({ selection: { kind: 'layer', id: l.id }, layerId: l.id, tool: toolIfHere('lasso', pg, s.tool) }); };
  const solo = () => {
    const others = siblings.filter((x) => x.id !== l.id);
    // (Alone already: the others shown again; else this one alone.)
    const alone = !!l.visible && others.every((x) => !x.visible);
    s.execute((wd) => showLayers(wd, Object.fromEntries([[l.id, true], ...others.map((x) => [x.id, alone])])));
  };
  const menu = (e: React.MouseEvent) => {
    const i = siblings.findIndex((x) => x.id === l.id), h = layerHoldings(w, l.id);
    const what = [h.changes ? `${h.changes.toLocaleString()} ${h.changes === 1 ? 'change' : 'changes'} of history` : '', h.things ? `${h.things.toLocaleString()} ${h.things === 1 ? 'thing' : 'things'} drawn` : ''].filter(Boolean).join(' and ');
    openMenu(e, [
      { label: 'Rename…', run: () => setEditing(true), testId: 'layer-menu-rename' },
      { label: 'Move up', run: () => s.execute((wd) => moveWorldLayer(wd, l.id, -1)), disabled: i === 0, testId: 'layer-menu-up' },
      { label: 'Move down', run: () => s.execute((wd) => moveWorldLayer(wd, l.id, 1)), disabled: i === siblings.length - 1, testId: 'layer-menu-down' },
      // (D578, history-71) A conditions layer's sources all taken away: here, not among the tool's settings.
      ...(field ? (() => { const srcs = w.all('feature').filter((f) => f.layer_id === l.id); return [{ label: srcs.length ? `Remove all ${srcs.length} source${srcs.length === 1 ? '' : 's'}` : 'No sources to remove', disabled: !srcs.length, testId: 'field-clear',
        run: () => { const n = srcs.length; if (s.execute((wd) => cmd.deleteFeatures(wd, wd.all('feature').filter((f) => f.layer_id === l.id).map((f) => f.id)))) s.toast(`${n} source${n === 1 ? '' : 's'} removed.`, 'info', { label: 'Undo', run: () => s.undo() }); } } as MenuItem]; })() : []),
      'divider',
      { heading: what ? `On it: ${what}` : 'Nothing is drawn on it' },
      { label: `Delete “${l.name}”${what ? ' and what is on it' : ''}`, danger: true, disabled: siblings.length < 2, testId: 'layer-menu-delete',
        run: () => { if (s.execute((wd) => deleteWorldLayer(wd, l.id))) { if (s.layerId === l.id) s.set({ layerId: siblings.find((x) => x.id !== l.id && x.kind === 'partition')?.id ?? '' }); if (chosen) s.set({ selection: null }); s.toast(`The layer “${l.name}” is deleted${what ? `, with ${what}` : ''}.`, 'info', { label: 'Undo', run: () => s.undo() }); } } },
    ], l.name);
  };
  return (
    <div {...asRow} className={`row layer-row ${chosen ? 'sel' : ''} ${here ? 'drawing' : ''}`} data-testid="layer-row" data-drop={`layer:${l.id}`} title={s.pageNow() === 'looks' ? (chosen ? 'Click again to let it go' : 'Design its looks') : chosen ? 'Click again to unselect' : `Choose this layer (shown in Properties)${history ? '; Draw to draw on it' : ''}; a double-click renames it; right-click for more`}
      onClick={() => { if (!editing) choose(); }} onContextMenu={menu} onDoubleClick={(e) => { if ((e.target as HTMLElement).tagName !== 'INPUT') setEditing(true); }}>
      <input type="checkbox" checked={!!l.visible} title="Show or hide (Alt+click: this layer alone; again: the others back)" onClick={(e) => { e.stopPropagation(); if (e.altKey) { e.preventDefault(); solo(); } }} onChange={(e) => { if (!(e.nativeEvent as MouseEvent).altKey) s.execute((wd) => cmd.updateLayer(wd, l.id, { visible: e.target.checked ? 1 : 0 })); }} data-testid="layer-visible-box" />
      {editing
        ? <input className="row-rename" autoFocus defaultValue={l.name} onClick={(e) => e.stopPropagation()} data-testid="layer-rename-input"
            onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); else if (e.key === 'Escape') { (e.target as HTMLInputElement).value = l.name; (e.target as HTMLInputElement).blur(); } }}
            onBlur={(e) => { const v = e.target.value.trim(); setEditing(false); if (v && v !== l.name) s.execute((wd) => cmd.updateLayer(wd, l.id, { name: v })); }} />
        : <span className="layer-text"><span className="layer-name">{l.name}</span><span className="muted"> · {kind}{here ? ' · drawing here' : ''}</span></span>}
      {history && !here && !editing && <button className="small layer-draw" onClick={(e) => { e.stopPropagation(); drawOn(); }} title="Take up its drawing tool" data-testid="layer-draw">Draw</button>}
    </div>
  );
}
