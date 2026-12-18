// Routes, places and regions in Stars mode: the options of their tools above the map, their panels
// on the right, and the dialog that joins many stars with routes at once.
import { useEffect, useMemo, useState } from 'react';
import { useStore, store } from '../store.ts';
import { useEscapeCloses, keyWords } from '../keys.ts';
import { NumberField, DateField } from './StarPanels.tsx';
import { TextField, useFocusRequest } from './StarInspector.tsx';
import { starMapSettings } from '../../world-model/star-map.ts';
import type { Star } from '../../world-model/stars.ts';
import {
  routeScene, routeTypesOf, routeTypeName, routeTitle, stopPoints, legDistances, routeLength, travelYears, yearsText, withinRange,
  regionOutline, outlineArea, insideOutline, networkPairs, pairOf, ROUTE_PATHS, PLACE_KINDS, PLACE_SYMBOLS, REGION_KINDS, DAYS_PER_YEAR,
  type Route, type Place, type Region, type RouteStop, type NetworkHow, type PlaceKind, type RegionKind, type RoutePath,
} from '../../world-model/routes.ts';
import { shownStars } from '../../render-engine/stars.ts';
import { finishRoute, finishRegion, wrapRegion } from './tools.ts';
import * as cmd from '../../domain/commands.ts';

/** A small sign for each kind of place and region, for lists and headings. */
export const PLACE_ICONS: Record<PlaceKind, string> = { station: '■', battle: '✸', fleet: '▲', anomaly: '@', marker: '◆', text: 'T', range: '◯' };
export const REGION_ICONS: Record<RegionKind, string> = { nebula: '☁', hazard: '⚠', rift: '◐', zone: '▭' };

export function useThings() {
  const s = useStore();
  return routeScene(s.world!, s.spaceId);
}

export function useRouteTypes() {
  const s = useStore();
  return routeTypesOf(starMapSettings(s.world!.get('map_space', s.spaceId))?.routeTypes ?? []);
}

/** What a place is called in a list: its name, its words, or what it is. */
export function placeTitle(p: Place): string {
  if (p.kind === 'text') { const t = p.text.trim(); return t.length > 40 ? `${t.slice(0, 40)}…` : t || 'Text'; }
  return p.name.trim() || `Unnamed ${PLACE_KINDS.find((k) => k[0] === p.kind)?.[1].toLowerCase() ?? 'place'}`;
}

export function regionTitle(r: Region): string {
  return r.name.trim() || `Unnamed ${REGION_KINDS.find((k) => k[0] === r.kind)?.[1].toLowerCase() ?? 'region'}`;
}

function stopName(stop: RouteStop, byId: Map<string, Star>): string {
  return 'star' in stop ? byId.get(stop.star)?.name ?? 'a star' : `Open space (${stop.x.toFixed(1)}, ${stop.y.toFixed(1)})`;
}

/** A new kind of route, named in a box that opens in place. */
function NewKind({ onMade, testId }: { onMade?: (id: string) => void; testId: string }) {
  const s = useStore();
  const [open, setOpen] = useState(false);
  if (!open) return <button className="small" onClick={() => setOpen(true)} title="Make a kind of route of this map's own: a smuggling run, a pilgrim road. It gets its own look in Style mode." data-testid={testId}>+ New kind</button>;
  return (
    <TextField value="" placeholder="Name of the new kind" focusKey={1} testId={`${testId}-name`} onCommit={(name) => {
      setOpen(false);
      const id = s.execute((w) => cmd.addRouteType(w, s.spaceId, name));
      if (id) onMade?.(id);
    }} />
  );
}

// ---------------------------------------------------------------- options above the map

export function RouteOptions() {
  const s = useStore();
  const scene = s.scene;
  const types = useRouteTypes();
  const draft = s.routeDraft;
  const type = types.find((t) => t.id === s.newRoute.type) ?? types[0];
  const pathName = (p: RoutePath) => ROUTE_PATHS.find((x) => x[0] === p)?.[1] ?? p;
  const length = draft.length > 1 ? routeLength(stopPoints({ stops: draft }, scene.byId)) : 0;
  return (
    <>
      <label className="inline" title="What sort of route it is. Each kind has its own look, set in Style mode.">Kind
        <select value={type.id} onChange={(e) => s.set({ newRoute: { ...s.newRoute, type: e.target.value } })} data-testid="route-type">
          {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </label>
      <NewKind testId="route-new-kind" onMade={(id) => store.set({ newRoute: { ...store.newRoute, type: id } })} />
      <label className="inline" title={ROUTE_PATHS.map((p) => `${p[1]}: ${p[2]}`).join('\n')}>Travels
        <select value={s.newRoute.path} onChange={(e) => s.set({ newRoute: { ...s.newRoute, path: e.target.value as RoutePath | 'auto' } })} data-testid="route-path">
          <option value="auto">As a {type.name.toLowerCase()} does ({pathName(type.path).toLowerCase()})</option>
          {ROUTE_PATHS.map((p) => <option key={p[0]} value={p[0]}>{p[1]}</option>)}
        </select>
      </label>
      {draft.length > 0
        ? <span data-testid="route-draft">
          {draft.length} {draft.length === 1 ? 'stop' : 'stops'}{length > 0 ? `, ${length.toFixed(1)} light-years` : ''}: from <b>{stopName(draft[0], scene.byId)}</b>
          {' '}<button className="small" disabled={draft.length < 2} onClick={() => finishRoute()} title="Lay the route (Enter, or double-click the last stop)" data-testid="route-finish">Finish <span className="kbd">Enter</span></button>
          {' '}<button className="small" onClick={() => s.set({ routeDraft: [] })} title="Let it go (Esc)" data-testid="route-cancel">Cancel <span className="kbd">Esc</span></button>
        </span>
        : <span className="muted">Click the first stop.</span>}
    </>
  );
}

export function PlaceOptions() {
  const s = useStore();
  const p = s.newPlace;
  return (
    <>
      <label className="inline">Put down:
        <select value={p.kind} onChange={(e) => s.set({ newPlace: { ...p, kind: e.target.value as typeof p.kind } })} data-testid="place-kind">
          {PLACE_KINDS.filter((k) => k[0] !== 'text').map((k) => <option key={k[0]} value={k[0]}>{k[1]}</option>)}
        </select>
      </label>
      {p.kind === 'marker' && (
        <label className="inline">Symbol
          <select value={p.symbol} onChange={(e) => s.set({ newPlace: { ...p, symbol: e.target.value } })} data-testid="place-symbol">
            {PLACE_SYMBOLS.map((x) => <option key={x[0]} value={x[0]}>{x[1]}</option>)}
          </select>
        </label>
      )}
      {p.kind === 'range' && <>
        <label className="inline" title="How far the ring reaches from its star: how far a ship can go, how far a signal carries">Reach
          <NumberField value={p.radius} min={0.1} max={500} step={1} onCommit={(n) => s.set({ newPlace: { ...p, radius: n } })} testId="place-radius-new" /> ly
        </label>
        <span className="muted">A range ring sits at a star: click the star.</span>
      </>}
      {p.kind !== 'range' && <span className="muted">Click a star to put it there, or an empty place for open space.</span>}
    </>
  );
}

export function RegionOptions() {
  const s = useStore();
  const r = s.newRegion;
  const set = (patch: Partial<typeof r>) => s.set({ newRegion: { ...r, ...patch }, regionDraft: [], regionStars: [] });
  return (
    <>
      <label className="inline">Kind
        <select value={r.kind} onChange={(e) => s.set({ newRegion: { ...r, kind: e.target.value as RegionKind } })} title={REGION_KINDS.find((k) => k[0] === r.kind)?.[2]} data-testid="region-kind">
          {REGION_KINDS.map((k) => <option key={k[0]} value={k[0]} title={k[2]}>{k[1]}</option>)}
        </select>
      </label>
      <span className="seg">
        <button className={r.how === 'draw' ? 'on' : ''} onClick={() => set({ how: 'draw' })} title="Click point after point round it" data-testid="region-draw">Draw round it</button>
        <button className={r.how === 'wrap' ? 'on' : ''} onClick={() => set({ how: 'wrap' })} title="Click the stars it holds; it wraps round them, and follows them if they move" data-testid="region-wrap">Wrap round stars</button>
      </span>
      {r.how === 'wrap' && (
        <label className="inline" title="How far the region reaches beyond its outermost stars">Margin
          <NumberField value={r.margin} min={0.5} max={100} step={0.5} onCommit={(n) => s.set({ newRegion: { ...r, margin: n } })} testId="region-margin" /> ly
        </label>
      )}
      {r.how === 'draw' && (s.regionDraft.length > 0
        ? <span data-testid="region-draft">{s.regionDraft.length} {s.regionDraft.length === 1 ? 'point' : 'points'}{' '}
          <button className="small" disabled={s.regionDraft.length < 3} onClick={() => finishRegion()} data-testid="region-finish">Finish</button>{' '}
          <button className="small" onClick={() => s.set({ regionDraft: [] })} data-testid="region-cancel">Cancel</button></span>
        : <span className="muted">Click the first point of its edge.</span>)}
      {r.how === 'wrap' && (s.regionStars.length > 0
        ? <span data-testid="region-draft">{s.regionStars.length} {s.regionStars.length === 1 ? 'star' : 'stars'} chosen{' '}
          <button className="small" onClick={() => finishRegion()} data-testid="region-finish">Finish</button>{' '}
          <button className="small" onClick={() => s.set({ regionStars: [] })} data-testid="region-cancel">Cancel</button></span>
        : s.starIds.length > 0
          ? <button className="small" onClick={() => wrapRegion(s.starIds)} data-testid="region-wrap-selected">Wrap round the {s.starIds.length} selected {s.starIds.length === 1 ? 'star' : 'stars'}</button>
          : <span className="muted">Click the stars it should hold.</span>)}
    </>
  );
}

// ---------------------------------------------------------------- panels on the right

/** A notes box that saves when you leave it. */
function Notes({ value, onCommit, testId }: { value: string; onCommit: (v: string) => void; testId: string }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return <label>Notes<textarea rows={3} value={text} placeholder="Anything worth remembering." onChange={(e) => setText(e.target.value)} onBlur={() => text !== value && onCommit(text)} data-testid={testId} data-keep="" /></label>;
}

/** Open to Style mode with this one thing selected. */
function styleIt(sel: { kind: 'route' | 'place' | 'region'; id: string }) {
  store.setStarMode('style');
  store.set({ selection: sel });
}

export function RoutePanel({ route }: { route: Route }) {
  const s = useStore();
  const scene = s.scene;
  const types = useRouteTypes();
  const focusKey = useFocusRequest();
  const up = (patch: cmd.RoutePatch) => s.execute((w) => cmd.updateRoute(w, route.id, patch));
  const pts = stopPoints(route, scene.byId);
  const legs = legDistances(pts);
  const length = routeLength(pts);
  const years = travelYears(route, length);
  const kind = routeTypeName(types, route.type);
  const setStops = (stops: RouteStop[]) => up({ stops });
  const moveStop = (i: number, d: number) => { const st = [...route.stops]; [st[i], st[i + d]] = [st[i + d], st[i]]; setStops(st); };
  const startTravel = () => {
    const days = Math.max(30, Math.round((years ?? 1) * DAYS_PER_YEAR));
    up({ travel: { who: '', from: s.time, to: { day: s.time.day + days, ms: s.time.ms } } });
  };
  // Moving one end past the other carries the other end along, keeping the journey's length,
  // so typing a later departure never meets a refusal.
  const later = (a: { day: number; ms: number }, b: { day: number; ms: number }) => a.day > b.day || (a.day === b.day && a.ms > b.ms);
  const moveDeparture = (from: { day: number; ms: number }) => {
    const t = route.travel!;
    const to = later(t.to, from) ? t.to : { day: from.day + Math.max(1, t.to.day - t.from.day), ms: from.ms };
    up({ travel: { ...t, from, to } });
  };
  const moveArrival = (to: { day: number; ms: number }) => {
    const t = route.travel!;
    const from = later(to, t.from) ? t.from : { day: to.day - Math.max(1, t.to.day - t.from.day), ms: to.ms };
    up({ travel: { ...t, from, to } });
  };
  return (
    <div className="panel" data-testid="route-panel">
      <h3><span className="icon">⌒</span> {routeTitle(route, scene.byId)}</h3>
      <label>Name<TextField key={route.id} value={route.name} allowEmpty placeholder="No name: called after its ends" onCommit={(name) => up({ name })} testId="route-name" focusKey={focusKey} /></label>
      <div className="two">
        <label>Kind<select value={route.type} onChange={(e) => up({ type: e.target.value })} data-testid="route-panel-type">{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <label title={ROUTE_PATHS.map((p) => `${p[1]}: ${p[2]}`).join('\n')}>Travels<select value={route.path} onChange={(e) => up({ path: e.target.value as RoutePath })} data-testid="route-panel-path">{ROUTE_PATHS.map((p) => <option key={p[0]} value={p[0]}>{p[1]}</option>)}</select></label>
      </div>
      <div className="stat column" data-testid="route-facts">
        <div><b>{length.toFixed(1)} light-years</b> through {route.stops.length} stops{route.path === 'jump' ? '; each jump crosses its distance at once' : ''}</div>
        {years !== null && <div>{yearsText(years)} to travel{route.speed > 0 ? ` at ${route.speed} light-years a year` : ''}</div>}
      </div>
      <h4>Stops</h4>
      <div className="list" data-testid="route-stops">
        {route.stops.map((st, i) => (
          <div key={i} className="row nowrap" data-testid="route-stop">
            <span className="grow ellipsis" onClick={() => 'star' in st && scene.byId.get(st.star) && s.centreOn(scene.byId.get(st.star)!)} title="Click to bring it to the middle of the map">{i + 1}. {stopName(st, scene.byId)}</span>
            {i > 0 && <span className="muted">{legs[i - 1].toFixed(1)} ly</span>}
            <button className="small stop-move" disabled={i === 0} title="Earlier" onClick={() => moveStop(i, -1)}>↑</button>
            <button className="small stop-move" disabled={i === route.stops.length - 1} title="Later" onClick={() => moveStop(i, 1)}>↓</button>
            <button className="small stop-move" disabled={route.stops.length <= 2} title="Take this stop out" onClick={() => setStops(route.stops.filter((_, j) => j !== i))} data-testid="route-stop-remove">×</button>
          </div>
        ))}
      </div>
      <div className="buttons"><button className="small" onClick={() => setStops([...route.stops].reverse())} data-testid="route-reverse">Reverse its direction</button></div>
      <h4>When it is there</h4>
      <div className="two">
        <label title="Before this date it is not on the map. Empty: always there.">Opens<DateField value={route.opens} allowEmpty placeholder="Always" onChange={(t) => up({ opens: t })} testId="route-opens" /></label>
        <label title="From this date it is gone. Empty: never closes.">Closes<DateField value={route.closes} allowEmpty placeholder="Never" onChange={(t) => up({ closes: t })} testId="route-closes" /></label>
      </div>
      <h4>Travelling along it</h4>
      <label title="How fast ships go along it, in light-years a year. With a speed, its travel time is written on it when its kind labels routes with time.">Speed (light-years a year)
        <NumberField value={route.speed} min={0} max={1e6} step={0.5} onCommit={(n) => up({ speed: n })} testId="route-speed" />
      </label>
      <label className="check" title="Something moves along the route between two dates: a fleet, a ship, an expedition. The line draws itself on behind it.">
        <input type="checkbox" checked={!!route.travel} onChange={(e) => (e.target.checked ? startTravel() : up({ travel: null }))} data-testid="route-traveller" /> A traveller moves along it
      </label>
      {route.travel && <>
        <label>Who or what<TextField value={route.travel.who} allowEmpty placeholder="e.g. The First Fleet" onCommit={(who) => up({ travel: { ...route.travel!, who } })} testId="route-traveller-name" /></label>
        <div className="two">
          <label>Sets off<DateField value={route.travel.from} onChange={(t) => t && moveDeparture(t)} testId="route-depart" /></label>
          <label>Arrives<DateField value={route.travel.to} onChange={(t) => t && moveArrival(t)} testId="route-arrive" /></label>
        </div>
        <p className="muted small">Between these dates it moves from the first stop to the last. Its marker, and how the line draws on, are set in Style mode under Routes.</p>
      </>}
      <label className="check"><input type="checkbox" checked={route.visible} onChange={(e) => up({ visible: e.target.checked })} data-testid="route-visible" /> Show it on the map</label>
      <Notes value={route.notes} onCommit={(notes) => up({ notes })} testId="route-notes" />
      <div className="buttons">
        <button onClick={() => styleIt({ kind: 'route', id: route.id })} title="Give this one route a look of its own" data-testid="route-style">Style this route</button>
        <button onClick={() => { store.setStarMode('style'); store.set({ selection: null, styleCat: 'routes', styleRouteKind: route.type }); }} title={`Change how every ${kind.toLowerCase()} looks`} data-testid="route-style-kind">Style every {kind.toLowerCase()}</button>
      </div>
      <button className="danger" onClick={() => s.execute((w) => cmd.deleteRoutes(w, [route.id]))} data-testid="route-delete">Delete this route</button>
    </div>
  );
}

export function PlacePanel({ place }: { place: Place }) {
  const s = useStore();
  const scene = s.scene;
  const focusKey = useFocusRequest();
  const up = (patch: cmd.PlacePatch) => s.execute((w) => cmd.updatePlace(w, place.id, patch));
  const star = place.starId ? scene.byId.get(place.starId) : undefined;
  const [bend, setBend] = useState<number | null>(null);
  const [text, setText] = useState(place.text);
  useEffect(() => setText(place.text), [place.id, place.text]);
  const isText = place.kind === 'text';
  const kindName = PLACE_KINDS.find((k) => k[0] === place.kind)?.[1] ?? 'Place';
  const reach = place.kind === 'range' && star ? withinRange(star, place.radius, scene.stars.filter((x) => x.visibility !== 2), star.id).length : 0;
  // (Each step of the curve takes effect at once; the whole drag is saved as one step when it is let go, D483.)
  const curve = (b: number) => { setBend(b); if (b !== place.bend) up({ bend: b }); };
  const saveBend = () => setBend(null);
  return (
    <div className="panel" data-testid="place-panel">
      <h3><span className="icon">{PLACE_ICONS[place.kind]}</span> {placeTitle(place)}</h3>
      {isText
        ? <label>Words<textarea key={place.id} rows={3} value={text} autoFocus={!!focusKey} onFocus={(e) => focusKey && e.currentTarget.select()} onChange={(e) => setText(e.target.value)} onBlur={() => text.trim() && text !== place.text ? up({ text }) : setText(place.text)} data-testid="place-text" /></label>
        : <label>Name<TextField key={place.id} value={place.name} allowEmpty placeholder={`No name: an unnamed ${kindName.toLowerCase()}`} onCommit={(name) => up({ name })} testId="place-name" focusKey={focusKey} /></label>}
      {!isText && (
        <div className="two">
          <label>What it is<select value={place.kind} onChange={(e) => up({ kind: e.target.value as PlaceKind })} data-testid="place-panel-kind">
            {PLACE_KINDS.filter((k) => k[0] !== 'text' && (k[0] !== 'range' || star)).map((k) => <option key={k[0]} value={k[0]}>{k[1]}</option>)}
          </select></label>
          {place.kind === 'marker'
            ? <label>Symbol<select value={place.symbol || 'diamond'} onChange={(e) => up({ symbol: e.target.value })} data-testid="place-panel-symbol">{PLACE_SYMBOLS.map((x) => <option key={x[0]} value={x[0]}>{x[1]}</option>)}</select></label>
            : place.kind === 'range'
              ? <label title="How far the ring reaches from its star">Reach (light-years)<NumberField value={place.radius} min={0.1} max={500} step={1} onCommit={(n) => up({ radius: n })} testId="place-radius" /></label>
              : <span />}
        </div>
      )}
      {place.kind === 'range' && star && <div className="stat" data-testid="place-reach">{reach} {reach === 1 ? 'star is' : 'stars are'} really within {place.radius} light-years of {star.name}.</div>}
      <div className="two">
        <label title="1 is the normal size">Size<NumberField value={place.size} min={0.3} max={6} step={0.1} onCommit={(n) => up({ size: n })} testId="place-size" /></label>
        {isText && <label title="Turned clockwise, in degrees">Turn (degrees)<NumberField value={place.angle} min={-180} max={180} step={5} onCommit={(n) => up({ angle: n })} testId="place-angle" /></label>}
      </div>
      {isText && (
        <label className="slider" title="Bend the words along a curve, up or down">
          <span>Curve</span>
          <input type="range" min={-1} max={1} step={0.05} value={bend ?? place.bend} onChange={(e) => curve(Number(e.target.value))} onPointerUp={saveBend} onKeyUp={saveBend} onBlur={saveBend} data-testid="place-bend" />
          <span>{(bend ?? place.bend) === 0 ? 'Straight' : (bend ?? place.bend) > 0 ? 'Arched' : 'Sagging'}</span>
        </label>
      )}
      <h4>Where</h4>
      {star
        ? <div data-testid="place-where">At <b>{star.name}</b>{place.kind !== 'range' && <> · <button className="link" onClick={() => up({ starId: '' })} title="Leave it where it is, in open space, no longer tied to the star" data-testid="place-loose">set it loose</button></>}</div>
        : <div className="two">
          <label title="Across the map: right is positive">Across (ly)<NumberField value={place.x} step={0.5} onCommit={(n) => up({ x: n })} testId="place-x" /></label>
          <label title="Up the map: up is positive">Up (ly)<NumberField value={place.y} step={0.5} onCommit={(n) => up({ y: n })} testId="place-y" /></label>
        </div>}
      <p className="muted small">Drag it with the Move tool (M); drop it on a star to put it there.</p>
      <h4>When it is there</h4>
      <div className="two">
        <label title={place.kind === 'battle' ? 'The day of the battle: it is on the map from then, with its year beside its name' : 'Before this date it is not on the map. Empty: always there.'}>{place.kind === 'battle' ? 'Fought on' : 'Appears'}<DateField value={place.opens} allowEmpty placeholder="Always" onChange={(t) => up({ opens: t })} testId="place-opens" /></label>
        <label title="From this date it is gone. Empty: never.">Vanishes<DateField value={place.closes} allowEmpty placeholder="Never" onChange={(t) => up({ closes: t })} testId="place-closes" /></label>
      </div>
      <label className="check"><input type="checkbox" checked={place.visible} onChange={(e) => up({ visible: e.target.checked })} data-testid="place-visible" /> Show it on the map</label>
      <Notes value={place.notes} onCommit={(notes) => up({ notes })} testId="place-notes" />
      <div className="buttons"><button onClick={() => styleIt({ kind: 'place', id: place.id })} data-testid="place-style">Style this {isText ? 'text' : kindName.toLowerCase()}</button></div>
      <button className="danger" onClick={() => s.execute((w) => cmd.deletePlaces(w, [place.id]))} data-testid="place-delete">Delete this {isText ? 'text' : kindName.toLowerCase()}</button>
    </div>
  );
}

export function RegionPanel({ region }: { region: Region }) {
  const s = useStore();
  const scene = s.scene;
  const focusKey = useFocusRequest();
  const up = (patch: cmd.RegionPatch) => s.execute((w) => cmd.updateRegion(w, region.id, patch));
  const ring = regionOutline(region, scene.byId);
  const inside = ring.length > 2 ? scene.stars.filter((x) => x.visibility !== 2 && insideOutline(x.x, x.y, ring)).length : 0;
  const kindName = REGION_KINDS.find((k) => k[0] === region.kind)?.[1] ?? 'Region';
  const members = (region.stars ?? []).map((id) => scene.byId.get(id)).filter((x): x is Star => !!x);
  return (
    <div className="panel" data-testid="region-panel">
      <h3><span className="icon">{REGION_ICONS[region.kind]}</span> {regionTitle(region)}</h3>
      <label>Name<TextField key={region.id} value={region.name} allowEmpty placeholder={`No name: an unnamed ${kindName.toLowerCase()}`} onCommit={(name) => up({ name })} testId="region-name" focusKey={focusKey} /></label>
      <label>What it is<select value={region.kind} onChange={(e) => up({ kind: e.target.value as RegionKind })} data-testid="region-panel-kind">
        {REGION_KINDS.map((k) => <option key={k[0]} value={k[0]} title={k[2]}>{k[1]}: {k[2].toLowerCase()}</option>)}
      </select></label>
      <div className="stat column" data-testid="region-facts">
        <div>{region.stars ? `Wrapped round ${members.length} ${members.length === 1 ? 'star' : 'stars'}` : `Drawn by hand, ${region.points?.length ?? 0} points round its edge`}</div>
        <div>About {Math.round(outlineArea(ring)).toLocaleString()} square light-years on the map · {inside} {inside === 1 ? 'star' : 'stars'} inside</div>
      </div>
      {region.stars && <>
        <label title="How far the region reaches beyond its outermost stars">Margin (light-years)<NumberField value={region.margin} min={0.5} max={100} step={0.5} onCommit={(n) => up({ margin: n })} testId="region-panel-margin" /></label>
        <div className="buttons">
          {/* (D507, starmap-9) Choosing stars on the map let go of the region, so "Add the selected stars" could never be
              pressed: now the region takes stars while this is on, each click on a star adding it or taking it out. */}
          <button className={`small ${s.regionAdding === region.id ? 'on' : ''}`} onClick={() => s.set({ regionAdding: s.regionAdding === region.id ? null : region.id })} title="While on, click stars on the map: each is added to the region, or taken out if it is in it. Esc or a click here again ends it." data-testid="region-add-selected">{s.regionAdding === region.id ? 'Done adding stars' : 'Add stars by clicking them…'}</button>
        </div>
        {s.regionAdding === region.id && <p className="muted" data-testid="region-adding-hint">Click stars on the map to add them to the region or take them out.</p>}
        <div className="list">
          {members.slice(0, 100).map((x) => (
            <div key={x.id} className="row" data-testid="region-member">{x.name}
              <button className="small hover-x" disabled={members.length <= 1} title="Take this star out of the region" aria-label="Remove" onClick={() => up({ stars: (region.stars ?? []).filter((id) => id !== x.id) })}>×</button>
            </div>
          ))}
        </div>
      </>}
      <h4>When it is there</h4>
      <div className="two">
        <label>Appears<DateField value={region.opens} allowEmpty placeholder="Always" onChange={(t) => up({ opens: t })} testId="region-opens" /></label>
        <label>Vanishes<DateField value={region.closes} allowEmpty placeholder="Never" onChange={(t) => up({ closes: t })} testId="region-closes" /></label>
      </div>
      <label className="check"><input type="checkbox" checked={region.visible} onChange={(e) => up({ visible: e.target.checked })} data-testid="region-visible" /> Show it on the map</label>
      <Notes value={region.notes} onCommit={(notes) => up({ notes })} testId="region-notes" />
      <div className="buttons"><button onClick={() => styleIt({ kind: 'region', id: region.id })} data-testid="region-style">Style this {kindName.toLowerCase()}</button></div>
      <button className="danger" onClick={() => s.execute((w) => cmd.deleteRegions(w, [region.id]))} data-testid="region-delete">Delete this {kindName.toLowerCase()}</button>
    </div>
  );
}

// ---------------------------------------------------------------- joining many stars at once

const HOW_WORDS: Array<{ id: NetworkHow['kind']; name: string; note: string }> = [
  { id: 'web', name: 'The shortest web', note: 'The fewest, shortest routes that still reach every star: a backbone with no loops.' },
  { id: 'within', name: 'Every pair within a distance', note: 'A route between every two stars that are really (in space) no further apart than this.' },
  { id: 'nearest', name: 'Each to its nearest', note: 'Every star joined to its nearest few neighbours.' },
];

export function NetworkDialog() {
  const s = useStore();
  const scene = s.scene;
  const cfg = starMapSettings(s.world!.get('map_space', s.spaceId));
  const types = useRouteTypes();
  const things = useThings();
  const [which, setWhich] = useState<'selected' | 'shown'>(s.starIds.length >= 2 ? 'selected' : 'shown');
  const [how, setHow] = useState<NetworkHow['kind']>('web');
  const [distance, setDistance] = useState(8);
  const [count, setCount] = useState(2);
  const [type, setType] = useState(types.some((t) => t.id === s.newRoute.type) ? s.newRoute.type : 'lane');
  const close = () => s.set({ dialog: null });
  useEscapeCloses(close);
  const stars = useMemo(() => (which === 'selected' ? s.starIds.map((id) => scene.byId.get(id)).filter((x): x is Star => !!x) : cfg ? shownStars(scene, cfg) : []), [which, s.starIds, scene, cfg]);
  const rule: NetworkHow = how === 'within' ? { kind: 'within', distance } : how === 'nearest' ? { kind: 'nearest', count } : { kind: 'web' };
  const freshPairs = useMemo(() => {
    if (stars.length < 2) return [];
    const have = new Set(things.routes.filter((r) => r.type === type && r.stops.length === 2 && 'star' in r.stops[0] && 'star' in r.stops[1])
      .map((r) => pairOf((r.stops[0] as { star: string }).star, (r.stops[1] as { star: string }).star)));
    return networkPairs(stars, rule).filter((p) => !have.has(pairOf(p.a.id, p.b.id)));
  }, [stars, how, distance, count, type, things]);
  const fresh = freshPairs.length;
  // (starmap-32) The new lanes drawn faintly on the map while the window is open.
  // (Keyed by the pairs themselves: the lists round it are made afresh on every drawing.)
  const previewKey = freshPairs.map((p) => `${p.a.id}-${p.b.id}`).join(',');
  useEffect(() => { store.set({ networkPreview: freshPairs.map((p) => [p.a.id, p.b.id] as [string, string]) }); }, [previewKey]);
  useEffect(() => () => { store.set({ networkPreview: null }); }, []);
  if (!cfg) return null;
  const typeName = routeTypeName(types, type).toLowerCase();
  const make = () => {
    const ids = s.execute((w) => cmd.addNetwork(w, s.spaceId, stars.map((x) => x.id), rule, type));
    if (ids) { close(); s.set({ starList: 'routes' }); }
  };
  return (
    <div className="modal-back" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal" role="dialog" aria-label="Join stars with routes" data-testid="network-dialog">
        <div className="modal-head"><h2>Join stars with routes</h2><button className="close" onClick={close} aria-label="Close">×</button></div>
        <label>Which stars
          <select value={which} onChange={(e) => setWhich(e.target.value as 'selected' | 'shown')} data-testid="network-which">
            <option value="selected" disabled={s.starIds.length < 2}>The {s.starIds.length} selected stars</option>
            <option value="shown">Every star shown on the map ({cfg ? shownStars(scene, cfg).length : 0})</option>
          </select>
        </label>
        <label>How
          <select value={how} onChange={(e) => setHow(e.target.value as NetworkHow['kind'])} data-testid="network-how">
            {HOW_WORDS.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
          </select>
        </label>
        <p className="muted small">{HOW_WORDS.find((h) => h.id === how)!.note} Distances are real ones, in space, not across the flat map.</p>
        {how === 'within' && <label>No further apart than (light-years)<NumberField value={distance} min={0.5} max={200} step={0.5} onCommit={setDistance} testId="network-distance" /></label>}
        {how === 'nearest' && <label>How many neighbours each<NumberField value={count} min={1} max={6} step={1} onCommit={(n) => setCount(Math.round(n))} testId="network-count" /></label>}
        <label>Kind of route
          <select value={type} onChange={(e) => setType(e.target.value)} data-testid="network-type">{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        </label>
        <div className="stat" data-testid="network-count-result">{stars.length < 2 ? 'Choose at least two stars.' : fresh ? `Makes ${fresh} new ${fresh === 1 ? typeName : `${typeName}s`}, as one step you can undo.` : 'Nothing new to join: those stars are already joined that way.'}</div>
        <div className="modal-actions">
          <button onClick={close}>Cancel</button>
          <button className="primary" disabled={!fresh} onClick={make} data-testid="network-confirm">Join them</button>
        </div>
      </div>
    </div>
  );
}
