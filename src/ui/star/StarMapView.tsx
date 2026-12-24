import { useEffect, useRef, useState } from 'react';
// (D482) The map follows the view as it moves: the joined store tells only the map (useLive) while it moves.
import { useLive as useStore, store, type MeasureEnd } from '../store.ts';
import { controlsKey } from '../keys.ts';
import {
  makeView, screenToLonLat, lonLatToScreen, standPoint, panCamera, zoomCameraAt, radiansPerPixel, lightYearsPerPixel, tiltOf, widerView, in3D, nearerBy, orbit3D, move3D, type View, type Camera,
} from '../../render-engine/camera.ts';
import { shownStars, laneShape, starRadius, starPoint, leanOf } from '../../render-engine/stars.ts';
import { SideStrip } from './SideStrip.tsx';
import { STRIP_HEIGHT } from './side-strip.ts';
import { leant, endGlide } from './depth-view.ts';
import { nearestStar, neighboursOf, starDistance, distanceFromCentreText, STAR_CLASS_NAMES, STAR_RANKS, type Star } from '../../world-model/stars.ts';
import { isStarMap, starMapSettings, lonLatToPlane, planeToLonLat } from '../../world-model/star-map.ts';
import { STAR_TOOLS, filterStars, addStarAt, deleteSelectedStars, newGroup, finishRoute, placeAt, textAt, finishRegion, deleteSelectedThing } from './tools.ts';
import { TERRITORY_TOOLS, giveStars, unclaimed, previewBorders, holderAt, standingOf, waveClick, frontArrow } from './territory.ts';
import { NEW_POWER } from '../../star-borders/plan.ts';
import { StarContextMenu } from './StarMenus.tsx';
import { ClaimContextMenu, finishTreatyLine } from './Territory.tsx';
import { isPower } from '../../star-borders/settings.ts';
import { insideRings, type Ring } from '../../star-borders/grid.ts';
import { powersOf, powerKeys, deleteNow } from './StarPanels.tsx';
import { BASE_EVENT_ID } from '../../world-model/schema.ts';
import type { PassName, RenderOptions } from '../../render-engine/map-renderer.ts';
import { DEFAULT_STAR_STYLE as DEFAULT_STYLE, STAR_PASSES as ALL_PASSES } from '../../render-engine/star-map-renderer.ts';
import { processLasso, densify, orientInteriorLeft, signedArea, splitLoops, type Pt, dedupe } from '../../render-engine/stroke.ts';
import { lonLatToVec, E7 } from '../../geo-kernel/vec.ts';
import { cameraAt, timeAt, overlaysAt, drawOverlays, newCue, type ShotSettings, type FocusCue, type Cue, type KeepClear } from '../../presentation/sequence.ts';
import { shotPasses, shotFrame } from '../../presentation/export-driver.ts';
import { saveShot, powerAt } from '../shot-edit.ts';
import { mapLook, findTheme, themeLibrary } from '../../star-look/look.ts';
import { luminance } from '../../star-look/colour.ts';
import { parseJSON } from '../../temporal-engine/engine.ts';
import { compare, fromStore, gregorian } from '../../core-time/index.ts';
import { basemapSourceOf } from '../../world-model/world-settings.ts';
import * as cmd from '../../domain/commands.ts';
import { keyWords } from '../keys.ts';
import { routeScene, type RouteStop } from '../../world-model/routes.ts';
import { scaleBarReach } from '../../render-engine/star-routes.ts';
import { frameRoomOf } from '../../star-look/frame-room.ts';
import { wheelPixels, turnBy, touchpadOn } from '../gestures.ts';
import { uiFont } from '../ui-font.ts';
import { Icon } from '../components/Icon.tsx';
import { useMapBox, useSides } from '../plan/turn.ts';
import { countriesOf, mapHere } from '../plan/ground.ts';
import { asksMenu, cursorNow, handDown, handLeaves, handMenu, handMove, handStops, handUp, planFrame, useHand } from '../plan/map-hand.ts';
import { planNow, usePlanPart } from '../plan/plan.ts';
import { mapPicture, shotPicture } from '../plan/picture.ts';
import { PlanOnMap } from '../plan/PlanOnMap.tsx';
import { PlanGuide } from '../plan/PlanGuide.tsx';

type Drag =
  | { kind: 'none' }
  /** (D671) In Plan: the hand that writes and draws (plan/map-hand.ts), or the right button pressed on a shot's picture. */
  | { kind: 'plan' } | { kind: 'press'; at: Pt }
  | { kind: 'pan'; x: number; y: number; moved: number; startX: number; startY: number; button: number; add: boolean; /** (D6000) In 3D the hand turns the map, moves it, or flies into it. */ how: 'move' | 'turn' | 'fly' }
  /** A star map being turned (sideways) and leant back into 3D (up and down). */
  | { kind: 'orbit'; x: number; y: number }
  | { kind: 'lasso'; points: Pt[] }
  | { kind: 'vertex'; vid: number; x: number; y: number; moved: number }
  /** Stars mode, Select tool with Shift held: a box (two corners) or a freehand loop that selects the stars inside. */
  | { kind: 'starSelect'; shape: 'box' | 'lasso'; points: Pt[] }
  /** Stars mode, Move tool: the stars being dragged and how far (light-years on the map). */
  | { kind: 'starMove'; ids: string[]; from: [number, number]; dx: number; dy: number; moved: number }
  /** Stars mode, Group brush: the stars touched so far, and whether they are being put in or taken out. */
  | { kind: 'groupPaint'; ids: Set<string>; member: boolean }
  /** Territory mode of a star map, Claim tool: the stars swept so far, and whether they are being released. */
  | { kind: 'claimPaint'; ids: Set<string>; release: boolean }
  /** Territory mode of a star map: a border handle, or one point of the selected treaty line, being dragged (light-years on the map). */
  | { kind: 'grip'; what: 'handle' | 'linePoint'; id: string; index: number; x: number; y: number; moved: number }
  /** The Front tool: an arrow being dragged, in light-years on the map. */
  | { kind: 'arrow'; from: [number, number]; to: [number, number]; moved: number; add: boolean }
  /** Stars mode, Move tool: a place being dragged to a new spot (light-years on the map). */
  | { kind: 'placeMove'; id: string; x: number; y: number; moved: number }
  /** (starmap-6) Stars mode: one point of the selected drawn region dragged, or the whole region by its middle (light-years). */
  | { kind: 'regionPoint'; id: string; index: number; x: number; y: number; moved: number }
  | { kind: 'regionMove'; id: string; from: [number, number]; dx: number; dy: number; moved: number };

const fmtDay = (t: Parameters<typeof gregorian.format>[0]) => gregorian.format(t, 'day');

export function currentShot(): ShotSettings | null {
  const w = store.world;
  if (!w || !store.shotId) return null;
  const row = w.get('sequence', store.shotId);
  return row ? parseJSON<ShotSettings | null>(row.settings, null) : null;
}

/** The frame rectangle of a shot inside the viewport (letterboxed). */
export function frameRect(shot: ShotSettings, w: number, h: number) {
  const aspect = shot.width / shot.height;
  let fw = w - 24, fh = fw / aspect;
  if (fh > h - 24) { fh = h - 24; fw = fh * aspect; }
  return { x: (w - fw) / 2, y: (h - fh) / 2, w: Math.max(1, fw), h: Math.max(1, fh) };
}

/** The box or loop being dragged round stars. */
function selectionOutline(ctx: CanvasRenderingContext2D, d: { shape: 'box' | 'lasso'; points: Pt[] }): void {
  if (d.points.length < 2) return;
  ctx.save();
  ctx.strokeStyle = '#ffd166'; ctx.fillStyle = 'rgba(255,209,102,0.12)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
  ctx.beginPath();
  if (d.shape === 'box') ctx.rect(d.points[0][0], d.points[0][1], d.points[1][0] - d.points[0][0], d.points[1][1] - d.points[0][1]);
  else { ctx.moveTo(d.points[0][0], d.points[0][1]); for (const q of d.points.slice(1)) ctx.lineTo(q[0], q[1]); ctx.closePath(); }
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function MapView() {
  const s = useStore();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hudButtons = useRef<HTMLDivElement | null>(null);
  // (D666) The size of the map's box, and what it shows beyond the frame Work gives it (in Plan), as on the main map.
  const box = useMapBox(wrapRef, 800, 600), size = box, plan = useSides().on;
  const drag = useRef<Drag>({ kind: 'none' });
  const [polygon, setPolygon] = useState<Pt[]>([]);
  const [cursor, setCursor] = useState<Pt | null>(null);
  const [hoverVertex, setHoverVertex] = useState<number | null>(null);
  const [hover, setHover] = useState<{ id: string; x: number; y: number; strip?: boolean } | null>(null);
  // (starmap-13) A thing just made, or asked to be renamed, has its name typed in a small box beside it on the map.
  const [naming, setNaming] = useState<{ kind: string; id: string } | null>(null);
  const askedName = useRef(s.focusName);
  const [, force] = useState(0);
  const presentation = s.mode === 'present';
  const shot = presentation ? currentShot() : null;
  // A star map has its own workspace: Stars mode edits the stars, Territory mode has the drawing
  // tools a planet has, and Style mode only looks.
  const starCfg = starMapSettings(s.world?.get('map_space', s.spaceId));
  const scene = s.scene;
  const starsMode = !!starCfg && !presentation && s.starMode === 'stars';
  const styleMode = !!starCfg && !presentation && s.starMode === 'style';
  const territoryMode = !!starCfg && !presentation && s.starMode === 'territory';
  const tool = starsMode || styleMode ? 'select' : s.tool;
  /** The borders worked out from the stars, for pointing at handles, treaty lines and territories. */
  const borders = territoryMode ? s.borders : null;
  const measuring = (starsMode && s.starTool === 'measure') || (territoryMode && tool === 'measure');
  /** The stars that can be pointed at: those drawn, with the hidden ones too while they are shown as ghosts. */
  const pickable = starCfg ? shownStars(scene, starCfg, starsMode && s.showHiddenStars) : [];
  const hoverStar = hover ? scene.byId.get(hover.id) ?? null : null;

  // The side strip of a star map takes its room from the bottom of the map.
  const stripOn = !!starCfg && !presentation && s.sideStrip;
  const mapH = Math.max(50, size.h - (stripOn ? STRIP_HEIGHT : 0));
  // (Work's own frame: the camera, the scale and every place stay those of it on either side.)
  const { left, top, right, bottom } = box.room, fw = Math.max(50, size.w - left - right), fh = Math.max(50, mapH - top - bottom);
  useEffect(() => { if (store.mode === 'world') store.setMapSize(fw, fh); }, [fw, fh]);

  // The region of the canvas where the map is drawn, and the camera used.
  const frame = shot ? frameRect(shot, fw, fh) : { x: 0, y: 0, w: size.w, h: mapH };
  if (shot) { frame.x += left; frame.y += top; }
  const camera: Camera = shot ? (s.presentCamera ?? cameraAt(shot, s.shotFrame)) : s.camera;
  const view: View = shot ? makeView(camera, frame.w, frame.h) : widerView(makeView(camera, fw, fh), { left, top, right: size.w - fw - left, bottom: mapH - fh - top });
  const time = shot ? timeAt(shot, s.shotFrame) : s.time;
  // (D671) In Plan the map, or the shot's picture, is written and drawn on (not the Timeline's small one); (D672) it shows the
  // powers of the note in hand where that has changed them.
  const canPlan = s.pageNow() !== 'timeline', planDraws = plan && canPlan, planPic = shot ? shotPicture(frame, s.shotId!) : mapPicture(view);
  const writtenName = useHand((h) => (h.box?.kind === 'name' ? h.box.id : null));
  usePlanPart(mapHere);
  useEffect(() => () => planFrame(null, canvasRef), []);
  // (D6000) In 3D, what lies on the map may be shown from the last sheets drawn while the view moves; a calm frame follows.
  const drawnFor = useRef<Camera | null>(null), calm = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** (D6016) What the shot's picture was last drawn for (its camera's values: a shot's camera is a new one at every drawing). */
  const shotDrawn = useRef('');
  useEffect(() => () => { clearTimeout(calm.current); endGlide(); }, []);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !s.world || !s.engine || !s.spaceId) return;
    const dpr = window.devicePixelRatio || 1;
    if (c.width !== Math.round(size.w * dpr) || c.height !== Math.round(mapH * dpr)) {
      c.width = Math.round(size.w * dpr);
      c.height = Math.round(mapH * dpr);
    }
    const ctx = c.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.setTransform(dpr, 0, 0, dpr, frame.x * dpr, frame.y * dpr);
    // (A star map never has the Earth's map under it, D482.)
    const basemap = null;
    const moved = !!drawnFor.current && drawnFor.current !== camera;
    const moving = !!view.deep && (moved || (!!shot && s.playing));
    drawnFor.current = camera;
    clearTimeout(calm.current);
    let opts: RenderOptions | undefined;
    let dateRoom: KeepClear | null = null, shotMoved = false;
    try {
      if (shot) {
        // A shot is drawn exactly as it is exported: its layers, look and cues for this frame, on its own timeline.
        const plan = shotFrame(s.world, shot, s.shotFrame, shotPasses(shot, ALL_PASSES, shot.transparent), shot.transparent);
        // (D6016) Deep space on the shot's picture is the live map's own: coarse while the shot plays or its camera is moved, the fine one once it rests.
        const camKey = JSON.stringify([camera, frame.w, frame.h]);
        shotMoved = s.playing || (!!shotDrawn.current && shotDrawn.current !== camKey);
        shotDrawn.current = camKey;
        s.renderer.render(ctx, view, s.world, s.engineFor(shot.branch), s.spaceId, time, { ...plan.opts, ...(moving ? { moving } : {}), deepSpace: { moving: shotMoved } });
        // (D6009) The date keeps clear of a look's frame and of its panels, as in the exported picture.
        if (shot.overlays.some((o) => o.kind === 'date')) dateRoom = s.renderer.stars.keepClear(view, s.world, s.engineFor(shot.branch), s.spaceId, time, plan.opts);
      } else {
        const layers = s.world.all('layer').filter((l) => l.space_id === s.spaceId && l.kind === 'partition' && l.visible).sort((a, b) => a.sort_order - b.sort_order).map((l) => l.id);
        const picked = s.selection?.kind === 'handle' || s.selection?.kind === 'treaty' ? s.selection.id : null;
        const planned = planDraws ? countriesOf(mapHere(planNow())) : null;
        opts = {
          passes: new Set<PassName>(ALL_PASSES.filter((p) => p !== 'callouts')), transparent: false, layerIds: layers, basemap,
          showHiddenStars: starsMode && s.showHiddenStars, referenceBorders: s.referenceBorders,
          borderPreview: s.borderPreview, borderAids: territoryMode && !plan ? { selected: picked } : null,
          borderPlan: planDraws ? null : s.planView,
          borderGhost: s.starCompare.ghost ? s.starCompare.at : null,
          borderCompare: s.starCompare.gains && s.starCompare.at ? { since: s.starCompare.at, power: s.selection?.kind === 'entity' && isPower(s.world.get('entity', s.selection.id)) ? s.selection.id : null } : null,
          lookPreview: s.lookPreview, moving, plan: planned && { layer: planned.map.layer, borders: planned.borders() }, naming: planDraws ? writtenName : null,
          // (D6005) The live map is where Deep space is drawn; a coarser picture while the view moves, the fine one once it rests.
          deepSpace: { moving: moved, bits: true },
        };
        s.renderer.render(ctx, view, planned?.world ?? s.world, planned?.engine ?? s.engine, s.spaceId, time, opts);
      }
    } catch (e) {
      console.error(e);
    }
    planFrame(planDraws ? { pic: planPic, ...(shot ? { moves: 'still' } : { view, opts, moves: in3D(camera) ? 'turns' : undefined }) } : null, canvasRef);
    // (D6013) At rest Deep space in 3D is finished over a few frames: the next one follows at once, unless the hand moves on.
    const unfinished = !moved && !shot && s.renderer.stars.lastUnfinished;
    if (unfinished || ((moving || shotMoved || (moved && !shot)) && s.renderer.stars.lastApproximate)) calm.current = setTimeout(() => { drawnFor.current = null; force((n) => n + 1); }, unfinished ? 20 : 160);
    if (shot) {
      drawOverlays(ctx, frame.w, frame.h, overlaysAt(shot, s.shotFrame, time, undefined, undefined, s.pageNow() === 'shots' && !s.playing), frame.w / 1920, DEFAULT_STYLE.font, undefined, dateRoom);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(frame.x - 0.5, frame.y - 0.5, frame.w + 1, frame.h + 1);
      return;
    }
    drawEditingOverlay(ctx, view);
    // (D6020) The zoom buttons stand clear of the key and every other panel the map has just drawn in their corner.
    clearOfPanels(hudButtons.current, c, s.renderer.stars.lastFurniture, frame, s.renderer.stars.lastPanels?.inset ?? 0);
  });

  /** One lane-like curve between two stars in the editing overlay, with its real distance. */
  function overlayLane(ctx: CanvasRenderingContext2D, v: View, a: Star, b: Star, colour: string, dashed: boolean, label = true) {
    const p = starPoint(v, a), q = starPoint(v, b);
    if (!p || !q) return;
    // As on the map itself: arcs show depth from above, and flatten out as the map is laid back.
    const sh = laneShape(a, b, p[0], p[1], q[0], q[1], (1 - leanOf(v)) / lightYearsPerPixel(v), true);
    ctx.save();
    ctx.strokeStyle = colour; ctx.lineWidth = 1.2; ctx.setLineDash(dashed ? [5, 4] : []);
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.quadraticCurveTo(sh.cx, sh.cy, q[0], q[1]); ctx.stroke();
    ctx.setLineDash([]);
    if (!label) { ctx.restore(); return; }
    ctx.font = uiFont(11, 600); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const text = `${sh.distance.toFixed(1)} ly`, x = sh.ax + sh.nx * 9, y = sh.ay + sh.ny * 9;
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(5,7,15,0.9)'; ctx.strokeText(text, x, y);
    ctx.fillStyle = colour; ctx.fillText(text, x, y);
    ctx.restore();
  }

  /** Where a measurement's end is on the map (light-years), and its star if it is one. */
  function measureEnd(m: MeasureEnd): { x: number; y: number; star: Star | null } | null {
    if ('starId' in m) { const st = scene.byId.get(m.starId); return st ? { x: st.x, y: st.y, star: st } : null; }
    return { x: m.x, y: m.y, star: null };
  }

  function ring(ctx: CanvasRenderingContext2D, v: View, star: Pick<Star, 'lon' | 'lat' | 'height' | 'absMag' | 'rank'>, colour: string, width: number, grow = 6, dash: number[] = []) {
    const p = starPoint(v, star);
    if (!p) return;
    ctx.save();
    ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.setLineDash(dash);
    ctx.beginPath(); ctx.arc(p[0], p[1], starRadius(star.absMag, v.camera.zoom, star.rank) * v.unit * Math.sqrt(nearerBy(v, star.lon, star.lat, star.height)) + grow, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  function drawStarOverlay(ctx: CanvasRenderingContext2D, v: View) {
    if (!starCfg) return;
    const d = drag.current;
    const selected = s.starIds.map((id) => scene.byId.get(id)).filter((x): x is Star => !!x);
    // One selected star: arcs to the stars that are really near it (not merely near it on the map).
    if (starsMode && selected.length === 1 && s.starNeighbourRange > 0 && d.kind !== 'starMove') {
      // Every neighbour gets its arc; the nearest few also get their distance, so the labels stay readable.
      neighboursOf(pickable, selected[0], s.starNeighbourRange).filter((n) => n.distance > 0.05).slice(0, 40)
        .forEach((n, i) => overlayLane(ctx, v, selected[0], n.star, 'rgba(255,209,102,0.85)', true, i < 8));
    }
    // Style mode: what is being styled is ringed.
    if (styleMode) {
      for (const st of selected) ring(ctx, v, st, '#ffd166', 2);
      const g = s.selection?.kind === 'starGroup' ? scene.groupById.get(s.selection.id) : null;
      if (g) for (const id of g.members) { const st = scene.byId.get(id); if (st) ring(ctx, v, st, g.color, 2, 9, [4, 3]); }
    }
    // The stars of the group being inspected, in the group's colour.
    if (starsMode && s.selection?.kind === 'starGroup') {
      const g = scene.groupById.get(s.selection.id);
      if (g) for (const id of g.members) { const st = scene.byId.get(id); if (st) ring(ctx, v, st, g.color, 2, 9, [4, 3]); }
    }
    if (starsMode) {
      const moving = d.kind === 'starMove' ? new Set(d.ids) : null;
      for (const st of selected) {
        if (moving?.has(st.id) && d.kind === 'starMove') {
          // The star's new place while it is being dragged, with a line back to where it was.
          const [lon, lat] = planeToLonLat(st.x + d.dx, st.y + d.dy);
          const from = starPoint(v, st), to = starPoint(v, { lon, lat, height: st.height });
          if (from && to) { ctx.save(); ctx.strokeStyle = 'rgba(255,209,102,0.6)'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(from[0], from[1]); ctx.lineTo(to[0], to[1]); ctx.stroke(); ctx.restore(); }
          ring(ctx, v, { ...st, lon, lat }, '#ffd166', 2);
          if (to) { ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(to[0], to[1], 2.5, 0, Math.PI * 2); ctx.fill(); }
        } else ring(ctx, v, st, '#ffd166', 2);
      }
      if (d.kind === 'groupPaint') {
        const g = s.brushGroupId ? scene.groupById.get(s.brushGroupId) : null;
        for (const id of d.ids) { const st = scene.byId.get(id); if (st) ring(ctx, v, st, d.member ? g?.color ?? '#7bdcb5' : '#ff8a8a', 2.5, 9, d.member ? [] : [3, 3]); }
      }
      if (d.kind === 'starSelect') selectionOutline(ctx, d);
      if (hoverStar && d.kind === 'none' && !s.starIds.includes(hoverStar.id)) ring(ctx, v, hoverStar, 'rgba(255,255,255,0.7)', 1.2);
    }
    // (starmap-32) The lanes the Join stars window would lay, drawn faintly while it is open.
    if (s.networkPreview) for (const [a, b] of s.networkPreview.slice(0, 600)) { const p = scene.byId.get(a), q = scene.byId.get(b); if (p && q) overlayLane(ctx, v, p, q, 'rgba(143,208,255,0.55)', true, false); }
    // A star pointed at in the side strip is ringed on the map, whatever the mode.
    if (hoverStar && hover?.strip) ring(ctx, v, hoverStar, '#ffffff', 2, 9);
    // What is selected among routes, places and regions, outlined over the picture.
    if ((starsMode || styleMode) && s.selection && (s.selection.kind === 'route' || s.selection.kind === 'place' || s.selection.kind === 'region')) {
      const sel = s.selection;
      ctx.save();
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      if (sel.kind === 'route') {
        const r = s.renderer.lastRoutes.find((x) => x.id === sel.id);
        if (r && r.pts.length > 1) { ctx.beginPath(); r.pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke(); }
      } else if (sel.kind === 'place') {
        const pl = s.renderer.lastPlaces.find((x) => x.id === sel.id);
        if (pl) { ctx.beginPath(); ctx.arc(pl.x, pl.y, pl.r + 6, 0, Math.PI * 2); ctx.stroke(); }
      } else {
        const rg = s.renderer.lastRegions.find((x) => x.id === sel.id);
        if (rg) { ctx.beginPath(); rg.ring.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); ctx.stroke(); }
      }
      ctx.restore();
    }
    // (starmap-6) The selected drawn region's points, to be dragged; while dragged, its new outline.
    const rg = drawnRegion();
    if (rg) {
      const scr = rg.points.map((q) => lonLatToScreen(v, ...planeToLonLat(q[0], q[1]))).filter((q): q is [number, number] => !!q);
      ctx.save();
      if (d.kind === 'regionPoint' || d.kind === 'regionMove') {
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
        ctx.beginPath(); scr.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.fillStyle = '#0a1016'; ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.5;
      for (const q of scr) { ctx.beginPath(); ctx.rect(q[0] - 3.5, q[1] - 3.5, 7, 7); ctx.fill(); ctx.stroke(); }
      ctx.restore();
    }
    // A route being laid: its stops so far, and the next stretch to the pointer.
    if (starsMode && s.starTool === 'route' && s.routeDraft.length) {
      const pts = s.routeDraft.map((st) => ('star' in st ? scene.byId.get(st.star) : null) ?? ('x' in st ? { x: st.x, y: st.y, height: 0 } : null)).filter((q): q is { x: number; y: number; height: number } => !!q);
      const next = hoverStar ? { x: hoverStar.x, y: hoverStar.y, height: hoverStar.height } : cursor ? (() => { const pl = planeAt(cursor); return pl ? { x: pl[0], y: pl[1], height: 0 } : null; })() : null;
      const scr = [...pts, ...(next ? [next] : [])].map((q) => standPoint(v, ...planeToLonLat(q.x, q.y), q.height)).filter((q): q is [number, number] => !!q);
      ctx.save();
      ctx.strokeStyle = '#8fd0ff'; ctx.fillStyle = '#8fd0ff'; ctx.lineWidth = 2;
      ctx.beginPath(); scr.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke();
      for (const q of scr.slice(0, pts.length)) { ctx.beginPath(); ctx.arc(q[0], q[1], 4, 0, Math.PI * 2); ctx.fill(); }
      const a = s.routeDraft[s.routeDraft.length - 1], from = 'star' in a ? scene.byId.get(a.star) : null;
      if (from && hoverStar && hoverStar.id !== from.id) overlayLane(ctx, v, from, hoverStar, '#8fd0ff', true);
      ctx.restore();
    }
    // A region being drawn: its points so far, closed back to the first; or the stars it will wrap.
    if (starsMode && s.starTool === 'region') {
      for (const id of s.regionStars) { const st = scene.byId.get(id); if (st) ring(ctx, v, st, '#c9a2ff', 2, 8, [4, 3]); }
      if (s.regionDraft.length) {
        const pts = [...s.regionDraft, ...(cursor ? [planeAt(cursor)].filter((q): q is [number, number] => !!q) : [])];
        const scr = pts.map((q) => lonLatToScreen(v, ...planeToLonLat(q[0], q[1]))).filter((q): q is [number, number] => !!q);
        ctx.save();
        ctx.strokeStyle = '#c9a2ff'; ctx.fillStyle = 'rgba(201,162,255,0.12)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
        ctx.beginPath(); scr.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.setLineDash([]); ctx.fillStyle = '#c9a2ff';
        for (const q of scr.slice(0, s.regionDraft.length)) { ctx.beginPath(); ctx.arc(q[0], q[1], 3.5, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      }
    }
    // A place being moved.
    if (starsMode && d.kind === 'placeMove') {
      const q = lonLatToScreen(v, ...planeToLonLat(d.x, d.y));
      if (q) { ctx.save(); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q[0], q[1], 9, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
    }
    // A measurement: a straight line on the map between its two ends, with the distance written on it.
    if (measuring && s.measure.length) {
      const a = measureEnd(s.measure[0]);
      const end = s.measure[1] ? measureEnd(s.measure[1]) : hoverStar ? { x: hoverStar.x, y: hoverStar.y, star: hoverStar } : cursor ? (() => { const pl = planeAt(cursor); return pl ? { x: pl[0], y: pl[1], star: null } : null; })() : null;
      if (a) {
        const p = standPoint(v, ...planeToLonLat(a.x, a.y), a.star?.height ?? 0);
        if (p) { ctx.fillStyle = '#9be7ff'; ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, Math.PI * 2); ctx.fill(); }
        const q = end ? standPoint(v, ...planeToLonLat(end.x, end.y), end.star?.height ?? 0) : null;
        if (p && q && end) {
          ctx.save();
          ctx.strokeStyle = '#9be7ff'; ctx.lineWidth = 1.6; ctx.setLineDash(s.measure[1] ? [] : [5, 4]);
          ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath(); ctx.arc(q[0], q[1], 3.5, 0, Math.PI * 2); ctx.fill();
          const onMap = Math.hypot(a.x - end.x, a.y - end.y);
          const text = a.star && end.star ? `${starDistance(a.star, end.star).toFixed(2)} ly` : `${onMap.toFixed(2)} ly on the map`;
          ctx.font = uiFont(12, 600); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2 - 11;
          ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(5,7,15,0.92)'; ctx.strokeText(text, mx, my);
          ctx.fillStyle = '#9be7ff'; ctx.fillText(text, mx, my);
          ctx.restore();
        }
      }
    }
  }

  /** Territory mode of a star map: what is selected, what the tool in hand is about to do. */
  function drawTerritoryOverlay(ctx: CanvasRenderingContext2D, v: View) {
    if (!territoryMode) return;
    const w = s.world!, d = drag.current;
    const at = (x: number, y: number) => lonLatToScreen(v, ...planeToLonLat(x, y));
    const outline = (rings: Ring[]) => {
      ctx.save();
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.lineJoin = 'round';
      ctx.beginPath();
      for (const r of rings) {
        let started = false;
        for (let i = 0; i < r.length; i += 2) { const p = at(r[i], r[i + 1]); if (!p) continue; if (started) ctx.lineTo(p[0], p[1]); else { ctx.moveTo(p[0], p[1]); started = true; } }
        ctx.closePath();
      }
      ctx.stroke();
      ctx.restore();
    };
    // The selected power or neutral zone: its outline as worked out for this date.
    if (borders && s.selection?.kind === 'entity') {
      const id = s.selection.id;
      const rings = borders.powerById.get(id)?.territory.rings ?? borders.zones.find((z) => z.id === id)?.rings;
      if (rings) outline(rings);
    }
    if (borders && s.selection?.kind === 'alliance') { const a = borders.alliances.find((x) => x.id === (s.selection as { id: string }).id); if (a) outline(a.rings); }
    const paint = s.paintValue ? w.get('entity', s.paintValue) : null;
    const colour = isPower(paint) ? paint!.color : '#ffffff';
    if (tool === 'claim') {
      if (d.kind === 'claimPaint') for (const id of d.ids) { const st = scene.byId.get(id); if (st) ring(ctx, v, st, d.release || !isPower(paint) ? '#ff8a8a' : colour, 2.5, 9, d.release || !isPower(paint) ? [3, 3] : []); }
      else if (hoverStar) ring(ctx, v, hoverStar, colour, 1.6, 8);
      if (s.claim.brush > 0 && cursor) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(cursor[0], cursor[1], s.claim.brush, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }
    if ((tool === 'select' || tool === 'wave') && hoverStar && d.kind === 'none') ring(ctx, v, hoverStar, 'rgba(255,255,255,0.7)', 1.2);
    drawPlanOverlay(ctx, v);
    if (territoryMode && d.kind === 'starSelect') selectionOutline(ctx, d);
    // A treaty line being drawn: its points so far, and on to the pointer.
    if (tool === 'treaty' && s.treatyDraft.length) {
      const pts = s.treatyDraft.map(([x, y]) => at(x, y)).filter((p): p is [number, number] => !!p);
      ctx.save();
      ctx.strokeStyle = '#ffe9a6'; ctx.fillStyle = '#ffe9a6'; ctx.lineWidth = 2; ctx.setLineDash([8, 5]);
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      if (cursor) ctx.lineTo(cursor[0], cursor[1]);
      ctx.stroke();
      for (const p of pts) { ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
  }

  /** The open history-writing tool, marked on the map: the stars it changes in the order they change, and what it was given (a starting star, arrows, a line). */
  function drawPlanOverlay(ctx: CanvasRenderingContext2D, v: View) {
    const pv = s.planView, d = drag.current, w = s.world!;
    const at = (x: number, y: number) => lonLatToScreen(v, ...planeToLonLat(x, y));
    const arrow = (a: [number, number], b: [number, number], colour: string) => {
      const p = at(a[0], a[1]), q = at(b[0], b[1]);
      if (!p || !q) return;
      const ang = Math.atan2(q[1] - p[1], q[0] - p[0]), head = 13;
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const [style, width] of [['rgba(8,10,18,0.75)', 6], [colour, 2.6]] as const) {
        ctx.strokeStyle = style; ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
        ctx.moveTo(q[0] - head * Math.cos(ang - 0.45), q[1] - head * Math.sin(ang - 0.45)); ctx.lineTo(q[0], q[1]); ctx.lineTo(q[0] - head * Math.cos(ang + 0.45), q[1] - head * Math.sin(ang + 0.45));
        ctx.stroke();
      }
      ctx.restore();
    };
    if (d.kind === 'arrow' && d.moved > 2) arrow(d.from, d.to, '#ffd166');
    if (!pv) return;
    const plan = pv.plan, r = plan.recipe;
    if (r.kind === 'front') for (const a of r.arrows) arrow([a[0], a[1]], [a[2], a[3]], '#ffd166');
    if (r.kind === 'cession' && r.line.length > 1) {
      const pts = r.line.map(([x, y]) => at(x, y)).filter((p): p is [number, number] => !!p);
      ctx.save();
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.stroke();
      ctx.restore();
    }
    const origin = r.kind === 'wave' ? scene.byId.get(r.origin) : r.kind === 'retreat' ? scene.byId.get(r.towards) : null;
    if (origin) { ring(ctx, v, origin, '#ffd166', 2.2, 10); ring(ctx, v, origin, '#ffd166', 1.2, 15, [3, 3]); }
    // Each star the plan changes: ringed in its new holder's colour (a broken ring until the map's date reaches its turn), numbered in order.
    const numbered = plan.order.length <= 80 && plan.order.some((o) => compare(o.at, plan.start) !== 0);
    ctx.save();
    ctx.font = uiFont(11, 600);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    plan.order.forEach((o, i) => {
      const st = scene.byId.get(o.star);
      if (!st) return;
      const colour = o.value === NEW_POWER ? plan.newPower?.color ?? '#ffffff' : o.value ? w.get('entity', o.value)?.color ?? '#ffffff' : '#ff8a8a';
      const done = compare(o.at, time) <= 0;
      ring(ctx, v, st, colour, done ? 2.4 : 1.6, 9, done && o.value ? [] : [3, 3]);
      const p = numbered ? starPoint(v, st) : null;
      if (p) {
        const label = String(i + 1);
        ctx.fillStyle = 'rgba(8,10,18,0.8)';
        ctx.beginPath(); ctx.arc(p[0] + 14, p[1] - 12, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffe9a6';
        ctx.fillText(label, p[0] + 14, p[1] - 11.5);
      }
    });
    ctx.restore();
  }

  function drawEditingOverlay(ctx: CanvasRenderingContext2D, v: View) {
    if (plan) return;
    const w = s.world!, arr = w.arrangement(s.spaceId);
    drawStarOverlay(ctx, v);
    drawTerritoryOverlay(ctx, v);
    // Selected owner: outline its territory at the current date.
    if (s.selection?.kind === 'entity' && s.layerId && !(borders && (borders.powerById.has(s.selection.id) || borders.zones.some((z) => z.id === (s.selection as { id: string }).id)))) {
      const states = s.engine!.partitionState(s.spaceId, s.layerId, s.time);
      const p = new Path2D();
      let any = false;
      for (const [f, st] of states) if (st.value === s.selection.id) {
        // (D6000) In 3D the outline is taken point by point to where the map shows it.
        if (v.deep) for (const ring of arr.faceRingsLonLat(f)) { ring.forEach((q, i) => { const c = lonLatToScreen(v, q[0], q[1]); if (c) { if (i) p.lineTo(c[0], c[1]); else p.moveTo(c[0], c[1]); } }); p.closePath(); }
        else p.addPath(s.renderer.stars.facePath(v, arr, f));
        any = true;
      }
      if (any) { ctx.save(); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 4]); ctx.stroke(p); ctx.restore(); }
    }
    if (s.selection?.kind === 'point') {
      const p = lonLatToScreen(v, s.selection.lon, s.selection.lat);
      if (p) { ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, Math.PI * 2); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke(); }
    }
    if (tool === 'vertex') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      let n = 0;
      for (const vr of arr.vertices.values()) {
        const p = lonLatToScreen(v, vr.lon / E7, vr.lat / E7);
        if (!p || p[0] < -5 || p[1] < -5 || p[0] > v.width + 5 || p[1] > v.height + 5) continue;
        if (++n > 6000) break;
        ctx.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3);
      }
      const hv = drag.current.kind === 'vertex' ? drag.current.vid : hoverVertex;
      if (hv !== null && arr.vertices.has(hv)) {
        const r = arr.vertices.get(hv)!;
        let p = lonLatToScreen(v, r.lon / E7, r.lat / E7);
        if (drag.current.kind === 'vertex' && cursor) p = cursor;
        if (p) {
          ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
          ctx.strokeRect(p[0] - 5, p[1] - 5, 10, 10);
          if (drag.current.kind === 'vertex') {
            for (const sid of arr.segments.values()) {
              if (sid.a !== hv && sid.b !== hv) continue;
              const o = arr.vertices.get(sid.a === hv ? sid.b : sid.a)!;
              const q = lonLatToScreen(v, o.lon / E7, o.lat / E7);
              if (q) { ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(p[0], p[1]); ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]); }
            }
          }
        }
      }
    }
    const pts = drag.current.kind === 'lasso' ? drag.current.points : polygon.length ? [...polygon, ...(cursor ? [cursor] : [])] : null;
    if (pts && pts.length > 1) {
      const owner = s.paintValue ? w.get('entity', s.paintValue) : null;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
      ctx.closePath();
      ctx.fillStyle = (owner?.color ?? '#ffffff') + '55';
      ctx.fill();
      ctx.strokeStyle = owner?.color ?? '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      if (polygon.length) for (const p of polygon) { ctx.fillStyle = '#fff'; ctx.fillRect(p[0] - 3, p[1] - 3, 6, 6); }
    }
  }

  useEffect(() => {
    if (s.focusName === askedName.current) return;
    askedName.current = s.focusName;
    const sel = s.selection;
    if (!starsMode || !sel) { setNaming(null); return; }
    if (sel.kind === 'stars' && sel.ids.length === 1) setNaming({ kind: 'star', id: sel.ids[0] });
    else if (sel.kind === 'place' || sel.kind === 'region' || sel.kind === 'starGroup') setNaming({ kind: sel.kind, id: sel.id });
    else setNaming(null);
  });
  /** Where the name box of the thing being named sits on the map, its name, and how a new name is saved. */
  function nameSpot(): { x: number; y: number; name: string; save: (v: string) => void; words: boolean } | null {
    if (!naming || !s.world || !starsMode) return null;
    const sel = s.selection;
    const still = sel && (naming.kind === 'star' ? sel.kind === 'stars' && sel.ids.length === 1 && sel.ids[0] === naming.id : sel.kind === naming.kind && 'id' in sel && sel.id === naming.id);
    if (!still) return null;
    const things = routeScene(s.world, s.spaceId);
    if (naming.kind === 'star') {
      const st = scene.byId.get(naming.id), q = st ? starPoint(view, st) : null;
      return st && q ? { x: q[0], y: q[1], name: st.name, words: false, save: (name) => store.execute((w) => cmd.updateStars(w, [st.id], { name })) } : null;
    }
    if (naming.kind === 'place') {
      const pl = things.placeById.get(naming.id), q = s.renderer.lastPlaces.find((x) => x.id === naming.id);
      if (!pl || !q) return null;
      return pl.kind === 'text'
        ? { x: q.x, y: q.y, name: pl.text, words: true, save: (text) => store.execute((w) => cmd.updatePlace(w, pl.id, { text })) }
        : { x: q.x, y: q.y, name: pl.name, words: false, save: (name) => store.execute((w) => cmd.updatePlace(w, pl.id, { name })) };
    }
    if (naming.kind === 'region') {
      const rg = things.regionById.get(naming.id), q = s.renderer.lastRegions.find((x) => x.id === naming.id);
      if (!rg || !q || !q.ring.length) return null;
      const cx = q.ring.reduce((a, p) => a + p[0], 0) / q.ring.length, cy = q.ring.reduce((a, p) => a + p[1], 0) / q.ring.length;
      return { x: cx, y: cy, name: rg.name, words: false, save: (name) => store.execute((w) => cmd.updateRegion(w, rg.id, { name })) };
    }
    const g = scene.groupById.get(naming.id);
    if (!g) return null;
    const pts = [...g.members].slice(0, 60).map((id) => scene.byId.get(id)).map((st) => (st ? starPoint(view, st) : null)).filter((q): q is [number, number] => !!q);
    if (!pts.length) return null;
    return { x: pts.reduce((a, p) => a + p[0], 0) / pts.length, y: Math.min(...pts.map((p) => p[1])), name: g.name, words: false, save: (name) => store.execute((w) => cmd.updateStarGroup(w, g.id, { name })) };
  }
  const spot = nameSpot();

  const local = (e: { clientX: number; clientY: number }): Pt => {
    const r = canvasRef.current!.getBoundingClientRect();
    return [e.clientX - r.left - frame.x, e.clientY - r.top - frame.y];
  };
  /** (D671) ... and where the plan's hand is: on the whole box, a shot's picture lying in it. */
  const onPlan = (e: { clientX: number; clientY: number }): Pt => { const p = local(e); return [p[0] + frame.x, p[1] + frame.y]; };

  function finishShape(screenRings: Pt[][], originScreen: Pt) {
    const w = store.world!;
    const rings: ReturnType<typeof lonLatToVec>[][] = [];
    for (const r of screenRings) {
      const ll = r.map((p) => screenToLonLat(view, p[0], p[1]));
      if (ll.some((x) => !x)) { store.toast('Part of the shape is outside the map. Draw inside the map area.', 'refusal'); return; }
      // (D6001) Seen from below the map is the other way round, and so is a ring drawn on it.
      const ring = (ll as [number, number][]).map(([lo, la]) => lonLatToVec(lo, la));
      rings.push(view.deep && view.deep.toward[2] < 0 ? ring.reverse() : ring);
    }
    if (!rings.length) { store.toast('The shape is too small. Zoom in or draw a larger area.', 'refusal'); return; }
    const origin = screenToLonLat(view, originScreen[0], originScreen[1]) ?? [0, 0];
    const sample = interiorSample(screenRings[0]);
    const sampleLL = sample ? screenToLonLat(view, sample[0], sample[1]) : null;
    const layerId = store.layerId;
    if (!layerId) { store.toast('This map has no layer for countries.', 'refusal'); return; }
    if (store.recordEventId) {
      const ev = w.get('event', store.recordEventId);
      if (!ev) return;
      const start = fromStore(ev.start_day, ev.start_ms);
      const at = compare(store.time, start) > 0 ? store.time : null;
      store.execute((world, engine) => cmd.paintTerritory(world, engine, {
        spaceId: store.spaceId, layerId, rings, value: store.paintValue, snap: snapRadians(), mode: { kind: 'new', eventId: ev.id, at },
      }));
      return;
    }
    store.set({ pending: { kind: 'paint', spaceId: store.spaceId, layerId, rings, value: store.paintValue, sample: sampleLL, origin, snap: snapRadians() } });
  }

  const snapRadians = () => Math.max(5e-9, 4 * radiansPerPixel(view));

  /** The corner of a drawn area under the pointer (in 3D, by where the picture shows it). */
  function vertexAt(p: Pt): number | null {
    const arr = s.world!.arrangement(s.spaceId);
    if (!view.deep) {
      const ll = screenToLonLat(view, p[0], p[1]);
      return ll ? arr.nearestVertex(lonLatToVec(ll[0], ll[1]), 8 * radiansPerPixel(view)) : null;
    }
    let best: number | null = null, bd = 8;
    for (const [id, vr] of arr.vertices) {
      const q = lonLatToScreen(view, vr.lon / E7, vr.lat / E7), d = q ? Math.hypot(q[0] - p[0], q[1] - p[1]) : Infinity;
      if (d < bd) { bd = d; best = id; }
    }
    return best;
  }

  /** The place on a star map under a screen point, in light-years (null off the map or on a planet). */
  function planeAt(p: Pt): [number, number] | null {
    const ll = starCfg ? screenToLonLat(view, p[0], p[1]) : null;
    return ll ? lonLatToPlane(ll[0], ll[1]) : null;
  }

  /** The star under the pointer on a star map (its details are shown beside it). */
  function starAt(p: Pt): Star | null {
    if (view.tilt) {
      // On a tilted map each star is pointed at where it is drawn: over or under its place on the map.
      // (D6020) ...and at its stop, where the look draws one away from the star (the Route diagram on the map's plane): anywhere on the disc.
      const stops = s.renderer.stars.lastStops;
      let best: Star | null = null, bd = 10;
      for (const st of pickable) {
        const q = starPoint(view, st), stop = stops.size ? stops.get(st.id) : undefined;
        let d = q ? Math.hypot(q[0] - p[0], q[1] - p[1]) : Infinity;
        if (stop) { const reach = Math.max(10, stop[2] + 2), far = Math.hypot(stop[0] - p[0], stop[1] - p[1]); if (far < reach) d = Math.min(d, (far / reach) * 9.99); }
        if (d < bd || (d === bd && best && st.rank > best.rank)) { bd = d; best = st; }
      }
      return best;
    }
    const at = planeAt(p);
    return at ? nearestStar(pickable, at[0], at[1], 9 * lightYearsPerPixel(view)) : null;
  }

  /**
   * A click on a shot's preview with the Focus tool lights the star or territory clicked (or puts it
   * back in the dark) in the focus cue being edited, making one if needed; with the Callout tool it
   * points a new callout at the star or place clicked.
   */
  function shotClick(p: Pt) {
    if (!shot || !store.shotId || !s.world || !s.engine) return;
    const star = starAt(p), at = planeAt(p);
    const cues: Cue[] = [...(shot.cues ?? [])];
    if (s.shotTool === 'callout') {
      if (!star && !at) return;
      const c = newCue('callout', shot, s.shotFrame, { text: star?.name ?? 'Callout', anchor: star ? { kind: 'star', id: star.id } : { kind: 'point', x: at![0], y: at![1], height: 0 } });
      saveShot(store.shotId, { ...shot, cues: [...cues, c] });
      store.set({ cueId: c.id });
      return;
    }
    const power = star || !at ? null : powerAt(s.world, s.engine, shot, time, at[0], at[1]);
    if (!star && !power) return;
    let cue = cues.find((c): c is FocusCue => c.id === s.cueId && c.kind === 'focus');
    if (!cue) { cue = newCue('focus', shot, s.shotFrame) as FocusCue; cues.push(cue); }
    const flip = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
    const next: FocusCue = star ? { ...cue, stars: flip(cue.stars, star.id) } : { ...cue, powers: flip(cue.powers, power!) };
    saveShot(store.shotId, { ...shot, cues: cues.map((c) => (c.id === next.id ? next : c)) });
    store.set({ cueId: next.id });
  }

  /** The place, route or region drawn under a screen point (places first, then routes, then regions). */
  function thingAt(p: Pt): { kind: 'route' | 'place' | 'region'; id: string } | null {
    if (!starCfg) return null;
    const [x, y] = p;
    const r = s.renderer;
    const place = r.lastPlaces.filter((q) => Math.hypot(q.x - x, q.y - y) <= q.r + 4).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    if (place) return { kind: 'place', id: place.id };
    let best: string | null = null, bd = 7;
    for (const rt of r.lastRoutes) for (let i = 1; i < rt.pts.length; i++) {
      const [ax, ay] = rt.pts[i - 1], [bx, by] = rt.pts[i];
      const l2 = (bx - ax) ** 2 + (by - ay) ** 2, t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l2)) : 0;
      const d = Math.hypot(ax + t * (bx - ax) - x, ay + t * (by - ay) - y);
      if (d < bd) { bd = d; best = rt.id; }
    }
    if (best) return { kind: 'route', id: best };
    // The smallest region under the pointer wins, so one inside another can still be picked.
    const regions = r.lastRegions.filter((g) => pointIn(g.ring, [x, y]));
    if (regions.length) {
      const area = (ring: Pt[]) => Math.abs(ring.reduce((a, q, i) => { const n = ring[(i + 1) % ring.length]; return a + q[0] * n[1] - n[0] * q[1]; }, 0));
      return { kind: 'region', id: regions.sort((a, b) => area(a.ring) - area(b.ring))[0].id };
    }
    return null;
  }

  /** (starmap-6) The selected region drawn by hand (not wrapped round stars), with its points as they are being dragged. */
  function drawnRegion(): { id: string; points: Array<[number, number]> } | null {
    const sel = s.selection;
    if (!starsMode || sel?.kind !== 'region' || !s.world) return null;
    const r = routeScene(s.world, s.spaceId).regionById.get(sel.id);
    if (!r?.points || r.points.length < 3) return null;
    const d = drag.current;
    if (d.kind === 'regionPoint' && d.id === r.id) return { id: r.id, points: r.points.map((q, i) => (i === d.index ? [d.x, d.y] : q)) };
    if (d.kind === 'regionMove' && d.id === r.id) return { id: r.id, points: r.points.map((q) => [q[0] + d.dx, q[1] + d.dy]) };
    return { id: r.id, points: r.points };
  }

  /** The stars the Claim tool takes at a screen point: the one under the pointer, or all within its sweep. */
  function starsUnder(p: Pt): string[] {
    const one = starAt(p);
    if (view.tilt) {
      // On a tilted map the sweep takes the stars drawn inside its circle on screen.
      const swept = s.claim.brush > 0 ? pickable.filter((st) => { const q = starPoint(view, st); return !!q && Math.hypot(q[0] - p[0], q[1] - p[1]) <= s.claim.brush; }).map((st) => st.id) : [];
      return one && !swept.includes(one.id) ? [...swept, one.id] : swept;
    }
    const at = planeAt(p);
    if (!at) return [];
    const reach = s.claim.brush * lightYearsPerPixel(view);
    const swept = reach > 0 ? pickable.filter((st) => Math.hypot(st.x - at[0], st.y - at[1]) <= reach).map((st) => st.id) : [];
    return one && !swept.includes(one.id) ? [...swept, one.id] : swept;
  }

  /** The border handle, or the point of the selected treaty line, under a screen point. */
  function gripAt(p: Pt): { what: 'handle' | 'linePoint'; id: string; index: number } | null {
    const at = planeAt(p);
    if (!borders || !at) return null;
    const px = (1 / lightYearsPerPixel(view)) * nearerBy(view, ...planeToLonLat(at[0], at[1]), 0);
    const sel = s.selection;
    const line = sel?.kind === 'treaty' ? borders.lines.find((l) => l.id === sel.id) : null;
    if (line) for (let i = 0; i < line.points.length; i++) if (Math.hypot(line.points[i][0] - at[0], line.points[i][1] - at[1]) * px <= 8) return { what: 'linePoint', id: line.id, index: i };
    for (const h of borders.handles) if (Math.hypot(h.x - at[0], h.y - at[1]) * px <= 10) return { what: 'handle', id: h.id, index: 0 };
    return null;
  }

  /** The treaty line passing under a screen point. */
  function lineAt(p: Pt): string | null {
    const at = planeAt(p);
    if (!borders || !at) return null;
    const reach = 6 * lightYearsPerPixel(view);
    for (const l of borders.lines) for (let i = 1; i < l.points.length; i++) {
      const [ax, ay] = l.points[i - 1], [bx, by] = l.points[i];
      const len2 = (bx - ax) ** 2 + (by - ay) ** 2;
      const t = len2 > 0 ? Math.max(0, Math.min(1, ((at[0] - ax) * (bx - ax) + (at[1] - ay) * (by - ay)) / len2)) : 0;
      if (Math.hypot(ax + t * (bx - ax) - at[0], ay + t * (by - ay) - at[1]) <= reach) return l.id;
    }
    return null;
  }

  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!s.world) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = local(e);
    if (s.contextMenu) store.set({ contextMenu: null });
    endGlide();
    // (D6000) In 3D the hand does as on the map of the stars around the Sun: the left button turns, the right one (or Shift) moves, the middle one flies in and out.
    const deep = in3D(camera), how = !deep ? 'move' : e.button === 1 ? 'fly' : (plan || e.button === 0) && !e.shiftKey ? 'turn' : 'move';
    const pan = (): Drag => ({ kind: 'pan', x: e.clientX, y: e.clientY, moved: 0, startX: p[0], startY: p[1], button: e.button, add: e.shiftKey || e.ctrlKey || e.metaKey, how });
    // The flat map is leant back into 3D by dragging with the middle button, or with Alt and the right button.
    if (starCfg && !(plan && shot) && ((e.button === 1 && !deep) || (e.button === 2 && e.altKey))) { e.preventDefault(); drag.current = { kind: 'orbit', x: e.clientX, y: e.clientY }; return; }
    // (D666) In Plan no tool of Work's is in hand, nor does a shot's picture move.
    // (D671) The left button writes and draws, the others move the map, and the right one, if it did not move, asks for the menu.
    if (plan) {
      if (planDraws && e.button === 0 && !asksMenu(e)) { drag.current = { kind: 'plan' }; handDown(onPlan(e)); } else drag.current = !shot ? pan() : asksMenu(e) ? { kind: 'press', at: onPlan(e) } : { kind: 'none' };
      return;
    }
    if (starsMode && e.button === 0) {
      const star = starAt(p);
      if (s.starTool === 'select' && e.shiftKey) { drag.current = { kind: 'starSelect', shape: s.selectShape, points: [p, p] }; return; }
      if (s.starTool === 'move' && star) {
        const ids = s.starIds.includes(star.id) ? s.starIds : [star.id];
        if (!s.starIds.includes(star.id)) store.selectStars([star.id]);
        const at = planeAt(p) ?? [star.x, star.y];
        drag.current = { kind: 'starMove', ids, from: at, dx: 0, dy: 0, moved: 0 };
        return;
      }
      if (s.starTool === 'move' && !star) {
        const th = thingAt(p), at = planeAt(p);
        if (th?.kind === 'place' && at) { store.set({ selection: th }); drag.current = { kind: 'placeMove', id: th.id, x: at[0], y: at[1], moved: 0 }; return; }
      }
      // (starmap-6) The selected drawn region: a point is dragged to reshape it, its middle to move it.
      const rg = (s.starTool === 'select' || s.starTool === 'move') ? drawnRegion() : null;
      const at0 = planeAt(p);
      if (rg && at0) {
        const scr = rg.points.map((q) => lonLatToScreen(view, ...planeToLonLat(q[0], q[1])));
        const i = scr.findIndex((q) => !!q && Math.hypot(q[0] - p[0], q[1] - p[1]) <= 8);
        if (i >= 0) { drag.current = { kind: 'regionPoint', id: rg.id, index: i, x: rg.points[i][0], y: rg.points[i][1], moved: 0 }; return; }
        if (!star && scr.every((q) => !!q) && pointIn(scr as Pt[], p)) { drag.current = { kind: 'regionMove', id: rg.id, from: at0, dx: 0, dy: 0, moved: 0 }; return; }
      }
      if (s.starTool === 'group' && star) {
        const g = s.brushGroupId ? scene.groupById.get(s.brushGroupId) : null;
        drag.current = { kind: 'groupPaint', ids: new Set([star.id]), member: e.altKey ? false : !(g?.members.has(star.id)) };
        force((n) => n + 1);
        return;
      }
      drag.current = pan();
      return;
    }
    if (territoryMode && e.button === 0) {
      // A handle, or a point of the selected treaty line, is picked up with any of the three tools that touch them.
      if ((tool === 'select' || tool === 'handle' || tool === 'treaty') && !s.treatyDraft.length) {
        const grip = gripAt(p), at = planeAt(p);
        if (grip && at) { drag.current = { kind: 'grip', ...grip, x: at[0], y: at[1], moved: 0 }; return; }
      }
      if (tool === 'claim') {
        const ids = starsUnder(p);
        if (ids.length) { drag.current = { kind: 'claimPaint', ids: new Set(ids), release: e.altKey }; force((n) => n + 1); return; }
      }
      if (tool === 'front') {
        const at = planeAt(p);
        if (at) { drag.current = { kind: 'arrow', from: at, to: at, moved: 0, add: e.shiftKey }; return; }
      }
      // With a break-away being planned, Shift+drag loops many stars into it at once (Alt takes them out).
      if (s.gen?.recipe.kind === 'split' && e.shiftKey) { drag.current = { kind: 'starSelect', shape: 'lasso', points: [p, p] }; return; }
      if (tool === 'claim' || tool === 'handle' || tool === 'treaty' || tool === 'measure' || tool === 'wave' || tool === 'front') { drag.current = pan(); return; }
    }
    const wantsPan = e.button === 1 || e.button === 2 || presentation || tool === 'select' || e.shiftKey;
    if (!presentation && e.button === 0 && tool === 'vertex') {
      const vid = vertexAt(p);
      if (vid !== null) { drag.current = { kind: 'vertex', vid, x: p[0], y: p[1], moved: 0 }; setCursor(p); return; }
      drag.current = pan();
      return;
    }
    if (!presentation && e.button === 0 && tool === 'lasso') { drag.current = { kind: 'lasso', points: [p] }; force((n) => n + 1); return; }
    if (!presentation && e.button === 0 && tool === 'polygon') { setPolygon((poly) => [...poly, p]); return; }
    if (wantsPan) drag.current = pan();
  }

  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const p = local(e);
    const d = drag.current;
    if (planDraws && (d.kind === 'plan' || d.kind === 'none')) { handMove(onPlan(e)); e.currentTarget.style.cursor = cursorNow(); }
    if (d.kind === 'pan') {
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      d.x = e.clientX; d.y = e.clientY; d.moved += Math.abs(dx) + Math.abs(dy);
      const next = d.how === 'turn' ? orbit3D(camera, dx, dy) : d.how === 'fly' && view.deep ? move3D(camera, view, 0, 0, (-dy / view.deep.scale) * 2) : panCamera(camera, view, dx, dy);
      if (shot) store.set({ presentCamera: next }); else store.setCamera(next);
      return;
    }
    if (d.kind === 'orbit') {
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      d.x = e.clientX; d.y = e.clientY;
      // Sideways turns the map (the near edge follows the pointer); upwards leans it back into 3D, downwards stands it up.
      const next = leant(camera, starCfg?.radiusLy ?? 50, tiltOf(camera) - dy * 0.35, ((camera.rotation - dx * 0.35 + 540) % 360) - 180);
      if (shot) store.set({ presentCamera: next }); else store.setCamera(next);
      return;
    }
    if (d.kind === 'lasso') {
      const last = d.points[d.points.length - 1];
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 2) { d.points.push(p); force((n) => n + 1); }
      return;
    }
    if (d.kind === 'vertex') { d.moved += 1; setCursor(p); return; }
    if (d.kind === 'starSelect') {
      if (d.shape === 'box') d.points[1] = p;
      else if (Math.hypot(p[0] - d.points[d.points.length - 1][0], p[1] - d.points[d.points.length - 1][1]) > 2) d.points.push(p);
      force((n) => n + 1);
      return;
    }
    if (d.kind === 'starMove') {
      const at = planeAt(p);
      if (at) { d.dx = at[0] - d.from[0]; d.dy = at[1] - d.from[1]; d.moved += 1; force((n) => n + 1); }
      return;
    }
    if (d.kind === 'groupPaint') {
      const star = starAt(p);
      if (star && !d.ids.has(star.id)) { d.ids.add(star.id); force((n) => n + 1); }
      return;
    }
    if (d.kind === 'placeMove') {
      const at = planeAt(p);
      if (at) { d.x = at[0]; d.y = at[1]; d.moved += 1; force((n) => n + 1); }
      return;
    }
    if (d.kind === 'regionPoint') {
      const at = planeAt(p);
      if (at) { d.x = at[0]; d.y = at[1]; d.moved += 1; force((n) => n + 1); }
      return;
    }
    if (d.kind === 'regionMove') {
      const at = planeAt(p);
      if (at) { d.dx = at[0] - d.from[0]; d.dy = at[1] - d.from[1]; d.moved += 1; force((n) => n + 1); }
      return;
    }
    if (d.kind === 'claimPaint') {
      let grew = false;
      for (const id of starsUnder(p)) if (!d.ids.has(id)) { d.ids.add(id); grew = true; }
      if (s.claim.brush > 0) setCursor(p); else if (grew) force((n) => n + 1);
      return;
    }
    if (d.kind === 'arrow') {
      const at = planeAt(p);
      if (at) { d.to = at; d.moved += 1; force((n) => n + 1); }
      return;
    }
    if (d.kind === 'grip') {
      const at = planeAt(p);
      if (!at) return;
      d.x = at[0]; d.y = at[1]; d.moved += 1;
      // The border follows the handle while it is dragged (a quicker, coarser drawing until it is let go).
      if (d.moved > 2) previewBorders((b) => {
        if (d.what === 'handle') b.handles = b.handles.map((h) => (h.id === d.id ? { ...h, x: at[0], y: at[1] } : h));
        else b.lines = b.lines.map((l) => (l.id === d.id ? { ...l, points: l.points.map((q, i) => (i === d.index ? [at[0], at[1]] as [number, number] : q)) } : l));
      });
      return;
    }
    if (polygon.length || (measuring && s.measure.length === 1) || (starsMode && (s.routeDraft.length > 0 || s.regionDraft.length > 0)) || (territoryMode && ((tool === 'claim' && s.claim.brush > 0) || (tool === 'treaty' && s.treatyDraft.length > 0)))) setCursor(p);
    updateHoverStar(p);
    if (tool === 'vertex' && s.world && !presentation) {
      const vid = vertexAt(p);
      if (vid !== hoverVertex) setHoverVertex(vid);
    }
  }

  function updateHoverStar(p: Pt) {
    const star = starAt(p);
    if (star?.id !== hover?.id) setHover(star ? { id: star.id, x: p[0] + frame.x, y: p[1] + frame.y } : null);
  }

  /** A click with a Measure tool: the first end of a measurement, then the second. */
  function measureClick(at: Pt) {
    const star = starAt(at), pl = planeAt(at);
    const end: MeasureEnd | null = star ? { starId: star.id } : pl ? { x: pl[0], y: pl[1] } : null;
    if (end) store.set({ measure: s.measure.length >= 2 ? [end] : [...s.measure, end] });
  }

  /** A click (not a drag) on a star map in Territory mode, by the tool in hand. */
  function territoryClick(at: Pt) {
    const pl = planeAt(at), star = starAt(at);
    const round = (v: number) => Math.round(v * 1000) / 1000;
    if (tool === 'measure') { measureClick(at); return; }
    if (tool === 'claim' || tool === 'front') return; // stars are claimed by pressing on them, a front is dragged; a click does nothing
    if (tool === 'wave') { if (star) waveClick(star.id); else store.toast('Click on a star, not empty space.'); return; }
    // While stars are being picked for a new power, a click on a star puts it in or takes it out.
    if (s.gen?.recipe.kind === 'split' && star) { const r = s.gen.recipe; store.patchGen({ stars: r.stars.includes(star.id) ? r.stars.filter((id) => id !== star.id) : [...r.stars, star.id] }); return; }
    if (tool === 'treaty') {
      if (!pl) { store.toast('That is outside the map.', 'refusal'); return; }
      const last = s.treatyDraft[s.treatyDraft.length - 1];
      // The second click of a double-click lands on the point just placed: it is not another point.
      if (last && Math.hypot(last[0] - pl[0], last[1] - pl[1]) < 4 * lightYearsPerPixel(view)) return;
      store.set({ treatyDraft: [...s.treatyDraft, [round(pl[0]), round(pl[1])]], selection: s.selection?.kind === 'treaty' ? null : s.selection });
      return;
    }
    if (tool === 'handle') {
      if (!pl) { store.toast('That is outside the map.', 'refusal'); return; }
      const paint = s.paintValue ? s.world!.get('entity', s.paintValue) : null;
      const power = isPower(paint) ? paint!.id : null, kind = s.newHandle.kind;
      if (kind === 'pull' && !power) { store.toast('Choose a power first: above the map, or 1–9.', 'refusal'); return; }
      const id = store.execute((w) => cmd.addHandle(w, store.layerId, { x: round(pl[0]), y: round(pl[1]), power, kind, radius: s.newHandle.radius }));
      if (id) store.set({ selection: { kind: 'handle', id } });
      return;
    }
    // Select: a star opens the star; a treaty line the line; a territory its power; anywhere else, the place.
    if (star) { store.set({ selection: { kind: 'point', lon: star.lon, lat: star.lat } }); return; }
    const line = lineAt(at);
    if (line) { store.set({ selection: { kind: 'treaty', id: line } }); return; }
    const zone = pl && borders ? borders.zones.find((z) => insideRings(z.rings, pl[0], pl[1]))?.id ?? null : null;
    const holder = zone ?? (pl && borders ? holderAt(pl[0], pl[1]) : null);
    if (holder) { store.set({ selection: { kind: 'entity', id: holder }, paintValue: holder }); return; }
    const ll = screenToLonLat(view, at[0], at[1]);
    if (ll) store.set({ selection: { kind: 'point', lon: ll[0], lat: ll[1] } });
  }

  /** A click on a star map in Style mode picks what to style: a star, or the power whose territory was clicked. */
  function styleClick(at: Pt, add: boolean) {
    const star = starAt(at);
    if (star) { store.selectStars([star.id], add ? 'toggle' : 'replace'); return; }
    const pl = planeAt(at);
    const holder = pl ? holderAt(pl[0], pl[1]) : null;
    const th = thingAt(at);
    if (th) { store.set({ selection: th }); return; }
    if (holder && isPower(s.world!.get('entity', holder))) { store.set({ selection: { kind: 'entity', id: holder } }); return; }
    if (!add && s.selection) store.set({ selection: null });
  }

  /** A click (not a drag) on a star map in Stars mode, by the tool in hand. */
  function starClick(at: Pt, add: boolean) {
    const star = starAt(at);
    const t = s.starTool;
    const pl = planeAt(at);
    // (D507, starmap-9) A wrapped region taking stars: the star clicked goes in, or out (never the last one), whatever tool is in hand.
    const taking = s.regionAdding && s.selection?.kind === 'region' && s.selection.id === s.regionAdding ? routeScene(s.world!, s.spaceId).regionById.get(s.regionAdding) : null;
    if (star && taking?.stars) {
      const now = taking.stars;
      const next = now.includes(star.id) ? now.filter((id) => id !== star.id) : [...now, star.id];
      if (next.length) store.execute((w) => cmd.updateRegion(w, taking.id, { stars: next }));
      return;
    }
    const round = (v: number) => Math.round(v * 1000) / 1000;
    if (t === 'route') {
      // Each click adds a stop: a star, or a bare place. The second click of a double-click repeats the last stop and adds nothing.
      const stop: RouteStop | null = star ? { star: star.id } : pl ? { x: round(pl[0]), y: round(pl[1]) } : null;
      if (!stop) { store.toast('That is outside the map.', 'refusal'); return; }
      const last = s.routeDraft[s.routeDraft.length - 1];
      if (last && (('star' in last && 'star' in stop && last.star === stop.star) || ('x' in last && 'x' in stop && Math.hypot(last.x - stop.x, last.y - stop.y) < 4 * lightYearsPerPixel(view)))) return;
      store.set({ routeDraft: [...s.routeDraft, stop] });
      return;
    }
    if (t === 'place') {
      if (star) { placeAt({ starId: star.id }); return; }
      if (!pl) { store.toast('That is outside the map.', 'refusal'); return; }
      if (s.newPlace.kind === 'range') { store.toast('Click a star for a range ring.'); return; }
      placeAt({ x: pl[0], y: pl[1] });
      return;
    }
    if (t === 'text') {
      const th = thingAt(at);
      if (th?.kind === 'place' && s.world!.get('star_place', th.id)?.kind === 'text') { store.set({ selection: th, focusName: store.focusName + 1 }); return; }
      if (!pl) { store.toast('That is outside the map.', 'refusal'); return; }
      textAt(pl[0], pl[1]);
      return;
    }
    if (t === 'region') {
      if (s.newRegion.how === 'wrap') {
        if (!star) { store.toast('Click the stars to wrap, then Enter.'); return; }
        store.set({ regionStars: s.regionStars.includes(star.id) ? s.regionStars.filter((id) => id !== star.id) : [...s.regionStars, star.id] });
        return;
      }
      if (!pl) { store.toast('That is outside the map.', 'refusal'); return; }
      const last = s.regionDraft[s.regionDraft.length - 1];
      if (last && Math.hypot(last[0] - pl[0], last[1] - pl[1]) < 4 * lightYearsPerPixel(view)) return;
      store.set({ regionDraft: [...s.regionDraft, [round(pl[0]), round(pl[1])]] });
      return;
    }
    if (t === 'measure') { measureClick(at); return; }
    if (t === 'add' && !star) {
      const pl = planeAt(at);
      if (!pl) { store.toast('That is outside the map.', 'refusal'); return; }
      addStarAt(pl[0], pl[1]);
      return;
    }
    if (t === 'group') return; // the brush acts on stars only; a click on empty space does nothing
    if (star) { store.selectStars([star.id], add ? 'toggle' : 'replace'); return; }
    // Off the stars: a place, route or region under the pointer is selected.
    const th = t === 'select' || t === 'move' ? thingAt(at) : null;
    if (th) { store.set({ selection: th }); return; }
    if (!add && s.selection && s.selection.kind !== 'point') store.set({ selection: null });
  }

  /** Whether a screen point lies inside a closed outline of screen points. */
  function inside(outline: Pt[], p: Pt): boolean {
    return pointIn(outline, p);
  }

  function onPointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    drag.current = { kind: 'none' };
    // (D6000) Leant back by hand, the map is remembered as seen in 3D (or flat again), and stands fully in it.
    if (d.kind === 'orbit' && !shot) { store.leantStars(); return; }
    if (plan) {
      const p = onPlan(e);
      if (d.kind === 'plan') { handUp(p); e.currentTarget.style.cursor = cursorNow(); }
      else if (planDraws && ((d.kind === 'pan' && d.moved < 4 && asksMenu(e)) || (d.kind === 'press' && Math.hypot(p[0] - d.at[0], p[1] - d.at[1]) < 4))) handMenu(e, p);
      return;
    }
    const p = local(e);
    if (d.kind === 'pan' && d.moved < 4 && !presentation && d.button === 2 && starCfg && (starsMode || s.starMode === 'territory')) {
      // A right-click that did not drag: the menu for the star (or the empty place) under the pointer.
      const star = starAt([d.startX, d.startY]);
      store.set({ contextMenu: { x: d.startX + frame.x, y: d.startY + frame.y, starId: star?.id ?? null, at: planeAt([d.startX, d.startY]) } });
      return;
    }
    if (d.kind === 'pan' && d.moved < 4 && presentation && e.button === 0 && shot && starCfg && s.shotTool !== 'camera') { shotClick([d.startX, d.startY]); return; }
    if (d.kind === 'pan' && d.moved < 4 && !presentation && e.button === 0) {
      if (starsMode) { starClick([d.startX, d.startY], d.add); return; }
      if (styleMode) { styleClick([d.startX, d.startY], d.add); return; }
      if (territoryMode) { territoryClick([d.startX, d.startY]); return; }
      // A click on a star selects the star's own place; anywhere else, the place clicked.
      const star = starAt([d.startX, d.startY]);
      const ll = star ? [star.lon, star.lat] : screenToLonLat(view, d.startX, d.startY);
      if (ll) store.set({ selection: { kind: 'point', lon: ll[0], lat: ll[1] } });
      return;
    }
    if (d.kind === 'starSelect') {
      const [a, b] = [d.points[0], d.points[d.points.length - 1]];
      const small = d.shape === 'box' ? Math.hypot(b[0] - a[0], b[1] - a[1]) < 4 : d.points.length < 4;
      if (small) { if (starsMode) starClick(a, true); force((n) => n + 1); return; }
      const outline: Pt[] = d.shape === 'box' ? [a, [b[0], a[1]], b, [a[0], b[1]]] : d.points;
      const ids = pickable.filter((st) => { const q = starPoint(view, st); return !!q && inside(outline, q); }).map((st) => st.id);
      const split = territoryMode && store.gen?.recipe.kind === 'split' ? store.gen.recipe : null;
      if (split) {
        const looped = new Set(ids);
        if (ids.length) store.patchGen({ stars: e.altKey ? split.stars.filter((id) => !looped.has(id)) : [...new Set([...split.stars, ...ids])] });
        force((n) => n + 1);
        return;
      }
      if (ids.length) store.selectStars(ids, 'add'); else force((n) => n + 1);
      return;
    }
    if (d.kind === 'regionPoint' || d.kind === 'regionMove') {
      const r = s.world ? routeScene(s.world, s.spaceId).regionById.get(d.id) : null;
      if (d.moved < 2 || !r?.points) { force((n) => n + 1); return; }
      const round = (v: number) => Math.round(v * 1000) / 1000;
      const points = r.points.map((q, i): [number, number] => (d.kind === 'regionPoint' ? (i === d.index ? [round(d.x), round(d.y)] : q) : [round(q[0] + d.dx), round(q[1] + d.dy)]));
      const label = d.kind === 'regionPoint' ? 'Reshape the region' : 'Move the region';
      store.execute((w) => ({ ...cmd.updateRegion(w, d.id, { points }), label }));
      force((n) => n + 1);
      return;
    }
    if (d.kind === 'placeMove') {
      if (d.moved < 2) { force((n) => n + 1); return; }
      const round = (v: number) => Math.round(v * 1000) / 1000;
      // Dropped on a star, a place sits at that star; anywhere else, in open space.
      const star = starAt(p);
      store.execute((w) => cmd.updatePlace(w, d.id, star ? { starId: star.id } : { starId: '', x: round(d.x), y: round(d.y) }));
      force((n) => n + 1);
      return;
    }
    if (d.kind === 'starMove') {
      if (d.moved < 2 || Math.hypot(d.dx, d.dy) < 2 * lightYearsPerPixel(view)) { force((n) => n + 1); return; }
      const round = (v: number) => Math.round(v * 1000) / 1000;
      const moves = d.ids.map((id) => scene.byId.get(id)).filter((x): x is Star => !!x).map((st) => ({ id: st.id, x: round(st.x + d.dx), y: round(st.y + d.dy) }));
      store.execute((w) => cmd.moveStars(w, moves));
      force((n) => n + 1);
      return;
    }
    if (d.kind === 'groupPaint') {
      const ids = [...d.ids];
      const g = s.brushGroupId ? scene.groupById.get(s.brushGroupId) : null;
      if (!g) { if (d.member) newGroup(ids, false); }
      else {
        const change = ids.filter((id) => g.members.has(id) !== d.member);
        if (change.length) store.execute((w) => cmd.setStarGroupMembers(w, g.id, change, d.member));
      }
      force((n) => n + 1);
      return;
    }
    if (d.kind === 'claimPaint') {
      force((n) => n + 1);
      const who = s.paintValue ? s.world!.get('entity', s.paintValue) : null;
      if (who && !isPower(who) && !d.release) { store.toast(`"${who.name}" cannot hold stars. Choose a power above the map, or press its number.`, 'refusal'); return; }
      const value = d.release || !who ? null : who.id;
      const slot = s.claim.slot;
      let ids = [...d.ids];
      if (slot === 'owner' && value && s.claim.onlyFree) ids = unclaimed(ids);
      if (ids.length) giveStars(ids, value, slot, d.ids.size > 1);
      return;
    }
    if (d.kind === 'arrow') {
      const round = (v: number) => Math.round(v * 100) / 100;
      if (d.moved > 2 && Math.hypot(d.to[0] - d.from[0], d.to[1] - d.from[1]) > 6 * lightYearsPerPixel(view)) frontArrow([round(d.from[0]), round(d.from[1]), round(d.to[0]), round(d.to[1])], d.add);
      force((n) => n + 1);
      return;
    }
    if (d.kind === 'grip') {
      const round = (v: number) => Math.round(v * 1000) / 1000;
      if (d.moved > 2) {
        if (d.what === 'handle') store.execute((w) => cmd.updateHandle(w, store.layerId, d.id, { x: round(d.x), y: round(d.y) }));
        else {
          const l = store.borderSettings.lines.find((x) => x.id === d.id);
          if (l) store.execute((w) => cmd.updateTreatyLine(w, store.layerId, d.id, { points: l.points.map((q, i) => (i === d.index ? [round(d.x), round(d.y)] as [number, number] : q)) }));
        }
      }
      previewBorders(null);
      if (d.what === 'handle') store.set({ selection: { kind: 'handle', id: d.id } }); else force((n) => n + 1);
      return;
    }
    if (d.kind === 'lasso') {
      if (d.points.length < 4) { force((n) => n + 1); return; }
      const loops = processLasso(d.points, store.stroke);
      finishShape(loops, d.points[0]);
      force((n) => n + 1);
      return;
    }
    if (d.kind === 'vertex') {
      setCursor(null);
      if (d.moved < 2) { setHoverVertex(d.vid); return; }
      const ll = screenToLonLat(view, p[0], p[1]);
      if (!ll) { store.toast('That is outside the map.', 'refusal'); return; }
      const to = lonLatToVec(ll[0], ll[1]);
      const check = store.world!.arrangement(store.spaceId).canMoveVertex(d.vid, to, snapRadians());
      if (!check.ok) { store.toast(check.reason, 'refusal'); force((n) => n + 1); return; }
      store.set({ pending: { kind: 'vertex', spaceId: store.spaceId, vertexId: d.vid, to } });
    }
  }

  function finishPolygon() {
    // A double-click to finish also places its point twice; repeated points are dropped.
    const pts = dedupe(polygon, 1);
    if (pts.length < 3) { setPolygon([]); setCursor(null); return; }
    const loops = splitLoops(pts).map(orientInteriorLeft).map((r) => densify(r, 6, true));
    finishShape(loops, pts[0]);
    setPolygon([]);
    setCursor(null);
  }

  function onWheel(e: WheelEvent) {
    e.preventDefault();
    if (plan && shot) return;
    if (endGlide()) return;
    const p = local(e);
    const [dx, dy] = wheelPixels(e);
    // With Alt the wheel turns the map; with Alt and Shift it lays a star map back or stands it up. (D504, input-8: by
    // how far the wheel or the fingers moved: a mouse's notch 3 degrees, a short swipe a few, not 3 for every event.)
    // (Alt and Shift: some systems give the wheel sideways.)
    const turn = turnBy(dy || dx);
    if (e.altKey && e.shiftKey && starCfg && !presentation) { store.setCamera(leant(camera, starCfg.radiusLy, tiltOf(camera) - turn)); return; }
    if (e.altKey && !presentation) { store.setCamera({ ...camera, rotation: (camera.rotation + turn) % 360 }); return; }
    // (D504, input-7) "I use a touchpad": a two-finger swipe moves the map; only a pinch zooms.
    if (touchpadOn() && !e.ctrlKey && !e.metaKey) { const moved = panCamera(camera, view, -dx, -dy); if (shot) store.set({ presentCamera: moved }); else store.setCamera(moved); return; }
    const next = shot ? zoomCameraAt(camera, frame.w, frame.h, p[0], p[1], -dy / 400) : zoomCameraAt(camera, fw, fh, p[0] - left, p[1] - top, -dy / 400);
    if (shot) store.set({ presentCamera: next }); else store.setCamera(next);
  }

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => onWheel(e);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      // (A key typed into a box or used by the control in hand is not the map's. While a dialog or the finder is open
      // the keys belong to it: the app's shared routing sees to that, D497, and none comes here.)
      if (controlsKey(e)) return;
      if (e.key === 'Escape') {
        const busy = drag.current.kind !== 'none' || polygon.length > 0 || store.routeDraft.length > 0 || store.regionDraft.length > 0 || store.regionStars.length > 0 || store.measure.length > 0 || !!store.contextMenu || store.treatyDraft.length > 0 || !!store.gen || store.timePlaying || !!store.regionAdding;
        if (store.timePlaying) store.stopPlay(); else if (drag.current.kind === 'none' && !polygon.length && !store.treatyDraft.length && !store.contextMenu) store.cancelGen();
        setPolygon([]); setCursor(null); drag.current = { kind: 'none' };
        // Escape first abandons whatever is half done; pressed again, it clears the selection.
        if (busy) store.set({ routeDraft: [], regionDraft: [], regionStars: [], regionAdding: null, measure: [], contextMenu: null, treatyDraft: [], borderPreview: null });
        else if (starsMode && store.selection) store.set({ selection: null });
        else if (territoryMode && store.selection) store.set({ selection: null });
        force((n) => n + 1);
      }
      // (D6000) The key of every map's next view: here Map and 3D.
      if (starCfg && !presentation && !plan && e.key === '`' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); store.seeStars(!in3D(store.camera)); return; }
      if (starCfg && !presentation && !e.ctrlKey && !e.metaKey && !e.altKey) {
        // One-letter keys pick the tool of the mode in hand; in Territory mode the number keys pick who is drawn for.
        const k = e.key.toUpperCase();
        if (store.starMode === 'stars') { const t = STAR_TOOLS.find((x) => x.key === k); if (t) store.set({ starTool: t.id, routeDraft: [], regionDraft: [], regionStars: [], measure: [] }); }
        if (store.starMode === 'territory') {
          const t = TERRITORY_TOOLS.find((x) => x.key === k);
          if (t) store.set({ tool: t.id, treatyDraft: [], measure: [] });
          // A number chooses the power (0: nobody) and, from a tool that gives nothing, picks up the Claim tool.
          if (/^[0-9]$/.test(e.key)) {
            const o = e.key === '0' ? null : powerKeys(store.world!)[Number(e.key) - 1];
            const gives = store.tool === 'claim' || store.tool === 'handle' || store.tool === 'lasso' || store.tool === 'polygon' || store.tool === 'wave' || store.tool === 'front';
            if (o || e.key === '0') store.set({ paintValue: o ? o.id : null, tool: gives ? store.tool : 'claim', treatyDraft: [], measure: [] });
          }
        }
      }
      if (territoryMode && e.key === 'Enter' && store.treatyDraft.length) { e.preventDefault(); finishTreatyLine(); }
      else if (territoryMode && e.key === 'Enter' && store.gen && !polygon.length) { e.preventDefault(); store.acceptGen(); }
      if (territoryMode && (e.key === 'Delete' || e.key === 'Backspace') && tool !== 'vertex') {
        const sel = store.selection;
        if (sel?.kind === 'handle') { e.preventDefault(); store.execute((w) => cmd.deleteHandle(w, store.layerId, sel.id)); }
        if (sel?.kind === 'treaty') { e.preventDefault(); store.execute((w) => cmd.deleteTreatyLine(w, store.layerId, sel.id)); }
        // (starmap-75) And the chosen power, zone, alliance or event, with "Deleted … Undo".
        if (sel?.kind === 'alliance') { e.preventDefault(); const a = store.borderSettings.alliances.find((x) => x.id === sel.id); deleteNow(a?.name ?? 'the alliance', (w) => cmd.deleteAlliance(w, store.layerId, sel.id)); }
        if (sel?.kind === 'entity') { e.preventDefault(); const en = store.world!.get('entity', sel.id); if (en) deleteNow(en.name, (w) => cmd.deleteEntity(w, sel.id)); }
        if (sel?.kind === 'event' && sel.id !== BASE_EVENT_ID) {
          e.preventDefault();
          const ev = store.world!.get('event', sel.id), id = sel.id;
          if (ev) deleteNow(ev.name, (w) => cmd.deleteEvent(w, id), () => { if (store.recordEventId === id) store.set({ recordEventId: null }); });
        }
      }
      if (starsMode && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); store.selectStars(filterStars(store.scene, store.starFilter).filter((x) => x.visibility !== 2 || store.showHiddenStars).map((x) => x.id)); }
      if (starsMode && e.key === 'Enter' && store.starTool === 'route' && store.routeDraft.length) { e.preventDefault(); finishRoute(); }
      if (starsMode && e.key === 'Enter' && store.starTool === 'region' && (store.regionDraft.length || store.regionStars.length)) { e.preventDefault(); finishRegion(); }
      // While a route or region is being drawn, Backspace takes back the last stop or point.
      const drafting = starsMode && (store.routeDraft.length > 0 || store.regionDraft.length > 0);
      if (drafting && e.key === 'Backspace') { e.preventDefault(); store.set(store.routeDraft.length ? { routeDraft: store.routeDraft.slice(0, -1) } : { regionDraft: store.regionDraft.slice(0, -1) }); }
      else if (starsMode && (e.key === 'Delete' || e.key === 'Backspace') && store.starIds.length) { e.preventDefault(); deleteSelectedStars(); }
      else if ((starsMode || styleMode) && (e.key === 'Delete' || (starsMode && e.key === 'Backspace')) && deleteSelectedThing()) e.preventDefault();
      if (e.key === 'Enter' && polygon.length) finishPolygon();
      if ((e.key === 'Delete' || e.key === 'Backspace') && tool === 'vertex' && hoverVertex !== null && !presentation) {
        const vid = hoverVertex;
        setHoverVertex(null);
        store.execute((w) => cmd.removeBorderVertex(w, { spaceId: store.spaceId, vertexId: vid }));
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  function onDoubleClick(e: React.MouseEvent<HTMLCanvasElement>) {
    if (plan || presentation) return;
    if (starsMode) {
      if (s.starTool === 'route') { if (store.routeDraft.length >= 2) finishRoute(); return; }
      if (s.starTool === 'region') { finishRegion(); return; }
      // A double-click on a star opens it for renaming; on a place or region, its name.
      const star = starAt(local(e));
      if (star && s.starTool === 'select') { store.selectStars([star.id]); store.set({ focusName: store.focusName + 1 }); return; }
      const th = s.starTool === 'select' ? thingAt(local(e)) : null;
      if (th) store.set({ selection: th, focusName: store.focusName + 1 });
      return;
    }
    // (D6000) In 3D a double-click on a star circles it, as on the map of the stars around the Sun. (In Stars it opens its name, as ever; its menu has “Centre the view here”.)
    const round = view.deep && tool === 'select' ? starAt(local(e)) : null;
    if (round) { store.centreOn(round); return; }
    if (tool === 'polygon') { finishPolygon(); return; }
    if (territoryMode && tool === 'treaty') { finishTreatyLine(); return; }
    if (tool === 'vertex' && s.world) {
      const p = local(e);
      const ll = screenToLonLat(view, p[0], p[1]);
      if (!ll) return;
      const at = lonLatToVec(ll[0], ll[1]);
      // (In 3D eight pixels are more of the map the further off it is.)
      const beside = view.deep ? ([[8, 0], [0, 8]] as Pt[]).map((q) => screenToLonLat(view, p[0] + q[0], p[1] + q[1])) : [];
      const reach = Math.max(8 * radiansPerPixel(view), ...beside.map((q) => { const o = q && lonLatToVec(q[0], q[1]); return o ? Math.hypot(o[0] - at[0], o[1] - at[1], o[2] - at[2]) : 0; }));
      const seg = s.world.arrangement(s.spaceId).nearestSegment(at, reach);
      if (seg) store.execute((w) => cmd.insertBorderVertex(w, { spaceId: store.spaceId, segmentId: seg.s.id, at }));
    }
  }

  // (starmap-7) No hover card while a brush, claim, wave or front is in hand: it would sit over the stars being worked.
  const busyTool = (starsMode && s.starTool === 'group') || (territoryMode && (tool === 'claim' || tool === 'wave' || tool === 'front' || tool === 'lasso'));
  // (starmap-7) With such a tool the card waits until the pointer rests on the star a moment, so sweeping stays clear.
  const [rested, setRested] = useState<string | null>(null);
  const restingOn = hoverStar?.id ?? null;
  useEffect(() => { setRested(null); if (!busyTool || !restingOn) return; const t = setTimeout(() => setRested(restingOn), 600); return () => clearTimeout(t); }, [restingOn, busyTool]);
  // (starmap-54) While changes are written on a date, the map has a thin yellow edge and says so.
  const changing = territoryMode && s.claimWhen === 'change' && !s.recordEventId;
  const starCursor = s.starTool === 'select' ? (hoverStar ? 'pointer' : 'grab') : s.starTool === 'add' ? (hoverStar ? 'pointer' : 'crosshair') : s.starTool === 'move' ? (hoverStar ? 'move' : 'grab')
    : s.starTool === 'group' ? (hoverStar ? 'cell' : 'grab') : s.starTool === 'text' ? 'text' : s.starTool === 'region' && s.newRegion.how === 'wrap' ? (hoverStar ? 'cell' : 'default') : 'crosshair';
  const cursorStyle = plan ? (drag.current.kind === 'pan' ? 'grabbing' : planDraws ? cursorNow() : 'grab') : presentation ? (s.shotTool === 'camera' || !starCfg ? 'grab' : 'crosshair') : starsMode ? starCursor : tool === 'select' ? (hoverStar ? 'pointer' : 'grab') : tool === 'vertex' ? (hoverVertex !== null ? 'move' : 'default')
    : tool === 'claim' ? (hoverStar || s.claim.brush > 0 ? 'cell' : 'grab') : 'crosshair';
  return (
    <div className={`map-wrap${changing ? ' changing' : ''}`} ref={wrapRef} onPointerDownCapture={(e) => { store.mapPointer = { x: e.clientX, y: e.clientY, at: Date.now() }; }}>
      {s.pointerNote && !plan && <div className="pointer-note toast refusal" style={{ left: s.pointerNote.x + 14, top: s.pointerNote.y + 14 }} role="status" data-testid="pointer-note">{s.pointerNote.text}</div>}
      {changing && <div className="changing-label plan-away" data-testid="map-changing">Changes on {fmtDay(s.time)}</div>}
      <canvas
        ref={canvasRef}
        className="map-canvas"
        style={{ width: size.w, height: mapH, cursor: cursorStyle }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onDoubleClick={onDoubleClick}
        onContextMenu={(e) => e.preventDefault()}
        onPointerLeave={() => { setHover(null); if (plan) handLeaves(); }}
        onPointerCancel={() => { if (plan) { drag.current = { kind: 'none' }; handStops(); } }}
        data-testid="map-canvas"
      />
      {canPlan && <PlanOnMap pic={planPic} view={shot ? undefined : view} w={size.w} h={mapH} />}
      {canPlan && <PlanGuide pic={planPic} w={size.w} h={mapH} />}
      {hover && hoverStar && !hover.strip && drag.current.kind === 'none' && !s.contextMenu && (!busyTool || rested === hoverStar.id) && <StarCard star={hoverStar} x={hover.x} y={hover.y} width={size.w} />}
      {!plan && spot && spot.x > -20 && spot.y > -20 && spot.x < size.w + 20 && spot.y < mapH + 20 && <NameBox key={`${naming!.kind}:${naming!.id}`} x={spot.x + frame.x} y={spot.y + frame.y} width={size.w} value={spot.name} words={spot.words} onSave={spot.save} onClose={() => setNaming(null)} />}
      {s.contextMenu && !plan && !presentation && (territoryMode ? <ClaimContextMenu /> : <StarContextMenu />)}
      {!presentation && <MapHud view={view} raise={stripOn ? STRIP_HEIGHT : 0} buttons={hudButtons} />}
      {stripOn && starCfg && (
        <SideStrip
          view={view} width={size.w} stars={pickable} cfg={starCfg} hoverId={hover?.id ?? null} selected={s.starIds}
          onHover={(id) => { if ((id ?? null) !== (hover?.id ?? null) || (id && !hover?.strip)) setHover(id ? { id, x: 0, y: 0, strip: true } : null); }}
          onPick={(id, add) => {
            const st = scene.byId.get(id);
            if (!st) return;
            if (starsMode || styleMode) store.selectStars([id], add ? 'toggle' : 'replace');
            else store.set({ selection: { kind: 'point', lon: st.lon, lat: st.lat } });
          }}
        />
      )}
    </div>
  );
}

/** (starmap-13) The small name box beside a thing on the map: Enter or a click elsewhere keeps the name, Escape leaves it. */
function NameBox({ x, y, width, value, words, onSave, onClose }: { x: number; y: number; width: number; value: string; words: boolean; onSave: (v: string) => void; onClose: () => void }) {
  const [text, setText] = useState(value);
  const ref = useRef<HTMLInputElement | null>(null);
  const done = useRef(false);
  // (After the panel's own name box has asked for the cursor: this one, beside the thing, takes it.)
  useEffect(() => { const t = setTimeout(() => { ref.current?.focus(); ref.current?.select(); }, 0); return () => clearTimeout(t); }, []);
  const finish = (keep: boolean) => {
    if (done.current) return;
    done.current = true;
    const t = text.trim();
    if (keep && (t || !words) && t !== value) onSave(t);
    onClose();
  };
  const left = Math.max(4, Math.min(width - 190, x + 12));
  return (
    <input ref={ref} className="name-on-map" style={{ left, top: y - 12 }} value={text} placeholder={words ? 'Words on the map' : 'Its name'}
      onChange={(e) => setText(e.target.value)} onBlur={() => finish(true)} data-testid="name-on-map"
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); finish(true); } if (e.key === 'Escape') { e.preventDefault(); finish(false); } }} />
  );
}

/** The card beside a star the pointer rests on: what it is, where it is, who holds it and what is really near it. */
function StarCard({ star, x, y, width }: { star: Star; x: number; y: number; width: number }) {
  const s = useStore();
  const scene = s.scene;
  const groups = scene.groupsOf.get(star.id) ?? [];
  const st = standingOf(star);
  const near = neighboursOf(scene.stars.filter((o) => o.visibility !== 2), star, 15).filter((n) => n.distance > 0.05).slice(0, 3);
  const left = x + 14 + 290 > width ? Math.max(4, x - 300) : x + 14;
  return (
    <div className="star-tip" style={{ left, top: y + 10 }} data-testid="star-tip">
      <b>{star.name}</b>{star.rank > 0 && <span className="tag">{STAR_RANKS[star.rank]}</span>}{star.visibility > 0 && <span className="tag dim">{star.visibility === 1 ? 'Dimmed' : 'Hidden'}</span>}
      {(star.original && star.original !== star.name || star.designation) && <div className="muted">{[star.original !== star.name ? star.original : '', star.designation].filter((t) => t).join(' · ')}</div>}
      <div>{STAR_CLASS_NAMES[star.cls]}{star.spectrum && star.cls !== '?' ? `, ${star.spectrum}` : ''}</div>
      <div>{distanceFromCentreText(scene, star).replace(/ ly /, ' light-years ')}</div>
      {Math.abs(star.height) >= 0.05 && <div>{Math.abs(star.height).toFixed(1)} light-years {star.height >= 0 ? 'above' : 'below'} the map's plane</div>}
      <div>{st.owner ? <>Held by <span className="swatch" style={{ background: st.owner.color }} /> <b>{st.owner.name}</b></> : st.inside ? <>Not claimed; inside the territory of <span className="swatch" style={{ background: st.inside.color }} /> <b>{st.inside.name}</b></> : 'Held by nobody'}</div>
      {st.occupier && <div>Occupied by <span className="swatch" style={{ background: st.occupier.color }} /> <b>{st.occupier.name}</b></div>}
      {st.rival && <div>Disputed with <span className="swatch" style={{ background: st.rival.color }} /> <b>{st.rival.name}</b></div>}
      {st.sphere && <div>In the sphere of influence of <span className="swatch" style={{ background: st.sphere.color }} /> <b>{st.sphere.name}</b></div>}
      {groups.length > 0 && <div>{groups.map((g) => <span key={g.id} className="chip"><span className="swatch" style={{ background: g.color }} />{g.name}</span>)}</div>}
      {near.length > 0 && <div className="muted">Nearest: {near.map((n) => `${n.star.name} ${n.distance.toFixed(1)} ly`).join(', ')}</div>}
      {star.notes && <div className="note">{star.notes.length > 160 ? `${star.notes.slice(0, 160)}…` : star.notes}</div>}
    </div>
  );
}

/**
 * (D6020) Moves the screen's zoom buttons to a place clear of the panels the map drew itself (its key, title, scale,
 * compass, date: `panels`, in the map's own points from the corner of `frame`): straight up past what lies under
 * them, or, where that would take them off the map, to the left of it. Done after each drawing, on the buttons
 * themselves: the map is not drawn again for it.
 */
export function clearOfPanels(el: HTMLElement | null, canvas: HTMLElement, panels: ReadonlyArray<readonly [number, number, number, number]>, frame: { x: number; y: number }, /** The room the look's frame takes along every edge (pixels; 0: none): the buttons stand inside it. */ inset = 0): void {
  if (!el) return;
  el.style.transform = '';
  if (!panels.length && !(inset > 0)) return;
  const b = el.getBoundingClientRect(), c = canvas.getBoundingClientRect();
  if (!(b.width > 0) || !(c.width > 0)) return;
  const x0 = b.left - c.left - frame.x, y0 = b.top - c.top - frame.y;
  // Inside the frame first, then clear of the panels.
  const x = inset > 0 ? Math.min(x0, c.width - frame.x - inset - 6 - b.width) : x0, y = inset > 0 ? Math.min(y0, c.height - frame.y - inset - 6 - b.height) : y0;
  const move = clearPlace([x, y, b.width, b.height], panels, c.height - frame.y);
  const dx = Math.round(x - x0 + move[0]), dy = Math.round(y - y0 + move[1]);
  if (dx || dy) el.style.transform = `translate(${dx}px, ${dy}px)`;
}

/** How far a box must move to lie on no panel, with a little room: up, or (where up leaves the map) to the left. [0, 0] where it lies on none. */
export function clearPlace(box: readonly [number, number, number, number], panels: ReadonlyArray<readonly [number, number, number, number]>, height: number, room = 6): [number, number] {
  const hits = (x: number, y: number) => panels.find((p) => x < p[0] + p[2] + room && x + box[2] > p[0] - room && y < p[1] + p[3] + room && y + box[3] > p[1] - room);
  if (!hits(box[0], box[1])) return [0, 0];
  // Up, past each panel met on the way.
  let y = box[1];
  for (let i = 0; i < 8; i++) { const p = hits(box[0], y); if (!p) break; y = p[1] - room - box[3]; }
  if (y >= room && y > height * 0.35 && !hits(box[0], y)) return [0, Math.round(y - box[1])];
  // To the left, likewise.
  let x = box[0];
  for (let i = 0; i < 8; i++) { const p = hits(x, box[1]); if (!p) break; x = p[0] - room - box[2]; }
  if (x >= room && !hits(x, box[1])) return [Math.round(x - box[0]), 0];
  return y >= room && !hits(box[0], y) ? [0, Math.round(y - box[1])] : [0, 0];
}

function MapHud({ view, raise = 0, buttons }: { view: View; raise?: number; buttons?: React.RefObject<HTMLDivElement | null> }) {
  const s = useStore();
  const space = s.world?.get('map_space', s.spaceId);
  const star = isStarMap(space);
  const radius = space?.radius_m ?? 6371000;
  // The scale bar is in light-years on a star map and in kilometres on a planet.
  const kmPerPx = star ? lightYearsPerPixel(view) : (radius / 1000) * radiansPerPixel(view);
  const target = kmPerPx * 120;
  const nice = [1, 2, 5].flatMap((m) => [0.01, 0.1, 1, 10, 100, 1000, 10000].map((e) => m * e)).sort((a, b) => a - b).filter((x) => x <= target).pop() ?? target;
  // Over a pale background (a paper theme) the scale bar is drawn dark.
  const lk = star && s.world ? s.lookPreview ?? mapLook(space) : null;
  const theme = lk ? findTheme(lk.theme, lk, themeLibrary(s.world!)) : null;
  const paper = !!lk && luminance(String(lk.set['background.colour'] ?? theme!.values['background.colour'])) > 0.3;
  // When the map draws its own scale bar (Style, Legend and titles), the screen's one steps aside.
  const lookOf = (key: string) => lk!.set[key] ?? theme!.values[key];
  const mapHasScale = !!lk && lookOf('legend.scale') === true;
  // ...and the zoom buttons stand above it when it sits in their corner.
  // (D6009) ...and above the look's frame, where it has one (the furniture stands inside it: `drawFurniture`).
  const room = lk ? frameRoomOf(lookOf) : 0;
  const edge = room > 0 ? room + Math.max(8, Number(lookOf('legend.margin') ?? 24)) : Number(lookOf('legend.margin') ?? 24);
  const lift = mapHasScale && lookOf('legend.scalePos') === 'bl'
    ? scaleBarReach(view.unit, Number(lookOf('legend.size') ?? 1), edge) + 6 : room > 0 ? Math.max(0, room * view.unit - 4) : 0;
  // (D6000) A star map is seen flat, or in 3D, where each star stands at its real height.
  const deep = star && in3D(s.camera);
  return (
    <div className="map-hud" style={lift || raise ? { bottom: `${10 + lift + raise}px` } : undefined}>
      <div className={`scalebar${paper ? ' on-paper' : ''}`} hidden={mapHasScale}><div style={{ width: `${nice / kmPerPx}px` }} /><span>{star ? `${nice.toLocaleString()} ${nice === 1 ? 'light-year' : 'light-years'}` : nice >= 1 ? `${nice.toLocaleString()} km` : `${(nice * 1000).toFixed(0)} m`}</span></div>
      <div className="hud-buttons" ref={buttons}>
        <button className="icon-only" title="Zoom in" onClick={() => s.setCamera(star ? zoomCameraAt(s.camera, s.mapSize[0], s.mapSize[1], s.mapSize[0] / 2, s.mapSize[1] / 2, 0.5) : { ...s.camera, zoom: s.camera.zoom + 0.5 })}><Icon name="plus" /></button>
        <button className="icon-only" title="Zoom out" onClick={() => s.setCamera(star ? zoomCameraAt(s.camera, s.mapSize[0], s.mapSize[1], s.mapSize[0] / 2, s.mapSize[1] / 2, -0.5) : { ...s.camera, zoom: s.camera.zoom - 0.5 })}><Icon name="minus" /></button>
        <button className="icon-only" title={star ? keyWords('The whole map (Home)') : 'Whole world'} onClick={() => (star ? s.goHome() : s.setCamera({ ...s.camera, lon: 0, lat: 0, zoom: 0, rotation: 0 }))} data-testid="home-view"><Icon name="home" /></button>
      </div>
      {star && (
        <div className="hud-depth" data-testid="hud-depth">
          <div className="row">
            <div className="seg" role="group" aria-label="How the map is seen">
              <button className={deep ? '' : 'on'} aria-pressed={!deep} data-testid="view-map" title={keyWords('The flat map, seen from straight above (`)')} onClick={() => s.seeStars(false)}>Map</button>
              <button className={deep ? 'on' : ''} aria-pressed={deep} data-testid="view-3d" title={keyWords('The stars where they stand in space (`). Drag turns, right-drag moves, scroll zooms, middle-drag flies in and out.')} onClick={() => s.seeStars(true)}>3D</button>
            </div>
            <button
              className={s.sideStrip ? 'on' : ''} data-testid="side-strip-toggle"
              title="A strip under the map: star heights seen from the side. Not exported."
              onClick={() => s.set({ sideStrip: !s.sideStrip })}
            >Side view</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** A point inside a screen polygon (centroid when inside, otherwise a nearby interior point). */
function interiorSample(r: Pt[]): Pt | null {
  if (r.length < 3) return null;
  const a = signedArea(r);
  let cx = 0, cy = 0;
  for (let i = 0; i < r.length; i++) {
    const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length];
    const f = x1 * y2 - x2 * y1;
    cx += (x1 + x2) * f; cy += (y1 + y2) * f;
  }
  const c: Pt = [cx / (6 * a), cy / (6 * a)];
  if (pointIn(r, c)) return c;
  for (let i = 0; i < r.length; i++) {
    const m: Pt = [(r[i][0] + r[(i + 1) % r.length][0]) / 2, (r[i][1] + r[(i + 1) % r.length][1]) / 2];
    for (const t of [0.1, 0.3, 0.5]) {
      const q: Pt = [m[0] + (c[0] - m[0]) * t, m[1] + (c[1] - m[1]) * t];
      if (pointIn(r, q)) return q;
    }
  }
  return null;
}

function pointIn(r: Pt[], p: Pt): boolean {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

