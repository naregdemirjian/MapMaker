// Properties at the right (D200, D202, D209): the thing selected (a country, an event, a layer, a place, a point of the
// map) in groups that fold; with nothing selected, the map's own (tidy stage, D213: moved here from Panels.tsx).
import { keyWords, useFocusRequest } from '../keys.ts';
import { MapLinkGroup, ThingMaps } from '../components/Links.tsx';
import { settled } from '../keep-typed.ts';
import { useState, useEffect, useRef } from 'react';
import { flatOf, flatSizeText } from '../../domain/flat.ts';
import { FlatMapProperties, FlatThingProperties, FlatManyPanel } from '../components/FlatBuild.tsx';
import { useStore, store, type DialogName, type MenuItem, type AppStore } from '../store.ts';
import { storyNow } from '../story-state.ts';
import { entityMenu, eventMenu, deleteChanges, deleteEntitiesAsked, deleteEventsAsked } from '../components/ContextMenu.tsx';
import * as cmd from '../../domain/commands.ts';
import { type Instant, type Calendar, fromStore, compare, add } from '../../core-time/index.ts';
import { calendarNow } from '../calendar-now.ts';
import { isBaseEvent, MAIN_BRANCH, type EffectRow, type MapSpaceRow } from '../../world-model/schema.ts';
import { seaLevelPoints, sculptOf, basemapSourceOf, worldSettings, terrainSourceOf, isSpaceMap, isGeologicalMap, simOf, statisticsOf, spaceSettingsOf } from '../../world-model/world-settings.ts';
import { parseJSON, isUntracked, resolutionOf, type TransitionSpec } from '../../temporal-engine/engine.ts';
import type { World } from '../../world-model/world.ts';
import { lonLatToVec } from '../../geo-kernel/vec.ts';
import { GroupChecks } from '../components/EventGroups.tsx';
import { CountryLabelSection } from '../components/LabelStyles.tsx';
import { CountryFillSection, FillSwatch } from '../components/CountryFill.tsx';
import { groupMembers, lookedEntity } from '../../domain/group-looks.ts';
import { CountryLookSection, LayerLookSection } from '../components/LookEditor.tsx';
import { CountryBordersSection, LayerBordersSection } from '../components/BorderEditor.tsx';
import { CharacterSection } from '../components/Characters.tsx';
import { changeSpanText } from '../components/RecordLength.tsx';
import { ChangePanel, changesOf, describeEffect, animationName, changeOwners } from '../components/ChangePanel.tsx';
import { eventScreenSeconds, eventTransitionLook, TRANSITION_LOOKS } from '../../presentation/sequence.ts';
import { CountryHistorySection } from '../components/CountryHistory.tsx';
import { NamesSection } from '../components/Names.tsx';
import { FeaturePanel } from '../components/Features.tsx';
import { RelationsSection } from '../components/Relations.tsx';
import { PicturesSection } from '../components/Pictures.tsx';
import { TypeDot, TypeSelect } from '../components/EventTypes.tsx';
import { isFeatureKind } from '../../render-engine/feature-style.ts';
import { StarPanel } from '../components/Stars.tsx';
import { OwnBodiesGroup } from '../components/OwnSystem.tsx';
import { ownSystemOn } from '../../domain/own-system.ts';
import { RiverPanel } from '../components/RiverPanel.tsx';
import { DisasterPanel } from '../components/Disasters.tsx';
import { disasterThings } from '../../domain/disaster-things.ts';
import { coastBorderOf, overSeaOf, COAST_BORDERS, type CoastBorder } from '../../render-engine/border-look.ts';
import { PropGroup } from '../shell/Group.tsx';
import { sculpted } from '../../terrain/sculpt-cache.ts';
import { stampsAt } from '../../terrain/sculpt.ts';
import { heightAt } from '../../terrain/grid.ts';
import { seaLevelAt } from '../../terrain/sea-level.ts';
import { Modal, PlanetChooser, newSeed } from '../components/Dialogs.tsx';
import { planetParamsOf, type PlanetParams } from '../../terrain/planet.ts';
import { globeScope } from '../map-views.ts';
import { renameMap } from '../../domain/links.ts';
import { HelpNote, Help } from '../components/Help.tsx';
import { countryChangeTimes } from '../country-changes.ts';
import { showOnMap } from '../go-there.ts';
import { DesignButton } from './Looks.tsx';
import { InlineDialog } from '../shell/DialogFrame.tsx';
import { ShowDialog } from '../components/ShowDialog.tsx';
import { SeaLevelDialog } from '../components/SeaLevelDialog.tsx';
import { CalendarDialog } from '../components/CalendarDialog.tsx';
import { StatisticsDialog } from '../components/StatisticsDialog.tsx';
import { SettingsDialog } from '../components/Settings.tsx';
import { branchName } from '../../temporal-engine/branches.ts';
import { fmt, DateField, NumberField } from '../inputs.tsx';
import { eventFacts } from '../../domain/event-table.ts';
import { listedHere } from '../events-here.ts';
import { endAfter } from '../../domain/event-types.ts';

/**
 * The setting-up of the map being viewed, in Map Studio's Properties with nothing selected (D202): the look of its stars,
 * its planet, its geography. (D530, mapstudio-22, -23, dialogs-25) The links that repeated the folded groups below
 * (what the map shows, sea level, calendar, statistics) are gone: each group opens in its own window from its title.
 * Present-day borders stay in View › Guides (mapstudio-30); the credits are in Help (mapstudio-29).
 */
function MapSetup() {
  const s = useStore();
  const currentSpace = s.world!.get('map_space', s.spaceId);
  const [giving, setGiving] = useState(false);
  const source = terrainSourceOf(currentSpace);
  // (D530, mapstudio-6) A blank planet: all sea, with a way to give it land of its own.
  const blank = !!currentSpace && currentSpace.kind === 'sphere' && !isSpaceMap(currentSpace) && !source && !isGeologicalMap(currentSpace);
  return (
    <>
        {currentSpace && isSpaceMap(currentSpace) && (
          <button className="link pad-link" onClick={() => s.set({ dialog: 'sky-look' })} data-testid="open-sky-look" title="The stars' colours, shapes, glows and spikes, the sky, the lines and names, a flat chart, and how realms are drawn">How the stars look…</button>
        )}
        {currentSpace && spaceSettingsOf(currentSpace)?.galaxy?.kind === 'invented' && (
          <button className="link pad-link" onClick={() => s.set({ dialog: 'galaxy-studio', studioSpaceId: currentSpace.id })} data-testid="open-galaxy-studio" title="Its shape, arms and star systems, in the Galaxy Studio">Edit the galaxy…</button>
        )}
        {currentSpace && simOf(currentSpace) && (
          <button className="link pad-link" onClick={() => s.set({ dialog: 'planet-studio', studioSpaceId: currentSpace.id })} data-testid="open-planet-studio" title="The planet's star, orbit, interior, air, water and history: change them and simulate its history again">Open in the Planet Studio…</button>
        )}
        {/* (mapstudio-123) The Terrain tool named where the map is described, besides its icon and key T. */}
        {currentSpace && source && currentSpace.kind === 'sphere' && !isSpaceMap(currentSpace) && !isGeologicalMap(currentSpace) && s.pageNow() === 'map' && s.tool !== 'sculpt' && (
          <button className="link pad-link" onClick={() => s.set({ tool: 'sculpt' })} title="Raise and lower ground, draw ranges, valleys, rivers, paint land and sea (the Terrain tool, T)" data-testid="shape-terrain">Shape the terrain (T)</button>
        )}
        {blank && <div className="blank-land" data-testid="blank-land">
          <p className="muted">This planet is all sea for now. Give it land of its own (continents from sliders and a seed, with a picture before), then shape it with the Terrain tool (T); or lay the real Earth's land on it below.</p>
          <button className="small" onClick={() => setGiving(true)} data-testid="give-land">Give it land…</button>
          {giving && currentSpace && <GiveLand spaceId={currentSpace.id} close={() => setGiving(false)} />}
        </div>}
        {currentSpace && currentSpace.kind !== 'plane' && !isSpaceMap(currentSpace) && !isGeologicalMap(currentSpace) && source !== 'planet' && source !== 'sim' && (
          <div className="world-options">
            <EarthLandBox space={currentSpace} />
          </div>
        )}
    </>
  );
}

/**
 * (D530, mapstudio-32) The box that lays Natural Earth's land, lakes and coasts on a map, named for what it does: on an
 * Earth map the real Earth's own; elsewhere laying them on. On a generated planet (where ticking it shows the Earth's
 * land and heights instead of its own) it waits under "More" at the foot.
 */
function EarthLandBox({ space }: { space: MapSpaceRow }) {
  const s = useStore();
  const sp = s.world!.get('map_space', space.id)!;
  const on = basemapSourceOf(sp) === 'natural-earth';
  const earthMap = on && globeScope(sp) === 'earth';
  return (
    <label className="check" title="Land, lakes and coastlines from Natural Earth, drawn under the territories; untick to leave them out (ticked again, they are back)">
      <input type="checkbox" data-testid="basemap-toggle" checked={on}
        onChange={(e) => s.execute((wd) => cmd.setWorldBasemap(wd, sp.id, e.target.checked ? 'natural-earth' : 'none'))} /> {earthMap ? 'The real Earth\'s land, lakes and coasts' : 'Lay the real Earth\'s land on this map'}
    </label>
  );
}

/** (D530, mapstudio-6) Land for a blank planet: the generated planet's sliders, seed and picture; one step of Undo. */
function GiveLand({ spaceId, close }: { spaceId: string; close: () => void }) {
  const s = useStore();
  const [planet, setPlanet] = useState<PlanetParams>(() => planetParamsOf({ seed: newSeed(), preset: 'earthlike' })!);
  const go = () => { if (s.execute((wd) => cmd.setWorldPlanet(wd, spaceId, planet)) !== undefined) { close(); s.toast('The planet has land of its own now: shape it with the Terrain tool (T). Undo takes it back.', 'done', { label: 'Undo', run: () => s.undo() }); } };
  return (
    <Modal title="Give the planet land" onClose={close} testId="give-land-dialog">
      <PlanetChooser value={planet} onChange={setPlanet} />
      <div className="modal-actions"><button onClick={close}>Cancel</button><button className="primary" onClick={go} data-testid="give-land-go">Give it this land</button></div>
    </Modal>
  );
}

/** A layer in Properties (D200): how its countries are filled and look, its borders and front lines, where its territory ends. */
function LayerPanel({ id }: { id: string }) {
  const s = useStore();
  const w = s.world!;
  const layer = w.get('layer', id);
  const [name, setName] = useState(layer?.name ?? '');
  useEffect(() => { setName(layer?.name ?? ''); }, [id, layer?.name]);
  if (!layer) return null;
  const currentSpace = w.get('map_space', layer.space_id);
  const feat = isFeatureKind(layer.kind), field = layer.kind === 'field';
  // (Only a layer of territory has more than its name and whether it is shown.)
  const layers = feat || field ? [] : [layer];
  return (
    <div className="panel" data-testid="layer-panel">
      {/* (mapstudio-105) Back to the map's own settings; (mapstudio-103) its looks are History's and the Looks studio's, not Map Studio's. */}
      {s.pageNow() === 'map' && currentSpace && <button className="link back-to-map" onClick={() => s.set({ selection: null })} title="Back to this map's settings" data-testid="layer-back-to-map">‹ {currentSpace.name}</button>}
      <h3>{layer.name}{(layer.kind === 'partition' || isFeatureKind(layer.kind)) && s.pageNow() !== 'map' && <DesignButton />}</h3>
      <PropGroup id="layer:layer" title="Layer">
        <div className="muted">{field ? 'Conditions (radiation, fire, floods, heatmaps)' : feat ? (layer.kind === 'area' ? 'Areas' : layer.kind === 'line' ? 'Lines' : 'Points') : layer.kind === 'partition' ? 'Territory: each place held by one country at a time' : 'Territory'}</div>
        <label>Name<input value={name} onChange={(ev) => setName(ev.target.value)} onBlur={() => settled(name) && name.trim() && name !== layer.name && s.execute((wd) => cmd.updateLayer(wd, id, { name: name.trim() }))} data-testid="layer-name" data-keep="" /></label>
        <label className="check"><input type="checkbox" checked={!!layer.visible} onChange={(ev) => s.execute((wd) => cmd.updateLayer(wd, id, { visible: ev.target.checked ? 1 : 0 }))} data-testid="layer-visible" /> Shown on the map</label>
      </PropGroup>
      {layers.length > 0 && currentSpace && terrainSourceOf(currentSpace) && <PropGroup id="layer:coast" title="Coast">
        {layers.filter(() => currentSpace && terrainSourceOf(currentSpace)).map((l) => {
          const st = parseJSON<{ clipToLand?: boolean; coastBorder?: string }>(l.style, {}), mode = coastBorderOf(st);
          return (
            <div key={`clip-${l.id}`} className="layer-option">
              <label className="check" title="Territory painted over the sea or lakes is not shown there. Untick for sea claims or maritime zones (or let one country's land carry on over the sea, in its panel).">
                <input type="checkbox" data-testid="clip-to-land" checked={st.clipToLand !== false}
                  onChange={(e) => s.execute((wd) => cmd.setLayerClipToLand(wd, l.id, e.target.checked))} /> Territory ends at the coast
              </label>
              {/* How the borders meet the coast (D221): along the coastline, as drawn, or not at all. */}
              {st.clipToLand !== false && (
                <label className="coast-border-label" title={COAST_BORDERS.find((m) => m.id === mode)!.hint}>Borders at the coast
                  <select value={mode} onChange={(e) => s.execute((wd) => cmd.setLayerCoastBorder(wd, l.id, e.target.value as CoastBorder))} data-testid="coast-border">
                    {COAST_BORDERS.map((m) => <option key={m.id} value={m.id} title={m.hint}>{m.name}</option>)}
                  </select>
                </label>
              )}
            </div>
          );
        })}
      </PropGroup>}
    </div>
  );
}

/**
 * A group of countries, characters or cities in Properties (D237): its name, what is in it (each one chosen from here),
 * locked or not. Its looks, laid over its members' as an adjustment layer, are in the Looks panel (Design).
 */
function GroupPanel({ id }: { id: string }) {
  const s = useStore();
  const w = s.world!;
  const g = w.get('entity_group', id);
  const [name, setName] = useState(g?.name ?? '');
  useEffect(() => setName(g?.name ?? ''), [id, g?.name]);
  if (!g) return null;
  const members = groupMembers(w, id);
  const political = members.filter((e) => e.type_id === 'polity' || e.type_id === 'faction').map((e) => e.id);
  return (
    <div className="panel" data-testid="group-panel">
      <h3><span className="swatch big" style={{ background: g.color }} /> {g.name}<DesignButton /></h3>
      <PropGroup id="group:identity" title="Group">
        <label>Name<input value={name} onChange={(ev) => setName(ev.target.value)} onBlur={() => settled(name) && name.trim() && name.trim() !== g.name && s.execute((wd) => cmd.renameEntityGroup(wd, id, name.trim()))} data-testid="group-name" data-keep="" /></label>
        {political.length > 0 && (
          <label className="check" title="While locked, drawing over its countries leaves their land out, and they cannot be split, merged or annexed">
            <input type="checkbox" checked={political.every((m) => cmd.isLocked(w, m))} onChange={(ev) => s.execute((wd) => cmd.setLocked(wd, political, ev.target.checked))} data-testid="group-locked" /> Locked: the land and borders of its countries stay as they are
          </label>
        )}
      </PropGroup>
      <PropGroup id="group:members" title={`In it (${members.length})`}>
        {members.map((e) => (
          <div key={e.id} className="row" onClick={() => s.set({ selection: { kind: 'entity', id: e.id }, multi: null })} data-testid={`group-member-${e.name}`}>
            <FillSwatch entity={lookedEntity(w, e)} />{e.name}
          </div>
        ))}
        {!members.length && <p className="muted">Nothing yet: choose countries, right-click, Move to "{g.name}".</p>}
        {members.length > 1 && <button className="small" onClick={() => s.set({ multi: { kind: 'entity', ids: members.map((e) => e.id) }, selection: { kind: 'entity', id: members[0].id } })} data-testid="group-select-all">Choose all {members.length}</button>}
      </PropGroup>
      <button onClick={() => { s.execute((wd) => cmd.deleteEntityGroup(wd, id)); s.set({ selection: null }); }} title="What is in it stays, in no group" data-testid="group-delete">Delete the group (keep what is in it)</button>
    </div>
  );
}

export function Inspector() {
  const s = useStore();
  const sel = s.selection;
  const box = useRef<HTMLDivElement>(null);
  // (D508, properties-7) Another kind of thing chosen: the panel starts at its top, its name and dates in sight.
  const kind = sel?.kind ?? (s.flatMany.length ? 'many' : 'map');
  useEffect(() => { for (let el = box.current?.parentElement ?? null; el && el !== document.body; el = el.parentElement) if (el.scrollTop) el.scrollTop = 0; }, [kind]);
  return (
    <div className="properties-panel" ref={box}>
      <ManyChosen />
      {!sel && !s.flatMany.length && (storyItemHere(s) ? <StoryItemPanel /> : <MapPanel />)}
      {/* (D530, mapstudio-85) On Map Studio a country, city or event chosen is a short summary; its editors are History's. */}
      {(sel?.kind === 'entity' || sel?.kind === 'event') && s.pageNow() === 'map' && <StudioSummary kind={sel.kind} id={sel.id} />}
      {sel?.kind === 'entity' && s.pageNow() !== 'map' && <EntityPanel id={sel.id} />}
      {sel?.kind === 'event' && s.pageNow() !== 'map' && <EventPanel id={sel.id} />}
      {sel?.kind === 'point' && <PointPanel lon={sel.lon} lat={sel.lat} />}
      {sel?.kind === 'feature' && <FeaturePanel id={sel.id} />}
      {sel?.kind === 'disaster' && <DisasterPanel id={sel.id} />}
      {sel?.kind === 'layer' && <LayerPanel id={sel.id} />}
      {sel?.kind === 'change' && <ChangePanel id={sel.id} />}
      {sel?.kind === 'star' && <StarPanel id={sel.id} />}
      {sel?.kind === 'river' && <RiverPanel id={sel.id} spaceId={sel.spaceId} />}
      {sel?.kind === 'group' && <GroupPanel id={sel.id} />}
      {s.flatMany.length > 0 && <div className="panel"><FlatManyPanel /></div>}
      {sel?.kind === 'flat' && <div className="panel"><FlatThingProperties id={sel.id} /></div>}
    </div>
  );
}

/** (D519, storyline-18) A thing placed on the story line is what is chosen (the story line seen, nothing else chosen). */
const storyItemHere = (s: AppStore) => s.pageNow() === 'timeline' && s.timelineView === 'story' && !!s.storyItem && !s.storyItem.startsWith('line:') && !!s.world && storyNow(s.world).items.some((i) => i.id === s.storyItem);
function StoryItemPanel() {
  const s = useStore();
  const it = storyNow(s.world!).items.find((i) => i.id === s.storyItem);
  if (!it) return null;
  const kind = it.kind === 'picture' ? (it.reference ? 'Reference picture' : 'Picture') : it.kind === 'note' ? 'Note' : it.kind === 'text' ? 'Words' : 'Line';
  const words = it.kind === 'note' ? it.title || it.text : it.kind === 'text' ? it.text : it.kind === 'link' ? it.label : it.caption;
  return (
    <div className="panel" data-testid="story-item-panel">
      <h2>{kind}{words ? `: ${words.split('\n')[0].slice(0, 60)}` : ''}</h2>
      <p className="muted">On the story line. Its settings are in Story line design.</p>
      <button className="small" onClick={() => { store.set({ storyTab: 'chosen' }); store.openPanel('story-design'); }} data-testid="story-item-settings">Its settings…</button>
    </div>
  );
}

/**
 * (D530, mapstudio-85) A country, city or event chosen on Map Studio, in short: its name, kind, colour and dates, its
 * own map ("Create a map…", "Link a map…"), and "Open in History ›" for the full panel (History's and the Timeline's).
 */
function StudioSummary({ kind, id }: { kind: 'entity' | 'event'; id: string }) {
  const s = useStore();
  const w = s.world!;
  const e = kind === 'entity' ? w.get('entity', id) : null, ev = kind === 'event' ? w.get('event', id) : null;
  if (!e && !ev) return null;
  const type = e ? w.get('entity_type', e.type_id)?.name : ev ? w.get('event_type', ev.type_id)?.name : '';
  const span = ev ? `${fmt(fromStore(ev.start_day, ev.start_ms), 'day')}${ev.end_day !== null && ev.end_day !== undefined ? ` – ${fmt(fromStore(ev.end_day, ev.end_ms ?? 0), 'day')}` : ''}` : '';
  return (
    <div className="panel studio-summary" data-testid="studio-summary">
      <h3>{e ? <span className="swatch big" style={{ background: e.color }} /> : <TypeDot typeId={ev!.type_id} />} {e?.name ?? ev?.name}</h3>
      <div className="muted">{type}{span ? ` · ${span}` : ''}</div>
      {e && e.type_id !== 'body' && <ThingMaps thing={{ entity: id }} />}
      <button className="primary small" onClick={() => s.jumpTo('history')} data-testid="open-in-history">Open in History ›</button>
    </div>
  );
}

/**
 * (D508, properties-6) Several countries, events or changes chosen (Ctrl or Shift): how many and which, and what can
 * be done to them all at once (the right-click menu's actions); the panel under it is the last one clicked.
 */
function ManyChosen() {
  const s = useStore();
  const m = s.multi, w = s.world!;
  if (!m || m.ids.length < 2 || s.selection?.kind !== m.kind) return null;
  const ids = m.ids.filter((id) => (m.kind === 'change' ? w.get('effect', id) : w.get(m.kind, id)));
  if (ids.length < 2) return null;
  const name = (id: string) => (m.kind === 'entity' ? w.get('entity', id)?.name : m.kind === 'event' ? w.get('event', id)?.name : describeEffect(s, w.get('effect', id)!)) ?? '';
  const items: MenuItem[] = m.kind === 'entity' ? entityMenu(w, ids) : m.kind === 'event' ? eventMenu(w, ids) : [{ label: `Delete ${ids.length} changes`, danger: true, run: () => deleteChanges(ids) }];
  const last = name(s.selection.id);
  return (
    <div className="panel many-chosen" data-testid="many-chosen">
      <h3>{ids.length} chosen</h3>
      <div className="many-names">
        {ids.slice(0, 12).map((id) => <button key={id} className="link" onClick={() => s.set({ selection: { kind: m.kind, id } as typeof s.selection, multi: null })} title="Choose this one alone">{name(id)}</button>)}
        {ids.length > 12 && <span className="muted"> and {ids.length - 12} more</span>}
      </div>
      <div className="many-actions">
        {items.map((it, i) => it === 'divider' ? <div key={i} className="many-heading" />
          : 'heading' in it ? <div key={i} className="many-heading">{it.heading}</div>
          : <button key={i} className={`small ${it.danger ? 'danger' : ''}`} disabled={it.disabled} onClick={() => it.run()} data-testid={it.testId ? `many-${it.testId.replace(/^menu-/, '')}` : undefined}>{it.label}</button>)}
      </div>
      <p className="muted small-text">For all {ids.length} at once (as the right-click menu). Below: the last one clicked, {last}, alone.</p>
    </div>
  );
}

/**
 * A settings window shown in place in Properties (D209), folded at first; while the same window is open over everything,
 * a note instead. (D530, dialogs-25) A small ⧉ on its title opens it in its own window.
 */
function InlineSettings({ id, title, dialog, children, open }: { id: string; title: string; dialog: DialogName; children: React.ReactNode; open?: () => void }) {
  const s = useStore();
  return (
    <PropGroup id={id} title={title} folded action={<button className="link prop-window" onClick={() => (open ? open() : s.set({ dialog }))} title={`Open ${title.replace(/:.*/, '')} in its own window`} aria-label={`Open ${title} in its own window`} data-testid={`window-${id.replace(':', '-')}`}>⧉</button>}>
      {s.dialog === dialog ? <p className="muted">Open in its own window.</p> : <InlineDialog.Provider value={true}>{children}</InlineDialog.Provider>}
    </PropGroup>
  );
}

/** (D530, mapstudio-122) What a map of space is, in words: "Our solar system, on the date viewed". */
function spaceWords(sp: MapSpaceRow): string {
  const st = spaceSettingsOf(sp);
  if (!st) return 'A map of space';
  if (st.catalogue === 'galaxy') return st.galaxy?.kind === 'invented' ? 'A galaxy of your own' : 'The Milky Way';
  if (st.catalogue === 'solar') {
    if (!st.own) return 'Our solar system, on the date viewed';
    const own = ownSystemOn(sp), n = (k: string) => own?.bodies.filter((b) => b.kind === k).length ?? 0;
    const part = (k: string, one: string, many: string) => (n(k) ? `${n(k)} ${n(k) === 1 ? one : many}` : '');
    const said = [part('star', 'star', 'stars'), part('planet', 'planet', 'planets'), part('moon', 'moon', 'moons')].filter(Boolean).join(', ');
    return `Your own solar system: ${said || 'empty yet'}`;
  }
  return `Stars within ${Math.round(st.radiusLy).toLocaleString()} light-years`;
}

/** (D530, mapstudio-28) A map's name at the top of Properties: a double-click renames it in place. */
function MapTitle({ id, name }: { id: string; name: string }) {
  const s = useStore();
  const [editing, setEditing] = useState(false);
  return editing
    ? <h3><input className="row-rename" autoFocus defaultValue={name} data-testid="map-title-input" onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); else if (e.key === 'Escape') { (e.target as HTMLInputElement).value = name; (e.target as HTMLInputElement).blur(); } }}
        onBlur={(e) => { const v = e.target.value.trim(); setEditing(false); if (v && v !== name) s.execute((wd) => renameMap(wd, id, v)); }} /></h3>
    : <h3 onDoubleClick={() => setEditing(true)} title="Double-click to rename the map" data-testid="map-title">{name}</h3>;
}

/**
 * The map being viewed, in Properties when nothing is selected (D202): what it is, and in Map Studio its setting-up
 * (D235: its geography, terrain and lakes, sea level and calendar are set up there only; elsewhere a link leads there).
 * (D530, mapstudio-31) In Map Studio by the page's work: the ground first (the map, its terrain and what it shows, its
 * sea level), then its calendar and its links to other maps; its statistics are the Timeline's and Map › Statistics…
 * (mapstudio-26); the credits a faint link at the foot (mapstudio-29).
 */
function MapPanel() {
  const s = useStore();
  const sp = s.world!.get('map_space', s.spaceId);
  if (!sp) return <QuickStart />;
  const studio = s.pageNow() === 'map';
  const source = terrainSourceOf(sp);
  const generated = source === 'planet' || source === 'sim';
  const kindLine = isSpaceMap(sp) ? spaceWords(sp) : sp.kind === 'plane' ? `A flat map, ${flatSizeText(sp)}` : `A globe, radius ${Math.round((sp.radius_m ?? 0) / 1000).toLocaleString()} km`;
  const show = <InlineSettings id="map:show" title="What the map shows" dialog="show"><ShowDialog /></InlineSettings>;
  const calendar = <InlineSettings id="map:calendar" title={`Calendar: ${calendarNow().name}`} dialog="calendar" open={() => s.panelOrDialog('calendar', 'calendar')}><CalendarDialog /></InlineSettings>;
  return (
    <div className="panel" data-testid="map-panel">
      {studio ? <MapTitle id={sp.id} name={sp.name} /> : <h3>{sp.name}</h3>}
      <PropGroup id="map:map" title="This map">
        <div className="muted" data-testid="map-kind-line">{kindLine}</div>
        {studio ? <>
          {flatOf(sp) && <FlatMapProperties />}
          <div className="map-setup" data-testid="map-setup"><MapSetup /></div>
        </> : <>
          {basemapSourceOf(sp) === 'natural-earth' && (
            <label className="check" title="Today's country borders as a drawing aid. Never exported.">
              <input type="checkbox" data-testid="reference-borders-toggle" checked={s.referenceBorders} onChange={(e) => s.set({ referenceBorders: e.target.checked })} /> Present-day borders (guide)
            </label>
          )}
          <button className="link pad-link" onClick={() => s.jumpTo('map')} data-testid="map-setup-in-studio" title="Its geography, terrain and lakes, sea level, calendar and data: in Map Studio">Set up this map in Map Studio…</button>
        </>}
      </PropGroup>
      {/* (D451) A solar system of the user's own: what it holds. */}
      <OwnBodiesGroup />
      {!studio && <MapLinkGroup />}
      {/* The map's settings in place (D209), folded until opened; each also opens in its own window from its title and the menus. */}
      {flatOf(sp) ? (
        // (flatcity-50) On a flat map the three rarer settings wait under one "More" at the foot.
        <PropGroup id="map:more" title="More" folded>
          {show}
          {studio && calendar}
          <InlineSettings id="map:speed" title="Speed of the working view" dialog="settings"><SettingsDialog /></InlineSettings>
        </PropGroup>
      ) : <>
        {!isSpaceMap(sp) && show}
        {studio && basemapSourceOf(sp) === 'natural-earth' && <InlineSettings id="map:sea" title="Sea level over time" dialog="sea-level"><SeaLevelDialog /></InlineSettings>}
        {studio && !isSpaceMap(sp) && calendar}
        {/* (D520, properties-21) Not on the Timeline page: its Statistics tab beside Groups shows the same. */}
        {!studio && !isSpaceMap(sp) && sp.kind !== 'plane' && s.pageNow() !== 'timeline' && <InlineSettings id="map:statistics" title="Statistics" dialog="statistics"><StatisticsDialog /></InlineSettings>}
      </>}
      {/* (D441) What this map is on another map, and the maps of its own places. */}
      {studio && <MapLinkGroup />}
      {!flatOf(sp) && <InlineSettings id="map:speed" title="Speed of the working view" dialog="settings"><SettingsDialog /></InlineSettings>}
      {/* (D530, mapstudio-32) On a generated planet the Earth's land, which would show instead of its own, waits here. */}
      {studio && generated && <PropGroup id="map:earth-more" title="More" folded><div className="world-options"><EarthLandBox space={sp} /></div></PropGroup>}
      {/* (D537, history-16) Getting started in full only while the map has no country yet (a project with fifty kept
          it open); then one line with its ? (Help › Getting started shows it too). */}
      {s.world!.all('entity').some((e) => e.type_id === 'polity' || e.type_id === 'faction')
        ? <div className="muted start-line" data-testid="quick-start-line">Getting started <Help label="Getting started"><QuickStart /></Help></div>
        : <PropGroup id="map:start" title="Getting started"><QuickStart folds /></PropGroup>}
      {studio && <button className="link faint-credits" onClick={() => s.set({ dialog: 'data-sources' })} data-testid="data-sources" title="Where the map's data comes from (also Help › Data sources and credits…)">Credits</button>}
    </div>
  );
}

/**
 * Getting started, fitted to the map and the page (D500, flatcity-2): a flat or city map in Map Studio is built with
 * its building tools, so its first steps are those; the country steps are History's. In the Properties panel it is
 * first-day help: in full on the first visit, then one line with its ? (`folds`); Help › Getting started shows it all.
 */
export function QuickStart({ folds = false }: { folds?: boolean }) {
  const sp = store.world?.get('map_space', store.spaceId);
  const flat = !!flatOf(sp);
  // (D508, history-14) Each kind of map its own first steps: a solar system of the user's own is filled with bodies;
  // other space maps with powers, their star systems and lanes; flat and city maps with the building tools.
  const own = isSpaceMap(sp) && !!ownSystemOn(sp), space = isSpaceMap(sp) && !own;
  // (D530, dialogs-37) Before any map: choosing one; in Map Studio on a globe: the ground's own steps.
  const ground = !!sp && !flat && !isSpaceMap(sp) && store.pageNow() === 'map';
  const steps = !sp ? (
    <div className="panel">
      <h3>Getting started</h3>
      <ol className="steps">
        <li><b>Choose a first map</b> in the gallery: the Earth, a planet of your own, a city, the stars…</li>
        <li>Set it up here in Map Studio, then draw its history in <b>History</b>.</li>
      </ol>
      <button className="small" onClick={() => store.openGallery()} data-testid="quick-start-gallery">Open the gallery</button>
    </div>
  ) : ground ? (
    <div className="panel">
      <h3>Getting started</h3>
      <ol className="steps">
        <li>Choose a map in <b>Maps</b>, or make another with <b>+ Map</b>.</li>
        <li>Shape its ground with the <b>Terrain</b> tool (T), and its look in <b>What the map shows</b>.</li>
        <li>Set its <b>sea level over time</b> and its <b>calendar</b>, if they are not the usual.</li>
        <li>Then draw its history: <button className="link" onClick={() => store.jumpTo('history')} data-testid="quick-start-history">Go to History ›</button></li>
      </ol>
      <p className="muted">Everything is saved as you go. {keyWords('Undo with Ctrl+Z.')}</p>
    </div>
  ) : own ? (
    <div className="panel">
      <h3>Getting started</h3>
      <ol className="steps">
        <li><b>Add a star…</b> under <b>Stars, planets and moons</b> (in this panel when nothing is chosen), or right-click the view.</li>
        <li><b>Add a planet…</b> round it, then <b>Add a moon…</b> round a planet.</li>
        <li>Click one, in the list or in the view, to see its orbit, its size and what else it can have.</li>
      </ol>
      <p className="muted">Drag to turn the view, the wheel to come closer. Everything is saved as you go. {keyWords('Undo with Ctrl+Z.')}</p>
    </div>
  ) : space ? (
    <div className="panel">
      <h3>Getting started</h3>
      <ol className="steps">
        <li>Create a power under <b>Countries and factions</b> (+ New).</li>
        <li>Pick the <b>Star systems</b> tool (S), choose the power, and click stars to give them to it ({keyWords('Ctrl and a drag for a box of them')}).</li>
        <li>Pick <b>Lanes</b> (N) and click a star, then another: a lane between them.</li>
        <li>Add an <b>event</b>, move the red playhead on the timeline, and give stars again: the realms now change at that date.</li>
      </ol>
      <p className="muted">Everything is saved as you go. {keyWords('Undo with Ctrl+Z.')} Use <b>Versions</b> to keep named restore points.</p>
    </div>
  ) : flat ? (
    <div className="panel">
      <h3>Getting started</h3>
      {store.pageNow() !== 'map' && <p className="muted">The building tools are in <b>Map Studio</b>; here, <b>Districts and owners</b> take land as countries do.</p>}
      <ol className="steps">
        <li><b>Ground</b>: the heights, hills and the coast.</li>
        <li><b>Layout</b> for the main roads of a whole city, or <b>Roads</b> to draw them one by one.</li>
        <li><b>Fill</b> a block between streets with streets and buildings, from a recipe.</li>
        <li><b>Names</b> for places, districts, water and heights.</li>
        <li><b>Sheet</b>: frame, title, legend, scale bar and north arrow.</li>
        <li><b>File › Send to…</b> (or the Sheet panel) for Photoshop, Illustrator, Inkscape or After Effects.</li>
      </ol>
      <p className="muted">The building tools are at the left, in any order. Everything is saved as you go. {keyWords('Undo with Ctrl+Z.')}</p>
    </div>
  ) : (
    <div className="panel">
      <h3>Getting started</h3>
      <ol className="steps">
        <li>Create a country under <b>{sp?.kind === 'plane' ? 'Districts and owners' : 'Countries and factions'}</b> (+ New).</li>
        <li>Pick the <b>Territory brush</b>, choose who gets the land, and draw around an area.</li>
        <li>Say what the drawing means: a change from the current date, or a correction.</li>
        <li>Add an <b>event</b>, move the red playhead on the timeline, and draw again: history now changes at that date.</li>
        <li>Drag the playhead to see the map before and after.</li>
      </ol>
      <p className="muted">Everything is saved as you go. {keyWords('Undo with Ctrl+Z.')} Use <b>Versions</b> to keep named restore points.</p>
    </div>
  );
  return folds ? <HelpNote id={!sp ? 'start-none' : ground ? 'start-ground' : own ? 'start-own' : space ? 'start-space' : flat ? 'start-flat' : 'start'} times={1} testId="quick-start">{steps}</HelpNote> : steps;
}

/** A country's land carrying on over the sea where drawn (D221), where its layer otherwise ends at the coast. */
function OverSeaOption({ id }: { id: string }) {
  const s = useStore();
  const e = s.world!.get('entity', id);
  if (!e) return null;
  return (
    <label className="check" title="Where its layer ends at the coast, this country's land and border still carry on over the sea where they were drawn: a sea claim, waters of its own">
      <input type="checkbox" checked={overSeaOf(e.style)} onChange={(ev) => s.execute((wd) => cmd.setEntityOverSea(wd, id, ev.target.checked))} data-testid="country-over-sea" /> Its land carries on over the sea where drawn
    </label>
  );
}

/** (D521, timeline-86) 'Lasts [n] [days / months / years]': the end set from the start. */
function LastsField({ start, onEnd }: { start: Instant; onEnd: (t: Instant) => void }) {
  const [n, setN] = useState('');
  const [unit, setUnit] = useState<'day' | 'month' | 'year'>('year');
  const apply = (v: string, u = unit) => { const k = Number(v); if (k > 0 && Number.isFinite(k)) onEnd(endAfter(start, { n: Math.round(k), unit: u })); };
  return (
    <label className="lasts-field">Or lasts
      <span className="row-inline">
        <input type="number" min={1} value={n} placeholder="—" onChange={(e) => setN(e.target.value)} onBlur={() => apply(n)} onKeyDown={(e) => { if (e.key === 'Enter') apply(n); }} data-testid="event-lasts-n" />
        <select value={unit} onChange={(e) => { const u = e.target.value as 'day' | 'month' | 'year'; setUnit(u); if (n) apply(n, u); }} data-testid="event-lasts-unit">
          <option value="day">days</option><option value="month">months</option><option value="year">years</option>
        </select>
      </span>
    </label>
  );
}

/** (D520, timeline-82) The events a country, city or person takes part in, in order of time; a click chooses one. */
function EntityEvents({ id }: { id: string }) {
  const s = useStore(), w = s.world!;
  const facts = eventFacts(w);
  const evs = w.all('event').filter((ev) => !isBaseEvent(ev.id) && listedHere(ev) && facts.get(ev.id)?.involves.includes(id)).sort((a, b) => a.start_day - b.start_day || a.start_ms - b.start_ms);
  if (!evs.length) return <div className="muted">None yet.</div>;
  return <>{evs.map((ev) => (
    <div key={ev.id} className="row" onClick={() => s.set({ selection: { kind: 'event', id: ev.id }, multi: null, time: fromStore(ev.start_day, ev.start_ms) })} data-testid={`entity-event-${ev.name}`}>
      <span className="date">{fmt(fromStore(ev.start_day, ev.start_ms))}</span> {ev.name}
    </div>
  ))}</>;
}

/**
 * (D539, history-58) A country with no land on the date viewed: when it does hold land, and a way there
 * ("Holds land from 1206 to 1368 · go there").
 */
let heldMemo: { key: string; text: string | null } | null = null;
function HeldLand({ id }: { id: string }) {
  const s = useStore();
  const w = s.world!, e = s.engine!;
  const key = `${w.serial}|${w.tableRevision('effect')}|${s.branch}|${s.spaceId}|${s.layerId}|${id}`;
  if (heldMemo?.key !== key) {
    let text: string | null = null;
    try {
      const own = countryChangeTimes(w, id), holds = (t: Instant) => { for (const st of e.partitionState(s.spaceId, s.layerId, t).values()) if (st.value === id) return true; return false; };
      const first = own.find((t) => holds(t));
      if (first) {
        // (Its land's end: the first change after its last own one at which it holds none, looked for among the next few.)
        const last = own[own.length - 1];
        const later = e.changeInstants().filter((t) => compare(t, last) > 0).slice(0, 60);
        const end = later.find((t) => !holds(t));
        text = `Holds land from ${fmt(first, 'year')}${end ? ` to ${fmt(end, 'year')}` : ' on'}`;
      }
    } catch { text = null; }
    heldMemo = { key, text };
  }
  if (!heldMemo.text) return null;
  return <div className="muted" data-testid="held-land">{heldMemo.text} · <button className="link" onClick={() => showOnMap('entity', id)} data-testid="held-land-go">go there</button></div>;
}

function EntityPanel({ id }: { id: string }) {
  const onTimeline = useStore().pageNow() === 'timeline';
  const s = useStore();
  const w = s.world!;
  const e = w.get('entity', id);
  const [name, setName] = useState(e?.name ?? '');
  const [notes, setNotes] = useState(e?.notes ?? '');
  useEffect(() => { setName(e?.name ?? ''); setNotes(e?.notes ?? ''); }, [id, e?.name, e?.notes]);
  // (D502, input-25) Double-clicked on the map or the story line: its name ready for typing.
  const nameBox = useRef<HTMLTextAreaElement>(null), focusKey = useFocusRequest(s.focusName);
  useEffect(() => { if (focusKey) { nameBox.current?.focus(); nameBox.current?.select(); } }, [focusKey]);
  if (!e) return null;
  const radius = w.get('map_space', s.spaceId)?.radius_m ?? 6371000;
  let areaSr = 0, parcels = 0;
  if (s.layerId) {
    const arr = w.arrangement(s.spaceId);
    for (const [f, st] of s.engine!.partitionState(s.spaceId, s.layerId, s.time)) if (st.value === id) { areaSr += arr.faceArea(f); parcels++; }
  }
  const changes = w.rows('effect').filter((f) => resolutionOf(f).set.some(([, v]) => v === id) && inTimelineHere(w, f));
  const political = e.type_id === 'polity' || e.type_id === 'faction';
  const history = s.pageNow() === 'history';
  return (
    <div className="panel" data-testid="entity-panel">
      <h3><span className="swatch big" style={{ background: e.color }} /> {e.name}{(() => { const at = s.engine?.nameAt(id, s.time); return at && at !== e.name ? <span className="muted" title="Its name on the date viewed" data-testid="entity-name-at"> · {at}</span> : null; })()}<DesignButton /></h3>
      <PropGroup id="entity:identity" title={political ? 'Country' : e.type_id === 'character' ? 'Character' : e.type_id === 'settlement' ? 'City' : 'Identity'}>
      <label>Name<textarea className="name-box" ref={nameBox} rows={name.length > 34 ? 2 : 1} value={name} onChange={(ev) => setName(ev.target.value.replace(/\n/g, ' '))} onKeyDown={(ev) => { if (ev.key === 'Enter') { ev.preventDefault(); ev.currentTarget.blur(); } }} onBlur={() => settled(name) && name.trim() && name !== e.name && s.execute((wd) => cmd.updateEntity(wd, id, { name: name.trim() }))} data-testid="entity-name" data-keep="" /></label>
      <label>Type<select value={e.type_id} onChange={(ev) => s.execute((wd) => cmd.updateEntity(wd, id, { type_id: ev.target.value }))}>{w.all('entity_type').map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
      {(e.type_id === 'polity' || e.type_id === 'faction') && (
        <label className="check" title="While locked, drawing over it leaves its land out, it is given no land, and it cannot be split, merged or annexed, nor its border points moved">
          <input type="checkbox" checked={cmd.isLocked(w, id)} onChange={(ev) => s.execute((wd) => cmd.setLocked(wd, [id], ev.target.checked))} data-testid="entity-locked" /> Locked: its land and borders stay as they are
        </label>
      )}
      </PropGroup>
      {/* (D537, history-53) Its main group straight under its name and identity: a country's Territory, a city's or a
          person's On the map; its maps and its notes after (folded in History). (D539, history-88) Territory only for
          countries and factions: a planet, a moon or a habitat has none. */}
      {onTimeline && <PropGroup id="entity:events" title="Its events"><EntityEvents id={id} /></PropGroup>}
      {political && <PropGroup id={onTimeline ? 'entity:territory-folded' : 'entity:territory'} title="Territory" folded={onTimeline}>
      <div className="stat">On {fmt(s.time)}: {parcels ? `${Math.round(areaSr * (radius / 1000) ** 2).toLocaleString()} km²` : 'no territory'} </div>
      {!parcels && <HeldLand id={id} />}
      <button onClick={() => s.takeTool({ paintValue: id, tool: 'lasso' })} title={s.pageNow() === 'history' ? undefined : 'History, with the Territory brush in hand'} data-testid="draw-territory-for">Draw territory for {e.name}{s.pageNow() === 'history' ? '' : ' ↗'}</button>
      <h4>Territorial changes</h4>
      {changeRows(w, changes).map((r) => (
        <div key={r.key} className="row" onClick={() => s.set({ selection: { kind: 'event', id: r.eventId }, time: r.time ?? s.time })}>
          {r.time ? <><span className="date">{fmt(r.time)}</span> {r.label}</> : r.label}
        </div>
      ))}
      {!changes.length && <div className="muted">None yet.</div>}
      <CountryHistorySection id={id} />
      <OverSeaOption id={id} />
      </PropGroup>}
      {(e.type_id === 'character' || e.type_id === 'settlement') && <PropGroup id={onTimeline ? 'entity:onmap-folded' : 'entity:onmap'} title="On the map" folded={onTimeline}><CharacterSection id={id} /></PropGroup>}
      {/* (D441) A country's or a city's own maps: a new one, or one that exists linked to it. */}
      <ThingMaps thing={{ entity: id }} />
      <PropGroup id={history ? 'entity:notes-history' : 'entity:notes'} title="Notes and pictures" folded={history}>
      <label>Notes<textarea rows={5} value={notes} onChange={(ev) => setNotes(ev.target.value)} onBlur={() => notes !== e.notes && s.execute((wd) => cmd.updateEntity(wd, id, { notes }))} data-testid="entity-notes" data-keep="" /></label>
      <PicturesSection holder={{ kind: 'entity', id }} />
      </PropGroup>
      {e.type_id !== 'body' && <PropGroup id="entity:relations" title="Relationships"><RelationsSection id={id} /></PropGroup>}
      {e.type_id !== 'body' && <PropGroup id="entity:names" title="Names over time"><NamesSection id={id} /></PropGroup>}
      {/* (D537, history-90) At once, with "Deleted … · Undo", as the Delete key and the menu. */}
      <button className="danger" onClick={() => deleteEntitiesAsked([id])} data-testid="entity-delete">Delete</button>
    </div>
  );
}

/** Whether a change is part of the history of the timeline being viewed (D150). */
function inTimelineHere(w: World, f: EffectRow): boolean {
  const ev = w.get('event', f.event_id);
  return !!ev && (!store.engine || store.engine.inTimeline(f, ev));
}

/**
 * A country's territorial changes in date order: the starting map, each event once, and each change
 * made without an event on its own date.
 */
function changeRows(w: World, changes: EffectRow[]): Array<{ key: string; eventId: string; time: Instant | null; label: string }> {
  const rows: Array<{ key: string; eventId: string; time: Instant | null; label: string }> = [];
  const seen = new Set<string>();
  for (const f of changes) {
    if (isUntracked(f)) { rows.push({ key: f.id, eventId: f.event_id, time: fromStore(f.at_day!, f.at_ms ?? 0), label: 'Change without an event' }); continue; }
    if (seen.has(f.event_id)) continue;
    seen.add(f.event_id);
    const ev = w.get('event', f.event_id);
    if (!ev) continue;
    rows.push(isBaseEvent(ev.id)
      ? { key: ev.id, eventId: ev.id, time: null, label: 'Starting map (from the beginning)' }
      : { key: ev.id, eventId: ev.id, time: fromStore(ev.start_day, ev.start_ms), label: ev.name });
  }
  return rows.sort((a, b) => (a.time ? (b.time ? compare(a.time, b.time) : 1) : b.time ? -1 : 0));
}

function EventPanel({ id }: { id: string }) {
  const s = useStore();
  const w = s.world!;
  const e = w.get('event', id);
  const [name, setName] = useState(e?.name ?? '');
  const [desc, setDesc] = useState(e?.description ?? '');
  const [annexFrom, setAnnexFrom] = useState('');
  const [annexTo, setAnnexTo] = useState('');
  useEffect(() => { setName(e?.name ?? ''); setDesc(e?.description ?? ''); }, [id, e?.name, e?.description]);
  // (D502, input-25) Double-clicked on the map or the story line: its name ready for typing.
  const nameBox = useRef<HTMLTextAreaElement>(null), focusKey = useFocusRequest(s.focusName);
  useEffect(() => { if (focusKey) { nameBox.current?.focus(); nameBox.current?.select(); } }, [focusKey]);

  if (!e) return null;
  const base = isBaseEvent(id);
  const effects = changesOf(w, id);
  const start = fromStore(e.start_day, e.start_ms);
  const end = e.end_day !== null ? fromStore(e.end_day, e.end_ms ?? 0) : null;
  const variants = e.variant_group ? w.all('event').filter((x) => x.variant_group === e.variant_group) : [];
  const owners = w.all('entity').filter((x) => x.type_id === 'polity' || x.type_id === 'faction');
  // (D518, journeys-11) While it is recorded into, its changes come just under its name and dates.
  const recording = !base && s.recordEventId === id;
  const presentFolded = s.pageNow() === 'history' || s.pageNow() === 'timeline';
  const makeShot = <button onClick={() => s.shotOfEvent(id)} title="A shot of its time, of the map as you see it, in Presentation" data-testid="make-shot">Make a shot ↗</button>;
  // (D518, timeline-87) On the Timeline page its map work is folded, one click away.
  const changesGroup = (
      <PropGroup id={s.pageNow() === 'timeline' ? 'event:changes-tl' : 'event:changes'} title="Changes" folded={s.pageNow() === 'timeline'}>
      {/* Each change chosen here (D210) shows in Properties with its animation, length, starting points and border shifts. */}
      {effects.map((f) => {
        const span = base ? null : changeSpanText(f, e), style = parseJSON<TransitionSpec | null>(f.transition, null)?.style;
        const shifts = !base && cmd.borderShiftsOf(w, f.id);
        return (
          <div key={f.id} className="effect">
            <button className="change-row" onClick={() => s.set({ selection: { kind: 'change', id: f.id } })} data-testid="change-row" title="Its animation, how long it takes and its border shifts, in Properties">
              {isUntracked(f) && <span className="date">{fmt(fromStore(f.at_day!, f.at_ms ?? 0))} · </span>}{describeEffect(s, f)}
            </button>
            {f.kind === 'assign' && (() => {
              // (D505, history-55) Many countries in one change (the starting map): each with its area, folded.
              const owners = changeOwners(s, f);
              if (owners.length <= 3) return null;
              return (
                <details className="change-owners" data-testid="change-owners">
                  <summary>Per country ({owners.length})</summary>
                  <table><tbody>{owners.map((o) => <tr key={o.id ?? ''}><td>{o.name}</td><td className="num">{Math.round(o.km2).toLocaleString('en')} km²</td></tr>)}</tbody></table>
                </details>
              );
            })()}
            {(span || shifts) && <div className="muted change-sum">{span && <>{animationName(style)} · <span data-testid="change-span">{span}</span></>}{shifts && <span>{span ? ' · ' : ''}border shifts</span>}</div>}
            <div className="effect-tools">
              {base && isUntracked(f) && <button className="small" onClick={() => s.setTime(fromStore(f.at_day!, f.at_ms ?? 0))}>Go to</button>}
              {(!base || isUntracked(f)) && <button className="small danger" onClick={() => s.execute((wd) => cmd.deleteEffect(wd, f.id))}>Remove</button>}
            </div>
          </div>
        );
      })}
      {/* (D521, properties-71) The button that is there named; on a page that says 'Planned' above, nothing more. */}
      {!effects.length && s.pageNow() === 'history' && <div className="muted">No changes yet. Use “Record into this event” and draw on the map.</div>}
      {!effects.length && s.pageNow() !== 'history' && <div className="muted">No changes yet.</div>}
      {!base && owners.length > 0 && <RenameInEvent eventId={id} owners={owners} />}
      {!base && owners.length >= 2 && (
        <div className="annex">
          <h4 title="The one takes everything the other holds at this date, even if the other's land is redrawn later (the annexation keeps its intention)">One takes all the other holds</h4>
          <select value={annexTo} onChange={(ev) => setAnnexTo(ev.target.value)}><option value="">Who takes it…</option>{owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
          <select value={annexFrom} onChange={(ev) => setAnnexFrom(ev.target.value)}><option value="">…all the land of</option>{owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
          <button disabled={!annexFrom || !annexTo || annexFrom === annexTo} onClick={() => s.execute((wd, en) => cmd.annex(wd, en, { spaceId: s.spaceId, layerId: s.layerId, eventId: id, from: annexFrom, to: annexTo }))}>Add annexation</button>
        </div>
      )}
      </PropGroup>
  );
  return (
    <div className="panel" data-testid="event-panel">
      <h3>{base ? 'Starting map and changes without an event' : e.name}{!base && <DesignButton />}</h3>
      {w.all('branch').length > 0 && (() => {
        // Which timeline it belongs to (D150): the one viewed, or the history it shares.
        const owner = e.branch_id || MAIN_BRANCH, row = w.get('branch', owner);
        return (
          <div className="muted" data-testid="event-branch">
            <span className="swatch" style={{ background: row ? row.color : '#9aa7b4' }} /> {owner === s.branch ? `In ${branchName(w, owner)}` : `Shared with ${branchName(w, owner)}: changing it changes every timeline that shares it`}
          </div>
        );
      })()}
      {/* Its disasters (D363), each one thing: chosen from here. */}
      {!base && [...disasterThings(w).values()].filter((th) => th.eventId === id).slice(0, 40).map((th) => (
        <div key={th.id} className="row" onClick={() => s.set({ selection: { kind: 'disaster', id: th.id }, multi: null })} title="This disaster's size, wind, stages and what of it is shown" data-testid="event-disaster">
          <span className="muted">Disaster</span> {th.name} ›
        </div>
      ))}
      {!base && <>
        <PropGroup id="event:event" title="Event">
        <label>Name<textarea className="name-box" ref={nameBox} rows={name.length > 34 ? 2 : 1} value={name} onChange={(ev) => setName(ev.target.value.replace(/\n/g, ' '))} onBlur={() => settled(name) && name.trim() && name !== e.name && s.execute((wd) => cmd.updateEvent(wd, id, { name: name.trim() }))}
          onKeyDown={(ev) => { if (ev.key === 'Enter') { ev.preventDefault(); ev.currentTarget.blur(); } }} data-testid="event-panel-name" data-keep="" /></label>
        <label>Type<span className="row-inline"><TypeDot typeId={e.type_id} /><TypeSelect value={e.type_id} onChange={(t) => s.execute((wd) => cmd.updateEvent(wd, id, { type_id: t }))} testId="event-panel-type" /><button className="small" onClick={() => s.panelOrDialog('types', 'event-types')} title="Make, change and delete event types">Types…</button></span></label>
        <label>Starts<DateField value={start} onChange={(t) => t && s.execute((wd) => cmd.updateEvent(wd, id, { start: t }))} testId="event-panel-start" /></label>
        <label>Ends<DateField value={end} allowEmpty placeholder="no end (one day)" suggest={start} onChange={(t) => s.execute((wd) => cmd.updateEvent(wd, id, { end: t }))} testId="event-panel-end" /></label>
        {/* (D521, timeline-86) Or how long it lasts: its end set from its start. */}
        <LastsField start={start} onEnd={(t) => s.execute((wd) => cmd.updateEvent(wd, id, { end: t }))} />
        {/* (D518, timeline-27) In the order the timeline uses them: name, type, dates, groups; the rest after. */}
        {w.all('event_group').length > 0 && <div className="event-groups-here"><span className="field-label">Groups</span><GroupChecks eventId={id} /></div>}
        <label title="When two events change the same place at the same instant, the higher precedence wins">Precedence<NumberField value={e.precedence} def={0} step={1} onCommit={(n) => s.execute((wd) => cmd.updateEvent(wd, id, { precedence: Math.round(n) }))} /></label>
        {/* Planned (D243): nothing drawn into it yet, as the table and the timeline's dashed bar say. */}
        {!eventFacts(s.world!).has(id) && <p className="muted small-text" data-testid="event-planned">{s.pageNow() === 'history' ? 'Planned: press Record into this event, then draw on the map.' : 'Planned: nothing is drawn into it yet. Draw its changes in History.'}</p>}
        <div className="buttons">
          {s.recordEventId === id
            // (D502, journeys-10) The way back to drawing stays beside Stop on a page with no drawing tools.
            ? <><button onClick={() => s.set({ recordEventId: null })}>Stop recording</button>{s.pageNow() !== 'history' && <button className="primary" onClick={() => s.drawInHistory(id)} title="History, with every territory you draw going into this event" data-testid="draw-in-history">Draw in History ↗</button>}</>
            // (D508, properties-10) Its tools are History's: in Map Studio too the button opens History.
            : s.pageNow() === 'history'
              ? <button onClick={() => s.set({ recordEventId: id, time: compare(s.time, start) < 0 ? start : s.time, tool: s.tool === 'select' ? 'lasso' : s.tool })} title="Every territory you draw goes into this event, without asking" data-testid="record-event">Record into this event</button>
              : <button className="primary" onClick={() => s.drawInHistory(id)} title="History, with every territory you draw going into this event" data-testid="draw-in-history">Draw in History ↗</button>}
          {!presentFolded && makeShot}
          {/* (D524, timeline-123) On the Timeline page a click on the bar goes to its start already. */}
          {s.pageNow() !== 'timeline' && <button onClick={() => s.setTime(start)}>Go to start</button>}
          {end && <button onClick={() => s.setTime(end)}>Go to end</button>}
        </div>
        {/* (D518, journeys-7) Another event is being recorded into: said, so strokes are not thought to go into this one. */}
        {s.recordEventId && s.recordEventId !== id && w.get('event', s.recordEventId) && <p className="note-warn small-text" data-testid="event-recording-other">Now recording into {w.get('event', s.recordEventId)!.name}. {s.pageNow() === 'history' ? 'Record into this event switches to this one.' : 'Draw in History ↗ switches to this one.'}</p>}
        </PropGroup>
        <PropGroup id="event:description" title="Description and pictures">
        <label>Description<textarea rows={4} value={desc} onChange={(ev) => setDesc(ev.target.value)} onBlur={() => desc !== e.description && s.execute((wd) => cmd.updateEvent(wd, id, { description: desc }))} data-testid="event-panel-desc" data-keep="" /></label>
        <PicturesSection holder={{ kind: 'event', id }} />
        </PropGroup>
        {recording && changesGroup}
        {/* (D520, history-84) On History and the Timeline, folded, with Make a shot inside. */}
        <PropGroup id={presentFolded ? 'event:presentations-folded' : 'event:presentations'} title="In presentations" folded={presentFolded}>
        {presentFolded && <div className="buttons">{makeShot}</div>}
        {(() => {
          // In presentations (D92): following the clock, or taking its own time on screen.
          const own = eventScreenSeconds(e.presentation);
          return (
            <label title="In a presentation, its changes can take a set time on screen from the moment they happen, however fast the clock runs (a one-day battle in a shot of centuries, say)">{/* (D523, properties-102) The heading says it. */}
              <span className="row-inline" aria-label="In presentations">
                <select value={own ? 'own' : 'clock'} onChange={(ev) => s.execute((wd) => cmd.setEventScreenSeconds(wd, id, ev.target.value === 'own' ? 2 : null))} data-testid="event-screen">
                  <option value="clock">Follows the clock</option>
                  <option value="own">Takes its own time on screen</option>
                </select>
                {own && <><NumberField value={own} min={0.1} max={600} step={0.5} onCommit={(n) => s.execute((wd) => cmd.setEventScreenSeconds(wd, id, n))} testId="event-screen-seconds" title="Screen seconds" /> s</>}
              </span>
            </label>
          );
        })()}
        {/* (D518, timeline-28) On the Timeline page, Looks is a tab away: the event's one look setting is here. */}
        {s.pageNow() === 'timeline' && <label title="How its changes look when they animate, here and in every shot: as the shot's look, or a look of their own">Look of its changes
          <select value={eventTransitionLook(e.presentation) ?? ''} onChange={(ev) => s.execute((wd) => cmd.setEventLook(wd, id, ev.target.value || null))} data-testid="event-look-here">
            <option value="">As the shot's look</option>
            {TRANSITION_LOOKS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>}
        </PropGroup>
        {!w.all('event_group').length && <PropGroup id="event:groups" title="Groups">
        <GroupChecks eventId={id} />
        </PropGroup>}
      </>}
      {!recording && changesGroup}
      {!base && <>
        <PropGroup id="event:versions" title="Alternative versions">
        {variants.map((v) => (
          <div key={v.id} className={`row ${v.id === id ? 'sel' : ''}`}>
            <span onClick={() => s.set({ selection: { kind: 'event', id: v.id } })}>{v.name}</span>
            {v.variant_active ? <span className="muted"> · active</span> : <button className="small" onClick={() => s.execute((wd) => cmd.activateVariant(wd, v.id))}>Use this version</button>}
          </div>
        ))}
        <button onClick={async () => { const n = await s.askText('Alternative version', 'Name of the alternative version', `${e.name} (alternative)`, 'Create'); if (n) { const nid = s.execute((wd) => cmd.createVariant(wd, id, n)); if (nid) s.set({ selection: { kind: 'event', id: nid } }); } }}>Create alternative version</button>
        </PropGroup>
        <button className="danger" onClick={() => deleteEventsAsked([id])} data-testid="event-delete">Delete event</button>
      </>}
    </div>
  );
}

/** A country renamed by an event (D204): from the event's start, a change of the event like its others. */
function RenameInEvent({ eventId, owners }: { eventId: string; owners: Array<{ id: string; name: string }> }) {
  const s = useStore();
  const [who, setWho] = useState('');
  const [name, setName] = useState('');
  const ev = s.world!.get('event', eventId);
  if (!ev) return null;
  const start = fromStore(ev.start_day, ev.start_ms);
  const now = who ? s.engine!.nameAt(who, start) ?? s.world!.get('entity', who)?.name ?? '' : '';
  const add = () => {
    if (!who || !name.trim()) return;
    if (s.execute((wd) => cmd.renameFrom(wd, { entity: who, name, mode: { kind: 'new', eventId, at: null } }))) { setName(''); setWho(''); }
  };
  return (
    <div className="rename-in-event" data-testid="rename-in-event">
      <h4>Rename a country</h4>
      <select value={who} onChange={(e) => { setWho(e.target.value); const n = e.target.value ? s.engine!.nameAt(e.target.value, start) ?? s.world!.get('entity', e.target.value)?.name ?? '' : ''; setName(n); }} data-testid="rename-event-who">
        <option value="">Which country…</option>
        {owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
      <input value={name} placeholder={who ? `New name of ${now}` : 'New name'} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} data-testid="rename-event-name" />
      <button disabled={!who || !name.trim() || name.trim() === now} onClick={add} title="From the event's start the country is called so (its label on the map too)" data-testid="rename-event-add">Add renaming</button>
    </div>
  );
}

/**
 * (D530, mapstudio-59) On Map Studio a click on a place shows its ground: land or sea, its height or depth (the map's
 * terrain with its strokes, at the sea level of the date viewed).
 */
function GroundHere({ lon, lat }: { lon: number; lat: number }) {
  const s = useStore();
  const space = s.world!.get('map_space', s.spaceId);
  const ground = terrainSourceOf(space) ? s.terrainOf(space, s.time) : null;
  if (!ground) return terrainSourceOf(space) ? <div className="muted" data-testid="point-ground">Reading the ground…</div> : null;
  const carved = sculpted(ground.grid, ground.key, stampsAt(sculptOf(space), s.time), (space?.radius_m ?? 6371008.8) / 1000);
  const h = heightAt((carved ?? ground).grid, lon, lat), sea = seaLevelAt(seaLevelPoints(space), s.time), above = h - sea;
  const m = (v: number) => `${Math.round(Math.abs(v)).toLocaleString()} m`;
  return (
    <div className="stat" data-testid="point-ground">
      {above >= 0 ? <><b>Land</b>, {m(above)} above the sea</> : <><b>Sea</b>, {m(above)} deep</>}
      {Math.abs(sea) > 0.5 && <span className="muted"> (the sea {m(sea)} {sea > 0 ? 'above' : 'below'} today's)</span>}
    </div>
  );
}

function PointPanel({ lon, lat }: { lon: number; lat: number }) {
  const s = useStore();
  const w = s.world!;
  if (!s.layerId) return null;
  const p = lonLatToVec(lon, lat);
  const value = s.engine!.valueAtPoint(s.spaceId, s.layerId, p, s.time);
  const face = w.arrangement(s.spaceId).locate(p);
  const a = s.engine!.latest(s.spaceId, s.layerId, face, s.time);
  const ev = a ? w.get('event', a.eventId) : null;
  const next = s.engine!.nextChange(s.spaceId, s.layerId, [face], s.time);
  const owner = value ? w.get('entity', value) : null;
  return (
    <div className="panel" data-testid="point-panel">
      <h3>Place</h3>
      <div className="muted">{lat.toFixed(4)}°, {lon.toFixed(4)}°</div>
      {s.pageNow() === 'map' && <GroundHere lon={lon} lat={lat} />}
      <div className="stat" data-testid="point-owner">
        On {fmt(s.time, 'minute')}: {owner ? <><span className="swatch" style={{ background: owner.color }} /> <b>{owner.name}</b></> : <b>nobody</b>}
      </div>
      {ev && <div>Since {isBaseEvent(ev.id)
        ? (a!.t.day === -Infinity ? 'the starting map' : <>{fmt(a!.t, 'day')} (<a onClick={() => s.set({ selection: { kind: 'event', id: ev.id } })}>a change without an event</a>)</>)
        : <>{fmt(a!.t, 'day')} (<a onClick={() => s.set({ selection: { kind: 'event', id: ev.id } })}>{ev.name}</a>)</>}</div>}
      <div>{next ? <>Until {fmt(next, 'day')}</> : 'No later change recorded'}</div>
      {owner && <button onClick={() => s.set({ selection: { kind: 'entity', id: owner.id } })}>Open {owner.name}</button>}
    </div>
  );
}
