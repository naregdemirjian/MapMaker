// Links between maps (D398; the plan D395): the window that makes one, what a map's and a thing's Properties say of
// them, and the crumb beside the map's name. One sentence everywhere: "this map is ⟨a thing⟩ on ⟨another map⟩".
import { useMemo, useState } from 'react';
import { useStore, store } from '../store.ts';
import { Modal } from './Dialogs.tsx';
import { PropGroup } from '../shell/Group.tsx';
import { createFlatPlan, flatSizeText } from '../../domain/flat.ts';
import { linkMap, linkMapToNew, unlinkMap, linkOf, linkThing, linkText, linkKindsFor, linkProblem, linkTo, linkJoin, thingName, spaceKind, mapsOfThing, mapsOn, kindOfThing, mapSort, globeReach, LINK_KIND_NAMES, MAP_SORT_NAMES, type LinkThing, type LinkKind, type MapSort } from '../../domain/links.ts';
import { spaceScene } from '../../space/scene.ts';
import { spaceSettingsOf } from '../../world-model/world-settings.ts';
import { mapOfThing, openThingOf, placeThingOf, thingOnMap } from '../link-actions.ts';
import { globeScope } from '../map-views.ts';
import type { MapSpaceRow } from '../../world-model/schema.ts';

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Beside the map's name in the studios' bar: what this map is on another, one click from there. */
export function MapCrumb() {
  const s = useStore(), w = s.world!;
  const sp = w.get('map_space', s.spaceId), l = sp ? linkOf(w, sp) : null;
  if (!sp || !l) return null;
  const thing = linkThing(w, l.link);
  return (
    <button className="map-crumb" title={`${sp.name} is ${linkText(w, sp)}. Click to open “${l.on.name}”${thing ? ` at ${thing.name}` : ''}.`} onClick={() => openThingOf(sp.id)} data-testid="map-crumb">
      {spaceKind(l.link.kind) && thing ? thing.name : LINK_KIND_NAMES[l.link.kind]} {spaceKind(l.link.kind) ? 'in' : 'on'} <b>{l.on.name}</b> <span aria-hidden="true">↗</span>
    </button>
  );
}

/** What a map standing alone is told it can be linked as, by its sort (a galaxy is the widest: nothing). */
const ALONE: Partial<Record<MapSort, { say: string; none: string }>> = {
  flat: { say: 'Link it to say what it is on another map: a city, a country or an area there.', none: 'There is no planet map or wider flat map in this project to link it to yet.' },
  planet: { say: 'Link it to say which planet or moon of a solar system it is: its globe can then be left outward into that system.', none: 'There is no solar-system map in this project to link it to yet.' },
  solar: { say: 'Link it to say which star of a star map it is: its planets’ globes can then be left outward to the stars.', none: 'There is no star map in this project to link it to yet.' },
  stars: { say: 'Link it to say which star system of a galaxy it is: the globes linked under it can then be left outward to the galaxy.', none: 'There is no galaxy map in this project to link it to yet.' },
};
/** How far a planet's globe can be left, in words. */
const REACH_WORDS = { moon: 'no further than its Moon', solar: 'out to the solar system', stars: 'out to the solar system and the stars', galaxy: 'out to the solar system, the stars and the galaxy' };

/** In a map's Properties (nothing chosen): what this map is on another, and the maps of its own places. */
export function MapLinkGroup() {
  const s = useStore(), w = s.world!;
  const sp = w.get('map_space', s.spaceId);
  if (!sp) return null;
  const l = linkOf(w, sp), below = mapsOn(w, sp.id);
  const sort = mapSort(sp), alone = ALONE[sort];
  if (!alone && !l && !below.length) return null;
  const reach = globeReach(w, sp);
  const wider = w.all('map_space').filter((o) => o.id !== sp.id && linkKindsFor(sp, o).length > 0 && !linkProblem(w, sp, o.id, { kind: 'area' })?.includes('linked under'));
  const thing = l ? linkThing(w, l.link) : null;
  const placed = l ? thingOnMap(sp) : null;
  return (
    <PropGroup id="map:link" title="Links to other maps">
      {l && <>
        <div className="link-now" data-testid="map-link-now">This map is {thing ? <b>{thing.name}</b> : <i>something no longer there</i>}, {LINK_KIND_NAMES[l.link.kind]} {linkJoin(l.link.kind)} <b>{l.on.name}</b>.</div>
        <div className="link-actions">
          <button className="link" onClick={() => openThingOf(sp.id)} data-testid="map-link-open">Open {l.on.name}</button>
          {placed === false && <button className="link" onClick={() => placeThingOf(sp.id)} data-testid="map-link-place" title={l.link.kind === 'city' ? `${thing?.name} is in the Places list but not on ${l.on.name} yet` : `${thing?.name} is in the Countries list but has no land on ${l.on.name} at this date`}>Place it on {l.on.name}</button>}
          <button className="link" onClick={() => s.askLink({ mode: 'map', spaceId: sp.id })} data-testid="map-link-change">Change…</button>
          <button className="link" onClick={() => s.execute((wd) => unlinkMap(wd, sp.id))} data-testid="map-link-unlink" title="Takes the link away and nothing else: both maps and the thing stay">Unlink</button>
        </div>
        {sort === 'planet' && <div className="muted small-note" data-testid="map-link-globe">{globeScope(sp) === 'invented'
          ? 'The globe of a planet of your own does not go out past its sky yet.'
          : `On its globe (View › Globe) you can now go ${REACH_WORDS[reach]}.`}</div>}
      </>}
      {!l && alone && <>
        <div className="muted">This map stands alone. {alone.say}</div>
        <button className="link" disabled={!wider.length} onClick={() => s.askLink({ mode: 'map', spaceId: sp.id })} data-testid="map-link">This map is…</button>
        {!wider.length && <div className="muted small-note">{alone.none}</div>}
      </>}
      {below.length > 0 && <>
        <div className="link-below-head muted">{sort === 'planet' || sort === 'flat' ? 'Maps of its places' : sort === 'solar' ? 'Maps of its planets and moons' : sort === 'stars' ? 'Maps of its stars' : 'Maps of its star systems'}</div>
        {below.map((m) => (
          <div key={m.id} className="thing-map-row" data-testid={`map-below-${m.name}`}>
            <span className="thing-map-name">{m.name}<span className="muted"> · {linkText(w, m).replace(` ${linkJoin(linkOf(w, m)!.link.kind)} ${sp.name}`, '')}</span></span>
            <button className="link" onClick={() => s.openMap(m.id)} data-testid={`map-below-open-${m.name}`}>Open</button>
          </div>
        ))}
      </>}
    </PropGroup>
  );
}

/** A map in a few words, in a list of maps: a flat map's size, another's sort. */
const mapWords = (m: MapSpaceRow): string => (mapSort(m) === 'flat' ? flatSizeText(m) : MAP_SORT_NAMES[mapSort(m)]);

/**
 * In the Properties of a country, a city or an area: its own maps; a new one; one that exists linked to it. Of a
 * planet, a moon, a star or a star system of a space map (D399): its maps, and one that exists linked to it (a planet
 * map, a solar system and a star map are made in the gallery, each with its own choices).
 */
export function ThingMaps({ thing }: { thing: LinkThing }) {
  const s = useStore(), w = s.world!;
  const on = mapOfThing(thing), kind = kindOfThing(w, thing, on);
  if (!kind || !on) return null;
  const maps = mapsOfThing(w, thing, on.id), space = 'body' in thing;
  return (
    <PropGroup id="thing:maps" title="Its map">
      {!maps.length && <div className="muted">No map of its own yet.</div>}
      {maps.map((m) => {
        const l = linkOf(w, m)!;
        return (
          <div key={m.id} className="thing-map-row" data-testid={`thing-map-${m.name}`}>
            <span className="thing-map-name">{m.name}<span className="muted"> · {mapWords(m)}{l.on.id !== on.id ? ` · on ${l.on.name}` : ''}</span></span>
            <button className="link" onClick={() => s.openMap(m.id)} data-testid={`thing-map-open-${m.name}`}>Open</button>
          </div>
        );
      })}
      <div className="link-actions">
        {!space && <button className="link" onClick={() => s.askLink({ mode: 'create', thing, on: on.id })} data-testid="thing-map-create" title="A new flat map named after it, linked to it, and opened">Create a map…</button>}
        <button className="link" onClick={() => s.askLink({ mode: 'attach', thing, on: on.id })} data-testid="thing-map-attach" title={space ? `A map of this project that exists already: ${kind === 'body' ? 'a planet map' : kind === 'star' ? 'a solar system' : 'a star map'}` : 'A flat map of this project that exists already'}>Link a map…</button>
      </div>
    </PropGroup>
  );
}

/** The link window: from the closer map, or from a thing (a new map of it, or one that exists). */
export function LinkDialog() {
  const s = useStore();
  const ask = s.linkFor, close = () => s.set({ dialog: null, linkFor: null });
  if (!ask || !s.world) return null;
  return ask.mode === 'map' ? <LinkFromMap spaceId={ask.spaceId} close={close} /> : ask.mode === 'create' ? <CreateMapOf thing={ask.thing} on={ask.on} close={close} /> : <AttachMapTo thing={ask.thing} on={ask.on} close={close} />;
}

/**
 * The things of a kind a map can be on the wider map: the project's cities or countries, that map's areas; a space
 * map's planets and moons, stars or star systems (D399; null while its stars are still being read).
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

const KIND_WORDS: Record<LinkKind, string> = { city: 'city', country: 'country', area: 'area', body: 'planet or moon', star: 'star', system: 'star system' };

function LinkFromMap({ spaceId, close }: { spaceId: string; close: () => void }) {
  const s = useStore(), w = s.world!;
  const sp = w.get('map_space', spaceId);
  const now = sp ? linkOf(w, sp) : null, nowThing = now ? linkThing(w, now.link) : null;
  const wider = useMemo(() => (sp ? w.all('map_space').filter((o) => o.id !== sp.id && linkKindsFor(sp, o).length > 0 && !linkProblem(w, sp, o.id, { kind: 'area' })?.includes('linked under')).sort((a, b) => (mapSort(a) === 'planet' ? 0 : 1) - (mapSort(b) === 'planet' ? 0 : 1) || a.sort_order - b.sort_order) : []), [spaceId]);
  const [onId, setOnId] = useState(now?.on.id ?? wider[0]?.id ?? '');
  const [kindAsked, setKind] = useState<LinkKind>(now?.link.kind ?? 'city');
  // (Null: nothing typed yet, the likeliest name stands there.)
  const [typed, setName] = useState<string | null>(nowThing?.name ?? null);
  if (!sp) return null;
  const on = w.get('map_space', onId);
  const kinds = on ? linkKindsFor(sp, on) : [];
  const kind = kinds.includes(kindAsked) ? kindAsked : kinds[0] ?? kindAsked, space = spaceKind(kind);
  const read = on ? thingsOf(kind, on, () => s.notify()) : [];
  const things = (read ?? []).slice().sort((a, b) => a.name.localeCompare(b.name));
  // The likeliest: the thing of the map's own name; the Earth for a map of the Earth; a star map's or a galaxy's home.
  const guess = things.find((t) => same(t.name, sp.name))?.name
    ?? (kind === 'body' && globeScope(sp) === 'earth' ? things.find((t) => t.name === 'Earth')?.name : undefined)
    ?? (kind === 'star' || kind === 'system' ? things.find((t) => t.id === '0')?.name : undefined)
    ?? (space ? '' : sp.name);
  const name = typed ?? guess;
  const found = things.find((t) => same(t.name, name)) ?? null;
  const word = KIND_WORDS[kind];
  const list = kind === 'city' ? 'Places' : 'Countries';
  const can = !!on && !!name.trim() && ((kind !== 'area' && !space) || !!found);
  const go = () => {
    if (!on || !can) return;
    const done = found
      ? s.execute((wd) => linkMap(wd, { spaceId: sp.id, on: on.id, link: space ? { kind, body: Number(found.id), name: found.name } : kind === 'area' ? { kind, feature: found.id } : { kind, entity: found.id } }))
      : !space && kind !== 'area' ? s.execute((wd) => linkMapToNew(wd, { spaceId: sp.id, on: on.id, kind: kind as 'city' | 'country', name })) : undefined;
    if (!done) return;
    close();
  };
  return (
    <Modal title="Link this map" onClose={close}>
      <div className="link-form" data-testid="link-dialog">
        <p className="link-sentence"><b>{sp.name}</b> is…</p>
        <label>What it is
          <select value={kind} onChange={(e) => { setKind(e.target.value as LinkKind); setName(null); }} disabled={kinds.length < 2} data-testid="link-kind">
            {kinds.map((k) => <option key={k} value={k}>{LINK_KIND_NAMES[k]}</option>)}
          </select>
        </label>
        <label>{space ? 'Of the map' : 'On the map'}
          <select value={onId} onChange={(e) => { setOnId(e.target.value); setName(null); }} data-testid="link-on">
            {wider.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </label>
        <label>Which {word}
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') go(); }} list="link-things" placeholder={`The ${word}'s name`} data-testid="link-name" />
          <datalist id="link-things">{things.slice(0, 2000).map((t) => <option key={t.id} value={t.name} />)}</datalist>
        </label>
        <p className="muted small-note" data-testid="link-note">
          {space && !read ? `Reading the stars of ${on?.name ?? 'that map'}…`
            : !name.trim() ? `Type its name, or choose one of the ${things.length.toLocaleString()} ${space ? 'in' : 'on'} ${on?.name ?? 'that map'}.`
            : space ? (found ? `“${found.name}” is in ${on?.name}: this map is linked to it.${globeNote(w, sp, on ?? null)}` : `Nothing called “${name.trim()}” is in ${on?.name}. Choose one from its list.`)
            : found ? (kind === 'area' ? `“${found.name}” is an area drawn on ${on?.name}: this map is linked to it.` : `“${found.name}” is in your ${list} list: this map is linked to it.`)
            : kind === 'area' ? `No area called “${name.trim()}” is drawn on ${on?.name}. Draw it there first (a layer of areas), then link it here.`
            : `“${name.trim()}” is new: it is added to your ${list} list, and you can place it on ${on?.name} when you wish.`}
        </p>
        <div className="modal-actions"><button onClick={close}>Cancel</button><button className="primary" disabled={!can} onClick={go} data-testid="link-ok">Link</button></div>
      </div>
    </Modal>
  );
}

/** What a link outward will do for the globes under it, said before it is made (D399). */
function globeNote(w: NonNullable<typeof store.world>, sp: MapSpaceRow, on: MapSpaceRow | null): string {
  if (!on) return '';
  const sort = mapSort(sp), to = mapSort(on), st = spaceSettingsOf(on);
  if (sort === 'planet') return globeScope(sp) === 'invented' ? ' (The globe of a planet of your own does not go out past its sky yet.)' : ' Its globe can then be left outward into that system.';
  if (to === 'stars') return st?.catalogue === 'nearby' ? ' The globes of its planets can then go on out to the stars.' : ' (The globes show the real stars far out, so they do not go on to a star map of your own.)';
  if (to === 'galaxy') return (st?.galaxy?.kind ?? 'milkyway') === 'milkyway' ? ' The globes linked under it can then go on out to the galaxy.' : ' (The globes show the real Milky Way far out, so they do not go on to a galaxy of your own.)';
  return '';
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
  const go = () => {
    if (!ok) return;
    const link = linkTo(kind, thing);
    const id = s.execute((wd) => createFlatPlan(wd, { name: name.trim(), width: km[0] * 1000, height: km[1] * 1000, link: { on, link } }));
    if (!id) return;
    close();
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
        <label>Name<input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') go(); }} data-testid="link-create-name" /></label>
        <label>Size
          <select value={size} onChange={(e) => setSize(e.target.value)} data-testid="link-create-size">{SIZES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        </label>
        {size === 'own' && (
          <div className="link-own-size">
            <label>Width, km<input type="number" min="0.01" max="5000" step="any" value={own[0]} onChange={(e) => setOwn([e.target.value, own[1]])} data-testid="link-create-width" /></label>
            <label>Height, km<input type="number" min="0.01" max="5000" step="any" value={own[1]} onChange={(e) => setOwn([own[0], e.target.value])} data-testid="link-create-height" /></label>
          </div>
        )}
        <p className="muted small-note">A new flat map, blank, linked as {LINK_KIND_NAMES[kind]} on {onSp.name}: <b>{named}</b>. It opens in Map Studio once made.</p>
        <div className="modal-actions"><button onClick={close}>Cancel</button><button className="primary" disabled={!ok} onClick={go} data-testid="link-create-ok">Create map</button></div>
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
          <p className="muted small-note" data-testid="link-attach-note">{chosen ? <>“{chosen.name}” becomes {LINK_KIND_NAMES[kind]} {space ? 'of' : 'on'} {onSp.name}: <b>{named}</b>.{had ? ` Its link now (${linkText(w, chosen)}) is replaced.` : ''}{space ? globeNote(w, chosen, onSp) : ''}</> : null}</p>
        </> : <p className="muted" data-testid="link-attach-none">No {sort} of this project can be linked to it. {space ? 'Make one first (+ Map), then link it here.' : 'Create a map instead.'}</p>}
        <div className="modal-actions">
          <button onClick={close}>Cancel</button>
          {!maps.length && !space && <button onClick={() => s.askLink({ mode: 'create', thing, on })} data-testid="link-attach-create">Create a map…</button>}
          <button className="primary" disabled={!chosen} onClick={go} data-testid="link-attach-ok">Link</button>
        </div>
      </div>
    </Modal>
  );
}
