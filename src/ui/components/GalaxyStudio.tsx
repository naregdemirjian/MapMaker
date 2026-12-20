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
import { galaxyModel, galaxyCatalogue, heldMoves, keepRealms, type GalaxySettings } from '../../space/galaxy.ts';
import { heldStarsOf } from '../../domain/commands.ts';
import { galaxyVolume, designDraft, DETAIL } from '../../space/galaxy-volume.ts';
import { appearanceOf } from '../../space/galaxy-look.ts';
import { makeSpaceView, orbitCamera, spaceCamera } from '../../space/space-view.ts';
import type { Camera } from '../../render-engine/camera.ts';
import { newSeed } from './Dialogs.tsx';
import { useStudioKeys, keyWords } from '../keys.ts';
import { emptyUndo, record, sealed, type UndoState } from '../undo.ts';
import { UndoButtons, useUndoScope } from './UndoButtons.tsx';
import { JobStops, useTick } from './Jobs.tsx';
import { useJobs, progressWords } from '../jobs.ts';
import { galaxyDifferences, designLabel, designSteps, leastWhy, applyLine, systemsLine, ridesGalaxy, type GalaxyDesign } from '../galaxy-studio-model.ts';
import { dropDraft, targetOf } from '../drafts.ts';
import { readStudioDraft, writeStudioDraft, galaxyCore, galaxyHeld, heldMeanRadius, finishGalaxy, newStudioGalaxy, type StudioDraft } from '../studio-drafts.ts';

/** The badge's explanation, as on the New map page (D489). */
export const GALAXY_BETA = 'In beta: the Galaxy Studio is being built, step by step (the plan of 16 December 2026). What it makes works and is kept; more settings, kinds of galaxy and finished pictures come as it grows.';

type StepId = 'shape' | 'arms' | 'map';
/** The steps built so far, in the plan's order (Start, Stars and dust, Extras and Photograph come in later steps). */
const STEPS: Array<{ id: StepId; name: string }> = [
  { id: 'shape', name: 'Shape' },
  { id: 'arms', name: 'Arms' },
  { id: 'map', name: 'Map' },
];
type ViewId = 'above' | 'tilted' | 'side' | 'close' | 'whole';
const VIEWS: Array<{ id: ViewId; name: string; tip: string }> = [
  { id: 'above', name: 'From above', tip: 'Straight down on the galaxy' },
  { id: 'tilted', name: 'Tilted', tip: 'Seen at a slant, as most galaxies are photographed' },
  { id: 'side', name: 'From the side', tip: 'Edge on: the thin disc and the middle standing out of it' },
  { id: 'close', name: 'Close in', tip: 'Close to the home system: the arms\' star clouds and dust' },
  { id: 'whole', name: 'Whole system', tip: 'The whole galaxy with the dark around it' },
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
const STEP_OF: Record<string, StepId> = { bar: 'shape', size: 'shape', arms: 'arms', winding: 'arms', seed: 'arms', systems: 'map' };

/** A new galaxy's settings: the New map page's (today's kind of galaxy), with its own record (D901). */
const newGalaxy = (): GalaxySettings => newStudioGalaxy();

const num = (n: number) => Math.round(n).toLocaleString('en-GB');
const windingWord = (p: number) => (p < 10 ? 'tight' : p < 20 ? 'medium' : p < 30 ? 'open' : 'very open');
const sizeWord = (r: number) => (r < 8000 ? 'dwarf' : r < 30000 ? 'small' : r < 70000 ? 'like the Milky Way' : r < 150000 ? 'large' : 'giant');

/** One setting: its name and value, a track with a word at each end, and a line under it. */
function Dial({ id, name, value, min, max, step = 1, at, from, left, right, line, locked, onChange }: {
  id: string; name: string; value: string; min: number; max: number; step?: number; at: number; from?: (pos: number) => number;
  left: string; right: string; line?: string; locked?: string; onChange: (v: number) => void;
}) {
  return (
    <div className={`gs-dial ${locked ? 'locked' : ''}`} data-testid={`gs-dial-${id}`} title={locked}>
      <div className="gs-dial-name"><b>{name}</b> · <span data-testid={`gs-value-${id}`}>{value}</span>{locked && <span className="gs-lock" aria-label="fixed">🔒</span>}</div>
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
    if (!d) return { g: fresh, base: fresh, name: space?.name ?? s.studioName ?? '', undo: emptyUndo<GalaxyDesign>(), step: 'shape' as StepId, resumed: null as null | { count: number; meanwhile: string[] } };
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
  const change = (key: string, patch: Partial<GalaxySettings>, rename?: string) => {
    const next = { ...g, ...patch };
    if (next.systems < least) next.systems = least;
    setUndo((u) => record(u, key, { g, name }, { g: next, name: rename ?? name }, designLabel, Date.now()));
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
    const st = STEP_OF[r.entry.key];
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
  useStudioKeys({ undo: () => store.undo(), redo: () => store.redo(), escape: () => { if (whole) { setWhole(false); return true; } return false; }, close });
  const finishLine = kept ? applyLine(held, kept, g, meanR, moves) + (renamed && !differs.length ? ` Renamed "${name.trim()}".` : '')
    : `Makes a new galaxy map${name.trim() ? `, "${name.trim()}"` : ''}, with ${num(g.systems)} star systems to give to countries and factions (one step: Undo takes it back).`;
  const set = (key: string) => (patch: Partial<GalaxySettings>) => change(key, patch);

  return (
    <div className={`gs ${whole ? 'whole' : ''}`} role="dialog" aria-label="Galaxy Studio" data-testid="galaxy-studio">
      <header className="gs-head">
        <h2>Galaxy Studio</h2>
        <span className="beta" title={GALAXY_BETA} data-testid="gs-beta">Beta <span className="beta-q">?</span></span>
        <input className="gs-name" value={name} placeholder="Its name, e.g. The Far Spiral" onChange={(e) => typeName(e.target.value)} onBlur={() => setUndo(sealed)} data-testid="gs-name" aria-label="Name" />
        <span className="gs-head-gap" />
        <BigPictureLabel />
        {/* (D498) The app's own Undo and Redo, where the app's are: at the right of the bar. */}
        <UndoButtons ids={['gs-undo', 'gs-redo']} className="gs-undo" arrows />
        <button className="primary" onClick={finish} disabled={busy || (kept ? changes === 0 : false)} title={kept && changes === 0 ? 'The map already has this galaxy' : finishLine} data-testid="gs-finish">{kept ? 'Apply to this map' : 'Use this galaxy for a new map'}</button>
        <button className="close" onClick={close} aria-label="Close" title="Close the studio" data-testid="gs-close">×</button>
      </header>

      <nav className="gs-left" aria-label="Steps">
        <ol className="gs-steps">
          {STEPS.map((st, i) => <li key={st.id}><button className={step === st.id ? 'on' : ''} onClick={() => setStep(st.id)} data-testid={`gs-step-${st.id}`}><span className="gs-step-no">{i + 1}</span>{st.name}</button></li>)}
        </ol>
        {resumed && <div className="gs-resumed" data-testid="gs-resumed">
          <b>Where you left off</b> ({kept ? (resumed.count ? `${resumed.count === 1 ? 'one change' : `${resumed.count} changes`} not applied` : 'nothing left to apply') : 'not made into a map yet'})
          {resumed.meanwhile.length > 0 && <div className="gs-meanwhile" data-testid="gs-meanwhile">The map changed meanwhile: {resumed.meanwhile.join('; ')}.</div>}
          <div className="gs-resumed-do">
            <button className="link" onClick={startAgain} data-testid="gs-start-again">{kept ? 'Start from the map as it is' : 'Start a new galaxy'}</button>
            <button className="link" onClick={() => setResumed(null)} aria-label="Put this away" title="Put this away" data-testid="gs-resumed-hide">×</button>
          </div>
        </div>}
        <div className="gs-panel" data-testid={`gs-panel-${step}`}>
          {step === 'shape' && <>
            <h4>What shape is it?</h4>
            <div className="gs-dial" data-testid="gs-dial-bar">
              <div className="gs-dial-name"><b>Bar</b> · <span data-testid="gs-value-bar">{g.bar ? 'a bar across the middle' : 'none'}</span></div>
              <div className="gs-choice" role="radiogroup" aria-label="Bar">
                <button className={!g.bar ? 'on' : ''} onClick={() => set('bar')({ bar: false })} data-testid="gs-bar-none">None</button>
                <button className={g.bar ? 'on' : ''} onClick={() => set('bar')({ bar: true })} data-testid="gs-bar-bar">A bar</button>
              </div>
              <div className="gs-dial-line">Two galaxies in three have a bar, the Milky Way among them.</div>
            </div>
            <Dial id="size" name="Size" value={`${num(g.radiusLy * 2)} light-years across · ${sizeWord(g.radiusLy)}`} min={0} max={1000} at={Math.round((Math.log(g.radiusLy / 1000) / Math.log(500)) * 1000)}
              from={(p) => Math.round((1000 * Math.pow(500, p / 1000)) / 500) * 500 || 1000} left="dwarf" right="giant" line="The Milky Way is about 100,000 light-years across." onChange={(v) => set('size')({ radiusLy: Math.max(1000, Math.min(500000, v)) })} />
          </>}
          {step === 'arms' && <>
            <h4>Its arms</h4>
            {fixed && <p className="gs-fixed" data-testid="gs-fixed">🔒 {fixed}</p>}
            <Dial id="arms" name="Arms" value={String(g.arms)} min={1} max={8} at={g.arms} left="one" right="eight" locked={fixed} line="Most spirals have two to four." onChange={(v) => set('arms')({ arms: v })} />
            <Dial id="winding" name="Winding" value={`${Math.round(g.pitch)}° · ${windingWord(g.pitch)}`} min={4} max={40} at={g.pitch} left="tight" right="open" locked={fixed} line="How far the arms open out as they go round." onChange={(v) => set('winding')({ pitch: v })} />
            <div className={`gs-dial ${fixed ? 'locked' : ''}`} data-testid="gs-dial-seed" title={fixed}>
              <div className="gs-dial-name"><b>Pattern number</b> · <span data-testid="gs-value-seed">{g.seed}</span>{fixed && <span className="gs-lock" aria-label="fixed">🔒</span>}</div>
              <div className="gs-seed">
                <input type="number" min={1} value={g.seed} disabled={!!fixed} onChange={(e) => set('seed')({ seed: Math.max(1, Math.round(Number(e.target.value) || 1)) })} data-testid="gs-control-seed" aria-label="Pattern number" />
                <button disabled={!!fixed} onClick={() => set('seed-another')({ seed: newSeed() })} data-testid="gs-seed-another">Another</button>
              </div>
              <div className="gs-dial-line">Where each arm starts and how it wanders: the same number, the same galaxy.</div>
            </div>
          </>}
          {step === 'map' && <>
            <h4>On the map</h4>
            <Dial id="systems" name="Star systems" value={num(g.systems)} min={0} max={5000} step={10} at={g.systems} left="none" right="5,000" line="Along the arms and in the disc, to give to countries and factions and join with lanes; each stands for a region of stars." onChange={(v) => set('systems')({ systems: Math.max(least, v) })} />
            {why && <p className="gs-fixed" data-testid="gs-least">🔒 {why}</p>}
          </>}
        </div>
      </nav>

      <main className="gs-middle">
        <div className="gs-viewbar" role="toolbar" aria-label="Views">
          {VIEWS.map((v) => <button key={v.id} className={view === v.id ? 'on' : ''} title={v.tip} onClick={() => choose(v.id)} data-testid={`gs-view-${v.id}`}>{v.name}</button>)}
          <span className="gs-sep" />
          <button className={whole ? 'on' : ''} onClick={() => setWhole(!whole)} data-testid="gs-whole-screen" title="The picture over the whole window (the header stays)">{whole ? '← Back' : '⛶ Whole screen'}</button>
        </div>
        {vol ? <Picture g={g} camera={camera} onCamera={(c) => { setView(null); setCamera(c); }} radius={model.radiusLy} />
          : <div className="gs-nogl" data-testid="gs-no-3d">
            <p><b>This computer cannot draw galaxies in three dimensions here</b> (its graphics card, or the browser, does not offer it), so the studio cannot show your galaxy.</p>
            {/* (D507, galaxystudio-1) The button only closes the studio: it says so. */}
            <p>On the New map page, “Make one now” makes today's kind of galaxy without it.</p>
            <button className="primary" onClick={close} data-testid="gs-make-now">Back to the New map page</button>
          </div>}
      </main>

      <aside className="gs-right" data-testid="gs-right">
        <h4>What it is</h4>
        <p data-testid="gs-what"><b>Yours: {g.bar ? 'a barred spiral' : 'a spiral'}</b> · common<br />
          <span className="muted" data-testid="gs-what-line">About {num(g.radiusLy * 2)} light-years across · {g.arms} {g.arms === 1 ? 'arm' : 'arms'} · {systemsLine(g.systems, kept?.systems)}</span></p>
        <h4>About this</h4>
        <ol className="gs-about" data-testid="gs-about">
          <li>A spiral with {g.arms} {g.arms === 1 ? 'arm' : 'arms'}, wound {windingWord(g.pitch)} ({Math.round(g.pitch)}°), {g.bar ? 'with a bar of old stars across the middle' : 'without a bar'}.</li>
          <li>Its size: {sizeWord(g.radiusLy)}.</li>
          <li>{num(g.systems)} star systems along the arms and in the disc, to give to countries and factions.</li>
          {fixed && <li>This map's arms, winding and pattern stay as they are for now, so that its realms stay whole.</li>}
          <li>Drag the picture to turn it, the wheel to zoom; the views above it show it from fixed places.</li>
          <li>More settings, starting points, kinds of galaxy and finished pictures come in later steps.</li>
        </ol>
        <h4>{kept ? 'Apply to this map' : 'Use this galaxy'}</h4>
        <p className="gs-finish-line" data-testid="gs-finish-line">{busy ? 'Keeping a picture of it from above, for computers without 3D…' : kept && changes === 0 ? 'The map already has this galaxy: change a setting to apply it.' : finishLine}</p>
        <p className="muted gs-kept-line">Closing keeps your work: it waits here, and on the map, until you use it.</p>
      </aside>
    </div>
  );
}

/**
 * The galaxy in three dimensions, sharpening while it rests: drag to turn, the wheel to zoom. While a dial or the view
 * moves, and until the 3D is cleaner, a quick picture follows at once (D491): without a graphics card the quick picture
 * drawn from the galaxy's maps, on a card the 3D at low detail; then one cross-fade to the 3D.
 */
function Picture({ g, camera, onCamera, radius }: { g: GalaxySettings; camera: Camera; onCamera: (c: Camera) => void; radius: number }) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [state, setState] = useState({ samples: 0, done: false, waiting: false, quick: false, held: false });
  const drag = useRef<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  // A frame at a time: the quick picture at once, then the 3D a sample more each frame while the view rests, until it is
  // as sharp as the map's.
  useEffect(() => {
    const c = canvas.current;
    let vol = galaxyVolume();
    if (!c || !vol || size.w < 2 || size.h < 2) return;
    const dpr = window.devicePixelRatio || 1, W = Math.round(size.w * dpr), H = Math.round(size.h * dpr);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const ctx = c.getContext('2d')!;
    const v = makeSpaceView(camera, size.w, size.h, radius);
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
      <canvas ref={canvas} style={{ width: size.w, height: size.h, cursor: drag.current ? 'grabbing' : 'grab' }} data-testid="gs-canvas"
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; (e.target as Element).setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { const d = drag.current; if (!d) return; onCamera(orbitCamera(camera, e.clientX - d.x, e.clientY - d.y)); drag.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={() => { drag.current = null; }}
        onWheel={(e) => onCamera({ ...camera, zoom: Math.max(-3, Math.min(8, camera.zoom - Math.sign(e.deltaY) * 0.25)) })} />
      {!state.done && !state.quick && state.waiting && <div className="gs-progress" data-testid="gs-progress"><i style={{ width: `${Math.min(100, (state.samples / max) * 100)}%` }} /></div>}
      <div className="gs-status" data-testid="gs-status" data-done={state.done ? '1' : '0'} data-quick={state.quick ? '1' : '0'} data-held={state.held ? '1' : '0'} title={tip}>{word}</div>
      <div className="gs-hint">Drag to turn · wheel to zoom</div>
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
  const j = [...running].reverse().find((x) => (x.kind === 'render' || x.kind === 'poster') && x.hold);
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
