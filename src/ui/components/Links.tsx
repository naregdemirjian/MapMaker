// Links between maps (D441; the plan D438): the window that makes one, what a map's and a thing's Properties say of
// them, and the crumb beside the map's name. One sentence everywhere: "this map is ⟨a thing⟩ on ⟨another map⟩".
import { Help } from './Help.tsx';
import { isStarMap } from '../../world-model/star-map.ts';
import { useEffect, useMemo, useState } from 'react';
import { flatOf } from '../../domain/flat.ts';
import { useStore, store } from '../store.ts';
import { Modal } from './Dialogs.tsx';
import { keptKind } from '../drafts.ts';
import { useForm, useField, LeftOff } from './Kept.tsx';
import { PropGroup } from '../shell/Group.tsx';
import { createFlatPlan, flatSizeText } from '../../domain/flat.ts';
import { linkMap, linkMapToNew, unlinkMap, linkOf, linkThing, linkText, linkKindsFor, linkProblem, linkTo, linkJoin, thingName, spaceKind, mapsOfThing, mapsOn, kindOfThing, mapSort, globeReach, widerReach, LINK_KIND_NAMES, MAP_SORT_NAMES, type LinkThing, type LinkKind, type MapSort } from '../../domain/links.ts';
import { spaceScene } from '../../space/scene.ts';
import { spaceSettingsOf } from '../../world-model/world-settings.ts';
import { mapOfThing, openThingOf, placeThingOf, thingOnMap, linkPlaceText } from '../link-actions.ts';
import { globeScope } from '../map-views.ts';
import { canPlace, lonLatText, placeMap } from '../../domain/map-place.ts';
import { placeNow, showPlaceOf, placeAtViewOf, turnPlaceTo } from '../map-place-actions.ts';
import type { MapSpaceRow } from '../../world-model/schema.ts';
import { ownSystemOn, linkMapAsNewBody, bodyOfMap, bodyFrom, bodyProblem, mapProblem, type NewBody } from '../../domain/own-system.ts';
import { orbitOf, type OwnOrbit } from '../../space/own-system.ts';
import { BodyNewsLines, OrbitFields, orbitForm, orbitFromForm, usualOrbit, makeBodyMapNow, type OrbitForm, type OrbitExtra } from './OwnSystem.tsx';
import { Icon } from './Icon.tsx';

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Beside the map's name in the studios' bar: what this map is on another, one click from there. */
export function MapCrumb() {
  const s = useStore(), w = s.world!;
  const sp = w.get('map_space', s.spaceId), l = sp ? linkOf(w, sp) : null;
  // (D551, views-102) Come up a link: the way back down to the map it came from.
  const back = s.linkBack && s.linkBack.to === s.spaceId && w.get('map_space', s.linkBack.from) ? s.linkBack : null;
  const backButton = back ? <button className="map-crumb" onClick={() => goLinkBack()} title="Back to the map you came up from (Alt+←)" data-testid="map-link-back"><Icon name="arrow-left" size={12} /> Back to {back.name}</button> : null;
  if (!sp || !l) return backButton;
  const thing = linkThing(w, l.link);
  return (<>{backButton}
    <button className="map-crumb" title={`This map is ${linkPlace(w, sp)}. Click to open “${l.on.name}”${thing?.name ? ` at ${thing.name}` : ''}.`} onClick={() => openThingOf(sp.id)} data-testid="map-crumb">
      {/* (D551, views-90) The place named the same way everywhere: "Karakorum, a city on Earth". */}
      {linkPlace(w, sp, true)} <span aria-hidden="true"><Icon name="open" size={12} /></span>
    </button></>
  );
}

/** (D551, views-102) Back down the link last gone up, if its map is open now. */
export function goLinkBack(): boolean {
  const b = store.linkBack;
  if (!b || b.to !== store.spaceId || !store.world?.get('map_space', b.from)) return false;
  store.set({ linkBack: null });
  store.openMap(b.from);
  return true;
}

/** (D551, views-90) What a linked map is, the same words in the crumb, Properties and the Maps list's menu. */
const linkPlace = (w: NonNullable<typeof store.world>, sp: MapSpaceRow, _bold = false): string => linkPlaceText(w, sp);

/** How far a planet's globe can be left, in words. */
const REACH_WORDS = { moon: 'no further than its Moon', solar: 'out to the solar system', stars: 'out to the solar system and the stars', galaxy: 'out to the solar system, the stars and the galaxy' };

/** In a map's Properties (nothing chosen): what this map is on another, and the maps of its own places. */
export function MapLinkGroup() {
  const s = useStore(), w = s.world!;
  const sp = w.get('map_space', s.spaceId);
  if (!sp) return null;
  const l = linkOf(w, sp), below = mapsOn(w, sp.id);
  const sort = mapSort(sp);
  const reach = globeReach(w, sp);
  const wider = w.all('map_space').filter((o) => o.id !== sp.id && linkKindsFor(sp, o).length > 0 && !linkProblem(w, sp, o.id, { kind: 'area' })?.includes('linked under'));
  const thing = l ? linkThing(w, l.link) : null;
  const placed = l ? thingOnMap(sp) : null;
  // (D547, flatcity-84) Left out while the project has one map; one line while this map has no links.
  if (!l && !below.length && w.all('map_space').length < 2) return null;
  if (!l && !below.length) return (
    <div className="link-line" data-testid="map-link-line" title="Link it to say what it is on another map of this project, for example: this map is the city of Karakorum on the map Earth. Its globe can then go out as far as its links lead.">
      <span className="muted">Not linked</span> · <button className="small" disabled={!wider.length} onClick={() => s.askLink({ mode: 'map', spaceId: sp.id })} data-testid="map-link" title={wider.length ? undefined : 'No other map of this project can take it'}>Link this map to another…</button>
    </div>
  );
  return (
    <PropGroup id="map:link" title="Links to other maps">
      {l && <>
        <div className="link-now" data-testid="map-link-now">This map is {linkPlace(w, sp, true)}.</div>
        <div className="link-actions">
          <button className="link" onClick={() => openThingOf(sp.id)} data-testid="map-link-open">Open {l.on.name}</button>
          {placed === false && <button className="small" onClick={() => placeThingOf(sp.id)} data-testid="map-link-place" title={l.link.kind === 'city' ? `${thing?.name} is in the Places list but not on ${l.on.name} yet` : `${thing?.name} is in the Countries list but has no land on ${l.on.name} at this date`}>Place it on {l.on.name}</button>}
          <button className="small" onClick={() => s.askLink({ mode: 'map', spaceId: sp.id })} data-testid="map-link-change">Change the link…</button>
          <button className="small" onClick={() => s.execute((wd) => unlinkMap(wd, sp.id))} data-testid="map-link-unlink" title="Takes the link away and nothing else: both maps and the thing stay">Unlink</button>
        </div>
        <BodyNewsLines mapId={sp.id} own />
        {canPlace(w, sp) && <MapPlaceLine spaceId={sp.id} />}
        {/* (D551, views-104) The globe's reach is said when the link is made, and in the globe's own hint: not here. */}
        {sort === 'planet' && (globeScope(sp) === 'invented' || reach !== 'moon') && <span hidden data-testid="map-link-globe" />}
      </>}
      {!l && <div className="link-line"><span className="muted">Not linked</span> · <button className="small" disabled={!wider.length} onClick={() => s.askLink({ mode: 'map', spaceId: sp.id })} data-testid="map-link"
        title="Link it to say what it is on another map of this project, for example: this map is the city of Karakorum on the map Earth">Link this map to another…</button></div>}
      {below.length > 0 && <>
        <div className="link-below-head muted">Maps linked to it</div>
        {below.map((m) => (
          <div key={m.id} className="thing-map-row" data-testid={`map-below-${m.name}`}>
            <span className="thing-map-name">{m.name}<span className="muted"> · {linkText(w, m).replace(` ${linkJoin(linkOf(w, m)!.link.kind)} ${sp.name}`, '')}</span></span>
            {canPlace(w, m) && !placeNow(m.id) && <button className="small" onClick={() => placeAtViewOf(m.id)} data-testid={`map-below-place-${m.name}`} title={`Puts the frame of ${m.name} in the middle of the view, to be moved and turned with Select`}>Place here</button>}
            <button className="link" onClick={() => s.openMap(m.id)} data-testid={`map-below-open-${m.name}`}>Open</button>
          </div>
        ))}
      </>}
    </PropGroup>
  );
}

/**
 * (D643) Where a linked flat map sits on the wider map, and how it is turned: shown there, placed there (a country or a
 * place of its own has no spot until placed), turned by a number, put back at its city.
 */
function MapPlaceLine({ spaceId }: { spaceId: string }) {
  const s = useStore(), w = s.world!, sp = w.get('map_space', spaceId), l = sp ? linkOf(w, sp) : null;
  const p = placeNow(spaceId);
  const [turn, setTurn] = useState<string | null>(null);
  if (!sp || !l) return null;
  if (!p) return (
    <div className="link-line" data-testid="map-place-none">
      <span className="muted">No place on {l.on.name} yet</span> · <button className="small" onClick={() => placeAtViewOf(spaceId)} data-testid="map-place-here" title={`Opens ${l.on.name} and puts this map's frame in the middle of its view, to be moved and turned there with Select`}>Place it on {l.on.name}</button>
    </div>
  );
  const where = p.flatOn ? `${km(p.c[0], 'east', 'west')}, ${km(p.c[1], 'north', 'south')} of its middle` : lonLatText(p.c[0], p.c[1]);
  const thing = linkThing(w, l.link);
  return (
    <div className="map-place" data-testid="map-place">
      <div className="muted" data-testid="map-place-where" title={p.kept ? `Placed by hand on ${l.on.name}` : `At ${thing?.name || 'its place'} on ${l.on.name}, following it; drag its frame there to place it yourself`}>
        {p.kept ? 'Sits at' : `At ${thing?.name || 'its place'}:`} {where}
      </div>
      <div className="link-actions">
        <label className="inline" title="Degrees clockwise: where this map's north points on the wider map">Turned <input type="number" className="num" step={1} style={{ width: 56 }} value={turn ?? String(Math.round(p.turn * 10) / 10)} data-testid="map-place-turn"
          onChange={(e) => setTurn(e.target.value)} onBlur={() => { if (turn !== null) { turnPlaceTo(spaceId, Number(turn)); setTurn(null); } }}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setTurn(null); }} />°</label>
        <button className="small" onClick={() => showPlaceOf(spaceId)} data-testid="map-place-show" title={`Opens ${l.on.name} at this map's frame: drag it there to move it, its round handle to turn it (Select)`}>Show it on {l.on.name}</button>
        {p.kept && (l.link.kind === 'city' || l.link.kind === 'area') && <button className="small" onClick={() => s.execute((wd) => placeMap(wd, spaceId, null))} data-testid="map-place-reset" title={`Puts it back at ${thing?.name || 'its place'}, unturned, following it`}>Back to {thing?.name || 'its place'}</button>}
      </div>
    </div>
  );
}
const km = (m: number, plus: string, minus: string) => `${(Math.abs(m) / 1000).toLocaleString('en-GB', { maximumFractionDigits: Math.abs(m) < 10_000 ? 2 : 1 })} km ${m < 0 ? minus : plus}`;

/** A map in a few words, in a list of maps: a flat map's size, another's sort. */
const mapWords = (m: MapSpaceRow): string => (isStarMap(m) ? 'a star map with borders' : mapSort(m) === 'flat' ? flatSizeText(m) : MAP_SORT_NAMES[mapSort(m)]);

/**
 * In the Properties of a country, a city or an area: its own maps; a new one; one that exists linked to it. Of a
 * planet, a moon, a star or a star system of a space map (D442): its maps, and one that exists linked to it (a planet
 * map, a solar system and a star map are made in the gallery, each with its own choices).
 */
export function ThingMaps({ thing }: { thing: LinkThing }) {
  const s = useStore(), w = s.world!;
  const on = mapOfThing(thing), kind = kindOfThing(w, thing, on);
  if (!kind || !on) return null;
  const maps = mapsOfThing(w, thing, on.id), space = 'body' in thing;
  // (D451) A planet or moon of a solar system of the user's own: its map can be made here, by the planet maker.
  const ownSys = space ? ownSystemOn(on) : null, ownBody = ownSys && 'body' in thing ? ownSys.bodies.find((b) => b.id === thing.body) ?? null : null;
  if (ownBody?.kind === 'star') return null;
  const noMap = ownSys && ownBody ? mapProblem(ownSys, ownBody) : null;
  // (D549, properties-112) One wording for every thing: "Create a map of it…", "Link a map to it…".
  const actions = <>
      {ownBody && !maps.length && <button className="small" disabled={!!noMap} onClick={() => makeBodyMapNow(on.id, ownBody.id)} data-testid="thing-map-make" title={noMap ?? 'Makes an Earth-like map for this size and orbit.'}>Create a map of it</button>}
      {!space && <button className="small" onClick={() => s.askLink({ mode: 'create', thing, on: on.id })} data-testid="thing-map-create" title="A new flat map named after it, linked to it">Create a map of it…</button>}
      <button className="small" onClick={() => s.askLink({ mode: 'attach', thing, on: on.id })} data-testid="thing-map-attach" title={space ? `A map of this project that exists already: ${kind === 'body' ? 'a planet map' : kind === 'star' ? 'a solar system' : 'a star map'}` : 'A flat map of this project that exists already'}>Link a map to it…</button>
  </>;
  // (D547, properties-30, views-105) No map of its own: one short line, at the end of Properties.
  if (!maps.length) return <div className="link-line thing-map-line" data-testid="thing-map-none"><span className="muted">No map of its own</span>{actions}</div>;
  return (
    <PropGroup id="thing:maps" title="Map of its own">
      {maps.map((m) => {
        const l = linkOf(w, m)!;
        return (
          <div key={m.id} className="thing-map-row" data-testid={`thing-map-${m.name}`}>
            <span className="thing-map-name">{m.name}<span className="muted"> · {mapWords(m)}{l.on.id !== on.id ? ` · on ${l.on.name}` : ''}</span></span>
            <button className="link" onClick={() => s.openMap(m.id)} data-testid={`thing-map-open-${m.name}`}>Open</button>
          </div>
        );
      })}
      {ownBody && maps.map((m) => <BodyNewsLines key={m.id} mapId={m.id} />)}
      <div className="link-actions">{actions}</div>
    </PropGroup>
  );
}

/** The link window: from the closer map, or from a thing (a new map of it, or one that exists). */
export function LinkDialog() {
  const s = useStore();
  const ask = s.linkFor, close = () => s.set({ dialog: null, linkFor: null });
  if (!ask || !s.world) return null;
  return ask.mode === 'map' ? <LinkFromMap spaceId={ask.spaceId} onSpaceId={ask.onSpaceId} close={close} /> : ask.mode === 'create' ? <CreateMapOf thing={ask.thing} on={ask.on} close={close} /> : <AttachMapTo thing={ask.thing} on={ask.on} close={close} />;
}

/**
 * The things of a kind a map can be on the wider map: the project's cities or countries, that map's areas; a space
 * map's planets and moons, stars or star systems (D442; null while its stars are still being read).
 */
function thingsOf(kind: LinkKind, on: MapSpaceRow, onLoad: () => void): Array<{ id: string; name: string }> | null {
  const w = store.world!;
  if (spaceKind(kind)) {
    const cat = spaceScene(spaceSettingsOf(on), store.time, onLoad).cat;
    return cat ? cat.stars.filter((st) => !!st.name).map((st) => ({ id: String(st.id), name: st.name })) : null;
  }
  if (kind === 'city') return w.all('entity').filter((e) => e.type_id === 'settlement').map((e) => ({ id: e.id, name: e.name }));
  if (kind === 'country') return w.all('entity').filter((e) => e.type_id === 'polity' || e.type_id === 'faction').map((e) => ({ id: e.id, name: e.name }));
  const layers = new Set(w.all('layer').filter((l) => l.space_id === on.id && l.kind === 'area').map((l) => l.id));
  return w.all('feature').filter((f) => layers.has(f.layer_id)).map((f) => ({ id: f.id, name: f.name }));
}

const KIND_WORDS: Record<LinkKind, string> = { city: 'city', country: 'country', area: 'area', body: 'planet or moon', star: 'star', system: 'star system', part: 'place' };

// (D496) A link chosen and not made: kept for its map; the note after closing opens the window again.
keptKind('link-map', {
  text: () => 'Your link is kept, not made yet',
  back: { label: 'Back to it', run: (target) => store.askLink({ mode: 'map', spaceId: target }) },
  drop: 'Throw it away',
  brief: true,
});

/**
 * (D530, dialogs-41) The answer that fits a map best: a planet is a planet of a solar system, a solar system a star of
 * a star map, a star map a star system of a galaxy, a flat map a city on a planet (a large one a country).
 */
function likelyKind(sp: MapSpaceRow): { kind: LinkKind; on: MapSort } {
  const sort = mapSort(sp);
  if (sort === 'planet') return { kind: 'body', on: 'solar' };
  if (sort === 'solar') return { kind: 'star', on: 'stars' };
  if (sort === 'stars') return { kind: 'system', on: 'galaxy' };
  if (sort === 'galaxy') return { kind: 'part', on: 'galaxy' };
  const f = flatOf(sp);
  return { kind: f && Math.max(f.width, f.height) > 100_000 ? 'country' : 'city', on: 'planet' };
}

function LinkFromMap({ spaceId, onSpaceId, close: shut }: { spaceId: string; onSpaceId?: string; close: () => void }) {
  const s = useStore(), w = s.world!;
  const sp = w.get('map_space', spaceId);
  const now = sp ? linkOf(w, sp) : null, nowThing = now ? linkThing(w, now.link) : null;
  const likely = sp ? likelyKind(sp) : null;
  // (The likeliest map first: of the sort the map's likeliest link is on.)
  const wider = useMemo(() => (sp ? w.all('map_space').filter((o) => o.id !== sp.id && linkKindsFor(sp, o).length > 0 && !linkProblem(w, sp, o.id, { kind: 'area' })?.includes('linked under')).sort((a, b) => (mapSort(a) === likely?.on ? 0 : 1) - (mapSort(b) === likely?.on ? 0 : 1) || (mapSort(a) === 'planet' ? 0 : 1) - (mapSort(b) === 'planet' ? 0 : 1) || a.sort_order - b.sort_order) : []), [spaceId]);
  // (D496) What is chosen and typed is kept as it is typed, for this map: ×, Escape and a click beside close the window
  // and lose nothing; only Cancel throws it away.
  const form = useForm('link-map', spaceId);
  const [onId, setOnId] = useField(form, 'on', (onSpaceId && wider.some((o) => o.id === onSpaceId) ? onSpaceId : null) ?? now?.on.id ?? wider[0]?.id ?? '', (id) => wider.some((o) => o.id === id));
  // (D530, mapstudio-42) A map dragged onto another: that one, whatever was kept from before.
  useEffect(() => { if (onSpaceId && wider.some((o) => o.id === onSpaceId) && onId !== onSpaceId) setOnId(onSpaceId); }, [onSpaceId]);
  const [kindAsked, setKind] = useField<LinkKind>(form, 'kind', now?.link.kind ?? likely?.kind ?? 'city');
  // (Null: nothing typed yet, the likeliest name stands there.)
  const [typed, setName] = useField<string | null>(form, 'name', nowThing?.name ?? null);
  // (D451) On a solar system of the user's own: one that is there, or a new planet or moon added with the link.
  const [whichAsked, setWhich] = useField<string | null>(form, 'which', null);
  const [newName, setNewName] = useField<string | null>(form, 'newName', null);
  const [newOrbit, setNewOrbit] = useField<OrbitForm | null>(form, 'newOrbit', null);
  const close = () => s.closeKept('link-map', spaceId, form.changed, { linkFor: null });
  const cancel = () => { form.done(); shut(); };
  const made = cancel;
  if (!sp) return null;
  const on = w.get('map_space', onId);
  const kinds = on ? linkKindsFor(sp, on) : [];
  const kind = kinds.includes(kindAsked) ? kindAsked : kinds[0] ?? kindAsked, space = spaceKind(kind), part = kind === 'part';
  const read = on && !part ? thingsOf(kind, on, () => s.notify()) : [];
  const things = (read ?? []).slice().sort((a, b) => a.name.localeCompare(b.name));
  // The likeliest: the thing of the map's own name; the Earth for a map of the Earth; a star map's or a galaxy's home.
  const guess = things.find((t) => same(t.name, sp.name))?.name
    ?? (kind === 'body' && globeScope(sp) === 'earth' ? things.find((t) => t.name === 'Earth')?.name : undefined)
    ?? (kind === 'star' || kind === 'system' ? things.find((t) => t.id === '0')?.name : undefined)
    // (D530, dialogs-41) Else nothing typed: the places there are offered in the box's list, none made up.
    ?? '';
  const name = typed ?? guess;
  const found = things.find((t) => same(t.name, name)) ?? null;
  const low = name.trim().toLowerCase();
  const matches = low ? things.filter((t) => t.name.toLowerCase().includes(low)).sort((a, b) => Number(!b.name.toLowerCase().startsWith(low)) - Number(!a.name.toLowerCase().startsWith(low))).slice(0, 8) : [];
  const word = KIND_WORDS[kind];
  const list = kind === 'city' ? 'People and cities' : 'Countries';
  // A new planet (or a moon of one of its planets) of a solar system of the user's own, on the orbit the map has in
  // its own description if it is a planet of the planet maker, else on the usual.
  const ownSys = on && kind === 'body' ? ownSystemOn(on) : null;
  const which = !ownSys ? '' : whichAsked && (whichAsked.startsWith('new') || things.some((t) => t.id === whichAsked)) ? whichAsked : found && typed === null ? found.id : now && nowThing?.body !== undefined && things.some((t) => t.id === String(nowThing.body)) ? String(nowThing.body) : 'new:planet';
  const fresh = !!ownSys && which.startsWith('new'), freshKind = which.startsWith('new:moon') ? 'moon' as const : 'planet' as const, freshAround = freshKind === 'moon' ? Number(which.split(':')[2]) : 0;
  const mine = bodyOfMap(sp);
  const extra: OrbitExtra | undefined = freshKind === 'planet' && mine.orbit.au ? { id: 'map', name: `Its own orbit, from its planet settings (${Number(mine.orbit.au.toPrecision(4))} au)`, orbit: orbitOf({ ...usualOrbit('planet'), ...mine.orbit, peri: 0, start: 0 }) } : undefined;
  const orbitF = newOrbit ?? orbitForm(freshKind, extra ? extra.orbit : usualOrbit(freshKind), extra);
  const freshBody: NewBody = { kind: freshKind, name: newName ?? sp.name, ...(freshKind === 'moon' ? { around: freshAround } : {}), orbit: orbitFromForm(freshKind, orbitF, extra) as OwnOrbit, radiusKm: mine.radiusKm };
  const freshWhole = ownSys && fresh ? { ...bodyFrom(ownSys, freshBody), id: -1 } : null;
  const freshProblem = ownSys && freshWhole ? bodyProblem(ownSys, freshWhole) : null;
  const can = !!on && (fresh ? !freshProblem : part || (ownSys ? things.some((t) => t.id === which) : !!name.trim() && ((kind !== 'area' && !space) || !!found)));
  const go = () => {
    if (!on || !can) return;
    if (ownSys) {
      const there = things.find((t) => t.id === which);
      const ok = fresh ? s.execute((wd) => linkMapAsNewBody(wd, { spaceId: sp.id, on: on.id, body: freshBody })) : there ? s.execute((wd) => linkMap(wd, { spaceId: sp.id, on: on.id, link: { kind, body: Number(there.id), name: there.name } })) : undefined;
      if (ok) made();
      return;
    }
    const done = part ? s.execute((wd) => linkMap(wd, { spaceId: sp.id, on: on.id, link: { kind: 'part', name } }))
      : found
      ? s.execute((wd) => linkMap(wd, { spaceId: sp.id, on: on.id, link: space ? { kind, body: Number(found.id), name: found.name } : kind === 'area' ? { kind, feature: found.id } : { kind, entity: found.id } }))
      : !space && kind !== 'area' ? s.execute((wd) => linkMapToNew(wd, { spaceId: sp.id, on: on.id, kind: kind as 'city' | 'country', name })) : undefined;
    if (!done) return;
    made();
  };
  return (
    <Modal title="Link this map" onClose={close}>
      <div className="link-form" data-testid="link-dialog">
        <LeftOff draft={form} />
        <p className="link-sentence"><b>{sp.name}</b> is…</p>
        {/* (D550, views-93) The map first: the kinds offered depend on it. (views-94) One kind only: said plainly. */}
        <label>{space ? 'Of the map' : part ? 'In the map' : 'On the map'}
          <select value={onId} onChange={(e) => { setOnId(e.target.value); setName(null); }} data-testid="link-on">
            {wider.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </label>
        <label>What it is
          {kinds.length < 2 ? <span className="link-kind-one" data-testid="link-kind" data-value={kind}>{LINK_KIND_NAMES[kind]}</span>
            : <select value={kind} onChange={(e) => { setKind(e.target.value as LinkKind); setName(null); }} data-testid="link-kind">
              {kinds.map((k) => <option key={k} value={k}>{LINK_KIND_NAMES[k]}</option>)}
            </select>}
        </label>
        {ownSys && <>
          <label>Which one
            <select value={which} onChange={(e) => { setWhich(e.target.value); setNewOrbit(null); }} data-testid="link-which">
              <option value="new:planet">A new planet (added to {on?.name})</option>
              {ownSys.bodies.filter((b) => b.kind === 'planet').map((b) => <option key={`m${b.id}`} value={`new:moon:${b.id}`}>A new moon of {b.name}</option>)}
              {things.map((t) => <option key={t.id} value={t.id}>{t.name} (there already)</option>)}
            </select>
          </label>
          {fresh && freshWhole && <>
            <label>Its name there<input value={newName ?? sp.name} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') go(); }} data-testid="link-new-name" /></label>
            <OrbitFields kind={freshKind} form={orbitF} set={setNewOrbit} sys={ownSys} body={freshWhole} extra={extra} />
          </>}
        </>}
        {!ownSys && <label>{part ? 'What it is there (optional)' : `Which ${word}`}
          {/* (D548, views-38; D550, views-95, views-96) A box to type in, with the names that hold what is typed (all of
              them searched) and a new one as a choice of its own; Enter takes the first that matches. */}
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { if (!found && matches.length) setName(matches[0].name); else go(); } }} placeholder={part ? 'A rogue planet, a station, a realm…' : `The ${word}'s name`} data-testid="link-name" />
        </label>}
        {!ownSys && !part && typed !== null && !found && name.trim() && <div className="link-matches" data-testid="link-matches">
          {matches.map((t) => <button key={t.id} className="link" onClick={() => setName(t.name)}>{t.name}</button>)}
          {!space && kind !== 'area' && <button className="link" onClick={go} data-testid="link-new">+ New {word} “{name.trim()}”</button>}
        </div>}
        <p className="muted small-note" data-testid="link-note">
          {ownSys ? (fresh ? freshProblem ?? `“${(newName ?? sp.name).trim()}” is added to ${on?.name} as a new ${freshKind}, ${Math.round(mine.radiusKm).toLocaleString('en-GB')} km in radius as this map is, and this map is linked to it.` : `This map is linked to “${things.find((t) => t.id === which)?.name ?? ''}” of ${on?.name}.`)
            : part ? `Linked as a place of its own: tied to nothing on ${on?.name ?? 'that map'}, it stands under it in your Maps list and opens from there.${on ? globeNote(w, sp, on) : ''}`
            : space && !read ? `Reading the stars of ${on?.name ?? 'that map'}…`
            : !name.trim() ? `Type its name, or choose one of the ${things.length.toLocaleString()} ${space ? 'in' : 'on'} ${on?.name ?? 'that map'}.`
            : space ? (found ? `“${found.name}” is in ${on?.name}: this map is linked to it.${globeNote(w, sp, on ?? null)}` : `Nothing called “${name.trim()}” is in ${on?.name}. Choose one from its list.`)
            : found ? (kind === 'area' ? `“${found.name}” is an area drawn on ${on?.name}: this map is linked to it.` : `“${found.name}” is in your ${list} list: this map is linked to it.`)
            : kind === 'area' ? `No area called “${name.trim()}” is drawn on ${on?.name}. Draw it there first (a layer of areas), then link it here.`
            : `“${name.trim()}” is new: it is added to your ${list} list, and you can place it on ${on?.name} when you wish.`}
          {!ownSys && (part ? (on ? globeTip(w, sp, on) : null) : space && found ? globeTip(w, sp, on ?? null) : null)}
        </p>
        <div className="modal-actions"><button onClick={cancel} data-testid="link-cancel">Cancel</button><button className="primary" disabled={!can} onClick={go} data-testid="link-ok">{!ownSys && !part && !space && kind !== 'area' && !found && name.trim() ? `Link and add the ${word} “${name.trim()}”` : 'Link'}</button></div>
      </div>
    </Modal>
  );
}

/** What a link will do for the globes of the map and of those under it, said before it is made (D442, D450). */
function globeNote(w: NonNullable<typeof store.world>, sp: MapSpaceRow, on: MapSpaceRow | null): string {
  if (!on) return '';
  const to = globeReach(w, on), st = spaceSettingsOf(on);
  // (D1170) A planet of a solar system of the user's own is seen in it.
  if (mapSort(sp) === 'planet' && globeScope(sp) === 'invented') return st?.own ? ` Its globe then shows ${on.name} round it: you can fly from one world to the next.` : '';
  // (D1185) A solar system of the user's own goes out to the star map or the galaxy itself.
  if (spaceSettingsOf(sp)?.own) return mapSort(on) === 'stars' || mapSort(on) === 'galaxy' ? ` Its globe can then go out to ${on.name}.` : '';
  if (to !== 'moon' && widerReach(globeReach(w, sp), to) !== globeReach(w, sp)) return ` ${mapSort(sp) === 'planet' ? 'Its globe' : 'The globes under it'} can then go ${REACH_WORDS[to]}.`;
  return '';
}

/** (D564) What a link cannot do for the globes, in a "?" beside the note (it was a bracket in the note itself). */
function globeTip(w: NonNullable<typeof store.world>, sp: MapSpaceRow, on: MapSpaceRow | null) {
  if (!on) return null;
  const to = globeReach(w, on), st = spaceSettingsOf(on);
  const words = mapSort(sp) === 'planet' && globeScope(sp) === 'invented' ? (to === 'moon' || st?.own ? '' : 'Its globe goes out along these links once the planet is in a solar system of your own.')
    : spaceSettingsOf(sp)?.own ? ''
    : to !== 'moon' && widerReach(globeReach(w, sp), to) !== globeReach(w, sp) ? ''
    : mapSort(on) === 'stars' && st?.catalogue !== 'nearby' ? 'The globes of your own solar systems go out to it; the Earth’s shows the real stars.'
    : mapSort(on) === 'galaxy' && (st?.galaxy?.kind ?? 'milkyway') !== 'milkyway' ? 'The globes of your own solar systems go out to it; the Earth’s shows the real Milky Way.' : '';
  return words ? <Help text={words} /> : null;
}

const SIZES: Array<{ id: string; name: string; km: [number, number] | null }> = [
  { id: 'city', name: 'City, 20 × 14 km', km: [20, 14] },
  { id: 'region', name: 'Region, 500 × 350 km', km: [500, 350] },
  { id: 'own', name: 'Own size…', km: null },
];

function CreateMapOf({ thing, on, close }: { thing: LinkThing; on: string; close: () => void }) {
  const s = useStore(), w = s.world!;
  const onSp = w.get('map_space', on), kind = kindOfThing(w, thing, onSp);
  const named = thingName(w, thing);
  const [name, setName] = useState(named);
  const [size, setSize] = useState(kind === 'city' ? 'city' : 'region');
  const [own, setOwn] = useState<[string, string]>(['50', '35']);
  // (A flat map of a country, a city or an area: a planet's, a solar system's or a star map's is made in the gallery.)
  if (!kind || !onSp || spaceKind(kind)) return null;
  const km = SIZES.find((x) => x.id === size)?.km ?? [Number(own[0]), Number(own[1])] as [number, number];
  const ok = !!name.trim() && km[0] > 0 && km[1] > 0 && Math.max(km[0], km[1]) <= 5000;
  const go = (open = true) => {
    if (!ok) return;
    const link = linkTo(kind, thing);
    const id = s.execute((wd) => createFlatPlan(wd, { name: name.trim(), width: km[0] * 1000, height: km[1] * 1000, link: { on, link } }));
    if (!id) return;
    close();
    if (!open) { s.result(`“${name.trim()}” made, linked to ${named}.`); return; }
    // (As a flat map made in the gallery, D381: in Map Studio, on the build bar's first step.)
    const before = s.spaceId;
    if (s.pageNow() !== 'map') s.setPage('map');
    s.leaveGlobe();
    s.set({ spaceId: id, layerId: s.world!.all('layer').find((l) => l.space_id === id && l.kind === 'partition')?.id ?? s.world!.all('layer').find((l) => l.space_id === id)?.id ?? '', selection: null, presentCamera: null, tool: 'build', flatTool: { ...s.flatTool, step: 'ground' }, flatDraft: [] });
    s.mapChanged(before);
  };
  return (
    <Modal title={`A map of ${named}`} onClose={close}>
      <div className="link-form" data-testid="link-create-dialog">
        <label>Name<input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') go(true); }} data-testid="link-create-name" /></label>
        <label>Size
          <select value={size} onChange={(e) => setSize(e.target.value)} data-testid="link-create-size">{SIZES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        </label>
        {size === 'own' && (
          <div className="link-own-size">
            <label>Width, km<input type="number" min="0.01" max="5000" step="any" value={own[0]} onChange={(e) => setOwn([e.target.value, own[1]])} data-testid="link-create-width" /></label>
            <label>Height, km<input type="number" min="0.01" max="5000" step="any" value={own[1]} onChange={(e) => setOwn([own[0], e.target.value])} data-testid="link-create-height" /></label>
          </div>
        )}
        <p className="muted small-note">A new flat map, blank, linked as {LINK_KIND_NAMES[kind]} on {onSp.name}: <b>{named}</b>.</p>
        {/* (D550, views-97) Made and left here, or made and opened in Map Studio. */}
        <div className="modal-actions"><button onClick={close}>Cancel</button><button disabled={!ok} onClick={() => go(false)} data-testid="link-create-stay" title="Make it and stay here: it is in the Maps list and in its Properties">Create</button><button className="primary" disabled={!ok} onClick={() => go(true)} data-testid="link-create-ok">Create and open</button></div>
      </div>
    </Modal>
  );
}

function AttachMapTo({ thing, on, close }: { thing: LinkThing; on: string; close: () => void }) {
  const s = useStore(), w = s.world!;
  const onSp = w.get('map_space', on), kind = kindOfThing(w, thing, onSp);
  const named = thingName(w, thing);
  const link = kind ? linkTo(kind, thing) : null;
  const mine = new Set(mapsOfThing(w, thing, on).map((m) => m.id));
  const maps = link && onSp ? w.all('map_space').filter((m) => !mine.has(m.id) && !linkProblem(w, m, on, link)).sort((a, b) => a.sort_order - b.sort_order) : [];
  const [id, setId] = useState(maps.find((m) => same(m.name, named))?.id ?? maps.find((m) => !linkOf(w, m))?.id ?? maps[0]?.id ?? '');
  if (!kind || !onSp || !link) return null;
  const space = spaceKind(kind), sort = kind === 'body' ? 'planet map' : kind === 'star' ? 'solar-system map' : kind === 'system' ? 'star map' : 'flat map';
  const chosen = maps.find((m) => m.id === id), had = chosen ? linkOf(w, chosen) : null;
  const go = () => { if (chosen && s.execute((wd) => linkMap(wd, { spaceId: chosen.id, on, link }))) close(); };
  return (
    <Modal title={`Link a map to ${named}`} onClose={close}>
      <div className="link-form" data-testid="link-attach-dialog">
        {maps.length > 0 ? <>
          <label>Which map is {named}
            <select value={id} onChange={(e) => setId(e.target.value)} data-testid="link-attach-map">
              {maps.map((m) => <option key={m.id} value={m.id}>{m.name} · {mapWords(m)}{linkOf(w, m) ? ' · linked already' : ''}</option>)}
            </select>
          </label>
          <p className="muted small-note" data-testid="link-attach-note">{chosen ? <>“{chosen.name}” becomes {LINK_KIND_NAMES[kind]} {space ? 'of' : 'on'} {onSp.name}: <b>{named}</b>.{had ? ` Its link now (${linkText(w, chosen)}) is replaced.` : ''}{space ? globeNote(w, chosen, onSp) : ''}{space && globeTip(w, chosen, onSp)}</> : null}</p>
        </> : <p className="muted" data-testid="link-attach-none">No {sort} of this project can be linked to it. {space ? 'Make one first (+ Map in the Maps list), then link it here.' : 'Create a map instead.'}</p>}
        <div className="modal-actions">
          <button onClick={close}>Cancel</button>
          {!maps.length && !space && <button onClick={() => s.askLink({ mode: 'create', thing, on })} data-testid="link-attach-create">Create a map of it…</button>}
          <button className="primary" disabled={!chosen} onClick={go} data-testid="link-attach-ok">Link</button>
        </div>
      </div>
    </Modal>
  );
}
