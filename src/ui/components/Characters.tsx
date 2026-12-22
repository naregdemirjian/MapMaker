// Characters on the map: points that move over time, never territory. The panel lists a character's
// places (from which date, travelling there or appearing), and offers placing it and taking it off
// the map; the map itself places (Characters tool) and moves (drag with Select) them.
import { useState } from 'react';
import { useStore, store } from '../store.ts';
import { seenWorld } from '../look-itself.ts';
import { editLook } from '../look-edit.ts';
import * as cmd from '../../domain/commands.ts';
import { fromStore, compare, type Instant } from '../../core-time/index.ts';
import { lonLatToVec } from '../../geo-kernel/vec.ts';
import { Help } from './Help.tsx';
import { fmt } from '../inputs.tsx';
import { UnitSection } from './CharacterIcons.tsx';
import { isBaseEvent } from '../../world-model/schema.ts';
import { placeMetaOf } from '../../domain/places.ts';
import { cityImportance, CITY_RANKS } from '../../render-engine/label-style.ts';
import { Icon } from './Icon.tsx';

/** How a character placement is recorded: into the event being recorded, or as a change without an event. */
export function placementMode(): cmd.EditMode {
  const s = store;
  const rec = s.recordEventId ? s.world?.get('event', s.recordEventId) : null;
  if (rec) { const start = fromStore(rec.start_day, rec.start_ms); return { kind: 'new', eventId: rec.id, at: compare(s.time, start) > 0 ? s.time : null }; }
  return { kind: 'change', t: s.time };
}

/** More places than this: only the nearest to the date viewed are listed at first. */
const MANY = 5;

/** Degrees of a place, as numbers (on hover). */
const degrees = (lon: number, lat: number) => `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;

/**
 * (D537, history-56) A place in words: the country that holds it at that date ("in Golden Horde"), else the nearest
 * city on the map ("near Kiev"), the numbers on hover; the numbers alone where neither is.
 */
function PlaceWords({ lon, lat, t, self }: { lon: number; lat: number; t: Instant; self: string }) {
  const s = store, w = s.world!, e = s.engine!;
  let words = '';
  try {
    const owner = s.layerId ? e.valueAtPoint(s.spaceId, s.layerId, lonLatToVec(lon, lat), t) : null;
    const name = owner ? e.nameAt(owner, t) ?? w.get('entity', owner)?.name : null;
    if (name) words = `in ${name}`;
    else {
      let best: { d: number; id: string } | null = null;
      for (const c of e.charactersAt(s.spaceId, t)) {
        if (c.entity === self || w.get('entity', c.entity)?.type_id !== 'settlement') continue;
        const d = Math.hypot((((c.lon - lon + 540) % 360) - 180) * Math.cos((lat * Math.PI) / 180), c.lat - lat);
        if (!best || d < best.d) best = { d, id: c.entity };
      }
      if (best && best.d < 10) words = `near ${w.get('entity', best.id)?.name ?? ''}`;
    }
  } catch { /* the numbers, then */ }
  return <span title={degrees(lon, lat)} data-testid="place-words">{words || degrees(lon, lat)}</span>;
}

export function CharacterSection({ id }: { id: string }) {
  const s = useStore(), [all, setAll] = useState(false);
  const w = s.world!, e = s.engine!;
  const ent = w.get('entity', id);
  if (!ent) return null;
  const city = ent.type_id === 'settlement';
  const track = e.characterTrack(s.spaceId, id);
  const now = e.charactersAt(s.spaceId, s.time).find((c) => c.entity === id) ?? null;
  // (D678) Of many places the four nearest the date viewed; all of them one click away.
  const far = (t: Instant) => (Number.isFinite(t.day) ? Math.abs(t.day + t.ms / 864e5 - (s.time.day + s.time.ms / 864e5)) : 1e12);
  const near = new Set(track.map((wp, i) => ({ i, d: far(wp.t) })).sort((a, b) => a.d - b.d).slice(0, all || track.length <= MANY ? undefined : MANY - 1).map((x) => x.i));
  const when = (t: (typeof track)[number]['t']) => (t.day === -Infinity ? 'From the beginning' : fmt(t));
  const help = city
    ? <>A city is a point, with no borders. Click the map with the Characters and cities tool to found {ent.name} there on the date being viewed, or use “From the beginning” below; with Select, drag it to move it from that date.</>
    : <>A character is a point, with no borders. Click the map with the Characters and cities tool to put {ent.name} there from the date being viewed; with Select, drag the marker to move it. Between two places {ent.name} travels, unless set to appear.</>;
  return (
    <div className="character-section" data-testid="character-panel">
      <h4>On the map</h4>
      <div className="stat" data-testid="character-where">
        On {fmt(s.time)}: {now ? <><PlaceWords lon={now.lon} lat={now.lat} t={s.time} self={id} />{now.moving ? ' (travelling)' : ''}</> : 'not on the map'}
      </div>
      <div className="buttons">
        <button onClick={() => s.takeTool({ tool: 'place', placeValue: id })} title={s.pageNow() === 'history' ? undefined : 'History, with the tool to place it in hand'} data-testid="place-character-button">Place on the map…{s.pageNow() !== 'history' && <> <Icon name="open" size={12} /></>}</button>
        {now && <button onClick={() => s.execute((wd) => cmd.characterLeaves(wd, { spaceId: s.spaceId, entity: id, mode: placementMode() }))} data-testid="character-leaves">{city ? 'Abandon it' : 'Take it off the map'} on {fmt(s.time)}</button>}
        {/* (D549, properties-38) The help in full only while it is not on the map; after, behind a ?. */}
        {track.length > 0 && <Help label="How it is placed">{help}</Help>}
      </div>
      {!track.length && <p className="muted">{help}</p>}
      {city && <CityImportance id={id} />}
      <h4>Places</h4>
      {track.map((wp, i) => {
        if (!near.has(i)) return null;
        const prev = track[i - 1];
        return (
          <div key={wp.effectId} className="effect" data-testid="character-place">
            {/* (D549, properties-104, -105) One row: its date and where it lay in words (D537, history-56: the numbers on
                hover); Go to and its × at the end. */}
            <div className="change-line">
              <span className="change-row"><span className="date">{when(wp.t)}</span> · {wp.off ? (city ? 'abandoned' : 'leaves the map') : <PlaceWords lon={wp.lon} lat={wp.lat} t={wp.t.day === -Infinity ? s.time : wp.t} self={id} />}{wp.eventId !== 'evt_base' ? <span className="muted"> · {w.get('event', wp.eventId)?.name}</span> : null}</span>
              {wp.t.day !== -Infinity && <button className="small" onClick={() => s.setTime(wp.t)}>Go to</button>}
              <button className="remove-x icon-only" onClick={() => s.execute((wd) => cmd.deleteEffect(wd, wp.effectId))} title="Remove this place" aria-label="Remove this place"><Icon name="close" size={12} /></button>
            </div>
            <div className="effect-tools">
              {!city && !wp.off && prev && !prev.off && (
                <select value={wp.arrive} onChange={(ev) => s.execute((wd) => cmd.setPlacementArrival(wd, wp.effectId, ev.target.value as 'travel' | 'jump'))} data-testid="character-arrive">
                  <option value="travel">Travels here</option>
                  <option value="jump">Appears here</option>
                </select>
              )}
              {i === 0 && wp.t.day !== -Infinity && isBaseEvent(wp.eventId) && <button className="small" onClick={() => s.execute((wd) => cmd.placementFromBeginning(wd, wp.effectId))} title="On the starting map: there before any history" data-testid="place-from-beginning">From the beginning</button>}
            </div>
          </div>
        );
      })}
      {track.length > MANY && <button className="small" data-looks="" onClick={() => setAll(!all)} data-testid="character-places-all">{all ? 'Only the nearest' : `Show all (${track.length})`}</button>}
      {!track.length && <div className="muted">Not placed on this map yet.</div>}
      {!city && <UnitSection id={id} />}
    </div>
  );
}

/** A rank's name for an importance (the nearest). */
const rankName = (imp: number) => CITY_RANKS.reduce((a, r) => (Math.abs(r.importance - imp) < Math.abs(a.importance - imp) ? r : a)).name.toLowerCase();

/**
 * How important a city is (D219): from its people (today's cities), or rated (a capital, a large city, …): it decides
 * from how far out it is shown and how large. A city of one's own not rated keeps its dot until the map is seen far out (D229).
 */
function CityImportance({ id }: { id: string }) {
  const s = useStore();
  const ent = s.world!.get('entity', id);
  if (!ent) return null;
  const meta = placeMetaOf(ent.style);
  const rated = cmd.entityStyle(ent).importance;
  const fromPeople = cityImportance(meta);
  const value = typeof rated === 'number' ? (CITY_RANKS.find((r) => Math.abs(r.importance - rated) < 0.05)?.id ?? 'rated') : 'auto';
  const choose = (v: string) => { const r = CITY_RANKS.find((x) => x.id === v); s.execute((wd) => cmd.setCityImportance(wd, id, r ? r.importance : null)); };
  return (
    // (D549, properties-69) Short names; the explanation in the hint.
    <label className="city-rank" title={`More important: shown further out, with a bigger, bolder name. ${fromPeople === null ? ' Not set: its dot is shown until the map is seen far out.' : ' From its people: as today’s cities of its size.'}`}>Importance
      <select value={value} onChange={(e) => choose(e.target.value)} data-testid="city-importance-rank">
        <option value="auto">{fromPeople !== null ? `From its people (${rankName(fromPeople)})` : 'Not set'}</option>
        {CITY_RANKS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        {value === 'rated' && <option value="rated">As rated</option>}
      </select>
    </label>
  );
}

/** A city shown however far out the map is seen (D229), where cities are otherwise left out zoomed out. */
export function CityAlwaysShown({ id }: { id: string }) {
  const s = useStore();
  const ent = seenWorld(s)!.get('entity', id);
  if (!ent) return null;
  const on = cmd.entityStyle(ent).alwaysShown === true;
  return (
    <label className="inline" title="Keeps its dot and name at every zoom; other cities hide far out.">
      <input type="checkbox" checked={on} onChange={(e) => editLook((wd) => cmd.setCityAlwaysShown(wd, id, e.target.checked))} data-testid="city-always-shown" /> Always shown, however far out
    </label>
  );
}
