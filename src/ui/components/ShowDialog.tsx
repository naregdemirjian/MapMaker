// What the map shows (fifth feedback round, D84): while working, and in presentation and exports, each
// chosen on its own; the smallest lake shown, so the thousands of small lakes can be left out; and the
// terrain and how it is drawn (D95).
import { DialogFrame, InlineDialog } from '../shell/DialogFrame.tsx';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { SHOW_ITEMS, shown, minLakeKm2, basemapSourceOf, terrainLook, terrainSourceOf, simOf, hasRealLand, type ShowSet } from '../../world-model/world-settings.ts';
import { lakeCount } from '../../render-engine/basemap.ts';
import { terrainDrawable } from '../../render-engine/terrain-gl.ts';
import { CitiesShownSection } from './Cities.tsx';
import { mapsOn } from '../../domain/links.ts';
import { exportTerrain } from '../map-views.ts';
import { PALETTES, STRENGTH_MIN, STRENGTH_MAX, type TerrainLook, type TerrainPalette } from '../../terrain/look.ts';
import { HelpNote, Help } from './Help.tsx';
import { HandLand } from './HandLand.tsx';

// The relief strength slider: powers of two from a quarter to four times the usual.
const strengthToSlider = (v: number) => Math.round(Math.log2(v) * 4);
const sliderToStrength = (v: number) => Math.min(STRENGTH_MAX, Math.max(STRENGTH_MIN, 2 ** (v / 4)));

// The lake slider: all lakes at the left, then from 1 to 100,000 square kilometres on a log scale.
const LAKE_MAX = 100_000;
export const lakeToSlider = (km2: number) => (km2 > 0 ? Math.max(1, Math.round(1 + (Math.log10(Math.min(LAKE_MAX, Math.max(1, km2))) / Math.log10(LAKE_MAX)) * 99)) : 0);
export const sliderToLake = (v: number) => {
  if (v <= 0) return 0;
  const km2 = 10 ** (((v - 1) / 99) * Math.log10(LAKE_MAX));
  const step = km2 < 10 ? 1 : km2 < 100 ? 5 : km2 < 1000 ? 25 : km2 < 10_000 ? 250 : 2500;
  return Math.max(1, Math.round(km2 / step) * step);
};

/** (D533, looks-60) In a window, or in the Looks panel as "The map itself". */
function Wrap({ inPanel, close, children }: { inPanel?: boolean; close: () => void; children: React.ReactNode }) {
  return inPanel ? <div className="show-in-panel" data-testid="show-panel">{children}</div> : <DialogFrame title={'What the map shows'} testId="show-dialog" onClose={close} beside>{children}</DialogFrame>;
}

/** (D7001) `part`: only what is shown, or only the terrain, in the Looks panel. */
export function ShowDialog({ inPanel, part }: { inPanel?: boolean; part?: 'shown' | 'terrain' } = {}) {
  const s = useStore();
  const w = s.world!;
  const space = w.get('map_space', s.spaceId);
  const close = () => s.set({ dialog: null });
  // While the slider is dragged its place is kept here; each step takes effect at once, and the whole drag is saved as
  // one step when it is let go (one change to undo, D483).
  const [drag, setDrag] = useState<number | null>(null);
  const min = drag !== null ? sliderToLake(drag) : minLakeKm2(space);
  const earth = !!space && space.kind !== 'plane' && basemapSourceOf(space) === 'natural-earth';
  // (D338) A simulated planet's own lakes (the second calculation's, on today's land in detail), once worked out.
  const sim = simOf(space), simLakes = sim?.engine === 2;
  const planetLakes = (simLakes && s.reliefOf(sim)?.lakeShapes) || null;
  const counts = useMemo(() => (earth && s.basemap ? lakeCount(s.basemap, min) : planetLakes ? { shown: planetLakes.areaKm2.reduce((n, a) => n + (a >= min ? 1 : 0), 0), total: planetLakes.areaKm2.length } : null), [earth, s.basemap, planetLakes, min]);
  // (dialogs-9, D552) Three parts, each a click away at the top; the terrain's opened directly (View › Terrain look…).
  const box = useRef<HTMLDivElement>(null);
  const goTo = (part: string) => box.current?.parentElement?.querySelector(`[data-part="${part}"]`)?.scrollIntoView({ block: 'start' });
  useEffect(() => { if (s.showPart) { const p = s.showPart; s.showPart = null; setTimeout(() => goTo(p), 0); } }, []);
  if (!space) return null;
  const lakes = (d: number) => {
    setDrag(d);
    const v = sliderToLake(d);
    if (v !== minLakeKm2(space)) s.execute((wd) => cmd.setWorldShow(wd, space.id, { minLakeKm2: v }));
  };
  const commit = () => setDrag(null);
  const set = (where: 'working' | 'export', key: keyof ShowSet, on: boolean) => s.execute((wd) => cmd.setWorldShow(wd, space.id, { [where]: { [key]: on } }));
  const look = terrainLook(space);
  const planet = terrainSourceOf(space) === 'planet';
  // (D338) A simulated planet has its own rivers, and (the second calculation's, on today's land in detail) its own lakes.
  const items = SHOW_ITEMS.filter((it) => (earth || (it.key !== 'coastline' && (it.key !== 'lakes' || simLakes) && (it.key !== 'rivers' || planet || !!sim))) && (it.key !== 'terrain' || !!look)
    // (D352) The land's fine pattern from space: a simulated planet's only.
    && (it.key !== 'grain' || !!sim)
    // (D618, views-39) The signs on places with maps of their own: where some place has one.
    && (it.key !== 'ownMaps' || mapsOn(w, space.id).length > 0));
  // (D530, mapstudio-73) In the narrow panel, short row names and column heads, the long ones in hover hints.
  const narrow = useContext(InlineDialog);
  const flat = space.kind === 'plane';
  const row = (it: (typeof SHOW_ITEMS)[number]) => {
    const name = rowName(it.key, it.name, flat, narrow);
    return (
      <tr key={it.key}>
        <td title={name !== it.name ? it.name : undefined}>{name}</td>
        {/* (D439) The terrain while working is the View button's (Map or Terrain: kept on this computer, not in the map);
            in presentation and exports it is kept with the map, with its first look where it had none. */}
        <td><input type="checkbox" checked={it.key === 'terrain' ? s.flatView(space.id) === 'terrain' : shown(space, 'working', it.key)} onChange={(e) => (it.key === 'terrain' ? s.setFlatView(space.id, e.target.checked ? 'terrain' : 'map') : set('working', it.key, e.target.checked))} aria-label={`${name} while working`} title={it.key === 'terrain' ? 'Same as View › Terrain: only what you see, not saved in the map.' : undefined} data-testid={`show-working-${it.key}`} /></td>
        {it.key === 'ownMaps' ? <td className="muted" title="Only while working: the signs are never in shots or exports">–</td> :
        <td><input type="checkbox" checked={it.key === 'terrain' ? exportTerrain(space) : shown(space, 'export', it.key)} onChange={(e) => (it.key === 'terrain' ? s.execute((wd) => cmd.setExportTerrain(wd, space.id, e.target.checked)) : set('export', it.key, e.target.checked))} aria-label={`${name} in presentation and exports`} title={it.key === 'terrain' ? 'The terrain in shots, posters and exports (kept with the map)' : undefined} data-testid={`show-export-${it.key}`} /></td>}
      </tr>
    );
  };
  // (D530, mapstudio-68) In Map Studio the ground's rows first; the history's folded under "History on the map".
  // (mapstudio-121) A flat map has no conditions.
  const studio = s.pageNow() === 'map';
  const shownItems = items.filter((it) => !(flat && it.key === 'fields'));
  const ground = shownItems.filter((it) => GROUND_KEYS.includes(it.key)), history = shownItems.filter((it) => !GROUND_KEYS.includes(it.key));
  const head = <thead><tr><th /><th title="While you work: what you see here">{narrow ? 'Working' : 'While working'}</th><th title="In presentation and exports: shots, posters and files">{narrow ? 'Exports' : 'In presentation and exports'}</th></tr></thead>;
  return (
    <Wrap inPanel={inPanel} close={close}>
        {/* (dialogs-9, D552) The window's parts, one click away (Map › Terrain look… opens it at the terrain). */}
        {!inPanel && <div className="show-parts" ref={box} data-testid="show-parts">
          <button className="link" onClick={() => goTo('shown')}>What is shown</button>
          {space.kind === 'sphere' && <button className="link" onClick={() => goTo('cities')}>Cities</button>}
          {terrainSourceOf(space) && <button className="link" onClick={() => goTo('terrain')} data-testid="show-part-terrain">Terrain</button>}
        </div>}
        {!part && <HelpNote id="show"><p className="muted">On "{space.name}", while you work and in presentation and exports, each on its own: hiding something while you work keeps it in your exports.</p></HelpNote>}
        {/* (D530, mapstudio-116) The terrain's settings in a fold of their own, near the top. */}
        {part === 'terrain' && <TerrainSection spaceId={space.id} look={look} earth={terrainSourceOf(space) === 'earth'} planet={planet} />}
        {!part && terrainSourceOf(space) && <details className="show-fold" open data-testid="show-terrain-fold"><summary>Terrain</summary><TerrainSection spaceId={space.id} look={look} earth={terrainSourceOf(space) === 'earth'} planet={terrainSourceOf(space) === 'planet'} /></details>}
        {part !== 'terrain' && <>
        <div data-part="shown" />
        {studio ? <>
          <table className="show-table">{head}<tbody>{ground.map(row)}</tbody></table>
          {history.length > 0 && <details className="show-fold" data-testid="show-history-fold"><summary>History on the map</summary><table className="show-table">{head}<tbody>{history.map(row)}</tbody></table></details>}
        </> : <table className="show-table">{head}<tbody>{[...history, ...ground].map(row)}</tbody></table>}
        {/* (D530, mapstudio-35) The long notes behind a ?. */}
        <p className="muted small-note">A shot's own choices still apply{'\u00a0'}<Help label="About a shot's own choices">A shot's own choices (names, cities, people, grid lines) still apply.</Help></p>
        {(earth || simLakes) && (
          // (dialogs-135) The value at the slider's right end, as in Label style.
          <label className="range-row">Smallest lake shown
            <span className="range-line"><input type="range" min={0} max={100} step={1} value={drag ?? lakeToSlider(min)} onChange={(e) => lakes(Number(e.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit} data-testid="lake-min" /><b data-testid="lake-min-text">{min > 0 ? `${min.toLocaleString()} km² and larger` : 'every lake'}</b></span>
            <span className="muted">{counts ? `${counts.shown.toLocaleString()} of ${counts.total.toLocaleString()} lakes shown` : ''}<Help label="Lake sizes for scale">{simLakes ? `${counts ? '' : 'Lakes come with the land in detail. '}Seen from afar, only lakes large enough to make out are drawn. ` : ''}For scale: Lake Geneva is about 580 km², Lake Titicaca 8,400 km², Lake Superior 82,000 km².</Help></span>
          </label>
        )}
        {!part && space.kind === 'sphere' && <div data-part="cities"><CitiesShownSection spaceId={space.id} /></div>}
        </>}
        {!narrow && !inPanel && <div className="modal-actions close-only"><button onClick={close}>Done</button></div>}
    </Wrap>
  );
}

/** (D530) The ground's rows of the table: Map Studio shows them first, the rest folded as the history on the map. */
const GROUND_KEYS: Array<keyof ShowSet> = ['terrain', 'lakes', 'rivers', 'coastline', 'graticule', 'grain'];

/** A row's name: short in the narrow panel (mapstudio-73), a flat map's own words (mapstudio-121). */
function rowName(key: keyof ShowSet, name: string, flat: boolean, narrow: boolean): string {
  if (flat && key === 'graticule') return 'Grid lines';
  if (flat && key === 'names') return narrow ? 'District names' : 'District and owner names';
  if (key === 'grain') return narrow ? 'Fine pattern' : 'The land\'s fine pattern from space';
  if (!narrow) return key === 'fields' ? 'Conditions' : name;
  return key === 'fields' ? 'Conditions' : key === 'graticule' ? 'Grid lines' : key === 'features' ? 'Areas, lines, points' : name;
}

/** The terrain of an Earth map (D95): on or off, and how it is drawn. */
export function TerrainSection({ spaceId, look, earth, planet = false }: { spaceId: string; look: TerrainLook | null; earth: boolean; planet?: boolean }) {
  const s = useStore();
  const [drag, setDrag] = useState<number | null>(null);
  const change = (patch: Partial<TerrainLook> | null) => s.execute((wd) => cmd.setWorldTerrain(wd, spaceId, patch));
  // (Each step of the slider takes effect at once; the whole drag is saved as one step when it is let go, D483.)
  const strength = (d: number) => {
    setDrag(d);
    const v = sliderToStrength(d);
    if (look && v !== look.strength) change({ strength: v });
  };
  const commit = () => setDrag(null);
  const box = (key: 'colours' | 'relief' | 'overTerritories' | 'seaFloor' | 'detail' | 'photo' | 'climate' | 'rich', label: string, testid: string, hint?: string) => look && (
    <label className="check"><input type="checkbox" checked={!!look[key]} onChange={(e) => change({ [key]: e.target.checked })} data-testid={testid} /> {label}{hint && <Help text={hint} />}</label>
  );
  return (
    <section className="terrain-section" data-testid="terrain-section" data-part="terrain">
      {!terrainDrawable() && <p className="muted">This computer cannot draw terrain (needs WebGL2).</p>}
      <label className="check" title="The heights of the land and the depths of the sea, with the look set here, kept with this map (in shots and exports too). The table's Terrain boxes: while working the same as View › Terrain; in presentation and exports, whether it is in them."><input type="checkbox" checked={!!look} onChange={(e) => change(e.target.checked ? {} : null)} data-testid="terrain-on" /> Keep the terrain in this map's look</label>
      {!look && s.flatView(spaceId) === 'terrain' && <p className="muted" data-testid="terrain-view-note">Shown now by View › Terrain. Tick to save it in the map and set its look.</p>}
      {look && (
        <div className="terrain-options">
          {box('colours', 'Colour by height and depth', 'terrain-colours')}
          {box('relief', 'Relief shading', 'terrain-relief')}
          {/* (planets-118, D585) Where the relief's light comes from (the north-west unless chosen). */}
          {look.relief && <label className="range-row">Lit from
            <select value={look.lightFrom ?? 315} onChange={(e) => change({ lightFrom: Number(e.target.value) })} data-testid="terrain-light">
              {([[315, 'the north-west (as maps are)'], [0, 'the north'], [45, 'the north-east'], [90, 'the east'], [135, 'the south-east'], [180, 'the south'], [225, 'the south-west'], [270, 'the west']] as Array<[number, string]>).map(([d, n]) => <option key={d} value={d}>{n}</option>)}
            </select>
          </label>}
          {box('overTerritories', 'Relief over the countries too', 'terrain-over-territories')}
          {(earth || hasRealLand(s.world?.get('map_space', spaceId))) && box('rich', 'Richer relief', 'terrain-rich', 'Large shapes bolder, shadows softer.')}
          {box('seaFloor', 'Relief of the sea floor', 'terrain-sea-floor')}
          <label className="range-row">Relief strength
            <span className="range-line"><input type="range" min={strengthToSlider(STRENGTH_MIN)} max={strengthToSlider(STRENGTH_MAX)} step={1} value={drag ?? strengthToSlider(look.strength)} onChange={(e) => strength(Number(e.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit} data-testid="terrain-strength" /><b data-testid="terrain-strength-text">{Math.round((drag !== null ? sliderToStrength(drag) : look.strength) * 100)}%</b></span>
          </label>
          <label className="range-row">Colours
            <select value={look.palette} onChange={(e) => change({ palette: e.target.value as TerrainPalette })} data-testid="terrain-palette">
              {(Object.keys(PALETTES) as TerrainPalette[]).map((p) => <option key={p} value={p}>{PALETTES[p].name}</option>)}
            </select>
          </label>
          {/* (D530, mapstudio-71) A few words each, the rest in the hover hint; (dialogs-57) the data's sources are in Data sources and credits. */}
          {planet && PALETTES[look.palette].cover && box('climate', 'Colours from the climate', 'terrain-climate', 'Seasons, winds, rain, rivers, ice and biomes worked out here (a few seconds).')}
          {earth && PALETTES[look.palette].cover && !PALETTES[look.palette].own && box('photo', 'Photographs from space', 'terrain-photo', 'The Earth as photographed from space: the whole planet, and close in the photographs of the place, to about 10 m, downloaded as needed and kept on this computer. They show the land, rivers, lakes and coasts as they are today; credit them where you publish them (Help › Data sources and credits).')}
          {earth && box('detail', 'Sharper heights close in, downloaded and kept on this computer', 'terrain-detail', 'Close in, heights to about 40 m where they can be had (offline: the 10 km heights)')}
          {earth && look.detail && <button className="link pad-link" onClick={() => s.set({ dialog: 'prepare-heights', dialogBack: s.dialog === 'show' ? 'show' : null })} data-testid="terrain-prepare-link">Download ahead for offline…</button>}
        </div>
      )}
      {/* (Map Studio, D4040) A quick planet's or drawn map's land built from the real Earth. */}
      {planet && <HandLand spaceId={spaceId} />}
      {/* (D530, mapstudio-74) Prepare the Earth's heights with the terrain's settings. */}
      {earth && <button className="link pad-link" onClick={() => s.set({ dialog: 'prepare-heights' })} data-testid="terrain-prepare-link" title="Download the sharper heights of an area ahead: sharp at once, and offline">Prepare the Earth's heights…</button>}
    </section>
  );
}
