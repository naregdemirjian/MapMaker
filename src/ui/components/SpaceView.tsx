// The view of a space map (Stage 11, D110): the stars in three dimensions. Dragging turns the view
// around what it looks at (Shift or the right button moves that point; the middle button, D231, carries the camera
// forward and back), the wheel zooms, a click
// chooses a star. In presentation mode it shows the shot's frame, its texts and its look, and
// framing it sets the shot's still camera, as on other maps.
import { MAP_DRAG_TYPE, linkDropped } from '../own-maps.ts';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLiveMap, store, type MenuItem } from '../store.ts';
import { controlsKey } from '../keys.ts';
import * as cmd from '../../domain/commands.ts';
import { makeSpaceView, orbitCamera, panSpaceCamera, dollySpaceCamera, turnChart, homeCamera, cameraToBody, placeOf, widerSpace, type SpaceView as View3 } from '../../space/space-view.ts';
import { SpaceRenderer, type DrawnStar } from '../../space/space-renderer.ts';
import { spaceScene, spaceReach } from '../../space/scene.ts';
import { rowPivot, turnRow } from '../../space/solar-row.ts';
import { currentFace, firstSight, galaxyImageNow, onGalaxyPictures } from '../../space/galaxy-pictures.ts';
import type { GalaxySettings } from '../../space/galaxy.ts';
import { galaxyVolume, whenCardBack } from '../../space/galaxy-volume.ts';
import { appearanceOf, currentRender, galaxyShapeKey } from '../../space/galaxy-look.ts';
import { draws6, galaxyLens, renderLens } from '../../space/galaxy6-view-on.ts';
import { designOf } from '../../space/galaxy-map-designs.ts';
import { ringsOf, type MapLane } from '../../space/galaxy-map-draw.ts';
import { wantMapLayers } from '../../space/galaxy-map-source.ts';
import { drawsMaps, GalaxyMapView, moreOf } from '../../space/galaxy-map-view.ts';
import { GalaxyMapBorders } from './GalaxyMapBorders.tsx';
import { GalaxyMapLook } from './GalaxyMapLook.tsx';
import { GalaxyMapDesigns } from './GalaxyMapDesigns.tsx';
import { GroundOver } from './GalaxyMapGround.tsx';
import { GalaxyMapSectors } from './GalaxyMapSectors.tsx';
import * as byHand from '../ground-hand.ts';
import { pictureView, panPicture, zoomPicture, turnPicture, pictureCamera, isPictureCamera, pictureFit, toPicture } from '../../space/galaxy-picture-view.ts';
import { faceLater } from '../studio-drafts.ts';
import { galaxyRenderJob, onGalaxyRender, renderGalaxy, RENDER_SIZES, RENDER_QUALITIES, RENDER_MOST, renderPace, renderUnits } from '../galaxy-render-job.ts';
import { JobStops } from './Jobs.tsx';
import { jobFor, guessSeconds, timeWords, leftWords, secondsLeft, useJobs } from '../jobs.ts';
import { imageNow } from '../../render-engine/assets.ts';
import '../galaxy-workers.ts';
import { primaryOf as starPrimary, systemOf as starSystem, findStars, starKind, solarKind, type Star, type StarCatalogue } from '../../space/catalogue.ts';
import { fmt } from '../inputs.tsx';
import { spaceSettingsOf } from '../../world-model/world-settings.ts';
import { cameraAt, timeAt, moveOverlay, withStillCamera, screenSecondsSince } from '../../presentation/sequence.ts';
import { drawShotOverlays, lookStyles } from '../../presentation/export-driver.ts';
import { finishLook } from '../../presentation/looks.ts';
import { currentShot, frameRect } from './MapView.tsx';
import { PreviewExtras } from './Presentation.tsx';
import { placementMode } from './Characters.tsx';
import { giveSystems } from './SystemStandings.tsx';
import { holdingsAt, lanesFor, warsAmong } from '../../space/realms.ts';
import { standsAt } from '../../space/system-standing.ts';
import { DEFAULT_SKY } from '../../space/sky-look.ts';
import { OwnBar, ownMenuItems } from './OwnSystem.tsx';
import { dragWay, draggedAlong, draggedOut, type BodyDrag, type DragWay } from '../own-drag.ts';
import { changeOwnBody, centreName } from '../../domain/own-system.ts';
import { periodDays, timeWords as orbitTime, type OwnOrbit } from '../../space/own-system.ts';
import { AU_KM } from '../../space/solar.ts';
import { openMenu } from './ContextMenu.tsx';
import { QuietMenu, QuietViews, mapCalm } from './QuietMenu.tsx';
import { useMapBox, useSides } from '../plan/turn.ts';
import { asksMenu, cursorNow, handDown, handLeaves, handMenu, handMove, handStops, handUp, planFrame } from '../plan/map-hand.ts';
import { shotPicture, spacePicture } from '../plan/picture.ts';
import { PlanOnMap } from '../plan/PlanOnMap.tsx';
import { PlanGuide } from '../plan/PlanGuide.tsx';
import type { OverlayRect } from '../../presentation/sequence.ts';
import type { Camera } from '../../render-engine/camera.ts';
import { Icon } from './Icon.tsx';

let shown: { view: View3; frame: { x: number; y: number; w: number; h: number }; stars: DrawnStar[]; names: string[]; arms: string[]; volume: { samples: number; done: boolean; ready: boolean } | null; picture: boolean } | null = null;
let overlayRects: OverlayRect[] = [];
/** Where the stars were last drawn (page-independent: canvas pixels of the frame), for tests. */
export function shownSpace() { return shown; }
/** (space-39, D542) Brings the view of the space map open close to one of its bodies (as its right-click menu does). */
let bringTo: ((id: number) => void) | null = null;
export function bringSpaceViewTo(id: number): void { bringTo?.(id); }

/** (space-38, D572) Beside a planet or moon being dragged: where it will go round, or that it is placed for the date viewed. */
function BodyDragNote({ sys, draft, time, frame }: { sys: import('../../space/own-system.ts').OwnSystem; draft: { id: number; orbit: OwnOrbit; way: DragWay; x: number; y: number }; time: import('../../core-time/index.ts').Instant; frame: { x: number; y: number } }) {
  const was = sys.bodies.find((b) => b.id === draft.id);
  if (!was) return null;
  const b = { ...was, orbit: draft.orbit }, from = centreName(sys, b);
  const words = draft.way === 'along' ? `${b.name}: here on ${fmt(time)}`
    : `${b.name}: ${b.kind === 'moon' ? `${Math.round(b.orbit.au * AU_KM).toLocaleString('en-GB')} km` : `${Number(b.orbit.au.toPrecision(3))} au`} from ${from}; once round in ${orbitTime(periodDays(sys, b))}`;
  return <div className="own-drag-note" style={{ left: frame.x + draft.x + 14, top: frame.y + draft.y + 14 }} data-testid="own-drag-note">{words} · Esc: not now</div>;
}

/** What a solar system of the user's own holds, in words: "1 star, 3 planets, 2 moons". */
function countWords(stars: Array<{ kind?: string }>): string {
  const n = (k: string) => stars.filter((s) => s.kind === k).length, say = (c: number, one: string) => (c ? [`${c} ${one}${c === 1 ? '' : 's'}`] : []);
  return [...say(n('star'), 'star'), ...say(n('planet'), 'planet'), ...say(n('moon'), 'moon')].join(', ');
}

/** What a galaxy map shows (D116), for the note on the map. */
const GRID_SAYS = { rings: (size: string) => `sectors in rings of ${size}`, squares: (size: string) => `sectors of ${size}`, hexes: (size: string) => `sectors ${size} wide` };
const firstUp = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
function galaxyNote(g: NonNullable<ReturnType<typeof spaceSettingsOf>>['galaxy'] & object, cat: { stars: Array<{ minor?: boolean }> }, lines: string): string {
  const systems = cat.stars.filter((s) => s.minor).length;
  return `${g.kind === 'milkyway' ? 'The Milky Way' : 'A galaxy of your own'} · ${systems.toLocaleString('en-GB')} star systems${g.kind === 'milkyway' ? ` and ${cat.stars.length - systems} places` : ''} · ${lines}`;
}

export function SpaceView() {
  const s = useLiveMap();
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderer = useRef(new SpaceRenderer());
  // (D3041) What draws a galaxy seen as its 2D map.
  const mapView = useRef(new GalaxyMapView());
  // (D666) The size of the map's box, and what it shows beyond the frame Work gives it (in Plan), as on every map.
  const size = useMapBox(wrapRef, 800, 600), plan = useSides().on;
  const [, force] = useState(0);
  // ((D671) `plan`, `press`: in Plan, the hand that writes and draws, and the right button pressed on a shot's picture.)
  const drag = useRef<{ kind: 'none' } | { kind: 'plan' } | { kind: 'hand' } | { kind: 'press'; at: [number, number] } | { kind: 'orbit' | 'pan' | 'dolly' | 'slide' | 'turn'; x: number; y: number; moved: number; start: Camera; menu?: boolean } | { kind: 'overlay'; id: string; x: number; y: number; from: { x: number; y: number } } | { kind: 'box'; x: number; y: number; cx: number; cy: number }
    | { kind: 'body'; x: number; y: number; moved: number; from: BodyDrag; view: View3; way: DragWay | null; orbit: OwnOrbit | null }>({ kind: 'none' });
  // (space-38, D572) A planet or moon being dragged: the orbit it would have, shown at once and kept when let go; the
  // map's reach as it was when the drag began, and where the pointer is, for the note beside it.
  const [bodyDraft, setBodyDraft] = useState<{ id: number; orbit: OwnOrbit; R: number; way: DragWay; x: number; y: number } | null>(null);
  useEffect(() => {
    if (!bodyDraft) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); drag.current = { kind: 'none' }; setBodyDraft(null); } };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [!!bodyDraft]);
  const wheelTimer = useRef(0);
  // (A galaxy's picture, D193: drawn again when its draft or its bake is ready.)
  useEffect(() => onGalaxyPictures(() => force((n) => n + 1)), []);
  // (A galaxy being rendered, D434: drawn again as it fills in.)
  useEffect(() => onGalaxyRender(() => force((n) => n + 1)), []);
  // (After a card reset, the galaxy's 3D made ready again: drawn again at once, D900.)
  useEffect(() => whenCardBack(() => force((n) => n + 1)), []);
  // (The galaxy in three dimensions takes a sample more each frame while the view rests, until it has enough.)
  const frameAsked = useRef(0), laterAsked = useRef(0);
  useEffect(() => () => window.clearTimeout(laterAsked.current), []);
  // (D3029) How far the map's galaxy is, once its making has taken a second (null: it is there, or as good as at once).
  const comingFrom = useRef(0), [coming, setComing] = useState<number | null>(null);
  const [renderPanel, setRenderPanel] = useState(false);
  // (D551, views-49) The View button's Picture, with no picture yet: the Render… choices open.
  const renderAsk = s.galaxyRenderAsk;
  useEffect(() => { if (renderAsk) setRenderPanel(true); }, [renderAsk]);
  // (space-110) Map › Render… opens the render's panel.
  useEffect(() => { const f = () => setRenderPanel(true); window.addEventListener('mapmaker:render-panel', f); return () => window.removeEventListener('mapmaker:render-panel', f); }, []);
  const space = s.world?.get('map_space', s.spaceId) ?? null;
  // (D498) Its settings as seen: while working, with the view chosen on this computer (Orbits or Side by side, 3D or
  // Chart: no part of the map, no step of Undo); in Presentation the map's own, which is what its shots show.
  const seen = s.seenSpace(space);
  // ((space-38) While a body is dragged, the system as it would be.)
  const settings = bodyDraft && seen?.own ? { ...seen, own: { ...seen.own, bodies: seen.own.bodies.map((b) => (b.id === bodyDraft.id ? { ...b, orbit: bodyDraft.orbit } : b)) } } : seen;
  // (The scene depends on the moment shown: the planets move; it is worked out below, once the time is known.)
  const shot = s.mode === 'present' ? currentShot() : null;
  const presentation = !!shot;
  // (D495) How calm the map is on this page: the picture alone behind one faint ☰ (the Timeline; History, Looks, and
  // Presentation with no shot chosen), the buttons that remake it in Map Studio alone. In Map Studio too, the ways to
  // see it (find, the scale, side by side, chart, look) wait behind the ☰.
  const calm = mapCalm(s.pageNow(), true);
  const quiet = !presentation && calm.quiet, lookOnly = !presentation && calm.lookOnly;
  // (D548, views-26) Presentation's preview with no shot chosen is as clean as the Earth's: no buttons of Map Studio.
  const bare = presentation || s.mode === 'present';
  // (`own`: Work's own frame, which the camera is of; `frame`: what is drawn on. In a shot they are the same.)
  const { left, top, right, bottom } = size.room, own = { x: left, y: top, w: Math.max(50, size.w - left - right), h: Math.max(50, size.h - top - bottom) };
  const frame = shot ? frameRect(shot, own.w, own.h) : { x: 0, y: 0, w: size.w, h: size.h };
  if (shot) { frame.x += left; frame.y += top; Object.assign(own, frame); }
  const stored: Camera = shot ? (s.presentCamera ?? cameraAt(shot, s.shotFrame)) : s.camera;
  const time = shot ? timeAt(shot, s.shotFrame) : s.time;
  const scene = spaceScene(settings, time, () => force((n) => n + 1), bodyDraft?.R);
  const cat = scene.cat;
  // How the map looks (D130), seen as a flat chart or not (D131).
  const look = settings?.look;
  // A galaxy map (D434): its render, shown flat when the map is set to be seen so (a shot: when its camera is the
  // picture's); else the galaxy in three dimensions. A render being made is shown as it fills in.
  const galaxy = settings?.catalogue === 'galaxy' ? settings.galaxy : undefined;
  // (D3029) A new galaxy without a picture from above of its own (what a computer without 3D graphics shows, and a globe far off) gets one once it is finished here.
  const faceless = galaxy && draws6(galaxy) && !currentFace(galaxy) ? galaxyShapeKey(galaxy) : '';
  useEffect(() => { if (faceless) void faceLater(s.spaceId, () => !!shown?.volume?.done); }, [s.spaceId, faceless]);
  const render = currentRender(galaxy);
  const job = galaxyRenderJob();
  // (D911) A render held by its Stop holds nothing: the map is seen as before, with its Resume.
  const rendering = !!job && job.spaceId === space?.id && !shot && !job.paused;
  const renderHeld = !!job && job.spaceId === space?.id && !shot && job.paused;
  const picture = render && (shot ? isPictureCamera(stored) : !!s.galaxyPicture()) ? render : null;
  // (D3041) The 2D map, in the design kept with the map's look: flat, and drawn in place of the 3D.
  const design = galaxy && !shot && !rendering && s.galaxyMap() ? designOf(look?.galaxyMap?.design) : null;
  // (D3060) What a person draws on it by hand (ground-hand.ts): not in Plan, whose hand draws there, nor on the Timeline's small one.
  const hands = !!design && !!cat && !plan && !presentation && !lookOnly;
  // (Side by side, D133: always flat.)
  const chart = !picture && (!!look?.chart || !!scene.row || !!design);
  // (The working view in three dimensions is always level, D215: a turn given to the chart is kept for the chart, not
  // carried into the stars seen in three dimensions. A shot's own Rotation still turns its picture. A picture's
  // camera on a map without its render: the start.)
  const flatHere = !picture && isPictureCamera(stored) && settings?.catalogue === 'galaxy';
  // (Side by side, D5000: as far as shows the whole row in this window, however it is turned.)
  const reach = (turn: number) => spaceReach(scene, own.w, own.h, turn);
  const camera: Camera = flatHere ? store.spaceHome() : !shot && !chart && !picture && stored.rotation ? { ...stored, rotation: 0 } : stored;
  const drawn = rendering && job ? pictureView({ file: '', width: job.width, height: job.height, camera: { lon: s.camera.lon, lat: s.camera.lat, zoom: s.camera.zoom, rotation: 0, target: s.camera.target as [number, number, number] | undefined }, shape: '', appearance: appearanceOf(null), exposure: 1, samples: 0, lens: galaxyLens(galaxy), at: '' }, pictureCamera(), own.w, own.h, scene.radius)
    : picture ? pictureView(picture, stored, own.w, own.h, scene.radius) : makeSpaceView(camera, own.w, own.h, reach(camera.rotation), chart, galaxyLens(scene.galaxy));
  const view = shot ? drawn : widerSpace(drawn, { left, top, right: size.w - own.w - left, bottom: size.h - own.h - top });
  // (D671) In Plan the map, or the shot's picture, is written and drawn on (not the Timeline's small one, nor a render being made).
  const planDraws = plan && !lookOnly && !rendering;
  const planPic = shot ? shotPicture(frame, s.shotId!)
    : spacePicture(view, JSON.stringify([s.spaceId, picture?.file, picture ? stored : camera, chart, size.w, size.h, left, top, scene.radius]), nearBody, settings?.catalogue === 'solar' || settings?.catalogue === 'galaxy' ? 1.6 * scene.radius : null);
  /** The place of the star or body drawn beside a point (none in a galaxy, whose disc says where a place is). */
  function nearBody(x: number, y: number): [number, number, number] | null {
    let best: DrawnStar | null = null, near = 100;
    if (!galaxy) for (const st of renderer.current.lastStars) { const d = Math.hypot(st.x - x, st.y - y); if (d < near) { near = d; best = st; } }
    const st = best && cat?.byId.get(best.id);
    return st ? placeOf(st) : null;
  }
  const volumeOk = !!galaxy && !picture && (!design || !!design.own) && !!galaxyVolume();
  // (D3041) While the 2D map is seen, what of its galaxy it is drawn from is made, and drawn as it comes.
  const mapOf = design && galaxy ? `${galaxyShapeKey(galaxy)}|${design.own && volumeOk ? 'own' : ''}` : '';
  useEffect(() => {
    if (!mapOf || !galaxy) return; const draw = () => force((n) => n + 1), card = drawsMaps(draw), layers = wantMapLayers(galaxy, scene.radius, draw, mapOf.endsWith('own'));
    return () => { card(); layers(); };
  }, [mapOf]);
  // (D909) A poster of a galaxy, or another map's render, being made: this map's 3D view waits for it (the card is the
  // final picture's), its latest picture held; said at the foot of the map.
  const jobsNow = useJobs();
  const finalElsewhere = !!galaxy && !rendering && (!design || !!design.own) && !!galaxyVolume()?.finalBusy ? (jobsNow.running.some((j) => j.kind === 'poster') ? 'A poster is being drawn' : 'A render is being made') : null;
  // Realms and lanes at the moment shown (in a shot, a star newly held grows into its realm).
  // (In a shot, history as the shot's timeline has it, D150.)
  const eng = s.engine && shot ? s.engineFor(shot.branch) : s.engine;
  const holdings = space && eng ? holdingsAt(s.world!, eng, space.id, time, shot ? (t0) => screenSecondsSince(shot, s.shotFrame, t0) : undefined) : undefined;
  const lanes = space && eng ? lanesFor(s.world!, eng, space.id, time) : undefined;
  // (D3041: the 2D map draws nobody's in its design's own colour)
  const mapLanes: MapLane[] = design && space && eng ? eng.lanesAt(space.id, time).map((l) => ({ a: l.a, b: l.b, colour: (l.entity && s.world!.get('entity', l.entity)?.color) || null, progress: l.progress })) : [];
  // (D3054: what the 2D map tells beside "held", and between two powers; in 3D a system is its holder's)
  const stands = design && space && eng && holdings ? standsAt(s.world!, eng, space.id, time, holdings) : null;
  const wars = s.world && eng ? warsAmong(s.world, eng, time) : undefined;
  // The Lanes tool: the first star clicked, waiting for the second.
  const [laneFrom, setLaneFrom] = useState<number | null>(null);
  // (input-23, D497) Escape drops the first star of a lane being drawn, as it gives up any half-made thing. (Before,
  // only a click on empty space did.) The key is used: what is chosen stays until Escape is pressed again.
  useEffect(() => {
    if (laneFrom === null) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !controlsKey(e)) { e.preventDefault(); setLaneFrom(null); } };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [laneFrom]);

  useLayoutEffect(() => {
    const c = canvasRef.current; window.clearTimeout(laterAsked.current);
    // (Paused while the Galaxy Studio is open over it: the graphics card draws one galaxy at a time, D489.)
    if (!c || !s.world || s.dialog === 'galaxy-studio') return;
    // (D3031) A galaxy that moves is drawn once for every frame of the screen: with the pointer's step, or without one in the frame itself; not a second time after it.
    const soon = (): void => { frameAsked.current ||= requestAnimationFrame(() => { frameAsked.current = 0; const vol = volumeOk ? galaxyVolume() : null; if (vol?.early6) soon(); else if (vol?.lively6) flushSync(() => force((n) => n + 1)); else force((n) => n + 1); }); };
    if (volumeOk && galaxyVolume()?.early6) { soon(); return; }
    const dpr = (window.devicePixelRatio || 1) * s.viewSettings.resolution;
    const W = Math.round(size.w * dpr), H = Math.round(size.h * dpr);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const ctx = c.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b1017';
    ctx.fillRect(0, 0, W, H);
    ctx.setTransform(dpr, 0, 0, dpr, frame.x * dpr, frame.y * dpr);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, frame.w, frame.h); ctx.clip();
    // (D3041) The 2D map: its own drawing, the galaxy itself beneath it where its design shows it as it looks.
    const map = design && galaxy && cat ? mapView.current : null;
    const mapFrame = map && map.draw(ctx, view, {
      galaxy: galaxy!, cat: cat!, reach: scene.realmReach ?? scene.radius / 50, more: moreOf(look, stands, scene.radius), when: lookOnly ? undefined : time.day + time.ms / 864e5, design: design!, looks: look?.galaxyMap?.look, all: s.tool === 'systems' || s.tool === 'lanes', selected: laneFrom ?? (s.selection?.kind === 'star' ? s.selection.id : null), few: lookOnly, free: bare || quiet ? undefined : { left: 32, right: 116 },
      content: { radius: scene.radius, stars: cat!.stars, arms: scene.armNames ?? [], holdings: stands?.holdings ?? new Map(), stands: stands?.stands, named: stands?.named, hand: stands?.hand, sectors: look?.galaxyMap?.sectors, lanes: mapLanes, title: space?.name ?? '', date: fmt(time) },
    }, volumeOk ? { sky: (look ?? DEFAULT_SKY).background, draw: () => { renderer.current.render(ctx, view, null, { grid: false, dropLines: false, transparent: false, live: true, names: 'none', look, volume: { galaxy: galaxy!, look: appearanceOf(galaxy!.appearance), first: () => firstSight(galaxy!) } }); return !renderer.current.lastVolume?.done; } } : undefined);
    if (map) { const r = renderer.current; r.lastStars = map.painter.lastStars; r.lastNames = map.painter.lastNames; r.lastArms = []; if (!volumeOk) r.lastVolume = null; }
    else renderer.current.render(ctx, view, cat, {
      transparent: !!shot?.transparent, grid: !scene.row && (shot ? shot.graticule : true), dropLines: scene.dropLines !== false, row: scene.row, live: true,
      names: shot && !shot.labels ? 'none' : lookOnly ? 'few' : 'auto', selected: shot ? null : laneFrom ?? (s.selection?.kind === 'star' ? s.selection.id : null), holdings, lanes,
      rings: scene.rings, axisLabel: scene.axisLabel, orbits: scene.orbits, realmReach: scene.realmReach, armNames: scene.armNames, planets: scene.planets, atlas: scene.atlas && !shot && (s.tool === 'systems' || s.tool === 'lanes') ? { ...scene.atlas, pick: true } : scene.atlas,
      // (The galaxy: its render, the picture being rendered, in three dimensions, or where the card cannot, flat.)
      photo: rendering ? job!.canvas : picture ? imageNow(picture.file) : undefined,
      volume: galaxy && volumeOk && !rendering ? { galaxy, look: appearanceOf(galaxy.appearance), first: () => firstSight(galaxy) } : undefined,
      picture: scene.galaxy && !picture && !rendering && !volumeOk ? galaxyImageNow(scene.galaxy) : undefined,
      dust: picture || rendering || volumeOk ? undefined : scene.dust,
      look, wars, seconds: shot ? s.shotFrame / shot.fps : undefined,
    });
    // (Not yet as smooth as it gets: drawn again next frame.)
    const lv = renderer.current.lastVolume, made = lv?.making ?? mapFrame?.making ?? undefined;
    // (D3029) The galaxy still being made after a second: said at the foot of the map, in steps of five in a hundred.
    if (made === undefined) comingFrom.current = 0; else comingFrom.current ||= performance.now();
    setComing(made === undefined || performance.now() - comingFrom.current < 1000 ? null : 5 * Math.floor(20 * made));
    // ((D3011) `later`: nothing new for so long (ms), while a galaxy at rest is made: the page's own drawing would only slow that.)
    // ((D3030) And then only if there is something new, or the line at the foot is due.)
    const ask = (): void => { const due = coming === null && !!comingFrom.current && performance.now() - comingFrom.current >= 1000, ms = due ? 0 : galaxyVolume()?.waits() ?? 0; if (ms) laterAsked.current = window.setTimeout(ask, ms); else force((n) => n + 1); };
    // (D3056: borders on their way are drawn in every frame of the screen; while the date is played each has its own drawing already)
    if (mapFrame?.later === 0) { if (!s.timePlaying) soon(); }
    else if (lv && !lv.done && lv.later) laterAsked.current = window.setTimeout(ask, lv.later);
    else if (lv && !lv.done) soon();
    else if (mapFrame && mapFrame.later !== null) laterAsked.current = window.setTimeout(() => force((n) => n + 1), mapFrame.later);
    // The box being drawn with the Star systems tool.
    const d = drag.current;
    if (d.kind === 'box') {
      ctx.strokeStyle = '#ffe9a6'; ctx.lineWidth = 1; ctx.setLineDash([5, 4]);
      ctx.strokeRect(Math.min(d.x, d.cx), Math.min(d.y, d.cy), Math.abs(d.cx - d.x), Math.abs(d.cy - d.y));
      ctx.setLineDash([]);
    }
    ctx.restore();
    if (shot) {
      const look = lookStyles(shot);
      if (look?.finish) finishLook(ctx, frame.x * dpr, frame.y * dpr, frame.w * dpr, frame.h * dpr, look.look, (frame.w * dpr) / 1920);
      ctx.setTransform(dpr, 0, 0, dpr, frame.x * dpr, frame.y * dpr);
      const o = s.presentOverlay;
      overlayRects = drawShotOverlays(ctx, frame.w, frame.h, s.world, o ? moveOverlay(shot, o.id, o.dx, o.dy, o.from) : shot, s.shotFrame, time, undefined, s.engineFor(shot.branch), s.pageNow() === 'shots' && !s.playing);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(frame.x - 0.5, frame.y - 0.5, frame.w + 1, frame.h + 1);
    } else overlayRects = [];
    if (hands && map) byHand.seen({ spaceId: s.spaceId, view, dpr, radius: scene.radius, reach: scene.realmReach ?? scene.radius / 50, hand: stands?.hand, sectors: look?.galaxyMap?.sectors, cat: cat!, grounds: map.last, light: !!design!.paper });
    planFrame(planDraws ? { pic: planPic, moves: shot ? 'still' : chart || picture ? undefined : 'turns' } : null, canvasRef);
    shown = { view, frame, stars: renderer.current.lastStars, names: renderer.current.lastNames, arms: renderer.current.lastArms, volume: renderer.current.lastVolume, picture: !!picture };
  });

  /** Where a place of the picture is in the camera's own frame. */
  const inOwn = (p: [number, number]): [number, number] => (shot ? p : [p[0] - left, p[1] - top]);
  const local = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = canvasRef.current!.getBoundingClientRect();
    return [e.clientX - r.left - frame.x, e.clientY - r.top - frame.y];
  };
  /** (D671) ... and where the plan's hand is: on the whole box, a shot's picture lying in it. */
  const onPlan = (e: { clientX: number; clientY: number }): [number, number] => { const p = local(e); return [p[0] + frame.x, p[1] + frame.y]; };
  useEffect(() => () => planFrame(null, canvasRef), []);
  const commitShotCamera = () => {
    const sh = currentShot(), cam = store.presentCamera, id = store.shotId;
    if (!sh || !cam || !id) return;
    store.execute((w) => cmd.updateSequence(w, id, { settings: withStillCamera(sh, cam) }));
    store.set({ presentCamera: null });
  };
  const setCamera = (next: Camera) => {
    if (shot) store.setLive({ presentCamera: next });
    // (A level view moved in three dimensions keeps the chart's own turn for when the chart is shown again.)
    else store.setCamera(!chart && camera !== stored ? { ...next, rotation: stored.rotation } : next);
  };

  /** The camera brought round a point (on a galaxy's render: the picture moved to have it in the middle). */
  const centredOn = (st: Star, closer = false): Camera => {
    const p = placeOf(st);
    if (picture) {
      const q = makeSpaceView({ ...picture.camera, projection: 'equirectangular' }, picture.width, picture.height, scene.radius, false, renderLens(picture)).project(p);
      if (!q) return stored;
      return { ...stored, zoom: closer ? Math.max(stored.zoom, 2) : stored.zoom, target: [Math.min(1, Math.max(0, q[0] / picture.width)), Math.min(1, Math.max(0, q[1] / picture.height)), 0] };
    }
    return closer ? cameraToBody(stored, st) : { ...camera, target: p };
  };
  bringTo = (id: number) => { const st = cat?.byId.get(id); if (st) setCamera(centredOn(st, true)); };
  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = local(e);
    if (plan) {
      // (D666, D671) In Plan the left button writes and draws; the right one does as the left one in Work, turned round in
      // three dimensions and moved along when flat (with Shift the other of the two), and asks for the menu if it did not
      // move; the middle one goes forward and back. A shot's picture stays as it is.
      const menu = asksMenu(e), other = e.shiftKey;
      if (e.button === 1) e.preventDefault();
      if (planDraws && e.button === 0 && !menu) { drag.current = { kind: 'plan' }; handDown(onPlan(e)); }
      else if (shot) drag.current = menu ? { kind: 'press', at: onPlan(e) } : { kind: 'none' };
      else if (!rendering) drag.current = { kind: picture ? (other ? 'turn' : 'slide') : chart ? (other ? 'orbit' : 'pan') : e.button === 1 ? 'dolly' : other ? 'pan' : 'orbit', x: p[0], y: p[1], moved: 0, start: picture ? stored : camera, menu };
      return;
    }
    if (presentation && e.button === 0) {
      const hit = [...overlayRects].reverse().find((r) => p[0] >= r.x && p[0] <= r.x + r.w && p[1] >= r.y && p[1] <= r.y + r.h);
      if (hit) { drag.current = { kind: 'overlay', id: hit.id, x: p[0], y: p[1], from: { x: hit.x / frame.w, y: hit.y / frame.h } }; return; }
    }
    // The Star systems tool: Ctrl and a drag draws a box around the stars to give.
    // ((D495) Not on the Timeline's small map: there clicks and drags only move and zoom, whatever tool is in hand.)
    if (!presentation && !lookOnly && e.button === 0 && store.tool === 'systems' && (e.ctrlKey || e.metaKey)) { drag.current = { kind: 'box', x: p[0], y: p[1], cx: p[0], cy: p[1] }; return; }
    // (space-38, D572) In Map Studio, a planet or a moon of one's own system taken with the pointer: dragged along its
    // orbit it starts elsewhere on it, dragged out or in it goes round farther or nearer. (A click still chooses it.)
    const body = draggableAt(p);
    if (body !== null && seen?.own && e.button === 0 && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
      drag.current = { kind: 'body', x: p[0], y: p[1], moved: 0, from: { sys: seen.own, id: body, t: time, scale: seen.scale ?? 'compressed', R: scene.radius }, view, way: null, orbit: null };
      return;
    }
    // (On a chart, D131, a drag moves the chart and a right-drag turns it; in three dimensions, a drag turns the view
    // round, a drag with the right button (or Shift, D215) moves it sideways, and a drag with the middle button
    // (D231) moves the camera forward, up, or back, down, through the stars.)
    // ((D3060) With a tool of the hand's in hand, the right and the middle button, Shift and Space move the 2D map, as on the maps of countries.)
    const drawn = hands ? byHand.pressed(e, p) : null, other = (e.button === 2 || e.shiftKey) && drawn !== 'move';
    if (e.button === 1) e.preventDefault();
    if (drawn === 'ours') { drag.current = { kind: 'hand' }; return; }
    if (rendering) return;
    // (A galaxy's render, D434: a drag moves the picture and a right-drag turns it, as on a flat map.)
    if (picture) { drag.current = { kind: other ? 'turn' : 'slide', x: p[0], y: p[1], moved: 0, start: stored }; return; }
    drag.current = { kind: chart ? (other ? 'orbit' : 'pan') : e.button === 1 ? 'dolly' : other ? 'pan' : 'orbit', x: p[0], y: p[1], moved: 0, start: camera };
  }
  /** (space-38) The planet or moon of one's own system under the pointer that can be dragged there (Map Studio only). */
  function draggableAt(p: [number, number]): number | null {
    if (plan || presentation || lookOnly || !scene.own || !space || !seen?.own || store.pageNow() !== 'map' || rendering) return null;
    const hit = renderer.current.starAt(p[0], p[1]), b = hit === null ? undefined : seen.own.bodies.find((x) => x.id === hit);
    return b && b.kind !== 'star' && b.orbit.au > 0 ? b.id : null;
  }
  /** The primary star of a star's system (a companion sits where its primary is: a click means the system). */
  const primaryOf = (id: number) => (cat ? starPrimary(cat, id) : id);
  /** Every star of a star's system. */
  const systemOf = (id: number) => (cat ? starSystem(cat, id) : [id]);
  /**
   * Star systems given to the country or faction chosen (or to nobody), from the date viewed or in the
   * event being recorded (D111): every star of each system.
   */
  const giveStars = (ids: number[]) => {
    if (!ids.length || !space) return;
    const primaries = [...new Set(ids.map(primaryOf))];
    const all = [...new Set(primaries.flatMap(systemOf))];
    const label = primaries.length === 1 ? cat?.byId.get(primaries[0])?.name ?? 'a star' : `${primaries.length} star systems`;
    giveSystems(space.id, all, store.paintValue ?? '', label);
  };
  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const d = drag.current, p = local(e);
    if (planDraws && (d.kind === 'plan' || d.kind === 'none')) { handMove(onPlan(e)); e.currentTarget.style.cursor = cursorNow(); }
    if (d.kind === 'overlay') { store.setLive({ presentOverlay: { id: d.id, dx: (p[0] - d.x) / frame.w, dy: (p[1] - d.y) / frame.h, from: d.from } }); return; }
    if (d.kind === 'box') { d.cx = p[0]; d.cy = p[1]; force((n) => n + 1); return; }
    if (d.kind === 'body') {
      d.moved = Math.max(d.moved, Math.hypot(p[0] - d.x, p[1] - d.y));
      if (d.moved < 4) return;
      const project = (q: [number, number, number]) => d.view.project(q);
      d.way ??= dragWay(d.from, [d.x, d.y], p, project);
      const orbit = d.way === 'along' ? draggedAlong(d.from, p, project) : draggedOut(d.from, p, project);
      if (orbit) { d.orbit = orbit; setBodyDraft({ id: d.from.id, orbit, R: d.from.R, way: d.way, x: p[0], y: p[1] }); }
      return;
    }
    // (D3060) What is drawn follows the pointer through every place it passed, on a canvas of its own: the map itself is not drawn again.
    if (hands) { const cursor = byHand.moved((e.nativeEvent.getCoalescedEvents?.() ?? []).map(local).concat([p]), d.kind !== 'none'); e.currentTarget.style.cursor = cursor ?? 'grab'; if (d.kind === 'hand') return; }
    // ((space-38) The pointer says what can be dragged.)
    if (d.kind === 'none' && scene.own && !plan) e.currentTarget.style.cursor = draggableAt(p) !== null ? 'move' : 'grab';
    if (d.kind !== 'orbit' && d.kind !== 'pan' && d.kind !== 'dolly' && d.kind !== 'slide' && d.kind !== 'turn') return;
    const dx = p[0] - d.x, dy = p[1] - d.y;
    d.moved = Math.max(d.moved, Math.hypot(dx, dy));
    if (d.moved < 3) return;
    if (d.kind === 'slide' || d.kind === 'turn') {
      if (picture) setCamera(d.kind === 'slide' ? panPicture(d.start, picture, own.w, own.h, dx, dy) : turnPicture(d.start, own.w, own.h, ...inOwn([d.x, d.y]), ...inOwn(p)));
      return;
    }
    const start = makeSpaceView(d.start, own.w, own.h, reach(d.start.rotation), chart, galaxyLens(scene.galaxy));
    if (d.kind === 'orbit' && scene.row && cat) { setCamera(turnRow(d.start, start, rowPivot(start, cat, scene.orbits ?? []), reach, ...inOwn([d.x, d.y]), ...inOwn(p))); return; }
    setCamera(d.kind === 'dolly' ? dollySpaceCamera(d.start, start, dy) : d.kind === 'orbit' ? (chart ? turnChart(d.start, start, ...inOwn([d.x, d.y]), ...inOwn(p)) : orbitCamera(d.start, dx, dy)) : panSpaceCamera(d.start, start, dx, dy));
  }
  function onPointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    const d = drag.current, p = local(e);
    drag.current = { kind: 'none' };
    if (plan) {
      const q = onPlan(e);
      if (d.kind === 'plan') { handUp(q); e.currentTarget.style.cursor = cursorNow(); }
      else if (planDraws && (d.kind === 'press' ? Math.hypot(q[0] - d.at[0], q[1] - d.at[1]) < 3 : 'menu' in d && d.menu && d.moved < 3)) handMenu(e, q);
      return;
    }
    if (d.kind === 'overlay') {
      const o = store.presentOverlay, sh = currentShot(), id = store.shotId;
      store.set({ presentOverlay: null });
      if (o && sh && id && (Math.abs(o.dx) > 1e-4 || Math.abs(o.dy) > 1e-4)) store.execute((w) => cmd.updateSequence(w, id, { settings: moveOverlay(sh, o.id, o.dx, o.dy, o.from) }));
      return;
    }
    if (d.kind === 'box') {
      const x0 = Math.min(d.x, p[0]), x1 = Math.max(d.x, p[0]), y0 = Math.min(d.y, p[1]), y1 = Math.max(d.y, p[1]);
      force((n) => n + 1);
      giveStars(renderer.current.lastStars.filter((st) => st.x >= x0 && st.x <= x1 && st.y >= y0 && st.y <= y1).map((st) => st.id));
      return;
    }
    if (d.kind === 'hand') { byHand.letGo(); return; }
    if (d.kind === 'body' && d.moved >= 4) {
      // (space-38, D572) Let go: the orbit kept as one step of Undo; the body chosen. A drag along changes only where it starts.
      setBodyDraft(null);
      const o = d.orbit, id = d.from.id;
      if (o && space) store.execute((w) => changeOwnBody(w, space.id, id, { orbit: d.way === 'along' ? { start: o.start } : o }));
      store.set({ selection: { kind: 'star', id } });
      return;
    }
    if (d.kind !== 'body' && d.kind !== 'orbit' && d.kind !== 'pan' && d.kind !== 'dolly' && d.kind !== 'slide' && d.kind !== 'turn') return;
    if (d.kind !== 'body' && d.moved >= 3) { if (presentation) commitShotCamera(); return; }
    if (d.kind === 'dolly') return;
    if (presentation) return;
    // A click: the star under the pointer is chosen (a click on empty space chooses nothing); with the
    // Star systems tool, it is given.
    const hit = renderer.current.starAt(p[0], p[1]);
    const star = hit === null ? null : primaryOf(hit);
    // (D3060) A corner of a shape or a treaty line; with Select, where no star is, what is drawn by hand there or the power whose ground it is.
    if (hands && e.button === 0 && (star === null || byHand.toolInHand()) && byHand.clicked(p)) return;
    // (D451) A right click on a solar system of the user's own: what can be done with the body there, or added.
    if (e.button === 2 && scene.own && space && !lookOnly) { if (star !== null) store.set({ selection: { kind: 'star', id: star } }); openMenu({ clientX: e.clientX, clientY: e.clientY, preventDefault: () => undefined }, ownMenuItems(space.id, star), star !== null ? cat?.byId.get(star)?.name : space.name); return; }
    // (input-15) A right-click that did not move, on any other map of space: what can be done with the star or body
    // under the pointer, or with the map (not on the Timeline's small map, which only moves and zooms).
    if (e.button === 2 && !lookOnly) {
      const st = star !== null ? cat?.byId.get(star) : undefined;
      store.set({ selection: st ? { kind: 'star', id: st.id } : null });
      const items: MenuItem[] = st ? [
        { label: `Bring the view to ${st.name}`, run: () => setCamera(centredOn(st, true)), testId: 'space-menu-go' },
        { label: 'Its properties', run: () => store.openPanel('properties'), testId: 'space-menu-properties' },
      ] : [
        { label: 'The whole map in view', run: () => store.setCamera(picture ? pictureCamera() : homeCamera(stored, chart, store.spaceHome().zoom)), testId: 'space-menu-home' },
        { label: 'How it looks…', run: () => store.set({ dialog: 'sky-look' }), testId: 'space-menu-look' },
      ];
      openMenu({ clientX: e.clientX, clientY: e.clientY, preventDefault: () => undefined }, items, st?.name ?? space?.name);
      return;
    }
    if (e.button === 2) { store.set({ selection: null }); return; }
    if (!lookOnly && store.tool === 'systems' && star !== null) { giveStars([star]); store.set({ selection: { kind: 'star', id: star } }); return; }
    // The Lanes tool (D112): a star, then another: a lane between them from the date viewed (or in the
    // event being recorded, where it grows from the first to the second over the event).
    if (!lookOnly && store.tool === 'lanes') {
      if (star === null || star === laneFrom) { setLaneFrom(null); return; }
      if (laneFrom === null) { setLaneFrom(star); store.set({ selection: { kind: 'star', id: star } }); return; }
      const mode = placementMode(), a = cat?.byId.get(laneFrom)?.name ?? 'a star', b = cat?.byId.get(star)?.name ?? 'a star';
      if (space) store.execute((w) => cmd.setLane(w, { spaceId: space.id, a: laneFrom, b: star, on: true, entity: store.paintValue ?? '', mode, grow: mode.kind === 'new', label: `a lane from ${a} to ${b}` }));
      setLaneFrom(null);
      store.set({ selection: { kind: 'star', id: star } });
      return;
    }
    store.set({ selection: star !== null ? { kind: 'star', id: star } : null });
  }
  function onDoubleClick(e: React.MouseEvent<HTMLCanvasElement>) {
    // A star double-clicked: the view turns around it. (In Plan a click writes.)
    if (plan || (hands && byHand.clickedTwice())) return;
    const p = local(e);
    const star = renderer.current.starAt(p[0], p[1]);
    const st = star !== null ? cat?.byId.get(star) : null;
    if (st) { setCamera(centredOn(st)); if (presentation) commitShotCamera(); }
  }
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (rendering || (plan && shot)) return;
      // (A solar system closes in much further, D208: true to scale, far enough to see the Sun and the planets as globes.)
      const most = scene.row ? 9 : settings?.catalogue === 'solar' ? 16 : 6;
      const at = inOwn(local(e));
      // (A galaxy's render zooms about the pointer, as a flat map does.)
      let next = picture ? zoomPicture(stored, picture, own.w, own.h, -e.deltaY / 400, at[0], at[1]) : { ...camera, zoom: Math.max(-1.5, Math.min(most, camera.zoom - e.deltaY / 400)) };
      // (input-27, D497) A flat chart zooms about the pointer too, as the maps and the star map do: what is under the
      // pointer stays under it. (Before, toward the middle of the view, so every zoom needed a drag after it.)
      if (chart && !picture) {
        const v = makeSpaceView(camera, own.w, own.h, reach(camera.rotation), true), k = Math.pow(2, next.zoom - camera.zoom);
        const rot = (camera.rotation * Math.PI) / 180, cr = Math.cos(rot), sr = Math.sin(rot);
        const dx = at[0] - own.w / 2, dy = at[1] - own.h / 2, x = dx * cr + dy * sr, y = -dx * sr + dy * cr, f = (1 - 1 / k) / v.scale;
        next = { ...next, target: [v.target[0] + x * f, v.target[1] - y * f, v.target[2]] };
      }
      if (shot) {
        store.setLive({ presentCamera: next });
        clearTimeout(wheelTimer.current);
        wheelTimer.current = window.setTimeout(commitShotCamera, 350);
      } else store.setCamera(next);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });

  // (space-9, space-29, space-81) The caption: in full in the ☰ and on hover (no seed: the map's number is in its
  // Properties); on the map only what helps at a glance, the date or the rings' spacing.
  // (D3059: with a grid of sectors, how large those are)
  const grid = design ? look?.galaxyMap?.sectors : undefined, ring = design ? `${(grid?.size ?? ringsOf(design, view.scale, scene.radius)).toLocaleString('en-GB')} light-years` : scene.rings?.[0]?.label ?? '', lines = design?.rings.squares ? 'grid lines' : 'rings';
  const rowMoons = scene.row && settings?.row ? settings.row.moons !== 'none' : false;
  const note0 = settings?.catalogue === 'galaxy' && settings.galaxy && cat ? galaxyNote(settings.galaxy, cat, grid ? GRID_SAYS[grid.kind](ring) : `${lines} every ${ring}`) : settings?.catalogue === 'invented' && cat ? `${cat.stars.length} invented stars within ${cat.radiusLy} light-years · rings every ${ring}` : scene.own ? `${cat?.stars.length ? `${countWords(cat.stars)} on ${fmt(time)}` : 'Nothing in it yet'} · ${settings?.scale === 'true' ? 'distances true to scale' : 'distances compressed'}` : scene.unit === 'au' ? (scene.row ? `The Sun and the planets${rowMoons ? ' with their large moons' : ''} side by side on ${fmt(time)}` : `The Sun and the planets on ${fmt(time)} · ${settings?.scale === 'true' ? 'distances true to scale' : 'distances compressed'}`) : cat ? `${cat.stars.length} stars within ${cat.radiusLy} light-years${scene.planets ? ` · ${scene.planets.size} with known planets (dotted rings)` : ''} · rings every 10 light-years` : 'Loading the stars…';
  // (space-90, D542) On a flat chart the numbers by the names are said once, in the caption's note.
  const chartHeights = chart && !scene.row && scene.unit !== 'au' && (look ?? DEFAULT_SKY).heights !== 'none';
  const note = chartHeights ? `${note0} · ${(look ?? DEFAULT_SKY).heights === 'symbols' ? 'marks by the names: above the plane (filled) or below it' : 'numbers by the names: light-years above (+) or below (−) the plane'}` : note0;
  const short = !cat ? note : scene.unit === 'au' ? (scene.own && !cat.stars.length ? 'Nothing in it yet' : fmt(time)) : ring ? firstUp(grid ? GRID_SAYS[grid.kind](ring) : `${lines} every ${ring}`) : note;
  const noteLine = <div className="scalebar space-note" data-testid="space-note" data-seed={settings?.invented?.seed ?? settings?.galaxy?.seed ?? ''}>{note}</div>;
  const caption = <div className="scalebar space-note" title={note} data-testid="space-caption">{short}</div>;
  const zoom = <div className="hud-buttons">
    <button className="icon-only" title="Zoom in" onClick={() => store.setCamera(picture ? zoomPicture(stored, picture, own.w, own.h, 0.5) : { ...camera, zoom: Math.min(scene.row ? 9 : Infinity, camera.zoom + 0.5) })}><Icon name="plus" /></button>
    <button className="icon-only" title="Zoom out" onClick={() => store.setCamera(picture ? zoomPicture(stored, picture, own.w, own.h, -0.5) : { ...camera, zoom: Math.max(scene.row ? -1.5 : -Infinity, camera.zoom - 0.5) })}><Icon name="minus" /></button>
    <button className="icon-only" title="Whole map" onClick={() => store.setCamera(picture ? pictureCamera() : homeCamera(stored, chart, store.spaceHome().zoom))} data-testid="space-home"><Icon name="home" /></button>
  </div>;
  // (space-28, D542) Held stars keep their numbers when the stars are made again, so other stars become theirs: said
  // on the button before, and after with Undo at hand.
  const held = calm.remakes && space && (settings?.catalogue === 'galaxy' || settings?.catalogue === 'invented') ? s.engine?.systemsAt(space.id, s.time).size ?? 0 : 0;
  const heldWords = held ? `${held === 1 ? 'The star held' : `The ${held} stars held`} on ${fmt(s.time)} will be other stars (they keep their numbers).` : '';
  const remade = () => { if (held) store.result(`${held === 1 ? 'One held star is' : `${held} held stars are`} other stars now.`, { label: 'Undo', run: () => store.undo() }); };
  const remake = calm.remakes && space ? <>
    {settings?.catalogue === 'galaxy' && settings.galaxy && <button className="small space-scale" onClick={() => { store.execute((w) => cmd.setGalaxy(w, space.id, { ...settings.galaxy!, seed: settings.galaxy!.seed + 1 })); remade(); }} data-testid="galaxy-again" title={`${settings.galaxy.kind === 'milkyway' ? 'Star systems elsewhere along the arms' : 'Another galaxy'}, number ${settings.galaxy.seed + 1} (held systems and lanes keep their numbers)${heldWords ? `\n${heldWords}` : ''}`}>{settings.galaxy.kind === 'milkyway' ? 'Other star systems' : 'Another galaxy'}</button>}
    {settings?.catalogue === 'invented' && settings.invented && <button className="small space-scale" onClick={() => { store.execute((w) => cmd.setInventedStars(w, space.id, { ...settings.invented!, seed: settings.invented!.seed + 1 })); remade(); }} data-testid="invented-again" title={`Other stars, number ${settings.invented.seed + 1} (held stars and lanes keep their numbers)${heldWords ? `\n${heldWords}` : ''}`}>Other stars{held ? <span className="space-held-note" data-testid="remake-held"> ({held} held)</span> : null}</button>}
    {galaxy?.kind === 'invented' && <button className="small space-scale" onClick={() => store.set({ dialog: 'galaxy-studio', studioSpaceId: space.id })} data-testid="galaxy-edit" title="Open this galaxy in the Galaxy Studio">Edit the galaxy…</button>}
  </> : null;
  // (space-34) An empty system of one's own shows only its card: nothing to find, scale or chart yet.
  const empty = !!scene.own && !cat?.stars.length;
  const lookButton = space ? <button className="small plan-away" onClick={() => { if (store.pageNow() === 'looks') { store.set({ selection: null, multi: null, designAll: 'map' }); store.openPanel('looks'); } else store.set({ dialog: 'sky-look' }); }} data-testid="space-look" title={galaxy ? 'How the galaxy looks: light, dust, gas, lines, names, realms.' : scene.unit === 'au' ? 'How the solar system looks: colours, glows, the sky, lines and names, realms' : 'How the stars look: colours, shapes, glows, the sky, lines and names, realms'}>Looks…</button> : null;
  // (The ways to see the map: none of them changes what it holds, D498, and none is a step of Undo. (space-19) The
  // views (Orbits, Side by side, 3D, Chart) are the View button's, and in a quiet map's ☰; on the map itself none.)
  const ways = space && !empty ? <>
    {scene.unit === 'au' && !scene.row && <SolarScale spaceId={space.id} scale={settings?.scale === 'true' ? 'true' : 'compressed'} />}
    {scene.unit === 'au' && scene.row && <button className="small space-scale plan-away" onClick={() => store.set({ dialog: 'solar-row' })} data-testid="solar-row-open" title="The row's sizes, spacing and moons.">Sizes and moons…</button>}
    {quiet && <QuietViews />}
    {/* (A solar system's chart is no view of the View button: offered here, and in the View menu.) */}
    {scene.unit === 'au' && !scene.row && <button className={`small ${chart ? 'on' : ''}`} onClick={() => (s.mode === 'present' ? store.execute((w) => cmd.setSkyLook(w, space.id, { ...(look ?? DEFAULT_SKY), chart: !chart }, chart ? 'Stars in three dimensions' : 'Stars as a flat chart')) : store.setSpaceChart(space.id, !chart))} data-testid="space-chart" title={chart ? 'Back to the system in three dimensions' : 'A flat chart: the system seen straight down on its plane (drag to move it, right-drag to turn it)'}>Chart</button>}
    {quiet && lookButton}
  </> : null;
  const finder = cat && !empty ? <StarFinder cat={cat} kind={scene.own ? 'own' : scene.unit === 'au' ? 'solar' : galaxy ? 'galaxy' : 'stars'} folded={!quiet} onPick={(st) => { store.set({ selection: { kind: 'star', id: st.id } }); store.setCamera(centredOn(st, true)); }} /> : null;

  return (
    <div className={design?.sheet && !lookOnly ? 'map-wrap on-sheet' : 'map-wrap'} ref={wrapRef}>
      <canvas ref={canvasRef} className="map-canvas" style={{ width: size.w, height: size.h, cursor: planDraws ? cursorNow() : 'grab' }} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onDoubleClick={onDoubleClick} onContextMenu={(e) => e.preventDefault()} data-testid="map-canvas" data-space="stars"
        // (D618, views-100) A map from the Maps list dropped on a planet, moon, star or star system: linked as that one.
        onDragOver={(e) => { if (plan || presentation || lookOnly || ![...e.dataTransfer.types].includes(MAP_DRAG_TYPE)) return; e.preventDefault(); const p = local(e); e.dataTransfer.dropEffect = renderer.current.starAt(p[0], p[1]) !== null ? 'link' : 'none'; }}
        onDrop={(e) => { const id = e.dataTransfer.getData(MAP_DRAG_TYPE); if (!id || plan || presentation || lookOnly) return; e.preventDefault(); const p = local(e), hit = renderer.current.starAt(p[0], p[1]), st = hit !== null ? cat?.byId.get(hit) : undefined; if (st) linkDropped(id, { thing: { body: st.id, name: st.name }, name: st.name }); else store.toast('Drop the map on a planet, a moon or a star to link it there.', 'refusal'); }} onPointerLeave={() => { if (plan) handLeaves(); else if (hands) byHand.gone(); }} onPointerCancel={() => { if (plan) { drag.current = { kind: 'none' }; handStops(); } else if (hands) { drag.current = { kind: 'none' }; byHand.gone(true); } }} />
      {hands && <GroundOver w={size.w} h={size.h} />}
      {!lookOnly && <PlanOnMap pic={planPic} w={size.w} h={size.h} />}
      {(bare || (!lookOnly && calm.adds)) && <PlanGuide pic={planPic} w={size.w} h={size.h} />}
      {!bare && <QuietMenu>
        {noteLine}
        {quiet && finder}
        <div className="quiet-row">{ways}</div>
        {quiet && galaxy && render && !rendering && <div className="seg galaxy-seen">
          <button className={!picture ? 'on' : ''} onClick={() => space && store.setGalaxyMode(space.id, '3d')} data-testid="galaxy-to-3d" title="The galaxy in 3D, to turn around (the render is kept); the View button does the same">3D</button>
          <button className={picture ? 'on' : ''} onClick={() => space && store.setGalaxyMode(space.id, 'picture')} data-testid="galaxy-to-picture" title="The render, seen flat as the map">Picture</button>
        </div>}
        {quiet && zoom}
      </QuietMenu>}
      {/* (shell-44, space-18) The map's own find, folded to a magnifier beside the ☰: clear of the drawers on the right. */}
      {!bare && !quiet && finder}
      {bodyDraft && seen?.own && <BodyDragNote sys={seen.own} draft={bodyDraft} time={time} frame={frame} />}
      {/* (space-4) Not on the Timeline's small map: adding is Map Studio's and History's. */}
      {!bare && calm.adds && !calm.lookOnly && scene.own && space && <div className="on-map plan-away"><OwnBar spaceId={space.id} /></div>}
      {!bare && !quiet && calm.remakes && design && galaxy && space && <div className="galaxy-bar plan-away" onPointerDown={(e) => e.stopPropagation()}><GalaxyMapDesigns spaceId={space.id} /><GalaxyMapLook spaceId={space.id} /><GalaxyMapBorders spaceId={space.id} /><GalaxyMapSectors spaceId={space.id} /></div>}
      {!bare && !quiet && calm.remakes && !design && galaxy && space && <div className="galaxy-bar plan-away" onPointerDown={(e) => e.stopPropagation()}>
        <GalaxyButtons spaceId={space.id} galaxy={galaxy} picture={!!picture} hasRender={!!render} rendering={rendering} job={job} canRender={!!galaxyVolume() && !finalElsewhere} open={renderPanel} setOpen={setRenderPanel}
            start={(scale, samples) => {
              setRenderPanel(false);
              renderGalaxy({ spaceId: space.id, galaxy, look: appearanceOf(galaxy.appearance), camera: s.camera, w: own.w * (window.devicePixelRatio || 1), h: own.h * (window.devicePixelRatio || 1), radius: scene.radius, scale, samples })
                .catch((e: Error) => store.toast(e.message, 'error'));
            }} viewSize={[Math.round(own.w * (window.devicePixelRatio || 1)), Math.round(own.h * (window.devicePixelRatio || 1))]} />
      </div>}
      {!bare && !quiet && (
        <div className="map-hud">
          {caption}
          {rendering && job && <RenderChip job={job} />}
          {renderHeld && job && <div className="on-map plan-away"><RenderHeldChip job={job} /></div>}
          {finalElsewhere && <div className="scalebar space-note galaxy-rendering" data-testid="galaxy-held" title="The graphics card is drawing the big picture; the 3D view goes on when it is done">{finalElsewhere} · the 3D view waits</div>}
          {remake && <div className="on-map plan-away">{remake}</div>}
          {/* (last: the buttons stay where they are when it goes) */}
          {coming !== null && !finalElsewhere && !rendering && <div className="scalebar space-note" data-testid="galaxy-coming">Getting the galaxy ready…{coming ? ` ${coming}%` : ''}</div>}
        </div>
      )}
      {/* (D911) In Presentation the Shots | Export switch over the preview, as on the Earth's maps (D529; it was missing here). */}
      {s.mode === 'present' && <div className="on-map plan-away"><PreviewExtras frame={frame} /></div>}
      {/* (space-25, looks-140) Look… and + − ⌂ in one fixed corner of the map, as on every map. */}
      {!bare && !quiet && <div className="hud-corner">{!empty && lookButton}{zoom}</div>}
    </div>
  );
}

/**
 * (mapstudio-131) The solar system's distances, one two-way switch that shows which is on. A way to see the map, kept
 * on this computer and no step of Undo (D498); in Presentation the map's own, what its shots show. Also in the View
 * menu and in Properties › This map.
 */
export function SolarScale({ spaceId, scale }: { spaceId: string; scale: 'true' | 'compressed' }) {
  const set = (v: 'true' | 'compressed') => { if (v !== scale) store.chooseSolarScale(spaceId, v); };
  return (
    <span className="seg solar-scale" role="group" aria-label="Distances" data-testid="solar-scale" data-scale={scale} title="True to scale, the inner planets crowd round the Sun; compressed, every orbit has room">
      <span className="seg-name">Distances</span>
      <button className={scale === 'true' ? 'on' : ''} onClick={() => set('true')} data-testid="solar-scale-true">True</button>
      <button className={scale === 'compressed' ? 'on' : ''} onClick={() => set('compressed')} data-testid="solar-scale-compressed">Compressed</button>
    </span>
  );
}

/** (space-31) A render under way: small, at the bottom of the map (its Stop is in the status bar's jobs). */
function RenderChip({ job }: { job: NonNullable<ReturnType<typeof galaxyRenderJob>> }) {
  const rj = jobFor('render', job.spaceId);
  const l = rj ? leftWords(secondsLeft(rj, performance.now())) : '';
  return (
    <div className="scalebar space-note galaxy-rendering" data-testid="galaxy-rendering" data-progress={job.progress.toFixed(3)} title="The view is held until the render is done; Stop is in the status bar">
      {job.stage === 'preparing' ? `Getting the galaxy ready…${job.ready ? ` ${Math.round(job.ready * 100)}%` : ''}` : job.stage === 'saving' ? 'Keeping the picture…' : `Rendering… ${Math.round(job.progress * 100)}%`}{l ? `, ${l}` : ''} · the view is held
    </div>
  );
}

/** (D911) A render held by its Stop: how far it came, Resume, and a × that throws it away (asked first past a minute). */
function RenderHeldChip({ job }: { job: NonNullable<ReturnType<typeof galaxyRenderJob>> }) {
  const rj = jobFor('render', job.spaceId);
  return (
    <div className="scalebar space-note galaxy-rendering galaxy-render-held" data-testid="galaxy-render-held" data-progress={job.progress.toFixed(3)} onPointerDown={(e) => e.stopPropagation()}>
      <span>Render stopped at {Math.floor(job.progress * 100)}%: what is done is kept</span>
      {rj && <JobStops j={rj} prefix="galaxy-render" />}
    </div>
  );
}

/**
 * A galaxy map's own buttons (D434): its render made from the view (how large, how fine), its progress and a way to
 * stop it; and between the render, seen flat as the map, and the galaxy in three dimensions to work in.
 */
function GalaxyButtons(p: { spaceId: string; galaxy: GalaxySettings; picture: boolean; hasRender: boolean; rendering: boolean; job: ReturnType<typeof galaxyRenderJob>; canRender: boolean; open: boolean; setOpen: (v: boolean) => void; start: (scale: number, samples: number) => void; viewSize: [number, number] }) {
  // (space-30) The size and quality chosen last, kept on this computer.
  const [scale, setScaleNow] = useState(() => keptRender().scale);
  const [samples, setSamplesNow] = useState(() => keptRender().samples);
  const setScale = (v: number) => { setScaleNow(v); keepRender({ scale: v, samples }); };
  const setSamples = (v: number) => { setSamplesNow(v); keepRender({ scale, samples: v }); };
  const most = RENDER_MOST / Math.max(p.viewSize[0], p.viewSize[1]);
  const f = Math.min(scale, most), W = Math.round(p.viewSize[0] * f), H = Math.round(p.viewSize[1] * f);
  // (space-31) A render under way is said small at the bottom of the map, its Stop in the status bar.
  if (p.rendering && p.job) return null;
  // (D911) This map's render held: its Resume is at the foot of the map, no new render meanwhile.
  const heldHere = !!p.job && p.job.spaceId === p.spaceId;
  // (D499, longwork-29) One render at a time: while another map's runs, this says so, with how far and a way there,
  // instead of a Render… that would be refused.
  const other = p.job && p.job.spaceId !== p.spaceId ? p.job : null;
  return <>
    {other && !p.picture && <div className="galaxy-rendering" data-testid="galaxy-render-elsewhere">
      <span>A render of “{store.world?.get('map_space', other.spaceId)?.name ?? 'another map'}” is {other.paused ? 'stopped at' : 'under way:'} {Math.round(other.progress * 100)}%</span>
      <button className="small" onClick={() => store.openMap(other.spaceId)} data-testid="galaxy-render-go">Go to it</button>
    </div>}
    {p.hasRender && <div className="seg galaxy-seen">
      <button className={!p.picture ? 'on' : ''} onClick={() => store.setGalaxyMode(p.spaceId, '3d')} data-testid="galaxy-to-3d" title="Turn the galaxy in 3D to frame a new render; this one is kept. The View button does the same">3D</button>
      <button className={p.picture ? 'on' : ''} onClick={() => store.setGalaxyMode(p.spaceId, 'picture')} data-testid="galaxy-to-picture" title="The render, seen flat as the map">Picture</button>
    </div>}
    {!p.picture && p.canRender && !other && !heldHere && <button className={`galaxy-render-button ${p.open ? 'on' : ''}`} onClick={() => p.setOpen(!p.open)} data-testid="galaxy-render" title="Make a photo-like picture of this view, kept with the project.">Photo-like picture…</button>}
    {p.open && !p.picture && !heldHere && <div className="galaxy-render-panel" data-testid="galaxy-render-panel">
      <label>Size <select value={scale} onChange={(e) => setScale(Number(e.target.value))} data-testid="galaxy-render-size">
        {RENDER_SIZES.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
      </select></label>
      <label>Quality <select value={samples} onChange={(e) => setSamples(Number(e.target.value))} data-testid="galaxy-render-quality">
        {RENDER_QUALITIES.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
      </select></label>
      <div className="muted">{W.toLocaleString('en-GB')} × {H.toLocaleString('en-GB')} pixels, from this view{p.hasRender ? '; replaces the current render (undo restores it)' : ''}.{(() => { const g = guessSeconds(renderPace(p.galaxy), renderUnits(p.galaxy, W, H, samples)); return g ? ` It takes ${timeWords(g)} here.` : ''; })()}</div>
      <div className="row-buttons">
        <button className="primary small" onClick={() => p.start(scale, samples)} data-testid="galaxy-render-start">Make the picture</button>
        <button className="small" onClick={() => p.setOpen(false)}>Cancel</button>
      </div>
    </div>}
  </>;
}

const RENDER_KEY = 'mapmaker.renderChoice';
function keptRender(): { scale: number; samples: number } {
  try {
    const v = JSON.parse(localStorage.getItem(RENDER_KEY) ?? 'null') as { scale?: number; samples?: number } | null;
    return { scale: RENDER_SIZES.some((o) => o.key === v?.scale) ? v!.scale! : 2, samples: RENDER_QUALITIES.some((o) => o.key === v?.samples) ? v!.samples! : 128 };
  } catch { return { scale: 2, samples: 128 }; }
}
function keepRender(v: { scale: number; samples: number }): void { try { localStorage.setItem(RENDER_KEY, JSON.stringify(v)); } catch { /* storage may be unavailable */ } }

type FindKind = 'solar' | 'own' | 'galaxy' | 'stars';
const FIND_HINT: Record<FindKind, string> = { solar: 'Find the Sun, a planet or a moon…', own: 'Find a star, planet or moon…', galaxy: 'Find a star system or place…', stars: 'Find a star…' };
const FIND_NONE: Record<FindKind, string> = { solar: 'No planet by that name', own: 'Nothing by that name', galaxy: 'Nothing by that name', stars: 'No star by that name' };

/**
 * Finding a star (D215). What is typed is looked for in the stars' names and other names (and, on a map of the solar
 * system, the planets' and moons'); the best matches are listed, and the one chosen is selected and the view brought
 * to it. (shell-44) Folded to a magnifier on the map until wanted; (space-12) its hint says what it finds; (space-17)
 * a × empties it; (space-13) each result's kind said once and rightly.
 */
function StarFinder({ cat, kind, folded, onPick }: { cat: StarCatalogue; kind: FindKind; folded: boolean; onPick: (st: Star) => void }) {
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const found = q.trim() ? findStars(cat, q, 8) : [];
  const solar = kind === 'solar' || kind === 'own';
  const pick = (st: Star | undefined) => { if (!st) return; onPick(st); setQ(''); (document.activeElement as HTMLElement | null)?.blur(); };
  const what = (st: Star) => {
    if (!solar) return `${starKind(st.spect)}, ${st.dist.toFixed(1)} light-years`;
    const k = solarKind(st);
    // (Phobos: "a moon of Mars", not "a moon of Mars · moon".)
    return st.alt && /^a (moon|dwarf planet)/.test(st.alt) ? '' : k;
  };
  return (
    <div className={`space-find ${folded ? 'folded' : ''} ${q ? 'has-text' : ''}`} onPointerDown={(e) => e.stopPropagation()}>
      {folded && <span className="space-find-glass" aria-hidden="true"><Icon name="search" size={12} /></span>}
      <input value={q} placeholder={FIND_HINT[kind]} title={folded ? FIND_HINT[kind] : undefined} onChange={(e) => { setQ(e.target.value); setAt(0); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setAt((i) => Math.min(found.length - 1, i + 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((i) => Math.max(0, i - 1)); }
          else if (e.key === 'Enter') pick(found[at]);
          else if (e.key === 'Escape') setQ('');
        }} data-testid="space-find" />
      {q && <button className="space-find-clear icon-only" onClick={() => setQ('')} title="Empty the box" aria-label="Empty the box" data-testid="space-find-clear"><Icon name="close" size={12} /></button>}
      {q.trim() && (
        <div className="space-find-results" role="listbox">
          {found.map((st, i) => (
            <button key={st.id} role="option" aria-selected={i === at} className={i === at ? 'on' : ''} onMouseEnter={() => setAt(i)} onClick={() => pick(st)} data-testid="space-find-result">
              <b>{st.name}</b>{st.alt && st.alt !== st.name ? <span className="muted"> {st.alt}</span> : null}
              {what(st) && <span className="muted"> · {what(st)}</span>}
            </button>
          ))}
          {!found.length && <div className="muted pad">{FIND_NONE[kind]}</div>}
        </div>
      )}
    </div>
  );
}
