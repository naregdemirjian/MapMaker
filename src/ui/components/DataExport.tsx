// The data export dialog (Stage 4): the map at a date as GeoJSON, the record as CSV.
import { lastChoices, keepChoices } from './AddCountries.tsx';
import { useState } from 'react';
import { useStore } from '../store.ts';
import { Api } from '../api.ts';
import { mapGeoJSON, eventsCSV, entitiesCSV, relationsCSV, featuresCSV, isoDate, type RealCoords } from '../../domain/data-export.ts';
import { type Instant } from '../../core-time/index.ts';
import { DateField, fmt } from '../inputs.tsx';
import { calendarOfSpace } from '../../world-model/world-settings.ts';
import { flatOf, radiusOf } from '../../domain/flat.ts';
import { planXform, viewBox } from '../../render-engine/flat-draw.ts';
import { shownMapView } from './MapView.tsx';
import { flatGltf, UNKNOWN_HEIGHT } from '../../domain/flat-3d.ts';
import { flatOsm } from '../../domain/flat-osm.ts';
import { flatLayers } from '../../domain/flat-gpkg.ts';
import { realPlace, lonLatText } from '../../domain/map-place.ts';
import { useEscapeCloses } from '../shell/DialogFrame.tsx';
import { Icon } from './Icon.tsx';

/** (D643) x, y pairs of plan metres as longitude, latitude pairs. */
const lonLatGeom = (g: number[], toLonLat: (x: number, y: number) => [number, number]): number[] => { const out: number[] = []; for (let i = 0; i + 1 < g.length; i += 2) { const [lo, la] = toLonLat(g[i], g[i + 1]); out.push(Math.round(lo * 1e8) / 1e8, Math.round(la * 1e8) / 1e8); } return out; };
const fmtKm = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(m >= 10000 ? 0 : 1)} km` : `${Math.round(m)} m`);

/** Export the map at a date as GeoJSON, and the record as CSV, into the project's exports folder. */
export function DataExportDialog() {
  const s = useStore();
  const w = s.world!, e = s.engine!;
  const [t, setT] = useState<Instant>(s.time);
  // (dialogs-17, D552) The ticks of the last export are offered again.
  const [which, setWhichNow] = useState(() => ({ map: true, events: true, entities: true, relations: true, features: true, gltf: false, osm: false, gpkg: false, part: false, real: true, ...lastChoices<Record<string, boolean>>('data-export') }));
  const setWhich = (v: typeof which) => { setWhichNow(v); keepChoices('data-export', v); };
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ dir: string; files: string[] } | null>(null);
  const space = w.get('map_space', s.spaceId), flat = !!flatOf(space);
  // (D643) A flat map placed on a planet map (through any flat maps between): its GIS files at the real place there.
  const placedReal = flat ? realPlace(w, space, e, t) : null;
  const real: RealCoords | null = placedReal && which.real ? { planet: placedReal.planet.name, toLonLat: placedReal.toLonLat, centre: placedReal.centre, turn: placedReal.turn } : null;
  const close = () => s.set({ dialog: null });
  const run = async () => {
    setBusy(true);
    try {
      const files: Array<{ name: string; text: string }> = [];
      const safe = (x: string) => x.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_') || 'map';
      if (which.map) files.push({ name: `${safe(space?.name ?? 'map')}_${isoDate(t).replace(/:/g, '-')}.geojson`, text: JSON.stringify(mapGeoJSON(w, e, s.spaceId, t, real)) });
      if (which.events) files.push({ name: 'events.csv', text: eventsCSV(w) });
      if (which.entities) files.push({ name: 'countries_and_others.csv', text: entitiesCSV(w, e) });
      if (which.relations) files.push({ name: 'relationships.csv', text: relationsCSV(w, e) });
      if (which.features) files.push({ name: 'areas_lines_points.csv', text: featuresCSV(w, e) });
      // (A flat map, D425: as a 3D file and as an OpenStreetMap file, what stands in the date's year.)
      let said = '';
      let gpkg: { name: string; layers: unknown[]; srs?: number } | undefined;
      if (flat && space && (which.gltf || which.osm || which.gpkg)) {
        // (D430) Only the part of the map in view, if asked: a great city is too much for one file.
        const shown = which.part ? shownMapView()?.view : null;
        const part = shown ? viewBox(planXform(shown, radiusOf(space)), shown) : null;
        const year = calendarOfSpace(space).toCivil(t).year, stem = `${safe(space.name)}_${year}${part ? '_part' : ''}`;
        // (D427) A GeoPackage for QGIS: its layers are made here, the file by the service.
        if (which.gpkg) {
          const g = flatLayers(w, s.spaceId, year, part);
          gpkg = real
            ? { name: `${stem}.gpkg`, layers: g.layers.map((l) => ({ ...l, rows: l.rows.map((r) => ({ ...r, geom: lonLatGeom(r.geom, real.toLonLat) })) })), srs: 4326 }
            : { name: `${stem}.gpkg`, layers: g.layers };
          said = `GeoPackage: ${g.layers.length} layer${g.layers.length === 1 ? '' : 's'} (${g.layers.slice(0, 6).map((l) => l.name).join(', ')}${g.layers.length > 6 ? '…' : ''}), ${g.things.toLocaleString('en')} thing${g.things === 1 ? '' : 's'}${g.contours ? `, ${g.contours.toLocaleString('en')} contour lines` : ''}.`;
        }
        if (which.gltf) {
          const g = flatGltf(w, s.spaceId, year, part);
          files.push({ name: `${stem}.gltf`, text: g.text });
          said = `${said ? `${said} ` : ''}3D: ${g.buildings.toLocaleString('en')} building${g.buildings === 1 ? '' : 's'}, ${g.lines.toLocaleString('en')} line${g.lines === 1 ? '' : 's'}, ${g.triangles.toLocaleString('en')} triangles, under ${g.names.length} names.${g.unknown ? ` ${g.unknown.toLocaleString('en')} building${g.unknown === 1 ? ' has' : 's have'} no height: written ${UNKNOWN_HEIGHT} m high (Skyline gives heights).` : ''}`;
        }
        if (which.osm) {
          const g = flatOsm(w, s.spaceId, year, part, real?.toLonLat ?? null);
          files.push({ name: `${stem}.osm`, text: g.text });
          said = `${said ? `${said} ` : ''}OpenStreetMap: ${g.ways.toLocaleString('en')} thing${g.ways === 1 ? '' : 's'}.`;
        }
        if (part) said = `${said} Only the part in view: ${fmtKm(part[2] - part[0])} by ${fmtKm(part[3] - part[1])}.`;
      }
      setNote(said);
      if (!files.length && !gpkg) { s.toast('Choose something to export.', 'refusal'); return; }
      const r = await Api.exportData(s.projectId!, 'data', files, gpkg);
      setDone(r);
    } catch (err) {
      s.toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const box = (k: keyof typeof which, label: string, hint: string) => (
    <label className="check" title={hint}><input type="checkbox" checked={which[k]} onChange={(ev) => setWhich({ ...which, [k]: ev.target.checked })} data-testid={`data-${k}`} /> {label}<span className="muted small-note check-why">{hint}</span></label>
  );
  useEscapeCloses(close);
  return (
    <div className="modal-back" onPointerDown={(ev) => ev.target === ev.currentTarget && close()}>
      <div className="modal" role="dialog" aria-label="Export data" data-testid="data-export-dialog">
        <div className="modal-head"><h2>Export data</h2><button className="close icon-only" onClick={close} aria-label="Close"><Icon name="close" /></button></div>
        {/* (shell-109) The files named, with what they hold. */}
        <p className="muted">Files other programs open: the map as GeoJSON (for QGIS, ArcGIS and other map programs), and the events, countries and relationships as tables (CSV, for spreadsheets). The project itself stays the authoritative copy.</p>
        {box('map', `The map “${space?.name ?? ''}” on the date below (GeoJSON)`, 'Territories by owner, areas, lines, points, cities and characters at that date.')}
        <label className="indent">Date<DateField value={t} onChange={(v) => v && setT(v)} testId="data-date" /></label>
        {box('events', 'Events (CSV)', 'Name, type, start, end, groups, alternatives, description')}
        {box('entities', 'Countries, factions, characters and cities (CSV)', 'With their other names over time and notes')}
        {box('relations', 'Relationships (CSV)', 'One row for each period a relationship holds')}
        {box('features', 'Areas, lines and points over time (CSV)', 'One row for each dated shape or ending; the shapes themselves are in the GeoJSON')}
        {flat && box('gltf', '3D model (glTF)', 'The map in the date\'s year, for Blender, Houdini, Unreal and Unity; in metres.')}
        {flat && box('osm', 'This flat map as an OpenStreetMap file (.osm), as it stands in the date\'s year', 'The map in the date\'s year, for Blender\'s Blosm and Houdini\'s Labs; true to size.')}
        {flat && box('gpkg', 'GeoPackage for QGIS (.gpkg)', 'The map in the date\'s year as QGIS layers, one per kind, heights as columns.')}
        {flat && (which.gltf || which.osm || which.gpkg) && box('part', 'Only the part of the map in view', 'For a big city: zoom in to the part you need, then export.')}
        {placedReal && box('real', `At its real place on ${placedReal.planet.name} (${lonLatText(placedReal.centre[0], placedReal.centre[1], 4)})`, `The map, the GeoPackage and the OpenStreetMap file in longitude and latitude where this map sits on ${placedReal.planet.name}, turned as it is there; untick for plan metres round the map's middle. The 3D model stays in metres.`)}
        {done && <div className="ok-box" data-testid="data-export-result">Wrote {done.files.length} file{done.files.length === 1 ? '' : 's'}.{note && <><br /><span data-testid="data-export-note">{note}</span></>}<br /><span className="path">{done.dir}</span><br /><button onClick={() => Api.showFolder(s.projectId!, 'exports', done.dir)}>Show folder</button></div>}
        {/* (dialogs-52, dialogs-80, D552) How the files write dates, in plain words, above the buttons. */}
        <p className="muted small-note" data-testid="data-export-dates">The files write dates the usual way, year-month-day: {fmt(t)} is written {isoDate(t)}{/^-|^0000/.test(isoDate(t)) ? ' (years before Christ count back from 0, which is 1 BCE)' : ''}.</p>
        <div className="modal-actions"><button onClick={close}>Close</button><button className="primary" disabled={busy} onClick={run} data-testid="data-export-run">{busy ? 'Exporting…' : 'Export'}</button></div>
      </div>
    </div>
  );
}
