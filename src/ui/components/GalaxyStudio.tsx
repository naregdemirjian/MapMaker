// The Galaxy Studio (D489; plan D488, docs/research/galaxy-studio/PLAN.md): a full-screen menu where a galaxy is
// designed, as the Planet Studio is for planets. Step 1a: its layout at the user's window size (a header of 48 px; the
// steps and their dials down the left, 340 px; the galaxy in the middle, drawn in three dimensions and sharpening while
// it rests, turned by dragging and zoomed by the wheel, with the views above it; what it is down the right, 300 px),
// opened from the New map page, from a galaxy map and from its properties, holding today's six settings. A step with
// nothing built yet is hidden (the plan, section 2). Step 1b (D490): its own undo and redo (Ctrl+Z, Ctrl+Y), the map's
// keys kept out, Escape for the innermost thing, the work kept as a draft on closing (and the note after it), and Use
// and Apply, never below a kept map's highest held star system. While it is open the map behind it is not drawn (the
// graphics card draws one galaxy at a time).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useStore, store } from '../store.ts';
import { spaceSettingsOf } from '../../world-model/world-settings.ts';
import { galaxyModel, galaxyCatalogue, heldMoves, keepRealms, studioDesign, type GalaxySettings } from '../../space/galaxy.ts';
import { galaxyOption, type GalaxyOption } from '../../space/galaxy-options.ts';
import { armsPart, armNames, designLock, designSet, designUnhand, newRandomDetails, otherNames, summaryOf, type GalaxyDesign as Design } from '../../space/galaxy-design.ts';
import { otherSystems } from '../../space/galaxy-ride.ts';
import { addLittle, littleOption, littlePart, littleValue, removeLittle, setLittle, LITTLE_OPTIONS } from '../../space/galaxy-around.ts';
import { addTouch, brushOption, clearTouches, designTouches, pointsLeft, strokeWith, touchWords, BRUSH_OPTIONS, TINTS, TOUCH_WHAT, type TouchWhat } from '../../space/galaxy-touches.ts';
import { addRing, removeRing, ringLetters, ringOption, ringParts, ringValue, ringWhere, setRing, RING_KINDS, RING_OPTIONS, MOST_RINGS } from '../../space/galaxy-rings.ts';
import { aboutWords, dialState, followKind, howCommon, kindOf, kindStop, linked, starsAndBirth, twinOf, workedOut, KIND_LINKS } from '../../space/galaxy-links.ts';
import { GalaxyDial } from './GalaxyDial.tsx';
import { GalaxyThumb } from './GalaxyThumb.tsx';
import { START_GROUPS, START_KEYS, applyStart, bringBack, fromDesign, ownChanges, surprise, variations, HOW_DIFFERENT, type GalaxyStart, type HowDifferent, type StartKey } from '../../space/galaxy-starts.ts';
import { readMyGalaxies, keepMyGalaxy, dropMyGalaxy, type MyGalaxy } from '../my-galaxies.ts';
import { Help } from './Help.tsx';
import { heldStarsOf } from '../../domain/commands.ts';
import { galaxyVolume, designDraft, rayAt, shotOf, DETAIL } from '../../space/galaxy-volume.ts';
import { appearanceOf } from '../../space/galaxy-look.ts';
import { makeSpaceView, orbitCamera, spaceCamera } from '../../space/space-view.ts';
import { galaxyLens } from '../../space/galaxy6-view-on.ts';
import type { Camera } from '../../render-engine/camera.ts';
import { newSeed } from './Dialogs.tsx';
import { useStudioKeys, keyWords } from '../keys.ts';
import { emptyUndo, record, sealed, type UndoState } from '../undo.ts';
import { UndoButtons, useUndoScope } from './UndoButtons.tsx';
import { JobStops, useTick } from './Jobs.tsx';
import { useJobs, progressWords } from '../jobs.ts';
import { galaxyDifferences, designLabel, designSteps, leastWhy, applyLine, systemsLine, ridesGalaxy, dialWord, type GalaxyDesign } from '../galaxy-studio-model.ts';
import { dropDraft, targetOf } from '../drafts.ts';
import { GalaxyFilmSheet } from './GalaxyFilm.tsx';
import { FILM_JOB_KEY } from '../galaxy-film-job.ts';
import { keepGalaxyWorkers } from '../galaxy-workers.ts';
import { readStudioDraft, writeStudioDraft, galaxyCore, galaxyHeld, heldMeanRadius, finishGalaxy, newStudioGalaxy, type StudioDraft } from '../studio-drafts.ts';
import { Icon, Fold } from './Icon.tsx';

/** The badge's explanation, as on the New map page (D489). */
export const GALAXY_BETA = 'In beta: the Galaxy Studio is being built, step by step (the plan of 16 December 2026). What it makes works and is kept; more settings, kinds of galaxy and finished pictures come as it grows.';

type StepId = 'start' | 'shape' | 'arms' | 'extras' | 'map';
/** The steps built so far, in the plan's order (Stars and dust, Extras and Photograph come in later steps; Start, D913). */
const STEPS: Array<{ id: StepId; name: string }> = [
  { id: 'start', name: 'Start' },
  { id: 'shape', name: 'Shape' },
  { id: 'arms', name: 'Arms' },
  // (Step 11a, D917: Extras, with the Ring card, its first card; the plan's other cards come with their steps.)
  { id: 'extras', name: 'Extras' },
  { id: 'map', name: 'Map' },
];
type ViewId = 'above' | 'tilted' | 'side' | 'close' | 'whole';
// (galaxystudio-22, D913: "From afar" and "Full screen", no longer two names alike.)
const VIEWS: Array<{ id: ViewId; name: string; tip: string }> = [
  { id: 'above', name: 'From above', tip: 'Straight down on the galaxy' },
  { id: 'tilted', name: 'Tilted', tip: 'Seen at a slant, as most galaxies are photographed' },
  { id: 'side', name: 'From the side', tip: 'Edge on: the thin disc and the middle standing out of it' },
  { id: 'close', name: 'Close in', tip: 'Close to the home system: the arms\' star clouds and dust' },
  { id: 'whole', name: 'From afar', tip: 'The whole galaxy with the dark around it' },
];

/** A view's camera for a galaxy (`home`: the home system, light-years). */
function viewCamera(v: ViewId, home: [number, number, number]): Camera {
  const c = spaceCamera();
  if (v === 'above') return { ...c, lat: 89.9 };
  if (v === 'side') return { ...c, lat: 0.5 };
  if (v === 'close') return { ...c, lat: 35, zoom: 2.6, target: [home[0], home[1], home[2]] };
  if (v === 'whole') return { ...c, zoom: -1 };
  return c;
}

/** The step each setting is set at (undo shows the step of what it took back). */
const STEP_OF: Record<string, StepId> = { 'from-start': 'start', 'from-mine': 'start', 'bring-back': 'start', birth: 'shape', faint: 'shape', halo: 'shape', haloSize: 'shape', clusters: 'shape', kind: 'shape', middle: 'shape', round: 'shape', sersic: 'shape', lop: 'shape', where: 'shape', boxy: 'shape', thick: 'shape', flare: 'shape', warp: 'shape', lifted: 'shape', bar: 'shape', size: 'shape', 'details-disc': 'shape', arms: 'arms', winding: 'arms', seed: 'arms', start: 'arms', reach: 'arms', 'details-arms': 'arms', 'arm-name': 'arms', systems: 'map', lie: 'map', clear: 'map', 'other-systems': 'map', 'other-names': 'map' };
/** The dials of each step that a lock or "Back to worked out" reaches (D912). */
const STEP_DIALS: Record<StepId, string[]> = { start: [], extras: [], shape: ['kind', 'middle', 'bar', 'size', 'birth', 'where', 'lop', 'round', 'sersic', 'boxy', 'thick', 'flare', 'warp', 'lifted', 'faint', 'halo', 'haloSize', 'clusters'], arms: ['arms', 'winding', 'fleece', 'seed', 'start', 'reach', 'branch', 'angular', 'corners'], map: ['systems', 'lie', 'clear'] };
const opt = (k: string): GalaxyOption => galaxyOption(k)!;
/** A design's six fields, as a galaxy map keeps them beside it. */
const sixOf = (d: Design): Partial<GalaxySettings> => { const x = summaryOf(d); return { seed: x.seed, systems: x.systems, arms: x.arms, pitch: x.pitch, radiusLy: x.radiusLy, bar: x.bar }; };

/** A new galaxy's settings: the New map page's (today's kind of galaxy), with its own record (D901). */
const newGalaxy = (): GalaxySettings => newStudioGalaxy();

const num = (n: number) => Math.round(n).toLocaleString('en-GB');
const windingWord = (p: number) => (p < 10 ? 'tight' : p < 20 ? 'medium' : p < 30 ? 'open' : 'very open');
const sizeWord = (r: number) => (r < 8000 ? 'dwarf' : r < 30000 ? 'small' : r < 70000 ? 'like the Milky Way' : r < 150000 ? 'large' : 'giant');

/** A worked-out value in words (for "set by hand · worked out it would be …"). */
const wordOf = (key: string, v: number): string => (key === 'winding' ? `${Math.round(v)}° (${windingWord(v)})` : dialWord(key, v));

/** One setting: its name and value, a track with a word at each end, and a line under it. */
function Dial({ id, name, value, min, max, step = 1, at, from, left, right, line, locked, onChange }: {
  id: string; name: string; value: string; min: number; max: number; step?: number; at: number; from?: (pos: number) => number;
  left: string; right: string; line?: string; locked?: string; onChange: (v: number) => void;
}) {
  return (
    <div className={`gs-dial ${locked ? 'locked' : ''}`} data-testid={`gs-dial-${id}`} title={locked}>
      <div className="gs-dial-name"><b>{name}</b> · <span data-testid={`gs-value-${id}`}>{value}</span>{locked && <span className="gs-lock" aria-label="fixed"><Icon name="lock" size={12} /></span>}</div>
      <input type="range" min={min} max={max} step={step} value={at} disabled={!!locked} onChange={(e) => onChange(from ? from(Number(e.target.value)) : Number(e.target.value))} data-testid={`gs-control-${id}`} aria-label={name} />
      <div className="gs-dial-ends"><span>{left}</span><span>{right}</span></div>
      {line && <div className="gs-dial-line">{line}</div>}
    </div>
  );
}

/** The studio. */
export function GalaxyStudio() {
  const s = useStore();
  const spaceId = s.studioSpaceId;
  const space = spaceId ? s.world?.get('map_space', spaceId) : null;
  const keptNow = space ? spaceSettingsOf(space)?.galaxy ?? null : null;
  const kept = keptNow ? galaxyCore(keptNow) : null;
  const target = targetOf(spaceId);
  const held = useMemo(() => galaxyHeld(spaceId), [spaceId, s.engine]);
  // Where it begins (read once): the draft kept from before, else the map's galaxy, else a new one. On a kept map whose
  // star systems do not ride the galaxy (made before step 3b, D902) the arms, winding and pattern number are always the
  // map's, and the star systems never below its highest held one.
  const [start] = useState(() => {
    const d = readStudioDraft<GalaxySettings>('galaxy', target);
    const fresh = kept ? { ...kept } : newGalaxy();
    // (D913: a new galaxy opens on its starting points; a map's at Shape.)
    if (!d) return { g: fresh, base: fresh, name: space?.name ?? s.studioName ?? '', undo: emptyUndo<GalaxyDesign>(), step: (kept ? 'shape' : 'start') as StepId, resumed: null as null | { count: number; meanwhile: string[] } };
    let g = galaxyCore(d.work);
    if (kept && !ridesGalaxy(kept)) g = { ...g, kind: kept.kind, arms: kept.arms, pitch: kept.pitch, seed: kept.seed, systems: Math.max(held.least, g.systems) };
    const meanwhile = kept ? galaxyDifferences(galaxyCore(d.base), kept) : [];
    const name = d.name || space?.name || s.studioName || '';
    const count = galaxyDifferences(kept ?? galaxyCore(d.base), g).length + (kept && name.trim() && name.trim() !== space?.name ? 1 : 0);
    return { g, base: kept ?? galaxyCore(d.base), name, undo: designSteps(d.undo as unknown as UndoState<GalaxyDesign> | undefined, name) ?? emptyUndo<GalaxyDesign>(), step: (STEPS.some((x) => x.id === d.step) ? d.step : 'shape') as StepId, resumed: { count, meanwhile } };
  });
  const [g, setG] = useState<GalaxySettings>(start.g);
  const [undo, setUndo] = useState<UndoState<GalaxyDesign>>(start.undo);
  const [resumed, setResumed] = useState(start.resumed);
  const [name, setName] = useState(start.name);
  const [step, setStep] = useState<StepId>(start.step);
  const model = useMemo(() => galaxyModel(g), [g.kind, g.seed, g.arms, g.pitch, g.radiusLy, g.bar, g.design]);
  const [view, setView] = useState<ViewId | null>('tilted');
  const [camera, setCamera] = useState<Camera>(() => viewCamera('tilted', model.home));
  const [whole, setWhole] = useState(false);
  const vol = galaxyVolume();
  // (On a kept map whose star systems do not ride the galaxy, the arms, their winding and the pattern number stay as
  // they are: changing them would cut its realms apart. Where they ride (D902), all can change, and fewer star systems
  // leave out only those nobody holds.)
  const rides = ridesGalaxy(kept);
  const fixed = kept && !rides ? 'On a kept map these three stay as they are for now: changing them would cut its realms apart. They open up when star systems follow the galaxy (a later step).' : undefined;
  const least = kept && !rides ? held.least : 0;
  const keptKey = kept ? JSON.stringify(kept) : '';
  // (The held system's name as the map has it now; the held systems' mean distance from the middle, for Apply's line.)
  const why = useMemo(() => (kept && !rides ? leastWhy(held, (id) => galaxyCatalogue(kept).byId.get(id)?.name) : null), [held, keptKey]);
  const meanR = useMemo(() => (kept ? heldMeanRadius(kept, held) : 0), [held, keptKey]);
  // (D902) Where the star systems ride, Apply's line comes from the result: the held systems kept whole as Apply keeps them.
  const realmsHeld = useMemo(() => (kept && rides && spaceId && s.world ? heldStarsOf(s.world, spaceId) : []), [held, keptKey]);
  const moves = useMemo(() => (kept && rides && realmsHeld.length ? heldMoves(kept, keepRealms(kept, g, realmsHeld), realmsHeld) : null), [realmsHeld, keptKey, g]);
  // What is not on the map yet: the settings that differ from the map's (or, for a new galaxy, from where it began), and the name.
  const differs = galaxyDifferences(kept ?? start.base, g);
  const renamed = !!kept && !!name.trim() && name.trim() !== space?.name;
  const changes = differs.length + (renamed ? 1 : 0);
  // (Only what differs from the start is work to keep: steps taken back, or a dial moved and moved back, are not; D496.)
  const unused = kept ? changes > 0 : differs.length > 0 || name.trim() !== (s.studioName ?? '').trim();

  /** A change of the design by one control: a step of the studio's undo (`rename`: the name with it, in the same step). */
  const change = (key: string, patch: Partial<GalaxySettings>, rename?: string, label?: string) => {
    const next = { ...g, ...patch };
    if (next.systems < least) next.systems = least;
    setUndo((u) => record(u, key, { g, name }, { g: next, name: rename ?? name }, label ? () => label : designLabel, Date.now()));
    setG(next);
    if (rename !== undefined) setName(rename);
  };
  /** The name typed (D498, galaxystudio-4): a step too, one for a stay in its box, not one a letter. */
  const typeName = (v: string) => { setUndo((u) => record(u, 'name', { g, name }, { g, name: v }, designLabel, Date.now(), true)); setName(v); };
  // The studio's steps are the app's Undo while it is open (D498): the same buttons, keys and words.
  useUndoScope<GalaxyDesign>('the studio', undo, (r) => {
    setUndo(r.state);
    setG(r.value.g);
    setName(r.value.name);
    const st = STEP_OF[r.entry.key] ?? (r.entry.key.startsWith('ring') || r.entry.key.startsWith('little') || r.entry.key.startsWith('touch') ? 'extras' : undefined);
    if (st) setStep(st);
  });

  // The draft, written on every change (the plan: nothing is lost on ×); none while nothing is unused.
  useEffect(() => {
    if (!unused) { dropDraft('galaxy', target); return; }
    const d: StudioDraft<GalaxySettings> = { v: 1, base: kept ?? start.base, work: g, name, undo: undo as unknown as UndoState<GalaxySettings>, step, savedAt: Date.now() };
    writeStudioDraft('galaxy', target, d);
  }, [g, name, undo, step, unused]);

  const choose = (v: ViewId) => { setView(v); setCamera(viewCamera(v, model.home)); };
  // × asks nothing and loses nothing: the work stays as a draft, and a note says so.
  const close = () => store.closeKept('galaxy', target, unused);
  // (D901: its face-on picture for computers without 3D made first, a moment; the button waits meanwhile.)
  const [busy, setBusy] = useState(false);
  const finish = async () => {
    if (busy) return;
    setBusy(true);
    try { if (await finishGalaxy(g, name, spaceId)) store.set({ dialog: null, keptNote: null }); } finally { setBusy(false); }
  };
  /** Back to the map as it is (or a new galaxy): itself a step, so nothing is lost. */
  const startAgain = () => { change('start', kept ? { ...kept } : newGalaxy(), kept ? space?.name ?? '' : undefined); setResumed(null); };
  // (Escape: the whole screen first, then the studio itself, as × does: its work is kept, D497, galaxystudio-8.)
  // (D913: B held shows Before; Escape folds an open menu first.)
  const keyRef = useRef<{ canBefore: boolean; menus: boolean; closeMenus: () => void; painting: boolean; stopPainting: () => void }>({ canBefore: false, menus: false, closeMenus: () => undefined, painting: false, stopPainting: () => undefined });
  useStudioKeys({ undo: () => store.undo(), redo: () => store.redo(),
    escape: () => { if (keyRef.current.menus) { keyRef.current.closeMenus(); return true; } if (keyRef.current.painting) { keyRef.current.stopPainting(); return true; } if (whole) { setWhole(false); return true; } return false; }, close,
    other: (e) => { if ((e.key === 'b' || e.key === 'B') && keyRef.current.canBefore) { setBefore(true); return true; } return false; } });
  const finishLine = kept ? applyLine(held, kept, g, meanR, moves) + (renamed && !differs.length ? ` Renamed "${name.trim()}".` : '')
    : `Makes a new galaxy map${name.trim() ? `, "${name.trim()}"` : ''}, with ${num(g.systems)} star systems to give to countries and factions (one step: Undo takes it back).`;
  const set = (key: string) => (patch: Partial<GalaxySettings>) => change(key, patch);
  // (Step 7a, D912) The design as drawn, where the studio's shape draws it (galaxies made since step 3b): its dials set
  // through it, so that a value set by hand is marked so, a worked-out one is not, and the six follow.
  const d = studioDesign(g);
  const d1 = d && d.gen.shape >= 1 ? d : null;
  const putDesign = (key: string, next: Design, label?: string) => change(key, { v: 2, design: next, ...sixOf(next) }, undefined, label);
  /** A design as this galaxy's settings (a start's, a variation's: for their pictures and previews). */
  const gOf = (next: Design): GalaxySettings => ({ ...g, v: 2, design: next, ...sixOf(next) });
  const worked = (dd: Design, k: string, v: number) => designSet(dd, k, v, false);
  /** A dial moved by hand: the kind moves the dials it drives that are not set by hand; any other is set by hand. */
  const setDial = (key: string, v: number) => {
    if (!d) return;
    putDesign(key, key === 'kind' ? followKind(d, v, worked) : designSet(d, key, v));
  };
  /** Its ↺: no longer set by hand, the kind sets it again. */
  const handBack = (key: string) => { if (d1 && linked(key)) { const u = designUnhand(d1, key); putDesign(key, worked(u, key, workedOut(key, kindOf(u)))); } };
  const lock = (key: string, on: boolean) => { if (d) putDesign(`lock-${key}`, designLock(d, key, on)); };
  const stepKeys = STEP_DIALS[step];
  const stepLocked = !!d && stepKeys.every((k) => d.locked.includes(k));
  /** Lock this step (or unlock it): every dial of it. */
  const lockStep = () => { if (!d) return; let n = d; for (const k of stepKeys) n = designLock(n, k, !stepLocked); putDesign(`lock-${step}`, n); };
  /** Back to worked out: every dial of this step the kind drives, unless locked. */
  const backStep = () => {
    if (!d1) return;
    let n = d1;
    for (const k of KIND_LINKS) if (stepKeys.includes(k) && !n.locked.includes(k)) { n = designUnhand(n, k); n = worked(n, k, workedOut(k, kindOf(n))); }
    putDesign(`worked-${step}`, n);
  };
  const stepWorkedOut = !!d1 && KIND_LINKS.some((k) => stepKeys.includes(k) && !d1.locked.includes(k) && dialState(d1, opt(k)).hand);
  const [more, setMore] = useState(false);
  /** A dial of the design (the kind's links, its bands and tick, its lock). */
  const dial = (key: string, value: string, o2: { fixed?: string; line?: string; step?: number; tip?: string } = {}) => {
    if (!d) return null;
    const o = opt(key), st = dialState(d, o);
    return <GalaxyDial key={key} o={o} state={st} value={value} worked={st.worked === null ? undefined : wordOf(key, st.worked)}
      onChange={(v) => setDial(key, v)} onHandBack={() => handBack(key)} onLock={(on) => lock(key, on)} fixed={o2.fixed} line={o2.line} step={o2.step} tip={o2.tip} />;
  };
  // (Where the studio's shape does not draw the galaxy, a kept map's older one: the kind, the middle and the arms' course stay as made.)
  const older = !d1 ? 'This map\'s galaxy was made before the studio\'s own shape: its kind, its middle and where its arms begin stay as made.' : undefined;
  // (Where the arms begin counts only without a bar: with one they begin at its ends.)
  // (D915: angular arms count too: past a little, not seen in nature.)
  // (D918: Lopsided and where stars are born count too; D919: the thick disc, the flare and the bent edges; D920: how faint, the glow round it and its size.)
  const what = d ? howCommon(d, [opt('middle'), opt('size'), opt('arms'), opt('winding'), ...(g.bar || !d1 ? [] : [opt('start')]), ...(d1 ? [opt('angular'), opt('lop'), opt('where'), opt('thick'), opt('flare'), opt('warp'), opt('faint'), opt('halo'), opt('haloSize')] : [])]) : null;
  // (D916, D915's fault: a galaxy past nature has no real twin: the Square spiral was shown beside M51.)
  const twin = d && what?.word !== 'not seen in nature' ? twinOf(d) : null;
  // (D914: E has no bar's letter; S0 and the spirals SB with a bar.)
  // (D917: with rings, de Vaucouleurs' letters: (R) for an outer ring, (r) for an inner one, (nr) for a nuclear one alone.)
  const rl = ringLetters(d && d.gen.shape >= 1 ? d : null);
  // (D918: a ragged one IBm with a bar, as NGC 4449.)
  const kindCode = d ? (kindStop(kindOf(d)).code.startsWith('S') ? `${rl.before}${g.bar ? 'SB' : 'S'}${rl.inner}${kindStop(kindOf(d)).code.slice(1)}` : kindStop(kindOf(d)).code === 'Im' ? (g.bar ? 'IBm' : 'Im') : kindStop(kindOf(d)).code) : '';
  /** (D914) The kind has faded the arms away (S0 and smooth galaxies; D918: Im): the Arms step says so. */
  const ragged = !!d1 && kindOf(d1) > 7.5;
  const armless = !!d1 && (kindOf(d1) < -0.5 || kindOf(d1) > 9.5);
  /** (D918) New stars crowded in the middle: a starburst (a blue compact dwarf if small and ragged). */
  const burst = !!d1 && (d1.dials.where ?? 0.5) < 0.3, compact = burst && ragged && d1!.dials.size < 8000;
  /** (D914) What kind of galaxy it is, in words. */
  const kindWords = compact ? 'a blue compact dwarf' : `${d1 && kindOf(d1) < -3.5 ? 'a smooth galaxy' : ragged ? (g.bar ? 'a barred ragged galaxy' : 'a ragged galaxy') : armless ? (g.bar ? 'a barred lens-shaped galaxy' : 'a lens-shaped galaxy') : g.bar ? 'a barred spiral' : 'a spiral'}${burst ? ' with a starburst' : ''}`;
  const kindPlural = compact ? 'blue compact dwarfs' : d1 && kindOf(d1) < -3.5 ? 'smooth galaxies' : ragged ? 'ragged galaxies' : armless ? 'lens-shaped galaxies' : 'spirals';
  const sb = d ? starsAndBirth(d) : null;
  const armNameList = d1 && armsPart(d1) ? armNames(d1, g.arms) : [];

  // ---- Step 11a (D917): Extras, the Ring card ----
  const rings = d1 ? ringParts(d1) : [];
  /** The card being edited (only one is open: the plan, section 2). */
  const [openRing, setOpenRing] = useState<number | null>(null);
  /** Where a new ring goes, worked out to suit the galaxy (L25): round the bar first, then far out, then round the heart. */
  const nextWhere = (dd: Design): 0 | 1 | 2 => { const w = ringParts(dd).map(ringWhere); return !w.includes(1) ? 1 : !w.includes(2) ? 2 : !w.includes(0) ? 0 : 1; };
  const ringAdded = d1 && rings.length < MOST_RINGS ? addRing(d1, nextWhere(d1)) : null;
  const ringName = (w: 0 | 1 | 2) => RING_KINDS[w].name;
  const ringPlace = (w: 0 | 1 | 2) => (w === 1 && !g.bar ? 'a sixth of the way out' : w === 0 && !g.bar ? 'round the heart' : RING_KINDS[w].word);
  const addOne = () => { if (!d1 || !ringAdded) return; const id = d1.nextId; putDesign('ring-add', ringAdded); setOpenRing(id); setPreview(null); };
  /** A ring's dial (its card's: no kind drives it, so no tick, hand or lock). */
  const ringDial = (id: number, key: string, o2: { step?: number } = {}) => {
    const p = rings.find((x) => x.id === id), o = ringOption(key);
    if (!d1 || !p || !o) return null;
    const v = ringValue(p, o);
    return <GalaxyDial key={key} o={o} state={{ value: v, worked: null, hand: false, locked: false, band: o.band ?? null, nature: Array.isArray(o.past) ? o.band ?? null : null }}
      value={key === 'ringWhere' ? `${ringName(ringWhere(p))} · ${ringPlace(Math.round(v) as 0 | 1 | 2)}` : dialWord(key, v)} step={o2.step}
      onChange={(x) => putDesign(`ring-${id}-${key}`, setRing(d1, id, key, x))} />;
  };
  // ---- Step 14a (D920): Extras, the Little galaxies card ----
  const little = d1 ? littlePart(d1) : undefined;
  const littleAdded = d1 && !little ? addLittle(d1) : null;
  const [openLittle, setOpenLittle] = useState(false);
  const addLittleOne = () => { if (!d1 || !littleAdded) return; putDesign('little-add', littleAdded); setOpenLittle(true); setPreview(null); };
  /** A Little galaxies dial (its card's: no kind drives it, so no tick, hand or lock). */
  const littleDial = (key: string, o2: { step?: number } = {}) => {
    const o = littleOption(key);
    if (!d1 || !little || !o) return null;
    return <GalaxyDial key={key} o={o} state={{ value: littleValue(little, o), worked: null, hand: false, locked: false, band: o.band ?? null, nature: Array.isArray(o.past) ? o.band ?? null : null }}
      value={dialWord(key, littleValue(little, o))} step={o2.step} onChange={(x) => putDesign(`little-${key}`, setLittle(d1, key, x))} />;
  };
  // ---- Step 16a (D921): Extras, Your own touches (the brushes) ----
  const touches = d1 ? designTouches(d1) : [];
  const [openTouch, setOpenTouch] = useState(false);
  /** Painting (a mode with Done, the plan, section 2): a drag on the picture paints instead of turning it. */
  const [painting, setPainting] = useState(false);
  /** The brush: what it paints, its size across (light-years), strength, softness, Tint's colour (the tool's, not the galaxy's). */
  const [brush, setBrush] = useState<{ what: TouchWhat; size: number; strength: number; soft: number; tint: string }>(() => ({ what: 'birth', size: 2000, strength: 0.5, soft: 0.5, tint: TINTS[0].hex }));
  /** The stroke being painted (its points), shown on the galaxy as it grows; one step of Undo when the brush is lifted. */
  const [wet, setWet] = useState<number[] | null>(null);
  const strokeOf = (pts: number[]) => ({ what: brush.what, size: brush.size, strength: brush.strength, soft: brush.soft, ...(brush.what === 'tint' ? { tint: brush.tint } : {}), pts });
  const startTouches = () => { setOpenTouch(true); setPainting(true); setPreview(null); };
  const strokeDone = (pts: number[]) => {
    setWet(null);
    if (!d1 || !pts.length) return;
    const next = addTouch(d1, strokeOf(pts));
    if (next !== d1) putDesign('touch-add', next, `Painted ${touchWords(brush).replace(/^./, (c) => c.toLowerCase())}`);
  };
  const wetG = useMemo(() => (wet && d1 ? gOf(addTouch(d1, strokeOf(wet))) : null), [wet, g, brush]);
  const brushDial = (key: string, o2: { step?: number } = {}) => {
    const o = brushOption(key)!, v = key === 'brushSize' ? brush.size : key === 'brushStrength' ? brush.strength : brush.soft;
    return <GalaxyDial key={key} o={o} state={{ value: v, worked: null, hand: false, locked: false, band: null, nature: null }} value={dialWord(key, v)} step={o2.step}
      onChange={(x) => setBrush((b) => (key === 'brushSize' ? { ...b, size: x < 100 ? Math.round(x) : x < 1000 ? Math.round(x / 10) * 10 : Math.round(x / 100) * 100 } : key === 'brushStrength' ? { ...b, strength: x } : { ...b, soft: x }))} />;
  };
  // (Painting stops when another step is chosen.)
  useEffect(() => { if (step !== 'extras') setPainting(false); }, [step]);
  const [names, setNames] = useState<Record<number, string>>({});

  // ---- Step 7b (D913): starting points, Surprise me, variations, Before, My galaxies and this project's galaxies ----
  /** What the picture shows in place of your design: a start or variation under the pointer ("Preview"). */
  const [preview, setPreview] = useState<{ g: GalaxySettings; label: string; side?: boolean; sideLat?: number; far?: boolean } | null>(null);
  const hoverAt = useRef(0);
  const hover = (p: { g: GalaxySettings; label: string; side?: boolean; sideLat?: number; far?: boolean }) => { window.clearTimeout(hoverAt.current); hoverAt.current = window.setTimeout(() => setPreview(p), 140); };
  const unhover = () => { window.clearTimeout(hoverAt.current); setPreview(null); };
  useEffect(() => () => window.clearTimeout(hoverAt.current), []);
  /** Your own changes a start or Surprise me replaced, for "Bring back your own changes". */
  const [replaced, setReplaced] = useState<{ before: Design; keys: StartKey[]; names: string[] } | null>(null);
  const takeAsStart = (key: string, next: Design, label: string) => {
    if (!d1) return;
    const own = ownChanges(d1, next);
    putDesign(key, next, label);
    setReplaced(own.keys.length ? { before: d1, keys: own.keys, names: own.names } : null);
    setPreview(null);
  };
  const chooseStart = (st: GalaxyStart) => {
    if (!d1) return;
    takeAsStart('from-start', applyStart(d1, st), `Starting point: ${st.name}`);
    // (Its picture is seen from the side: so is the galaxy, unless the view was turned by hand.)
    if (st.side && view !== null) choose('side');
  };
  const lockedKept = d1 ? d1.locked.filter((k) => (START_KEYS as readonly string[]).includes(k)).length : 0;
  const [beyond, setBeyond] = useState(false);
  const [surpriseMenu, setSurpriseMenu] = useState(false);
  const doSurprise = () => { if (d1) takeAsStart('surprise', surprise(d1, newSeed(), beyond), `Surprise me${beyond ? ' (beyond real galaxies too)' : ''}`); };
  const bring = () => { if (d1 && replaced) { putDesign('bring-back', bringBack(replaced.before, d1, replaced.keys), `Your own changes brought back: ${replaced.names.join(', ')}`); setReplaced(null); } };
  // Variations (after the first change: the plan, "nine more appear after the first change").
  const [how, setHow] = useState<HowDifferent>('some');
  const [round, setRound] = useState(0);
  const changed = undo.undo.length > 0 || differs.length > 0;
  const designKey = d1 ? JSON.stringify(d1) : '';
  const vars = useMemo(() => (d1 && changed ? variations(d1, round, how) : []), [designKey, round, how, changed]);
  // My galaxies, and this project's galaxies (other galaxy maps made in the studio).
  const [mine, setMine] = useState<MyGalaxy[]>(() => readMyGalaxies());
  const [keptMine, setKeptMine] = useState<string | null>(null);
  const keepMine = () => { const e = keepMyGalaxy(name || 'A galaxy of my own', g); if (e) { setMine(readMyGalaxies()); setKeptMine(e.name); } else setKeptMine(''); };
  const ours = useMemo(() => (s.world?.all('map_space') ?? []).filter((m) => m.id !== spaceId).flatMap((m) => {
    const x = spaceSettingsOf(m)?.galaxy, dd = x ? studioDesign(x) : null;
    return x && dd && dd.gen.shape >= 1 ? [{ id: m.id, name: m.name, g: galaxyCore(x) }] : [];
  }), [s.world, s.engine, spaceId]);
  const takeYours = (label: string, src: GalaxySettings) => { const sd = studioDesign(src); if (d1 && sd) takeAsStart('from-mine', fromDesign(d1, sd), `Starting point: ${label}`); };
  // Before (hold it, or B): the picture before your last change, as opened, or as the map is.
  const [before, setBefore] = useState(false);
  const [beforeOf, setBeforeOf] = useState<'last' | 'opened' | 'map'>('last');
  const [beforeMenu, setBeforeMenu] = useState(false);
  // (D922, step 17b) The Film… sheet under the header's button.
  const [filmOpen, setFilmOpen] = useState(false);
  const lastBefore = undo.undo.length ? undo.undo[undo.undo.length - 1].before.g : null;
  const beforeG = beforeOf === 'map' ? kept : beforeOf === 'opened' ? start.g : lastBefore;
  const beforeWords = beforeOf === 'map' ? 'As the map is' : beforeOf === 'opened' ? 'As opened' : 'Before your last change';
  const canBefore = !!lastBefore || (!!kept && differs.length > 0);
  useEffect(() => {
    const up = (e: KeyboardEvent) => { if (e.key === 'b' || e.key === 'B') setBefore(false); };
    const off = () => setBefore(false);
    window.addEventListener('keyup', up); window.addEventListener('blur', off);
    return () => { window.removeEventListener('keyup', up); window.removeEventListener('blur', off); };
  }, []);
  const shown = before && beforeG ? beforeG : wetG ?? preview?.g ?? g;
  const sideCamera = useMemo(() => viewCamera('side', model.home), [model]);
  const shownLabel = before && beforeG ? beforeWords : preview?.label ?? null;
  keyRef.current = { canBefore, menus: surpriseMenu || beforeMenu || filmOpen, closeMenus: () => { setSurpriseMenu(false); setBeforeMenu(false); setFilmOpen(false); }, painting, stopPainting: () => setPainting(false) };

  return (
    <div className={`gs ${whole ? 'whole' : ''}`} role="dialog" aria-label="Galaxy Studio" data-testid="galaxy-studio">
      <header className="gs-head">
        <h2>Galaxy Studio</h2>
        <span className="beta" title={GALAXY_BETA} data-testid="gs-beta">Beta <span className="beta-q">?</span></span>
        <input className="gs-name" value={name} placeholder="Its name, e.g. The Far Spiral" onChange={(e) => typeName(e.target.value)} onBlur={() => setUndo(sealed)} data-testid="gs-name" aria-label="Name" />
        <span className="gs-head-gap" />
        <BigPictureLabel />
        {/* (D922, step 17b) A simple film of the galaxy as designed, from the view shown. */}
        {vol && <span className="gs-film-at">
          <button className={filmOpen ? 'on' : ''} aria-haspopup="dialog" aria-expanded={filmOpen} onClick={() => setFilmOpen(!filmOpen)} data-testid="gs-film" title="A film of your galaxy: the camera round it or through it, saved as a video file">Film…</button>
          {filmOpen && <GalaxyFilmSheet g={g} camera={camera} radius={model.radiusLy} name={name} onClose={() => setFilmOpen(false)} />}
        </span>}
        {/* (D498) The app's own Undo and Redo, where the app's are: at the right of the bar. */}
        <UndoButtons ids={['gs-undo', 'gs-redo']} className="gs-undo" arrows />
        <button className="primary" onClick={finish} disabled={busy || (kept ? changes === 0 : false)} title={kept && changes === 0 ? 'The map already has this galaxy' : finishLine} data-testid="gs-finish">{kept ? 'Apply to this map' : 'Use this galaxy for a new map'}</button>
        <button className="close icon-only" onClick={close} aria-label="Close" title="Close the studio" data-testid="gs-close"><Icon name="close" /></button>
      </header>

      <nav className="gs-left" aria-label="Steps">
        <ol className="gs-steps">
          {STEPS.map((st, i) => <li key={st.id}><button className={step === st.id ? 'on' : ''} onClick={() => setStep(st.id)} data-testid={`gs-step-${st.id}`}><span className="gs-step-no">{i + 1}</span>{st.name}</button></li>)}
        </ol>
        {replaced && <div className="gs-bring" data-testid="gs-bring">
          <span>Bring back your own changes: {replaced.names.join(', ')}</span>
          <span className="gs-resumed-do">
            <button className="link" onClick={bring} data-testid="gs-bring-back">Bring back</button>
            <button className="link icon-only" onClick={() => setReplaced(null)} aria-label="Put this away" title="Put this away" data-testid="gs-bring-hide"><Icon name="close" size={12} /></button>
          </span>
        </div>}
        {resumed && <div className="gs-resumed" data-testid="gs-resumed">
          <b>Where you left off</b> ({kept ? (resumed.count ? `${resumed.count === 1 ? 'one change' : `${resumed.count} changes`} not applied` : 'nothing left to apply') : 'not made into a map yet'})
          {resumed.meanwhile.length > 0 && <div className="gs-meanwhile" data-testid="gs-meanwhile">The map changed meanwhile: {resumed.meanwhile.join('; ')}.</div>}
          <div className="gs-resumed-do">
            <button className="link" onClick={startAgain} data-testid="gs-start-again">{kept ? 'Start from the map as it is' : 'Start a new galaxy'}</button>
            <button className="link icon-only" onClick={() => setResumed(null)} aria-label="Put this away" title="Put this away" data-testid="gs-resumed-hide"><Icon name="close" size={12} /></button>
          </div>
        </div>}
        <div className="gs-panel" data-testid={`gs-panel-${step}`}>
          {step === 'start' && <>
            <h4>Where to begin</h4>
            {!d1 ? <p className="gs-fixed" data-testid="gs-starts-older">{older}</p> : <>
              {START_GROUPS.map((grp) => <div key={grp.name} className="gs-start-group">
              <div className="gs-more-title">{grp.name}</div>
              <div className="gs-starts" role="list" aria-label={`Starting points: ${grp.name}`} data-testid={grp.name === 'Spirals' ? 'gs-starts' : grp.name === 'Beyond real galaxies' ? 'gs-starts-beyond' : grp.name === 'Lively' ? 'gs-starts-lively' : grp.name === 'From the side' ? 'gs-starts-side' : grp.name === 'Faint' ? 'gs-starts-faint' : 'gs-starts-smooth'}>
                {grp.starts.map((st) => {
                  const sg = gOf(applyStart(d1, st));
                  return <button key={st.id} role="listitem" className={`gs-start ${d1.start === st.id ? 'on' : ''}`} onClick={() => chooseStart(st)} data-testid={`gs-start-${st.id}`}
                    onPointerEnter={() => hover({ g: sg, label: `Preview: ${st.name}, like ${st.like}`, side: st.side, sideLat: st.sideLat })} onPointerLeave={unhover} onFocus={() => hover({ g: sg, label: `Preview: ${st.name}, like ${st.like}`, side: st.side, sideLat: st.sideLat })} onBlur={unhover}
                    title={`${st.name}: like ${st.like}, ${st.about}. Replaces the Shape and Arms settings (locked ones stay)`}>
                    <GalaxyThumb g={sg} view={st.side ? (st.sideLat ?? 'side') : 'tilted'} w={66} h={50} testId={`gs-start-pic-${st.id}`} />
                    <span>{st.name}</span>
                  </button>;
                })}
              </div>
              </div>)}
              <p className="gs-note">Each but the last group is like a real galaxy: point at one to see it big. It replaces the Shape and Arms settings{lockedKept ? `, keeping ${lockedKept} locked` : ' (a locked dial stays)'}; the Map step, the name and the view stay.</p>
              <h4>My galaxies{'\u00a0'}<Help text="Galaxies you keep here are offered in every project, on this computer. Only their shape is kept: no star systems held, no names of a project's own." className="gs-q" /></h4>
              {mine.length > 0 && <div className="gs-starts" role="list" aria-label="My galaxies" data-testid="gs-mine">
                {mine.map((m) => <span key={m.id} className="gs-start-wrap" role="listitem">
                  <button className="gs-start" onClick={() => takeYours(m.name, m.g)} data-testid="gs-mine-item" title={`${m.name}: kept ${m.at.slice(0, 10)}. Replaces the Shape and Arms settings (locked ones stay)`}
                    onPointerEnter={() => hover({ g: { ...g, ...m.g, appearance: g.appearance }, label: `Preview: ${m.name}` })} onPointerLeave={unhover}>
                    <GalaxyThumb g={{ ...m.g, appearance: g.appearance }} w={66} h={50} />
                    <span>{m.name}</span>
                  </button>
                  <button className="gs-start-drop icon-only" onClick={() => { dropMyGalaxy(m.id); setMine(readMyGalaxies()); }} aria-label={`Remove ${m.name} from My galaxies`} title="Remove from My galaxies (the maps made from it stay)" data-testid="gs-mine-drop"><Icon name="close" size={12} /></button>
                </span>)}
              </div>}
              <div className="gs-more-row"><span>{keptMine ? `Kept: “${keptMine}”` : keptMine === '' ? 'This computer would not keep it' : mine.length ? `${mine.length} kept` : 'None kept yet'}</span><button className="small" onClick={keepMine} data-testid="gs-keep-mine" title="Keep this galaxy's shape in My galaxies, offered in every project">Keep this one</button></div>
              {ours.length > 0 && <>
                <h4>This project's galaxies</h4>
                <div className="gs-starts" role="list" aria-label="This project's galaxies" data-testid="gs-ours">
                  {ours.map((m) => <button key={m.id} role="listitem" className="gs-start" onClick={() => takeYours(m.name, m.g)} data-testid="gs-ours-item" title={`${m.name}: a galaxy map of this project. Replaces the Shape and Arms settings (locked ones stay); that map stays as it is`}
                    onPointerEnter={() => hover({ g: { ...g, ...m.g, appearance: g.appearance }, label: `Preview: ${m.name}` })} onPointerLeave={unhover}>
                    <GalaxyThumb g={{ ...m.g, appearance: g.appearance }} w={66} h={50} />
                    <span>{m.name}</span>
                  </button>)}
                </div>
              </>}
            </>}
          </>}
          {step === 'shape' && <>
            <h4>What shape is it?</h4>
            {d && dial('kind', `${kindStop(kindOf(d)).code} · ${kindStop(kindOf(d)).name}`, { fixed: older, step: 0.25, line: older ? undefined : kindOf(d) < 1 ? 'smooth and lens-shaped kinds: the arms fade out by S0, the disc and its dust by E; the kind sets the middle, unless you set it by hand' : kindOf(d) > 7 ? 'ragged kinds: the arms fade but one by Sm, that one by Im; the kind sets star birth, where it is and how lopsided, unless you set them by hand' : 'the kind sets the middle, the winding and where the arms begin, unless you set them by hand' })}
            {d && dial('middle', `${dialWord('middle', dialState(d, opt('middle')).value)}`, { fixed: older, step: 0.01 })}
            <div className="gs-dial" data-testid="gs-dial-bar">
              <div className="gs-dial-name"><b>Bar</b> · <span data-testid="gs-value-bar">{g.bar ? 'a bar across the middle' : 'none'}</span><Help text="Old stars in a bar across the middle: two galaxies in three have one, the Milky Way among them." className="gs-q" /></div>
              <div className="gs-choice" role="radiogroup" aria-label="Bar">
                <button className={!g.bar ? 'on' : ''} onClick={() => set('bar')({ bar: false })} data-testid="gs-bar-none">None</button>
                <button className={g.bar ? 'on' : ''} onClick={() => set('bar')({ bar: true })} data-testid="gs-bar-bar">A bar</button>
              </div>
            </div>
            {d ? dial('size', `${num(g.radiusLy * 2)} light-years across · ${sizeWord(g.radiusLy)}`, { step: 500, tip: 'Its width: the Milky Way is about 100,000 light-years across; the pale band is where spirals lie' })
              : <Dial id="size" name="Size" value={`${num(g.radiusLy * 2)} light-years across · ${sizeWord(g.radiusLy)}`} min={0} max={1000} at={Math.round((Math.log(g.radiusLy / 1000) / Math.log(500)) * 1000)}
                from={(p) => Math.round((1000 * Math.pow(500, p / 1000)) / 500) * 500 || 1000} left="dwarf" right="giant" line="The Milky Way is about 100,000 light-years across." onChange={(v) => set('size')({ radiusLy: Math.max(1000, Math.min(500000, v)) })} />}
            {d1 && <MoreSettings open={more} onOpen={setMore} count={15}>
              {dial('birth', dialWord('birth', dialState(d1, opt('birth')).value), { step: 0.01 })}
              {/* (Step 14a, D920) How faint the disc is (a smooth galaxy: its body), after the meter. */}
              {dial('faint', dialWord('faint', dialState(d1, opt('faint')).value), { step: 0.1 })}
              {/* (Step 12a, D918) Where stars are born, and how lopsided: ragged galaxies and starbursts. */}
              {dial('where', dialWord('where', dialState(d1, opt('where')).value), { step: 0.01 })}
              {dial('lop', dialWord('lop', dialState(d1, opt('lop')).value), { step: 0.01 })}
              {dial('round', dialWord('round', dialState(d1, opt('round')).value), { step: 0.1 })}
              {dial('sersic', dialWord('sersic', dialState(d1, opt('sersic')).value), { step: 0.05 })}
              {/* (Step 13a, D919) From the side: the middle boxy, the thick disc, the flare, the bent edges, the dust above the plane. */}
              <div className="gs-more-title">From the side</div>
              {dial('boxy', dialWord('boxy', dialState(d1, opt('boxy')).value), { step: 0.01, tip: g.bar ? undefined : 'Seen from the side, a round middle or a boxy one; with a bar, its inner part puffs up into a peanut (add a bar to see it)' })}
              {dial('thick', dialWord('thick', dialState(d1, opt('thick')).value), { step: 0.01 })}
              {dial('flare', dialWord('flare', dialState(d1, opt('flare')).value), { step: 0.05 })}
              {dial('warp', dialWord('warp', dialState(d1, opt('warp')).value), { step: 0.1 })}
              {dial('lifted', dialWord('lifted', dialState(d1, opt('lifted')).value), { step: 0.01 })}
              {/* (Step 14a, D920) Around it: the faint glow (the halo) and its size, the star clusters round it. */}
              <div className="gs-more-title">Around it</div>
              {dial('halo', dialWord('halo', dialState(d1, opt('halo')).value), { step: 0.05 })}
              {dial('haloSize', dialWord('haloSize', dialState(d1, opt('haloSize')).value), { step: 0.1 })}
              {dial('clusters', dialWord('clusters', dialState(d1, opt('clusters')).value))}
              <div className="gs-more-row"><span>The disc's clouds, dust and single stars</span><button className="small" onClick={() => { const disc = d1.parts.find((p) => p.type === 'disc'); if (disc) putDesign('details-disc', newRandomDetails(d1, disc.id)); }} data-testid="gs-details-disc" title="New random details for the disc alone: the arms, the middle and the star systems stay">New random details</button></div>
            </MoreSettings>}
          </>}
          {step === 'arms' && <>
            <h4>Its arms</h4>
            {fixed && <p className="gs-fixed" data-testid="gs-fixed"><Icon name="lock" size={12} /> {fixed}</p>}
            {armless && <p className="gs-fixed" data-testid="gs-armless">This kind of galaxy has no arms: move Kind of galaxy (step 2) towards the spirals and they come back as they are set here.</p>}
            {d ? dial('arms', String(g.arms), { fixed, tip: 'How many arms: most spirals have two to four (the pale band)' })
              : <Dial id="arms" name="Arms" value={String(g.arms)} min={1} max={8} at={g.arms} left="one" right="eight" locked={fixed} line="Most spirals have two to four." onChange={(v) => set('arms')({ arms: v })} />}
            {d ? dial('winding', `${Math.round(g.pitch)}° · ${windingWord(g.pitch)}`, { fixed, step: 0.25, tip: 'How far the arms open out as they go round (degrees): tight in big-middled spirals, open in loose ones; the pale band is where spirals of this kind lie' })
              : <Dial id="winding" name="Winding" value={`${Math.round(g.pitch)}° · ${windingWord(g.pitch)}`} min={4} max={40} at={g.pitch} left="tight" right="open" locked={fixed} line="How far the arms open out as they go round." onChange={(v) => set('winding')({ pitch: v })} />}
            {/* (Step 9a, D915) Tidy or fleecy: the galaxy's own arms, or many short pieces of arm about where they ran. */}
            {d1 && dial('fleece', dialWord('fleece', dialState(d1, opt('fleece')).value), { step: 0.01 })}
            <div className={`gs-dial ${fixed ? 'locked' : ''}`} data-testid="gs-dial-seed" title={fixed}>
              <div className="gs-dial-name"><b>Pattern number</b> · <span data-testid="gs-value-seed">{g.seed}</span>{fixed && <span className="gs-lock" aria-label="fixed"><Icon name="lock" size={12} /></span>}</div>
              <div className="gs-seed">
                <input type="number" min={1} value={g.seed} disabled={!!fixed} onChange={(e) => set('seed')({ seed: Math.max(1, Math.round(Number(e.target.value) || 1)) })} data-testid="gs-control-seed" aria-label="Pattern number" />
                <button disabled={!!fixed} onClick={() => set('seed-another')({ seed: newSeed() })} data-testid="gs-seed-another">Another</button>
              </div>
              <div className="gs-dial-line">Where each arm starts and how it wanders: the same number, the same galaxy.</div>
            </div>
            {d1 && <MoreSettings open={more} onOpen={setMore} count={7}>
              {dial('start', dialWord('start', dialState(d1, opt('start')).value), { step: 0.005, tip: g.bar ? 'How far out the arms begin, as a share of the size: with a bar they begin at its ends, so this shows once the bar is gone' : undefined })}
              {dial('reach', dialWord('reach', dialState(d1, opt('reach')).value), { step: 0.01 })}
              {dial('branch', dialWord('branch', dialState(d1, opt('branch')).value), { step: 0.01 })}
              {/* (Step 9a, D915) The odd shapes: angular arms, past nature but a little. */}
              <div className="gs-more-title">Odd shapes</div>
              {dial('angular', dialWord('angular', dialState(d1, opt('angular')).value), { step: 0.01 })}
              {dial('corners', dialWord('corners', dialState(d1, opt('corners')).value), { step: 1, tip: 'How many corners angular arms turn round in one turn: 4 a square spiral, 6 a six-sided one (shows once Arm shape is angular)' })}
              <div className="gs-more-row"><span>The arms' wander</span><button className="small" onClick={() => { const a = armsPart(d1); if (a) putDesign('details-arms', newRandomDetails(d1, a.id)); }} disabled={!armsPart(d1)} data-testid="gs-details-arms" title="New random details for the arms alone: how each wanders; the rest stays">New random details</button></div>
              {armNameList.length > 0 && <div className="gs-arm-names" data-testid="gs-arm-names">
                <div className="gs-more-title">Names of the arms</div>
                {armNameList.map((n, k) => <input key={k} value={names[k] ?? n} aria-label={`Arm ${k + 1}'s name`} data-testid={`gs-arm-name-${k}`}
                  onChange={(e) => setNames({ ...names, [k]: e.target.value })}
                  onBlur={(e) => { const v = e.target.value.trim(); setNames((x) => { const y = { ...x }; delete y[k]; return y; }); if (v && v !== n) { const a = armsPart(d1)!, next = { ...d1, parts: d1.parts.map((p) => (p.id === a.id ? { ...p, names: { ...p.names, [String(k)]: v.slice(0, 80) } } : p)) }; putDesign('arm-name', next); } }}
                  onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />)}
              </div>}
            </MoreSettings>}
          </>}
          {step === 'map' && <>
            <h4>On the map</h4>
            <Dial id="systems" name="Star systems" value={num(g.systems)} min={0} max={5000} step={10} at={g.systems} left="none" right="5,000" line="Along the arms and in the disc, to give to countries and factions and join with lanes; each stands for a region of stars." onChange={(v) => set('systems')({ systems: Math.max(least, v) })} />
            {why && <p className="gs-fixed" data-testid="gs-least"><Icon name="lock" size={12} /> {why}</p>}
            {d1 && d1.gen.systems >= 1 && <MoreSettings open={more} onOpen={setMore} count={4}>
              {dial('lie', dialWord('lie', dialState(d1, opt('lie')).value), { step: 0.01 })}
              {dial('clear', dialWord('clear', dialState(d1, opt('clear')).value), { step: 0.01 })}
              <div className="gs-more-row"><span>Where each star system lies</span><button className="small" onClick={() => putDesign('other-systems', otherSystems(d1, newSeed()))} data-testid="gs-other-systems" title="Places the star systems anew (new ones get new numbers); held ones and their realms stay where they are">Other star systems</button></div>
              <div className="gs-more-row"><span>The arms' and star systems' names</span><button className="small" onClick={() => putDesign('other-names', otherNames(d1, newSeed()))} data-testid="gs-other-names" title="Names every arm and star system anew; arms you renamed keep their names">Other names</button></div>
            </MoreSettings>}
          </>}
          {step === 'extras' && <>
            <h4>Anything else?</h4>
            {!d1 ? <p className="gs-fixed" data-testid="gs-extras-older">{older}</p> : <>
              <div className="gs-starts" role="list" aria-label="Add" data-testid="gs-adds">
                <button role="listitem" className="gs-start" onClick={addOne} disabled={!ringAdded} data-testid="gs-add-ring"
                  onPointerEnter={() => ringAdded && hover({ g: gOf(ringAdded), label: `Preview: ${ringName(nextWhere(d1)).toLowerCase()} added` })} onPointerLeave={unhover}
                  title={ringAdded ? `Add a ring: ${ringName(nextWhere(d1)).toLowerCase()}, ${ringPlace(nextWhere(d1))} (worked out to suit the galaxy; Undo takes it back)` : `At most ${MOST_RINGS} rings`}>
                  {ringAdded ? <GalaxyThumb g={gOf(ringAdded)} view="above" w={66} h={50} testId="gs-add-ring-pic" /> : <span className="gs-thumb-none" />}
                  <span>Ring</span>
                </button>
                {/* (Step 14a, D920) Little galaxies round it: one card, its count worked out by the galaxy's size (L19). */}
                <button role="listitem" className="gs-start" onClick={addLittleOne} disabled={!littleAdded} data-testid="gs-add-little"
                  onPointerEnter={() => littleAdded && hover({ g: gOf(littleAdded), label: 'Preview: little galaxies added', far: true })} onPointerLeave={unhover}
                  title={littleAdded ? 'Add little galaxies round it: dwarfs and Magellanic Clouds, as many as suit its size (Undo takes them back)' : 'It has its little galaxies: change them on their card'}>
                  {littleAdded ? <GalaxyThumb g={gOf(littleAdded)} view="far" w={66} h={50} testId="gs-add-little-pic" /> : <span className="gs-thumb-none" />}
                  <span>Little galaxies</span>
                </button>
                {/* (Step 16a, D921) Your own touches: brushes that paint on the galaxy. */}
                <button role="listitem" className={`gs-start ${painting ? 'on' : ''}`} onClick={startTouches} data-testid="gs-add-touch"
                  title="Paint on the galaxy with brushes: star birth, stars, dust, clear dust, old light, a tint (each stroke one step of Undo)">
                  <GalaxyThumb g={g} view="above" w={66} h={50} testId="gs-add-touch-pic" />
                  <span>Your own touches</span>
                </button>
              </div>
              {rings.map((p) => { const w = ringWhere(p), on = openRing === p.id; return (
                <div key={p.id} className={`gs-card ${on ? 'on' : ''}`} data-testid="gs-ring-card">
                  <div className="gs-card-head">
                    <button className="link gs-card-open" aria-expanded={on} onClick={() => setOpenRing(on ? null : p.id)} data-testid="gs-ring-open" title={on ? 'Fold this card' : 'Change this ring'}><b>{ringName(w)}</b> <span className="muted">{ringPlace(w)}</span> <Fold open={on} /></button>
                    <button className="close small icon-only" onClick={() => { putDesign('ring-remove', removeRing(d1, p.id)); if (on) setOpenRing(null); }} aria-label={`Take the ${ringName(w).toLowerCase()} away`} title="Take this ring away (Undo brings it back)" data-testid="gs-ring-remove"><Icon name="close" size={12} /></button>
                  </div>
                  {on && <div className="gs-card-body">
                    {ringDial(p.id, 'ringWhere')}
                    {ringDial(p.id, 'ringLight', { step: 0.01 })}
                    <MoreSettings open={more} onOpen={setMore} count={RING_OPTIONS.length - 2}>
                      {ringDial(p.id, 'ringSize', { step: 0.01 })}
                      {ringDial(p.id, 'ringBirth', { step: 0.01 })}
                      {ringDial(p.id, 'ringWidth', { step: 0.01 })}
                      {ringDial(p.id, 'ringClumps', { step: 0.01 })}
                      {ringDial(p.id, 'ringOval', { step: 0.01 })}
                      {ringDial(p.id, 'ringDust', { step: 0.01 })}
                    </MoreSettings>
                  </div>}
                </div>); })}
              {little && <div className={`gs-card ${openLittle ? 'on' : ''}`} data-testid="gs-little-card">
                <div className="gs-card-head">
                  <button className="link gs-card-open" aria-expanded={openLittle} onClick={() => setOpenLittle(!openLittle)} data-testid="gs-little-open" title={openLittle ? 'Fold this card' : 'Change the little galaxies'}><b>Little galaxies</b> <span className="muted">{Math.round(littleValue(little, littleOption('littleCount')!))} round it</span> <Fold open={openLittle} /></button>
                  <button className="close small icon-only" onClick={() => { putDesign('little-remove', removeLittle(d1)); setOpenLittle(false); }} aria-label="Take the little galaxies away" title="Take the little galaxies away (Undo brings them back)" data-testid="gs-little-remove"><Icon name="close" size={12} /></button>
                </div>
                {openLittle && <div className="gs-card-body">
                  {littleDial('littleCount')}
                  {littleDial('littleSize', { step: 0.01 })}
                  {littleDial('littleKind', { step: 0.01 })}
                  <MoreSettings open={more} onOpen={setMore} count={LITTLE_OPTIONS.length - 3}>
                    {littleDial('littleDist', { step: 0.1 })}
                    {littleDial('littlePlane', { step: 0.01 })}
                  </MoreSettings>
                </div>}
              </div>}
              {(touches.length > 0 || openTouch) && <div className={`gs-card ${openTouch ? 'on' : ''}`} data-testid="gs-touch-card">
                <div className="gs-card-head">
                  <button className="link gs-card-open" aria-expanded={openTouch} onClick={() => { if (openTouch) setPainting(false); setOpenTouch(!openTouch); }} data-testid="gs-touch-open" title={openTouch ? 'Fold this card' : 'Paint more, or change the brush'}><b>Your own touches</b> <span className="muted" data-testid="gs-touch-count">{touches.length ? `${touches.length} ${touches.length === 1 ? 'stroke' : 'strokes'}` : 'none yet'}</span> <Fold open={openTouch} /></button>
                  {touches.length > 0 && <button className="close small icon-only" onClick={() => putDesign('touch-clear', clearTouches(d1), 'Your own touches taken away')} aria-label="Take every stroke away" title="Take every stroke away (Undo brings them back)" data-testid="gs-touch-clear"><Icon name="close" size={12} /></button>}
                </div>
                {openTouch && <div className="gs-card-body">
                  <button className={`gs-paint ${painting ? 'primary' : ''}`} aria-pressed={painting} onClick={() => setPainting(!painting)} data-testid="gs-paint"
                    title={painting ? 'Stop painting: dragging the picture turns it again (or Escape)' : 'Drag on the picture to paint; each stroke is one step of Undo'}>{painting ? 'Done' : 'Paint on the picture'}</button>
                  <div className="gs-more-title">What it paints</div>
                  <div className="gs-paints" role="radiogroup" aria-label="What it paints" data-testid="gs-paints">
                    {TOUCH_WHAT.map((w) => <button key={w.id} role="radio" aria-checked={brush.what === w.id} className={`small ${brush.what === w.id ? 'on' : ''}`} title={w.tip} onClick={() => setBrush({ ...brush, what: w.id })} data-testid={`gs-paints-${w.id}`}>{w.name}</button>)}
                  </div>
                  {brush.what === 'tint' && <div className="gs-swatches" role="radiogroup" aria-label="Its colour" data-testid="gs-tints">
                    {TINTS.map((t) => <button key={t.hex} role="radio" aria-checked={brush.tint === t.hex} aria-label={t.name} title={t.name} className={`gs-swatch ${brush.tint === t.hex ? 'on' : ''}`} style={{ background: t.hex }} onClick={() => setBrush({ ...brush, tint: t.hex })} data-testid={`gs-tint-${t.name}`} />)}
                  </div>}
                  {brushDial('brushSize')}
                  <MoreSettings open={more} onOpen={setMore} count={BRUSH_OPTIONS.length - 1}>
                    {brushDial('brushStrength', { step: 0.01 })}
                    {brushDial('brushSoft', { step: 0.01 })}
                  </MoreSettings>
                  {pointsLeft(d1) < 2000 && <p className="gs-fixed" data-testid="gs-touch-full">{pointsLeft(d1) <= 0 ? 'No room for more strokes: take some away (Undo, or × above).' : 'Room for only a few more strokes.'}</p>}
                </div>}
              </div>}
              <p className="gs-note" data-testid="gs-extras-note">{painting ? 'Drag on the picture to paint. Strokes stay where you paint them, in light-years, whatever else you change; the star systems stay where they are.' : rings.length ? 'Rings lie where the bar gathers gas, measured by its length; the star systems stay where they are.' : little ? 'Little galaxies lie round yours, each placed by its own random numbers; see them From afar. The star systems stay where they are.' : 'A ring is placed to suit your galaxy: round the bar first, then far out, then round the heart. Point at it to see it.'}</p>
            </>}
          </>}
          {d && step !== 'map' && step !== 'start' && step !== 'extras' && <div className="gs-step-do">
            <button className="small link" onClick={lockStep} data-testid="gs-lock-step" title={stepLocked ? 'Unlock every dial of this step' : 'Lock every dial of this step: Surprise me, variations, starting points and the kind leave them alone'}><Icon name={stepLocked ? 'lock' : 'unlock'} size={12} /> {stepLocked ? 'Unlock this step' : 'Lock this step'}</button>
            {d1 && <button className="small link" onClick={backStep} disabled={!stepWorkedOut} data-testid="gs-back-worked" title="The dials of this step the kind sets, set by it again (locked ones stay)"><Icon name="reset" size={12} /> Back to worked out</button>}
          </div>}
        </div>
      </nav>

      <main className="gs-middle">
        <div className="gs-viewbar" role="toolbar" aria-label="Views">
          {VIEWS.map((v) => <button key={v.id} className={view === v.id ? 'on' : ''} title={v.tip} onClick={() => choose(v.id)} data-testid={`gs-view-${v.id}`}>{v.name}</button>)}
          <span className="gs-sep" />
          {/* (D913) Before: held (or B held), the picture before your last change; its ▾ chooses which. */}
          {canBefore && <span className="gs-before">
            <button className={before ? 'on' : ''} data-testid="gs-before" title={`Hold to see the galaxy ${beforeOf === 'map' ? 'as the map has it' : beforeOf === 'opened' ? 'as it was when the studio opened' : 'before your last change'} (or hold B)`}
              onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); setBefore(true); }} onPointerUp={() => setBefore(false)} onPointerCancel={() => setBefore(false)}
              onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') setBefore(true); }} onKeyUp={() => setBefore(false)} onBlur={() => setBefore(false)}>Before</button>
            <button className="gs-before-more icon-only" aria-haspopup="menu" aria-expanded={beforeMenu} onClick={() => setBeforeMenu(!beforeMenu)} data-testid="gs-before-menu" title="Before what"><Icon name="down" /></button>
            {beforeMenu && <span className="gs-menu" role="menu" data-testid="gs-before-choices">
              {([['last', 'Before your last change', !!lastBefore], ['opened', 'As opened', true], ['map', 'As the map is', !!kept]] as Array<['last' | 'opened' | 'map', string, boolean]>).filter((x) => x[2]).map(([id, words]) =>
                <button key={id} role="menuitemradio" aria-checked={beforeOf === id} className={beforeOf === id ? 'on' : ''} onClick={() => { setBeforeOf(id); setBeforeMenu(false); }} data-testid={`gs-before-${id}`}>{words}</button>)}
            </span>}
          </span>}
          <button className={whole ? 'on' : ''} onClick={() => setWhole(!whole)} data-testid="gs-whole-screen" title="The picture over the whole window (the header stays)"><Icon name={whole ? 'arrow-left' : 'full'} size={12} /> {whole ? 'Back' : 'Full screen'}</button>
        </div>
        {vol ? <Picture g={shown} camera={preview?.side && !before ? { ...sideCamera, lat: preview.sideLat ?? sideCamera.lat } : preview?.far && !before ? { ...camera, zoom: camera.zoom - 1.3 } : camera} onCamera={(c) => { setView(null); setCamera(c); }} radius={model.radiusLy} label={shownLabel}
          brush={painting && d1 ? { size: brush.size, onWet: setWet, onStroke: strokeDone } : undefined} />
          : <div className="gs-nogl" data-testid="gs-no-3d">
            <p><b>This computer cannot draw galaxies in three dimensions here</b> (its graphics card, or the browser, does not offer it), so the studio cannot show your galaxy.</p>
            {/* (D507, galaxystudio-1) The button only closes the studio: it says so. */}
            <p>On the New map page, “Make one now” makes today's kind of galaxy without it.</p>
            <button className="primary" onClick={close} data-testid="gs-make-now">Back to the New map page</button>
          </div>}
        {vol && d1 && !whole && <div className="gs-strip" data-testid="gs-strip">
          <span className="gs-surprise">
            <button onClick={doSurprise} data-testid="gs-surprise" title={`A spiral at random, as real spirals go: kind, bar, arms, size and pattern${lockedKept ? `; keeps ${lockedKept} locked` : ''}. Undo takes it back`}>Surprise me</button>
            <button className="gs-surprise-more icon-only" aria-haspopup="menu" aria-expanded={surpriseMenu} onClick={() => setSurpriseMenu(!surpriseMenu)} data-testid="gs-surprise-menu" title="Beyond real galaxies too"><Icon name="down" /></button>
            {surpriseMenu && <span className="gs-menu up" role="menu">
              <label className="gs-menu-check"><input type="checkbox" checked={beyond} onChange={(e) => setBeyond(e.target.checked)} data-testid="gs-surprise-beyond" /> Beyond real galaxies too</label>
            </span>}
            <span className="gs-strip-note" data-testid="gs-surprise-note">{beyond ? 'beyond real galaxies too' : 'as real spirals go'}{lockedKept ? ` · keeps ${lockedKept} locked` : ''}</span>
          </span>
          {vars.length > 0 ? <>
            <span className="gs-variations" role="list" aria-label="Variations" data-testid="gs-variations">
              {vars.map((v, i) => { const vg = gOf(v.design); return (
                <button key={`${round}-${i}`} role="listitem" className="gs-variation" onClick={() => { putDesign('variation', v.design, `Variation: ${v.word}`); setPreview(null); }} data-testid="gs-variation"
                  onPointerEnter={() => hover({ g: vg, label: `Preview: ${v.word}` })} onPointerLeave={unhover} title={`${v.word}: click to take it (Undo takes it back)`}>
                  <GalaxyThumb g={vg} w={124} h={66} radius={model.radiusLy} />
                  <span>{v.word}</span>
                </button>); })}
            </span>
            <span className="gs-how" role="radiogroup" aria-label="How different" data-testid="gs-how">
              <span className="gs-strip-note">How different</span>
              <span className="gs-choice">{HOW_DIFFERENT.map((h) => <button key={h.id} role="radio" aria-checked={how === h.id} className={`small ${how === h.id ? 'on' : ''}`} onClick={() => setHow(h.id)} data-testid={`gs-how-${h.id}`}>{h.name}</button>)}</span>
              <button className="small link" onClick={() => setRound(round + 1)} data-testid="gs-vary-again" title="Six other variations">Six others</button>
            </span>
          </> : <span className="gs-strip-note gs-strip-wait">Change anything and six variations of your galaxy appear here.</span>}
        </div>}
      </main>

      <aside className="gs-right" data-testid="gs-right">
        <h4>What it is</h4>
        {twin && <figure className="gs-twin" data-testid="gs-twin">
          {twin.file && <img src={twin.file} alt={`${twin.name}, a real galaxy like yours`} />}
          {/* (D920: a photograph from the ground said so; none where none is free to show.) */}
          <figcaption><b>A real galaxy like yours: {twin.name}</b> ({twin.kind}{twin.file ? `; ${twin.by ?? 'Hubble photograph'}` : ''}){twin.file && <><br /><span className="gs-credit" data-testid="gs-credit">Credit: {twin.credit} · {twin.licence}</span></>}</figcaption>
        </figure>}
        {d && !twin && what && <p className="muted gs-twin-none" data-testid="gs-twin-none">No real galaxy is like yours: {what.past.join(', ').toLowerCase()} {what.past.length === 1 ? 'goes' : 'go'} past nature.</p>}
        <p data-testid="gs-what"><b>Yours: {kindWords}{kindCode && ` (${kindCode})`}</b> · <span data-testid="gs-common" title={what ? (what.past.length ? `Past nature: ${what.past.join(', ')}` : what.odd.length ? `Outside the pale band of its kind: ${what.odd.join(', ')}` : 'Every dial within the pale band of its kind') : undefined}>{!what || what.word === 'common' ? `common: most ${kindPlural} look like this` : what.word === 'uncommon' ? 'uncommon: about 1 in 20' : what.word === 'rare' ? 'rare: about 1 in 1,000' : 'not seen in nature'}</span><br />
          <span className="muted" data-testid="gs-what-line">About {num(g.radiusLy * 2)} light-years across · {armless ? 'no arms' : `${g.arms} ${g.arms === 1 ? 'arm' : 'arms'}`}{sb && ` · ${aboutWords(sb.stars)} stars · ${aboutWords(sb.suns)} Suns' worth of new stars a year`} · {systemsLine(g.systems, kept?.systems)}</span></p>
        <h4>About this</h4>
        <ol className="gs-about" data-testid="gs-about">
          <li>{ragged ? `${kindWords[0].toUpperCase()}${kindWords.slice(1)}${kindCode ? ` (${kindCode})` : ''}, its old stars in a thick, uneven body${g.bar ? ', with a bar of old stars' : ''}${armless ? ', without arms' : ', one main arm'}.` : armless ? `${kindWords[0].toUpperCase()}${kindWords.slice(1)}${kindCode ? ` (${kindCode})` : ''}, its old stars in a smooth ${kindOf(d1!) < -3.5 ? 'body without a disc' : 'disc round its middle'}, ${g.bar ? 'with a bar across the middle' : 'without a bar'}.` : <>A spiral{kindCode && ` (${kindCode})`} with {g.arms} {g.arms === 1 ? 'arm' : 'arms'}, wound {windingWord(g.pitch)} ({Math.round(g.pitch)}°), {g.bar ? 'with a bar of old stars across the middle' : 'without a bar'}.</>}</li>
          <li>Its size: {sizeWord(g.radiusLy)}.</li>
          {d1 && (ragged || burst || (d1.dials.lop ?? 0) >= 0.04 || (d1.dials.where ?? 0.5) !== 0.5) && <li data-testid="gs-about-birth">Its new stars {dialWord('where', d1.dials.where ?? 0.5)}; {dialWord('lop', d1.dials.lop ?? 0)}.</li>}
          {touches.length > 0 && <li data-testid="gs-about-touches">Your own touches: {touches.length === 1 ? 'a stroke' : `${touches.length} strokes`} painted on it.</li>}
          {rings.length > 0 && <li data-testid="gs-about-rings">{rings.length === 1 ? 'A ring' : `${rings.length} rings`}: {rings.map((p) => `${ringName(ringWhere(p)).toLowerCase()} ${ringPlace(ringWhere(p))}`).join('; ')}.</li>}
          <li>{num(g.systems)} star systems {armless ? 'through the galaxy' : 'along the arms and in the disc'}, to give to countries and factions.</li>
          {fixed && <li>This map's arms, winding and pattern stay as they are for now, so that its realms stay whole.</li>}
          <li>Drag the picture to turn it, the wheel to zoom; the views above it show it from fixed places.</li>
          {/* (D918: ragged galaxies came with step 12a: the line saying they come later is gone.) */}
        </ol>
        <h4>{kept ? 'Apply to this map' : 'Use this galaxy'}</h4>
        <p className="gs-finish-line" data-testid="gs-finish-line">{busy ? 'Keeping a picture of it from above, for computers without 3D…' : kept && changes === 0 ? 'The map already has this galaxy: change a setting to apply it.' : finishLine}</p>
        <p className="muted gs-kept-line">Closing keeps your work: it waits here, and on the map, until you use it.</p>
      </aside>
    </div>
  );
}

/** "More settings: N ▸" under a step's first dials (the plan, section 2), folded until opened (kept open across steps). */
function MoreSettings({ open, onOpen, count, children }: { open: boolean; onOpen: (v: boolean) => void; count: number; children: React.ReactNode }) {
  return (
    <div className="gs-more" data-testid="gs-more">
      <button className="small link gs-more-button" aria-expanded={open} onClick={() => onOpen(!open)} data-testid="gs-more-button">More settings: {count} <Fold open={open} /></button>
      {open && <div className="gs-more-body">{children}</div>}
    </div>
  );
}

/**
 * The galaxy in three dimensions, sharpening while it rests: drag to turn, the wheel to zoom. While a dial or the view
 * moves, and until the 3D is cleaner, a quick picture follows at once (D491): without a graphics card the quick picture
 * drawn from the galaxy's maps, on a card the 3D at low detail; then one cross-fade to the 3D.
 */
/** (D921) The brush while painting: its size across (light-years); the stroke as it grows (every so often), and when it is lifted. */
interface PictureBrush { size: number; onWet: (pts: number[] | null) => void; onStroke: (pts: number[]) => void }
/** How often the stroke being painted is shown on the galaxy as it grows (ms): the outline follows the pointer meanwhile. */
const WET_MS = 150;

function Picture({ g, camera, onCamera, radius, label, brush }: { g: GalaxySettings; camera: Camera; onCamera: (c: Camera) => void; radius: number; label?: string | null; brush?: PictureBrush }) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  // (D921) Painting: where on the galaxy's plane a point of the picture lies (light-years), the stroke's points, the brush's place.
  const stroke = useRef<{ pts: number[]; sent: number } | null>(null);
  const [outline, setOutline] = useState<{ at: [number, number] | null; pts: number[] }>({ at: null, pts: [] });
  const planeAt = (clientX: number, clientY: number): [number, number] | null => {
    const r = canvas.current?.getBoundingClientRect();
    if (!r || size.w < 2) return null;
    const { ro, rd } = rayAt(shotOf(makeSpaceView(camera, size.w, size.h, radius, false, galaxyLens(g)), 1), clientX - r.left, clientY - r.top);
    if (Math.abs(rd[2]) < 1e-6) return null;
    const t = -ro[2] / rd[2];
    return t > 0 ? [ro[0] + rd[0] * t, ro[1] + rd[1] * t] : null;
  };
  const paintMove = (clientX: number, clientY: number, last = false) => {
    const at = planeAt(clientX, clientY), st = stroke.current;
    if (st && at) st.pts = strokeWith(st.pts, at[0], at[1], brush!.size);
    if (st && (last || performance.now() - st.sent > WET_MS)) { st.sent = performance.now(); brush!.onWet([...st.pts]); }
    setOutline({ at, pts: st ? st.pts : [] });
  };
  useEffect(() => { if (!brush) { stroke.current = null; setOutline({ at: null, pts: [] }); } }, [!!brush]);
  /** The brush's outline and the stroke's course on the picture (the galaxy's plane seen as the picture sees it). */
  const sv = brush && size.w > 1 ? makeSpaceView(camera, size.w, size.h, radius, false, galaxyLens(g)) : null;
  const ring = sv && outline.at ? Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * Math.PI * 2, q = sv.project([outline.at![0] + (brush!.size / 2) * Math.cos(a), outline.at![1] + (brush!.size / 2) * Math.sin(a), 0]); return q ? `${q[0].toFixed(1)},${q[1].toFixed(1)}` : null; }).filter(Boolean).join(' ') : '';
  const path = sv && outline.pts.length >= 4 ? Array.from({ length: outline.pts.length / 2 }, (_, i) => sv.project([outline.pts[i * 2], outline.pts[i * 2 + 1], 0])).filter((q): q is [number, number, number] => !!q).map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' ') : '';
  const [state, setState] = useState({ samples: 0, done: false, waiting: false, quick: false, held: false });
  const drag = useRef<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  // (D3020: its workers stay while it is open, for a dial's next step)
  useEffect(keepGalaxyWorkers, []);
  // A frame at a time: the quick picture at once, then the 3D a sample more each frame while the view rests, until it is
  // as sharp as the map's.
  useEffect(() => {
    const c = canvas.current;
    let vol = galaxyVolume();
    if (!c || !vol || size.w < 2 || size.h < 2) return;
    const dpr = window.devicePixelRatio || 1, W = Math.round(size.w * dpr), H = Math.round(size.h * dpr);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const ctx = c.getContext('2d')!;
    const v = makeSpaceView(camera, size.w, size.h, radius, false, galaxyLens(g));
    const look = appearanceOf(g.appearance), t0 = performance.now();
    let raf = 0, live = true, first = true;
    const frame = () => {
      if (!live) return;
      // (The volume asked for each frame: after a card reset it is made again, and the picture shown meanwhile stays: D900.)
      const vv = galaxyVolume();
      if (vv !== vol) first = true;
      const r = vv ? vv.design(g, look, v, dpr, performance.now(), { draft: designDraft(), again: first }) : null;
      if (r) { first = false; vol = vv; }
      // (Copied to the screen only when it holds a new picture: without a graphics card the copy itself takes a while.)
      if (r?.fresh) {
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
        ctx.drawImage(r.canvas, 0, 0, W, H);
      }
      // (D909) Set only when what it shows changes: a frame's render of the panel each frame took the page's time from a
      // big picture being made meanwhile.
      const next = { samples: r?.samples ?? 0, done: !!r?.done, waiting: performance.now() - t0 > 1000, quick: !!r && r.shown < 1, held: !!r?.held };
      setState((was) => (was.samples === next.samples && was.done === next.done && was.waiting === next.waiting && was.quick === next.quick && was.held === next.held ? was : next));
      if (!r?.done) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { live = false; cancelAnimationFrame(raf); };
  }, [g, camera, size.w, size.h, radius]);
  const max = DETAIL.work.samples;
  const word = state.done ? 'Sharp' : state.held ? 'Quick picture (the sharp one waits)' : state.quick ? 'Quick picture' : state.samples ? 'Sharpening…' : 'Drawing…';
  // (D909) While a render or poster is made, the sharp picture waits for it; the quick picture follows the dials.
  const tip = state.held ? 'The sharp picture waits while a render or poster is being made; this one follows your changes' : state.quick ? 'Drawn at once while things move; the full picture takes over when it is ready' : undefined;
  return (
    <div className="gs-picture" ref={box} data-testid="gs-picture">
      <canvas ref={canvas} style={{ width: size.w, height: size.h, cursor: brush ? 'crosshair' : drag.current ? 'grabbing' : 'grab' }} data-testid="gs-canvas" data-painting={brush ? '1' : '0'}
        onPointerDown={(e) => {
          (e.target as Element).setPointerCapture(e.pointerId);
          // (D921: painting, a stroke begins where the brush is put down.)
          if (brush) { if (e.button !== 0) return; stroke.current = { pts: [], sent: performance.now() }; paintMove(e.clientX, e.clientY); return; }
          drag.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => { if (brush) { paintMove(e.clientX, e.clientY); return; } const d = drag.current; if (!d) return; onCamera(orbitCamera(camera, e.clientX - d.x, e.clientY - d.y)); drag.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={(e) => {
          drag.current = null;
          const st = stroke.current;
          if (brush && st) { paintMove(e.clientX, e.clientY, true); stroke.current = null; setOutline((o) => ({ ...o, pts: [] })); brush.onStroke(st.pts); }
        }}
        onPointerLeave={() => { if (brush && !stroke.current) setOutline({ at: null, pts: [] }); }}
        onWheel={(e) => onCamera({ ...camera, zoom: Math.max(-3, Math.min(8, camera.zoom - Math.sign(e.deltaY) * 0.25)) })} />
      {!state.done && !state.quick && state.waiting && <div className="gs-progress" data-testid="gs-progress"><i style={{ width: `${Math.min(100, (state.samples / max) * 100)}%` }} /></div>}
      <div className="gs-status" data-testid="gs-status" data-done={state.done ? '1' : '0'} data-quick={state.quick ? '1' : '0'} data-held={state.held ? '1' : '0'} title={tip}>{word}</div>
      {brush && <svg className="gs-brush" width={size.w} height={size.h} aria-hidden="true" data-testid="gs-brush">
        {path && <polyline points={path} className="gs-brush-path" />}
        {ring && <polygon points={ring} className="gs-brush-ring" />}
      </svg>}
      <div className="gs-hint">{brush ? 'Drag to paint · wheel to zoom · Done (or Escape) to turn it again' : 'Drag to turn · wheel to zoom'}</div>
      {/* (D913) Whenever the picture is not your design (Before, a start or variation under the pointer), it says so. */}
      {label && <div className="gs-shown" data-testid="gs-shown">{label}</div>}
    </div>
  );
}

/**
 * (D911, the plan's header: "a progress label during big pictures") A galaxy's render or poster under way while the
 * studio is open (it covers the status bar): its name, how far, Stop (what is done is kept) and, once stopped, Resume
 * and × (throw it away). Nothing when none is made.
 */
function BigPictureLabel() {
  const { running } = useJobs();
  const j = [...running].reverse().find((x) => (x.kind === 'render' || x.kind === 'poster' || (x.kind === 'film' && x.key === FILM_JOB_KEY)) && x.hold);
  useTick(!!j);
  if (!j) return null;
  return (
    <span className={`gs-big ${j.paused ? 'held' : ''}`} data-testid="gs-big" data-paused={j.paused ? '1' : '0'}>
      <span className="gs-big-name">{j.name}</span>
      <span className="job-track mini" aria-hidden="true"><span style={{ width: `${Math.max(0, Math.min(100, (j.share ?? 0) * 100))}%` }} /></span>
      <span className="gs-big-how" data-testid="gs-big-how">{progressWords(j, performance.now())}</span>
      <JobStops j={j} prefix="gs-big" />
    </span>
  );
}
