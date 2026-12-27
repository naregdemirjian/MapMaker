// The Galaxy Studio (D489; plan D488, docs/research/galaxy-studio/PLAN.md): a full-screen menu where a galaxy is
// designed, as the Planet Studio is for planets. Its layout since D3027 (the user's wish; the drawings:
// docs/research/galaxy-look/u6/): a header of 48 px with the name, Undo and Redo; a bar of topics down the left, always in
// place and in any order (galaxy-studio-model.ts, TOPICS); the topic's one short page beside it (a starting galaxy that
// replaces yours, variations of yours, the dials of one part, rings, the brushes, the map); the galaxy in the middle,
// drawn in three dimensions and sharpening while it rests, turned by dragging and zoomed by the wheel, with the views and
// Before above it and nothing under it; what it is, and a real galaxy like it, down the right. Where Kind of galaxy moves
// other dials, a line under it says on which pages, and those wear a yellow dot until opened.
// Step 1b (D490): its own undo and redo (Ctrl+Z, Ctrl+Y), the map's keys kept out, Escape for the innermost thing, the
// work kept as a draft on closing (and the note after it), and Use and Apply, never below a kept map's highest held star
// system. While it is open the map behind it is not drawn (the graphics card draws one galaxy at a time).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useStore, store } from '../store.ts';
import { spaceSettingsOf } from '../../world-model/world-settings.ts';
import { galaxyModel, galaxyCatalogue, heldMoves, keepRealms, studioDesign, type GalaxySettings } from '../../space/galaxy.ts';
import { galaxyOption, type GalaxyOption } from '../../space/galaxy-options.ts';
import { armsPart, armNames, designLock, designSet, designUnhand, newRandomDetails, otherNames, summaryOf, type GalaxyDesign as Design } from '../../space/galaxy-design.ts';
import { otherSystems } from '../../space/galaxy-ride.ts';
import { addLittle, littleOption, littlePart, littleValue, removeLittle, setLittle } from '../../space/galaxy-around.ts';
import { addTouch, brushOption, clearTouches, designTouches, pointsLeft, strokeWith, touchWords, TINTS, TOUCH_WHAT, type TouchWhat } from '../../space/galaxy-touches.ts';
import { addRing, removeRing, ringLetters, ringOption, ringParts, ringValue, ringWhere, setRing, RING_KINDS, MOST_RINGS } from '../../space/galaxy-rings.ts';
import { aboutWords, dialState, followKind, howCommon, kindOf, kindStop, linked, starsAndBirth, twinOf, workedOut, KIND_LINKS } from '../../space/galaxy-links.ts';
import { DialHead, DialTrack, FixedMark, GalaxyDial } from './GalaxyDial.tsx';
import { GalaxyThumb } from './GalaxyThumb.tsx';
import { START_GROUPS, START_KEYS, applyStart, bringBack, fromDesign, ownChanges, variations, HOW_DIFFERENT, type GalaxyStart, type HowDifferent, type StartKey } from '../../space/galaxy-starts.ts';
import { startPicture } from '../../space/galaxy6-starts.ts';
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
import { galaxyDifferences, designLabel, designSteps, leastWhy, applyLine, systemsLine, ridesGalaxy, dialWord, dialShort, kindMoved, movedDials, putMovedBack, ringStep, strokeStep, topicKept, topicName, topicOfStep, TOPICS, TOPIC_DIALS, type GalaxyDesign, type KindMoved, type TopicId } from '../galaxy-studio-model.ts';
import { dropDraft, targetOf } from '../drafts.ts';
import { GalaxyFilmSheet } from './GalaxyFilm.tsx';
import { FILM_JOB_KEY } from '../galaxy-film-job.ts';
import { keepGalaxyWorkers } from '../galaxy-workers.ts';
import { readStudioDraft, writeStudioDraft, galaxyCore, galaxyHeld, heldMeanRadius, finishGalaxy, newStudioGalaxy, type StudioDraft } from '../studio-drafts.ts';
import { Icon, Fold, type IconName } from './Icon.tsx';

/** Brought into sight as it opens (the film's sheet, on a small screen). */
const intoView = (e: HTMLElement | null): void => e?.scrollIntoView({ block: 'nearest' });

/** The badge's explanation, as on the New map page (D489). */
export const GALAXY_BETA = 'In beta: the Galaxy Studio is being built, step by step (the plan of 16 December 2026). What it makes works and is kept; more settings, kinds of galaxy and finished pictures come as it grows.';

/** Each topic's icon, its page's title and the line under it (what the page does; Start, Variations and Map say theirs below). */
const PAGES: Record<TopicId, { icon: IconName; title: string; line: string }> = {
  start: { icon: 'begin', title: 'Pick a galaxy to start from', line: '' },
  variations: { icon: 'four', title: 'Variations of your galaxy', line: '' },
  whole: { icon: 'oval', title: 'The whole galaxy', line: 'What it is, before its parts.' },
  middle: { icon: 'eye', title: 'The middle', line: 'Its old stars: a round middle, and a bar across it.' },
  arms: { icon: 'arms', title: 'The arms', line: 'Everything about the arms, and nothing else.' },
  stars: { icon: 'stars', title: 'New stars', line: 'How many are born, and where.' },
  side: { icon: 'edge', title: 'The side view', line: 'These show in the view From the side.' },
  around: { icon: 'around', title: 'Around it', line: 'What lies round the galaxy; From afar shows it best.' },
  rings: { icon: 'rings', title: 'Rings', line: 'Rings of stars and gas, each placed to suit your galaxy.' },
  paint: { icon: 'paint', title: 'Paint', line: 'Paint on the galaxy by hand. Each stroke is one step of Undo.' },
  map: { icon: 'map', title: 'The map', line: '' },
};
/** The starting galaxies in the page's groups (the two seen from the side stand among the spirals), with names that fit their cards. */
const START_CARDS: ReadonlyArray<{ id: string; name: string; from: readonly string[] }> = [
  { id: 'spirals', name: 'Spirals', from: ['Spirals', 'From the side'] },
  { id: 'smooth', name: 'Smooth', from: ['Smooth and lens-shaped'] },
  { id: 'lively', name: 'Small and lively', from: ['Lively'] },
  { id: 'faint', name: 'Faint', from: ['Faint'] },
  { id: 'beyond', name: 'Not in nature', from: ['Beyond real galaxies'] },
];
const CARD_NAME: Record<string, string> = { giant: 'Giant, soft glow', bcd: 'Compact dwarf', ngc4013: 'Peanut middle' };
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

const opt = (k: string): GalaxyOption => galaxyOption(k)!;
/** A design's six fields, as a galaxy map keeps them beside it. */
const sixOf = (d: Design): Partial<GalaxySettings> => { const x = summaryOf(d); return { seed: x.seed, systems: x.systems, arms: x.arms, pitch: x.pitch, radiusLy: x.radiusLy, bar: x.bar }; };

/** A new galaxy's settings: the New map page's, with its own record (D901). */
const newGalaxy = (): GalaxySettings => newStudioGalaxy();

const num = (n: number) => Math.round(n).toLocaleString('en-GB');
const windingWord = (p: number) => (p < 10 ? 'tight' : p < 20 ? 'medium' : p < 30 ? 'open' : 'very open');
const sizeWord = (r: number) => (r < 8000 ? 'dwarf' : r < 30000 ? 'small' : r < 70000 ? 'like the Milky Way' : r < 150000 ? 'large' : 'giant');

/** A worked-out value in words (for "set by hand · worked out it would be …"). */
const wordOf = (key: string, v: number): string => (key === 'winding' ? `${Math.round(v)}° (${windingWord(v)})` : dialWord(key, v));

/** One setting without the kind's marks: its name and value, its track, and a line under it. */
function Dial({ id, name, value, min, max, step = 1, at, from, left, right, tip, locked, onChange }: {
  id: string; name: string; value: string; min: number; max: number; step?: number; at: number; from?: (pos: number) => number;
  left: string; right: string; tip?: string; locked?: string; onChange: (v: number) => void;
}) {
  return (
    <div className={`gs-dial ${locked ? 'locked' : ''}`} data-testid={`gs-dial-${id}`} title={locked}>
      <DialHead id={id} name={name} value={value} tip={tip} mark={locked && <FixedMark />} />
      <DialTrack at={(at - min) / (max - min)} ends={[left, right]}>
        <input type="range" min={min} max={max} step={step} value={at} disabled={!!locked} onChange={(e) => onChange(from ? from(Number(e.target.value)) : Number(e.target.value))} data-testid={`gs-control-${id}`} aria-label={name} />
      </DialTrack>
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
    // (D913: a new galaxy opens on its starting points; a map's on the whole galaxy.)
    if (!d) return { g: fresh, base: fresh, name: space?.name ?? s.studioName ?? '', undo: emptyUndo<GalaxyDesign>(), topic: (kept ? 'whole' : 'start') as TopicId, resumed: null as null | { count: number; meanwhile: string[] } };
    let g = galaxyCore(d.work);
    if (kept && !ridesGalaxy(kept)) g = { ...g, kind: kept.kind, arms: kept.arms, pitch: kept.pitch, seed: kept.seed, systems: Math.max(held.least, g.systems) };
    const meanwhile = kept ? galaxyDifferences(galaxyCore(d.base), kept) : [];
    const name = d.name || space?.name || s.studioName || '';
    const count = galaxyDifferences(kept ?? galaxyCore(d.base), g).length + (kept && name.trim() && name.trim() !== space?.name ? 1 : 0);
    return { g, base: kept ?? galaxyCore(d.base), name, undo: designSteps(d.undo as unknown as UndoState<GalaxyDesign> | undefined, name) ?? emptyUndo<GalaxyDesign>(), topic: topicKept(d.step), resumed: { count, meanwhile } };
  });
  const [g, setG] = useState<GalaxySettings>(start.g);
  const [undo, setUndo] = useState<UndoState<GalaxyDesign>>(start.undo);
  const [resumed, setResumed] = useState(start.resumed);
  const [name, setName] = useState(start.name);
  const [topic, setTopic] = useState<TopicId>(start.topic);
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
    const at = topicOfStep(r.entry.key);
    if (at) setTopic(at);
  });

  // The draft, written on every change (the plan: nothing is lost on ×); none while nothing is unused.
  useEffect(() => {
    if (!unused) { dropDraft('galaxy', target); return; }
    const d: StudioDraft<GalaxySettings> = { v: 1, base: kept ?? start.base, work: g, name, undo: undo as unknown as UndoState<GalaxySettings>, step: topic, savedAt: Date.now() };
    writeStudioDraft('galaxy', target, d);
  }, [g, name, undo, topic, unused]);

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
  const startAgain = () => { change('start-again', kept ? { ...kept } : newGalaxy(), kept ? space?.name ?? '' : undefined); setResumed(null); };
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
  const putDesign = (key: string, next: Design, label?: string) => {
    // (Another galaxy, or a variation: what the kind moved before is past.)
    if (/^(from-start|from-mine|bring-back|variation)$/.test(key)) setKindMove(null);
    change(key, { v: 2, design: next, ...sixOf(next) }, undefined, label);
  };
  /** A design as this galaxy's settings (a start's, a variation's: for their pictures and previews). */
  const gOf = (next: Design): GalaxySettings => ({ ...g, v: 2, design: next, ...sixOf(next) });
  const worked = (dd: Design, k: string, v: number) => designSet(dd, k, v, false);
  /** A dial moved by hand: the kind moves the dials it drives that are not set by hand; any other is set by hand. */
  const setDial = (key: string, v: number) => {
    if (!d) return;
    const next = key === 'kind' ? followKind(d, v, worked) : designSet(d, key, v);
    if (key === 'kind') { setKindMove((m) => kindMoved(m, d, next)); setOpened([]); }
    putDesign(key, next);
  };
  /** (D3027) What the kind moved with it: the pages of those dials (a dot on each until it is opened), and the one beside it. */
  const [kindMove, setKindMove] = useState<KindMoved | null>(null);
  const [opened, setOpened] = useState<TopicId[]>([]);
  useEffect(() => setOpened((x) => (x.includes(topic) ? x : [...x, topic])), [topic, kindMove]);
  const moved = movedDials(kindMove, d1), movedOn = (t: TopicId) => moved.some((k) => TOPIC_DIALS[t].includes(k));
  const movedPages = TOPICS.flatMap((x) => x.topics).filter((t) => t.id !== 'whole' && movedOn(t.id));
  const dotted = (t: TopicId) => t !== 'whole' && t !== topic && !opened.includes(t) && movedOn(t);
  const putBack = () => { if (d1 && kindMove) putDesign('put-back', putMovedBack(kindMove, d1), `Put back: ${moved.map((k) => opt(k).name).join(', ')}`); };
  /** Its ↺: no longer set by hand, the kind sets it again. */
  const handBack = (key: string) => { if (d1 && linked(key)) { const u = designUnhand(d1, key); putDesign(key, worked(u, key, workedOut(key, kindOf(u)))); } };
  const lock = (key: string, on: boolean) => { if (d) putDesign(`lock-${key}`, designLock(d, key, on)); };
  const stepKeys = TOPIC_DIALS[topic];
  const stepLocked = !!d && stepKeys.every((k) => d.locked.includes(k));
  /** Lock this page (or unlock it): every dial of it. */
  const lockStep = () => { if (!d) return; let n = d; for (const k of stepKeys) n = designLock(n, k, !stepLocked); putDesign(`lock-${topic}`, n); };
  /** Back to worked out: every dial of this page the kind drives, unless locked. */
  const backStep = () => {
    if (!d1) return;
    let n = d1;
    for (const k of KIND_LINKS) if (stepKeys.includes(k) && !n.locked.includes(k)) { n = designUnhand(n, k); n = worked(n, k, workedOut(k, kindOf(n))); }
    putDesign(`worked-${topic}`, n);
  };
  const stepWorkedOut = !!d1 && KIND_LINKS.some((k) => stepKeys.includes(k) && !d1.locked.includes(k) && dialState(d1, opt(k)).hand);
  const stepLinked = !!d1 && KIND_LINKS.some((k) => stepKeys.includes(k));
  /** A dial of the design (the kind's links, its bands and tick, its lock). */
  const dial = (key: string, o2: { value?: string; full?: string; fixed?: string; step?: number; tip?: string } = {}) => {
    if (!d) return null;
    const o = opt(key), st = dialState(d, o), short = o2.value ?? dialShort(key, st.value), full = o2.full ?? (o2.value ? undefined : dialWord(key, st.value));
    return <GalaxyDial key={key} o={o} state={st} value={short} full={full === short ? undefined : full} worked={st.worked === null ? undefined : wordOf(key, st.worked)}
      onChange={(v) => setDial(key, v)} onHandBack={() => handBack(key)} onLock={(on) => lock(key, on)} fixed={o2.fixed} step={o2.step} tip={o2.tip} />;
  };
  // (Where the studio's shape does not draw the galaxy, a kept map's older one: the kind, the middle and the arms' course stay as made.)
  const older = !d1 ? 'This map\'s galaxy was made before the studio\'s own shape: this stays as it was made.' : undefined;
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
  /** (D914) The kind has faded the arms away (S0 and smooth galaxies; D918: Im): the Arms page says so. */
  const ragged = !!d1 && kindOf(d1) > 7.5;
  const armless = !!d1 && (kindOf(d1) < -0.5 || kindOf(d1) > 9.5);
  /** (D918) New stars crowded in the middle: a starburst (a blue compact dwarf if small and ragged). */
  const burst = !!d1 && (d1.dials.where ?? 0.5) < 0.3, compact = burst && ragged && d1!.dials.size < 8000;
  /** (D914) What kind of galaxy it is, in words. */
  const kindWords = compact ? 'a blue compact dwarf' : `${d1 && kindOf(d1) < -3.5 ? 'a smooth galaxy' : ragged ? (g.bar ? 'a barred ragged galaxy' : 'a ragged galaxy') : armless ? (g.bar ? 'a barred lens-shaped galaxy' : 'a lens-shaped galaxy') : g.bar ? 'a barred spiral' : 'a spiral'}`;
  const kindPlural = compact ? 'blue compact dwarfs' : d1 && kindOf(d1) < -3.5 ? 'smooth galaxies' : ragged ? 'ragged galaxies' : armless ? 'lens-shaped galaxies' : 'spirals';
  const sb = d ? starsAndBirth(d) : null;
  const armNameList = d1 && armsPart(d1) ? armNames(d1, g.arms) : [];

  // ---- Step 11a (D917): Rings ----
  const rings = d1 ? ringParts(d1) : [];
  /** The card being edited (only one is open: the plan, section 2). */
  const [openRing, setOpenRing] = useState<number | null>(null);
  /** Where a new ring goes, worked out to suit the galaxy (L25): round the bar first, then far out, then round the heart. */
  const nextWhere = (dd: Design): 0 | 1 | 2 => { const w = ringParts(dd).map(ringWhere); return !w.includes(1) ? 1 : !w.includes(2) ? 2 : !w.includes(0) ? 0 : 1; };
  const ringAdded = d1 && rings.length < MOST_RINGS ? addRing(d1, nextWhere(d1)) : null;
  const ringName = (w: 0 | 1 | 2) => RING_KINDS[w].name;
  const ringPlace = (w: 0 | 1 | 2) => (w === 1 && !g.bar ? 'a sixth of the way out' : w === 0 && !g.bar ? 'round the heart' : RING_KINDS[w].word);
  const addOne = () => { if (!d1 || !ringAdded) return; const id = d1.nextId; putDesign(ringStep('add', id), ringAdded); setOpenRing(id); unhover(); };
  /** A ring's dial (its card's: no kind drives it, so no tick, hand or lock). */
  const ringDial = (id: number, key: string, o2: { step?: number } = {}) => {
    const p = rings.find((x) => x.id === id), o = ringOption(key);
    if (!d1 || !p || !o) return null;
    const v = ringValue(p, o);
    return <GalaxyDial key={key} o={o} state={{ value: v, worked: null, hand: false, locked: false, band: o.band ?? null, nature: Array.isArray(o.past) ? o.band ?? null : null }}
      value={key === 'ringWhere' ? `${ringName(ringWhere(p))} · ${ringPlace(Math.round(v) as 0 | 1 | 2)}` : dialShort(key, v)} step={o2.step}
      onChange={(x) => putDesign(`ring-${id}-${key}`, setRing(d1, id, key, x))} />;
  };
  // ---- Step 14a (D920): Around it, the little galaxies ----
  const little = d1 ? littlePart(d1) : undefined;
  const littleAdded = d1 && !little ? addLittle(d1) : null;
  const addLittleOne = () => { if (!d1 || !littleAdded) return; putDesign('little-add', littleAdded); unhover(); };
  /** A Little galaxies dial (its card's: no kind drives it, so no tick, hand or lock). */
  const littleDial = (key: string, o2: { step?: number } = {}) => {
    const o = littleOption(key);
    if (!d1 || !little || !o) return null;
    return <GalaxyDial key={key} o={o} state={{ value: littleValue(little, o), worked: null, hand: false, locked: false, band: o.band ?? null, nature: Array.isArray(o.past) ? o.band ?? null : null }}
      value={dialShort(key, littleValue(little, o))} full={dialWord(key, littleValue(little, o))} step={o2.step} onChange={(x) => putDesign(`little-${key}`, setLittle(d1, key, x))} />;
  };
  // ---- Step 16a (D921): Paint (the brushes) ----
  const touches = d1 ? designTouches(d1) : [];
  /** Painting (a mode with Done, the plan, section 2): a drag on the picture paints instead of turning it. */
  const [painting, setPainting] = useState(false);
  /** The brush: what it paints, its size across (light-years), strength, softness, Tint's colour (the tool's, not the galaxy's). */
  const [brush, setBrush] = useState<{ what: TouchWhat; size: number; strength: number; soft: number; tint: string }>(() => ({ what: 'birth', size: 2000, strength: 0.5, soft: 0.5, tint: TINTS[0].hex }));
  /** The stroke being painted (its points), shown on the galaxy as it grows; one step of Undo when the brush is lifted. */
  const [wet, setWet] = useState<number[] | null>(null);
  const strokeOf = (pts: number[]) => ({ what: brush.what, size: brush.size, strength: brush.strength, soft: brush.soft, ...(brush.what === 'tint' ? { tint: brush.tint } : {}), pts });
  const strokeDone = (pts: number[]) => {
    setWet(null);
    if (!d1 || !pts.length) return;
    const next = addTouch(d1, strokeOf(pts));
    if (next !== d1) putDesign(strokeStep(touches.length), next, `Painted ${touchWords(brush).replace(/^./, (c) => c.toLowerCase())}`);
  };
  const wetG = useMemo(() => (wet && d1 ? gOf(addTouch(d1, strokeOf(wet))) : null), [wet, g, brush]);
  const brushDial = (key: string, o2: { step?: number } = {}) => {
    const o = brushOption(key)!, v = key === 'brushSize' ? brush.size : key === 'brushStrength' ? brush.strength : brush.soft;
    return <GalaxyDial key={key} o={o} state={{ value: v, worked: null, hand: false, locked: false, band: null, nature: null }} value={dialWord(key, v)} step={o2.step}
      onChange={(x) => setBrush((b) => (key === 'brushSize' ? { ...b, size: x < 100 ? Math.round(x) : x < 1000 ? Math.round(x / 10) * 10 : Math.round(x / 100) * 100 } : key === 'brushStrength' ? { ...b, strength: x } : { ...b, soft: x }))} />;
  };
  /** A topic opened from the bar: Paint takes up the brush at once, as its card did; any other puts it down. */
  const openTopic = (t: TopicId) => { setTopic(t); setPainting(t === 'paint' && !!d1); };
  // (However another page came up, an undo among them, what belonged to the last one goes: the brush, the film's sheet, a preview.)
  useEffect(() => { if (topic !== 'paint') setPainting(false); if (topic !== 'map') setFilmOpen(false); unhover(); }, [topic]);
  const [names, setNames] = useState<Record<number, string>>({});

  // ---- Step 7b (D913): starting points, variations, Before, My galaxies and this project's galaxies ----
  /** What the picture shows in place of your design: a start or variation under the pointer ("Preview"). */
  const [preview, setPreview] = useState<{ g: GalaxySettings; label: string; side?: boolean; sideLat?: number; far?: boolean } | null>(null);
  const hoverAt = useRef(0);
  const hover = (p: { g: GalaxySettings; label: string; side?: boolean; sideLat?: number; far?: boolean }) => { window.clearTimeout(hoverAt.current); hoverAt.current = window.setTimeout(() => setPreview(p), 140); };
  const unhover = () => { window.clearTimeout(hoverAt.current); setPreview(null); };
  useEffect(() => () => window.clearTimeout(hoverAt.current), []);
  /** Your own changes a start replaced, for "Bring back your own changes". */
  const [replaced, setReplaced] = useState<{ before: Design; keys: StartKey[]; names: string[] } | null>(null);
  const takeAsStart = (key: string, next: Design, label: string) => {
    if (!d1) return;
    const own = ownChanges(d1, next);
    putDesign(key, next, label);
    setReplaced(own.keys.length ? { before: d1, keys: own.keys, names: own.names } : null);
    unhover();
  };
  const chooseStart = (st: GalaxyStart) => {
    if (!d1) return;
    takeAsStart('from-start', applyStart(d1, st), `Starting point: ${st.name}`);
    // (Its picture is seen from the side: so is the galaxy, unless the view was turned by hand.)
    if (st.side && view !== null) choose('side');
  };
  const lockedKept = d1 ? d1.locked.filter((k) => (START_KEYS as readonly string[]).includes(k)).length : 0;
  const bring = () => { if (d1 && replaced) { putDesign('bring-back', bringBack(replaced.before, d1, replaced.keys), `Your own changes brought back: ${replaced.names.join(', ')}`); setReplaced(null); } };
  // Variations (D3027: worked out, and their pictures made, while their page is open).
  const [how, setHow] = useState<HowDifferent>('some');
  const [round, setRound] = useState(0);
  const designKey = d1 ? JSON.stringify(d1) : '';
  const vars = useMemo(() => (d1 && topic === 'variations' ? variations(d1, round, how) : []), [designKey, round, how, topic === 'variations']);
  // My galaxies, and this project's galaxies (other galaxy maps made in the studio).
  const [mine, setMine] = useState<MyGalaxy[]>(() => readMyGalaxies());
  /** The Start page shows them in place of the starting galaxies. */
  const [ownShown, setOwnShown] = useState(false);
  const [keptMine, setKeptMine] = useState<string | null>(null);
  const keepMine = () => { const e = keepMyGalaxy(name || 'A galaxy of my own', g); if (e) { setMine(readMyGalaxies()); setKeptMine(e.name); } else setKeptMine(''); };
  const ours = useMemo(() => (s.world?.all('map_space') ?? []).filter((m) => m.id !== spaceId).flatMap((m) => {
    const x = spaceSettingsOf(m)?.galaxy, dd = x ? studioDesign(x) : null;
    return x && dd && dd.gen.shape >= 1 ? [{ id: m.id, name: m.name, g: galaxyCore(x) }] : [];
  }), [s.world, s.engine, spaceId]);
  /** Another galaxy taken as a start: its numbers on this one (which keeps its own look: D3029). */
  const takenFrom = (src: GalaxySettings): Design | null => { const sd = studioDesign(src); return d1 && sd ? fromDesign(d1, sd) : null; };
  const takeYours = (label: string, src: GalaxySettings) => { const n = takenFrom(src); if (n) takeAsStart('from-mine', n, `Starting point: ${label}`); };
  // Before (hold it, or B): the picture before your last change, as opened, or as the map is.
  const [before, setBefore] = useState(false);
  const [beforeOf, setBeforeOf] = useState<'last' | 'opened' | 'map'>('last');
  const [beforeMenu, setBeforeMenu] = useState(false);
  // (D922, step 17b) The Film… sheet, on the Map page.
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
  keyRef.current = { canBefore, menus: beforeMenu || filmOpen, closeMenus: () => { setBeforeMenu(false); setFilmOpen(false); }, painting, stopPainting: () => setPainting(false) };

  /** What a start leaves as it is, said on its page. */
  const stays = [rings.length > 0 && 'rings', little && 'little galaxies', touches.length > 0 && 'painting'].filter(Boolean).join(' and ');
  const startLine = `Point at one to see it. A click replaces the whole galaxy${stays ? ` but your ${stays}` : ''}${lockedKept ? `${stays ? ', and' : ' but'} ${lockedKept === 1 ? 'the locked dial' : `the ${lockedKept} locked dials`}` : ''}; Undo brings yours back.`;
  const page = PAGES[topic];
  const pageTitle = topic === 'start' && ownShown ? 'My galaxies' : page.title;
  const pageLine = !d1 && !['whole', 'middle', 'arms', 'map'].includes(topic) ? '' : topic === 'start' ? startLine : topic === 'variations' ? `Each is your galaxy with ${how === 'lot' ? 'two things' : 'one thing'} changed. A click takes it; Undo brings yours back.`
    : topic === 'map' ? (kept ? 'The star systems on it, then your galaxy on the map.' : 'Its star systems, then the map itself.')
      : topic === 'paint' && painting ? 'Drag on the picture to paint. After Done, dragging turns it again.' : page.line;
  /** A row of the Start page: a galaxy kept or of this project, shown as it is taken (as the starts are). */
  const ownCard = (m: { id: string; name: string; g: GalaxySettings }, testId: string, title: string) => { const n = takenFrom(m.g), mg = n ? gOf(n) : m.g; return (
    <button key={m.id} className="gs-start" onClick={() => takeYours(m.name, m.g)} data-testid={testId} title={title}
      onPointerEnter={() => hover({ g: mg, label: `Preview: ${m.name}` })} onPointerLeave={unhover}>
      <GalaxyThumb g={mg} w={71} h={53} />
      <span>{m.name}</span>
    </button>); };
  /** What the galaxy has, for its one sentence at the right. */
  const has = [armless ? null : ragged ? 'one main arm' : `${g.arms} ${g.arms === 1 ? 'arm' : 'arms'}`, burst && !compact ? 'a starburst' : null].filter(Boolean).join(' and ');

  return (
    <div className={`gs ${whole ? 'whole' : ''}`} role="dialog" aria-label="Galaxy Studio" data-testid="galaxy-studio">
      <header className="gs-head">
        <h2>Galaxy Studio</h2>
        <span className="beta" title={GALAXY_BETA} data-testid="gs-beta">Beta <span className="beta-q">?</span></span>
        <input className="gs-name" value={name} placeholder="Its name" onChange={(e) => typeName(e.target.value)} onBlur={() => setUndo(sealed)} data-testid="gs-name" aria-label="Name" />
        <span className="gs-head-gap" />
        <BigPictureLabel />
        {/* (D498) The app's own Undo and Redo, where the app's are: at the right of the bar. */}
        <UndoButtons ids={['gs-undo', 'gs-redo']} className="gs-undo" arrows />
        <button className="gs-close" onClick={close} title="Close the studio: your work is kept" data-testid="gs-close"><Icon name="close" size={12} /> Close</button>
      </header>

      <nav className="gs-topics" aria-label="What to change">
        {TOPICS.map((x) => <div key={x.group} className="gs-topic-group" role="group" aria-label={x.group}>
          <div className="gs-topic-title">{x.group}</div>
          {x.topics.map((t) => <button key={t.id} className={`gs-topic ${topic === t.id ? 'on' : ''}`} aria-current={topic === t.id ? 'page' : undefined} onClick={() => openTopic(t.id)} data-testid={`gs-topic-${t.id}`}>
            <Icon name={PAGES[t.id].icon} />{t.name}
            {dotted(t.id) && <span className="gs-dot" role="img" aria-label="its sliders moved" title="Kind of galaxy moved sliders here" data-testid={`gs-dot-${t.id}`} />}
          </button>)}
        </div>)}
      </nav>

      <section className="gs-page" aria-label={topicName(topic)} data-testid={`gs-panel-${topic}`}>
        {resumed && <div className="gs-resumed" data-testid="gs-resumed">
          <b>Where you left off</b> ({kept ? (resumed.count ? `${resumed.count === 1 ? 'one change' : `${resumed.count} changes`} not applied` : 'nothing left to apply') : 'not made into a map yet'})
          {resumed.meanwhile.length > 0 && <div className="gs-meanwhile" data-testid="gs-meanwhile">The map changed meanwhile: {resumed.meanwhile.join('; ')}.</div>}
          <div className="gs-resumed-do">
            <button className="link" onClick={startAgain} data-testid="gs-start-again">{kept ? 'Start from the map as it is' : 'Start a new galaxy'}</button>
            <button className="link icon-only" onClick={() => setResumed(null)} aria-label="Put this away" title="Put this away" data-testid="gs-resumed-hide"><Icon name="close" size={12} /></button>
          </div>
        </div>}
        {replaced && topic === 'start' && <div className="gs-bring" data-testid="gs-bring">
          <span>Bring back your own changes: {replaced.names.join(', ')}</span>
          <span className="gs-resumed-do">
            <button className="link" onClick={bring} data-testid="gs-bring-back">Bring back</button>
            <button className="link icon-only" onClick={() => setReplaced(null)} aria-label="Put this away" title="Put this away" data-testid="gs-bring-hide"><Icon name="close" size={12} /></button>
          </span>
        </div>}
        <h3>{pageTitle}</h3>
        {pageLine && <p className="gs-page-line">{pageLine}</p>}

        {topic === 'start' && (!d1 ? <p className="gs-fixed" data-testid="gs-starts-older">{older}</p> : ownShown ? <>
          <button className="gs-own-back" onClick={() => setOwnShown(false)} data-testid="gs-own-back"><Icon name="arrow-left" size={12} /> The starting galaxies</button>
          <h4>Kept on this computer{'\u00a0'}<Help text="Galaxies you keep here are offered in every project, on this computer. Only their shape is kept: no star systems held, no names of a project's own." className="gs-q" /></h4>
          {mine.length > 0 && <div className="gs-starts" role="group" aria-label="My galaxies" data-testid="gs-mine">
            {mine.map((m) => <span key={m.id} className="gs-start-wrap">
              {ownCard(m, 'gs-mine-item', `${m.name}: kept ${m.at.slice(0, 10)}. A click replaces the galaxy (locked dials stay)`)}
              <button className="gs-start-drop icon-only" onClick={() => { dropMyGalaxy(m.id); setMine(readMyGalaxies()); }} aria-label={`Remove ${m.name} from My galaxies`} title="Remove from My galaxies (the maps made from it stay)" data-testid="gs-mine-drop"><Icon name="close" size={12} /></button>
            </span>)}
          </div>}
          <div className="gs-more-row"><span>{keptMine ? `Kept: “${keptMine}”` : keptMine === '' ? 'This computer would not keep it' : mine.length ? `${mine.length} kept` : 'None kept yet'}</span><button onClick={keepMine} data-testid="gs-keep-mine" title="Keep this galaxy's shape in My galaxies, offered in every project">Keep this one</button></div>
          {ours.length > 0 && <>
            <h4>This project's galaxies</h4>
            <div className="gs-starts" role="group" aria-label="This project's galaxies" data-testid="gs-ours">
              {ours.map((m) => ownCard(m, 'gs-ours-item', `${m.name}: a galaxy map of this project. A click replaces the galaxy (locked dials stay); that map stays as it is`))}
            </div>
          </>}
        </> : <>
          {START_CARDS.map((grp) => <div key={grp.id} className="gs-start-group">
            <h4>{grp.name}</h4>
            <div className="gs-starts" role="group" aria-label={`Starting galaxies: ${grp.name}`} data-testid={`gs-starts-${grp.id}`}>
              {grp.from.flatMap((n) => START_GROUPS.find((x) => x.name === n)?.starts ?? []).map((st) => {
                const sg = gOf(applyStart(d1, st)), look = () => hover({ g: sg, label: `Preview: ${st.name}, like ${st.like}`, side: st.side, sideLat: st.sideLat });
                return <button key={st.id} className={`gs-start ${d1.start === st.id ? 'on' : ''}`} onClick={() => chooseStart(st)} data-testid={`gs-start-${st.id}`}
                  onPointerEnter={look} onPointerLeave={unhover} onFocus={look} onBlur={unhover}
                  title={`${st.name}: like ${st.like}, ${st.about}. A click replaces the galaxy (locked dials stay)`}>
                  <GalaxyThumb g={sg} view={st.side ? (st.sideLat ?? 'side') : 'tilted'} w={71} h={53} picture={startPicture(sg)} testId={`gs-start-pic-${st.id}`} />
                  <span>{CARD_NAME[st.id] ?? st.name}</span>
                </button>;
              })}
            </div>
          </div>)}
          <button className="gs-own" onClick={() => setOwnShown(true)} data-testid="gs-own" title="Galaxies you keep, offered in every project, and the other galaxy maps of this project">My galaxies{ours.length > 0 && ' and this project\'s'}</button>
        </>)}

        {topic === 'variations' && (!d1 ? <p className="gs-fixed">{older}</p> : <>
          <div className="gs-variations" role="group" aria-label="Variations" data-testid="gs-variations">
            {vars.map((v, i) => { const vg = gOf(v.design); return (
              <button key={`${round}-${i}`} className="gs-start gs-variation" onClick={() => { putDesign('variation', v.design, `Variation: ${v.word}`); unhover(); }} data-testid="gs-variation"
                onPointerEnter={() => hover({ g: vg, label: `Preview: ${v.word}` })} onPointerLeave={unhover} title={`${v.word}: click to take it (Undo takes it back)`}>
                <GalaxyThumb g={vg} w={152} h={118} radius={model.radiusLy} />
                <span>{v.word}</span>
              </button>); })}
          </div>
          {vars.length === 0 && <p className="gs-fixed" data-testid="gs-variations-none">Everything that could vary is locked: unlock a dial to see some.</p>}
          <div className="gs-how" role="radiogroup" aria-label="How different" data-testid="gs-how">
            <span>How different</span>
            {HOW_DIFFERENT.map((h) => <button key={h.id} role="radio" aria-checked={how === h.id} className={how === h.id ? 'on' : ''} onClick={() => setHow(h.id)} data-testid={`gs-how-${h.id}`}>{h.name}</button>)}
          </div>
          <button onClick={() => setRound(round + 1)} data-testid="gs-vary-again">Show six others</button>
        </>)}

        {topic === 'whole' && <>
          {older && <p className="gs-fixed"><Icon name="lock" size={12} /> {older}</p>}
          {d && dial('kind', { fixed: older, step: 0.25, tip: `${opt('kind').tip}${kindOf(d) < 1 ? '. The arms fade out by S0, the disc and its dust by E' : kindOf(d) > 7 ? '. The arms fade but one by Sm, that one by Im' : ''}` })}
          {moved.length > 0 && <div className="gs-moved" data-testid="gs-moved">
            This also moved {movedOn('whole') && 'Lopsided, below'}{movedPages.length > 0 && <>{movedOn('whole') && ', and '}sliders in {movedPages.map((t, i) => <span key={t.id}>{i > 0 && (i === movedPages.length - 1 ? ' and ' : ', ')}<b>{t.name}</b></span>)}{movedPages.some((t) => dotted(t.id)) && ' (yellow dots)'}</>}.<br />
            <button className="link" onClick={putBack} data-testid="gs-put-back" title={`Back where they were, set by hand: ${moved.map((k) => opt(k).name).join(', ')}`}>Put those back</button>
          </div>}
          {d ? dial('size', { value: `${num(g.radiusLy * 2)} light-years across`, full: `${num(g.radiusLy * 2)} light-years across · ${sizeWord(g.radiusLy)}`, step: 500, tip: 'Its width: the Milky Way is about 100,000 light-years across' })
            : <Dial id="size" name="Size" value={`${num(g.radiusLy * 2)} light-years across`} min={0} max={1000} at={Math.round((Math.log(g.radiusLy / 1000) / Math.log(500)) * 1000)}
              from={(p) => Math.round((1000 * Math.pow(500, p / 1000)) / 500) * 500 || 1000} left="dwarf" right="giant" tip="Its width: the Milky Way is about 100,000 light-years across" onChange={(v) => set('size')({ radiusLy: Math.max(1000, Math.min(500000, v)) })} />}
          {/* (Step 14a, D920) How faint the disc is (a smooth galaxy: its body). (Step 12a, D918) How lopsided. */}
          {d1 && dial('faint', { step: 0.1 })}
          {d1 && dial('lop', { step: 0.01 })}
        </>}

        {topic === 'middle' && <>
          {older && <p className="gs-fixed"><Icon name="lock" size={12} /> {older}</p>}
          {d && dial('middle', { fixed: older, step: 0.01 })}
          {d1 && dial('sersic', { step: 0.05 })}
          {d1 && dial('round', { step: 0.1 })}
          <div className="gs-dial" data-testid="gs-dial-bar">
            <DialHead id="bar" name="Bar" value={g.bar ? 'a bar across the middle' : 'none'} tip="Old stars in a bar across the middle: two galaxies in three have one, the Milky Way among them." />
            <div className="gs-choice" role="radiogroup" aria-label="Bar">
              <button role="radio" aria-checked={!g.bar} className={!g.bar ? 'on' : ''} onClick={() => set('bar')({ bar: false })} data-testid="gs-bar-none">None</button>
              <button role="radio" aria-checked={g.bar} className={g.bar ? 'on' : ''} onClick={() => set('bar')({ bar: true })} data-testid="gs-bar-bar">A bar</button>
            </div>
          </div>
        </>}

        {topic === 'arms' && <>
          {fixed && <p className="gs-fixed" data-testid="gs-fixed"><Icon name="lock" size={12} /> {fixed}</p>}
          {armless && <p className="gs-fixed" data-testid="gs-armless">This kind of galaxy has no arms: move Kind of galaxy (Whole) towards the spirals and they come back as they are set here.</p>}
          {d ? dial('arms', { value: String(g.arms), fixed, tip: 'How many arms: most spirals have two to four' })
            : <Dial id="arms" name="Arms" value={String(g.arms)} min={1} max={8} at={g.arms} left="one" right="eight" locked={fixed} tip="How many arms: most spirals have two to four" onChange={(v) => set('arms')({ arms: v })} />}
          {d ? dial('winding', { value: `${Math.round(g.pitch)}° · ${windingWord(g.pitch)}`, fixed, step: 0.25, tip: 'How far the arms open out as they go round (degrees): tight in big-middled spirals, open in loose ones' })
            : <Dial id="winding" name="Winding" value={`${Math.round(g.pitch)}° · ${windingWord(g.pitch)}`} min={4} max={40} at={g.pitch} left="tight" right="open" locked={fixed} tip="How far the arms open out as they go round" onChange={(v) => set('winding')({ pitch: v })} />}
          {/* (Step 9a, D915) Tidy or fleecy: the galaxy's own arms, or many short pieces of arm about where they ran; branches. */}
          {d1 && dial('fleece', { step: 0.01 })}
          {d1 && dial('branch', { step: 0.01 })}
          {d1 && dial('start', { step: 0.005, tip: g.bar ? 'How far out the arms begin, as a share of the size: with a bar they begin at its ends, so this shows once the bar is gone' : undefined })}
          {d1 && dial('reach', { step: 0.01 })}
          {/* (Step 9a, D915) The odd shapes: angular arms, past nature but a little. */}
          {d1 && dial('angular', { step: 0.01 })}
          {d1 && dial('corners', { step: 1, tip: 'How many corners angular arms turn round in one turn: 4 a square spiral, 6 a six-sided one (shows once Arm shape is angular)' })}
          <div className={`gs-dial ${fixed ? 'locked' : ''}`} data-testid="gs-dial-seed" title={fixed}>
            <div className="gs-dial-name"><b>Pattern number</b>{fixed && <FixedMark />}<span className="gs-dial-gap" /><span className="gs-value">the same number, the same galaxy</span></div>
            <div className="gs-seed">
              <input type="number" min={1} value={g.seed} disabled={!!fixed} onChange={(e) => set('seed')({ seed: Math.max(1, Math.round(Number(e.target.value) || 1)) })} data-testid="gs-control-seed" aria-label="Pattern number" title="Where each arm starts and how it wanders" />
              <button disabled={!!fixed} onClick={() => set('seed-another')({ seed: newSeed() })} data-testid="gs-seed-another">Another pattern</button>
            </div>
          </div>
          {d1 && <div className="gs-more-row"><span>How each arm wanders</span><button onClick={() => { const a = armsPart(d1); if (a) putDesign('details-arms', newRandomDetails(d1, a.id)); }} disabled={!armsPart(d1)} data-testid="gs-details-arms" title="New random details for the arms alone: how each wanders; the rest stays">New random details</button></div>}
          {armNameList.length > 0 && <div className="gs-arm-names" data-testid="gs-arm-names">
            <h4>Names of the arms</h4>
            {armNameList.map((n, k) => <input key={k} value={names[k] ?? n} title={names[k] ?? n} aria-label={`Arm ${k + 1}'s name`} data-testid={`gs-arm-name-${k}`}
              onChange={(e) => setNames({ ...names, [k]: e.target.value })}
              onBlur={(e) => { const v = e.target.value.trim(); setNames((x) => { const y = { ...x }; delete y[k]; return y; }); if (v && v !== n) { const a = armsPart(d1!)!, next = { ...d1!, parts: d1!.parts.map((p) => (p.id === a.id ? { ...p, names: { ...p.names, [String(k)]: v.slice(0, 80) } } : p)) }; putDesign('arm-name', next); } }}
              onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />)}
          </div>}
        </>}

        {topic === 'stars' && (!d1 ? <p className="gs-fixed">{older}</p> : <>
          {dial('birth', { step: 0.01 })}
          {dial('where', { step: 0.01 })}
          <div className="gs-more-row"><span>The disc's clouds, dust and single stars</span><button onClick={() => { const disc = d1.parts.find((p) => p.type === 'disc'); if (disc) putDesign('details-disc', newRandomDetails(d1, disc.id)); }} data-testid="gs-details-disc" title="New random details for the disc alone: the arms, the middle and the star systems stay">New random details</button></div>
        </>)}

        {/* (Step 13a, D919) From the side: the middle boxy, the thick disc, the flare, the bent edges, the dust above the plane. */}
        {topic === 'side' && (!d1 ? <p className="gs-fixed">{older}</p> : <>
          {dial('boxy', { step: 0.01, tip: g.bar ? undefined : 'Seen from the side, a round middle or a boxy one; with a bar, its inner part puffs up into a peanut (add a bar to see it)' })}
          {dial('thick', { step: 0.01 })}
          {dial('flare', { step: 0.05 })}
          {dial('warp', { step: 0.1 })}
          {dial('lifted', { step: 0.01 })}
        </>)}

        {/* (Step 14a, D920) Around it: the faint glow (the halo) and its size, the star clusters, the little galaxies round it. */}
        {topic === 'around' && (!d1 ? <p className="gs-fixed">{older}</p> : <>
          {dial('halo', { step: 0.05 })}
          {dial('haloSize', { step: 0.1 })}
          {dial('clusters')}
          {little ? <div data-testid="gs-little-card">
            <div className="gs-part-head"><h4>Little galaxies <span className="muted" data-testid="gs-little-count">{Math.round(littleValue(little, littleOption('littleCount')!))} round it</span></h4>
              <button className="link" onClick={() => putDesign('little-remove', removeLittle(d1))} title="Take the little galaxies away (Undo brings them back)" data-testid="gs-little-remove">Take them away</button></div>
            {littleDial('littleCount')}
            {littleDial('littleSize', { step: 0.01 })}
            {littleDial('littleKind', { step: 0.01 })}
            {littleDial('littleDist', { step: 0.1 })}
            {littleDial('littlePlane', { step: 0.01 })}
          </div> : <div className="gs-add">
            <div><h4>Little galaxies</h4><p>Dwarfs and Magellanic Clouds, as many as suit its size.</p>
              <button onClick={addLittleOne} disabled={!littleAdded} data-testid="gs-add-little" title="Add little galaxies round it (Undo takes them back)"
                onPointerEnter={() => littleAdded && hover({ g: gOf(littleAdded), label: 'Preview: little galaxies added', far: true })} onPointerLeave={unhover}>Add little galaxies</button></div>
            {littleAdded && <GalaxyThumb g={gOf(littleAdded)} view="far" w={71} h={53} testId="gs-add-little-pic" />}
          </div>}
        </>)}

        {topic === 'rings' && (!d1 ? <p className="gs-fixed" data-testid="gs-extras-older">{older}</p> : <>
          <div className="gs-add">
            <div><p data-testid="gs-rings-note">{ringAdded ? `The next one: ${ringName(nextWhere(d1)).toLowerCase()}, ${ringPlace(nextWhere(d1))}.` : `At most ${MOST_RINGS} rings.`}</p>
              <button onClick={addOne} disabled={!ringAdded} data-testid="gs-add-ring" title={ringAdded ? `Add a ring: ${ringName(nextWhere(d1)).toLowerCase()}, ${ringPlace(nextWhere(d1))} (Undo takes it back)` : `At most ${MOST_RINGS} rings`}
                onPointerEnter={() => ringAdded && hover({ g: gOf(ringAdded), label: `Preview: ${ringName(nextWhere(d1)).toLowerCase()} added` })} onPointerLeave={unhover}>Add a ring</button>
              <Help text="Rings lie where the bar gathers gas, measured by its length: round the bar first, then far out, then round the heart. The star systems stay where they are." className="gs-q" /></div>
            {ringAdded && <GalaxyThumb g={gOf(ringAdded)} view="above" w={71} h={53} testId="gs-add-ring-pic" />}
          </div>
          {rings.map((p) => { const w = ringWhere(p), on = openRing === p.id; return (
            <div key={p.id} className={`gs-card ${on ? 'on' : ''}`} data-testid="gs-ring-card">
              <div className="gs-card-head">
                <button className="link gs-card-open" aria-expanded={on} onClick={() => setOpenRing(on ? null : p.id)} data-testid="gs-ring-open" title={on ? 'Fold this ring' : 'Change this ring'}><Fold open={on} /> <b>{ringName(w)}</b> <span className="muted">{ringPlace(w)}</span></button>
                <button className="close small icon-only" onClick={() => { putDesign(ringStep('remove', p.id), removeRing(d1, p.id)); if (on) setOpenRing(null); }} aria-label={`Take the ${ringName(w).toLowerCase()} away`} title="Take this ring away (Undo brings it back)" data-testid="gs-ring-remove"><Icon name="close" size={12} /></button>
              </div>
              {on && <div className="gs-card-body">
                {ringDial(p.id, 'ringWhere')}
                {ringDial(p.id, 'ringLight', { step: 0.01 })}
                {ringDial(p.id, 'ringSize', { step: 0.01 })}
                {ringDial(p.id, 'ringBirth', { step: 0.01 })}
                {ringDial(p.id, 'ringWidth', { step: 0.01 })}
                {ringDial(p.id, 'ringClumps', { step: 0.01 })}
                {ringDial(p.id, 'ringOval', { step: 0.01 })}
                {ringDial(p.id, 'ringDust', { step: 0.01 })}
              </div>}
            </div>); })}
        </>)}

        {/* (Step 16a, D921) The brushes that paint on the galaxy. */}
        {topic === 'paint' && (!d1 ? <p className="gs-fixed">{older}</p> : <div data-testid="gs-touch-card">
          <button className={`gs-paint ${painting ? '' : 'primary'}`} aria-pressed={painting} onClick={() => setPainting(!painting)} data-testid="gs-paint"
            title={painting ? 'Stop painting: dragging the picture turns it again (or Escape)' : 'Drag on the picture to paint; each stroke is one step of Undo'}>{painting ? 'Done' : 'Paint on the picture'}</button>
          <h4>What it paints</h4>
          <div className="gs-paints" role="radiogroup" aria-label="What it paints" data-testid="gs-paints">
            {TOUCH_WHAT.map((w) => <button key={w.id} role="radio" aria-checked={brush.what === w.id} className={brush.what === w.id ? 'on' : ''} title={w.tip} onClick={() => setBrush({ ...brush, what: w.id })} data-testid={`gs-paints-${w.id}`}>{w.name}</button>)}
          </div>
          {brush.what === 'tint' && <div className="gs-swatches" role="radiogroup" aria-label="Its colour" data-testid="gs-tints">
            {TINTS.map((t) => <button key={t.hex} role="radio" aria-checked={brush.tint === t.hex} aria-label={t.name} title={t.name} className={`gs-swatch ${brush.tint === t.hex ? 'on' : ''}`} style={{ background: t.hex }} onClick={() => setBrush({ ...brush, tint: t.hex })} data-testid={`gs-tint-${t.name}`} />)}
          </div>}
          <h4>The brush</h4>
          {brushDial('brushSize')}
          {brushDial('brushStrength', { step: 0.01 })}
          {brushDial('brushSoft', { step: 0.01 })}
          <div className="gs-more-row"><span><span data-testid="gs-touch-count">{touches.length ? `${touches.length} ${touches.length === 1 ? 'stroke' : 'strokes'} painted` : 'Nothing painted yet'}</span>{'\u00a0'}<Help text="Strokes stay where you paint them, in light-years, whatever else you change; the star systems stay where they are." className="gs-q" /></span>
            {touches.length > 0 && <button onClick={() => putDesign('touch-clear', clearTouches(d1), 'Your own touches taken away')} title="Take every stroke away (Undo brings them back)" data-testid="gs-touch-clear">Take all away</button>}</div>
          {pointsLeft(d1) < 2000 && <p className="gs-fixed" data-testid="gs-touch-full">{pointsLeft(d1) <= 0 ? 'No room for more strokes: take some away (Undo, or Take all away).' : 'Room for only a few more strokes.'}</p>}
        </div>)}

        {topic === 'map' && <>
          <Dial id="systems" name="Star systems" value={num(g.systems)} min={0} max={5000} step={10} at={g.systems} left="none" right="5,000" tip="Along the arms and in the disc, to give to countries and factions and join with lanes; each stands for a region of stars" onChange={(v) => set('systems')({ systems: Math.max(least, v) })} />
          {why && <p className="gs-fixed" data-testid="gs-least"><Icon name="lock" size={12} /> {why}</p>}
          {kept && g.systems !== kept.systems && <p className="gs-note" data-testid="gs-systems-line">{systemsLine(g.systems, kept.systems)}</p>}
          {d1 && d1.gen.systems >= 1 && <>
            {dial('lie', { step: 0.01 })}
            {dial('clear', { step: 0.01 })}
            <div className="gs-more-row"><span>Where each star system lies</span><button onClick={() => putDesign('other-systems', otherSystems(d1, newSeed()))} data-testid="gs-other-systems" title="Places the star systems anew (new ones get new numbers); held ones and their realms stay where they are">Other star systems</button></div>
            <div className="gs-more-row"><span>The arms' and star systems' names</span><button onClick={() => putDesign('other-names', otherNames(d1, newSeed()))} data-testid="gs-other-names" title="Names every arm and star system anew; arms you renamed keep their names">Other names</button></div>
          </>}
          <button className="primary gs-finish" onClick={finish} disabled={busy || (kept ? changes === 0 : false)} title={kept && changes === 0 ? 'The map already has this galaxy' : undefined} data-testid="gs-finish">{kept ? 'Apply to this map' : 'Use this galaxy for a new map'}</button>
          <p className="gs-finish-line" data-testid="gs-finish-line">{busy ? 'Keeping a picture of it from above, for computers without 3D…' : kept && changes === 0 ? 'The map already has this galaxy: change a setting to apply it.' : finishLine}</p>
          <p className="gs-note">Closing keeps your work: it waits here, and on the map, until you use it.</p>
          {/* (D922, step 17b) A simple film of the galaxy as designed, from the view shown. */}
          {vol && <div className="gs-film-at">
            <div className="gs-more-row"><span>A film of your galaxy, from the view shown</span><button className={filmOpen ? 'on' : ''} aria-haspopup="dialog" aria-expanded={filmOpen} onClick={() => setFilmOpen(!filmOpen)} data-testid="gs-film" title="The camera round it or through it, saved as a video file">Film…</button></div>
            {filmOpen && <div ref={intoView}><GalaxyFilmSheet g={g} camera={camera} radius={model.radiusLy} name={name} onClose={() => setFilmOpen(false)} /></div>}
          </div>}
        </>}

        {d && topic !== 'map' && stepKeys.length > 0 && (d1 || topic === 'whole' || topic === 'middle' || topic === 'arms') && <div className="gs-page-do">
          <button className="link" onClick={lockStep} data-testid="gs-lock-step" title={stepLocked ? 'Unlock every dial of this page' : 'Lock every dial of this page: variations, starting points and the kind leave them alone'}><Icon name={stepLocked ? 'lock' : 'unlock'} size={12} /> {stepLocked ? 'Unlock all of these' : 'Lock all of these'}</button>
          {stepLinked && <button className="link" onClick={backStep} disabled={!stepWorkedOut} data-testid="gs-back-worked" title="The dials of this page the kind sets, set by it again (locked ones stay)"><Icon name="reset" size={12} /> Let the kind set them</button>}
        </div>}
      </section>

      <main className="gs-middle">
        <div className="gs-viewbar" role="toolbar" aria-label="Views">
          <span className="gs-viewbar-name">Look at it</span>
          {VIEWS.map((v) => <button key={v.id} className={view === v.id ? 'on' : ''} title={v.tip} onClick={() => choose(v.id)} data-testid={`gs-view-${v.id}`}>{v.name}</button>)}
          <span className="gs-head-gap" />
          {/* (D913) Before: held (or B held), the picture before your last change; its ▾ chooses which. */}
          {canBefore && <span className="gs-before">
            <button className={before ? 'on' : ''} data-testid="gs-before" title={`Hold to see the galaxy ${beforeOf === 'map' ? 'as the map has it' : beforeOf === 'opened' ? 'as it was when the studio opened' : 'before your last change'} (or hold B)`}
              onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); setBefore(true); }} onPointerUp={() => setBefore(false)} onPointerCancel={() => setBefore(false)}
              onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') setBefore(true); }} onKeyUp={() => setBefore(false)} onBlur={() => setBefore(false)}>Hold to see it before</button>
            <button className="gs-before-more icon-only" aria-haspopup="menu" aria-expanded={beforeMenu} onClick={() => setBeforeMenu(!beforeMenu)} data-testid="gs-before-menu" aria-label="Before what" title="Before what"><Icon name="down" /></button>
            {beforeMenu && <span className="gs-menu" role="menu" data-testid="gs-before-choices">
              {([['last', 'Before your last change', !!lastBefore], ['opened', 'As opened', true], ['map', 'As the map is', !!kept]] as Array<['last' | 'opened' | 'map', string, boolean]>).filter((x) => x[2]).map(([id, words]) =>
                <button key={id} role="menuitemradio" aria-checked={beforeOf === id} className={beforeOf === id ? 'on' : ''} onClick={() => { setBeforeOf(id); setBeforeMenu(false); }} data-testid={`gs-before-${id}`}>{words}</button>)}
            </span>}
          </span>}
          <button className={whole ? 'on' : ''} onClick={() => setWhole(!whole)} data-testid="gs-whole-screen" aria-label={whole ? 'Back' : 'Full screen'} title="The picture over the whole window (the header stays)"><Icon name={whole ? 'arrow-left' : 'full'} size={12} /> <span className="gs-whole-word">{whole ? 'Back' : 'Full screen'}</span></button>
        </div>
        {vol ? <Picture g={shown} camera={preview?.side && !before ? { ...sideCamera, lat: preview.sideLat ?? sideCamera.lat } : preview?.far && !before ? { ...camera, zoom: camera.zoom - 1.3 } : camera} onCamera={(c) => { setView(null); setCamera(c); }} radius={model.radiusLy} label={shownLabel}
          brush={painting && d1 ? { size: brush.size, onWet: setWet, onStroke: strokeDone } : undefined} />
          : <div className="gs-nogl" data-testid="gs-no-3d">
            <p><b>This computer cannot draw galaxies in three dimensions here</b> (its graphics card, or the browser, does not offer it), so the studio cannot show your galaxy.</p>
            {/* (D507, galaxystudio-1) The button only closes the studio: it says so. */}
            <p>On the New map page, “Make one now” makes a galaxy without it: its map shows a painted picture.</p>
            <button className="primary" onClick={close} data-testid="gs-make-now">Back to the New map page</button>
          </div>}
      </main>

      <aside className="gs-right" data-testid="gs-right">
        <h3>Your galaxy</h3>
        <p data-testid="gs-what">{kindWords[0].toUpperCase()}{kindWords.slice(1)}{kindCode && ` (${kindCode})`}{has && ` with ${has}`}, about {num(g.radiusLy * 2)} light-years across.</p>
        {what && <p className="muted" data-testid="gs-common" title={what.past.length ? `Past nature: ${what.past.join(', ')}` : what.odd.length ? `Outside the pale part of its bar: ${what.odd.join(', ')}` : 'Every slider within the pale part of its bar'}>{what.word === 'common' ? `Common: most ${kindPlural} look like this.` : what.word === 'uncommon' ? 'Uncommon: about 1 in 20.' : what.word === 'rare' ? 'Rare: about 1 in 1,000.' : 'Not seen in nature.'}</p>}
        {sb && <p className="muted" data-testid="gs-what-line">{aboutWords(sb.stars).replace(/^a/, 'A')} stars; {aboutWords(sb.suns)} Suns' worth of new ones a year.</p>}
        {twin && <figure className="gs-twin" data-testid="gs-twin">
          <h4>A real galaxy like it</h4>
          {twin.file && <img src={twin.file} alt={`${twin.name}, a real galaxy like yours`} />}
          {/* (D920: a photograph from the ground said so; none where none is free to show.) */}
          <figcaption><b>{twin.name[0].toUpperCase()}{twin.name.slice(1)}</b> ({twin.kind}{twin.file ? `; ${twin.by ?? 'Hubble photograph'}` : ''}){twin.file && <><br /><span className="gs-credit" data-testid="gs-credit">Credit: {twin.credit} · {twin.licence}</span></>}</figcaption>
        </figure>}
        {d && !twin && what && <p className="muted" data-testid="gs-twin-none">No real galaxy is like yours: {what.past.join(', ').toLowerCase()} {what.past.length === 1 ? 'goes' : 'go'} past nature.</p>}
      </aside>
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
  // (D3031) The camera as the hand has it by now, drawn in the very next frame of the screen: the studio itself follows when it comes to it (`sent`: what it has yet to give back), and no step of the pointer is lost meanwhile.
  const hand = useRef({ now: camera, given: camera, sent: [] as Camera[] }).current, wake = useRef<() => void>(() => {});
  if (hand.given !== camera) { hand.given = camera; const i = hand.sent.indexOf(camera); hand.sent = i < 0 ? [] : hand.sent.slice(i + 1); if (i < 0) hand.now = camera; }
  const move = (c: Camera): void => { hand.now = c; hand.sent.push(c); wake.current(); onCamera(c); };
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
    const look = appearanceOf(g.appearance);
    let raf = 0, live = true, first = true, of: Camera | null = null, v: ReturnType<typeof makeSpaceView> | null = null, t0 = 0;
    const ask = (): void => { raf ||= requestAnimationFrame(frame); };
    const frame = () => {
      raf = 0; if (!live) return;
      const cam = hand.now; if (cam !== of || !v) { of = cam; v = makeSpaceView(cam, size.w, size.h, radius, false, galaxyLens(g)); t0 = performance.now(); }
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
      if (!r?.done) ask();
    };
    wake.current = ask; ask();
    return () => { live = false; cancelAnimationFrame(raf); if (wake.current === ask) wake.current = () => {}; };
  }, [g, size.w, size.h, radius]);
  useEffect(() => { wake.current(); }, [camera]);
  const max = DETAIL.work.samples;
  const word = state.done ? 'Finished picture' : state.held ? 'Quick picture (the sharp one waits)' : state.quick ? 'Quick picture' : state.samples ? 'Sharpening…' : 'Drawing…';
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
        onPointerMove={(e) => { if (brush) { paintMove(e.clientX, e.clientY); return; } const d = drag.current; if (!d) return; move(orbitCamera(hand.now, e.clientX - d.x, e.clientY - d.y)); drag.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={(e) => {
          drag.current = null;
          const st = stroke.current;
          if (brush && st) { paintMove(e.clientX, e.clientY, true); stroke.current = null; setOutline((o) => ({ ...o, pts: [] })); brush.onStroke(st.pts); }
        }}
        onPointerLeave={() => { if (brush && !stroke.current) setOutline({ at: null, pts: [] }); }}
        onWheel={(e) => move({ ...hand.now, zoom: Math.max(-3, Math.min(8, hand.now.zoom - e.deltaY / 400)) })} />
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
