// The view of a space map (Stage 11, D110): the stars in three dimensions. Dragging turns the view
// around what it looks at (Shift or the right button moves that point; the middle button, D231, carries the camera
// forward and back), the wheel zooms, a click
// chooses a star. In presentation mode it shows the shot's frame, its texts and its look, and
// framing it sets the shot's still camera, as on other maps.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLive, store } from '../store.ts';
import { controlsKey } from '../keys.ts';
import * as cmd from '../../domain/commands.ts';
import { makeSpaceView, orbitCamera, panSpaceCamera, dollySpaceCamera, turnChart, homeCamera, cameraToStar, spaceCamera, type SpaceView as View3 } from '../../space/space-view.ts';
import { SpaceRenderer, type DrawnStar } from '../../space/space-renderer.ts';
import { spaceScene } from '../../space/scene.ts';
import { galaxyImageNow, onGalaxyPictures } from '../../space/galaxy-pictures.ts';
import { galaxyVolume } from '../../space/galaxy-volume.ts';
import { appearanceOf, currentRender } from '../../space/galaxy-look.ts';
import { pictureView, panPicture, zoomPicture, turnPicture, pictureCamera, isPictureCamera, pictureFit, toPicture } from '../../space/galaxy-picture-view.ts';
import { galaxyRenderJob, onGalaxyRender, renderGalaxy, RENDER_SIZES, RENDER_QUALITIES, RENDER_MOST, renderUnits } from '../galaxy-render-job.ts';
import { jobFor, stopJob, guessSeconds, timeWords, leftWords, secondsLeft } from '../jobs.ts';
import { imageNow } from '../../render-engine/assets.ts';
import '../galaxy-workers.ts';
import { primaryOf as starPrimary, systemOf as starSystem, findStars, starKind, type Star, type StarCatalogue } from '../../space/catalogue.ts';
import { fmt } from '../inputs.tsx';
import { spaceSettingsOf } from '../../world-model/world-settings.ts';
import { cameraAt, timeAt, moveOverlay, withStillCamera, screenSecondsSince } from '../../presentation/sequence.ts';
import { drawShotOverlays, lookStyles } from '../../presentation/export-driver.ts';
import { finishLook } from '../../presentation/looks.ts';
import { currentShot, frameRect } from './MapView.tsx';
import { placementMode } from './Characters.tsx';
import { holdingsAt, lanesFor, warsAmong } from '../../space/realms.ts';
import { DEFAULT_SKY } from '../../space/sky-look.ts';
import { OwnBar, ownMenuItems } from './OwnSystem.tsx';
import { openMenu } from './ContextMenu.tsx';
import { QuietMenu, mapCalm } from './QuietMenu.tsx';
import type { OverlayRect } from '../../presentation/sequence.ts';
import type { Camera } from '../../render-engine/camera.ts';

let shown: { view: View3; frame: { x: number; y: number; w: number; h: number }; stars: DrawnStar[]; names: string[]; volume: { samples: number; done: boolean; ready: boolean } | null; picture: boolean } | null = null;
let overlayRects: OverlayRect[] = [];
/** Where the stars were last drawn (page-independent: canvas pixels of the frame), for tests. */
export function shownSpace() { return shown; }

/** What a solar system of the user's own holds, in words: "1 star, 3 planets, 2 moons". */
function countWords(stars: Array<{ kind?: string }>): string {
  const n = (k: string) => stars.filter((s) => s.kind === k).length, say = (c: number, one: string) => (c ? [`${c} ${one}${c === 1 ? '' : 's'}`] : []);
  return [...say(n('star'), 'star'), ...say(n('planet'), 'planet'), ...say(n('moon'), 'moon')].join(', ');
}

/** What a galaxy map shows (D116), for the note on the map. */
function galaxyNote(g: NonNullable<ReturnType<typeof spaceSettingsOf>>['galaxy'] & object, cat: { stars: Array<{ minor?: boolean }> }, ring: string): string {
  const systems = cat.stars.filter((s) => s.minor).length;
  return `${g.kind === 'milkyway' ? 'The Milky Way' : 'A galaxy of your own'} · ${systems.toLocaleString('en-GB')} star systems${g.kind === 'milkyway' ? ` and ${cat.stars.length - systems} places` : ''} · rings every ${ring}`;
}

export function SpaceView() {
  const s = useLive();
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderer = useRef(new SpaceRenderer());
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [, force] = useState(0);
  const drag = useRef<{ kind: 'none' } | { kind: 'orbit' | 'pan' | 'dolly' | 'slide' | 'turn'; x: number; y: number; moved: number; start: Camera } | { kind: 'overlay'; id: string; x: number; y: number; from: { x: number; y: number } } | { kind: 'box'; x: number; y: number; cx: number; cy: number }>({ kind: 'none' });
  const wheelTimer = useRef(0);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: Math.max(50, el.clientWidth), h: Math.max(50, el.clientHeight) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // (A galaxy's picture, D193: drawn again when its draft or its bake is ready.)
  useEffect(() => onGalaxyPictures(() => force((n) => n + 1)), []);
  // (A galaxy being rendered, D434: drawn again as it fills in.)
  useEffect(() => onGalaxyRender(() => force((n) => n + 1)), []);
  // (The galaxy in three dimensions takes a sample more each frame while the view rests, until it has enough.)
  const frameAsked = useRef(0);
  const [renderPanel, setRenderPanel] = useState(false);
  const space = s.world?.get('map_space', s.spaceId) ?? null;
  // (D498) Its settings as seen: while working, with the view chosen on this computer (Orbits or Side by side, 3D or
  // Chart: no part of the map, no step of Undo); in Presentation the map's own, which is what its shots show.
  const settings = s.seenSpace(space);
  // (The scene depends on the moment shown: the planets move; it is worked out below, once the time is known.)
  const shot = s.mode === 'present' ? currentShot() : null;
  const presentation = !!shot;
  // (D495) How calm the map is on this page: the picture alone behind one faint ☰ (the Timeline; History, Looks, and
  // Presentation with no shot chosen), the buttons that remake it in Map Studio alone. In Map Studio too, the ways to
  // see it (find, the scale, side by side, chart, look) wait behind the ☰.
  const calm = mapCalm(s.pageNow(), true);
  const quiet = !presentation && calm.quiet, lookOnly = !presentation && calm.lookOnly;
  const frame = shot ? frameRect(shot, size.w, size.h) : { x: 0, y: 0, w: size.w, h: size.h };
  const stored: Camera = shot ? (s.presentCamera ?? cameraAt(shot, s.shotFrame)) : s.camera;
  const time = shot ? timeAt(shot, s.shotFrame) : s.time;
  const scene = spaceScene(settings, time, () => force((n) => n + 1));
  const cat = scene.cat;
  // How the map looks (D130), seen as a flat chart or not (D131).
  const look = settings?.look;
  // A galaxy map (D434): its render, shown flat when the map is set to be seen so (a shot: when its camera is the
  // picture's); else the galaxy in three dimensions. A render being made is shown as it fills in.
  const galaxy = settings?.catalogue === 'galaxy' ? settings.galaxy : undefined;
  const render = currentRender(galaxy);
  const job = galaxyRenderJob();
  const rendering = !!job && job.spaceId === space?.id && !shot;
  const picture = render && (shot ? isPictureCamera(stored) : !!s.galaxyPicture()) ? render : null;
  // (Side by side, D133: always flat.)
  const chart = !picture && (!!look?.chart || !!scene.row);
  // (The working view in three dimensions is always level, D215: a turn given to the chart is kept for the chart, not
  // carried into the stars seen in three dimensions. A shot's own Rotation still turns its picture. A picture's
  // camera on a map without its render: the start.)
  const flatHere = !picture && isPictureCamera(stored) && settings?.catalogue === 'galaxy';
  const camera: Camera = flatHere ? spaceCamera() : !shot && !chart && !picture && stored.rotation ? { ...stored, rotation: 0 } : stored;
  const view = rendering && job ? pictureView({ file: '', width: job.width, height: job.height, camera: { lon: s.camera.lon, lat: s.camera.lat, zoom: s.camera.zoom, rotation: 0, target: s.camera.target as [number, number, number] | undefined }, shape: '', appearance: appearanceOf(null), exposure: 1, samples: 0, at: '' }, pictureCamera(), frame.w, frame.h, scene.radius)
    : picture ? pictureView(picture, stored, frame.w, frame.h, scene.radius) : makeSpaceView(camera, frame.w, frame.h, scene.radius, chart);
  const volumeOk = !!galaxy && !picture && !!galaxyVolume();
  // Realms and lanes at the moment shown (in a shot, a star newly held grows into its realm).
  // (In a shot, history as the shot's timeline has it, D150.)
  const eng = s.engine && shot ? s.engineFor(shot.branch) : s.engine;
  const holdings = space && eng ? holdingsAt(s.world!, eng, space.id, time, shot ? (t0) => screenSecondsSince(shot, s.shotFrame, t0) : undefined) : undefined;
  const lanes = space && eng ? lanesFor(s.world!, eng, space.id, time) : undefined;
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
    const c = canvasRef.current;
    // (Paused while the Galaxy Studio is open over it: the graphics card draws one galaxy at a time, D489.)
    if (!c || !s.world || s.dialog === 'galaxy-studio') return;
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
    renderer.current.render(ctx, view, cat, {
      transparent: !!shot?.transparent, grid: !scene.row && (shot ? shot.graticule : true), dropLines: scene.dropLines !== false, row: scene.row,
      names: shot && !shot.labels ? 'none' : 'auto', selected: shot ? null : laneFrom ?? (s.selection?.kind === 'star' ? s.selection.id : null), holdings, lanes,
      rings: scene.rings, axisLabel: scene.axisLabel, orbits: scene.orbits, realmReach: scene.realmReach, armNames: scene.armNames, planets: scene.planets, atlas: scene.atlas,
      // (The galaxy: its render, the picture being rendered, in three dimensions, or where the card cannot, flat.)
      photo: rendering ? job!.canvas : picture ? imageNow(picture.file) : undefined,
      volume: galaxy && volumeOk && !rendering ? { galaxy, look: appearanceOf(galaxy.appearance) } : undefined,
      picture: scene.galaxy && !picture && !rendering && !volumeOk ? galaxyImageNow(scene.galaxy) : undefined,
      dust: picture || rendering || volumeOk ? undefined : scene.dust,
      look, wars, seconds: shot ? s.shotFrame / shot.fps : undefined,
    });
    // (Not yet as smooth as it gets: drawn again next frame.)
    const lv = renderer.current.lastVolume;
    if (lv && !lv.done && !frameAsked.current) frameAsked.current = requestAnimationFrame(() => { frameAsked.current = 0; force((n) => n + 1); });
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
    shown = { view, frame, stars: renderer.current.lastStars, names: renderer.current.lastNames, volume: renderer.current.lastVolume, picture: !!picture };
  });

  const local = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = canvasRef.current!.getBoundingClientRect();
    return [e.clientX - r.left - frame.x, e.clientY - r.top - frame.y];
  };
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
  const centredOn = (p: [number, number, number], closer = false): Camera => {
    if (picture) {
      const q = makeSpaceView({ ...picture.camera, projection: 'equirectangular' }, picture.width, picture.height, scene.radius).project(p);
      if (!q) return stored;
      return { ...stored, zoom: closer ? Math.max(stored.zoom, 2) : stored.zoom, target: [Math.min(1, Math.max(0, q[0] / picture.width)), Math.min(1, Math.max(0, q[1] / picture.height)), 0] };
    }
    return closer ? cameraToStar(stored, p) : { ...camera, target: p };
  };
  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = local(e);
    if (presentation && e.button === 0) {
      const hit = [...overlayRects].reverse().find((r) => p[0] >= r.x && p[0] <= r.x + r.w && p[1] >= r.y && p[1] <= r.y + r.h);
      if (hit) { drag.current = { kind: 'overlay', id: hit.id, x: p[0], y: p[1], from: { x: hit.x / frame.w, y: hit.y / frame.h } }; return; }
    }
    // The Star systems tool: Ctrl and a drag draws a box around the stars to give.
    // ((D495) Not on the Timeline's small map: there clicks and drags only move and zoom, whatever tool is in hand.)
    if (!presentation && !lookOnly && e.button === 0 && store.tool === 'systems' && (e.ctrlKey || e.metaKey)) { drag.current = { kind: 'box', x: p[0], y: p[1], cx: p[0], cy: p[1] }; return; }
    // (On a chart, D131, a drag moves the chart and a right-drag turns it; in three dimensions, a drag turns the view
    // round, a drag with the right button (or Shift, D215) moves it sideways, and a drag with the middle button
    // (D231) moves the camera forward, up, or back, down, through the stars.)
    const other = e.button === 2 || e.shiftKey;
    if (e.button === 1) e.preventDefault();
    if (rendering) return;
    // (A galaxy's render, D434: a drag moves the picture and a right-drag turns it, as on a flat map.)
    if (picture) { drag.current = { kind: other ? 'turn' : 'slide', x: p[0], y: p[1], moved: 0, start: stored }; return; }
    drag.current = { kind: chart ? (other ? 'orbit' : 'pan') : e.button === 1 ? 'dolly' : other ? 'pan' : 'orbit', x: p[0], y: p[1], moved: 0, start: camera };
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
    store.execute((w) => cmd.holdStars(w, { spaceId: space.id, stars: all, entity: store.paintValue ?? '', mode: placementMode(), label }));
  };
  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const d = drag.current, p = local(e);
    if (d.kind === 'overlay') { store.setLive({ presentOverlay: { id: d.id, dx: (p[0] - d.x) / frame.w, dy: (p[1] - d.y) / frame.h, from: d.from } }); return; }
    if (d.kind === 'box') { d.cx = p[0]; d.cy = p[1]; force((n) => n + 1); return; }
    if (d.kind !== 'orbit' && d.kind !== 'pan' && d.kind !== 'dolly' && d.kind !== 'slide' && d.kind !== 'turn') return;
    const dx = p[0] - d.x, dy = p[1] - d.y;
    d.moved = Math.max(d.moved, Math.hypot(dx, dy));
    if (d.moved < 3) return;
    if (d.kind === 'slide' || d.kind === 'turn') {
      if (picture) setCamera(d.kind === 'slide' ? panPicture(d.start, picture, frame.w, frame.h, dx, dy) : turnPicture(d.start, frame.w, frame.h, d.x, d.y, p[0], p[1]));
      return;
    }
    const start = makeSpaceView(d.start, frame.w, frame.h, scene.radius, chart);
    setCamera(d.kind === 'dolly' ? dollySpaceCamera(d.start, start, dy) : d.kind === 'orbit' ? (chart ? turnChart(d.start, start, d.x, d.y, p[0], p[1]) : orbitCamera(d.start, dx, dy)) : panSpaceCamera(d.start, start, dx, dy));
  }
  function onPointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    const d = drag.current, p = local(e);
    drag.current = { kind: 'none' };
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
    if (d.kind !== 'orbit' && d.kind !== 'pan' && d.kind !== 'dolly' && d.kind !== 'slide' && d.kind !== 'turn') return;
    if (d.moved >= 3) { if (presentation) commitShotCamera(); return; }
    if (d.kind === 'dolly') return;
    if (presentation) return;
    // A click: the star under the pointer is chosen (a click on empty space chooses nothing); with the
    // Star systems tool, it is given.
    const hit = renderer.current.starAt(p[0], p[1]);
    const star = hit === null ? null : primaryOf(hit);
    // (D451) A right click on a solar system of the user's own: what can be done with the body there, or added.
    if (e.button === 2 && scene.own && space && !lookOnly) { if (star !== null) store.set({ selection: { kind: 'star', id: star } }); openMenu({ clientX: e.clientX, clientY: e.clientY, preventDefault: () => undefined }, ownMenuItems(space.id, star), star !== null ? cat?.byId.get(star)?.name : space.name); return; }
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
    // A star double-clicked: the view turns around it.
    const p = local(e);
    const star = renderer.current.starAt(p[0], p[1]);
    const st = star !== null ? cat?.byId.get(star) : null;
    if (st) { setCamera(centredOn([st.x, st.y, st.z])); if (presentation) commitShotCamera(); }
  }
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (rendering) return;
      // (A solar system closes in much further, D208: true to scale, far enough to see the Sun and the planets as globes.)
      const most = settings?.catalogue === 'solar' ? 16 : 6;
      const at = local(e);
      // (A galaxy's render zooms about the pointer, as a flat map does.)
      let next = picture ? zoomPicture(stored, picture, frame.w, frame.h, -e.deltaY / 400, at[0], at[1]) : { ...camera, zoom: Math.max(-1.5, Math.min(most, camera.zoom - e.deltaY / 400)) };
      // (input-27, D497) A flat chart zooms about the pointer too, as the maps and the star map do: what is under the
      // pointer stays under it. (Before, toward the middle of the view, so every zoom needed a drag after it.)
      if (chart && !picture) {
        const v = makeSpaceView(camera, frame.w, frame.h, scene.radius, true), k = Math.pow(2, next.zoom - camera.zoom);
        const rot = (camera.rotation * Math.PI) / 180, cr = Math.cos(rot), sr = Math.sin(rot);
        const dx = at[0] - frame.w / 2, dy = at[1] - frame.h / 2, x = dx * cr + dy * sr, y = -dx * sr + dy * cr, f = (1 - 1 / k) / v.scale;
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

  const note = settings?.catalogue === 'galaxy' && settings.galaxy && cat ? galaxyNote(settings.galaxy, cat, scene.rings?.[0]?.label ?? '') : settings?.catalogue === 'invented' && cat ? `${cat.stars.length} invented stars within ${cat.radiusLy} light-years · seed ${settings.invented?.seed}` : scene.own ? `${cat?.stars.length ? `${countWords(cat.stars)} on ${fmt(time)}` : 'Nothing in it yet'} · ${settings?.scale === 'true' ? 'distances true to scale' : 'distances compressed'}` : scene.unit === 'au' ? (scene.row ? `The Sun, the planets and their large moons side by side on ${fmt(time)}` : `The Sun and the planets on ${fmt(time)} · ${settings?.scale === 'true' ? 'distances true to scale' : 'distances compressed'}`) : cat ? `${cat.stars.length} stars within ${cat.radiusLy} light-years${scene.planets ? ` · ${scene.planets.size} with known planets (dotted rings)` : ''} · rings every 10 ly` : 'Loading the stars…';
  const noteLine = <div className="scalebar space-note" data-testid="space-note">{note}</div>;
  const zoom = <div className="hud-buttons">
    <button title="Zoom in" onClick={() => store.setCamera(picture ? zoomPicture(stored, picture, frame.w, frame.h, 0.5) : { ...camera, zoom: camera.zoom + 0.5 })}>+</button>
    <button title="Zoom out" onClick={() => store.setCamera(picture ? zoomPicture(stored, picture, frame.w, frame.h, -0.5) : { ...camera, zoom: camera.zoom - 0.5 })}>−</button>
    <button title="Back to the start: the whole map in view, level, round its middle" onClick={() => store.setCamera(picture ? pictureCamera() : homeCamera(stored, chart))} data-testid="space-home">⌂</button>
  </div>;
  const remake = calm.remakes && space ? <>
    {settings?.catalogue === 'galaxy' && settings.galaxy && <button className="small space-scale" onClick={() => store.execute((w) => cmd.setGalaxy(w, space.id, { ...settings.galaxy!, seed: settings.galaxy!.seed + 1 }))} data-testid="galaxy-again" title={settings.galaxy.kind === 'milkyway' ? 'Star systems elsewhere along the arms, from the next seed (held systems and lanes keep their numbers)' : 'Another galaxy from the next seed (held systems and lanes keep their numbers)'}>{settings.galaxy.kind === 'milkyway' ? 'Other star systems' : 'Another galaxy'} (seed {settings.galaxy.seed + 1})</button>}
    {settings?.catalogue === 'invented' && settings.invented && <button className="small space-scale" onClick={() => store.execute((w) => cmd.setInventedStars(w, space.id, { ...settings.invented!, seed: settings.invented!.seed + 1 }))} data-testid="invented-again" title="Other stars from the next seed (held stars and lanes keep their numbers)">Other stars (seed {settings.invented.seed + 1})</button>}
    {galaxy?.kind === 'invented' && <div className="hud-buttons space-look-buttons"><button onClick={() => store.set({ dialog: 'galaxy-studio', studioSpaceId: space.id })} data-testid="galaxy-edit" title="Open this galaxy in the Galaxy Studio">Edit the galaxy…</button></div>}
  </> : null;
  // (The ways to see the map: none of them changes what it holds. Side by side and Chart are kept on this computer and
  // are no steps of Undo, D498; in Presentation they are the map's own, what its shots show.)
  const ways = space ? <>
    {/* (mapstudio-131) A two-way switch that shows which is on; the choice not on is the button that changes it. */}
    {scene.unit === 'au' && !scene.row && <span className="seg space-scale space-distances" role="group" aria-label="Distances" title="True to scale, the inner planets crowd round the Sun; compressed, every orbit has room"><span className="seg-label">Distances:</span>
      {(['true', 'compressed'] as const).map((k) => { const on = (settings?.scale === 'true') === (k === 'true'); return <button key={k} className={`small ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => !on && store.execute((w) => cmd.setSolarScale(w, space.id, k))} data-testid={on ? `solar-scale-${k}` : 'solar-scale'}>{k === 'true' ? 'True' : 'Compressed'}</button>; })}
    </span>}
    {scene.unit === 'au' && scene.row && <button className="small space-scale" onClick={() => store.set({ dialog: 'solar-row' })} data-testid="solar-row-open" title="Sizes true to each other or alike, spacing true to the distances or even, and which moons">Sizes and moons…</button>}
    {scene.unit === 'au' && !scene.own && <button className="small space-scale" onClick={() => (s.mode === 'present' ? store.execute((w) => cmd.setSolarLayout(w, space.id, scene.row ? 'orbits' : 'side-by-side')) : store.setSpaceLayout(space.id, scene.row ? 'orbits' : 'row'))} data-testid="solar-layout" title={scene.row ? /* (space-23) plain: it is the way back, not a view that is on */ 'Back to the planets where they are, going round the Sun' : 'Side by side: the Sun and the planets in a row, their moons below them, who holds each over it (for the politics and the story rather than the orbits)'}>{scene.row ? 'Orbits' : 'Side by side'}</button>}
    <div className="hud-buttons space-look-buttons">
      {!scene.row && (!galaxy || chart) && !picture && <button className={chart ? 'on' : ''} onClick={() => (s.mode === 'present' ? store.execute((w) => cmd.setSkyLook(w, space.id, { ...(look ?? DEFAULT_SKY), chart: !chart }, chart ? 'Stars in three dimensions' : 'Stars as a flat chart')) : store.setSpaceChart(space.id, !chart))} data-testid="space-chart" title={chart ? 'Back to the stars in three dimensions' : 'A flat chart: the map seen straight down on the plane, like a map of the stars (drag to move it, right-drag to turn it)'}>Chart</button>}
      <button onClick={() => { if (store.pageNow() === 'looks') { store.set({ selection: null, multi: null, designAll: 'map' }); store.openPanel('looks'); } else store.set({ dialog: 'sky-look' }); }} data-testid="space-look" title={galaxy ? 'How the galaxy looks: its light, dust and gas as photographed; the map\'s lines, symbols and names; realms' : 'How the stars look: colours, shapes, glows, the sky, lines and names, realms'}>Look…</button>
    </div>
  </> : null;
  const finder = cat ? <StarFinder cat={cat} solar={scene.unit === 'au'} onPick={(st) => { store.set({ selection: { kind: 'star', id: st.id } }); store.setCamera(centredOn([st.x, st.y, st.z], true)); }} /> : null;

  return (
    <div className="map-wrap" ref={wrapRef}>
      <canvas ref={canvasRef} className="map-canvas" style={{ width: size.w, height: size.h, cursor: "grab" }} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onDoubleClick={onDoubleClick} onContextMenu={(e) => e.preventDefault()} data-testid="map-canvas" data-space="stars" />
      {!presentation && <QuietMenu>
        {quiet && noteLine}
        {finder}
        <div className="quiet-row">{ways}</div>
        {quiet && galaxy && render && !rendering && <div className="seg galaxy-seen">
          <button className={!picture ? 'on' : ''} onClick={() => space && store.setGalaxyMode(space.id, '3d')} data-testid="galaxy-to-3d" title="The galaxy in three dimensions, to turn round it (the render is kept)">3D view</button>
          <button className={picture ? 'on' : ''} onClick={() => space && store.setGalaxyMode(space.id, 'picture')} data-testid="galaxy-to-picture" title="The render, seen flat as the map">The render</button>
        </div>}
        {quiet && zoom}
      </QuietMenu>}
      {!presentation && calm.adds && scene.own && space && <OwnBar spaceId={space.id} />}
      {!quiet && calm.remakes && galaxy && space && <div className="galaxy-bar" onPointerDown={(e) => e.stopPropagation()}>
        <GalaxyButtons spaceId={space.id} picture={!!picture} hasRender={!!render} rendering={rendering} job={job} canRender={!!galaxyVolume()} open={renderPanel} setOpen={setRenderPanel}
            start={(scale, samples) => {
              setRenderPanel(false);
              renderGalaxy({ spaceId: space.id, galaxy, look: appearanceOf(galaxy.appearance), camera: s.camera, w: frame.w * (window.devicePixelRatio || 1), h: frame.h * (window.devicePixelRatio || 1), radius: scene.radius, scale, samples })
                .catch((e: Error) => store.toast(e.message, 'error'));
            }} viewSize={[Math.round(frame.w * (window.devicePixelRatio || 1)), Math.round(frame.h * (window.devicePixelRatio || 1))]} />
      </div>}
      {!presentation && !quiet && (
        <div className="map-hud">
          {noteLine}
          {remake}
          {zoom}
        </div>
      )}
    </div>
  );
}

/**
 * A galaxy map's own buttons (D434): its render made from the view (how large, how fine), its progress and a way to
 * stop it; and between the render, seen flat as the map, and the galaxy in three dimensions to work in.
 */
function GalaxyButtons(p: { spaceId: string; picture: boolean; hasRender: boolean; rendering: boolean; job: ReturnType<typeof galaxyRenderJob>; canRender: boolean; open: boolean; setOpen: (v: boolean) => void; start: (scale: number, samples: number) => void; viewSize: [number, number] }) {
  const [scale, setScale] = useState(2);
  const [samples, setSamples] = useState(128);
  const most = RENDER_MOST / Math.max(p.viewSize[0], p.viewSize[1]);
  const f = Math.min(scale, most), W = Math.round(p.viewSize[0] * f), H = Math.round(p.viewSize[1] * f);
  const rj = jobFor('render', p.spaceId);
  if (p.rendering && p.job) {
    return <div className="galaxy-rendering" data-testid="galaxy-rendering" data-progress={p.job.progress.toFixed(3)}>
      <span>{p.job.stage === 'preparing' ? 'Getting the galaxy ready…' : p.job.stage === 'saving' ? 'Keeping the picture with the project…' : `Rendering… ${Math.round(p.job.progress * 100)}%`}{rj ? (() => { const l = leftWords(secondsLeft(rj, performance.now())); return l ? `, ${l}` : ''; })() : ''}</span>
      <span className="galaxy-progress"><span style={{ width: `${Math.round(p.job.progress * 100)}%` }} /></span>
      {p.job.stage !== 'saving' && <button className="small" onClick={() => { if (rj) void stopJob(rj.id); }} data-testid="galaxy-render-stop" title="Stop the render (nothing is kept)">Stop</button>}
      {/* (longwork-28) The mouse does not move the view meanwhile: said, so the map does not seem frozen. */}
      <span className="muted" data-testid="galaxy-render-held">The view is held until the render is done.</span>
    </div>;
  }
  // (D499, longwork-29) One render at a time: while another map's runs, this says so, with how far and a way there,
  // instead of a Render… that would be refused.
  const other = p.job && p.job.spaceId !== p.spaceId ? p.job : null;
  return <>
    {other && !p.picture && <div className="galaxy-rendering" data-testid="galaxy-render-elsewhere">
      <span>A render of “{store.world?.get('map_space', other.spaceId)?.name ?? 'another map'}” is under way: {Math.round(other.progress * 100)}%</span>
      <button className="small" onClick={() => store.openMap(other.spaceId)} data-testid="galaxy-render-go">Go to it</button>
    </div>}
    {p.hasRender && <div className="seg galaxy-seen">
      <button className={!p.picture ? 'on' : ''} onClick={() => store.setGalaxyMode(p.spaceId, '3d')} data-testid="galaxy-to-3d" title="The galaxy in three dimensions, to turn round it, choose another view and render it again (the render is kept)">3D view</button>
      <button className={p.picture ? 'on' : ''} onClick={() => store.setGalaxyMode(p.spaceId, 'picture')} data-testid="galaxy-to-picture" title="The render, seen flat as the map">The render</button>
    </div>}
    {!p.picture && p.canRender && !other && <button className={`galaxy-render-button ${p.open ? 'on' : ''}`} onClick={() => p.setOpen(!p.open)} data-testid="galaxy-render" title="Render this view: the galaxy worked on until it looks like a photograph, kept with the project, and shown as the map">Render…</button>}
    {p.open && !p.picture && <div className="galaxy-render-panel" data-testid="galaxy-render-panel">
      <label>Size <select value={scale} onChange={(e) => setScale(Number(e.target.value))} data-testid="galaxy-render-size">
        {RENDER_SIZES.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
      </select></label>
      <label>Quality <select value={samples} onChange={(e) => setSamples(Number(e.target.value))} data-testid="galaxy-render-quality">
        {RENDER_QUALITIES.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
      </select></label>
      <div className="muted">{W.toLocaleString('en-GB')} × {H.toLocaleString('en-GB')} pixels, from this view{p.hasRender ? '; it takes the place of the render there is (undo brings it back)' : ''}.{(() => { const g = guessSeconds('render', renderUnits(W, H, samples)); return g ? ` It takes ${timeWords(g)} here.` : ''; })()}</div>
      <div className="row-buttons">
        <button className="primary small" onClick={() => p.start(scale, samples)} data-testid="galaxy-render-start">Render</button>
        <button className="small" onClick={() => p.setOpen(false)}>Cancel</button>
      </div>
    </div>}
  </>;
}

/**
 * Finding a star (D215): a box at the map's top right. What is typed is looked for in the stars' names and other names
 * (and, on a map of the solar system, the planets' and moons'); the best matches are listed, and the one chosen is
 * selected and the view brought to it.
 */
function StarFinder({ cat, solar, onPick }: { cat: StarCatalogue; solar: boolean; onPick: (st: Star) => void }) {
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const found = q.trim() ? findStars(cat, q, 8) : [];
  const pick = (st: Star | undefined) => { if (!st) return; onPick(st); setQ(''); (document.activeElement as HTMLElement | null)?.blur(); };
  return (
    <div className="space-find" onPointerDown={(e) => e.stopPropagation()}>
      <input value={q} placeholder={solar ? 'Find a planet or moon…' : 'Find a star…'} onChange={(e) => { setQ(e.target.value); setAt(0); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setAt((i) => Math.min(found.length - 1, i + 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((i) => Math.max(0, i - 1)); }
          else if (e.key === 'Enter') pick(found[at]);
          else if (e.key === 'Escape') setQ('');
        }} data-testid="space-find" />
      {q.trim() && (
        <div className="space-find-results" role="listbox">
          {found.map((st, i) => (
            <button key={st.id} role="option" aria-selected={i === at} className={i === at ? 'on' : ''} onMouseEnter={() => setAt(i)} onClick={() => pick(st)} data-testid="space-find-result">
              <b>{st.name}</b>{st.alt && st.alt !== st.name ? <span className="muted"> {st.alt}</span> : null}
              <span className="muted"> · {st.kind === 'star' || st.kind === 'planet' ? st.kind : solar ? (st.id === 0 ? 'the Sun' : st.id > 100 ? 'dwarf planet' : st.id < 10 ? 'planet' : 'moon') : `${starKind(st.spect)}, ${st.dist.toFixed(1)} ly`}</span>
            </button>
          ))}
          {!found.length && <div className="muted pad">Nothing called so.</div>}
        </div>
      )}
    </div>
  );
}
