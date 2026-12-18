// What the map shows (fifth feedback round, D84): while working, and in presentation and exports, each
// chosen on its own; the smallest lake shown, so the thousands of small lakes can be left out; and the
// terrain and how it is drawn (D95).
import { DialogFrame } from '../shell/DialogFrame.tsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { SHOW_ITEMS, shown, minLakeKm2, basemapSourceOf, terrainLook, terrainSourceOf, simOf, type ShowSet } from '../../world-model/world-settings.ts';
import { lakeCount } from '../../render-engine/basemap.ts';
import { terrainDrawable } from '../../render-engine/terrain-gl.ts';
import { CitiesShownSection } from './Cities.tsx';
import { exportTerrain } from '../map-views.ts';
import { PALETTES, STRENGTH_MIN, STRENGTH_MAX, type TerrainLook, type TerrainPalette } from '../../terrain/look.ts';
import { HelpNote } from './Help.tsx';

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

export function ShowDialog() {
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
    && (it.key !== 'grain' || !!sim));
  return (
    <DialogFrame title={'What is shown'} testId="show-dialog" side onClose={close}>
        <div className="show-parts" ref={box} data-testid="show-parts">
          <button className="link" onClick={() => goTo('shown')}>What is shown</button>
          {space.kind === 'sphere' && <button className="link" onClick={() => goTo('cities')}>Cities</button>}
          {terrainSourceOf(space) && <button className="link" onClick={() => goTo('terrain')} data-testid="show-part-terrain">Terrain</button>}
        </div>
        <h3 data-part="shown">What is shown</h3>
        <HelpNote id="show"><p className="muted">On "{space.name}", while you work and in presentation and exports, each on its own: hiding something while you work keeps it in your exports.</p></HelpNote>
        <table className="show-table">
          <thead><tr><th /><th>While working</th><th>In presentation and exports</th></tr></thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.key}>
                <td>{it.name}</td>
                {/* (D439) The terrain while working is the View button's (Map or Terrain: kept on this computer, not in the map);
                    in presentation and exports it is kept with the map, with its first look where it had none. */}
                <td><input type="checkbox" checked={it.key === 'terrain' ? s.flatView(space.id) === 'terrain' : shown(space, 'working', it.key)} onChange={(e) => (it.key === 'terrain' ? s.setFlatView(space.id, e.target.checked ? 'terrain' : 'map') : set('working', it.key, e.target.checked))} aria-label={`${it.name} while working`} title={it.key === 'terrain' ? 'The same as View › Terrain or Map: what you see here, not kept in the map' : undefined} data-testid={`show-working-${it.key}`} /></td>
                <td><input type="checkbox" checked={it.key === 'terrain' ? exportTerrain(space) : shown(space, 'export', it.key)} onChange={(e) => (it.key === 'terrain' ? s.execute((wd) => cmd.setExportTerrain(wd, space.id, e.target.checked)) : set('export', it.key, e.target.checked))} aria-label={`${it.name} in presentation and exports`} data-testid={`show-export-${it.key}`} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted">A shot's own choices (names, cities, characters, grid lines) still apply to it.</p>
        {(earth || simLakes) && (
          <label className="range-row">Smallest lake shown: <b data-testid="lake-min-text">{min > 0 ? `${min.toLocaleString()} km² and larger` : 'every lake'}</b>
            <input type="range" min={0} max={100} step={1} value={drag ?? lakeToSlider(min)} onChange={(e) => lakes(Number(e.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit} data-testid="lake-min" />
            <span className="muted">{counts ? `${counts.shown.toLocaleString()} of ${counts.total.toLocaleString()} lakes shown. ` : ''}{simLakes ? `${counts ? '' : 'This planet\'s lakes come with today\'s land in detail. '}Seen from afar, only lakes large enough to make out are drawn. ` : ''}For scale: Lake Geneva is about 580 km², Lake Titicaca 8,400 km², Lake Superior 82,000 km².</span>
          </label>
        )}
        {space.kind === 'sphere' && <div data-part="cities"><CitiesShownSection spaceId={space.id} /></div>}
        {terrainSourceOf(space) && <TerrainSection spaceId={space.id} look={look} earth={terrainSourceOf(space) === 'earth'} planet={terrainSourceOf(space) === 'planet'} />}
        <div className="modal-actions close-only"><button className="primary" onClick={close}>Close</button></div>
    </DialogFrame>
  );
}

/** The terrain of an Earth map (D95): on or off, and how it is drawn. */
function TerrainSection({ spaceId, look, earth, planet = false }: { spaceId: string; look: TerrainLook | null; earth: boolean; planet?: boolean }) {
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
  const box = (key: 'colours' | 'relief' | 'overTerritories' | 'seaFloor' | 'detail' | 'photo' | 'climate' | 'rich', label: string, testid: string) => look && (
    <label className="check"><input type="checkbox" checked={!!look[key]} onChange={(e) => change({ [key]: e.target.checked })} data-testid={testid} /> {label}</label>
  );
  return (
    <section className="terrain-section" data-testid="terrain-section" data-part="terrain">
      <h3>Terrain</h3>
      {!terrainDrawable() && <p className="muted">Terrain is drawn by the graphics card, and this computer's does not offer what it needs: it cannot be shown here.</p>}
      <label className="check"><input type="checkbox" checked={!!look} onChange={(e) => change(e.target.checked ? {} : null)} data-testid="terrain-on" /> Show the terrain: the heights of the land and the depths of the sea</label>
      {!look && s.flatView(spaceId) === 'terrain' && <p className="muted" data-testid="terrain-view-note">The terrain is in view now (View › Terrain), drawn with its first look. Tick this to keep it with the map: its look can then be set here.</p>}
      {look && (
        <div className="terrain-options">
          {box('colours', 'Colour the land by height and the sea by depth', 'terrain-colours')}
          {box('relief', 'Relief shading (lit from the north-west)', 'terrain-relief')}
          {box('overTerritories', 'Relief over the countries too', 'terrain-over-territories')}
          {earth && box('rich', 'Richer relief: the large shapes bolder, softer shadows', 'terrain-rich')}
          {box('seaFloor', 'Relief of the sea floor', 'terrain-sea-floor')}
          <label className="range-row">Relief strength: <b data-testid="terrain-strength-text">{Math.round((drag !== null ? sliderToStrength(drag) : look.strength) * 100)}%</b>
            <input type="range" min={strengthToSlider(STRENGTH_MIN)} max={strengthToSlider(STRENGTH_MAX)} step={1} value={drag ?? strengthToSlider(look.strength)} onChange={(e) => strength(Number(e.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit} data-testid="terrain-strength" />
          </label>
          <label className="range-row">Colours
            <select value={look.palette} onChange={(e) => change({ palette: e.target.value as TerrainPalette })} data-testid="terrain-palette">
              {(Object.keys(PALETTES) as TerrainPalette[]).map((p) => <option key={p} value={p}>{PALETTES[p].name}</option>)}
            </select>
          </label>
          {planet && PALETTES[look.palette].cover && box('climate', 'The land\'s colours from the climate models: the simulated planets\' seasons, winds and rain, rivers, lakes, ice and biomes worked out on this planet\'s own land and sea (a few seconds; its sculpting included)', 'terrain-climate')}
          {earth && PALETTES[look.palette].cover && box('photo', 'The Earth as photographed from space: the whole planet, and close in the photographs of the place, to about 10 m, downloaded as needed (Sentinel-2 cloudless by EOX; kept on this computer)', 'terrain-photo')}
          {earth && PALETTES[look.palette].cover && look.photo && <p className="muted">The photographs show the land, rivers, lakes and coasts as they are today (no rivers or coastline are drawn over them); land the sea has taken or left at another sea level, and sculpted land, keep the colours of their cover. Offline, close in: the picture of the whole planet. Credit the photographs where you publish them: see Data sources and credits.</p>}
          {earth && box('detail', 'Finer heights close in, downloaded as needed (Terrain Tiles on AWS Open Data; kept on this computer)', 'terrain-detail')}
          {earth && look.detail && <button className="link pad-link" onClick={() => s.set({ dialog: 'prepare-heights' })} data-testid="terrain-prepare-link">Prepare them ahead (sharp at once, and offline)…</button>}
          {earth && <p className="muted">Earth's heights and depths, about 10 km apart (Mapzen terrain tiles; Greenland and Antarctica from the Copernicus DEM){look.detail ? ', and close in finer ones, to about 40 m, where they can be had (offline: the 10 km heights)' : ''}: see Data sources and credits.</p>}
        </div>
      )}
    </section>
  );
}
