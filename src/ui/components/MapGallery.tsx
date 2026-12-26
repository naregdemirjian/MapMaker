// The gallery of maps (D235): every kind of map there is, as cards by family (planets, flat maps, space; D354: families
// that open into choices of their own); the one chosen shows its settings, and Create makes it. A panel of Map Studio (from the New map dialog it
// replaces), in front when a project has no map yet; Map › New map… and the Maps list's "+ Map" open it.
import { Help } from './Help.tsx';
import { useEffect, useRef, useState } from 'react';
// (start-47, D497: the number boxes here are the shared one, which waits for Enter or for the box to be left. Before,
// emptying a box put its smallest value back at once, so 300 typed after it became 2,300.)
import { NumberField } from '../inputs.tsx';
import { createFlatPlan, addThings } from '../../domain/flat.ts';
import { createFlatStart, FLAT_STARTS, startRecipe, startRelief, type StartId } from '../../domain/flat-starts.ts';
import { Api, type LibraryPack } from '../api.ts';
import { myStarts, startById, createFromStart, type MyStart } from '../../domain/flat-pack.ts';
import { sharedPacks, sharedStart } from '../packs.ts';
import { formatLength, unitOf } from '../../domain/flat.ts';
import { NewFlatForm, newFlatSize } from './FlatBuild.tsx';
import { useStore, store } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { linkMap, mapSort } from '../../domain/links.ts';
import type { MapLink } from '../../world-model/world-settings.ts';
import { gregorian, PRESENT_YEAR } from '../../core-time/index.ts';
import { isBaseEvent } from '../../world-model/schema.ts';
import { planetParamsOf, type PlanetParams } from '../../terrain/planet.ts';
import { newDesign } from '../../space/galaxy-design.ts';
import { newMilkyWay } from '../../space/galaxy6-view-on.ts';
import { PlanetChooser, newSeed, Modal } from './Dialogs.tsx';
import { NewStarMapForm } from '../star/StarDialogs.tsx';
import { VIEWER } from '../shell/dock.ts';
import { GALAXY_BETA } from './GalaxyStudio.tsx';
import { readDraft } from '../drafts.ts';
import { faceLater } from '../studio-drafts.ts';
import { Icon } from './Icon.tsx';

export type MapKind = 'earth' | 'round' | 'paleo' | 'planet' | 'sim' | 'flat' | 'region' | 'city' | 'starworld' | 'stars' | 'solar' | 'customsolar' | 'invented' | 'milkyway' | 'galaxy';
/** A card of the gallery: a kind of map, or (`group`) a family of them whose cards open beneath it (D354). */
interface KindCard { id: MapKind | GroupId; name: string; blurb: string; icon: string; beta?: string }
type GroupId = 'newplanet' | 'starmap' | 'galaxies';

/** (dialogs-140) The Earth through time is in beta too, marked the same way. */
const PALEO_BETA = 'In beta: the Earth through time is still being developed. What you make works and is kept, but the results will keep improving.';
const PLANET_BETA = 'In beta: what you make works and is kept; results keep improving.';

/** The families that open into choices of their own (D354, the user's layout of 6 December 2026). */
export const GROUPS: Record<GroupId, { title: string; kinds: KindCard[] }> = {
  newplanet: { title: 'How to begin', kinds: [
    { id: 'round', name: 'Blank map', blurb: 'A globe of plain sea, any size, whose ground cannot be shaped: land and mountains come with Generated map', icon: 'blank' },
    { id: 'planet', name: 'Generated map', blurb: 'Land and seas shaped by sliders', icon: 'planet' },
    { id: 'sim', name: 'Historically and scientifically generated', blurb: 'Shaped by its star, air and history', icon: 'sim' },
  ] },
  starmap: { title: 'Star map', kinds: [
    // (D482) The star maps of D452 to D481: flat or in 3D (D6000), with territories, routes, styles and shots of their own.
    { id: 'starworld', name: 'Star map with borders', blurb: 'Real or invented stars, seen as a flat map or in 3D: powers and their borders through time, routes, styles and shots', icon: 'starflat' },
    { id: 'stars', name: 'The stars around the Sun', blurb: 'In 3D: every known star within 50 light-years', icon: 'stars' },
    { id: 'invented', name: 'Custom star map', blurb: 'In 3D: an invented star map, made at random', icon: 'stars3' },
  ] },
  galaxies: { title: 'Galaxies', kinds: [
    { id: 'milkyway', name: 'The Milky Way', blurb: 'Its arms, the Sun and famous places', icon: 'galaxy' },
    { id: 'galaxy', name: 'Custom galaxy', blurb: 'Your own galaxy, designed step by step', icon: 'galaxy2', beta: GALAXY_BETA },
  ] },
};

/** The kinds of map, by family, in the order of the gallery (D354). The ready-made places (D175) are no longer offered. */
export const GALLERY: Array<{ title: string; kinds: KindCard[] }> = [
  { title: 'Planets', kinds: [
    { id: 'earth', name: 'Earth', blurb: 'Today’s land and seas, to draw history on', icon: 'earth' },
    { id: 'newplanet', name: 'Create a new planet', blurb: 'Blank, from sliders, or from its history', icon: 'planet', beta: PLANET_BETA },
    { id: 'paleo', name: 'Earth through time', blurb: 'Its land and seas over 540 million years', icon: 'paleo', beta: PALEO_BETA },
  ] },
  { title: 'Flat', kinds: [
    { id: 'flat', name: 'Blank flat map', blurb: 'Any size, true to scale, from above', icon: 'flat' },
    { id: 'region', name: 'Region', blurb: '500 × 350 km: land, sea, rivers and towns drawn with its tools', icon: 'region' },
    { id: 'city', name: 'City', blurb: '20 × 14 km: streets, blocks of houses, parks and names laid out with its tools', icon: 'city' },
  ] },
  { title: 'Space', kinds: [
    { id: 'solar', name: 'Our solar system', blurb: 'Real planets on the date shown', icon: 'solar' },
    { id: 'customsolar', name: 'Custom solar system', blurb: 'Blank: add your own stars, planets, moons', icon: 'solar2' },
    { id: 'starmap', name: 'Star map', blurb: 'A flat star map with borders, or the stars around the Sun or your own in 3D', icon: 'starflat' },
    { id: 'galaxies', name: 'Galaxies', blurb: 'Milky Way or your own', icon: 'galaxy' },
  ] },
];
const isGroup = (id: string): id is GroupId => id in GROUPS;
/** A project name not taken yet (`mine`, the project being renamed, may keep its own). */
export function freeProjectName(wanted: string, taken: string[], mine: string | null): string {
  const used = new Set(taken.filter((x) => x !== mine).map((x) => x.toLowerCase()));
  let n = wanted.trim() || 'New project';
  for (let i = 2; used.has(n.toLowerCase()); i++) n = `${wanted.trim()} (${i})`;
  return n;
}
const groupOf = (k: MapKind): GroupId | null => (Object.keys(GROUPS) as GroupId[]).find((g) => GROUPS[g].kinds.some((c) => c.id === k)) ?? null;
/** Every kind of map on offer, with its card. */
const ALL_KINDS = [...GALLERY.flatMap((sec) => sec.kinds), ...Object.values(GROUPS).flatMap((g) => g.kinds)].filter((k) => !isGroup(k.id));

/** (start-55, planets-99) The name a map gets when its Name box is left empty, shown in the box in grey. */
const DEFAULT_NAMES: Partial<Record<MapKind, string>> = {
  earth: 'Earth', round: 'New map', planet: 'New planet', paleo: 'The Earth through time', flat: 'New flat map', region: 'New region', city: 'New city',
  stars: 'Nearby stars', solar: 'The solar system', customsolar: 'A solar system', invented: 'Invented stars', milkyway: 'The Milky Way', galaxy: 'A galaxy',
};
const nameFor = (k: MapKind, typed: string) => typed.trim() || DEFAULT_NAMES[k] || 'New map';
/** (start-69) What each kind's Create button makes. */
const CREATE_WORDS: Partial<Record<MapKind, string>> = {
  earth: 'Create the Earth', round: 'Create blank planet', planet: 'Create planet', paleo: 'Create the Earth through time', flat: 'Create flat map', region: 'Create region map',
  city: 'Create city map', stars: 'Create star map', invented: 'Create star map', solar: 'Create the solar system', customsolar: 'Create solar system', milkyway: 'Create the Milky Way',
};
/** (mapstudio-80) The kind of map made last: the gallery opens on it. */
const LAST_KIND = 'mapmaker.lastMapKind';
const lastKind = (): MapKind | null => { try { const k = localStorage.getItem(LAST_KIND); return k && ALL_KINDS.some((c) => c.id === k) ? k as MapKind : null; } catch { return null; } };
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
      {icon === 'city' && <><path d="M4 27h24M6 27V14h6v13M12 27V8h7v19M19 27V12h7v15" {...c} /><path d="M14.5 12h2M14.5 16h2M14.5 20h2M8 18h2M21.5 16h2M21.5 20h2" {...c} strokeWidth={1} /></>}
      {icon === 'starflat' && <><path d="M3 24l7-5 8 3 11-8" {...c} strokeWidth={1} strokeDasharray="2 2" /><path d="M9 7l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM23 9l.8 1.6 1.6.8-1.6.8L23 14l-.8-1.6-1.6-.8 1.6-.8z" {...c} /><rect x="3" y="3" width="26" height="26" {...c} strokeWidth={1} /></>}
      {icon === 'stars3' && <><path d="M16 4l11 6v12l-11 6-11-6V10zM16 16l11-6M16 16v12M16 16L5 10" {...c} strokeWidth={1} /><circle cx="16" cy="16" r="1.6" fill="currentColor" /><circle cx="22" cy="19" r="1.1" fill="currentColor" /><circle cx="10" cy="14" r="1.1" fill="currentColor" /></>}
      {icon === 'solar2' && <><circle cx="16" cy="16" r="3" {...c} strokeDasharray="2 1.5" /><circle cx="16" cy="16" r="9" {...c} strokeWidth={1} strokeDasharray="3 2" /><path d="M24 8v4M22 10h4" {...c} /></>}
      {icon === 'galaxy2' && <><path d="M16 16c2-3 7-2 7 2s-5 8-10 6-7-9-3-14 13-5 15 1M16 16c-2 3-7 2-7-2" {...c} strokeDasharray="3 1.5" /><path d="M25 25v4M23 27h4" {...c} /></>}
      {icon === 'galaxy' && <path d="M16 16c2-3 7-2 7 2s-5 8-10 6-7-9-3-14 13-5 15 1M16 16c-2 3-7 2-7-2" {...c} />}
    </svg>
  );
}

/**
 * (start-70, D553) A kind's note: its first sentence, the rest under More… (sources and fine print kept there).
 */
function KindNote({ testId, lead, children, tip }: { testId: string; lead?: React.ReactNode; children?: React.ReactNode; tip?: string }) {
  // (D564) A kind's note that is a short line, or none, with the rest behind a "?".
  if (tip !== undefined) return <p className="muted" data-testid={testId}>{lead}{children}<Help text={tip} /></p>;
  const parts = Array.isArray(children) ? children : [children];
  const text = parts.map((c) => (typeof c === 'string' ? c : '')).join('');
  const plain = parts.every((c) => typeof c === 'string');
  const cut = plain ? text.search(/\.\s/) : -1;
  if (cut < 0 || cut > text.length - 20) return <p className="muted" data-testid={testId}>{lead}{children}</p>;
  return (
    <div className="kind-note" data-testid={testId}>
      <p className="muted">{lead}{text.slice(0, cut + 1)}</p>
      <details className="more-fold"><summary>More…</summary><p className="muted">{text.slice(cut + 2)}</p></details>
    </div>
  );
}

/** The gallery panel: the cards, the chosen kind's settings, and Create. */
/** (session-14) The kinds of map a story is set on (not the sky's, nor the Earth through geological time, nor a designed planet). */
const storyYear = (k: MapKind) => k === 'earth' || k === 'flat' || k === 'region' || k === 'city' || k === 'planet' || k === 'round';

export function MapGallery() {
  const s = useStore();
  // (A project with a map already: a blank planet chosen, its family open; a new project: the Earth.)
  const [kind, setKind] = useState<MapKind>(() => lastKind() ?? (s.onStarMap ? 'starworld' : s.world?.all('map_space').length ? 'round' : 'earth')); // (starmap-60) from a star map: a star map
  const [group, setGroup] = useState<GroupId | null>(() => groupOf(kind));
  const [name, setName] = useState('');
  // (mapstudio-82) After the first visit the explanations are short: two lines, with "More about this kind".
  const [seen] = useState(() => { try { return localStorage.getItem('mapmaker.gallery-seen') === '1'; } catch { return false; } });
  const [more, setMore] = useState(false);
  // (session-14) Optional: the year the story starts in; the map opens there, the time bar around it.
  const [startYear, setStartYear] = useState('');
  useEffect(() => () => { try { localStorage.setItem('mapmaker.gallery-seen', '1'); } catch { /* (no storage) */ } }, []);
  // (mapstudio-81) A blank planet starts at the Earth's size whichever way the gallery is opened.
  /** (mapstudio-77) The name was filled in by a size button, not typed. */
  const [autoName, setAutoName] = useState(false);
  const [km, setKm] = useState('6371');
  const [betaOpen, setBetaOpen] = useState<string | null>(null);
  const [inv, setInv] = useState({ seed: newSeed(), count: 300, radiusLy: 50, shape: 'sphere' as 'sphere' | 'disc' });
  const [gal, setGal] = useState({ seed: newSeed(), systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true });
  const [flatForm, setFlatForm] = useState({ width: '6', height: '4', unit: 'm', ownName: '', ownMetres: '', ground: true });
  // (mapstudio-43, D588) Optionally linked as it is made: the map it is on, and what it is there (a city, or a place of its own).
  const [onMap, setOnMap] = useState(''), [onAs, setOnAs] = useState('part');
  // (D635) Plain land to begin with: the start chosen (Empty: as before), and the variant it was made from.
  const [start, setStart] = useState<StartId>('blank');
  const startSeed = useRef(1 + Math.floor(Math.random() * 99999));
  // (D646) A start of the user's own (a map saved as a start, in this project or the shared library), chosen in place
  // of a plain-land start; one from the shared library is made ready (its pictures put in the project) when chosen.
  const [ownStart, setOwnStart] = useState<{ key: string; name: string; w: number; h: number; start: MyStart | null } | null>(null);
  const [shared, setShared] = useState<LibraryPack[]>([]);
  useEffect(() => { let on = true; void sharedPacks().then((l) => { if (on) setShared(l); }); return () => { on = false; }; }, []);
  const chooseOwn = async (key: string, name: string, w: number, h: number, get: () => Promise<MyStart | null>) => {
    setOwnStart({ key, name, w, h, start: null });
    try { const st = await get(); if (!st) throw new Error('That start is no longer there.'); setOwnStart((o) => (o && o.key === key ? { ...o, start: st } : o)); }
    catch (e) { setOwnStart(null); s.toast((e as Error).message, 'error'); }
  };
  const [planet, setPlanet] = useState<PlanetParams>(() => planetParamsOf({ seed: newSeed(), preset: 'earthlike' })!);
  const empty = !s.world?.all('map_space').length;
  // (start-12, D552) A project made without a name: an optional name here; left empty, the first map's.
  const naming = empty && !!s.autoNamed && s.autoNamed === s.projectId;
  const [projectName, setProjectName] = useState('');
  const create = () => {
    // (Read afresh: the project opened again under its new name is no longer one to name.)
    if (naming && store.autoNamed === store.projectId && kind !== 'sim' && kind !== 'starworld') {
      const wanted = projectName.trim() || name.trim() || DEFAULT_NAMES[kind] || 'New project';
      s.autoNamed = null;
      void s.renameOpenProject(freeProjectName(wanted, s.projects.map((p) => p.id), s.projectId)).then(() => create());
      return;
    }
    // A simulated planet (D156) is described in the Planet Studio, which makes its map.
    if (kind === 'sim') { s.set({ dialog: 'planet-studio', studioSpaceId: null, studioName: name.trim() }); return; }
    // (A star map with borders is made by its own form, below.)
    if (kind === 'starworld') return;
    const id = kind === 'milkyway' || kind === 'galaxy'
      // (D3029: one's own has the record of a studio galaxy, its names by the variation's number: the same variation and settings make the same galaxy.)
      ? s.execute((w) => cmd.createSpaceMap(w, nameFor(kind, name), 'galaxy', undefined, kind === 'milkyway' ? { ...gal, kind, seed: 1, ...newMilkyWay() } : { ...gal, kind: 'invented', v: 2, design: newDesign(gal, gal.seed) }))
      : kind === 'stars' || kind === 'solar' || kind === 'customsolar' || kind === 'invented'
      ? s.execute((w) => cmd.createSpaceMap(w, nameFor(kind, name), kind === 'stars' ? 'nearby' : kind === 'customsolar' ? 'solar' : kind, kind === 'invented' ? inv : undefined, undefined, kind === 'customsolar'))
      : kind === 'flat' || kind === 'region' || kind === 'city'
      ? ownStart && kind !== 'city' ? (() => { if (!ownStart.start) { s.toast('The start is still being made ready.', 'refusal'); return null; } const st = ownStart.start; return s.execute((w) => createFromStart(w, { name: nameFor(kind, name), startName: ownStart.name }, st)); })()
      : (() => { const size = newFlatSize(flatForm); if (!size) { s.toast('Give the map a width and a height (and its unit a name and a length).', 'refusal'); return null; } if (start !== 'blank' && kind !== 'city') { startSeed.current = 1 + Math.floor(Math.random() * 99999); const sd = startSeed.current; return s.execute((w) => createFlatStart(w, { name: nameFor(kind, name), width: size.width, height: size.height, unit: size.unit }, start, sd)); } return s.execute((w) => createFlatPlan(w, { name: nameFor(kind, name), ...size, ground: flatForm.ground })); })()
      : kind === 'paleo'
      ? s.execute((w) => cmd.createPaleoEarth(w, nameFor(kind, name)))
      : kind === 'planet'
      ? s.execute((w) => cmd.createPlanet(w, nameFor(kind, name), Number(km), planet))
      : kind === 'earth'
      ? s.execute((w) => cmd.createWorld(w, nameFor(kind, name), 6371.0088, 'natural-earth'))
      : s.execute((w) => cmd.createWorld(w, nameFor(kind, name), Number(km), 'none'));
    if (!id) return;
    // (D3029: its picture for a computer without 3D graphics, as a studio galaxy's.)
    if (kind === 'galaxy') void faceLater(id);
    if ((kind === 'flat' || kind === 'region' || kind === 'city') && onMap && s.world!.get('map_space', onMap)) {
      const link: MapLink = onAs === 'part' ? { kind: 'part' } : { kind: 'city', entity: onAs };
      try { s.execute((w) => linkMap(w, { spaceId: id, on: onMap, link })); } catch (e) { s.toast((e as Error).message, 'error'); }
    }
    made(kind, s.world!.get('map_space', id)?.name ?? nameFor(kind, name));
    const space = isSpaceKind(kind);
    const flat = kind === 'flat' || kind === 'region' || kind === 'city';
    // (D635) The Ground tool is set to the start's recipe and variant, so "Another one" makes a variant of the same land.
    const fromStart = flat && kind !== 'city' && start !== 'blank' && !ownStart;
    const startGround = fromStart ? (() => { const sz = newFlatSize(flatForm); return { ...s.flatTool.ground, recipe: startRecipe(start, startSeed.current), seed: startSeed.current, ...(sz ? { relief: startRelief(sz.width, sz.height) } : {}) }; })() : null;
    s.set({ spaceId: id, layerId: s.world!.all('layer').find((l) => l.space_id === id && l.kind === 'partition')?.id ?? s.world!.all('layer').find((l) => l.space_id === id)?.id ?? '', selection: null, ...(space ? { tool: 'select' as const } : {}),
      // (D381) A new flat map opens on the build bar's first step; (flatcity-27) a new city on Layout, its streets first.
      ...(flat ? { tool: 'build' as const, flatTool: { ...s.flatTool, ...(startGround ? { ground: startGround } : {}), step: kind === 'city' ? 'layout' as const : 'ground' as const, ...(kind === 'city' ? { names: { ...s.flatTool.names, nk: 'district' } } : {}) }, flatDraft: [] } : {}) });
    // A map of space opens looking down at its plane at an angle, all of it in view.
    if (space) s.setCamera(s.spaceHome());
    // The Earth through geological time (D134): its timeline from 540 million years ago to today, at Pangaea.
    if (kind === 'paleo') { s.fitTimeline(); s.setTime(gregorian.fromCivil({ year: PRESENT_YEAR - 250_000_000 })); }
    const y = Math.round(Number(startYear));
    if (storyYear(kind) && startYear.trim() && Number.isFinite(y)) {
      s.setTime(gregorian.fromCivil({ year: y }));
      const tl = s.timeline, empty = !s.world!.all('event').some((e) => !isBaseEvent(e.id));
      s.set({ timeline: empty ? { start: y - 100, end: y + 100 } : { start: Math.min(tl.start, y - 20), end: Math.max(tl.end, y + 20) } });
    }
    setStartYear('');
    // (mapstudio-20, D552) A new map with heights opens in its Terrain view (the view only: nothing of the map changes).
    if (!space && !flat && s.viewsNow().some((v) => v.id === 'terrain' && !v.disabled)) s.chooseView('terrain');
    firstStep(kind, empty);
    setName('');
    setStart('blank');
    setOwnStart(null);
    if (s.dialog === 'new-world') s.set({ dialog: null });
    shown();
    // (start-81) A new Earth's ground is ready-made: it opens in History, where its story is drawn (planets and flat
    // maps stay in Map Studio to build their ground).
    if (kind === 'earth') s.setPage('history');
  };
  /** (D482) A star map with borders made: open on its own screen, in its Stars mode. */
  const openStar = (id: string) => {
    made('starworld', s.world!.get('map_space', id)?.name ?? 'Star map');
    s.switchSpace(id);
    s.set({ dialog: null, mode: 'world', starMode: 'stars', starTool: 'select' });
    setName('');
    shown();
  };
  /** (mapstudio-80, start-74) The kind made is remembered; a message names the map, with Undo in case the wrong kind was chosen. */
  const made = (k: MapKind, mapName: string) => {
    try { localStorage.setItem(LAST_KIND, k); } catch { /* storage may be unavailable */ }
    s.result(`Made “${mapName}”.`, { label: 'Undo', run: () => void store.undo() });
  };
  /** (start-75) A picture dropped on the gallery: a flat map of its shape, the picture laid underneath to trace. */
  const dropPicture = async (file: File) => {
    if (!s.projectId) return;
    try {
      const url = URL.createObjectURL(file), img = new Image();
      img.src = url;
      await img.decode().catch(() => { throw new Error(`“${file.name}” is not a picture Map Maker can read.`); });
      const ratio = img.naturalHeight / Math.max(1, img.naturalWidth);
      URL.revokeObjectURL(url);
      const up = await Api.uploadAsset(s.projectId, file);
      const kindNow: MapKind = kind === 'region' || kind === 'city' ? kind : 'flat';
      const size = newFlatSize({ ...flatForm, height: String(Number(flatForm.width) * ratio) });
      if (!size) { s.toast('Give the map a width first.', 'refusal'); return; }
      const id = s.execute((w) => createFlatPlan(w, { name: name.trim() || file.name.replace(/\.[^.]+$/, ''), ...size, ground: flatForm.ground }));
      if (!id) return;
      s.set({ spaceId: id, layerId: s.world!.all('layer').find((l) => l.space_id === id)?.id ?? '', selection: null, tool: 'build', flatTool: { ...s.flatTool, step: 'ground' }, flatDraft: [] });
      s.execute((w) => addThings(w, id, [{ kind: 'picture', props: { file: up.file, on: 'ground', w: size.width, h: size.width * ratio, rot: 0, opacity: 0.5, blend: 'source-over', trace: true }, geom: [0, 0] }], 'Put a picture to trace'));
      made(kindNow, s.world!.get('map_space', id)?.name ?? 'New flat map');
      setName('');
      if (s.dialog === 'new-world') s.set({ dialog: null });
      shown();
    } catch (e) { s.toast((e as Error).message, 'error'); }
  };
  /**
   * (start-77, D552) Right after a map is made, a note naming its first step, with a button, that goes by itself (an
   * own solar system shows its own card; the star maps their own screen).
   */
  const firstStep = (k: MapKind, first: boolean) => {
    const hist = { label: 'Go to History', run: () => store.jumpTo('history') };
    if (!first) { if (k !== 'customsolar') s.toast('A new map. To reach it from another map, link the two (Map › Link this map to another…).', 'info', { label: 'Link it…', run: () => store.askLink({ mode: 'map', spaceId: store.spaceId }) }); return; }
    if (k === 'earth') s.toast('Next: draw who holds what with the Territory brush (B), or add today’s countries (Events › Add today’s countries…).', 'info');
    else if (k === 'round') s.toast('A globe of plain sea: draw countries on it in History.', 'info', hist);
    else if (k === 'planet' || k === 'paleo') s.toast('Next: draw countries and their history in History.', 'info', hist);
    else if (k === 'flat' || k === 'region' || k === 'city') s.toast(k === 'city' ? 'Start with Layout at the left: the streets first.' : 'Start with Ground at the left.', 'info');
  };
  // (mapstudio-79, D553) A double-click on a card, or Enter on it or in the Name box, makes the map with its usual settings.
  const createRef = useRef(create);
  createRef.current = create;
  /** The map made: in front, where the gallery was. */
  const shown = () => store.openPanel(VIEWER);
  const pick = (k: MapKind) => {
    setKind(k);
    if (autoName) { setName(''); setAutoName(false); }
    setGroup(groupOf(k));
    if (k === 'round' || k === 'planet') setKm('6371');
    if (k === 'flat' || k === 'region' || k === 'city') { const [fw, fh] = FLAT_KM[k] ?? [6, 4]; setFlatForm((f) => ({ ...f, width: String(fw), height: String(fh) })); }
  };
  /** A family's card opens its choices beneath, the first of them chosen (or the one already chosen in it). */
  const open = (g: GroupId) => { setGroup(g); if (groupOf(kind) !== g) pick(GROUPS[g].kinds[0].id as MapKind); };
  const card = (k: KindCard) => {
    const on = isGroup(k.id) ? group === k.id : k.id === kind;
    return (
      <label key={k.id} className={`map-card ${on ? 'on' : ''} ${isGroup(k.id) ? 'group' : ''}`}
        onDoubleClick={() => { if (!isGroup(k.id) && k.id !== 'starworld') setTimeout(() => createRef.current(), 0); }}
        onKeyDown={(e) => { if (e.key === 'Enter' && !isGroup(k.id) && k.id !== 'starworld') { e.preventDefault(); createRef.current(); } }}>
        {/* (The card is a choice like any other: its radio covers it.) */}
        <input type="radio" name={isGroup(k.id) ? 'map-group' : 'map-kind'} checked={on} onChange={() => (isGroup(k.id) ? open(k.id) : pick(k.id as MapKind))} data-testid={`new-map-${k.id}`} />
        <KindIcon icon={k.icon} />
        <span className="map-card-name">{k.name}{isGroup(k.id) && <span className="map-card-more" aria-hidden="true">{"\u00a0›"}</span>}</span>
        {/* (start-54) The badge on a line of its own (the title stays whole); its ? opens the note on a click too. */}
        {k.beta && <span className="beta" title={k.beta} data-testid={`beta-${k.id}`} role="button" tabIndex={0}
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (!on) (isGroup(k.id) ? open(k.id) : pick(k.id as MapKind)); setBetaOpen(betaOpen === k.id ? null : k.id); }}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setBetaOpen(betaOpen === k.id ? null : k.id); } }}>Beta</span>}
        <span className="map-card-blurb" title={typeof k.blurb === 'string' ? k.blurb : undefined}>{k.blurb}</span>
        {k.beta && betaOpen === k.id && <span className="map-card-beta-note" data-testid={`beta-note-${k.id}`}>{k.beta}</span>}
      </label>
    );
  };
  return (
    <div className={`map-gallery ${seen && !more ? 'brief' : ''}`} data-testid="map-gallery"
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files') && !(e.target as HTMLElement).closest('[data-testid=list-import]')) e.preventDefault(); }}
      onDrop={(e) => { const f = e.dataTransfer.files[0]; if (!f || (e.target as HTMLElement).closest('[data-testid=list-import]')) return; e.preventDefault(); if (f.type.startsWith('image/')) void dropPicture(f); else s.toast('Drop a picture (an old map, a sketch) to start a flat map with it laid underneath.', 'refusal'); }}>
      {/* (start-45, mapstudio-78, D552) The cards at the left; the chosen kind's settings and Create beside them, always
          in view (under them, fixed at the panel's foot, where the panel is narrow). (dialogs-87) No heading that says the
          title again; (start-53) the shared things said only when a map is added. */}
      <div className="map-gallery-grid">
      <div className="map-gallery-cards">
      <div className="map-gallery-head">
        {empty && <h3>Choose your first map</h3>}
        {!empty && <p className="muted">All maps share the project's events and countries.</p>}
        {naming && <label className="map-gallery-project">Project name (optional)<input value={projectName} onChange={(e) => setProjectName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') create(); }} placeholder="Named after its first map" data-testid="gallery-project-name" /></label>}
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
      </div>
      <div className="map-gallery-form" data-testid="map-gallery-form">
        <h4>{ALL_KINDS.find((k) => k.id === kind)?.name}{seen && <button className="link kind-more" onClick={() => setMore(!more)} data-testid="new-map-more-about">{more ? 'Less' : 'More about this kind'}</button>}</h4>
        {kind === 'starworld' ? <NewStarMapForm key="starworld" onDone={openStar} /> : <>
        <label>Name<input value={name} onChange={(e) => { setName(e.target.value); setAutoName(false); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); create(); } }} placeholder={nameFor(kind, '')} data-testid="new-map-name" /></label>
        {storyYear(kind) && <label className="inline story-year" title="Leave it empty to start in 2000; the date can be changed at any time on the time bar">The story starts in <input type="number" step={1} value={startYear} placeholder="2000" onChange={(e) => setStartYear(e.target.value)} data-testid="new-map-start-year" /></label>}
        {kind === 'milkyway' || kind === 'galaxy' ? <>
          {kind === 'galaxy' && <div className="galaxy-design" data-testid="new-map-galaxy-design">
            <button className="primary" onClick={() => s.set({ dialog: 'galaxy-studio', studioSpaceId: null, studioName: name.trim() })} data-testid="new-map-galaxy-studio">Design a galaxy…</button>
            <p className="muted">The Galaxy Studio<Help text="Your galaxy seen in 3D while you set it, step by step." /></p>
            {readDraft('galaxy', 'new') && <p className="gallery-kept" data-testid="new-map-galaxy-kept">Your design from before is kept.</p>}
            <h5>Make one now</h5>
          </div>}
          <div className="two">
            <label>Star systems<NumberField min={0} max={5000} step={1} value={gal.systems} onCommit={(n) => setGal({ ...gal, systems: Math.round(n) })} testId="new-map-galaxy-systems" /></label>
            {kind === 'galaxy' && <>
              <label>Arms<NumberField min={1} max={8} step={1} value={gal.arms} onCommit={(n) => setGal({ ...gal, arms: Math.round(n) })} testId="new-map-galaxy-arms" /></label>
              {/* (start-60) How the arms wind, as a slider from tight to open (the degrees beside it). */}
              <label title={`How far the arms open out: ${gal.pitch}°`}>Winding<span className="range-line"><span className="muted">Tight</span><input type="range" min={4} max={40} step={1} value={gal.pitch} onChange={(e) => setGal({ ...gal, pitch: Number(e.target.value) })} data-testid="new-map-galaxy-pitch" /><span className="muted">Open</span></span></label>
              <label>Radius (light-years)<NumberField min={1000} max={500000} step={1000} value={gal.radiusLy} onCommit={(n) => setGal({ ...gal, radiusLy: n })} testId="new-map-galaxy-radius" /></label>
              <label title="The same variation and settings always make the same galaxy">Variation<span className="variation"><NumberField min={1} step={1} value={gal.seed} onCommit={(n) => setGal({ ...gal, seed: Math.round(n) })} testId="new-map-galaxy-seed" /><button type="button" className="small icon-only" onClick={() => setGal({ ...gal, seed: newSeed() })} title="Another variation" aria-label="Another variation" data-testid="new-map-galaxy-seed-again"><Icon name="again" /></button></span></label>
              <label className="check"><input type="checkbox" checked={gal.bar} onChange={(e) => setGal({ ...gal, bar: e.target.checked })} /> A bar across the middle</label>
            </>}
          </div>
          <KindNote testId="new-map-galaxy-note" tip={kind === 'milkyway' ? 'Its arms as best known, the Sun and 33 famous places, plus your own star systems.' : 'Home system half way out; star systems along the arms for countries and lanes.'}></KindNote>
        </> : kind === 'invented' ? <>
          <div className="two">
            <label>Stars<NumberField min={2} max={3000} step={1} value={inv.count} onCommit={(n) => setInv({ ...inv, count: Math.round(n) })} testId="new-map-invented-count" /></label>
            <label>Reaching (light-years)<NumberField min={5} max={5000} value={inv.radiusLy} onCommit={(n) => setInv({ ...inv, radiusLy: n })} testId="new-map-invented-radius" /></label>
            <label title="The same variation and settings always make the same stars">Variation<span className="variation"><NumberField min={1} step={1} value={inv.seed} onCommit={(n) => setInv({ ...inv, seed: Math.round(n) })} testId="new-map-invented-seed" /><button type="button" className="small icon-only" onClick={() => setInv({ ...inv, seed: newSeed() })} title="Another variation" aria-label="Another variation" data-testid="new-map-invented-seed-again"><Icon name="again" /></button></span></label>
            <label>Shape<select value={inv.shape} onChange={(e) => setInv({ ...inv, shape: e.target.value as 'sphere' | 'disc' })}><option value="sphere">A sphere round the home star</option><option value="disc">A flat disc</option></select></label>
          </div>
          <KindNote testId="new-map-invented-note" tip={"Mostly red dwarfs round a home star, named or numbered. Same seed, same stars."}></KindNote>
        </>
        : kind === 'sim' ? <>{readDraft('planet', 'new') && <p className="gallery-kept" data-testid="new-map-sim-kept">Your planet design from before is kept: the studio goes on where you left off.</p>}<KindNote testId="new-map-sim-note" tip={"Opens the Planet Studio: pick a start, change it, simulate its history, make its map."}>Pick a starting world, change it, then simulate its history.</KindNote></>
        : kind === 'paleo' ? <KindNote testId="new-map-paleo-note" lead={<><b>In beta.</b> </>}>The Earth's land and sea floor at 109 moments from 540 million years ago to today (the PALEOMAP PaleoDEMs of C. R. Scotese and N. Wright, 2018), changing steadily between them: Pangaea coming together and breaking up, oceans opening and closing, mountains rising; over the last 128,000 years the seas of the ice ages (land bridges where the sea was lower). Coasts are where the land meets the sea of each moment. Dates before 10,000 BCE are written as how long ago they were: type "250 Ma" or "21,000 years ago".</KindNote>
        : kind === 'customsolar' ? <KindNote testId="new-map-customsolar-note" tip={"Starts empty: add stars, planets and moons; a planet can get its own map."}></KindNote>
        : kind === 'solar' ? <KindNote testId="new-map-solar-note" tip={"The planets and Pluto, moving with the date; give them to countries and factions."}></KindNote>
        : kind === 'stars' ? <KindNote testId="new-map-stars-note" tip={"982 real stars. Drag to turn, scroll to zoom, click a star."}></KindNote>
        : kind === 'earth' ? <KindNote testId="new-map-earth-note" tip={"Today's land, seas and rivers, with today's borders as a guide to draw over."}>Set up its ground in Map Studio; draw its history in History.</KindNote>
        : kind === 'flat' || kind === 'region' || kind === 'city' ? <>
          {ownStart && kind !== 'city' ? <p className="muted" data-testid="new-map-own-size">Its own size: {formatLength(ownStart.w, unitOf(ownStart.start?.flat.unit))} × {formatLength(ownStart.h, unitOf(ownStart.start?.flat.unit))}{ownStart.start ? '' : ' (making it ready…)'}</p> : <NewFlatForm value={flatForm} onChange={setFlatForm} />}
          {kind !== 'city' && <div className="flat-starts" data-testid="flat-starts" role="group" aria-label="Start with">
            <span className="muted">Start with</span>
            {FLAT_STARTS.map((st) => <button key={st.id} type="button" className={`small${start === st.id && !ownStart ? ' on' : ''}`} aria-pressed={start === st.id && !ownStart} title={st.hint} onClick={() => { setStart(st.id); setOwnStart(null); }} data-testid={`flat-start-${st.id}`}>{st.name}</button>)}
            {/* (D646) The user's own starts: this project's, then the shared library's. */}
            {(() => {
              const mine = s.world ? myStarts(s.world) : [];
              const theirs = shared.flatMap((p) => p.starts.map((st) => ({ ...st, file: p.file, pack: p.name })));
              if (!mine.length && !theirs.length) return null;
              return <span className="flat-starts-own" data-testid="flat-starts-own"><span className="muted">Yours</span>
                {mine.map((st) => { const key = `p:${st.id}`; return <button key={key} type="button" className={`small${ownStart?.key === key ? ' on' : ''}`} aria-pressed={ownStart?.key === key} title={`Your map saved as a start: ${st.n.toLocaleString('en')} things; a new map is a copy of it to change`} onClick={() => void chooseOwn(key, st.name, st.w, st.h, async () => startById(s.world!, st.id))} data-testid={`flat-start-own-${st.id}`}>{st.name}</button>; })}
                {theirs.map((st) => { const key = `s:${st.file}:${st.id}`; return <button key={key} type="button" className={`small${ownStart?.key === key ? ' on' : ''}`} aria-pressed={ownStart?.key === key} title={`From the shared library (${st.pack}); a new map is a copy of it to change`} onClick={() => { if (!s.projectId) return; const pid = s.projectId; void chooseOwn(key, st.name, st.w, st.h, () => sharedStart(st.file, st.id, pid)); }} data-testid={`flat-start-shared-${st.id}`}>{st.name}<span className="muted"> · shared</span></button>; })}
              </span>;
            })()}
          </div>}
          {(() => {
            const maps = (s.world?.all('map_space') ?? []).filter((m) => mapSort(m) === 'planet' || mapSort(m) === 'flat');
            if (!maps.length) return null;
            const cities = (s.world?.all('entity') ?? []).filter((e) => e.type_id === 'settlement').sort((a, b) => a.name.localeCompare(b.name));
            return <div className="two" data-testid="new-map-on">
              <label title="Linked as it is made: the map it lies on (none: a map of its own; a link can be made later from the map's right-click menu)">It is on<select value={onMap} onChange={(e) => setOnMap(e.target.value)} data-testid="new-map-on-map"><option value="">No map</option>{maps.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
              {onMap && <label>As<select value={onAs} onChange={(e) => setOnAs(e.target.value)} data-testid="new-map-on-as"><option value="part">A place of its own</option>{cities.length > 0 && <optgroup label="A city">{cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>}</select></label>}
            </div>;
          })()}
        </> : <>
          {kind !== 'planet' && <label>Radius (km)<input type="number" value={km} onChange={(e) => setKm(e.target.value)} data-testid="new-map-radius" /></label>}
          {/* (mapstudio-81) Sizes written the app's way; the one in use lit; (mapstudio-77) a name typed is kept. */}
          {kind === 'round' && <div className="presets">{WORLD_PRESETS.map((p) => <button key={p.name} className={`small${Math.round(Number(km)) === Math.round(p.km) ? ' on' : ''}`} title={`${Math.round(p.km).toLocaleString()} km`} onClick={() => { if (!name.trim() || autoName) { setName(p.name); setAutoName(true); } setKm(String(Math.round(p.km))); }}>{p.name}</button>)}</div>}
          {kind === 'planet' && <PlanetChooser value={planet} onChange={setPlanet} radius={<label>Radius (km)<input type="number" value={km} onChange={(e) => setKm(e.target.value)} data-testid="new-map-radius" /></label>} />}
        </>}
        <div className="map-gallery-actions">
          <button className={kind === 'galaxy' ? '' : 'primary'} onClick={create} data-testid="new-map-create">{kind === 'sim' ? 'Open the Planet Studio' : kind === 'galaxy' ? 'Make one now' : CREATE_WORDS[kind] ?? 'Create map'}</button>
        </div>
        </>}
      </div>
      </div>
    </div>
  );
}

/** (D482) The gallery over a star map's screen, which has no studios to show it in: the star map's "+ Map" button. */
export function NewMapDialog() {
  const s = useStore();
  // (dialogs-138) Wide enough for the cards of a family in one row.
  return <Modal title="New map" wide className="gallery" onClose={() => s.set({ dialog: null })}><MapGallery /></Modal>;
}
