// (D1170) The worlds of a solar system of the user's own, beside and over its globe: the list (stars; planets, each with its
// moons; which have a map), a click on a name flies there; the whole system, its sizes, its names and lines. The globe's
// state is globe-state.ts's; these only set and show.
import { OUTSIDE } from '../../globe3d/settings.ts';
import type { Row } from '../../globe3d/system-view.ts';
import { ownSystemOn } from '../../domain/own-system.ts';
import { flyToWorld, openItsMap, setGlobe, useGlobe, type GlobeUi } from '../globe-state.ts';
import { store } from '../store.ts';
import { Help } from './Help.tsx';
import { Icon } from './Icon.tsx';

type Sys = NonNullable<GlobeUi['system']>;
/** The row of the world the camera is at, or flies to (null: outside). */
export const hereIn = (sys: Sys): Row | null => sys.rows.flatMap((r) => [r, ...r.moons]).find((r) => r.id === sys.at) ?? null;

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
  const here = hereIn(sys);
  if (!sys.rows.length) return null;
  return (
    <>
      {!listed && <label className="globe-pick">World <select value={sys.at} onChange={(e) => flyToWorld(Number(e.target.value))} data-testid="globe-system-world" title="Fly to a world of this system">
        <option value={OUTSIDE}>The whole system</option>
        {sys.rows.flatMap((r) => [<option key={r.id} value={r.id}>{r.name}</option>, ...r.moons.map((m) => <option key={m.id} value={m.id}>{`   ${m.name}`}</option>)])}
      </select></label>}
      {sys.at === OUTSIDE ? <SizesSwitch /> : <button className="small" onClick={() => flyToWorld(OUTSIDE)} title={`Fly out until the whole of ${sys.name} is in view`} data-testid="globe-system-whole">The whole system</button>}
      {here?.map && here.map !== store.spaceId && <button className="small" onClick={() => openItsMap(here.id)} title={`Open the map of ${here.name}`} data-testid="globe-system-open">Open its map</button>}
    </>
  );
}

function World({ r, sys, colour, moon }: { r: Row; sys: Sys; colour: string | undefined; moon?: boolean }) {
  const here = sys.at === r.id, what = r.kind === 'star' ? 'a star' : r.kind === 'moon' ? 'a moon' : 'a planet';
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

/** The list of the system's worlds, in the sheet beside the globe, with what is drawn over them. */
export function GlobeWorlds() {
  const { system: sys, settings: s } = useGlobe();
  if (!sys) return null;
  const colours = new Map((ownSystemOn(store.world?.get('map_space', sys.id))?.bodies ?? []).map((b) => [b.id, b.color]));
  return (
    <div className="globe-settings" data-testid="globe-worlds-list">
      {sys.rows.length > 0 && <div className="globe-worlds-rows">
        <div className={`globe-world ${sys.at === OUTSIDE ? 'on' : ''}`} data-here={sys.at === OUTSIDE ? (sys.flying ? 'coming' : 'yes') : undefined}>
          <button className="link globe-world-name" onClick={() => flyToWorld(OUTSIDE)} aria-current={sys.at === OUTSIDE || undefined} title={`Fly out until the whole of ${sys.name} is in view`} data-testid="globe-fly-outside"><Icon name="full" size={14} /><span className="cut">The whole system</span></button>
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

/** A system with nothing in it: said over the globe, with the way to where worlds are added. */
export function EmptySystem({ sys }: { sys: Sys }) {
  return (
    <div className="globe-loading" data-testid="globe-system-empty">
      <div>{sys.name} has no worlds yet.</div>
      <div className="muted">Add a star, a planet or a moon in the Orbits view, and you can fly to it here.</div>
      <button className="small" onClick={() => store.chooseView('orbits')} data-testid="globe-system-orbits">Go to Orbits</button>
    </div>
  );
}
