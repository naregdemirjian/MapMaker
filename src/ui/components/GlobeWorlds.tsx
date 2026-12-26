// (D1170) The worlds of a solar system of the user's own, beside and over its globe: the list (stars; planets, each with its
// moons; which have a map), a click on a name flies there; the whole system, its sizes, its names and lines. (D1185) Over
// them the maps further out that the system is linked to: its star map, its galaxy. The globe's state is globe-state.ts's;
// these only set and show.
import { useState } from 'react';
import { OUTSIDE } from '../../globe3d/settings.ts';
import type { Row } from '../../globe3d/system-view.ts';
import { ownSystemOn } from '../../domain/own-system.ts';
import { simOf } from '../../world-model/world-settings.ts';
import { flyToWorld, openItsMap, setGlobe, useGlobe, type GlobeUi } from '../globe-state.ts';
import { openThingOf } from '../link-actions.ts';
import { defaultWorkers } from '../planet-engine.ts';
import { reliefSeconds, sayMinutes } from '../planet-relief.ts';
import { store, useStore } from '../store.ts';
import { Help } from './Help.tsx';
import { Icon } from './Icon.tsx';

type Sys = NonNullable<GlobeUi['system']>;
/** What is before the camera, or where it flies to: one of the worlds, the whole system (OUTSIDE), or (D1185) a map further out. */
export const seenIn = (sys: Sys): number => (sys.flying ? sys.at : sys.level ?? Math.max(sys.at, OUTSIDE));
/** The row of the world the camera is at, or flies to (null: outside). */
export const hereIn = (sys: Sys): Row | null => sys.rows.flatMap((r) => [r, ...r.moons]).find((r) => r.id === seenIn(sys)) ?? null;
/** (D1185) A map further out opened where the system is on it. */
const openOut = (sys: Sys, id: number) => { const i = sys.out.findIndex((m) => m.id === id); openThingOf(i > 0 ? sys.out[i - 1].map : sys.id); };

/** Its sizes: as they are, or enlarged. */
export function SizesSwitch() {
  const { sizes } = useGlobe().settings;
  return (
    <span className="seg" role="group" aria-label="Sizes">
      <button className={`small ${sizes === 'true' ? 'on' : ''}`} aria-pressed={sizes === 'true'} onClick={() => setGlobe({ sizes: 'true' })} title="Worlds and distances as they are: from outside the worlds are points" data-testid="globe-sizes-true">True sizes</button>
      <button className={`small ${sizes === 'enlarged' ? 'on' : ''}`} aria-pressed={sizes === 'enlarged'} onClick={() => setGlobe({ sizes: 'enlarged' })} title="The worlds large and close together, as on the system’s own map" data-testid="globe-sizes-enlarged">Enlarged</button>
    </span>
  );
}

/** Over the globe: the world it shows, chosen; the whole system (and there its sizes); and that world's own map. */
export function WorldPick({ sys, listed }: { sys: Sys; listed: boolean }) {
  const s = useStore(), { stats } = useGlobe();
  const here = hereIn(sys), seen = seenIn(sys), out = sys.out.find((m) => m.id === seen), whole = sys.flying || !!stats?.whole;
  if (!sys.rows.length) return null;
  return (
    <>
      {!listed && <label className="globe-pick">World <select value={seen} onChange={(e) => flyToWorld(Number(e.target.value))} data-testid="globe-system-world" title="Fly to a world of this system">
        {[...sys.out].reverse().map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        <option value={OUTSIDE}>The whole system</option>
        {sys.rows.flatMap((r) => [<option key={r.id} value={r.id}>{r.name}</option>, ...r.moons.map((m) => <option key={m.id} value={m.id}>{`   ${m.name}`}</option>)])}
      </select></label>}
      {/* (D1243) Also where the camera has been moved out there: back to where all of it is in the picture. (D1244) And the world chosen in Properties is let go. */}
      <button className="small" disabled={seen === OUTSIDE && whole && s.selection?.kind !== 'star'} onClick={() => flyToWorld(OUTSIDE)} title={`Fly out until the whole of ${sys.name} is in view`} data-testid="globe-system-whole">The whole system</button>
      {seen === OUTSIDE && <SizesSwitch />}
      {here?.map && here.map !== store.spaceId && <button className="small" onClick={() => openItsMap(here.id)} title={`Open the map of ${here.name}`} data-testid="globe-system-open">Open its map</button>}
      {out && !sys.flying && <button className="small" onClick={() => openOut(sys, out.id)} title={`Open the map “${out.name}” where ${sys.name} is on it`} data-testid="globe-out-open">Open its map</button>}
    </>
  );
}

/** (D1251) The maps whose line below has been closed, while the program runs. */
const leftRough = new Set<string>();
/**
 * (D1251) A planet of the planet maker has only the rough ground of its history until its land is made in detail. That is asked
 * for on its own flat map; here, where the globe shows that ground, it is said and can be asked for too.
 */
export function RoughLand() {
  const s = useStore(), { system: sys, scope, stats } = useGlobe(), [, closed] = useState(0);
  const here = sys && hereIn(sys), id = sys ? (here?.worn && !sys.flying ? here.map : null) : scope === 'invented' ? s.spaceId : null;
  const space = id && !leftRough.has(id) ? s.world?.get('map_space', id) : null, sim = space ? simOf(space) : null;
  if (!space || !sim || stats?.stands || s.mode !== 'world' || !s.simFor(sim, space.id) || s.reliefState(sim) !== 'none' || s.reliefNext?.spaceId === space.id) return null;
  return (
    <div className="globe-hint globe-eclipse plan-away" style={{ width: 'fit-content' }} data-testid="globe-rough-land">
      <span>{here ? `${here.name}’s land is still rough` : 'The land is still rough'}</span>
      <button className="small" onClick={() => s.makeReliefFor(sim, 'standard', space.id)} title="Works out its land at about 5 km in the background: valleys cut by its rivers, plains filled by what they carry, coasts, shelves and volcanoes. Kept with the project; you can go on meanwhile." data-testid="globe-rough-make">Make the land in detail ({sayMinutes(reliefSeconds('standard', defaultWorkers()))})</button>
      <button className="small icon-only" onClick={() => { leftRough.add(space.id); closed((n) => n + 1); }} title="Close this note" aria-label="Close this note" data-testid="globe-rough-close"><Icon name="close" size={12} /></button>
    </div>
  );
}

/** (D1202) A planet or moon to be flown to, for its look. */
export function WorldSelect({ sys }: { sys: Sys }) {
  return (
    <select className="globe-world-choose" value="" onChange={(e) => { if (e.target.value) flyToWorld(Number(e.target.value)); }} aria-label="Fly to a world" data-testid="globe-look-world">
      <option value="">Choose a planet or moon…</option>
      {sys.rows.flatMap((r) => [...(r.kind === 'star' ? [] : [r]), ...r.moons]).map((r) => <option key={r.id} value={r.id}>{r.kind === 'moon' ? `   ${r.name}` : r.name}</option>)}
    </select>
  );
}

function World({ r, sys, colour, moon }: { r: Row; sys: Sys; colour: string | undefined; moon?: boolean }) {
  const here = seenIn(sys) === r.id, what = r.kind === 'star' ? 'a star' : r.kind === 'moon' ? 'a moon' : 'a planet';
  return (
    <div className={`globe-world ${here ? 'on' : ''} ${moon ? 'moon' : ''}`} data-testid={`globe-world-${r.id}`} data-here={here ? (sys.flying ? 'coming' : 'yes') : undefined}>
      <button className="link globe-world-name" onClick={() => flyToWorld(r.id)} aria-current={here || undefined} title={here && !sys.flying ? `${r.name}, ${what}: seen whole again` : `Fly to ${r.name}, ${what}`} data-testid={`globe-fly-${r.id}`}>
        <span className={`globe-world-dot ${r.kind}`} style={{ background: colour }} /><span className="cut">{r.name}</span>
      </button>
      {r.map && (r.map === store.spaceId ? <span className="muted" title="The map you have open">open</span>
        : <button className="link icon-only" onClick={() => openItsMap(r.id)} title={r.worn ? `Open the map of ${r.name}` : `Open the map of ${r.name} (the globe cannot wear this map: ${r.name} is a plain ball)`} aria-label={`Open the map of ${r.name}`} data-testid={`globe-open-${r.id}`}><Icon name="map" size={14} /></button>)}
    </div>
  );
}

/** (D1185) A map further out: a click flies out until all of it is in view; and it can be opened, where the system is on it. */
function Further({ m, sys }: { m: Sys['out'][number]; sys: Sys }) {
  const here = seenIn(sys) === m.id, n = OUTSIDE - m.id;
  return (
    <div className={`globe-world ${here ? 'on' : ''}`} data-testid={`globe-out-${n}`} data-here={here ? (sys.flying ? 'coming' : 'yes') : undefined}>
      <button className="link globe-world-name" onClick={() => flyToWorld(m.id)} aria-current={here || undefined} title={`Fly out until all of ${m.name} is in view`} data-testid={`globe-fly-out-${n}`}>
        <Icon name="stars" size={14} /><span className="cut">{m.name}</span>
      </button>
      <span className="muted">{m.kind === 'galaxy' ? 'galaxy' : 'star map'}</span>
      {m.map === store.spaceId ? <span className="muted" title="The map you have open">open</span>
        : <button className="link icon-only" onClick={() => openOut(sys, m.id)} title={`Open the map “${m.name}” where ${sys.name} is on it`} aria-label={`Open the map ${m.name}`} data-testid={`globe-open-out-${n}`}><Icon name="map" size={14} /></button>}
    </div>
  );
}

/** The list of the system's worlds, in the sheet beside the globe, with what is drawn over them. */
export function GlobeWorlds() {
  const { system: sys, settings: s } = useGlobe();
  if (!sys) return null;
  const seen = seenIn(sys), colours = new Map((ownSystemOn(store.world?.get('map_space', sys.id))?.bodies ?? []).map((b) => [b.id, b.color]));
  return (
    <div className="globe-settings" data-testid="globe-worlds-list">
      {sys.rows.length > 0 && <div className="globe-worlds-rows">
        {sys.then && <div className="globe-world">
          <button className="link globe-world-name" onClick={() => openThingOf(sys.then!.from)} title={`Open the map “${sys.then.name}”: the globe does not go out to it`} data-testid="globe-open-then"><Icon name="map" size={14} /><span className="cut">Open {sys.then.name}</span></button>
        </div>}
        {[...sys.out].reverse().map((m) => <Further key={m.id} m={m} sys={sys} />)}
        <div className={`globe-world ${seen === OUTSIDE ? 'on' : ''}`} data-here={seen === OUTSIDE ? (sys.flying ? 'coming' : 'yes') : undefined}>
          <button className="link globe-world-name" onClick={() => flyToWorld(OUTSIDE)} aria-current={seen === OUTSIDE || undefined} title={`Fly out until the whole of ${sys.name} is in view`} data-testid="globe-fly-outside"><Icon name="full" size={14} /><span className="cut">The whole system</span></button>
        </div>
        {sys.rows.flatMap((r) => [<World key={r.id} r={r} sys={sys} colour={colours.get(r.id)} />, ...r.moons.map((m) => <World key={m.id} r={m} sys={sys} colour={colours.get(m.id)} moon />)])}
      </div>}
      {!sys.rows.length && <div className="section-body globe-section"><div className="muted">Nothing in it yet.</div></div>}
      {sys.lent && sys.rows.length > 0 && <div className="globe-section muted" data-testid="globe-no-star">This system has no star. So that its worlds can be seen, they are lit as by a star in its middle.</div>}
      {sys.rows.length > 0 && <div className="section">
        <div className="section-head">Shown</div>
        <div className="section-body globe-section">
          <label className="check globe-check"><input type="checkbox" checked={s.worldNames} onChange={(e) => setGlobe({ worldNames: e.target.checked })} data-testid="globe-system-names" />Names</label>
          <label className="check globe-check"><input type="checkbox" checked={s.orbitLines} onChange={(e) => setGlobe({ orbitLines: e.target.checked })} data-testid="globe-system-lines" />Orbit lines</label>
          <div className="globe-row"><SizesSwitch /><Help text="At true sizes the worlds are only points from outside. Enlarged, they are large and close together, as on the system’s own map; their light is then the same everywhere." /></div>
        </div>
      </div>}
    </div>
  );
}

/** A system with nothing in it: said over the globe, with its first world to add (D1245: here; before, it sent one to Orbits). */
export function EmptySystem({ sys }: { sys: Sys }) {
  const page = useStore().pageNow();
  return (
    <div className="globe-loading" data-testid="globe-system-empty">
      <div>{sys.name} has no worlds yet.</div>
      <div className="muted">Add its first, and it is seen here.</div>
      {page === 'map' ? <div className="link-actions">
        <button className="small" onClick={() => store.askBody({ spaceId: sys.id, kind: 'star' })} data-testid="globe-first-star">+ Star</button>
        <button className="small" onClick={() => store.askBody({ spaceId: sys.id, kind: 'planet' })} data-testid="globe-first-planet">+ Planet</button>
      </div> : <button className="small" onClick={() => store.jumpTo('map')} data-testid="globe-first-studio">Go to Map Studio</button>}
    </div>
  );
}
