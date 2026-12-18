// The gallery of maps (D235): every kind of map there is, as cards by family (planets, flat maps, space; D354: families
// that open into choices of their own); the one chosen shows its settings, and Create makes it. A panel of Map Studio (from the New map dialog it
// replaces), in front when a project has no map yet; Map › New map… and the Maps list's "+ Map" open it.
import { useState, useEffect } from 'react';
// (start-47, D497: the number boxes here are the shared one, which waits for Enter or for the box to be left. Before,
// emptying a box put its smallest value back at once, so 300 typed after it became 2,300.)
import { NumberField } from '../inputs.tsx';
import { createFlatPlan } from '../../domain/flat.ts';
import { NewFlatForm, newFlatSize } from './FlatBuild.tsx';
import { useStore, store } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { gregorian, PRESENT_YEAR } from '../../core-time/index.ts';
import { isBaseEvent } from '../../world-model/schema.ts';
import { planetParamsOf, type PlanetParams } from '../../terrain/planet.ts';
import { spaceCamera } from '../../space/space-view.ts';
import { PlanetChooser, newSeed, Modal } from './Dialogs.tsx';
import { NewStarMapForm } from '../star/StarDialogs.tsx';
import { VIEWER } from '../shell/dock.ts';
import { GALAXY_BETA } from './GalaxyStudio.tsx';
import { readDraft } from '../drafts.ts';

export type MapKind = 'earth' | 'round' | 'paleo' | 'planet' | 'sim' | 'flat' | 'region' | 'city' | 'starworld' | 'stars' | 'solar' | 'customsolar' | 'invented' | 'milkyway' | 'galaxy';
/** A card of the gallery: a kind of map, or (`group`) a family of them whose cards open beneath it (D354). */
interface KindCard { id: MapKind | GroupId; name: string; blurb: string; icon: string; beta?: string }
type GroupId = 'newplanet' | 'starmap' | 'galaxies';

const PLANET_BETA = 'In beta: making planets is still being developed, because of how complex it is. What you make works and is kept, but the results will keep improving.';

/** The families that open into choices of their own (D354, the user's layout of 6 December 2026). */
export const GROUPS: Record<GroupId, { title: string; kinds: KindCard[] }> = {
  newplanet: { title: 'Create a new planet: how to begin', kinds: [
    { id: 'round', name: 'Blank map', blurb: 'A planet or moon of any size with nothing on it yet', icon: 'blank' },
    { id: 'planet', name: 'Generated map', blurb: 'Continents, seas and mountains shaped by sliders and choices, to look as you want', icon: 'planet' },
    { id: 'sim', name: 'Planet Studio', blurb: 'Its star, orbit, air and water described; its continents shaped over a history you can change', icon: 'sim' },
  ] },
  starmap: { title: 'Star map', kinds: [
    // (D482) The star maps of D452 to D481: flat, tiltable, with territories, routes, styles and shots of their own.
    { id: 'starworld', name: 'Star map with borders', blurb: 'Real or invented stars on a flat map you can tilt: powers and their borders through time, routes, styles and shots', icon: 'stars' },
    { id: 'stars', name: 'The stars around the Sun', blurb: 'Every known star within 50 light-years, in three dimensions', icon: 'stars' },
    { id: 'invented', name: 'Custom star map', blurb: 'An invented star map, made from a seed', icon: 'stars' },
  ] },
  galaxies: { title: 'Galaxies', kinds: [
    { id: 'milkyway', name: 'The Milky Way', blurb: 'The whole galaxy, its arms and best-known places, with star systems to hold', icon: 'galaxy' },
    { id: 'galaxy', name: 'Custom galaxy', blurb: 'A galaxy of your own: designed in the Galaxy Studio, or made at once from a few settings', icon: 'galaxy', beta: GALAXY_BETA },
  ] },
};

/** The kinds of map, by family, in the order of the gallery (D354). The ready-made places (D175) are no longer offered. */
export const GALLERY: Array<{ title: string; kinds: KindCard[] }> = [
  { title: 'Planets', kinds: [
    { id: 'earth', name: 'Earth', blurb: 'Today’s land, seas, lakes and rivers: a globe to draw history on', icon: 'earth' },
    { id: 'newplanet', name: 'Create a new planet', blurb: 'Blank, generated from sliders, or made in the Planet Studio', icon: 'planet', beta: PLANET_BETA },
    { id: 'paleo', name: 'Earth through time', blurb: 'Its continents, seas and mountains from 540 million years ago to today. In beta.', icon: 'paleo' },
  ] },
  { title: 'Flat', kinds: [
    { id: 'flat', name: 'Blank flat map', blurb: 'Seen from above, true to scale, any rectangle: ground, water, roads, buildings, symbols, names', icon: 'flat' },
    { id: 'region', name: 'Region', blurb: 'A flat map 500 × 350 km, blank', icon: 'flat' },
    { id: 'city', name: 'City', blurb: 'A flat map 20 × 14 km, blank', icon: 'flat' },
  ] },
  { title: 'Space', kinds: [
    { id: 'solar', name: 'Our solar system', blurb: 'The Sun and the planets where they are on the date viewed', icon: 'solar' },
    { id: 'customsolar', name: 'Custom solar system', blurb: 'Blank: your own stars, planets and moons, each on the orbit you give it', icon: 'solar' },
    { id: 'starmap', name: 'Star map', blurb: 'The stars around the Sun, or a star map of your own', icon: 'stars' },
    { id: 'galaxies', name: 'Galaxies', blurb: 'The Milky Way, or a galaxy of your own', icon: 'galaxy' },
  ] },
];
const isGroup = (id: string): id is GroupId => id in GROUPS;
const groupOf = (k: MapKind): GroupId | null => (Object.keys(GROUPS) as GroupId[]).find((g) => GROUPS[g].kinds.some((c) => c.id === k)) ?? null;
/** Every kind of map on offer, with its card. */
const ALL_KINDS = [...GALLERY.flatMap((sec) => sec.kinds), ...Object.values(GROUPS).flatMap((g) => g.kinds)].filter((k) => !isGroup(k.id));

const WORLD_PRESETS = [
  { name: 'Earth', km: 6371.0088 }, { name: 'Moon', km: 1737.4 }, { name: 'Mars', km: 3389.5 }, { name: 'Mercury', km: 2439.7 },
  { name: 'Venus', km: 6051.8 }, { name: 'Ganymede', km: 2634.1 }, { name: 'Titan', km: 2574.7 },
];
const isSpaceKind = (k: MapKind) => k === 'stars' || k === 'solar' || k === 'customsolar' || k === 'invented' || k === 'milkyway' || k === 'galaxy';
/** The width and height of a new flat map of each kind (km; D381: any rectangle). */
const FLAT_KM: Partial<Record<MapKind, [number, number]>> = { flat: [6, 4], region: [500, 350], city: [20, 14] };

/** A small picture of a kind of map, drawn in lines. */
function KindIcon({ icon }: { icon: string }) {
  const c = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6 };
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true" className="map-card-icon">
      {icon === 'earth' && <><circle cx="16" cy="16" r="12" {...c} /><path d="M9 11c3 1 4 4 7 3s3-4 6-3M8 20c3-1 5 2 8 1s4 2 7 1" {...c} /></>}
      {icon === 'paleo' && <><circle cx="16" cy="16" r="12" {...c} /><path d="M10 13c4-3 8 3 12 0M11 20c3 2 6-2 10 1" {...c} /><path d="M24 5l3-2M27 8l3-1" {...c} /></>}
      {icon === 'planet' && <><circle cx="16" cy="16" r="10" {...c} /><ellipse cx="16" cy="16" rx="15" ry="4.5" {...c} /></>}
      {icon === 'sim' && <><circle cx="16" cy="16" r="10" {...c} /><path d="M16 6v20M6 16h20M9 9l14 14" {...c} /></>}
      {icon === 'blank' && <circle cx="16" cy="16" r="12" {...c} strokeDasharray="3 2.5" />}
      {icon === 'region' && <><rect x="4" y="7" width="24" height="18" rx="2" {...c} /><path d="M7 21l6-7 5 5 3-3 5 5" {...c} /></>}
      {icon === 'flat' && <><rect x="5" y="5" width="22" height="22" {...c} /><path d="M5 12h22M5 19h22M12 5v22M19 5v22" {...c} strokeWidth={1} /></>}
      {icon === 'solar' && <><circle cx="16" cy="16" r="3" {...c} /><circle cx="16" cy="16" r="8" {...c} strokeWidth={1} /><circle cx="16" cy="16" r="13" {...c} strokeWidth={1} /><circle cx="24" cy="16" r="1.8" fill="currentColor" /><circle cx="7" cy="9" r="1.5" fill="currentColor" /></>}
      {icon === 'stars' && <path d="M8 8l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM22 6l.8 1.6 1.6.8-1.6.8L22 11l-.8-1.6-1.6-.8 1.6-.8zM20 20l1.2 2.4 2.4 1.2-2.4 1.2L20 27l-1.2-2.2-2.4-1.2 2.4-1.2z" {...c} />}
      {icon === 'galaxy' && <path d="M16 16c2-3 7-2 7 2s-5 8-10 6-7-9-3-14 13-5 15 1M16 16c-2 3-7 2-7-2" {...c} />}
    </svg>
  );
}

/** The gallery panel: the cards, the chosen kind's settings, and Create. */
/** (session-14) The kinds of map a story is set on (not the sky's, nor the Earth through geological time, nor a designed planet). */
const storyYear = (k: MapKind) => k === 'earth' || k === 'flat' || k === 'region' || k === 'city' || k === 'planet' || k === 'round';

export function MapGallery() {
  const s = useStore();
  // (A project with a map already: a blank planet chosen, its family open; a new project: the Earth.)
  const [kind, setKind] = useState<MapKind>(() => (s.onStarMap ? 'starworld' : s.world?.all('map_space').length ? 'round' : 'earth')); // (starmap-60) from a star map: a star map
  const [group, setGroup] = useState<GroupId | null>(() => groupOf(kind));
  const [name, setName] = useState('');
  // (mapstudio-82) After the first visit the explanations are short: two lines, with "More about this kind".
  const [seen] = useState(() => { try { return localStorage.getItem('mapmaker.gallery-seen') === '1'; } catch { return false; } });
  const [more, setMore] = useState(false);
  // (session-14) Optional: the year the story starts in; the map opens there, the time bar around it.
  const [startYear, setStartYear] = useState('');
  useEffect(() => () => { try { localStorage.setItem('mapmaker.gallery-seen', '1'); } catch { /* (no storage) */ } }, []);
  const [km, setKm] = useState('6371');
  const [inv, setInv] = useState({ seed: newSeed(), count: 300, radiusLy: 50, shape: 'sphere' as 'sphere' | 'disc' });
  const [gal, setGal] = useState({ seed: newSeed(), systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true });
  const [flatForm, setFlatForm] = useState({ width: '6', height: '4', unit: 'm', ownName: '', ownMetres: '', ground: true });
  const [planet, setPlanet] = useState<PlanetParams>(() => planetParamsOf({ seed: newSeed(), preset: 'earthlike' })!);
  const empty = !s.world?.all('map_space').length;
  const create = () => {
    // A simulated planet (D156) is described in the Planet Studio, which makes its map.
    if (kind === 'sim') { s.set({ dialog: 'planet-studio', studioSpaceId: null, studioName: name.trim() }); return; }
    // (A star map with borders is made by its own form, below.)
    if (kind === 'starworld') return;
    const id = kind === 'milkyway' || kind === 'galaxy'
      ? s.execute((w) => cmd.createSpaceMap(w, name.trim() || (kind === 'milkyway' ? 'The Milky Way' : 'A galaxy'), 'galaxy', undefined, { ...gal, kind: kind === 'milkyway' ? 'milkyway' : 'invented', seed: kind === 'milkyway' ? 1 : gal.seed }))
      : kind === 'stars' || kind === 'solar' || kind === 'customsolar' || kind === 'invented'
      ? s.execute((w) => cmd.createSpaceMap(w, name.trim() || (kind === 'solar' ? 'The solar system' : kind === 'customsolar' ? 'A solar system' : kind === 'invented' ? 'Invented stars' : 'Nearby stars'), kind === 'stars' ? 'nearby' : kind === 'customsolar' ? 'solar' : kind, kind === 'invented' ? inv : undefined, undefined, kind === 'customsolar'))
      : kind === 'flat' || kind === 'region' || kind === 'city'
      ? (() => { const size = newFlatSize(flatForm); if (!size) { s.toast('Give the map a width and a height (and its unit a name and a length).', 'refusal'); return null; } return s.execute((w) => createFlatPlan(w, { name: name.trim() || (kind === 'region' ? 'New region' : kind === 'city' ? 'New city' : 'New flat map'), ...size, ground: flatForm.ground })); })()
      : kind === 'paleo'
      ? s.execute((w) => cmd.createPaleoEarth(w, name.trim() || 'The Earth through time'))
      : kind === 'planet'
      ? s.execute((w) => cmd.createPlanet(w, name.trim() || 'New planet', Number(km), planet))
      : kind === 'earth'
      ? s.execute((w) => cmd.createWorld(w, name.trim() || 'Earth', 6371.0088, 'natural-earth'))
      : s.execute((w) => cmd.createWorld(w, name.trim() || 'New map', Number(km), 'none'));
    if (!id) return;
    const space = isSpaceKind(kind);
    const flat = kind === 'flat' || kind === 'region' || kind === 'city';
    s.set({ spaceId: id, layerId: s.world!.all('layer').find((l) => l.space_id === id && l.kind === 'partition')?.id ?? s.world!.all('layer').find((l) => l.space_id === id)?.id ?? '', selection: null, ...(space ? { tool: 'select' as const } : {}),
      // (D381) A new flat map opens on the build bar's first step; (flatcity-27) a new city on Layout, its streets first.
      ...(flat ? { tool: 'build' as const, flatTool: { ...s.flatTool, step: kind === 'city' ? 'layout' as const : 'ground' as const, ...(kind === 'city' ? { names: { ...s.flatTool.names, nk: 'district' } } : {}) }, flatDraft: [] } : {}) });
    // A map of space opens looking down at its plane at an angle, all of it in view.
    if (space) s.setCamera(spaceCamera());
    // The Earth through geological time (D134): its timeline from 540 million years ago to today, at Pangaea.
    if (kind === 'paleo') { s.fitTimeline(); s.setTime(gregorian.fromCivil({ year: PRESENT_YEAR - 250_000_000 })); }
    const y = Math.round(Number(startYear));
    if (storyYear(kind) && startYear.trim() && Number.isFinite(y)) {
      s.setTime(gregorian.fromCivil({ year: y }));
      const tl = s.timeline, empty = !s.world!.all('event').some((e) => !isBaseEvent(e.id));
      s.set({ timeline: empty ? { start: y - 100, end: y + 100 } : { start: Math.min(tl.start, y - 20), end: Math.max(tl.end, y + 20) } });
    }
    setStartYear('');
    setName('');
    if (s.dialog === 'new-world') s.set({ dialog: null });
    shown();
  };
  /** (D482) A star map with borders made: open on its own screen, in its Stars mode. */
  const openStar = (id: string) => {
    s.switchSpace(id);
    s.set({ dialog: null, mode: 'world', starMode: 'stars', starTool: 'select' });
    setName('');
    shown();
  };
  /** The map made: in front, where the gallery was. */
  const shown = () => store.openPanel(VIEWER);
  const pick = (k: MapKind) => {
    setKind(k);
    setGroup(groupOf(k));
    if (k === 'round') setKm('3000');
    if (k === 'planet') setKm('6371');
    if (k === 'flat' || k === 'region' || k === 'city') { const [fw, fh] = FLAT_KM[k] ?? [6, 4]; setFlatForm((f) => ({ ...f, width: String(fw), height: String(fh) })); }
  };
  /** A family's card opens its choices beneath, the first of them chosen (or the one already chosen in it). */
  const open = (g: GroupId) => { setGroup(g); if (groupOf(kind) !== g) pick(GROUPS[g].kinds[0].id as MapKind); };
  const card = (k: KindCard) => {
    const on = isGroup(k.id) ? group === k.id : k.id === kind;
    return (
      <label key={k.id} className={`map-card ${on ? 'on' : ''} ${isGroup(k.id) ? 'group' : ''}`} title={k.blurb}>
        {/* (The card is a choice like any other: its radio covers it.) */}
        <input type="radio" name={isGroup(k.id) ? 'map-group' : 'map-kind'} checked={on} onChange={() => (isGroup(k.id) ? open(k.id) : pick(k.id as MapKind))} data-testid={`new-map-${k.id}`} />
        <KindIcon icon={k.icon} />
        <span className="map-card-name">{k.name}{isGroup(k.id) && <span className="map-card-more" aria-hidden="true">{"\u00a0›"}</span>}{k.beta && <span className="beta" title={k.beta} data-testid={`beta-${k.id}`}>Beta <span className="beta-q">?</span></span>}</span>
        <span className="map-card-blurb" title={typeof k.blurb === 'string' ? k.blurb : undefined}>{k.blurb}</span>
      </label>
    );
  };
  return (
    <div className={`map-gallery ${seen && !more ? 'brief' : ''}`} data-testid="map-gallery">
      <div className="map-gallery-head">
        <h3>{empty ? 'Choose the first map of this project' : 'A new map'}</h3>
        <p className="muted">Each map has its own ground, layers and territorial history; events and countries are shared by the whole project.</p>
      </div>
      {GALLERY.map((sec) => (
        <section key={sec.title} className="map-gallery-section">
          <h4>{sec.title}</h4>
          <div className="map-cards" role="radiogroup" aria-label={sec.title}>{sec.kinds.map(card)}</div>
          {group && sec.kinds.some((k) => k.id === group) && (
            <div className="map-subgroup" data-testid={`new-map-group-${group}`}>
              <h5>{GROUPS[group].title}</h5>
              <div className="map-cards" role="radiogroup" aria-label={GROUPS[group].title}>{GROUPS[group].kinds.map(card)}</div>
            </div>
          )}
        </section>
      ))}
      <div className="map-gallery-form" data-testid="map-gallery-form">
        <h4>{ALL_KINDS.find((k) => k.id === kind)?.name}{seen && <button className="link kind-more" onClick={() => setMore(!more)} data-testid="new-map-more-about">{more ? 'Less' : 'More about this kind'}</button>}</h4>
        {kind === 'starworld' ? <NewStarMapForm key="starworld" onDone={openStar} onCancel={() => pick('stars')} /> : <>
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === 'flat' || kind === 'city' ? 'e.g. Old Town' : kind === 'region' ? 'e.g. The Lowlands' : kind === 'earth' ? 'Earth' : kind === 'stars' ? 'e.g. Nearby stars' : kind === 'solar' || kind === 'customsolar' ? 'e.g. The solar system' : kind === 'invented' ? 'e.g. The Veyran Reach' : kind === 'milkyway' ? 'e.g. The Milky Way' : kind === 'galaxy' ? 'e.g. The Far Spiral' : 'e.g. Aster Prime'} data-testid="new-map-name" /></label>
        {storyYear(kind) && <label className="inline story-year" title="Leave it empty to start in 2000; the date can be changed at any time on the time bar">The story starts in <input type="number" step={1} value={startYear} placeholder="2000" onChange={(e) => setStartYear(e.target.value)} data-testid="new-map-start-year" /></label>}
        {kind === 'milkyway' || kind === 'galaxy' ? <>
          {kind === 'galaxy' && <div className="galaxy-design" data-testid="new-map-galaxy-design">
            <button className="primary" onClick={() => s.set({ dialog: 'galaxy-studio', studioSpaceId: null, studioName: name.trim() })} data-testid="new-map-galaxy-studio">Design a galaxy…</button>
            <p className="muted">The Galaxy Studio: your galaxy seen in three dimensions while you set it, step by step.</p>
            {readDraft('galaxy', 'new') && <p className="gallery-kept" data-testid="new-map-galaxy-kept">Your galaxy design from before is kept: the studio goes on where you left off.</p>}
            <h5>Make one now</h5>
          </div>}
          <div className="two">
            <label>Star systems<NumberField min={0} max={5000} step={1} value={gal.systems} onCommit={(n) => setGal({ ...gal, systems: Math.round(n) })} testId="new-map-galaxy-systems" /></label>
            {kind === 'galaxy' && <>
              <label>Arms<NumberField min={1} max={8} step={1} value={gal.arms} onCommit={(n) => setGal({ ...gal, arms: Math.round(n) })} testId="new-map-galaxy-arms" /></label>
              <label>Winding (degrees)<NumberField min={4} max={40} value={gal.pitch} onCommit={(n) => setGal({ ...gal, pitch: n })} title="How far the arms open out: small, tightly wound; large, open" testId="new-map-galaxy-pitch" /></label>
              <label>Radius (light-years)<NumberField min={1000} max={500000} step={1000} value={gal.radiusLy} onCommit={(n) => setGal({ ...gal, radiusLy: n })} testId="new-map-galaxy-radius" /></label>
              <label title="The same variation and settings always make the same galaxy">Variation<span className="variation"><NumberField min={1} step={1} value={gal.seed} onCommit={(n) => setGal({ ...gal, seed: Math.round(n) })} testId="new-map-galaxy-seed" /><button type="button" className="small" onClick={() => setGal({ ...gal, seed: newSeed() })} title="Another variation" aria-label="Another variation" data-testid="new-map-galaxy-seed-again">⟳</button></span></label>
              <label className="check"><input type="checkbox" checked={gal.bar} onChange={(e) => setGal({ ...gal, bar: e.target.checked })} /> A bar across the middle</label>
            </>}
          </div>
          <p className="muted" data-testid="new-map-galaxy-note">{kind === 'milkyway'
            ? 'Its arms as mapped by radio astronomers, the Sun where it is, and 33 places (nebulae, clusters, remnants, notable stars, the black hole at the middle, the Magellanic Clouds), with star systems of your own along the arms to give to countries and factions and join with lanes.'
            : 'A spiral galaxy made from the seed, with a home system half way out and star systems along its arms to give to countries and factions and join with lanes.'}</p>
        </> : kind === 'invented' ? <>
          <div className="two">
            <label>Stars<NumberField min={2} max={3000} step={1} value={inv.count} onCommit={(n) => setInv({ ...inv, count: Math.round(n) })} testId="new-map-invented-count" /></label>
            <label>Reaching (light-years)<NumberField min={5} max={5000} value={inv.radiusLy} onCommit={(n) => setInv({ ...inv, radiusLy: n })} testId="new-map-invented-radius" /></label>
            <label title="The same variation and settings always make the same stars">Variation<span className="variation"><NumberField min={1} step={1} value={inv.seed} onCommit={(n) => setInv({ ...inv, seed: Math.round(n) })} testId="new-map-invented-seed" /><button type="button" className="small" onClick={() => setInv({ ...inv, seed: newSeed() })} title="Another variation" aria-label="Another variation" data-testid="new-map-invented-seed-again">⟳</button></span></label>
            <label>Shape<select value={inv.shape} onChange={(e) => setInv({ ...inv, shape: e.target.value as 'sphere' | 'disc' })}><option value="sphere">A sphere round the home star</option><option value="disc">A flat disc</option></select></label>
          </div>
          <p className="muted" data-testid="new-map-invented-note">Stars round a home star, most of them red dwarfs as around the Sun, with names of their own (the faintest numbered). The same seed gives the same stars; held stars and lanes work as on the real map.</p>
        </>
        : kind === 'sim' ? <>{readDraft('planet', 'new') && <p className="gallery-kept" data-testid="new-map-sim-kept">Your planet design from before is kept: the studio goes on where you left off.</p>}<p className="muted" data-testid="new-map-sim-note">The Planet Studio opens: choose a starting point, change what you like step by step, then use it for a map.<details className="gallery-more"><summary>More about it</summary> Starting points: Earth-like, a supercontinent, a young volcanic world, a frozen or desert world, an ocean world, a tidally locked planet, a super-Earth, a hothouse… See what follows (its year, gravity, sunlight, temperature, winds, interior) and why, simulate its history and explore it; the map's land and sea follow its history through time.</details></p></>
        : kind === 'paleo' ? <p className="muted" data-testid="new-map-paleo-note"><b>In beta.</b> The Earth's land and sea floor from 540 million years ago to today, changing steadily: Pangaea coming together and breaking up, oceans opening and closing, mountains rising.<details className="gallery-more"><summary>More about it</summary> <span title="The PALEOMAP PaleoDEMs of C. R. Scotese and N. Wright, 2018">From reconstructions of the Earth at 109 moments</span>; over the last 128,000 years the seas of the ice ages (land bridges where the sea was lower). Coasts are where the land meets the sea of each moment. Dates before 10,000 BCE are written as how long ago they were: type "250 million years ago" or "21,000 years ago".</details></p>
        : kind === 'customsolar' ? <p className="muted" data-testid="new-map-customsolar-note">A solar system that starts with nothing in it. Add a star, planets and moons; each gets the orbit you give it (or the usual: the Earth's, the Moon's) and goes round as the date changes. A planet can have its own map made with it, and a planet map you have can be linked in as a new planet. Give them to countries and factions, join them with lanes, as on a star map.</p>
        : kind === 'solar' ? <p className="muted" data-testid="new-map-solar-note">The planets and Pluto on their orbits, where they are on any date from their orbital elements (JPL): they move as the date changes. Give them to countries and factions, join them with lanes, as on a star map.</p>
        : kind === 'stars' ? <p className="muted" data-testid="new-map-stars-note">982 stars from the HYG database: real positions, colours by type, names. Drag to turn the view, scroll to zoom, click a star to see what it is.</p>
        : kind === 'earth' ? <p className="muted" data-testid="new-map-earth-note">The Earth as it is today (Natural Earth): land, seas, lakes, rivers and coastlines, with today's country borders as a guide to draw over. Its terrain, sea level and calendar are set up here in Map Studio; its history is drawn in History.</p>
        : kind === 'flat' || kind === 'region' || kind === 'city' ? <>
          <NewFlatForm value={flatForm} onChange={setFlatForm} />
        </> : <>
          <label>Radius (km)<input type="number" value={km} onChange={(e) => setKm(e.target.value)} data-testid="new-map-radius" /></label>
          {kind === 'round' && <div className="presets">{WORLD_PRESETS.map((p) => <button key={p.name} className={`small ${km === String(p.km) ? 'on' : ''}`} aria-pressed={km === String(p.km)} onClick={() => { setName(p.name); setKm(String(p.km)); }}>{p.name}</button>)}</div>}
          {kind === 'planet' && <PlanetChooser value={planet} onChange={setPlanet} />}
        </>}
        <div className="map-gallery-actions">
          <button className={kind === 'galaxy' ? '' : 'primary'} onClick={create} data-testid="new-map-create">{kind === 'sim' ? 'Open the Planet Studio' : kind === 'galaxy' ? 'Make one now' : 'Create map'}</button>
        </div>
        </>}
      </div>
    </div>
  );
}

/** (D482) The gallery over a star map's screen, which has no studios to show it in: the star map's "+ Map" button. */
export function NewMapDialog() {
  const s = useStore();
  return <Modal title="New map" wide onClose={() => s.set({ dialog: null })}><MapGallery /></Modal>;
}
