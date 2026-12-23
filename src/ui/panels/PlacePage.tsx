// A place's page in Properties, "What happened here?" (D656, D678): where it is, its ground, who holds it on the date viewed,
// who has held it and by which events, and what is near it. (Moved here from Properties.tsx.)
import { useStore } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { whereOnFlat } from '../../domain/flat.ts';
import { lonLatToVec } from '../../geo-kernel/vec.ts';
import { isBaseEvent } from '../../world-model/schema.ts';
import { seaLevelPoints, sculptOf, terrainSourceOf } from '../../world-model/world-settings.ts';
import { heightAt } from '../../terrain/grid.ts';
import { seaLevelAt } from '../../terrain/sea-level.ts';
import { stampsAt } from '../../terrain/sculpt.ts';
import { sculpted } from '../../terrain/sculpt-cache.ts';
import { placementMode } from '../components/Characters.tsx';
import { momentText } from '../components/ChangePanel.tsx';
import { FillSwatch } from '../components/CountryFill.tsx';
import { lookedEntity } from '../../domain/group-looks.ts';
import { fmt } from '../inputs.tsx';
import { useLand } from '../land.ts';
import { useOwnerSeen } from '../border-move-ui.ts';
import { PropGroup } from '../shell/Group.tsx';
import { HeldBy, NearHere } from './PageParts.tsx';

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

export function PlacePage({ lon, lat }: { lon: number; lat: number }) {
  const s = useStore(), w = s.world!, land = useLand(), value = useOwnerSeen(lon, lat);
  if (!s.layerId) return null;
  const p = lonLatToVec(lon, lat), face = w.arrangement(s.spaceId).locate(p);
  const a = s.engine!.latest(s.spaceId, s.layerId, face, s.time), ev = a ? w.get('event', a.eventId) : null, next = s.engine!.nextChange(s.spaceId, s.layerId, [face], s.time), owner = value ? w.get('entity', value) : null;
  // (D9018) The land has a new owner by its date, whose border is still on its way here.
  const coming = !!a && !!ev && a.value !== value;
  const space = w.get('map_space', s.spaceId);
  return (
    <div className="panel" data-testid="point-panel">
      <h3>Place</h3>
      {/* (D549, properties-74) As the rest of the app writes a position. */}
      <div className="muted" data-testid="point-where">{space?.kind === 'plane' ? whereOnFlat(space, lon, lat) : `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`}</div>
      {s.pageNow() === 'map' && <GroundHere lon={lon} lat={lat} />}
      <div className="stat" data-testid="point-owner">
        On {momentText(s.time)}: {owner ? <span className="who-here"><FillSwatch entity={lookedEntity(w, owner)} /> <b>{owner.name}</b></span> : <b>nobody</b>}
      </div>
      <p className="muted" data-testid="point-since">
        {coming ? <>{a!.value ? `${w.get('entity', a!.value)?.name ?? '?'}'s` : "Nobody's"} from {fmt(a!.t, 'day')} (<button className="link" data-looks="" onClick={() => s.follow({ kind: 'event', id: ev!.id })}>{isBaseEvent(ev!.id) ? 'a change without an event' : ev!.name}</button>): the border is still on its way here. </> : ev && <>Since {a!.t.day === -Infinity ? 'the starting map' : <>{fmt(a!.t, 'day')} (<button className="link" data-looks="" onClick={() => s.follow({ kind: 'event', id: ev.id })}>{isBaseEvent(ev.id) ? 'a change without an event' : ev.name}</button>)</>}. </>}
        {next ? `Until ${fmt(next, 'day')}.` : 'No later change recorded.'}
      </p>
      <div className="buttons">
        {owner && <button data-looks="" onClick={() => s.follow({ kind: 'entity', id: owner.id })}>Open {owner.name}</button>}
        {/* (D549, properties-85) A city founded where the click was, on the date viewed. */}
        <button onClick={async () => {
          const name = await s.askText('Put a city here', 'Name of the city', '', 'Put it here');
          if (!name?.trim()) return;
          const cid = s.execute((wd) => cmd.createEntity(wd, { type_id: 'settlement', name: name.trim() }));
          if (cid) { s.execute((wd) => cmd.placeCharacter(wd, { spaceId: s.spaceId, entity: cid, lon, lat, mode: placementMode() })); s.set({ selection: { kind: 'entity', id: cid } }); }
        }} data-testid="point-put-city">Put a city here…</button>
      </div>
      {!!land?.changes.length && <PropGroup id="point:held" title="What happened here"><HeldBy lon={lon} lat={lat} /></PropGroup>}
      <NearHere lon={lon} lat={lat} />
    </div>
  );
}
