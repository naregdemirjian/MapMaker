// The lists (D199), each a panel of its own (S1, D234): maps, layers, countries, people and places, areas; each with its
// "+" button, and a filter where the list is long (tidy stage, D213: moved here from Panels.tsx). (D674) Two of the five
// that stand in every room are made of them: the Cast (all who and what is in the story, section by section) and the
// Maps (with the layers of the one viewed). The events are the Story list's (Story.tsx).
import { MAP_DRAG_TYPE } from '../own-maps.ts';
import { mapTree, linkOf, linkText, LINK_KIND_NAMES } from '../../domain/links.ts';
import { useState, useRef, useEffect, useMemo } from 'react';
import { flatOf, flatSizeText } from '../../domain/flat.ts';
import { FlatLayers } from '../components/FlatBuild.tsx';
import { useStore, store } from '../store.ts';
import { useKeptScroll } from '../kept-scroll.ts';
import { toolIfHere } from '../tools.ts';
import * as cmd from '../../domain/commands.ts';
import { add } from '../../core-time/index.ts';
import { basemapSourceOf, isSpaceMap, spaceSettingsOf } from '../../world-model/world-settings.ts';
import { isStarMap } from '../../world-model/star-map.ts';
import type { MapSpaceRow } from '../../world-model/schema.ts';
import { openMenu } from '../components/ContextMenu.tsx';
import { panelFits, panelOn } from '../shell/studios.ts';
import type { MenuItem } from '../store.ts';
import { mapMenuItems } from '../link-actions.ts';
import { savedViews } from '../../domain/views.ts';
import { saveViewAsked } from '../saved-views.ts';
import { ViewRows } from './SavedViews.tsx';
import { deleteWorldLayer, moveWorldLayer, orderMaps, layerHoldings, showLayers } from '../../domain/map-ops.ts';
import { renameMap } from '../../domain/links.ts';
import { fieldLayerStyleOf, FIELD_TYPES } from '../../domain/fields.ts';
import { FeatureRows, featureLayers, featuresListed } from '../components/Features.tsx';
import { CountryRows, countriesByDate, EntityRows, landAtNow, landSpan, outlinerLists, PinnedRows } from './CastRows.tsx';
import { landUnit, useLand } from '../land.ts';
import { chapterNow } from '../chapter.ts';
import { chapterTree, homeChapter } from '../../domain/chapters.ts';
import { canBeInView, useInView } from '../in-view.ts';
import { MapAsSeen } from '../map-pictures.tsx';
import { StatusMark } from '../status.tsx';
import { statusOf } from '../../domain/status.ts';
import type { World } from '../../world-model/world.ts';
import { pins } from '../../domain/pins.ts';
import { isFeatureKind } from '../../render-engine/feature-style.ts';
import { nameMatches } from '../name-match.ts';
import { fmt } from '../inputs.tsx';
import { Icon, Fold, signed } from '../components/Icon.tsx';
import { asRow } from '../rows.ts';
import { keyWords } from '../keys.ts';

/**
 * `quiet` (D530, mapstudio-97): no heading line where the panel's tab already names it; its + stays at the right.
 * (D537, history-45) `menu`: the section's rarer actions in a small ▾ beside its + button.
 * (D674) `fold`: one of several in a list: folded by a click on its name (kept under this key), with how many it has (`found`: of
 * them, those the filter finds). (D675) `folds`: this one is folded until it is opened; `unit`: what its numbers are in.
 */
export function Section({ title, onAdd, addLabel, addHint, addOff, addTestId, quiet, menu, menuTestId, fold, folds, count, found, unit, children }: { title: string; onAdd?: () => void; addLabel?: string; addHint?: string; addOff?: string; addTestId?: string; quiet?: boolean; menu?: () => MenuItem[]; menuTestId?: string; fold?: string; folds?: boolean; count?: number; found?: number; unit?: string; children: React.ReactNode }) {
  const shut = !!fold && store.collapsed.includes(fold) !== !!folds, add = onAdd && (() => { if (shut) store.toggleCollapsed(fold!); onAdd(); });
  return (
    <section className="section">
      {/* (D538, history-98) The heading on one line, cut with … where it must be (whole on hover). */}
      <div className={`section-head list-head${quiet ? ' quiet' : ''}`}>{fold
        ? <button className="list-title folds" data-looks="" title={shut ? 'Open it' : 'Fold it'} aria-expanded={!shut} onClick={() => store.toggleCollapsed(fold)} data-testid={`list-fold-${fold}`}><Fold open={!shut} /><span className="cut">{title}</span>{!!count && <span className="muted">{found === undefined || found === count ? '' : `${found.toLocaleString()} of `}{count.toLocaleString()}{unit && !shut && <span className="list-unit">{` · ${unit}`}</span>}</span>}</button>
        : <span className="list-title" title={title}>{quiet ? '' : title}</span>}{add && <button className="small" onClick={add} disabled={!!addOff} title={addOff ?? addHint} data-testid={addTestId ?? (quiet ? `add-${title.toLowerCase()}` : undefined)}>+ {signed(addLabel ?? 'New')}</button>}
        {menu && <button className="small list-more icon-only" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); openMenu({ clientX: r.left, clientY: r.bottom + 2, preventDefault: () => {} }, menu(), title); }} aria-haspopup="menu" title="More for this list" data-testid={menuTestId}><Icon name="down" size={12} /></button>}</div>
      {!shut && <div className="section-body">{children}</div>}
    </section>
  );
}

/** (D676) The lists narrowed to what is on the map in view: the tick for it in their menus, and what says so with its way back. */
export const inViewItem = (): MenuItem => ({ label: 'Only what is in view on the map', checked: store.listInView, testId: 'list-in-view', run: () => store.set({ listInView: !store.listInView }) });
export const OnlyInView = () => <div className="story-only" data-testid="list-only-in-view"><span className="muted cut">Only what is in view</span><button className="small" onClick={() => store.set({ listInView: false })} data-looks="">show all</button></div>;

export type ListKind = 'cast' | 'maps' | 'layers' | 'countries' | 'places' | 'areas';
/** (D674) What two of the five lists are made of. */
const MADE_OF: Partial<Record<ListKind, ListKind[]>> = { cast: ['countries', 'places', 'areas'], maps: ['maps', 'layers'] };

/** (D7005) All a list shows, chosen together. */
function listed(s: ReturnType<typeof useStore>, list: ListKind, filter: string): { kind: 'entity' | 'feature'; ids: string[] } | null {
  if (list === 'areas') return { kind: 'feature', ids: featuresListed(s, filter) };
  if (list !== 'countries' && list !== 'places' && list !== 'cast') return null;
  const l = outlinerLists(s), named = namedIn(s, filter);
  return { kind: 'entity', ids: [...(list === 'places' ? [] : l.political), ...(list === 'countries' ? [] : [...l.characters, ...l.others])].filter(named).map((e) => e.id) };
}
/** Whether a thing answers the filter, by its name or one it had. */
const namedIn = (s: ReturnType<typeof useStore>, filter: string) => (e: { id: string; name: string }) => !filter.trim() || nameMatches(e.name, filter) || (s.engine?.namesOf(e.id) ?? []).some((n) => nameMatches(n.name, filter));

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
  const { political, characters, others } = lists;
  // (D675) Every country's land over time, for the numbers and small graphs of their rows; the Cast by the date viewed: who is
  // on the map now, who is gone, who comes later. (Left to itself, a project whose land never changes, or whose countries are
  // in groups of the user's own, is listed by name.)
  const land = useLand(list === 'cast' || list === 'countries'), span = landSpan(land), moves = !!land && land.changes.some((c) => Number.isFinite(c.t.day));
  const byDate = list === 'cast' && !!land && (s.castBy ?? (moves && !political.some((e) => e.group_id) ? 'date' : 'name')) === 'date';
  // Long lists are drawn again only when what they show changes (see EntityRows).
  const entitySig = `${lists.sig}|${s.time.day}:${s.time.ms}|${s.engine?.revision ?? 0}|${w.tableRevision('meta')}|${chapterNow() ?? ''}|${s.chosen('entity').join(',')}|${s.chosen('feature').join(',')}|${s.selection?.kind === 'group' ? s.selection.id : ''}`;
  const when = useMemo(() => (byDate ? countriesByDate(land!, s.time, political, s.castLargest) : null), [byDate, land, entitySig, s.castLargest]);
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
  // (D674) In the Cast and the Maps list, a part the map viewed can have, and (the layers) not open beside it already.
  const parts = MADE_OF[list], on = (k: ListKind) => k === list || (!!parts?.includes(k) && panelFits(k, s.pageNow(), currentSpace) && !(k === 'layers' && (s.panelOpen('layers') || !panelOn('layers', s.pageNow()))));
  const cast = list === 'cast', fold = (k: string) => (parts ? `${list}:${k}` : undefined);
  // (D537, history-48) What is chosen on the map brought into view in its list.
  const chosenKey = s.selection && 'id' in s.selection ? String(s.selection.id) : '';
  useEffect(() => {
    const box = listBox.current;
    if (!box || !chosenKey) return;
    // (One pinned stands in the list twice: the one in sight will do, else that in its own part.)
    const rows = [...box.querySelectorAll<HTMLElement>('.row.sel')], b = box.getBoundingClientRect(), last = rows[rows.length - 1];
    if (last && !rows.some((x) => { const r = x.getBoundingClientRect(); return r.top >= b.top + 30 && r.bottom <= b.bottom; })) last.scrollIntoView({ block: 'center' });
  }, [chosenKey]);
  const filtered = cast || list === 'countries' || list === 'places' || list === 'areas';
  const setFilter = (v: string) => s.set({ listFilters: { ...s.listFilters, [list]: v } });
  // (D676) Only what is on the map in view, where that is asked.
  const near = cast && s.listInView && canBeInView(), seen = useInView(near), only = seen?.countries;
  const mine = (m: ReturnType<typeof listed>) => (m && seen ? { ...m, ids: m.ids.filter((id) => seen.countries.has(id) || seen.entities.has(id) || seen.features.has(id)) } : m);
  // (D7005) Ctrl+A in the list, or in its filter with something typed: all it shows, the one chosen staying first.
  const all = filtered && filter.trim() ? mine(listed(s, list, filter)) : null;
  // (In the Cast, a part with nothing the filter finds is left out while it is looked for.)
  const looked = cast && !!filter.trim();
  const foundOf = (things: Array<{ id: string; name: string }>) => (looked || seen ? things.filter((e) => namedIn(s, filter)(e) && (!seen || seen.countries.has(e.id) || seen.entities.has(e.id))).length : undefined);
  const areas = seen ? featuresListed(s, filter).filter((id) => seen.features.has(id)).length : looked ? featuresListed(s, filter).length : undefined;
  const chooseListed = (m = mine(listed(s, list, filter))) => {
    if (!m?.ids.length) return;
    const now = s.selection?.kind === m.kind && m.ids.includes(s.selection.id) ? s.selection.id : m.ids[0];
    s.set({ selection: { kind: m.kind, id: now }, multi: m.ids.length > 1 ? m : null, designAll: null });
  };
  const order = (): MenuItem[] => [
    { label: 'By the date viewed', checked: byDate, testId: 'cast-by-date', run: () => s.set({ castBy: 'date' }) },
    { label: 'All of them, by name', checked: !byDate, testId: 'cast-by-name', run: () => s.set({ castBy: 'name' }) },
    'divider',
    { label: 'The largest first', checked: s.castLargest, disabled: !byDate, why: 'Only when listed by the date', testId: 'cast-largest', run: () => s.set({ castLargest: !s.castLargest }) },
    ...(canBeInView() ? ['divider', inViewItem()] satisfies MenuItem[] : []),
  ];
  const pinned = cast && !looked && !seen ? pins(w).length : 0, chapter = byDate && !!chapterNow(), sig = seen ? `${entitySig}|${seen.key}` : entitySig;
  return (
    <div className="list-panel" data-list={list} ref={listBox} onKeyDown={(e) => {
      if (!filtered || !(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== 'a') return;
      if (e.target instanceof HTMLInputElement && !(filter.trim() && e.target.type === 'search')) return;
      e.preventDefault(); e.stopPropagation(); chooseListed();
    }}>
      {filtered && (
        <div className="list-filter" data-looks="">
          <input type="search" placeholder={cast ? 'Filter the cast' : 'Filter by name'} value={filter} onChange={(e) => setFilter(e.target.value)} onKeyDown={(e) => { if (e.key !== 'Escape') return; if (filter) setFilter(''); else { e.stopPropagation(); e.currentTarget.blur(); } }} data-testid={`list-filter-${list}`} aria-label="Filter the list by name" />
          {all && all.ids.length > 1 && <button className="small" onClick={() => chooseListed(all)} title={keyWords('All the filter shows (Ctrl+A)')} data-testid={`choose-listed-${list}`}>Choose all {all.ids.length}</button>}
          {cast && (land || canBeInView()) && <button className="small icon-only" onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); openMenu({ clientX: b.left, clientY: b.bottom + 2, preventDefault: () => {} }, order(), 'The countries'); }} aria-haspopup="menu" title="How the countries are listed" aria-label="How the countries are listed" data-testid="cast-order"><Icon name="down" size={12} /></button>}
        </div>
      )}
      {near && <OnlyInView />}
      <div className={`lists${byDate ? '' : ' by-name'}`} style={{ '--land-at': landAtNow(span, s.time) } as React.CSSProperties}>
      {on('maps') && <Section title="Maps" onAdd={() => s.openGallery()} addLabel="Map" addHint="Choose a kind of map in the New map window" quiet>
        {/* (D441) Linked maps stand under the map they are on. */}
        <MapRows />
        {/* (D530, mapstudio-99) No map yet: said in the list. (dialogs-120) Export data is in the File menu only. */}
        {!w.all('map_space').length && <div className="muted pad" data-testid="maps-none">No map yet: choose one in the gallery.</div>}
      </Section>}
      {/* (D682) What was looked at and kept, under the maps. */}
      {on('maps') && w.rows('map_space').length > 0 && <Section title="Saved views" fold={fold('views')} count={savedViews(w).length || undefined} onAdd={() => void saveViewAsked()} addLabel="View" addHint="Keep what you look at now under a name: the map, the place, the date, the room and the layers" addTestId="save-view">
        {savedViews(w).length ? <ViewRows /> : <div className="muted pad" data-testid="views-none">None yet: + View keeps the place, the date, the room and the layers you look at now.</div>}
      </Section>}
      {/* (D674) Under the maps, the layers of the one viewed. */}
      {on('layers') && currentSpace && <Section title={parts ? `Layers of ${currentSpace.name}` : 'Layers'} fold={fold('layers')} onAdd={looksPage ? undefined : () => s.set({ dialog: 'new-layer' })} addLabel="Layer" addHint="Another layer of this map: borders, areas or terrain" addOff={currentSpace ? undefined : 'Make a map first: a layer belongs to a map'} addTestId="add-layers" quiet={!parts}>
        {currentSpace?.kind === 'plane' && flatOf(currentSpace) && <FlatLayers />}
        {currentSpace?.kind === 'plane' && layers.length > 0 && <div className="flat-group-head flat-owners-head"><span className="flat-group-name">Districts and owners</span></div>}
        {layers.map((l) => <LayerRow key={l.id} id={l.id} />)}
      </Section>}
      {/* (D675) What the user pinned, whatever the date. */}
      {pinned > 0 && <Section title="Pinned" fold={fold('pinned')} count={pinned}><PinnedRows sig={entitySig} land={land} span={span} /></Section>}
      {on('countries') && !(looked && !foundOf(political)) && (() => {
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
        const making = { onAdd: looksPage ? undefined : add, addLabel: word, addHint: `A new ${word.toLowerCase()}; then draw its land`, addTestId: 'new-country', menu: looksPage && !political.length ? undefined : more, menuTestId: 'countries-more' };
        const many = plane ? 'districts and owners' : space ? 'powers' : 'countries', unit = land ? landUnit(land).name : undefined;
        if (when && !looked) return <>
          <Section title={seen ? 'In view' : 'On the map'} fold={fold('now')} count={when.now.length} found={only && when.now.filter((e) => only.has(e.id)).length} unit={unit} {...making}>
            {newEntityForm('countries')}
            <CountryRows sig={sig} list={only ? when.now.filter((e) => only.has(e.id)) : when.now} land={land!} span={span} />
            {only && !when.now.some((e) => only.has(e.id)) && !newEntity && <div className="muted pad" data-testid="list-none-in-view">None in view.</div>}
            {!only && !when.now.length && !newEntity && <div className="muted pad" data-testid="cast-none-now">Nobody holds land on {fmt(s.time)}.</div>}
          </Section>
          {!seen && when.none.length > 0 && <Section title="No land yet" fold={fold('none')} count={when.none.length}><CountryRows sig={entitySig} list={when.none} land={land!} span={span} /></Section>}
          {!seen && when.gone.length > 0 && <Section title="Gone before this date" fold={fold('gone')} count={when.gone.length}><CountryRows sig={entitySig} list={when.gone} land={land!} span={span} /></Section>}
          {!seen && when.later.length > 0 && <Section title={chapter ? 'Coming later in this chapter' : 'Coming later'} fold={fold('later')} count={when.later.length}><CountryRows sig={entitySig} list={when.later} land={land!} span={span} /></Section>}
          {!seen && chapter && when.now.length + when.none.length + when.gone.length + when.later.length < political.length && <Section title={`Every ${plane ? 'district and owner' : 'country'}`} fold={fold('every')} folds count={political.length}><EntityRows sig={entitySig} section="countries" filter="" land={land} span={span} /></Section>}
        </>;
        return <Section title={`${many[0].toUpperCase()}${many.slice(1)}`} fold={fold('countries')} count={political.length} found={foundOf(political)} unit={unit} {...making}>
        {newEntityForm('countries')}
        {/* (D538, history-79) Empty: "None yet" and one clear button first. */}
        {!political.length && !newEntity && !seen && <div className="muted pad list-empty" data-testid="countries-empty">No {plane ? 'districts' : space ? 'powers' : 'countries'} yet{looksPage ? ': they are made in History.' : <>: <button className="small primary" onClick={add} data-testid="new-country-first">+ {word}</button> makes one.</>}</div>}
        <EntityRows sig={sig} section="countries" filter={filter} land={land} span={span} only={only} />
      </Section>;
      })()}
      {/* (space-107, D583) A map of space draws no characters or cities: they are the project's, shown on its land maps. */}
      {on('places') && isSpaceMap(currentSpace) && <div className="muted pad" data-testid="places-space-note">Characters and cities are not drawn on a map of space: they belong to the whole project and show on its land maps.</div>}
      {on('places') && !(looked && !foundOf(characters)) && <Section title="Characters" fold={fold('characters')} count={characters.length} found={foundOf(characters)} onAdd={looksPage ? undefined : () => setNewEntity({ name: '', type: 'character' })} addLabel="Character" addHint="A new character, put on the map with a click">
        {newEntityForm('characters')}
        <EntityRows sig={sig} section="characters" filter={filter} land={null} span={null} byDate={byDate} only={seen?.entities} />
        {!characters.length && !seen && !(newEntity?.type === 'character') && <div className="muted pad">None yet.{looksPage || isSpaceMap(currentSpace) ? '' : ' Characters are points on the map that move over time.'}</div>}
      </Section>}
      {/* (flatcity-77) On a flat or city map a place is "+ Place". */}
      {on('places') && !(looked && !foundOf(others)) && <Section title="Cities and others" fold={fold('cities')} count={others.length} found={foundOf(others)} onAdd={looksPage ? undefined : () => setNewEntity({ name: '', type: 'settlement' })} addLabel={currentSpace?.kind === 'plane' ? 'Place' : 'City'} addHint="Put on the map with a click" menu={!looksPage && currentSpace && basemapSourceOf(currentSpace) === 'natural-earth' ? () => [{ label: 'Add today\'s cities…', testId: 'open-add-cities', run: () => s.set({ dialog: 'add-cities' }) }] : undefined} menuTestId="cities-more">
        {newEntityForm('cities')}
        <EntityRows sig={sig} section="cities" filter={filter} land={null} span={null} byDate={byDate} only={seen?.entities} />
        {!others.length && !seen && newEntity?.type !== 'settlement' && <div className="muted pad">None yet.{looksPage || isSpaceMap(currentSpace) ? '' : ' Cities are points on the map, founded and abandoned at dates.'}</div>}
      </Section>}
      {on('areas') && (!looked || areas! > 0) && <Section title="Areas, lines and points" fold={fold('areas')} count={cast ? featuresListed(s, '').length : undefined} found={areas} onAdd={looksPage ? undefined : () => { if (!featureLayers(s).length) { s.set({ dialog: 'new-layer', newLayerKind: 'line' }); return; } if (s.pageNow() !== 'history') s.jumpTo('history'); s.set({ tool: 'feature' }); }} addLabel={!featureLayers(s).length ? 'Area…' : s.pageNow() === 'history' ? 'Area' : 'Area in History ↗'} addHint={!featureLayers(s).length ? 'First a layer to hold areas, lines and points (New layer), then draw' : 'Takes the Areas, lines and points tool'}>
        {seen && !areas ? <div className="muted pad">None in view.</div> : <FeatureRows filter={filter} only={seen?.features} />}
      </Section>}
      {cast && !!filter.trim() && !all?.ids.length && !(on('areas') && featuresListed(s, filter).length) && <div className="muted pad" data-testid="cast-nothing">Nobody and nothing here has “{filter.trim()}” in its name.</div>}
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
 * below another puts the maps in that order (mapstudio-41), onto its middle links it there (mapstudio-42). (D676) Each
 * with a small picture of it as it was last seen; where there are several, the chapters that change something on it.
 */
function MapRows() {
  const s = useStore();
  const w = s.world!;
  const [editing, setEditing] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; over: string | null; where: 'above' | 'below' | 'on' } | null>(null);
  const rows = mapTree(w), chapters = rows.length > 1 ? chaptersOfMaps(w) : null;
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
    const over = drag && drag.over === sp.id && drag.id !== sp.id ? ` drop-${drag.where}` : '', told = chapters?.get(sp.id);
    return (
      <div {...asRow} data-looks="" key={sp.id} className={`row map-row ${sp.id === s.spaceId ? 'sel' : ''}${depth ? ' map-under' : ''}${over}`} style={depth ? { paddingLeft: 8 + 12 * (depth - 1) } : undefined} data-depth={depth} data-testid={`map-row-${sp.name}`}
        onContextMenu={(ev) => openMenu(ev, mapMenuItems(sp.id), sp.name)} title={`${note.long}. A click views it; a double-click renames it; drag it to put it in order, onto another map to link it there, or onto a city, country or area on the map to link it as that place`}
        onClick={() => { if (editing !== sp.id) view(sp.id); }} onDoubleClick={() => setEditing(sp.id)}
        draggable={editing !== sp.id} onDragStart={(e) => { e.dataTransfer.effectAllowed = 'copyMove'; e.dataTransfer.setData('text/plain', sp.name); e.dataTransfer.setData(MAP_DRAG_TYPE, sp.id); setDrag({ id: sp.id, over: null, where: 'on' }); }}
        onDragOver={(e) => { if (!drag) return; e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(), f = (e.clientY - r.top) / r.height; const where = f < 0.3 ? 'above' : f > 0.7 ? 'below' : 'on'; if (drag.over !== sp.id || drag.where !== where) setDrag({ ...drag, over: sp.id, where }); }}
        onDrop={(e) => { e.preventDefault(); drop(); }} onDragEnd={() => setDrag(null)}>
        {depth > 0 && <span className="map-under-mark" aria-hidden="true">└</span>}
        <MapAsSeen id={sp.id} className="row-pic" />
        <span className="row-words">{editing === sp.id
          ? <input className="row-rename" autoFocus defaultValue={sp.name} onClick={(e) => e.stopPropagation()} data-testid="map-rename-input"
              onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); else if (e.key === 'Escape') { (e.target as HTMLInputElement).value = sp.name; (e.target as HTMLInputElement).blur(); } }}
              onBlur={(e) => { const v = e.target.value.trim(); setEditing(null); if (v && v !== sp.name) s.execute((wd) => renameMap(wd, sp.id, v)); }} />
          : <span className="row-title map-row-name">{sp.name} <StatusMark at={statusOf(w, 'map', sp.id)} /></span>}
          {(note.short || told) && <span className="muted row-more-of"><span className="cut">{note.short}</span>{told && <ChapterDots ids={told} />}</span>}</span>
        <button className="row-more icon-only" data-looks="no" onClick={(e) => { e.stopPropagation(); openMenu(e, mapMenuItems(sp.id), sp.name); }} title="This map's menu: rename, copy, link, delete…" aria-label={`Menu of ${sp.name}`} data-testid={`map-more-${sp.name}`}><Icon name="more" /></button>
      </div>
    );
  })}</>;
}

/** The chapters told on each map: those whose events change something there. */
const maps = new WeakMap<World, { key: string; of: Map<string, string[]> }>();
function chaptersOfMaps(w: World): Map<string, string[]> {
  const key = `${w.tableRevision('effect')}|${w.tableRevision('event')}|${w.tableRevision('event_group')}|${w.tableRevision('event_group_member')}`, was = maps.get(w);
  if (was?.key === key) return was.of;
  const sets = new Map<string, Set<string>>();
  for (const f of w.rows('effect')) {
    const c = f.space_id && homeChapter(w, f.event_id);
    if (c) { const l = sets.get(f.space_id!); if (l) l.add(c); else sets.set(f.space_id!, new Set([c])); }
  }
  const order = chapterTree(w).map((n) => n.id), of = new Map([...sets].map(([id, l]) => [id, order.filter((c) => l.has(c))]));
  maps.set(w, { key, of });
  return of;
}
/** Them, as dots in their colours: the first few, and how many more. */
function ChapterDots({ ids }: { ids: string[] }) {
  const rows = ids.map((id) => store.world!.get('event_group', id)).filter((g) => !!g), few = rows.length > 6 ? rows.slice(0, 5) : rows;
  return <span className="chapter-dots" title={`Chapters told here: ${rows.map((g) => g.name).join(', ')}`}>{few.map((g) => <span key={g.id} className="swatch round" style={{ background: g.color }} />)}{rows.length > few.length && <span>+{rows.length - few.length}</span>}</span>;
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
