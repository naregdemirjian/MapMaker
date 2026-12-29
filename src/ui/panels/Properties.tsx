// Properties at the right (D200, D202, D209): the thing selected (a country, an event, a layer, a place, a point of the
// map) in groups that fold; with nothing selected, the map's own (tidy stage, D213: moved here from Panels.tsx).
import { keyWords, useFocusRequest } from '../keys.ts';
import { ChapterPage } from './ChapterPage.tsx';
import { PeriodPage } from './PeriodPage.tsx';
import { MapLinkGroup, ThingMaps } from '../components/Links.tsx';
import { useState, useEffect, useRef } from 'react';
import { flatOf, flatSizeText } from '../../domain/flat.ts';
import { FlatMapProperties, FlatThingProperties, FlatManyPanel } from '../components/FlatBuild.tsx';
import { ofEvents } from '../shell/studios.ts';
import { useStore, store, type DialogName, type MenuItem, type AppStore } from '../store.ts';
import { storyNow } from '../story-state.ts';
import { entityMenu, eventMenu, featureMenu, deleteChanges, deleteEntitiesAsked, deleteEventsAsked } from '../components/ContextMenu.tsx';
import { isPinned, setPinned } from '../../domain/pins.ts';
import * as cmd from '../../domain/commands.ts';
import { type Instant, type Calendar, fromStore, compare, add } from '../../core-time/index.ts';
import { calendarNow } from '../calendar-now.ts';
import { isBaseEvent, MAIN_BRANCH, undated, type EffectRow, type MapSpaceRow } from '../../world-model/schema.ts';
import { basemapSourceOf, terrainSourceOf, isSpaceMap, isGeologicalMap, simOf, spaceSettingsOf, planetOf } from '../../world-model/world-settings.ts';
import { SolarScale } from '../components/SpaceView.tsx';
import { GlobeLookButton } from '../components/GlobeLookButton.tsx';
import { parseJSON, isUntracked, resolutionOf, type TransitionSpec } from '../../temporal-engine/engine.ts';
import type { World } from '../../world-model/world.ts';
import { GroupChecks } from '../components/EventGroups.tsx';
import { FillSwatch } from '../components/CountryFill.tsx';
import { groupMembers, lookedEntity } from '../../domain/group-looks.ts';
import { CharacterSection } from '../components/Characters.tsx';
import { changeSpanText } from '../components/RecordLength.tsx';
import { ArrivalSelect } from '../components/ArrivalChoice.tsx';
import { ChangePanel, changesOf, describeEffect, animationName, changeOwners, changeRings, aboutKm2, momentText } from '../components/ChangePanel.tsx';
import { eventScreenSeconds } from '../../presentation/sequence.ts';
import { ChangeLookSelect } from './look/OwnLooks.tsx';
import { CountryHistorySection } from '../components/CountryHistory.tsx';
import { NamesSection, renameFromAsked } from '../components/Names.tsx';
import { FeaturePanel } from '../components/Features.tsx';
import { RelationsSection } from '../components/Relations.tsx';
import { PicturesSection } from '../components/Pictures.tsx';
import { TakesPartGroup } from '../components/TakesPart.tsx';
import { TypeDot, TypeSelect } from '../components/EventTypes.tsx';
import { isFeatureKind } from '../../render-engine/feature-style.ts';
import { StarPanel } from '../components/Stars.tsx';
import { PowerMapBorders } from '../components/GalaxyMapBorders.tsx';
import { GroundPanel, PowerOnGalaxy } from '../components/GalaxyMapGround.tsx';
import { OwnBodiesGroup } from '../components/OwnSystem.tsx';
import { ownSystemOn } from '../../domain/own-system.ts';
import { RiverPanel, StrokePanel } from '../components/RiverPanel.tsx';
import { DisasterPanel } from '../components/Disasters.tsx';
import { disasterThings } from '../../domain/disaster-things.ts';
import { coastBorderOf, overSeaOf, COAST_BORDERS, type CoastBorder } from '../../render-engine/border-look.ts';
import { PropGroup } from '../shell/Group.tsx';
import { PlanetChooser, newSeed } from '../components/Dialogs.tsx';
import { planetParamsOf, type PlanetParams } from '../../terrain/planet.ts';
import { globeScope } from '../map-views.ts';
import { ManyEvents } from './ManyEvents.tsx';
import { lies, PartOf } from './PartOf.tsx';
import { NameInPlace, ColourSquare, MoreSettings } from './PropParts.tsx';
import { giveDate } from '../timeline/acts.ts';
import { NamedIn, OwnText } from './NamedParts.tsx';
import { ItsDiary } from './Diary.tsx';
import { renameMap } from '../../domain/links.ts';
import { HelpNote, Help } from '../components/Help.tsx';
import { BorderMovesGroup } from '../components/BorderMovesGroup.tsx';
import { showOnMap } from '../go-there.ts';
import { DesignButton } from './Looks.tsx';
import { InlineDialog } from '../shell/DialogFrame.tsx';
import { ShowDialog } from '../components/ShowDialog.tsx';
import { SeaLevelDialog } from '../components/SeaLevelDialog.tsx';
import { CalendarDialog } from '../components/CalendarDialog.tsx';
import { StatisticsDialog } from '../components/StatisticsDialog.tsx';
import { branchName } from '../../temporal-engine/branches.ts';
import { fmt, DateField, NumberField } from '../inputs.tsx';
import { eventFacts, shotsAcross } from '../../domain/event-table.ts';
import { drawnTest } from '../../domain/status.ts';
import { KeyEventButton, StatusButton } from '../status.tsx';
import { allHere, eventsHere } from '../events-here.ts';
import { flowsOf, eventsWith, whoIsIn } from '../../domain/thing-history.ts';
import { landAt, spellsOf, type LandChange, type LandLedger, type LandLine } from '../../domain/land-ledger.ts';
import { landUnit, useLand } from '../land.ts';
import { sayShort, sayWhen } from '../../domain/plan-time.ts';
import { movesOf } from '../lit-change.ts';
import { settingsOf, shotsInOrder } from '../shot-actions.ts';
import { nameOfThing } from '../things.ts';
import { PlacePage } from './PlacePage.tsx';
import { BeforeAfter, EventsByChapter, Flows, HeldBy, KeyMaps, LandChanged, LandGraph, lightOf, Line, NearHere, plusMinus, ShotLines, shotsSeeing, WhoIsIn } from './PageParts.tsx';
import { endAfter, lengthIn, lengthNow, type LengthSaid, type LengthUnit } from '../../domain/event-types.ts';
import { Icon } from '../components/Icon.tsx';
import { asRow } from '../rows.ts';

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
        {/* (words-130) "Looks…", as the map's own button names the same window. */}
        {currentSpace && isSpaceMap(currentSpace) && (
          <button className="small" onClick={() => s.set({ dialog: 'sky-look' })} data-testid="open-sky-look" title="Colours, shapes, glows, the sky, the lines and names, a flat chart, and how realms are drawn">Looks…</button>
        )}
        {/* (space-8, mapstudio-131) A solar system's distances here too (a way to see it, not a step of Undo). */}
        {currentSpace && spaceSettingsOf(currentSpace)?.catalogue === 'solar' && s.seenSpace(currentSpace)?.layout !== 'side-by-side' && <SolarScale spaceId={currentSpace.id} scale={s.seenSpace(currentSpace)?.scale === 'true' ? 'true' : 'compressed'} />}
        {currentSpace && spaceSettingsOf(currentSpace)?.galaxy?.kind === 'invented' && (
          <button className="small prop-act" onClick={() => s.set({ dialog: 'galaxy-studio', studioSpaceId: currentSpace.id })} data-testid="open-galaxy-studio" title="Its shape, arms and star systems, in the Galaxy Studio">Edit the galaxy…</button>
        )}
        {/* (planets-28) The Planet Studio from every page, not only Map Studio. */}
        {currentSpace && simOf(currentSpace) && <OpenPlanetStudio spaceId={currentSpace.id} />}
        {/* (D1202, Globe view) A planet's rings and look, on the globe. */}
        {currentSpace && <GlobeLookButton spaceId={currentSpace.id} />}
        {/* (mapstudio-123) The Terrain tool named where the map is described, besides its icon and key T. */}
        {currentSpace && source && currentSpace.kind === 'sphere' && !isSpaceMap(currentSpace) && !isGeologicalMap(currentSpace) && s.pageNow() === 'map' && s.tool !== 'sculpt' && (
          <button className="small prop-act" onClick={() => s.set({ tool: 'sculpt' })} title="Raise and lower ground, draw ranges, valleys, rivers, paint land and sea (the Terrain tool, T)" data-testid="shape-terrain">Shape the terrain (T)</button>
        )}
        {/* (D530, mapstudio-6; planets-10) A blank planet given land of its own; a generated one's land made again. */}
        {currentSpace && !isGeologicalMap(currentSpace) && !isSpaceMap(currentSpace) && <PlanetLand spaceId={currentSpace.id} />}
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

/** (space-56, planets-65) What the map is, in a few words. */
function mapKindLine(sp: MapSpaceRow): string {
  if (isSpaceMap(sp)) { const st = spaceSettingsOf(sp); return st?.catalogue === 'solar' ? (st.own ? 'A solar system of your own' : 'Our solar system') : st?.catalogue === 'galaxy' ? (st.galaxy?.kind === 'milkyway' ? 'The Milky Way' : 'A galaxy of your own') : st?.catalogue === 'invented' ? 'A map of invented stars' : 'The stars around the Sun'; }
  if (sp.kind === 'plane') return `A flat map, ${flatSizeText(sp)}`;
  const r = `radius ${Math.round((sp.radius_m ?? 0) / 1000).toLocaleString()} km`;
  return simOf(sp) ? `A planet simulated with simplified models (plate tectonics, isostasy, erosion and sediment, climate), ${r}` : `A globe, ${r}`;
}

/** (planets-28) The Planet Studio opened on a simulated planet's map. */
function OpenPlanetStudio({ spaceId }: { spaceId: string }) {
  return <button className="small prop-act" onClick={() => store.set({ dialog: 'planet-studio', studioSpaceId: spaceId })} data-testid="open-planet-studio" title="Change the planet's star, orbit, air, water or history, and simulate again">Open in the Planet Studio…</button>;
}

/**
 * (planets-10) A generated planet's land made again from its sliders, seed and preview, as it was made; (mapstudio-6) a
 * blank planet given land of its own the same way. What is drawn on it stays; Undo brings the land before back.
 */
function PlanetLand({ spaceId }: { spaceId: string }) {
  const s = useStore();
  const sp = s.world?.get('map_space', spaceId);
  const [open, setOpen] = useState(false);
  const was = sp ? planetOf(sp) : null;
  const [params, setParams] = useState<PlanetParams | null>(null);
  if (!sp || sp.kind !== 'sphere' || flatOf(sp)) return null;
  const source = terrainSourceOf(sp);
  if (source && source !== 'planet') return null;
  const blank = !source;
  const start = () => { setParams(was ?? planetParamsOf({ seed: newSeed(), preset: 'earthlike' })); setOpen(true); };
  if (!open || !params) return (
    <div className="planet-land-offer">
      <button className="small prop-act" onClick={start} data-testid="planet-land-open" title={blank ? 'Continents, seas and mountains for this planet, from sliders, as a generated planet has (what you drew stays)' : 'Its continents, seas and mountains made again from the sliders, seed and preview it was made with'}>{blank ? 'Give it land…' : 'Change this planet\'s land…'}</button>
      {blank && <div className="muted small-note">A blank planet is all sea: give it land here, or draw on it in History.</div>}
    </div>
  );
  return (
    <div className="planet-land" data-testid="planet-land">
      <PlanetChooser value={params} onChange={setParams} />
      <div className="row-buttons">
        <button className="primary small" onClick={() => { if (s.execute((w) => cmd.setPlanetLand(w, spaceId, params))) setOpen(false); }} data-testid="planet-land-apply">{blank ? 'Give it this land' : 'Use this land'}</button>
        <button className="small" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  );
}

/** A layer in Properties (D200): how its countries are filled and look, its borders and front lines, where its territory ends. */
function LayerPanel({ id }: { id: string }) {
  const s = useStore();
  const w = s.world!;
  const layer = w.get('layer', id);
  const focusKey = useFocusRequest(s.focusName);
  if (!layer) return null;
  const currentSpace = w.get('map_space', layer.space_id);
  const feat = isFeatureKind(layer.kind), field = layer.kind === 'field';
  // (Only a layer of territory has more than its name and whether it is shown.)
  const layers = feat || field ? [] : [layer];
  return (
    <div className="panel" data-testid="layer-panel">
      {/* (mapstudio-105) Back to the map's own settings; (mapstudio-103) its looks are History's and the Looks studio's, not Map Studio's. */}
      {s.pageNow() === 'map' && currentSpace && <button className="link back-to-map" onClick={() => s.set({ selection: null })} title="Back to this map's settings" data-testid="layer-back-to-map"><Icon name="left" size={12} /> {currentSpace.name}</button>}
      <h3 className="name-top"><NameInPlace value={layer.name} focusKey={focusKey} onRename={(n) => s.execute((wd) => cmd.updateLayer(wd, id, { name: n }))} testId="layer-name" />{(layer.kind === 'partition' || isFeatureKind(layer.kind)) && s.pageNow() !== 'map' && <DesignButton />}</h3>
      <PropGroup id="layer:layer" title="Layer">
        {/* (D549, properties-84) What the layer holds, in words. */}
        <div className="muted">{field ? 'Conditions (radiation, fire, floods, heatmaps)' : feat ? (layer.kind === 'area' ? 'Areas: each drawn shape with its own name and owner, changing shape over time' : layer.kind === 'line' ? 'Lines: roads, routes, rivers or fronts, each with its own course over time' : 'Points: places marked, each where it stands over time') : layer.kind === 'partition' ? <>Territory<Help text="Each place is held by one country at a time." /></> : 'Territory'}</div>
        <label className="check"><input type="checkbox" checked={!!layer.visible} onChange={(ev) => s.execute((wd) => cmd.updateLayer(wd, id, { visible: ev.target.checked ? 1 : 0 }))} data-testid="layer-visible" /> Shown on the map</label>
      </PropGroup>
      {layers.length > 0 && currentSpace && terrainSourceOf(currentSpace) && <PropGroup id="layer:coast" title="Coast">
        {layers.filter(() => currentSpace && terrainSourceOf(currentSpace)).map((l) => {
          const st = parseJSON<{ clipToLand?: boolean; coastBorder?: string }>(l.style, {}), mode = coastBorderOf(st);
          return (
            <div key={`clip-${l.id}`} className="layer-option">
              <label className="check" title="Hides territory over sea and lakes. Untick for sea claims, or allow it per country">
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
  const focusKey = useFocusRequest(s.focusName);
  if (!g) return null;
  // (D7009: those just in it; what else it holds, and the groups in it, are in the Library's groups on the Looks page.)
  const members = groupMembers(w, id).filter((e) => e.group_id === id);
  const political = members.filter((e) => e.type_id === 'polity' || e.type_id === 'faction').map((e) => e.id);
  const chosenNow = s.chosen('entity'), allChosen = members.length > 1 && members.every((m) => chosenNow.includes(m.id));
  return (
    <div className="panel" data-testid="group-panel">
      <h3 className="name-top"><ColourSquare color={g.color} onPick={(c) => s.execute((wd) => cmd.setEntityGroupColor(wd, id, c))} testId="group-colour" /><NameInPlace value={g.name} focusKey={focusKey} onRename={(n) => s.execute((wd) => cmd.renameEntityGroup(wd, id, n))} testId="group-name" /><DesignButton /></h3>
      {political.length > 0 && <PropGroup id="group:identity" title="Group">
        {(
          <label className="check" title="Drawing skips their land; they can't be split, merged or annexed">
            <input type="checkbox" checked={political.every((m) => cmd.isLocked(w, m))} onChange={(ev) => s.execute((wd) => cmd.setLocked(wd, political, ev.target.checked))} data-testid="group-locked" /> Lock its countries' land and borders
          </label>
        )}
      </PropGroup>}
      <PropGroup id="group:members" title={`In it (${members.length})`}>
        {members.map((e) => (
          <div {...asRow} key={e.id} className="row" onClick={() => s.set({ selection: { kind: 'entity', id: e.id }, multi: null })} data-testid={`group-member-${e.name}`}>
            <FillSwatch entity={lookedEntity(w, e)} />{e.name}
            {/* (D549, properties-64) Taken out with a small ×. */}
            <button className="remove-x icon-only" title={`Take ${e.name} out of the group`} aria-label={`Take ${e.name} out of the group`} onClick={(ev) => { ev.stopPropagation(); s.execute((wd) => cmd.setEntitiesGroup(wd, [e.id], '')); }} data-testid={`group-member-out-${e.name}`}><Icon name="close" size={12} /></button>
          </div>
        ))}
        {(() => { const add = chosenNow.filter((c) => w.get('entity', c)?.group_id !== id); return add.length > 0 && <button className="small" onClick={() => s.execute((wd) => cmd.setEntitiesGroup(wd, add, id))} data-testid="group-add-chosen" title="Put what is chosen on the map into this group">+ Add the {add.length === 1 ? 'one' : add.length} chosen</button>; })()}
        {!members.length && <p className="muted">Nothing yet: choose countries, right-click, Move to "{g.name}".</p>}
        {/* (D547, properties-35) All its members chosen, the group still shown: the right-click menu and Delete act on them. */}
        {members.length > 1 && (allChosen
          ? <p className="muted small-text" data-testid="group-all-chosen">All {members.length} chosen on the map. <button className="small" onClick={() => s.set({ multi: null })}>Choose none</button></p>
          : <button className="small" onClick={() => s.set({ multi: { kind: 'entity', ids: members.map((e) => e.id) } })} data-testid="group-select-all">Select all {members.length}</button>)}
      </PropGroup>
      {/* (D547, properties-49) Deleting looks the same everywhere: a red button at the foot. */}
      <button className="danger" onClick={() => { s.execute((wd) => cmd.deleteEntityGroup(wd, id)); s.set({ selection: null }); }} title="What is in it stays, in no group" data-testid="group-delete">Delete group only</button>
    </div>
  );
}

const KINDS = { entity: 'things', event: 'events', change: 'changes', feature: 'things' } as const;
/** The events chosen, where they are several. */
const manyEvents = (s: AppStore): string[] => (s.multi?.kind === 'event' && s.selection?.kind === 'event' && s.multi.ids.length > 1 ? s.multi.ids.filter((id) => !isBaseEvent(id) && s.world!.get('event', id)) : []);

export function Inspector() {
  const s = useStore();
  const sel = s.selection;
  const box = useRef<HTMLDivElement>(null);
  // (D508, properties-7) Another kind of thing chosen: the panel starts at its top, its name and dates in sight.
  const kind = sel?.kind ?? (s.flatMany.length ? 'many' : 'map');
  // (D547, properties-9; D678) Opened by a link on another thing's page: the way back to it.
  const from = s.linkedFrom();
  // (D690) Several events: a page that changes them all, in place of the page of the last one clicked.
  const several = manyEvents(s);
  useEffect(() => { for (let el = box.current?.parentElement ?? null; el && el !== document.body; el = el.parentElement) if (el.scrollTop) el.scrollTop = 0; }, [kind]);
  return (
    <div className="properties-panel" ref={box}>
      {from?.selection && <button className="link back-link page-back" data-looks="" onClick={() => s.walk(-1)} title={keyWords('Back to it, with the date and the view it was left with (Alt+←)')} data-testid="prop-back"><Icon name="arrow-left" size={12} /> {from.multi && from.multi.ids.length > 1 && from.multi.kind === from.selection.kind ? `${from.multi.ids.length} ${KINDS[from.multi.kind]} chosen` : nameOfThing(from.selection)}</button>}
      {several.length > 1 ? <ManyEvents ids={several} /> : <ManyChosen />}
      {!sel && !s.flatMany.length && (storyItemHere(s) ? <StoryItemPanel /> : <MapPanel />)}
      {/* (D530, mapstudio-85) On Map Studio a country, city or event chosen is a short summary; its editors are History's. */}
      {(sel?.kind === 'entity' || (sel?.kind === 'event' && several.length < 2)) && s.pageNow() === 'map' && <StudioSummary kind={sel.kind} id={sel.id} />}
      {sel?.kind === 'entity' && s.pageNow() !== 'map' && <EntityPanel id={sel.id} />}
      {sel?.kind === 'event' && several.length < 2 && s.pageNow() !== 'map' && <EventPanel id={sel.id} />}
      {sel?.kind === 'point' && <PlacePage lon={sel.lon} lat={sel.lat} />}
      {sel?.kind === 'feature' && <FeaturePanel id={sel.id} />}
      {sel?.kind === 'disaster' && <DisasterPanel id={sel.id} />}
      {sel?.kind === 'layer' && <LayerPanel id={sel.id} />}
      {sel?.kind === 'change' && <ChangePanel id={sel.id} />}
      {sel?.kind === 'star' && <StarPanel id={sel.id} />}
      {sel?.kind === 'ground' && <GroundPanel key={sel.id} id={sel.id} spaceId={sel.spaceId} />}
      {sel?.kind === 'river' && <RiverPanel id={sel.id} spaceId={sel.spaceId} />}
      {sel?.kind === 'stroke' && <StrokePanel id={sel.id} spaceId={sel.spaceId} />}
      {sel?.kind === 'group' && <GroupPanel id={sel.id} />}
      {sel?.kind === 'chapter' && <ChapterPage id={sel.id} />}
      {sel?.kind === 'period' && <PeriodPage id={sel.id} />}
      {s.flatMany.length > 0 && <div className="panel"><FlatManyPanel /></div>}
      {sel?.kind === 'flat' && <div className="panel"><FlatThingProperties id={sel.id} /></div>}
    </div>
  );
}

/** (D519, storyline-18) A thing placed on the chart is what is chosen (a chart seen, nothing else chosen). */
const storyItemHere = (s: AppStore) => s.pageNow() === 'charts' && !!s.storyItem && !s.storyItem.startsWith('line:') && !!s.world && storyNow(s.world).items.some((i) => i.id === s.storyItem);
function StoryItemPanel() {
  const s = useStore();
  const it = storyNow(s.world!).items.find((i) => i.id === s.storyItem);
  if (!it) return null;
  const kind = it.kind === 'picture' ? (it.reference ? 'Reference picture' : 'Picture') : it.kind === 'note' ? 'Note' : it.kind === 'text' ? 'Words' : it.kind === 'title' ? 'Title' : it.kind === 'key' ? 'Key' : 'Line';
  const words = it.kind === 'note' ? it.title || it.text : it.kind === 'text' || it.kind === 'title' ? it.text : it.kind === 'link' ? it.label : it.kind === 'key' ? it.heading : it.caption;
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
  const type = e ? cmd.entityTypeName(w, e.type_id) : ev ? w.get('event_type', ev.type_id)?.name : '';
  const span = ev ? `${fmt(fromStore(ev.start_day, ev.start_ms), 'day')}${ev.end_day !== null && ev.end_day !== undefined ? ` – ${fmt(fromStore(ev.end_day, ev.end_ms ?? 0), 'day')}` : ''}` : '';
  return (
    <div className="panel studio-summary" data-testid="studio-summary">
      <h3>{e ? <span className="swatch big" style={{ background: e.color }} /> : <TypeDot typeId={ev!.type_id} />} {e?.name ?? ev?.name}</h3>
      <div className="muted">{type}{span ? ` · ${span}` : ''}</div>
      {e && e.type_id !== 'body' && <ThingMaps thing={{ entity: id }} />}
      <button className="primary small" onClick={() => s.jumpTo('history')} data-testid="open-in-history">Open in History <Icon name="open" size={12} /></button>
    </div>
  );
}

/**
 * (D508, properties-6) Several countries, areas or changes chosen (Ctrl or Shift): how many and which, and what can
 * be done to them all at once (the right-click menu's actions); the panel under it is the last one clicked. (Events: `ManyEvents`.)
 */
function ManyChosen() {
  const s = useStore();
  const m = s.multi, w = s.world!;
  if (!m || m.ids.length < 2 || s.selection?.kind !== m.kind) return null;
  const ids = m.ids.filter((id) => (m.kind === 'change' ? w.get('effect', id) : w.get(m.kind, id)));
  if (ids.length < 2) return null;
  const name = (id: string) => (m.kind === 'entity' ? w.get('entity', id)?.name : m.kind === 'event' ? w.get('event', id)?.name : m.kind === 'feature' ? w.get('feature', id)?.name : describeEffect(s, w.get('effect', id)!)) ?? '';
  const items: MenuItem[] = m.kind === 'entity' ? entityMenu(w, ids) : m.kind === 'event' ? eventMenu(w, ids) : m.kind === 'feature' ? featureMenu(w, ids) : [{ label: `Delete ${ids.length} changes`, danger: true, run: () => deleteChanges(ids) }];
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
          : 'colours' in it ? null
          : <button key={i} className={`small ${it.danger ? 'danger' : ''}`} disabled={it.disabled} onClick={() => it.run()} data-testid={it.testId ? `many-${it.testId.replace(/^menu-/, '')}` : undefined}>{it.label}</button>)}
      </div>
      {/* (D9005, border moves) Several changes chosen: one arrival for all of them. */}
      {m.kind === 'change' && <ArrivalSelect ids={ids} />}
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
    <PropGroup id={id} title={title} folded action={<button className="link prop-window icon-only" onClick={() => (open ? open() : s.set({ dialog }))} title={`Open ${title.replace(/:.*/, '')} in its own window`} aria-label={`Open ${title} in its own window`} data-testid={`window-${id.replace(':', '-')}`}><Icon name="window" /></button>}>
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

/**
 * The map being viewed, in Properties when nothing is selected (D202): what it is, and in Map Studio its setting-up
 * (D235: its geography, terrain and lakes, sea level and calendar are set up there only; elsewhere a link leads there).
 * (D530, mapstudio-31) In Map Studio by the page's work: the ground first (the map, its terrain and what it shows, its
 * sea level), then its calendar and its links to other maps; its statistics are the Timeline's and Map › Statistics…
 * (mapstudio-26); the credits a faint link at the foot (mapstudio-29).
 */
function MapPanel() {
  const s = useStore();
  const w = s.world!;
  const sp = w.get('map_space', s.spaceId);
  const focusKey = useFocusRequest(s.focusName);
  if (!sp) return <QuickStart />;
  const page = s.pageNow(), studio = page === 'map';
  const source = terrainSourceOf(sp);
  const generated = source === 'planet' || source === 'sim';
  // (planets-65) A simulated planet said as one.
  const kindLine = isSpaceMap(sp) ? spaceWords(sp) : source === 'earth' && sp.kind !== 'plane' ? 'The Earth (a globe)' : mapKindLine(sp);
  const show = <InlineSettings id="map:show" title="What the map shows" dialog="show"><ShowDialog /></InlineSettings>;
  const calendar = <InlineSettings id="map:calendar" title={isGeologicalMap(sp) ? 'Dates: millions of years ago' : `Calendar: ${calendarNow().name}`} dialog="calendar" open={() => s.panelOrDialog('calendar', 'calendar')}><CalendarDialog /></InlineSettings>;
  // (D547, history-17) On History, the Timeline and beside a chart, nothing chosen: the map's name, what a click shows here, the guide
  // and the way to Map Studio (History) or the story in a few numbers (Timeline); the rest folded under "About this map".
  const events = ofEvents(page), brief = page === 'history' || events;
  const guide = basemapSourceOf(sp) === 'natural-earth' && (
    <label className="check" title="Today's country borders as a drawing aid. Never exported. Also in View › Guides.">
      <input type="checkbox" data-testid="reference-borders-toggle" checked={s.referenceBorders} onChange={(e) => s.set({ referenceBorders: e.target.checked })} /> Present-day borders (guide)
    </label>
  );
  const about = <>
      <PropGroup id="map:map" title="This map">
        <div className="muted" data-testid="map-kind-line">{kindLine}</div>
        {studio ? <>
          {flatOf(sp) && <FlatMapProperties />}
          <div className="map-setup" data-testid="map-setup"><MapSetup /></div>
        </> : <>
          {/* (planets-28) The Planet Studio from every page, not only Map Studio. */}
          {simOf(sp) && <OpenPlanetStudio spaceId={sp.id} />}
          {page !== 'history' && guide}
          {page !== 'history' && <button className="link pad-link" onClick={() => s.jumpTo('map')} data-testid="map-setup-in-studio" title="Its geography, terrain and lakes, sea level, calendar and data: in Map Studio">Set up this map in Map Studio <Icon name="open" size={12} /></button>}
        </>}
      </PropGroup>
      {/* (D451) A solar system of the user's own: what it holds. */}
      <OwnBodiesGroup />
      {/* (D548, views-16) Links are not shown on the Timeline page; in Map Studio further down. */}
      {!studio && !events && <MapLinkGroup />}
      {/* The map's settings in place (D209), folded until opened; each also opens in its own window from its title and the menus.
          (D547, dialogs-24) The speed of the working view is in Edit › Settings only. */}
      {flatOf(sp) ? (
        // (flatcity-50) On a flat map the rarer settings wait under one "More" at the foot.
        <PropGroup id="map:more" title="More" folded>
          {show}
          {studio && calendar}
        </PropGroup>
      ) : <>
        {!isSpaceMap(sp) && show}
        {studio && basemapSourceOf(sp) === 'natural-earth' && <InlineSettings id="map:sea" title="Sea level over time" dialog="sea-level"><SeaLevelDialog /></InlineSettings>}
        {studio && !isSpaceMap(sp) && calendar}
        {/* (D520, properties-21) Not on the Timeline page: its Statistics tab beside Groups shows the same. */}
        {!studio && !isSpaceMap(sp) && sp.kind !== 'plane' && !events && <InlineSettings id="map:statistics" title="Statistics" dialog="statistics"><StatisticsDialog /></InlineSettings>}
      </>}
      {/* (D441) What this map is on another map, and the maps of its own places. */}
      {studio && <MapLinkGroup />}
      {/* (D530, mapstudio-32) On a generated planet the Earth's land, which would show instead of its own, waits here. */}
      {studio && generated && <PropGroup id="map:earth-more" title="More" folded><div className="world-options"><EarthLandBox space={sp} /></div></PropGroup>}
  </>;
  return (
    <div className="panel" data-testid="map-panel">
      <h3 className="name-top"><NameInPlace value={sp.name} focusKey={focusKey} onRename={(n) => s.execute((wd) => renameMap(wd, sp.id, n))} testId="map-name" title="The map's name: click to change it" /><StatusButton kind="map" id={sp.id} /></h3>
      {brief ? <>
        {/* (shell-4) On the Timeline page, nothing chosen: one quiet line, the story's numbers and + New event only. */}
        <p className="muted" data-testid="map-panel-hint">{events ? 'Choose an event to see it here.' : 'Click a country, a city or an event to see it here.'}</p>
        {page === 'history' && <div className="map-brief">
          {guide}
          <button className="link pad-link" onClick={() => s.jumpTo('map')} data-testid="map-setup-in-studio" title="Its geography, terrain and lakes, sea level, calendar and data: in Map Studio">Set up this map in Map Studio <Icon name="open" size={12} /></button>
        </div>}
        {/* (D9008, border moves) How the borders of this map move: every switch of it in one place. */}
        {page === 'history' && <BorderMovesGroup />}
        {events && <StorySummary />}
        {/* (D550, properties-58) A new event in view on the Timeline page, at the date viewed. */}
        {events && <button className="small" onClick={() => s.set({ dialog: 'new-event' })} data-testid="map-new-event" title="A new event starting on the date viewed (Ctrl+E)">+ New event on {momentText(s.time)}…</button>}
        {!events && <PropGroup id="map:about" title="About this map" folded>{about}</PropGroup>}
      </> : about}
      {!events && <><ItsDiary kind="map" id={sp.id} /><StartGroup /></>}
      {studio && <button className="link faint-credits" onClick={() => s.set({ dialog: 'data-sources' })} data-testid="data-sources" title="Where the map's data comes from (also Help › Data sources and credits…)">Credits</button>}
    </div>
  );
}

/** (D547, history-17) The Timeline page, nothing chosen: the story in a few numbers. */
function StorySummary() {
  const s = useStore(), w = s.world!;
  const facts = eventFacts(w);
  const all = allHere(), evs = eventsHere(), waits = all.length - evs.length;
  if (!all.length) return <p className="muted" data-testid="story-summary">No events yet: double-click empty time on the timeline for one.</p>;
  let first = evs.length ? fromStore(evs[0].start_day, evs[0].start_ms) : null, last = first;
  for (const ev of evs) {
    const a = fromStore(ev.start_day, ev.start_ms), b = ev.end_day !== null ? fromStore(ev.end_day, ev.end_ms ?? 0) : a;
    if (compare(a, first!) < 0) first = a;
    if (compare(b, last!) > 0) last = b;
  }
  const toDraw = all.filter((ev) => !facts.has(ev.id)).length, groups = w.all('event_group').length;
  return (
    <div className="story-summary" data-testid="story-summary">
      {first && last && <div>{fmt(first, 'year')} to {fmt(last, 'year')}</div>}
      <div>{all.length.toLocaleString('en')} {all.length === 1 ? 'event' : 'events'}{waits ? `, ${waits.toLocaleString('en')} with no date yet` : ''}{toDraw ? `, ${toDraw.toLocaleString('en')} still to draw` : ''}</div>
      {groups > 0 && <div>{groups} {groups === 1 ? 'chapter' : 'chapters'}</div>}
    </div>
  );
}

const START_KEY = 'mapmaker.startFolded';
/**
 * (D547, dialogs-38) Getting started opens by itself only while the project is new (no country, city or event yet);
 * then it waits folded in the same place. Folded by hand once, it stays folded in every project.
 */
function StartGroup() {
  const s = useStore(), w = s.world!;
  let byHand = false;
  try { byHand = localStorage.getItem(START_KEY) === '1'; } catch { /* storage may be unavailable */ }
  const fresh = !byHand && !w.all('entity').some((e) => e.type_id !== 'body') && !w.all('event').some((ev) => !isBaseEvent(ev.id));
  // (D537, history-16) Once the map has a country: one line with its ? (Help › Getting started shows it too).
  if (!fresh && w.all('entity').some((e) => e.type_id === 'polity' || e.type_id === 'faction'))
    return <div className="muted start-line" data-testid="quick-start-line">Getting started{'\u00a0'}<Help label="Getting started"><QuickStart /></Help></div>;
  return (
    <PropGroup id={fresh ? 'map:start-new' : 'map:start'} title="Getting started" folded={!fresh}
      onToggle={(open) => { if (fresh && !open) try { localStorage.setItem(START_KEY, '1'); } catch { /* storage may be unavailable */ } }}><QuickStart folds /></PropGroup>
  );
}

/**
 * Getting started, fitted to the map and the page (D500, flatcity-2): a flat or city map in Map Studio is built with
 * its building tools, so its first steps are those; the country steps are History's. In the Properties panel it is
 * first-day help: in full on the first visit, then one line with its ? (`folds`); Help › Getting started shows it all.
 */
/** (dialogs-106, D555) A step's place named as a link that goes there (closing Help › Getting started if open). */
function Go({ to, children }: { to: () => void; children: React.ReactNode }) {
  return <button className="link step-go" onClick={() => { if (store.dialog === 'getting-started') store.set({ dialog: null }); to(); }}>{children}</button>;
}

export function QuickStart({ folds = false }: { folds?: boolean }) {
  const sp = store.world?.get('map_space', store.spaceId);
  const flat = !!flatOf(sp);
  // (D508, history-14) Each kind of map its own first steps: a solar system of the user's own is filled with bodies;
  // other space maps with powers, their star systems and lanes; flat and city maps with the building tools.
  const own = isSpaceMap(sp) && !!ownSystemOn(sp), space = isSpaceMap(sp) && !own;
  const solar = space && spaceSettingsOf(sp!)?.catalogue === 'solar';
  // (D547, properties-52) The File menu's name, and a link that opens that window.
  const versions = <>Use <button className="link" onClick={() => store.set({ dialog: 'versions' })} data-testid="start-versions">Versions and backups</button> to keep named restore points.</>;
  // (D530, dialogs-37) Before any map: choosing one; in Map Studio on a globe: the ground's own steps.
  const ground = !!sp && !flat && !isSpaceMap(sp) && store.pageNow() === 'map';
  const steps = !sp ? (
    <div className="panel">
      <h3>Getting started</h3>
      <ol className="steps">
        <li><b>Choose a first map</b> in the gallery: the Earth, a planet of your own, a city, the stars…</li>
        <li>Set it up here in Map Studio, then draw its history in <b>History</b>.</li>
      </ol>
      <button className="small" onClick={() => store.openGallery()} data-testid="quick-start-gallery">New map…</button>
    </div>
  ) : ground ? (
    <div className="panel">
      <h3>Getting started</h3>
      <ol className="steps">
        <li>Choose a map in <b>Maps</b>, or make another with <b>+ Map</b>.</li>
        <li>Shape its ground with the <b>Terrain</b> tool (T), and its look in <b>What the map shows</b>.</li>
        <li>Set its <b>sea level over time</b> and its <b>calendar</b>, if they are not the usual.</li>
        <li>Then draw its history: <button className="link" onClick={() => store.jumpTo('history')} data-testid="quick-start-history">Go to History <Icon name="open" size={12} /></button></li>
      </ol>
      <p className="muted">Everything is saved as you go. {keyWords('Undo with Ctrl+Z.')} {versions}</p>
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
  ) : solar ? (
    <div className="panel">
      <h3>Getting started</h3>
      <ol className="steps">
        <li>Click a planet or a moon to see it here: its map of its own, or a link to one.</li>
        <li>Choose <b>View › Globe</b> to see a planet as a globe, or <b>Side by side</b> for the planets in a row.</li>
        <li>Drag the red line in the Time bar at the bottom: the planets go round to that date.</li>
      </ol>
      <p className="muted">Everything is saved as you go. {keyWords('Undo with Ctrl+Z.')} {versions}</p>
    </div>
  ) : space ? (
    <div className="panel">
      <h3>Getting started</h3>
      <ol className="steps">
        <li>Create a power under <Go to={() => store.openList('countries')}>Powers</Go> (+ Power).</li>
        <li>Pick the <b>Star systems</b> tool (S), choose the power, and click stars to give them to it ({keyWords('Ctrl and a drag for a box of them')}).</li>
        <li>Pick <b>Lanes</b> (N) and click a star, then another: a lane between them.</li>
        <li>Add an <b>event</b>, drag the red line in the Time bar at the bottom to a date, and give stars again: the realms now change at that date.</li>
      </ol>
      <p className="muted">Everything is saved as you go. {keyWords('Undo with Ctrl+Z.')} {versions}</p>
    </div>
  ) : flat ? (
    <div className="panel">
      <h3>Getting started</h3>
      {store.pageNow() !== 'map' && <p className="muted">The building tools are in <b>Map Studio</b>; here, <b>districts and owners</b> take land.</p>}
      <ol className="steps">
        <li><b>Ground</b>: the heights, hills and the coast.</li>
        <li><b>Town</b>: paint where a city is, and its parts; its streets and houses are built for you.</li>
        <li>Or piece by piece: <b>Layout</b> for main roads, <b>Roads</b> to draw them one by one, <b>Fill</b> for the blocks between them.</li>
        <li><b>Names</b> for places, districts, water and heights.</li>
        <li><b>Sheet</b>: frame, title, legend, scale bar and north arrow.</li>
        <li><b>File › Export…</b> (or the Sheet panel) for Photoshop, Illustrator, Inkscape or After Effects.</li>
      </ol>
      <p className="muted">The building tools are at the left, in any order. Everything is saved as you go. {keyWords('Undo with Ctrl+Z.')}</p>
    </div>
  ) : (
    <div className="panel">
      <h3>Getting started</h3>
      {/* (D547, history-60, properties-24) Fitted to the page: the Timeline has no brush, so its steps are events; on
          other pages than History the brush is a link that opens History with it in hand. */}
      {ofEvents(store.pageNow()) ? <ol className="steps">
        <li>Double-click empty time on the timeline for an <b>event</b>, or right-click it.</li>
        <li>Give it a name, a type and its dates in this panel.</li>
        <li>Draw its changes in History: <b>Draw in History <Icon name="open" size={12} /></b> in its Properties.</li>
      </ol> : <ol className="steps">
        {/* (words-3) The list named as a link that opens it (in History, from the pages without it). */}
        <li>{sp?.kind === 'plane' ? <>Create a district under <Go to={() => { if (store.pageNow() === 'map') store.jumpTo('history'); store.openList('countries'); }}>Districts and owners</Go> (+ District).</> : <>Create a country under <Go to={() => { if (store.pageNow() !== 'history') store.jumpTo('history'); store.openList('countries'); }}>Countries{store.pageNow() !== 'history' && <> <Icon name="open" size={12} /></>}</Go> (+ Country).</>}</li>
        <li>Pick the {store.pageNow() === 'history' ? <b>Territory brush</b> : <button className="link" onClick={() => store.takeTool({ tool: 'lasso' })} data-testid="start-brush" title="History, with the Territory brush in hand">Territory brush <Icon name="open" size={12} /></button>}, choose who gets the land in Give to, and draw around an area.</li>
        <li>Choose: a change, or a correction.<Help text="After drawing, say if it is a change from this date or a correction." /></li>
        <li>Add an <b>event</b>, drag the red line in the Time bar at the bottom to its date, and draw again: history now changes at that date.</li>
        <li>Drag the red line to see the map before and after.</li>
      </ol>}
      <p className="muted">Everything is saved as you go. {keyWords('Undo with Ctrl+Z.')} {versions}</p>
    </div>
  );
  return folds ? <HelpNote id={!sp ? 'start-none' : ground ? 'start-ground' : own ? 'start-own' : solar ? 'start-solar' : space ? 'start-space' : flat ? 'start-flat' : 'start'} times={1} testId="quick-start">{steps}</HelpNote> : steps;
}

/** A country's land carrying on over the sea where drawn (D221), where its layer otherwise ends at the coast. */
function OverSeaOption({ id }: { id: string }) {
  const s = useStore();
  const e = s.world!.get('entity', id);
  if (!e) return null;
  return (
    <label className="check" title="Its land and border go on over the sea where drawn: a sea claim">
      <input type="checkbox" checked={overSeaOf(e.style)} onChange={(ev) => s.execute((wd) => cmd.setEntityOverSea(wd, id, ev.target.checked))} data-testid="country-over-sea" /> Land over the sea
    </label>
  );
}

/**
 * (D521, timeline-86) 'Lasts [n] [days / months / years]': the end set from the start. (D693) It says how long it lasts now,
 * grey where that is no whole number; another unit says the same in it, or, right after a number was written here, that many of it.
 */
function LastsField({ start, end, onEnd }: { start: Instant; end: Instant | null; onEnd: (t: Instant) => void }) {
  const [text, setText] = useState<string | null>(null), [unit, setUnit] = useState<LengthUnit | null>(null), [made, setMade] = useState<LengthSaid | null>(null);
  const now = unit ? lengthIn(start, end, unit) : lengthNow(start, end), as = unit ?? now?.unit ?? 'year', mine = !!made && !!end && compare(endAfter(start, made), end) === 0;
  const apply = (v: string, u = as) => {
    const n = Math.round(Number(v));
    setText(null);
    if (!(n > 0) || !Number.isFinite(n) || (now && !now.about && now.n === n && now.unit === u)) return;
    setUnit(u); setMade({ n, unit: u }); onEnd(endAfter(start, { n, unit: u }));
  };
  return (
    <label className="lasts-field">Lasts
      <span className="row-inline">
        <input type="number" min={1} className={now?.about && text === null ? 'about' : undefined} value={text ?? (now ? String(now.n) : '')} placeholder="—" title={now?.about ? 'About so long' : undefined}
          onChange={(e) => { if ((e.nativeEvent as InputEvent).inputType) setText(e.target.value); else apply(e.target.value); }} onBlur={() => { if (text !== null) apply(text); }}
          onKeyDown={(e) => { if (text === null) return; if (e.key === 'Enter') apply(text); else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setText(null); } }} data-testid="event-lasts-n" />
        <select value={as} onChange={(e) => { const u = e.target.value as LengthUnit; if (mine) apply(String(made!.n), u); else setUnit(u); }} data-testid="event-lasts-unit">
          <option value="day">days</option><option value="month">months</option><option value="year">years</option>
        </select>
      </span>
    </label>
  );
}

/** (D539, history-58; D678) A country with no land on the date viewed: when it does hold land, and a way there ("Holds land from 1206 to 1368 · go there"). */
function HeldLand({ id, line }: { id: string; line: LandLine | undefined }) {
  const years = landYears(line);
  return years ? <div className="muted" data-testid="held-land">Holds land {years} · <button className="link" data-looks="" onClick={() => showOnMap('entity', id)} data-testid="held-land-go">go there</button></div> : null;
}
/** The years a country holds land in, from first to last: "from 1206 to 1368", "from 1206 on", "until 1240", "in every year". */
function landYears(line: LandLine | undefined): string {
  const all = line ? spellsOf(line) : [];
  if (!all.length) return '';
  const { from } = all[0], { to } = all[all.length - 1];
  return from && to ? (fmt(from, 'year') === fmt(to, 'year') ? `in ${fmt(from, 'year')}` : `from ${fmt(from, 'year')} to ${fmt(to, 'year')}`) : from ? `from ${fmt(from, 'year')} on` : to ? `until ${fmt(to, 'year')}` : 'in every year';
}

/** (D547, properties-31) The kinds a thing can be on this map: planets and neutral zones only where they belong. */
function typesHere(w: World, spaceId: string, now: string) {
  const sp = w.get('map_space', spaceId), space = !!sp && isSpaceMap(sp);
  return w.all('entity_type').filter((t) => t.id === now || (t.id === 'body' ? space : t.id === 'zone' ? space : true));
}

/** How many territorial changes are listed before "Show all" (D547, properties-34). */
const NEAREST = 5;

function EntityPanel({ id }: { id: string }) {
  const s = useStore(), w = s.world!, e = w.get('entity', id), onTimeline = ofEvents(s.pageNow()), history = s.pageNow() === 'history', land = useLand();
  const [notes, setNotes] = useState(e?.notes ?? '');
  const [allChanges, setAllChanges] = useState(false);
  useEffect(() => { setNotes(e?.notes ?? ''); }, [id, e?.notes]);
  // (D502, input-25) Double-clicked on the map or the story line: its name ready for typing.
  const focusKey = useFocusRequest(s.focusName);
  if (!e) return null;
  const political = e.type_id === 'polity' || e.type_id === 'faction', placeLike = e.type_id === 'character' || e.type_id === 'settlement';
  const here = w.get('map_space', s.spaceId), onGalaxy = !!here && isSpaceMap(here) && spaceSettingsOf(here)?.catalogue === 'galaxy';
  // (Read from the map's own state where its land over time is not read, or not yet.)
  const line = land?.lines.get(id), radius = w.get('map_space', s.spaceId)?.radius_m ?? 6371000;
  let area = 0;
  if (land) area = landAt(line, s.time);
  else if (s.layerId && political) { const arr = w.arrangement(s.spaceId); for (const [f, st] of s.engine!.partitionState(s.spaceId, s.layerId, s.time)) if (st.value === id) area += arr.faceArea(f) * radius ** 2; }
  const rows = political ? changeRows(w, id, land) : [];
  // (D547, properties-34) The few changes nearest the date viewed, in order; all of them one click away.
  const t0 = s.time.day + s.time.ms / 864e5;
  const near = new Set(rows.map((r, i) => ({ i, d: r.time ? Math.abs(r.time.day + r.time.ms / 864e5 - t0) : Infinity })).sort((a, b) => a.d - b.d).slice(0, NEAREST).map((x) => x.i));
  const shown = allChanges || rows.length <= NEAREST + 1 ? rows : rows.filter((_, i) => near.has(i));
  const timed = rows.filter((r) => r.time).map((r) => r.time!);
  const kindName = political ? (e.type_id === 'faction' ? 'faction' : 'country') : e.type_id === 'settlement' ? 'city' : e.type_id === 'character' ? 'character' : e.type_id === 'unit' ? 'unit' : 'one';
  // (D678) What it is and when, then its events by chapter, and who else is in them.
  const years = area || !line ? landYears(line) : '', events = eventsWith(w, land, allHere(), id), others = whoIsIn(w, land, events, id), flows = line ? flowsOf(line) : null;
  const itsEvents = (events.length > 0 || onTimeline) && <PropGroup id="entity:events" title={`Its events${events.length ? ` (${events.length})` : ''}`}><EventsByChapter key={id} events={events} id={id} /></PropGroup>;
  const at = placeLike ? s.engine!.charactersAt(s.spaceId, s.time).find((c) => c.entity === id) ?? s.engine!.characterTrack(s.spaceId, id)[0] : undefined;
  return (
    <div className="panel" data-testid="entity-panel">
      <h3 className="name-top"><ColourSquare color={e.color} onPick={(c) => s.execute((wd) => cmd.updateEntity(wd, id, { color: c }))} testId="entity-colour" /><NameInPlace value={e.name} focusKey={focusKey} onRename={(n) => s.execute((wd) => cmd.updateEntity(wd, id, { name: n }))} testId="entity-name" />{(() => { const at = s.engine?.nameAt(id, s.time); return at && at !== e.name ? <span className="muted" title="Its name on the date viewed" data-testid="entity-name-at"> · {at}</span> : null; })()}{e.type_id !== 'body' && <button className="icon-btn small icon-only" onClick={() => void renameFromAsked(id)} title="Rename from a date: a new name from then on, the old one kept before" data-testid="entity-rename-from-top"><Icon name="edit" size={12} /></button>}
        {/* (D547, properties-43) Its rarely used settings in one ☰: its type, locked, deleting (also on the right-click menu, and Delete). */}
        <MoreSettings>
          <label>Type<select value={e.type_id} onChange={(ev) => s.execute((wd) => cmd.updateEntity(wd, id, { type_id: ev.target.value }))} data-testid="entity-type">{typesHere(w, s.spaceId, e.type_id).map((t) => <option key={t.id} value={t.id}>{cmd.entityTypeName(w, t.id)}</option>)}</select></label>
          {political && (
            <label className="check" title="Drawing skips its land; it can't gain land, be split, merged, annexed or reshaped">
              <input type="checkbox" checked={cmd.isLocked(w, id)} onChange={(ev) => s.execute((wd) => cmd.setLocked(wd, [id], ev.target.checked))} data-testid="entity-locked" /> Lock its land and borders
            </label>
          )}
          {/* (D675) On the right-click menu too. */}
          {e.type_id !== 'body' && <label className="check"><input type="checkbox" checked={isPinned(w, 'entity', id)} onChange={(ev) => s.execute((wd) => setPinned(wd, 'entity', [id], ev.target.checked))} data-testid="entity-pinned" /> Pinned to the top of the Cast</label>}
          {/* (D547, properties-16) The right-click menu's question and words; (D537, history-90) at once, with "Deleted … · Undo". */}
          <button className="danger" onClick={() => { deleteEntitiesAsked([id]); if (!store.world?.get('entity', id)) s.set({ selection: null }); }} data-testid="entity-delete">Delete this {kindName}</button>
        </MoreSettings>
      </h3>
      <div className="page-kind"><span className="muted" data-testid="entity-line">{cmd.entityTypeName(w, e.type_id)}{years && ` · holds land ${years}`}</span>{e.type_id !== 'body' && <StatusButton kind="entity" id={id} />}<DesignButton /></div>
      {/* (D537, history-53) Its main group straight under its name: a country's Territory, a city's or a person's place;
          its notes after (folded in History), its maps at the end (D547, properties-30). (D539, history-88) Territory only
          for countries and factions: a planet, a moon or a habitat has none. */}
      {/* (D520, timeline-82) On the Timeline page: first the events it takes part in; its map parts folded. */}
      {onTimeline && itsEvents}
      {/* (D3061) On a galaxy's map, what it holds there: the part on land is of the maps of lands. */}
      {political && onGalaxy && <PowerOnGalaxy id={id} folded={onTimeline} />}
      {political && !onGalaxy && <PropGroup id={onTimeline ? 'entity:territory-folded' : 'entity:territory'} title="Territory" folded={onTimeline}>
      <div className="stat" data-testid="entity-area" title={area >= 1e7 ? `${Math.round(area / 1e6).toLocaleString('en')} km²` : undefined}>On {fmt(s.time)}: {area ? aboutKm2(area / 1e6) : 'no territory'}</div>
      {!area && <HeldLand id={id} line={line} />}
      {/* (D547, properties-33) No land on the date viewed: the way to its time. */}
      {!area && timed.length > 0 && <div className="buttons" data-testid="entity-go-time">
        <button className="small" data-looks="" onClick={() => s.setTime(timed[0])}>Go to {fmt(timed[0])}</button>
        {timed.length > 1 && compare(timed[timed.length - 1], timed[0]) !== 0 && <button className="small" data-looks="" onClick={() => s.setTime(timed[timed.length - 1])}>Go to {fmt(timed[timed.length - 1])}</button>}
      </div>}
      {/* (D678) Its land over the story, and the few moments that tell it. */}
      {land && line && <><LandGraph land={land} line={line} color={e.color} /><KeyMaps land={land} line={line} /></>}
      <div className="buttons">
        <button onClick={() => s.takeTool({ paintValue: id, tool: 'lasso' })} title={history ? undefined : 'History, with the Territory brush in hand'} data-testid="draw-territory-for">Draw territory for {e.name}{!history && <> <Icon name="open" size={12} /></>}</button>
        {/* (D548, properties-91) The drawing guide beside the brush (also in View › Guides). */}
        {history && basemapSourceOf(w.get('map_space', s.spaceId)) === 'natural-earth' && <label className="check" title="Today's country borders as a drawing aid. Never exported. Also in View › Guides.">
          <input type="checkbox" checked={s.referenceBorders} onChange={(ev) => s.set({ referenceBorders: ev.target.checked })} data-testid="entity-borders-guide" /> Present-day borders (guide)
        </label>}
      </div>
      <h4>Territorial changes{land && rows.length > 0 ? `, in ${landUnit(land).name}` : ''}</h4>
      {shown.map((r) => <Line key={r.key} swatch={r.time ? <span className="date">{sayShort(r.time, calendarNow())}</span> : undefined} name={r.label} end={land ? plusMinus(r.gained, r.lost, landUnit(land)) : ''} title={r.time ? `${fmt(r.time)}: ${r.label}` : r.label}
        go={() => s.follow({ kind: 'event', id: r.eventId }, r.time)} lit={r.time ? () => lightOf(movesOf(r.changes).filter((m) => m.from === id || m.to === id), fmt(r.time!)) : undefined} testId="entity-change" />)}
      {shown.length < rows.length && <button className="small" data-looks="" onClick={() => setAllChanges(true)} data-testid="entity-changes-all">Show all ({rows.length})</button>}
      {allChanges && rows.length > NEAREST + 1 && <button className="small" data-looks="" onClick={() => setAllChanges(false)}>Only the nearest</button>}
      {!rows.length && <div className="muted">None yet.</div>}
      {/* (D549, properties-62) The two rarer parts folded under "More". */}
      <details className="more-fold" data-testid="entity-territory-more"><summary>More</summary>
        <CountryHistorySection id={id} />
        <OverSeaOption id={id} />
      </details>
      </PropGroup>}
      {placeLike && <PropGroup id={onTimeline ? 'entity:onmap-folded' : 'entity:onmap'} title="Where it is" folded={onTimeline}><CharacterSection id={id} /></PropGroup>}
      {/* (D678) Who has held a city, as for any place. */}
      {e.type_id === 'settlement' && land && at && <PropGroup id="entity:held" title="Who held it"><HeldBy lon={at.lon} lat={at.lat} /></PropGroup>}
      {!onTimeline && itsEvents}
      {e.type_id === 'settlement' && at && <NearHere lon={at.lon} lat={at.lat} self={id} />}
      {land && flows && flows.came.length > 0 && <PropGroup id="entity:came" title="Where its land came from"><Flows land={land} line={line!} which="came" /></PropGroup>}
      {land && flows && flows.went.length > 0 && <PropGroup id="entity:went" title="Where its land went"><Flows land={land} line={line!} which="went" /></PropGroup>}
      {others.length > 0 && <PropGroup id="entity:others" title={`Others in its events (${others.length})`} folded><WhoIsIn list={others} /></PropGroup>}
      {e.type_id !== 'body' && <NamedIn key={id} id={id} />}
      <PropGroup id={history ? 'entity:notes-history' : 'entity:notes'} title="Notes and pictures" folded={history}>
      {/* (D547, properties-32) As tall as its text; one line while empty. */}
      <OwnText self={id} title={e.name} value={notes} onChange={setNotes} onBlur={() => notes !== e.notes && s.execute((wd) => cmd.updateEntity(wd, id, { notes }))} placeholder="Add a note…" testId="entity-notes" />
      <PicturesSection holder={{ kind: 'entity', id }} />
      </PropGroup>
      {political && <PowerMapBorders id={id} />}
      {e.type_id !== 'body' && <PropGroup id="entity:relations" title="Relationships"><RelationsSection id={id} /></PropGroup>}
      {e.type_id !== 'body' && <PropGroup id="entity:names" title="Names over time"><NamesSection id={id} /></PropGroup>}
      {political && w.all('sequence').length > 0 && <PropGroup id="entity:shots" title="Shots it is seen in" folded><ShotLines list={shotsSeeing(id)} /></PropGroup>}
      {/* (D441) A country's or a city's own maps: a new one, or one that exists linked to it. (D547, properties-30,
          views-105) At the end, and one short line while it has none. */}
      <ThingMaps thing={{ entity: id }} />
      {e.type_id !== 'body' && <ItsDiary kind="entity" id={id} />}
    </div>
  );
}

/** Whether a change is part of the history of the timeline being viewed (D150). */
function inTimelineHere(w: World, f: EffectRow): boolean {
  const ev = w.get('event', f.event_id);
  return !!ev && (!store.engine || store.engine.inTimeline(f, ev));
}

/** One of a country's territorial changes: when, by what, and what it gained and lost in it on the map viewed. */
interface ChangeLine { key: string; eventId: string; time: Instant | null; label: string; changes: LandChange[]; gained: number; lost: number }
/**
 * A country's territorial changes in date order: the starting map, each event once, and each change made without an event on
 * its own date; those that gave it land on any map, and (D678) those that took some of it on the map viewed.
 */
function changeRows(w: World, id: string, land: LandLedger | null): ChangeLine[] {
  const rows = new Map<string, ChangeLine>();
  const add = (key: string, eventId: string, time: Instant | null, label: string) => { let r = rows.get(key); if (!r) rows.set(key, (r = { key, eventId, time, label, changes: [], gained: 0, lost: 0 })); return r; };
  const ofEvent = (eventId: string) => { const ev = w.get('event', eventId); return !ev ? null : isBaseEvent(eventId) ? add(eventId, eventId, null, 'The starting map') : add(eventId, eventId, fromStore(ev.start_day, ev.start_ms), ev.name); };
  const alone = (key: string, eventId: string, t: Instant) => add(key, eventId, t, 'Without an event (kept with the starting map)');
  for (const f of w.rows('effect')) {
    if (!resolutionOf(f).set.some(([, v]) => v === id) || !inTimelineHere(w, f)) continue;
    if (isUntracked(f)) alone(f.id, f.event_id, fromStore(f.at_day!, f.at_ms ?? 0)); else ofEvent(f.event_id);
  }
  for (const m of land?.lines.get(id)?.marks ?? []) {
    const c = m.change, r = isBaseEvent(c.eventId) && Number.isFinite(c.t.day) ? alone(c.effects.find((k) => rows.has(k)) ?? c.effects[0] ?? `${c.t.day}:${c.t.ms}`, c.eventId, c.t) : ofEvent(c.eventId);
    if (r) { r.changes.push(c); r.gained += m.gained; r.lost += m.lost; }
  }
  return [...rows.values()].sort((a, b) => (a.time ? (b.time ? compare(a.time, b.time) : 1) : b.time ? -1 : 0));
}

/** (D550, properties-75) How a change will be seen, in words that do not contradict themselves. */
function changeSeen(style: string | undefined, span: string): string {
  const anim = animationName(style);
  if (span.startsWith('at once on ')) return `Seen at once on ${span.slice(11)} (${anim.toLowerCase()} needs a length to be seen)`;
  return `${anim}, ${span.replace(/^(.*?) to /, 'from $1 to ')}`;
}

/** (D548, scale-8) Countries by name, those the event already changes first. */
function ownersFor(w: World, eventId: string, owners: Array<{ id: string; name: string }>): Array<{ id: string; name: string }> {
  const inIt = new Set<string>();
  for (const f of changesOf(w, eventId)) for (const [, v] of resolutionOf(f).set) if (v) inIt.add(v);
  return [...owners].sort((a, b) => Number(inIt.has(b.id)) - Number(inIt.has(a.id)) || a.name.localeCompare(b.name));
}

/** (D550, properties-77) An event's chapters as small labels, each with its ×, and "+ Chapter" for the list of them all. */
function EventGroupTags({ eventId }: { eventId: string }) {
  const s = useStore(), w = s.world!;
  const [open, setOpen] = useState(false);
  const now = cmd.groupsOfEvent(w, eventId).map((g) => w.get('event_group', g)).filter((g) => !!g);
  return (
    <div className="event-groups-here" data-testid="event-group-tags">
      <span className="field-label">Chapters</span>
      <span className="group-tags">
        {now.map((g) => <span key={g!.id} className="group-tag"><span className="swatch" style={{ background: g!.color }} />{g!.name}
          <button className="remove-x icon-only" title={`Take it out of ${g!.name}`} aria-label={`Take it out of ${g!.name}`} onClick={() => s.execute((wd) => cmd.setEventGroups(wd, eventId, cmd.groupsOfEvent(w, eventId).filter((x) => x !== g!.id)))}><Icon name="close" size={12} /></button></span>)}
        <button className="small" onClick={() => setOpen(!open)} aria-expanded={open} data-testid="event-group-add">{open ? 'Done' : '+ Chapter'}</button>
      </span>
      {open && <GroupChecks eventId={eventId} />}
    </div>
  );
}

function EventPanel({ id }: { id: string }) {
  const s = useStore();
  const w = s.world!;
  const e = w.get('event', id);
  const [desc, setDesc] = useState(e?.description ?? '');
  const [annexFrom, setAnnexFrom] = useState('');
  const [annexTo, setAnnexTo] = useState('');
  const [form, setForm] = useState<'rename' | 'annex' | null>(null);
  useEffect(() => { setDesc(e?.description ?? ''); }, [id, e?.description]);
  useEffect(() => { setForm(null); }, [id]);
  // (D502, input-25) Double-clicked on the map or the story line: its name ready for typing.
  const focusKey = useFocusRequest(s.focusName), dateKey = useFocusRequest(s.focusDate, 'date'), opened = useRef({ id: '', changes: 0 }), land = useLand();

  if (!e) return null;
  const base = isBaseEvent(id);
  const effects = changesOf(w, id);
  if (opened.current.id !== id) opened.current = { id, changes: effects.length };
  const start = fromStore(e.start_day, e.start_ms);
  const end = e.end_day !== null ? fromStore(e.end_day, e.end_ms ?? 0) : null;
  // (D689) With no date yet: where it lies by its place in the List; nothing can be drawn into it, and no shot shows it.
  const none = undated(e), place = none ? lies(id) : null;
  const variants = e.variant_group ? w.all('event').filter((x) => x.variant_group === e.variant_group) : [];
  const owners = ownersFor(w, id, w.all('entity').filter((x) => x.type_id === 'polity' || x.type_id === 'faction'));
  // (D518, journeys-11) While it is recorded into, its changes come just under its name and dates.
  const recording = !base && s.recordEventId === id;
  const events = ofEvents(s.pageNow()), presentFolded = s.pageNow() === 'history' || events;
  const makeShot = <button onClick={() => s.shotOfEvent(id)} title="A shot of its time, of the map as you see it, in Presentation" data-testid="make-shot">Make a shot <Icon name="open" size={12} /></button>;
  // (D547, properties-45) Recording starts with the clock inside the event: at its start if the clock is outside it.
  const inside = compare(s.time, start) >= 0 && compare(s.time, end ?? start) <= 0;
  // (D678) What it did: the map before it and after it, and what each country gained and lost.
  const drawn = !base && !!eventFacts(w).get(id)?.drawn, shots = base ? [] : shotsAcross(w, e);
  // (D518, timeline-87) On the Timeline page its map work is folded, one click away; open while it has none, so
  // + Renaming and + Annexation are in view (D592); the first made there does not fold it under the hand (D685).
  const changesGroup = (
      <PropGroup id={events ? 'event:changes-tl' : 'event:changes'} title="Changes" folded={events && opened.current.changes > 0}>
      {/* Each change chosen here (D210) shows in Properties with its animation, length, starting points and border shifts. */}
      {effects.map((f) => {
        const span = base ? null : changeSpanText(f, e), style = parseJSON<TransitionSpec | null>(f.transition, null)?.style;
        const shifts = !base && cmd.borderShiftsOf(w, f.id);
        return (
          <div key={f.id} className="effect">
            <div className="change-line">
              <button className="change-row" onClick={() => s.set({ selection: { kind: 'change', id: f.id }, hoverLand: null })} onPointerEnter={() => s.set({ hoverLand: changeRings(s, f) })} onPointerLeave={() => s.hoverLand && s.set({ hoverLand: null })} data-testid="change-row" title="Its animation, how long it takes and its border shifts, in Properties">
                {isUntracked(f) && <span className="date">{momentText(fromStore(f.at_day!, f.at_ms ?? 0))} · </span>}{describeEffect(s, f)}
              </button>
              {base && isUntracked(f) && <button className="small" onClick={() => s.setTime(fromStore(f.at_day!, f.at_ms ?? 0))}>Go to</button>}
              {/* (D550, properties-76; D547, properties-49) One small × at the end of the row, as every remove. */}
              {(!base || isUntracked(f)) && <button className="remove-x icon-only" onClick={() => s.execute((wd) => cmd.deleteEffect(wd, f.id))} title="Remove this change" aria-label="Remove this change" data-testid="change-remove"><Icon name="close" size={12} /></button>}
            </div>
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
            {(span || shifts) && <div className="muted change-sum">{span && <span data-testid="change-span">{changeSeen(style, span)}</span>}{shifts && <span>{span ? ' · ' : ''}border shifts</span>}</div>}
          </div>
        );
      })}
      {/* (D521, properties-71) The button that is there named; on a page that says 'Planned' above, nothing more. */}
      {!effects.length && s.pageNow() === 'history' && <div className="muted">No changes yet.</div>}
      {!effects.length && s.pageNow() !== 'history' && <div className="muted">No changes yet.</div>}
      {/* (D547, properties-42) The renaming and annexation forms open from two small buttons. */}
      {!base && owners.length > 0 && <div className="buttons change-adds">
        <button className={`small ${form === 'rename' ? 'on' : ''}`} onClick={() => setForm(form === 'rename' ? null : 'rename')} data-testid="event-add-rename">+ Renaming</button>
        {owners.length >= 2 && <button className={`small ${form === 'annex' ? 'on' : ''}`} onClick={() => setForm(form === 'annex' ? null : 'annex')} data-testid="event-add-annex">+ Annexation</button>}
      </div>}
      {!base && owners.length > 0 && form === 'rename' && <RenameInEvent eventId={id} owners={owners} />}
      {!base && owners.length >= 2 && form === 'annex' && (
        <div className="annex">
          <h4 title="The one takes everything the other holds at this date, even if the other's land is redrawn later (the annexation keeps its intention)">One takes all the other holds</h4>
          <select value={annexTo} onChange={(ev) => setAnnexTo(ev.target.value)}><option value="">Who takes it…</option>{owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
          <select value={annexFrom} onChange={(ev) => setAnnexFrom(ev.target.value)}><option value="">…all the land of</option>{owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
          <button disabled={!annexFrom || !annexTo || annexFrom === annexTo} title={!annexFrom || !annexTo ? 'Choose who takes it and whose land first' : undefined} onClick={() => { if (s.execute((wd, en) => cmd.annex(wd, en, { spaceId: s.spaceId, layerId: s.layerId, eventId: id, from: annexFrom, to: annexTo }))) { setAnnexFrom(''); setAnnexTo(''); setForm(null); } }}>Add annexation</button>
        </div>
      )}
      </PropGroup>
  );
  return (
    <div className="panel" data-testid="event-panel">
      <h3 className="name-top">{base ? <>The starting map<Help text="The map before any event; changes made without an event are kept with it." /></> : <>
        {/* (D550, properties-78) The event type's colour beside its name, as a country's. */}
        <TypeDot typeId={e.type_id} />
        <NameInPlace value={e.name} focusKey={focusKey} onRename={(n) => s.execute((wd) => cmd.updateEvent(wd, id, { name: n }))} testId="event-panel-name" />
        <MoreSettings>
          <button className="danger" onClick={() => { deleteEventsAsked([id]); if (!store.world?.get('event', id)) s.set({ selection: null, recordEventId: s.recordEventId === id ? null : s.recordEventId }); }} data-testid="event-delete">Delete this event</button>
        </MoreSettings>
      </>}</h3>
      {!base && <div className="page-kind"><span className="muted" data-testid="event-line">{w.get('event_type', e.type_id)?.name ?? 'Event'} · {sayWhen(start, end, calendarNow())}</span><KeyEventButton id={id} /><StatusButton kind="event" id={id} /><DesignButton /></div>}
      {/* (D580, feedback-21) A History Health problem said where the event is: what it clashes with, the way to it. */}
      {(() => { const clash = s.problemEvents().get(id); return clash ? <div className="problem-line" data-testid="event-problem"><span className="problem-mark">!</span> {clash.length ? <>Clashes with {clash.slice(0, 3).map((n) => `“${n}”`).join(', ')}{clash.length > 3 ? ` and ${clash.length - 3} more` : ''}.</> : 'Has a problem in its history.'} <button className="small link" onClick={() => s.set({ dialog: 'health' })} data-testid="event-problem-show">History Health</button></div> : null; })()}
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
        <div {...asRow} key={th.id} className="row" onClick={() => s.set({ selection: { kind: 'disaster', id: th.id }, multi: null })} title="This disaster's size, wind, stages and what of it is shown" data-testid="event-disaster">
          <span className="muted">Disaster</span> {th.name} ›
        </div>
      ))}
      {drawn && <div className="page-top"><BeforeAfter id={id} />{land && <LandChanged land={land} events={[e]} />}</div>}
      {!base && <>
        <PropGroup id="event:event" title="Event">
        <label>Type<span className="row-inline"><TypeSelect value={e.type_id} onChange={(t) => s.execute((wd) => cmd.updateEvent(wd, id, { type_id: t }))} testId="event-panel-type" /><button className="small" onClick={() => s.panelOrDialog('types', 'event-types')} title="Make, change and delete event types">Types…</button></span></label>
        {none ? <>
          <label>Starts<DateField key={dateKey || 'start'} autoFocus={!!dateKey} value={null} allowEmpty placeholder="no date yet" suggest={place?.near ?? s.time} onChange={(t) => t && giveDate(id, t)} testId="event-panel-start" /></label>
          <p className="muted small-text" data-testid="event-lies">{place ? `${place.says} ` : ''}Nothing can be drawn into it before it has a date.</p>
        </> : <>
        <label>Starts<DateField value={start} onChange={(t) => t && s.execute((wd) => cmd.updateEvent(wd, id, { start: t }))} testId="event-panel-start" /></label>
        <label>Ends<DateField value={end} allowEmpty placeholder="no end (one day)" suggest={start} onChange={(t) => s.execute((wd) => cmd.updateEvent(wd, id, { end: t }))} testId="event-panel-end" /></label>
        {/* (D521, timeline-86) Or how long it lasts: its end set from its start. */}
        <LastsField key={`lasts-${id}`} start={start} end={end} onEnd={(t) => s.execute((wd) => cmd.updateEvent(wd, id, { end: t }))} />
        </>}
        {/* (D518, timeline-27) In the order the timeline uses them: name, type, dates, groups; the rest after. */}
        {w.all('event_group').length > 0 && <EventGroupTags key={id} eventId={id} />}
        <PartOf key={`of-${id}`} ids={[id]} />
        {/* Planned (D243): nothing drawn into it yet, as the table and the timeline's dashed bar say. */}
        {!none && !drawnTest(w)(id) && <p className="muted small-text" data-testid="event-planned">{s.pageNow() === 'history' ? 'Planned: press Record into this event, then draw on the map.' : 'Planned: nothing drawn yet.'}</p>}
        {!none && <div className="buttons">
          {s.recordEventId === id
            // (D502, journeys-10) The way back to drawing stays beside Stop on a page with no drawing tools.
            ? <><button onClick={() => s.set({ recordEventId: null })}>Stop recording</button>{s.pageNow() !== 'history' && <button className="primary" onClick={() => s.drawInHistory(id)} title="Opens History, recording into this event" data-testid="draw-in-history">Draw in History <Icon name="open" size={12} /></button>}</>
            // (D508, properties-10) Its tools are History's: in Map Studio too the button opens History.
            : s.pageNow() === 'history'
              ? <button onClick={() => s.set({ recordEventId: id, time: inside ? s.time : start, tool: s.tool === 'select' ? 'lasso' : s.tool })} title="Every territory you draw goes into this event, without asking (the clock goes to its start if it is outside it)" data-testid="record-event">Record into this event</button>
              : <button className="primary" onClick={() => s.drawInHistory(id)} title="Opens History, recording into this event" data-testid="draw-in-history">Draw in History <Icon name="open" size={12} /></button>}
          {!presentFolded && makeShot}
          {/* (D524, timeline-123) On the Timeline page a click on the bar goes to its start already. */}
          {!events && <button onClick={() => s.setTime(start)}>Go to start</button>}
          {end && <button onClick={() => s.setTime(end)}>Go to end</button>}
        </div>}
        {/* (D518, journeys-7) Another event is being recorded into: said, so strokes are not thought to go into this one. */}
        {s.recordEventId && s.recordEventId !== id && w.get('event', s.recordEventId) && <p className="note-warn small-text" data-testid="event-recording-other">Now recording into {w.get('event', s.recordEventId)!.name}. {s.pageNow() === 'history' ? 'Record into this event switches to this one.' : 'Draw in History switches to this one.'}</p>}
        {/* (D547, history-83) The rare one, folded. */}
        <details className="more-fold" data-testid="event-more"><summary>More</summary>
          <label title="When two events change the same place at the same moment, the higher number wins">Wins over other events at the same moment<NumberField value={e.precedence} def={0} step={1} onCommit={(n) => s.execute((wd) => cmd.updateEvent(wd, id, { precedence: Math.round(n) }))} /></label>
        </details>
        </PropGroup>
        {/* (D624, story line step 2) Who takes part: chosen by the user; its changes only suggest. */}
        <TakesPartGroup key={id} eventId={id} />
        <PropGroup id="event:description" title="Notes and pictures">
        {/* (D547, properties-32, properties-97) As tall as its text; the same name as a country's notes. */}
        <OwnText self={id} title={e.name} value={desc} onChange={setDesc} onBlur={() => desc !== e.description && s.execute((wd) => cmd.updateEvent(wd, id, { description: desc }))} placeholder="Add a note…" testId="event-panel-desc" />
        <PicturesSection holder={{ kind: 'event', id }} />
        </PropGroup>
        <NamedIn key={`named-${id}`} id={id} />
        {recording && !none && changesGroup}
        {/* (D520, history-84) On History and the Timeline, folded, with Make a shot inside. */}
        <PropGroup id={presentFolded ? 'event:presentations-folded' : 'event:presentations'} title="In presentations" folded={presentFolded}>
        {presentFolded && !none && <div className="buttons">{makeShot}</div>}
        {(() => {
          // In presentations (D92): following the clock, or taking its own time on screen.
          const own = eventScreenSeconds(e.presentation);
          return (
            <label title="Give its changes a set time on screen, however fast the clock runs. They are shown for the whole of it: what takes the same land next, and the next such event beside it, wait until it is over">{/* (D523, properties-102) The heading says it. */}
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
        {events && <label title="How its changes look when they animate, here and in every shot: as the shot's look, or a look of their own">Look of its changes
          <ChangeLookSelect event={id} none="As the shot's look" testId="event-look-here" />
        </label>}
        {/* (D678) The shots that show its time. */}
        {shots.length > 0 && <><h4>Shots that show its time</h4><ShotLines list={shotsInOrder(w).filter((x) => shots.includes(x.id)).map((x) => ({ id: x.id, name: x.name, st: settingsOf(x) }))} /></>}
        </PropGroup>
        {!w.all('event_group').length && <PropGroup id="event:groups" title="Chapters">
        <GroupChecks eventId={id} />
        </PropGroup>}
      </>}
      {!recording && !none && changesGroup}
      {!base && <>
        {/* (D547, properties-41) Folded unless it has some. */}
        <PropGroup id={variants.length > 1 ? 'event:versions' : 'event:versions-none'} title={variants.length > 1 ? `Variants of this event (${variants.length})` : 'Variants of this event'} folded={variants.length < 2}>
        {variants.map((v) => (
          <div {...asRow} key={v.id} className={`row ${v.id === id ? 'sel' : ''}`}>
            <span onClick={() => s.set({ selection: { kind: 'event', id: v.id } })}>{v.name}</span>
            {v.variant_active ? <span className="muted"> · active</span> : <button className="small" onClick={() => s.execute((wd) => cmd.activateVariant(wd, v.id))}>Use this variant</button>}
          </div>
        ))}
        <button onClick={async () => { const n = await s.askText('New variant', 'Name of the variant', `${e.name} (variant)`, 'Create'); if (n) { const nid = s.execute((wd) => cmd.createVariant(wd, id, n)); if (nid) s.set({ selection: { kind: 'event', id: nid } }); } }}>+ Variant</button>
        </PropGroup>
        <ItsDiary kind="event" id={id} />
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
      <button disabled={!who || !name.trim() || name.trim() === now} onClick={add} title={!who ? 'Choose the country first' : 'Renames the country (and its map label) from the event\'s start'} data-testid="rename-event-add">Add renaming</button>
    </div>
  );
}

