import { strokeNote } from './Dialogs.tsx';
import { featureMenu } from './ContextMenu.tsx';

/** (D537, history-41, history-51) A new city or person, named, placed where the map was clicked (from the date viewed). */
async function newThingHere(type: 'settlement' | 'character', ll: [number, number]): Promise<void> {
  const name = await store.askText(type === 'settlement' ? 'New city' : 'New person', 'Its name', '', 'Create');
  if (!name?.trim()) return;
  const id = store.execute((wd) => cmd.createEntity(wd, { type_id: type, name: name.trim() }));
  if (!id) return;
  store.execute((wd) => cmd.placeCharacter(wd, { spaceId: store.spaceId, entity: id, lon: ll[0], lat: ll[1], mode: placementMode() }));
  store.set({ selection: { kind: 'entity', id }, multi: null, placeValue: id });
}
import { ownersInRect, ownersAlong, ownerAtScreen, wholePieces, type MapAt } from '../map-select.ts';
import { canDropOnMap, dropOnMap, giveItems, placeHere } from '../list-drag.ts';
import { historyToAsk, whatHappenedHere } from '../things.ts';
import { calendarNow } from '../calendar-now.ts';
import { FlatSideView } from './FlatSide.tsx';
import { FlatChosenBar } from './FlatChosenBar.tsx';
import { FlatRefitChip } from './FlatRefit.tsx';
import { WorkYearBadge } from './FlatBuild.tsx';
import { MAIN_BRANCH } from '../../world-model/schema.ts';
import { branchName } from '../../temporal-engine/branches.ts';
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FrameMeter } from '../frame-meter.ts';
import { useLiveMap, useStore, store } from '../store.ts';
import { OwnMapSigns } from './OwnMapSigns.tsx';
import { MapFrames } from './MapFrames.tsx';
import { MAP_DRAG_TYPE, placeAt, ownMapsHere, openOwnMap, linkDropped, placesCanHaveMaps } from '../own-maps.ts';
import { brushKey } from '../sculpt-brush.ts';
import { controlsKey } from '../keys.ts';
import { useMapBox, useSides } from '../plan/turn.ts';
import { usePlanPart, planNow } from '../plan/plan.ts';
import type { RenderOptions } from '../../render-engine/map-renderer.ts';
import { countriesOf, mapHere, onGround } from '../plan/ground.ts';
import { asksMenu, cursorNow, handDown, handLeaves, handMenu, handMove, handStops, handUp, planFrame, useHand } from '../plan/map-hand.ts';
import { mapPicture, shotPicture } from '../plan/picture.ts';
import { PlanOnMap } from '../plan/PlanOnMap.tsx';
import { ChangeOnMap } from './ChangeOnMap.tsx';
import { PlanGuide } from '../plan/PlanGuide.tsx';
import {
  makeView, widerView, screenToLonLat, lonLatToScreen, panCamera, zoomCameraAt, radiansPerPixel, cameraKey, shapedByMeridian, rotatePoint, viewBounds, metresPerPixel, type View, type Camera,
} from '../../render-engine/camera.ts';
import { DEFAULT_STYLE, frontsMindLand, type PassName } from '../../render-engine/map-renderer.ts';
import { FLAT_PASSES } from '../../render-engine/flat-draw.ts';
import { flatOf, roundLength, flatFit, radiusOf, thingCount } from '../../domain/flat.ts';
import { flatTakes, flatDown, flatMove, flatUp, flatDouble, flatKey, flatThingAt, drawFlatOverlay, setFlatRedraw, flatHoverCursor } from '../flat-tool.ts';
import type { TerrainNest } from '../../render-engine/terrain-gl.ts';
import { isFeatureKind } from '../../render-engine/feature-style.ts';
import { finishFeatureDrawing } from './Features.tsx';
import { placementMode } from './Characters.tsx';
import { placedSources, disasterLook, disasterSize } from './Fields.tsx';
import { chosenStrikes, chosenMark, setMark, ctrlClickStrike, toggleChosen, pressCondition, takeOneOut } from '../disaster-looks-ui.ts';
import { newConditionSource } from '../../domain/condition-looks.ts';
import { disasterThings, disasterAt, disasterOfFeature, type DisasterThing } from '../../domain/disaster-things.ts';
import { regionIndex } from './Regions.tsx';
import { drawStateGuides } from '../guides.ts';
import { bordersAt } from '../../domain/border-points.ts';
import { periodChangesNow, GAINED_COLOR, LOST_COLOR } from './CountryHistory.tsx';
import { processLasso, densify, orientInteriorLeft, signedArea, splitLoops, simplify, smooth, type Pt, dedupe, ringFromMapPoints } from '../../render-engine/stroke.ts';
import { geoCentroid } from 'd3-geo';
import { lonLatToVec, E7 } from '../../geo-kernel/vec.ts';
import { outlineOf, eventFaces, drawOutline } from '../map-outline.ts';
import { cameraAt, timeAt, overlaysAt, drawOverlays, withStillCamera, unspun, moveOverlay, shotTransitions, trailsStart, newTextBox, resetCamera, type ShotSettings, type OverlayRect } from '../../presentation/sequence.ts';
import { filmNow } from '../../presentation/film-moves.ts';
import { PreviewExtras } from './Presentation.tsx';
import { unfoldFor } from '../shell/dock.ts';
import { playedOnMap, stageShown, worldPlayed } from '../change-stage.ts';
import { borderPlay } from '../border-play.ts';
import { shotLooksAt } from '../../presentation/shot-looks.ts';
import { transitionOptions, drawShotOverlays, lookStyles, overlayKeepOut } from '../../presentation/export-driver.ts';
import { finishLook } from '../../presentation/looks.ts';
import { parseJSON, slerpLonLat } from '../../temporal-engine/engine.ts';
import { compare, fromStore, gregorian, formatYear } from '../../core-time/index.ts';
import { basemapSourceOf, shown, minLakeKm2, terrainLook, seaLevelPoints, planetOf, sculptOf, terrainSourceOf, isPaleoEarth, simOf } from '../../world-model/world-settings.ts';
import { stampsAt, OUTLINE_TOOLS, isRoundTip, tipped } from '../../terrain/sculpt.ts';
import { BUILT, sculpted } from '../../terrain/sculpt-cache.ts';
import { labelFont, onTurnedLabel, turnHandleAt, turnTowards } from '../../render-engine/label-style.ts';
import type { LabelInfo } from '../../render-engine/map-renderer.ts';
import { strokeAtScreen, strokeDistance, movedPath, scaledStroke, strokeCentre, resizeHandle } from '../../terrain/stroke-edit.ts';
import { simplifyStroke, type RiverShape } from '../../terrain/river-course.ts';
import { paintedCover } from '../../terrain/cover.ts';
import { riversSoon, runsRivers } from '../../terrain/river-cache.ts';
import { detailNeed, type DetailGrid } from '../../terrain/detail.ts';
import { detailStack, detailLoading } from '../../terrain/detail-cache.ts';
import { closeColours, closeIce } from '../../terrain/mapcolour-tiles.ts';
import { simCloseColours, wearColours } from '../mapcolour-sim.ts';
import { ownRock, tintsMeanwhile } from '../mapcolour-source.ts';
import { coloursComeIn } from '../mapcolour-fade.ts';
import { ownOverview, preparing, onPrepared } from '../../terrain/prepared.ts';
import { PALETTES } from '../../terrain/look.ts';
import { photoNeed, METRES_PER_DEGREE, PHOTO_CREDIT, type PhotoRegion } from '../../terrain/photo.ts';
import { photoSoon } from '../../terrain/photo-cache.ts';
import { seaLevelAt } from '../../terrain/sea-level.ts';
import { ageOf, glacialSeaAt, paleoLabelAt } from '../../terrain/paleo.ts';
import { reliefDetailSoon, coverPicture, reliefSeconds, sayMinutes, finerFromKept, lastMaking, sayMaking, RELIEF_CLOSE_M, QUALITIES, reliefKey } from '../planet-relief.ts';
import { REAL_LAND_SECONDS } from '../real-land.ts';
import { handLandOf } from '../../world-model/hand-land.ts';
import { jobFor, secondsLeft, leftWords, stopJob, useJobs } from '../jobs.ts';
import { closeUpStack, closeLevelFor, closeUpMaking, closeLevelWords } from '../planet-closeups.ts';
import { defaultWorkers } from '../planet-engine.ts';
import { recordTransition } from '../record-length.ts';
import { hoverBorder, clickBorder, drawBorderMoves, sawMoveNotes, bordersClickable } from '../border-move-ui.ts';
import { BorderMoveBox, MovingStrip } from './BorderMoveBox.tsx';
import { loadBasemapDetail, pixelsPerDegree, visibleBounds, DETAIL_PIXELS_PER_DEGREE, type Basemap } from '../../render-engine/basemap.ts';
import { prepareSmart, smartLine, type SmartPrepared, type SmartWeights } from '../../render-engine/smart-brush.ts';
import { smartInputFor } from '../smart-input.ts';
import { reachAt } from './Reach.tsx';
import { SmartAdjustPanel } from './SmartBrush.tsx';
import { aloneWorld, keptBy, holdsField } from '../stage.ts';
import { previewWorld, litWorld, looksMenu, chosenLookMenu, groupHere, hereMenu } from '../looks-stage.ts';
import { chosenThings } from '../choose-things.ts';
import { boxPress, ctrlPress, ringChosen } from '../choose-many.ts';
import { boxInHand, lightWearers, lookInHand, lookOpen, pressInHand, wearerIds } from '../look-hand.ts';
import { chosenMarks, markStrikesMeant } from '../look-marks.ts';
import { focusPart, type Part } from '../panels/LookParts.tsx';
import { thingsUnder, pressUnder } from '../look-press.ts';
import { LookHover, pressesNow } from './LookHover.tsx';
import { boxShape, brushPath, screenPath, traceSegs, drawingAt, withoutRepeats, textBox, hitsShape, type LL as DrawLL, type Pt as DrawPt, type DrawAnchor, type TextShape } from '../../domain/drawings.ts';
import { drawingNow } from '../panels/DrawingLooks.tsx';
import { CompareBar } from './CompareBar.tsx';
import { QuietMenu, QuietViews, mapCalm, PreviewChoices, usePreviewFollow } from './QuietMenu.tsx';
import { TerrainSection } from './ShowDialog.tsx';
import type { AdjustState, MenuItem } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { flatten, hitTest, splitPiece, moveAnchor, moveHandle, mirror, type Anchor, type Hit } from '../bezier-path.ts';
import { wheelPixels, touchpadOn, spaceHeld, spaceUsed } from '../gestures.ts';
import { openMenu, openHere, entityMenu } from './ContextMenu.tsx';
import { vertexAnswered } from './Dialogs.tsx';
import { keptAnswer } from '../answers.ts';
import { cornerKeepOut } from '../corner-keep-out.ts';
import { bringInFiles } from '../flat-bring-files.ts';
import { uiFont } from '../ui-font.ts';
import { Icon } from './Icon.tsx';
import { heldWithin } from '../../domain/groups.ts';

type Drag =
  | { kind: 'none' }
  | { kind: 'pan'; x: number; y: number; moved: number; startX: number; startY: number; pin?: boolean; menu?: boolean }
  // (D668) In Plan: the hand that writes and draws there (plan/map-hand.ts).
  | { kind: 'plan' }
  // (D671) ... the right button pressed on a shot's picture, which nothing moves there.
  | { kind: 'press'; at: Pt }
  // Brush points are kept as map positions (longitude, latitude), so zooming or panning in the
  // middle of a stroke never changes the shape being drawn.
  | { kind: 'lasso'; points: Pt[] }
  | { kind: 'vertex'; vid: number; x: number; y: number; moved: number }
  // The border pen: points go straight into the current draft (map positions).
  | { kind: 'pen' }
  // A path of curves (D232; the precise shape, or the border pen in curves): a new anchor's handles pulled out, an
  // anchor moved, or a handle moved; `start` the anchors as they were when pressed, `ll0` where it was pressed.
  | { kind: 'bz'; target: 'pen' | 'shape'; mode: 'new' | 'anchor' | 'handle'; index: number; which?: 'i' | 'o'; from: Pt; ll0: Pt; start: Anchor[]; moved: number; closeOnUp?: boolean }
  // A text or the current-events box dragged on the shot preview.
  | { kind: 'overlay'; id: string; x: number; y: number; from: { x: number; y: number } }
  // (present-35, D527) A callout's pointer tip dragged to another place on the preview.
  | { kind: 'callout-tip'; id: string; moved: number }
  // A character's marker dragged to a new place (from the date being viewed).
  | { kind: 'character'; entity: string; from: Pt; moved: number }
  // The border eraser's stroke (map positions).
  | { kind: 'erase'; points: Pt[] }
  // The Shapes tool's box (S8, D251), dragged out on the screen.
  | { kind: 'draw-box'; from: Pt; to: Pt; square: boolean }
  // The Brush's stroke (D256), as the pointer went (screen pixels).
  | { kind: 'draw-stroke'; points: Pt[] }
  // A point or a handle of the drawing chosen moved with Select (D252): its anchors as they were and as they are now.
  | { kind: 'draw-edit'; owner: string; drawingId: string; shape: number; hit: Hit; start: DrawAnchor[]; now: DrawAnchor[]; closed: boolean; ll0: Pt; from: Pt; moved: number; alt: boolean; text: TextShape | null }
  // A stroke of the sculpting brush (map positions; D98).
  | { kind: 'sculpt'; points: Pt[]; alt?: boolean }
  // A stroke of the Disasters tool's brush (map positions; D233): many disasters scattered along it.
  | { kind: 'scatter'; points: Pt[] }
  // A freehand area or line on a feature layer (map positions).
  | { kind: 'feature'; points: Pt[] }
  // The line between two dates being compared, dragged across the map.
  | { kind: 'swipe' }
  // The Split tool: a line drawn across a country, or a click on the part that changes hands (map positions; D76).
  | { kind: 'cut'; points: Pt[]; x: number; y: number; moved: number }
  // The region picker: a click on a region, or a box dragged around several (screen pixels; D78).
  | { kind: 'pickbox'; x: number; y: number; cx: number; cy: number; moved: number }
  // Choosing several countries (D189): a box dragged with Shift (screen pixels); a stroke with Ctrl and Shift held.
  | { kind: 'selbox'; x: number; y: number; cx: number; cy: number; moved: number }
  | { kind: 'selpaint'; last: Pt; ids: string[] }
  // A point of a river chosen (D220), dragged to a new place (map positions; the river is worked out again when let go).
  | { kind: 'river-point'; id: string; index: number; path: Array<[number, number]>; x: number; y: number; moved: number }
  // A disaster chosen (D363), dragged by its mark to a new place (a map position; moved when let go).
  | { kind: 'disaster-move'; id: string; at: [number, number]; x: number; y: number; moved: number }
  // (D565) A stroke of the sculpting brush chosen, moved whole or resized by its handle (map positions; worked out again
  // when let go): its path and brush width as they would be.
  // (D566, looks-55) A country's label picked up on the Looks page: moved (its middle where it would go, unturned view
  // pixels) or turned by its round handle (degrees); put there when let go.
  | { kind: 'label-edit'; mode: 'move' | 'turn'; lab: LabelInfo; ox: number; oy: number; nx: number; ny: number; angle: number; x: number; y: number; moved: number }
  | { kind: 'stroke-edit'; id: string; mode: 'move' | 'size'; from: [number, number]; centre: Pt; d0: number; base: Array<[number, number]>; baseKm: number; path: Array<[number, number]>; radiusKm: number; x: number; y: number; moved: number };

/** Where the shot preview last drew its texts and the events box (frame pixels), to pick them up. */
let overlayRects: OverlayRect[] = [];
/** The same, for the tests. */
export function shotOverlayRects(): OverlayRect[] { return overlayRects; }
/** (present-35) A callout's tip being dragged: the place it points at, shown before it is kept. */
let tipDrag: { id: string; at: [number, number] } | null = null;
const withAnchor = (sh: ShotSettings, id: string, at: [number, number]): ShotSettings => ({ ...sh, overlays: sh.overlays.map((o) => (o.id === id && o.box ? { ...o, box: { ...o.box, anchor: at } } : o)) });
const withTip = (sh: ShotSettings): ShotSettings => (tipDrag ? withAnchor(sh, tipDrag.id, tipDrag.at) : sh);

export function currentShot(): ShotSettings | null {
  const w = store.world;
  if (!w || !store.shotId) return null;
  const row = w.get('sequence', store.shotId);
  const st = row ? parseJSON<ShotSettings | null>(row.settings, null) : null;
  // (D9008, border moves) As the history stands now: how long the film stands at its ends is worked out from it.
  return st && filmNow(w, store.engineFor(st.branch), st);
}

/** The frame rectangle of a shot inside the viewport (letterboxed). */
export function frameRect(shot: ShotSettings, w: number, h: number) {
  const aspect = shot.width / shot.height;
  let fw = w - 24, fh = fw / aspect;
  if (fh > h - 24) { fh = h - 24; fw = fh * aspect; }
  return { x: (w - fw) / 2, y: (h - fh) / 2, w: Math.max(1, fw), h: Math.max(1, fh) };
}

/**
 * The border eraser: every border the stroke crosses (or passes within a few pixels of) is erased:
 * the country where the stroke starts takes the land on the other side of each, from the date being
 * viewed (or in the event being recorded). One undo step.
 */
/** A stroke of the sculpting brush (D98), kept in the base world or from the date viewed. */
function sculptStroke(points: Pt[], alt = false): void {
  const s = store, b = s.sculpt;
  // (mapstudio-53) Alt held: Raise lowers and Lower raises.
  const tool = alt && b.tool === 'raise' ? 'lower' : alt && b.tool === 'lower' ? 'raise' : b.tool;
  if (!points.length || !s.world) return;
  // (An outline needs three points to enclose anything; a river two, from its source to its mouth: D169.)
  if ((OUTLINE_TOOLS.includes(b.tool) && points.length < 3) || (b.tool === 'river' && points.length < 2)) { s.toast(b.tool === 'river' ? 'Draw from source to mouth.' : 'Draw round the area.', 'info'); return; }
  if (b.tool === 'river') {
    // (A river, D220: kept as the points where the stroke turns, to within a quarter of its valley's width.)
    const R = (s.world.get('map_space', s.spaceId)?.radius_m ?? 6371008.8) / 1000;
    addRiver(simplifyStroke(points.map((q) => [q[0], q[1]] as [number, number]), Math.max(2, b.radiusKm * 0.25), R), 'brush');
    return;
  }
  s.execute((wd) => cmd.addTerrainStamp(wd, s.spaceId, {
    tool, path: points.map((q) => [q[0], q[1]] as [number, number]), radiusKm: b.radiusKm, strength: b.strength,
    seed: 1 + Math.floor(Math.random() * 999_999), from: b.dated && Number.isFinite(s.time.day) ? { day: s.time.day, ms: s.time.ms } : null,
    ...(b.tool === 'biome' ? { biome: b.biome } : {}),
    // (The brush's tip, D218: for the brushes that paint with one, not outlines, rivers or biomes.)
    ...(tipped(b.tool) && !isRoundTip(b.tip) ? { tip: b.tip } : {}),
  }));
}

/** A river through these points (D220), from its source, with the settings in the options bar; then chosen. */
function addRiver(path: Array<[number, number]>, drawn: 'pen' | 'brush'): void {
  const s = store, b = s.sculpt;
  if (path.length < 2 || !s.world) { s.toast('Draw from source to mouth.', 'info'); return; }
  const id = s.execute((wd) => cmd.addTerrainStamp(wd, s.spaceId, {
    tool: 'river', path, radiusKm: b.radiusKm, strength: b.strength, river: { ...b.river, drawn },
    seed: 1 + Math.floor(Math.random() * 999_999), from: b.dated && Number.isFinite(s.time.day) ? { day: s.time.day, ms: s.time.ms } : null,
  }));
  if (id) s.set({ selection: { kind: 'river', id, spaceId: s.spaceId } });
}

/** A river's points and the line through them (D220), pale; `active` the point being moved; `to` where the pen's next point would go. */
function drawRiverGuide(ctx: CanvasRenderingContext2D, v: View, pts: Array<[number, number]>, active: number, to: Pt | null): void {
  const q = pts.map(([lon, lat]) => lonLatToScreen(v, lon, lat));
  ctx.save();
  ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)'; ctx.setLineDash([5, 4]);
  ctx.beginPath();
  let on = false;
  for (const p of q) { if (!p) { on = false; continue; } if (on) ctx.lineTo(p[0], p[1]); else { ctx.moveTo(p[0], p[1]); on = true; } }
  if (to && on) ctx.lineTo(to[0], to[1]);
  ctx.stroke();
  ctx.setLineDash([]);
  q.forEach((p, i) => {
    if (!p) return;
    ctx.beginPath(); ctx.arc(p[0], p[1], i === active ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fillStyle = i === active ? '#ffd166' : i === 0 ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.7)'; ctx.fill();
    ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(16, 22, 29, 0.8)'; ctx.stroke();
  });
  ctx.restore();
}

/** The river chosen on this map (D220), if one is: its stamp. */
function chosenRiver() {
  const s = store, sel = s.selection;
  if (sel?.kind !== 'river' || sel.spaceId !== s.spaceId || !s.world) return null;
  return sculptOf(s.world.get('map_space', s.spaceId)).find((st) => st.id === sel.id && st.tool === 'river') ?? null;
}

/**
 * (D566, looks-55) The chosen country's label on the Looks page: a faint frame round it and the round handle that turns
 * it; while a label is moved or turned (`d`), its text where it would go.
 */
function drawLabelGuide(ctx: CanvasRenderingContext2D, v: View, d: { lab: LabelInfo; nx: number; ny: number; angle: number; moved: number } | null): void {
  const sel = store.selection;
  const lab = d ? d.lab : sel?.kind === 'entity' ? store.renderer.lastLabels.find((l) => l.entityId === sel.id && l.drawn !== false && l.w) : undefined;
  if (!lab || !lab.w || !lab.h) return;
  const x = d && d.moved > 3 ? d.nx : lab.x, y = d && d.moved > 3 ? d.ny : lab.y, angle = d ? d.angle : lab.angle ?? 0;
  ctx.save();
  if (v.rotation) { ctx.translate(v.cx, v.cy); ctx.rotate((v.rotation * Math.PI) / 180); ctx.translate(-v.cx, -v.cy); }
  const hd = turnHandleAt(x, y, lab.w, lab.size, angle);
  ctx.save();
  ctx.translate(x, y); ctx.rotate((angle * Math.PI) / 180);
  if (d && d.moved > 3) {
    ctx.font = labelFont(lab.style, lab.size); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = 0.85;
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1, lab.size * lab.style.haloWidth); ctx.strokeStyle = lab.style.haloColor; ctx.strokeText(lab.text, 0, 0);
    ctx.fillStyle = lab.style.color; ctx.fillText(lab.text, 0, 0); ctx.globalAlpha = 1;
  }
  ctx.setLineDash([4, 3]); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255, 209, 102, 0.8)';
  ctx.strokeRect(-lab.w / 2 - 3, -lab.h / 2 - 3, lab.w + 6, lab.h + 6);
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(lab.w / 2 + 3, 0); ctx.lineTo(Math.hypot(hd[0] - x, hd[1] - y) - 5, 0); ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.arc(hd[0], hd[1], 5, 0, Math.PI * 2); ctx.fillStyle = '#ffd166'; ctx.fill();
  ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(16, 22, 29, 0.85)'; ctx.stroke();
  ctx.restore();
}

/** (D565) The stroke of the sculpting brush chosen on this map (not a river), if one is. */
function chosenStroke() {
  const s = store, sel = s.selection;
  if (sel?.kind !== 'stroke' || sel.spaceId !== s.spaceId || !s.world) return null;
  return sculptOf(s.world.get('map_space', s.spaceId)).find((st) => st.id === sel.id && st.tool !== 'river') ?? null;
}

/** (D565) Kilometres to screen pixels on this map. */
const pxPerKm = (v: View) => 1 / (radiansPerPixel(v) * ((store.world?.get('map_space', store.spaceId)?.radius_m ?? 6371008.8) / 1000));

/** (D565) A chosen stroke shown: its line dashed, the ground its brush reached faintly, and its handle for resizing. */
function drawStrokeGuide(ctx: CanvasRenderingContext2D, v: View, tool: string, path: Array<[number, number]>, radiusKm: number): void {
  const q = path.map(([lon, lat]) => lonLatToScreen(v, lon, lat));
  const r = Math.max(2, radiusKm * pxPerKm(v));
  const closed = OUTLINE_TOOLS.includes(tool as never);
  const line = () => {
    ctx.beginPath();
    let on = false;
    for (const p of q) { if (!p) { on = false; continue; } if (on) ctx.lineTo(p[0], p[1]); else { ctx.moveTo(p[0], p[1]); on = true; } }
    if (closed && q[0] && on) ctx.lineTo(q[0][0], q[0][1]);
  };
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (!closed && r < 600) {
    line(); ctx.lineWidth = r * 2; ctx.strokeStyle = 'rgba(255, 209, 102, 0.16)'; ctx.stroke();
    if (q.length === 1 && q[0]) { ctx.beginPath(); ctx.arc(q[0][0], q[0][1], r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255, 209, 102, 0.16)'; ctx.fill(); }
  }
  line(); ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'; ctx.setLineDash([5, 4]); ctx.stroke();
  ctx.setLineDash([]);
  const h = resizeHandle(path, (ll) => lonLatToScreen(v, ll[0], ll[1]), closed ? 0 : r);
  if (h) { ctx.fillStyle = '#ffd166'; ctx.strokeStyle = 'rgba(16, 22, 29, 0.85)'; ctx.lineWidth = 1.2; ctx.fillRect(h[0] - 5, h[1] - 5, 10, 10); ctx.strokeRect(h[0] - 5, h[1] - 5, 10, 10); }
  ctx.restore();
}

function eraseBorders(stroke: Pt[], view: View): void {
  const s = store, w = s.world!, e = s.engine!;
  if (stroke.length < 2 || !s.layerId) return;
  const arr = w.arrangement(s.spaceId);
  const scr = stroke.map((q) => lonLatToScreen(view, q[0], q[1])).filter((q): q is Pt => !!q);
  if (scr.length < 2) return;
  const states = e.partitionState(s.spaceId, s.layerId, s.time);
  const ownerOf = (f: number) => states.get(f)?.value ?? null;
  const start = e.valueAtPoint(s.spaceId, s.layerId, lonLatToVec(stroke[0][0], stroke[0][1]), s.time);
  // Only borders on screen near the stroke: a box test first, then the distance in pixels.
  const lons = stroke.map((q) => q[0]), lats = stroke.map((q) => q[1]);
  const pad = 2;
  const box = [Math.min(...lons) - pad, Math.min(...lats) - pad, Math.max(...lons) + pad, Math.max(...lats) + pad];
  const near = (a: Pt, b: Pt) => {
    for (let i = 1; i < scr.length; i++) if (segSegDist(a, b, scr[i - 1], scr[i]) <= 5) return true;
    return false;
  };
  const take = new Set<number>();
  let crossed = 0;
  for (const sg of arr.segments.values()) {
    const va = arr.vertices.get(sg.a)!, vb = arr.vertices.get(sg.b)!;
    const ax = va.lon / E7, ay = va.lat / E7, bx = vb.lon / E7, by = vb.lat / E7;
    if (Math.max(ax, bx) < box[0] || Math.min(ax, bx) > box[2] || Math.max(ay, by) < box[1] || Math.min(ay, by) > box[3]) continue;
    const l = ownerOf(sg.left_face), r = ownerOf(sg.right_face);
    if ((l ?? '') === (r ?? '')) continue; // not a border at this date
    const pa = lonLatToScreen(view, ax, ay), pb = lonLatToScreen(view, bx, by);
    if (!pa || !pb || !near(pa, pb)) continue;
    crossed++;
    if ((l ?? '') !== (start ?? '')) take.add(sg.left_face);
    if ((r ?? '') !== (start ?? '')) take.add(sg.right_face);
  }
  if (!take.size) { s.toast(crossed ? 'Nothing to erase there.' : 'Drag across a border to erase it.'); return; }
  // The whole touching piece across each border goes (a country drawn in several parcels is still one
  // piece), so no border reappears further on.
  const whole = wholePieces(arr, ownerOf, take);
  const who = start ? w.get('entity', start)?.name ?? 'the country' : 'nobody';
  const rev = w.revision;
  s.execute((wd, en) => cmd.assignFaces(wd, en, { spaceId: s.spaceId, layerId: s.layerId, leaves: [...whole], value: start, mode: placementMode() }));
  if (w.revision !== rev) s.result(`Erased: the land across went to ${who}.`);
}

function segSegDist(a: Pt, b: Pt, c: Pt, d: Pt): number {
  const cross = (p: Pt, q: Pt, r: Pt) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = cross(a, b, c), d2 = cross(a, b, d), d3 = cross(c, d, a), d4 = cross(c, d, b);
  if (((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0))) return 0;
  const pd = (p: Pt, u: Pt, v: Pt) => {
    const dx = v[0] - u[0], dy = v[1] - u[1], L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((p[0] - u[0]) * dx + (p[1] - u[1]) * dy) / L)) : 0;
    return Math.hypot(p[0] - u[0] - t * dx, p[1] - u[1] - t * dy);
  };
  return Math.min(pd(a, c, d), pd(b, c, d), pd(c, a, b), pd(d, a, b));
}

/** Store the preview's view as the current shot's camera (still for the whole shot). */
function commitShotCamera(): void {
  const sh = currentShot(), cam = store.presentCamera, id = store.shotId;
  if (!sh || !cam || !id) return;
  store.execute((w) => cmd.updateSequence(w, id, { settings: withStillCamera(sh, unspun(sh, cam, store.shotFrame)) }));
  store.set({ presentCamera: null });
}

/** The view the map was last drawn with (it may be holding a meridian while the map moves; see MapView), and whether that was a shot's preview. */
/** (The flat maps' later step 2) Files dragged over a flat map: brought in as its things (not while a map is dragged from the Maps list). */
const bringsFiles = (e: React.DragEvent) => [...e.dataTransfer.types].includes('Files') && ![...e.dataTransfer.types].includes(MAP_DRAG_TYPE) && !!flatOf(store.world?.get('map_space', store.spaceId));
let shownView: { view: View; preview: boolean } | null = null;
export function shownMapView(): { view: View; preview: boolean } | null { return shownView; }

/** The country (or faction) a shot shows at a place at the frame shown (D239): on the topmost of its layers holding it. */
export function shotCountryAt(sh: ShotSettings, lon: number, lat: number): string | null {
  const w = store.world, eng = store.engineFor(sh.branch);
  if (!w || !eng) return null;
  const t = timeAt(sh, store.shotFrame), at = lonLatToVec(lon, lat), seen = (layer: string) => store.renderer.ownerShown(eng, store.spaceId, layer, lon, lat);
  const shown = w.all('layer').filter((l) => l.space_id === store.spaceId && l.kind === 'partition' && (sh.layers.length ? sh.layers.includes(l.id) : l.visible)).sort((a, b) => b.sort_order - a.sort_order);
  for (const l of shown) {
    const shows = seen(l.id), id = shows !== undefined ? shows : eng.valueAtPoint(store.spaceId, l.id, at, t);
    if (!id) continue;
    const type = w.get('entity', id)?.type_id;
    return type === 'polity' || type === 'faction' ? id : null;
  }
  return null;
}

/**
 * The country (or faction) drawn under a point of the page, if any (D238: an effect dragged from the Effects panel is
 * given to it): on the working map, or in Presentation on the shot's preview at the frame shown (D239). Null over the
 * sea, or outside the map.
 */
export function countryAtPage(pageX: number, pageY: number): string | null {
  const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement | null;
  if (!c || !store.engine || !store.world) return null;
  const r = c.getBoundingClientRect();
  if (store.mode === 'present') {
    const sh = currentShot();
    if (!sh) return null;
    const fr = frameRect(sh, r.width, r.height), x = pageX - r.left - fr.x, y = pageY - r.top - fr.y;
    if (x < 0 || y < 0 || x > fr.w || y > fr.h) return null;
    const v = shownView && shownView.preview && shownView.view.width === fr.w && shownView.view.height === fr.h ? shownView.view : makeView(store.presentCamera ?? cameraAt(sh, store.shotFrame), fr.w, fr.h);
    const ll = screenToLonLat(v, x, y);
    return ll ? shotCountryAt(sh, ll[0], ll[1]) : null;
  }
  if (store.mode !== 'world' || !store.layerId) return null;
  let width = r.width;
  // (Two timelines or dates side by side, D150: the map is the left half.)
  if (store.compare.on && store.compare.side) width = Math.max(25, Math.floor((width - SIDE_GAP) / 2));
  if (pageX < r.left || pageX > r.left + width || pageY < r.top || pageY > r.bottom) return null;
  const v = shownView && !shownView.preview && shownView.view.width === width && shownView.view.height === r.height ? shownView.view : makeView(store.camera, width, r.height);
  const id = ownerAtScreen({ engine: store.engine, world: store.world, spaceId: store.spaceId, layerId: store.layerId, t: store.time, view: v, seen: (lon, lat) => store.ownerSeen(lon, lat) }, pageX - r.left, pageY - r.top);
  const type = id ? store.world.get('entity', id)?.type_id : undefined;
  return type === 'polity' || type === 'faction' ? id : null;
}

/** How long after the last movement of the view the picture is drawn afresh, sharp (milliseconds). */
const SETTLE_MS = 110;
/** Pixels between the two sides of a side-by-side comparison (D150). */
export const SIDE_GAP = 3;
/** After this long at rest, the room around the map's kept pictures is drawn (see MapRenderer.slide). */
const FILL_AFTER_MS = 260;

/** The basemap without its most detailed coastlines (the working view's "medium coasts" setting). */
const mediumCoasts = new WeakMap<Basemap, { n: number; basemap: Basemap }>();
function withoutDetail(b: Basemap): Basemap {
  let m = mediumCoasts.get(b);
  if (!m || m.n !== b.scales.length) mediumCoasts.set(b, (m = { n: b.scales.length, basemap: { ...b, scales: b.scales.filter((sc) => sc.scale !== '10m') } }));
  return m.basemap;
}

/** The compared date's terrain on the Earth through geological time (D134): its own heights and sea. */
function compareTerrain<T extends { grid: unknown; key: string; seaLevel?: number; detail?: unknown }>(now: T, other: { grid: T['grid']; key: string } | null, seaLevel: number): T {
  // (The other date's own heights: not today's close-ups over them, D277.)
  return other ? { ...now, grid: other.grid, key: other.key, seaLevel, ...(other.key !== now.key && 'detail' in now ? { detail: null, nest: null } : {}) } : { ...now, seaLevel };
}


/** (D685: drawn again when the map has a reason to be, not whenever the page round it is.) */
export const MapView = memo(TheMap);
function TheMap() {
  const s = useLiveMap();
  // (D530, mapstudio-57) The Terrain tool taken in Map Studio while the view is Map: the Terrain view, to see the ground.
  useEffect(() => {
    const st = store, sp = st.world?.get('map_space', st.spaceId);
    if (st.tool === 'sculpt' && st.pageNow() === 'map' && sp && terrainSourceOf(sp) && st.flatView(sp.id) === 'map' && st.viewsNow().some((v) => v.id === 'terrain' && !v.disabled)) {
      st.setFlatView(sp.id, 'terrain');
      st.toast('The Terrain view is on, to see the ground as it is shaped (View › Plain map goes back).');
    }
  }, [s.tool]);
  /** The view last drawn and when it last changed; the timer that sharpens the picture once it rests. */
  const motion = useRef({ sig: '', at: 0, timer: 0, plan: false });
  const fadeFrame = useRef(0);
  /**
   * The meridian the working view is laid out around while the map is being moved (maps shaped by
   * their middle meridian only, see Camera.meridian): the camera last seen, when it last changed,
   * and the meridian held since.
   */
  const held = useRef({ cam: '', at: -Infinity, meridian: Number.NaN });
  /** Filling the room around the map's kept pictures once the view rests: the view it was last done for, the timer, and whether the next frame does it. */
  const filling = useRef({ sig: '', timer: 0, due: false });
  const speedRef = useRef<HTMLSpanElement | null>(null);
  const frameTimes = useRef<number[]>([]);
  // Frames a second (D143), beside the draw times: every frame the screen offers while the readout is shown,
  // written four times a second.
  const rateRef = useRef<HTMLSpanElement | null>(null);
  const showSpeed = s.viewSettings.showSpeed;
  useEffect(() => {
    if (!showSpeed) return;
    const meter = new FrameMeter();
    let raf = 0, written = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      meter.frame(now);
      if (now - written < 250 || !rateRef.current) return;
      written = now;
      const r = meter.read();
      rateRef.current.textContent = r ? `${r.perSecond} frames a second (longest wait ${r.longest.toFixed(0)} ms)` : '';
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [showSpeed]);
  // The picture of the other date being compared (Stage 3), drawn by its own renderer.
  const compareCanvas = useRef<OffscreenCanvas | null>(null);
  useEffect(() => () => { window.clearTimeout(motion.current.timer); window.clearTimeout(filling.current.timer); cancelAnimationFrame(fadeFrame.current); }, []);
  // (D358) When our own overview of the Earth's heights is made (or the heights' state changes), drawn again.
  useEffect(() => onPrepared(() => store.notify()), []);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // (D666) The size of the map's box, and what it shows beyond the frame Work gives it (in Plan).
  const box = useMapBox(wrapRef, 800, 600), size = box, plan = useSides().on;
  // (D533, looks-31) Words being typed on the map with the Text tool, where it was clicked.
  const [typing, setTyping] = useState<{ x: number; y: number; at: [number, number] } | null>(null);
  const drag = useRef<Drag>({ kind: 'none' });
  /** (input-15) How far the last right-drag on a shot's preview moved (a right-click that did not move opens its menu). */
  const rightMoved = useRef(0);
  const wheelTimer = useRef(0);
  /** Points of a line or area clicked out on a feature layer, as map positions (longitude, latitude). */
  const [polygon, setPolygon] = useState<Pt[]>([]);
  /** The precise shape being drawn (D232): its anchors and handles, as map positions. */
  const shape = useRef<Anchor[]>([]);
  /** What of a path of curves lies under the pointer (for the pointer's look). */
  const [bzHover, setBzHover] = useState<'' | 'anchor' | 'handle' | 'piece' | 'close'>('');
  const [cursor, setCursor] = useState<Pt | null>(null);
  // The rivers drawn on the map in the last frame (D220), for choosing one with a click.
  const riversDrawn = useRef<RiverShape[]>([]);
  const [hoverVertex, setHoverVertex] = useState<number | null>(null);
  const [, force] = useState(0);
  // (D381) The Build tool asks for the overlay to be drawn again.
  useEffect(() => { setFlatRedraw(() => force((n) => n + 1)); }, []);
  const [overOverlay, setOverOverlay] = useState(false);
  const [overSplit, setOverSplit] = useState(false);
  // The region under the pointer with the Regions tool (D78).
  const hoverRegion = useRef<number | null>(null);
  // The Border points tool shows and picks only points of borders at the date viewed: where the owners
  // on the two sides differ on a visible territory layer (an erased border's points stay in the map, for
  // the dates it existed, but are not shown). Worked out again when the map or the date changes.
  const borderPts = useRef<{ key: string; vertices: Set<number>; segments: Set<number> } | null>(null);
  function bordersNow(): { vertices: Set<number>; segments: Set<number> } {
    const w = store.world!, en = store.engine!;
    const layers = w.all('layer').filter((l) => l.space_id === store.spaceId && l.kind === 'partition' && l.visible);
    const key = `${store.spaceId}|${w.revision}|${store.time.day}|${store.time.ms}|${layers.map((l) => l.id).join(',')}`;
    if (borderPts.current?.key === key) return borderPts.current;
    borderPts.current = { key, ...bordersAt(w, en, store.spaceId, layers.map((l) => l.id), store.time) };
    return borderPts.current;
  }
  const presentation = s.mode === 'present';
  const shot = presentation ? currentShot() : null;
  // (D495) On the Timeline the map is a quiet preview: the picture alone, its choices behind one faint ☰, and clicks and
  // drags only move and zoom it, whatever tool is in hand.
  const calm = mapCalm(s.pageNow(), false, s.onStarMap), quiet = !presentation && calm.quiet, lookOnly = !presentation && calm.lookOnly;
  // (D668) In Plan the map is written and drawn on, and shows the countries of the note in hand where that has changed them.
  // (D671) In Presentation the picture of the shot is written on, and the map itself where no shot is open.
  const planDraws = plan && !lookOnly, naming = useHand((h) => (h.box?.kind === 'name' ? h.box.id : null));
  usePlanPart(mapHere);
  useEffect(() => onGround(() => force((n) => n + 1)), []);
  useEffect(() => () => planFrame(null, canvasRef), []);
  // (D518) The Timeline's small map: framed on its story, then following the chosen event.
  usePreviewFollow(lookOnly && s.mode === 'world');

  // The region of the canvas where the map is drawn, and the camera used.
  // Two timelines or dates side by side (D150): the map in the left half, the other in the right, the same place in both.
  const side = !shot && s.compare.on && !!s.compare.side && s.mode === 'world';
  // (D666) In Plan the map reaches further than in Work: the camera, the scale and every place stay those of Work's frame
  // (fw × fh), and what the box shows beyond it lies around it (whole device pixels, so that the pictures kept fit exactly).
  const px = (window.devicePixelRatio || 1) * s.viewSettings.resolution, whole = (n: number) => Math.round(n * px) / px;
  const ww = Math.max(50, size.w - box.room.left - box.room.right), wh = Math.max(50, size.h - box.room.top - box.room.bottom);
  const half = (w: number) => Math.max(25, Math.floor((w - SIDE_GAP) / 2));
  const frame = shot ? frameRect(shot, ww, wh) : { x: 0, y: 0, w: side ? half(size.w) : size.w, h: size.h };
  if (shot) { frame.x += whole(box.room.left); frame.y += whole(box.room.top); }
  const fw = shot ? frame.w : side ? half(ww) : ww, fh = shot ? frame.h : wh;
  const around = { left: shot ? 0 : whole(side ? (frame.w - fw) / 2 : box.room.left), top: shot ? 0 : whole(box.room.top), right: 0, bottom: 0 };
  around.right = frame.w - fw - around.left; around.bottom = frame.h - fh - around.top;
  const camera: Camera = shot ? (s.presentCamera ?? cameraAt(shot, s.shotFrame)) : s.camera;
  // Equal Earth and Natural Earth give everything another shape for every middle meridian, so that
  // moving such a map east or west meant preparing and drawing all of it again in every frame
  // (a shot's projection is chosen in its settings, and its camera is framed by dragging the
  // preview). While the map is being moved by hand, the view therefore keeps the meridian it had:
  // the picture only shifts and is carried along like any other. Once the map rests (or has moved
  // further than the prepared part of the map reaches) it is laid out around the camera again, as
  // a shot's frames and exports always are. A shot that is playing is never held.
  let viewCamera = camera;
  const hm = held.current;
  if ((shot ? !!s.presentCamera : true) && s.viewSettings.whileMoving === 'carry' && shapedByMeridian(camera.projection)) {
    const now = performance.now(), ck = cameraKey(camera, fw, fh);
    if (hm.cam !== ck) { hm.cam = ck; hm.at = now; }
    const off = Math.abs(((((camera.lon - hm.meridian) % 360) + 540) % 360) - 180);
    // (The view is about 375° / 2^zoom wide; the prepared part of the map reaches 0.6 of that beyond it.)
    const reach = Math.min(45, (0.5 * 375) / Math.pow(2, camera.zoom));
    if (!(now - hm.at < SETTLE_MS) || !(off <= reach)) hm.meridian = camera.lon;
    if (hm.meridian !== camera.lon) viewCamera = { ...camera, meridian: hm.meridian };
  } else { hm.cam = ''; hm.meridian = Number.NaN; }
  const holding = viewCamera !== camera;
  const view: View = widerView(makeView(viewCamera, fw, fh), around);
  if (!shot) s.mapSize = [fw, fh];
  // Where the line between two dates being compared stands: in Work's own frame, so that it stays at the turn.
  const splitX = around.left + Math.max(0, Math.min(1, s.compare.split)) * fw;
  // (D7003) On the Looks page an event's change played on the map, in its look; or alone on the stage, the map not drawn.
  // (In Plan the map itself, at the date viewed.)
  const played = presentation || plan ? null : playedOnMap(s), covered = !presentation && !plan && stageShown(s);
  // (D9006) While History plays, and for a moment after it stops, border moves are shown by Play's clock.
  const bplay = shot || presentation || plan || played || lookOnly || side ? null : borderPlay(s);
  const time = shot ? timeAt(shot, s.shotFrame) : played?.t ?? s.time;
  /** (D668) With two dates side by side only the one viewed is drawn on: where the other begins. */
  const planEdge = s.compare.on && s.mode === 'world' ? (side ? frame.w : splitX) : null;
  const planPic = shot ? shotPicture(frame, s.shotId!) : mapPicture(view);

  // Drawn before the browser paints (a passive effect would show each movement a frame late).
  useLayoutEffect(() => {
    const c = canvasRef.current;
    if (!c || !s.world || !s.engine || !s.spaceId || covered) return;
    const vs = s.viewSettings;
    const started = performance.now();
    // (The working view's sharpness setting: fewer pixels to draw, shown at the same size.)
    const dpr = (window.devicePixelRatio || 1) * vs.resolution;
    if (c.width !== Math.round(size.w * dpr) || c.height !== Math.round(size.h * dpr)) {
      c.width = Math.round(size.w * dpr);
      c.height = Math.round(size.h * dpr);
    }
    const ctx = c.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // (The renderer clears or replaces the frame itself; only a shot's frame, or the two sides, leave canvas around it.)
    if (shot || side) ctx.clearRect(0, 0, c.width, c.height);
    ctx.setTransform(dpr, 0, 0, dpr, frame.x * dpr, frame.y * dpr);
    const layers = s.world.all('layer').filter((l) => l.space_id === s.spaceId && (l.kind === 'partition' || l.kind === 'field' || isFeatureKind(l.kind)) && (shot ? (shot.layers.length ? shot.layers.includes(l.id) : l.visible) : l.visible)).sort((a, b) => a.sort_order - b.sort_order).map((l) => l.id);
    // What the map shows (D84): while working, or (the shot's preview) in exports.
    const space = s.world.get('map_space', s.spaceId);
    const where = shot ? 'export' as const : 'working' as const;
    // (D530, mapstudio-58) Map Studio's "Ground only": countries, borders, names, cities and characters out of sight
    // while working there (what the map shows is not changed).
    const groundOnly = !shot && s.mode !== 'present' && s.groundOnly && s.pageNow() === 'map';
    const on = (k: Parameters<typeof shown>[2]) => !(groundOnly && (k === 'borders' || k === 'names' || k === 'cities' || k === 'characters' || k === 'features' || k === 'fields')) && shown(space, where, k);
    const show = { lakes: on('lakes'), coastline: on('coastline'), rivers: on('rivers'), minLakeKm2: minLakeKm2(space) };
    const passes = new Set<PassName>(groundOnly ? ['background', 'land'] : ['background', 'land', 'fills']);
    // Terrain (D95), the sea level of the moment (D96) and generated planets (D97, whose land and sea
    // are their terrain's): Earth's heights loaded, a planet's made, on first use.
    // (D439) While working, the View button decides: the Terrain view draws it (with the map's own look, or the first),
    // the Map view does not. A shot's preview follows what the map keeps for presentation and exports.
    // (In Presentation with no shot chosen, too: there the View button says what the shots show.)
    const asKept = !!shot || s.mode === 'present';
    const look = asKept ? terrainLook(space) : s.workingLook(space), terrainShown = asKept ? !!look && shown(space, 'export', 'terrain') : !!look;
    // (The Earth through geological time, D134: the heights of the moment shown, and the sea of the last glacial cycle.)
    const paleo = isPaleoEarth(space);
    // (A simulated planet, D156: its land and sea through its own history.)
    const simulated = !!simOf(space);
    const seaPoints = seaLevelPoints(space), seaLevel = seaLevelAt(seaPoints, time) + (paleo ? glacialSeaAt(ageOf(time)) : 0);
    // Sculpting (D98): the strokes holding at the date viewed, applied to the heights.
    const strokes = stampsAt(sculptOf(space), time);
    // (Conditions spreading over the terrain need its heights too, D103.)
    const fieldsHere = s.world.all('layer').some((l) => l.kind === 'field' && l.space_id === s.spaceId);
    // (And fronts that mind the land, D142: the shot's look, or an event's own.)
    const needsGrid = terrainShown || seaPoints.length > 0 || !!planetOf(space) || paleo || simulated || strokes.length > 0 || fieldsHere || frontsMindLand(s.world, shot ? shotTransitions(shot) : null);
    const ground = needsGrid ? s.terrainOf(space, time) : null;
    const carved = ground ? sculpted(ground.grid, ground.key, strokes, (space?.radius_m ?? 6371008.8) / 1000) : null;
    // A planet's rivers (D99), worked out a moment after its heights (drawn without them meanwhile).
    // (A simulated planet of the second calculation, D271: its rivers follow the water that runs off its land at
    // the moment shown; none are drawn until that is worked out.)
    const simDef = simOf(space), follows = !!simDef && simDef.engine === 2;
    const rain = follows && carved && on('rivers') ? s.simRunoffAt(simDef!, Number(/:paleo:(\d+(?:\.\d+)?)/.exec(ground!.key)?.[1] ?? 0)) : null;
    const rivers = carved && (planetOf(space) || simulated) && on('rivers') && runsRivers(planetOf(space)) ? (follows ? (rain ? riversSoon(carved.grid, carved.key, () => store.notify(), rain) : null) : riversSoon(carved.grid, carved.key, () => store.notify())) : null;
    riversDrawn.current = carved && on('rivers') ? carved.rivers : [];
    // The land's colours in the satellite look (D100): Earth's land cover, or a planet's biomes.
    // (With the biomes painted over it, D169.)
    // (Map Studio, D4018: while a look just chosen is on its way, the one it had, where that is made.)
    const bare = carved && terrainShown && look && PALETTES[look.palette].cover ? s.coverOf(space, carved, on('grain'), !!PALETTES[look.palette].own) ?? s.coverMeanwhile(space, carved, on('grain'), !!PALETTES[look.palette].own) : null;
    // (D2001: or, in the looks that colour the Earth's land by its height, its mapped ice, laid over it.)
    const cover = bare ? paintedCover(bare, strokes, (space?.radius_m ?? 6371008.8) / 1000, !!look && !!PALETTES[look.palette].own) : carved && terrainShown && look && PALETTES[look.palette].glaciers ? s.earthIceOf(space) : null;
    // (Map Studio, D4018: and a dead or frozen world, before any of its colours are there, not in an Earth's green tints.)
    const tinted = !cover && simDef && carved && terrainShown && look && PALETTES[look.palette].cover ? tintsMeanwhile(simDef) : null, meanwhile = tinted && look ? { ...look, palette: tinted } : null;
    // (D338) A simulated planet's lakes on today's land in detail, as shapes (worked out a moment after its relief is there).
    // (Map Studio, D4040) A map made by hand, shown with its land built from the real Earth: it has that land's lakes and close-ups, as a simulated planet's land in detail has.
    const handDef = ground?.key.startsWith(BUILT) ? handLandOf(space, time) : null;
    const lakes = on('lakes') ? (handDef ? s.lakesOf(handDef) : simDef && ground && ground.key.includes(':relief:') ? s.lakesOf(simDef) : null) : null;
    // (Rivers drawn on the map, D220: their water at any height.)
    const terrain = ground && carved ? { grid: carved.grid, key: carved.key, look: terrainShown ? meanwhile ?? look : null, seaLevel, override: carved.touched && basemapSourceOf(space) === 'natural-earth' ? { data: carved.touched, key: carved.key } : null, rivers, drawnRivers: carved.rivers, lakes, cover, detail: null as DetailGrid | null, nest: null as TerrainNest | null, photo: null as PhotoRegion | null } : null;
    if (terrain?.look) passes.add('terrain');
    if (on('borders')) passes.add('borders');
    if (on('features')) passes.add('features');
    if (on('fields')) passes.add('fields');
    const full = basemapSourceOf(s.world.get('map_space', s.spaceId)) === 'natural-earth' ? s.basemap : null;
    const basemap = full && vs.coast === 'medium' ? withoutDetail(full) : full;
    // Close up, load the detailed coastlines (once) and redraw when they arrive.
    if (basemap && vs.coast === 'full' && pixelsPerDegree(view) > DETAIL_PIXELS_PER_DEGREE && !basemap.scales.some((sc) => sc.scale === '10m')) {
      loadBasemapDetail(basemap).then(() => store.notify(), (e: Error) => store.toast(e.message, 'error'));
    }
    if ((!shot || shot.graticule) && on('graticule')) passes.add('graticule');
    // (D381) A flat map's own things, group by group.
    if (space?.kind === 'plane') for (const p of FLAT_PASSES) passes.add(p);
    // The view counts as moving from when it changes until it has rested for a moment: meanwhile the
    // picture may be carried along (see MapRenderer.carry), and it is drawn afresh once it rests.
    const mo = motion.current;
    // (What the view is of, not how it is laid out: taking the camera's meridian again at rest is no movement.)
    const sig = `${cameraKey(camera, fw, fh)}|${frame.x},${frame.y}|${c.width}x${c.height}`, turned = mo.plan !== plan;
    shownView = { view, preview: !!shot };
    // (D666: nor is the turn from Work to Plan: the map stands still, and shows more or less of itself.)
    // (D7010: nor one put on something elsewhere at once: the picture before cannot be carried that far.)
    if (sig !== mo.sig) { if (!turned) mo.at = mo.sig && !s.viewJumped ? started : -Infinity; mo.sig = sig; }
    s.viewJumped = false;
    mo.plan = plan;
    const moving = started - mo.at < SETTLE_MS;
    // (Finer heights and photographs are fetched only once the view rests: after a jump with nothing else left to
    // draw more finely, e.g. choosing a shot, it is drawn once more when it has rested, or they would never come.)
    let waitsForRest = false;
    // (D357) Finer heights are fading into the picture: it is drawn again at the next frame.
    let fadingIn = false;
    // (Map Studio, D4011) The satellite colours of a finer grid are coming in: drawn again at the next frame, as for those.
    let coloursComing = false;
    // Close in on the Earth (D101): finer heights for the region in view and around it, downloaded
    // when the map rests (meanwhile the last region's, where it reaches).
    if (terrain && carved && look?.detail && terrainSourceOf(space) === 'earth') {
      const radiusKm = (space?.radius_m ?? 6371008.8) / 1000;
      // (D358) Once our own overview is made (the whole Earth prepared), zooms 6 and coarser are our own: at once, and truer.
      const own = ownOverview();
      const needOf = (v: View) => { const a = viewBounds(v, 0.5); return a ? detailNeed(a, metresPerPixel(v, radiusKm) / dpr, 400, viewBounds(v, 0.25), own) : null; };
      const shows = viewBounds(view), need = shows ? needOf(view) : null;
      // (D356) And, once those are asked for, the tiles for a turn of the wheel out, two out and one in.
      const ahead = () => [-0.25, -0.5, 0.25].map((dz) => needOf(widerView(makeView({ ...viewCamera, zoom: viewCamera.zoom + dz }, fw, fh), around))).filter((n): n is NonNullable<typeof n> => !!n);
      // (D357) Drawn nested: the finest grid that covers the view, finer ones kept over it where they reach, what was
      // drawn before under one that is fading in; while one fades in, the view is drawn again at once.
      const st = need && shows ? detailStack(shows, need, carved, () => store.notify(), !moving, 4096, ahead, started) : null;
      terrain.detail = st?.grids[0] ?? null;
      terrain.nest = st ? { under: st.grids.slice(1), fades: st.fades, key: `${st.grids.slice(1).map((g) => g.key).join('+')}|${st.fades.map((f) => Math.round(f * 64)).join(',')}` } : null;
      // (Map Studio, D4004) With the satellite colours, each finer grid's land is coloured from its own heights (made
      // a moment after the grid; the far picture meanwhile). Any other choice: none.
      if (st) {
        // (D2001: and in the looks that colour it by its height, the mapped ice alone, laid over it.)
        const iceLook = !!cover?.over, ownLook = iceLook || (!!cover && !!PALETTES[look.palette].own);
        let made = '';
        for (const g of st.grids) { const c = iceLook ? closeIce(g, () => store.notify()) : ownLook ? closeColours(g, () => store.notify()) : null; if (c) g.colour = c; else delete g.colour; made += c ? '1' : '0'; }
        if (ownLook && terrain.nest) terrain.nest.key += `|own:${made}`;
        // (D4011) Colours that arrive on a grid already in the picture come in over a moment, not at once.
        if (ownLook && terrain.nest) { const come = coloursComeIn(st.grids, started); terrain.nest.colourFades = come.fades; terrain.nest.key += come.key; coloursComing = come.coming; }
      }
      fadingIn = !!st?.settling || coloursComing;
      if (need && moving) waitsForRest = true;
    }
    // Close in on a simulated planet today (D277): its relief at about 5 km for the region in view and around it,
    // made once the map rests (meanwhile the last region's, where it reaches). (Whenever its relief is made: the
    // look's "finer heights" is the Earth's downloading.)
    const closeDef = handDef ?? (simDef && ageOf(time) < 0.5 && !strokes.length ? simDef : null);
    if (terrain && carved && closeDef) {
      // (With its ground's colours once made, D279: started here if not.)
      const relief = s.groundOf(closeDef) ?? s.reliefOf(closeDef), coarse = relief?.ground && !(look && PALETTES[look.palette].own && !ownRock(closeDef)) ? coverPicture(s.simCoverAt(closeDef, 0)) : null; // (Map Studio, D4005: the satellite colours colour the close-ups' land themselves)
      const mpp = metresPerPixel(view, (space?.radius_m ?? 6371008.8) / 1000);
      if (relief && mpp < RELIEF_CLOSE_M) {
        const shows = viewBounds(view), around = shows && viewBounds(view, 0.5);
        if (shows && around) {
          // (D288) Closer in than the relief's cells: a close-up of the region in view at the level that fits it, made
          // once the map rests (its relief meanwhile, or a coarser close-up that covers it). (D433) Drawn nested as the
          // Earth's terrain is (D357): what was sharp kept over what covers the view, the pictures made with each
          // close-up of more around it (a level or two coarser) under it, each new one fading in.
          const level = closeLevelFor(relief, mpp, dpr);
          const st = closeUpStack(closeDef, relief, shows, level, (margin) => viewBounds(view, margin), () => store.notifyLive(), !moving, coarse, on('grain'), () => reliefDetailSoon(relief, s.reliefKeyOf(closeDef), shows, around, () => store.notify(), !moving, 2048, coarse, on('grain')), started);
          terrain.detail = st?.grids[0] ?? null;
          terrain.nest = st && (st.grids.length > 1 || st.settling) ? { under: st.grids.slice(1), fades: st.fades, hard: st.hard, key: `${st.grids.slice(1).map((g) => g.key).join('+')}|${st.fades.map((f) => Math.round(f * 64)).join(',')}|${st.hard ? 'hard' : ''}` } : null;
          // (Map Studio, D4009) With the satellite colours each of these grids is coloured from its own heights and the
          // planet's climate (made a moment after the grid; the whole planet's picture meanwhile). Any other choice: none.
          if (st) {
            const ownLook = !handDef && !!cover && !!look && !!PALETTES[look.palette].own && !ownRock(closeDef);
            let made = '';
            for (const g of st.grids) made += wearColours(g, ownLook ? simCloseColours(closeDef, g, () => store.notify()) : null) ? '1' : '0';
            if (ownLook) terrain.nest = { under: st.grids.slice(1), fades: st.fades, hard: st.hard, key: `${st.grids.slice(1).map((g) => g.key).join('+')}|${st.fades.map((f) => Math.round(f * 64)).join(',')}|${st.hard ? 'hard' : ''}|own:${made}` };
            // (D4011) And they come in over a moment, as the Earth's.
            if (ownLook && terrain.nest) { const come = coloursComeIn(st.grids, started); terrain.nest.colourFades = come.fades; terrain.nest.key += come.key; coloursComing = come.coming; }
          }
          if (st?.settling || coloursComing) fadingIn = true;
          if (moving) waitsForRest = true;
        }
      }
    }
    // Close in on the Earth as photographed (D138): the photographs of the region in view and around it,
    // downloaded when the map rests (meanwhile the last region's, where it reaches, over the bundled picture).
    if (terrain && cover?.photo && look?.photo && terrainSourceOf(space) === 'earth') {
      const shows = viewBounds(view), around = shows && viewBounds(view, 0.25);
      const need = around ? photoNeed(around, metresPerPixel(view, 6371.0088) / METRES_PER_DEGREE / dpr, 300) : null;
      terrain.photo = need && shows ? photoSoon(shows, need, () => store.notify(), !moving) : null;
      if (need && moving) waitsForRest = true;
    }
    // The moment shown is being dragged along the timeline, or a shot is playing: names are placed less finely
    // until it rests (then finely again; exports always place them finely).
    const hurried = started - s.timeDraggedAt < SETTLE_MS;
    const fl = filling.current;
    const fillAround = fl.due && !moving && !shot;
    fl.due = false;
    const namesHidden = moving && vs.names === 'hide';
    // (D523, timeline-96) The Timeline's small map draws countries' names but no places' (they crowd it).
    const namesOn = (!shot || shot.labels) && on('names'), citiesOn = (!shot || shot.cities !== false) && on('cities') && !lookOnly;
    if (namesOn && !namesHidden) passes.add('labels');
    if ((!shot || shot.characters !== false) && on('characters')) passes.add('characters');
    if (citiesOn) passes.add('cities');
    // A shot's look (D108): its colours, and its finish once the map is drawn.
    const shotLook = shot ? lookStyles(shot) : null;
    // (In a shot, the names on the map keep clear of its texts, as in its exports, D178.)
    const overlaid = shot ? (s.presentOverlay ? moveOverlay(shot, s.presentOverlay.id, s.presentOverlay.dx, s.presentOverlay.dy, s.presentOverlay.from) : shot) : null;
    // (With the shot's own looks, and its keyed settings at the frame shown: D239, D240.)
    // (In the Looks studio, the thing designed alone on the stage, D249: the other countries muted.)
    const kept = !shot && !plan && s.stageAlone && s.pageNow() === 'looks' ? keptBy(s.world, s.selection, s.engine, s.multi, s.also) ?? (lookOpen(s) && wearerIds(s.world, lookOpen(s)!.id)) : null;
    // (D7010) Alone is without strikes and conditions too, where none of them is what is chosen.
    if (kept && !holdsField(s.world, kept)) passes.delete('fields');
    const looked0 = shot ? shotLooksAt(s.world, shot, s.shotFrame) : played ? worldPlayed(s, s.world) : kept ? aloneWorld(s.world, kept) : s.world;
    // (D533, looks-13) An effect shown on countries before it is given: its row rested on, or dragged over one.
    const looked = s.fxPreview ? previewWorld(looked0, s.fxPreview) : !shot && s.partLit && s.pageNow() === 'looks' ? litWorld(looked0, s.selection, s.partLit) : looked0;
    const planned = planDraws && !shot ? countriesOf(mapHere(planNow())) : null;
    // (scale-16) Off a shot, names keep clear of + − ⌂ in the map's corner (they half hid the names under them).
    const keepOut = overlaid && (namesOn || citiesOn) ? overlayKeepOut(looked, overlaid, s.shotFrame, time, frame.w, frame.h, view, s.engineFor(overlaid.branch)) : !shot && (namesOn || citiesOn) ? cornerKeepOut(wrapRef.current, canvasRef.current) : undefined;
    try {
      const opts: RenderOptions = { passes, transparent: !!shot?.transparent, layerIds: layers, basemap, referenceBorders: !shot && s.referenceBorders, transitions: shot ? transitionOptions(shot, s.shotFrame) : played?.transitions ?? bplay?.transitions, mediaSeconds: shot ? s.shotFrame / shot.fps : played?.seconds ?? bplay?.seconds ?? 0, trails: !!shot?.trails, trailsSince: shot ? trailsStart(shot) : null, layout: { labels: namesOn && !namesHidden, cities: citiesOn }, moving: moving && vs.whileMoving === 'carry', holdNames: moving && vs.names === 'hold', fillAround, alsoAround: shot || side ? null : box.other, hurried, show, terrain, style: shotLook?.style, basemapStyle: shotLook?.basemap, keepOut, plan: planned && { layer: planned.map.layer, borders: planned.borders() }, naming: planDraws ? naming : null };
      s.renderer.render(ctx, view, planned?.world ?? looked, planned?.engine ?? (shot ? s.engineFor(shot.branch) : s.engine), s.spaceId, time, opts);
      planFrame(planDraws ? { pic: planPic, ...(shot ? { moves: 'still' } : { view, opts }) } : null, canvasRef);
      if (!shot && !plan && !lookOnly && !side) sawMoveNotes(s.renderer.lastMoveNotes);
    } catch (e) {
      console.error(e);
    }
    // (D357) Finer heights fading in: drawn again at the next frame, until they are all in.
    cancelAnimationFrame(fadeFrame.current);
    if (fadingIn) fadeFrame.current = requestAnimationFrame(() => force((n) => n + 1));
    window.clearTimeout(mo.timer);
    // (Counted from the end of this frame, not from the movement that caused it: a frame that itself
    // takes longer than the wait would otherwise be followed at once by the sharp redraw, in the
    // middle of the movement, and a slow computer would draw everything twice.)
    if ((moving || hurried) && (s.renderer.lastApproximate || namesHidden || holding || waitsForRest)) mo.timer = window.setTimeout(() => force((n) => n + 1), SETTLE_MS + 4);
    // Once the view has rested a moment after moving, the room around the kept pictures is drawn (once
    // per view): the next move, or zooming out a little, then starts with nothing to draw.
    window.clearTimeout(fl.timer);
    if (fillAround && !s.renderer.roomToFill) fl.sig = sig;
    else if (!shot && vs.whileMoving === 'carry' && fl.sig !== sig && (moving || s.renderer.roomToFill)) fl.timer = window.setTimeout(() => { fl.due = true; force((n) => n + 1); }, FILL_AFTER_MS);
    if (speedRef.current) {
      const times = frameTimes.current;
      times.push(performance.now() - started);
      if (times.length > 20) times.shift();
      speedRef.current.textContent = `${times[times.length - 1].toFixed(0)} ms (last ${times.length}: ${(times.reduce((a, b) => a + b, 0) / times.length).toFixed(0)} ms)`;
    }
    if (shot) {
      if (shotLook?.finish) finishLook(ctx, frame.x * dpr, frame.y * dpr, frame.w * dpr, frame.h * dpr, shotLook.look, (frame.w * dpr) / 1920);
      const o = s.presentOverlay;
      // (D506, present-4) Paused on the Shots page, texts show fully, to be edited; playing and the export fade them.
      overlayRects = drawShotOverlays(ctx, frame.w, frame.h, looked, withTip(o ? moveOverlay(shot, o.id, o.dx, o.dy, o.from) : shot), s.shotFrame, time, view, s.engineFor(shot.branch), s.pageNow() === 'shots' && !s.playing);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // (present-34, D527) The map outside the shot's frame dimmed: what is filmed stands out (terrain and globe too).
      ctx.fillStyle = 'rgba(8,10,14,0.62)';
      ctx.fillRect(0, 0, size.w, frame.y);
      ctx.fillRect(0, frame.y + frame.h, size.w, size.h - frame.y - frame.h);
      ctx.fillRect(0, frame.y, frame.x, frame.h);
      ctx.fillRect(frame.x + frame.w, frame.y, size.w - frame.x - frame.w, frame.h);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(frame.x - 0.5, frame.y - 0.5, frame.w + 1, frame.h + 1);
      // (present-77, D529) Guides on demand: the thirds, and a safe margin for titles (a tenth of the frame in from each edge).
      if (s.shotGuides.thirds || s.shotGuides.safe) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,214,102,0.7)';
        ctx.setLineDash([6, 4]);
        if (s.shotGuides.thirds) for (const k of [1, 2]) {
          ctx.beginPath(); ctx.moveTo(frame.x + (frame.w * k) / 3, frame.y); ctx.lineTo(frame.x + (frame.w * k) / 3, frame.y + frame.h); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(frame.x, frame.y + (frame.h * k) / 3); ctx.lineTo(frame.x + frame.w, frame.y + (frame.h * k) / 3); ctx.stroke();
        }
        if (s.shotGuides.safe) ctx.strokeRect(frame.x + frame.w * 0.1, frame.y + frame.h * 0.1, frame.w * 0.8, frame.h * 0.8);
        ctx.restore();
      }
      return;
    }
    // Comparing two dates or two timelines (D150): the other drawn by its own renderer, laid on the right of the
    // line, or beside the map.
    if (s.compare.on && s.mode === 'world') {
      const otherTime = s.compareTime(), otherEngine = s.compareEngine() ?? s.engine;
      const cmpCanvas = (compareCanvas.current ??= new OffscreenCanvas(c.width, c.height));
      if (cmpCanvas.width !== c.width || cmpCanvas.height !== c.height) { cmpCanvas.width = c.width; cmpCanvas.height = c.height; }
      const cc = cmpCanvas.getContext('2d') as unknown as CanvasRenderingContext2D;
      cc.setTransform(dpr, 0, 0, dpr, frame.x * dpr, frame.y * dpr);
      try {
        s.compareRenderer.render(cc, view, s.world, otherEngine, s.spaceId, otherTime, { passes, transparent: false, layerIds: layers, basemap, referenceBorders: s.referenceBorders, layout: { labels: namesOn && !namesHidden, cities: citiesOn }, moving: moving && vs.whileMoving === 'carry', holdNames: moving && vs.names === 'hold', fillAround, show, terrain: terrain && (paleo || simulated ? compareTerrain(terrain, s.terrainOf(space, otherTime), seaLevelAt(seaPoints, otherTime) + (paleo ? glacialSeaAt(ageOf(otherTime)) : 0)) : { ...terrain, seaLevel: seaLevelAt(seaPoints, otherTime) }) });
      } catch (e) {
        console.error(e);
      }
      // (Drawn roughly while moving: drawn afresh once the view rests, as the main picture is.)
      if (moving && s.compareRenderer.lastApproximate) { window.clearTimeout(mo.timer); mo.timer = window.setTimeout(() => force((n) => n + 1), SETTLE_MS + 4); }
      // What each side shows: its date, and its timeline when two are compared.
      const cmpCal = calendarNow();
      const otherBranch = s.compare.branch && s.world.get('branch', s.compare.branch) || s.compare.branch === MAIN_BRANCH ? s.compare.branch : null;
      const leftTag = `${otherBranch ? `${branchName(s.world, s.branch)} · ` : ''}${cmpCal.format(s.time, 'day')}`;
      const rightTag = `${otherBranch ? `${branchName(s.world, otherBranch)} · ` : ''}${cmpCal.format(otherTime, 'day')}`;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.font = uiFont(12, 600, dpr);
      const tag = (text: string, tx: number, align: CanvasTextAlign) => {
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        const w = ctx.measureText(text).width + 14 * dpr;
        const bx = align === 'right' ? tx - w : tx;
        ctx.fillStyle = 'rgba(10,16,24,0.78)'; ctx.fillRect(bx, 8 * dpr, w, 22 * dpr);
        ctx.fillStyle = '#ffd166'; ctx.fillText(text, align === 'right' ? tx - 7 * dpr : tx + 7 * dpr, 19 * dpr);
      };
      if (side) {
        // Side by side: the other picture (the same view) beside the map, a gap between them.
        const fw = Math.round(frame.w * dpr), gx = Math.round((frame.w + SIDE_GAP) * dpr);
        ctx.drawImage(cmpCanvas as unknown as CanvasImageSource, 0, 0, fw, c.height, gx, 0, Math.min(fw, c.width - gx), c.height);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(fw, 0, gx - fw, c.height);
        tag(leftTag, 8 * dpr, 'left');
        tag(rightTag, gx + 8 * dpr, 'left');
        ctx.restore();
        drawEditingOverlay(ctx, view);
        return;
      }
      const x = Math.round((frame.x + splitX) * dpr);
      ctx.drawImage(cmpCanvas as unknown as CanvasImageSource, x, 0, c.width - x, c.height, x, 0, c.width - x, c.height);
      // The line, its handle, and the two dates.
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(x - Math.round(dpr), 0, Math.max(2, Math.round(2 * dpr)), c.height);
      ctx.beginPath(); ctx.arc(x, c.height / 2, 9 * dpr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#10161d'; ctx.font = uiFont(11, 600, dpr); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('⇔', x, c.height / 2);
      ctx.font = uiFont(12, 600, dpr);
      tag(leftTag, x - 8 * dpr, 'right');
      tag(rightTag, x + 8 * dpr, 'left');
      ctx.restore();
    }
    drawEditingOverlay(ctx, view);
  });

  /** The disasters of the map viewed that have struck by the date viewed (D363), each where it lies on the screen (those in view, 400 at most). */
  function disasterMarks(v: View): Array<{ thing: DisasterThing; x: number; y: number }> {
    const out: Array<{ thing: DisasterThing; x: number; y: number }> = [];
    if (!s.world) return out;
    for (const th of disasterThings(s.world).values()) {
      // ((D13002) Many brushed at once have no one place: pressed anywhere on them with Select.)
      if (th.spaceId !== s.spaceId || !th.t || th.set || compare(th.t, s.time) > 0) continue;
      const q = lonLatToScreen(v, th.at[0], th.at[1]);
      if (q && q[0] >= 0 && q[1] >= 0 && q[0] <= v.width && q[1] <= v.height) out.push({ thing: th, x: q[0], y: q[1] });
      if (out.length >= 400) break;
    }
    return out;
  }

  function drawEditingOverlay(ctx: CanvasRenderingContext2D, v: View) {
    if (plan) return;
    const w = s.world!, arr = w.arrangement(s.spaceId);
    // A river chosen (D220): its points, small and pale (it is worked out from them: drag one to move it, Alt+click
    // takes one away, a double-click on the line between two puts one in); and a river being drawn with the pen.
    const dr = drag.current;
    const riverPts = dr.kind === 'river-point' ? dr.path : chosenRiver()?.path ?? null;
    if (riverPts) drawRiverGuide(ctx, v, riverPts, dr.kind === 'river-point' ? dr.index : -1, null);
    if (s.tool === 'sculpt' && s.riverDraft.length) drawRiverGuide(ctx, v, s.riverDraft, -1, cursor);
    // (D566, looks-55) The chosen country's label on the Looks page, with Select: a faint frame and its round handle
    // that turns it; while one is moved or turned, the label where it would go.
    if (!presentation && s.pageNow() === 'looks' && s.tool === 'select') drawLabelGuide(ctx, v, dr.kind === 'label-edit' ? dr : null);
    // (D565) A stroke of the sculpting brush chosen: its line and handle (as it would be, while moved or resized).
    const chosenSt = dr.kind === 'stroke-edit' ? null : chosenStroke();
    if (dr.kind === 'stroke-edit') { const st = chosenStroke(); if (st) drawStrokeGuide(ctx, v, st.tool, dr.path, dr.radiusKm); }
    else if (chosenSt) drawStrokeGuide(ctx, v, chosenSt.tool, chosenSt.path, chosenSt.radiusKm);
    // (D381) A flat map's line or area being drawn, its brush, the thing chosen.
    if (!presentation) drawFlatOverlay(ctx, v);
    // (D575, timeline-34) On the Timeline's small map: the places the chosen events change outlined, those of the event
    // under the pointer lit. (D580, feedback-19, -22) Land outlined for a moment: left alone because locked, or the
    // land of a History Health problem pointed at.
    if (!presentation && s.engine && s.atEvents()) {
      const chosenEv = s.chosen('event');
      if (chosenEv.length) drawOutline(ctx, v, outlineOf(w, s.spaceId, eventFaces(w, s.engine, chosenEv, s.spaceId)), '#ffd166');
      if (s.timelineHover && !chosenEv.includes(s.timelineHover)) drawOutline(ctx, v, outlineOf(w, s.spaceId, eventFaces(w, s.engine, [s.timelineHover], s.spaceId)), 'rgba(255, 255, 255, 0.95)', true);
    }
    const mo = s.mapOutline;
    if (!presentation && mo && mo.spaceId === s.spaceId) {
      if (mo.until !== null && performance.now() > mo.until) queueMicrotask(() => { if (store.mapOutline === mo) store.set({ mapOutline: null }); });
      else drawOutline(ctx, v, outlineOf(w, s.spaceId, mo.faces), mo.colour);
    }
    // With the Disasters tool (D363): a small mark at every disaster that has struck by the date viewed, to choose it by.
    if (s.tool === 'disaster' && !s.disaster.many && !presentation) {
      ctx.save();
      for (const m of disasterMarks(v)) {
        if (s.selection?.kind === 'disaster' && s.selection.id === m.thing.id) continue;
        for (const [color, width] of [['rgba(0, 0, 0, 0.6)', 3], ['rgba(255, 255, 255, 0.9)', 1.5]] as const) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.arc(m.x, m.y, 5, 0, Math.PI * 2); ctx.stroke(); }
      }
      ctx.restore();
    }
    // (D13001) Nuclear strikes chosen together (Ctrl+click), for changing their looks at once: a ring round each.
    if (!presentation) for (const th of chosenStrikes()) { if (th.set) { setMark(ctx, th, s.time, (lon, lat) => lonLatToScreen(v, lon, lat) as [number, number] | null, v.width, v.height, '#7cc7ff'); continue; } const q = lonLatToScreen(v, th.at[0], th.at[1]); if (q) chosenMark(ctx, q[0], q[1]); }
    // A disaster chosen (D363): a mark at its place (where it is being dragged to), to pick it up by.
    // (Not on the Looks page: it would lie on the sign being designed.)
    if (s.selection?.kind === 'disaster' && s.pageNow() !== 'looks') {
      const th = disasterThings(w).get(s.selection.id);
      const at = dr.kind === 'disaster-move' && dr.id === s.selection.id ? dr.at : th && th.spaceId === s.spaceId && !th.set ? th.at : null;
      // ((D13002) Many brushed at once and chosen: a thin ring round each of its strikes.)
      if (th?.set && th.spaceId === s.spaceId && !presentation) setMark(ctx, th, s.time, (lon, lat) => lonLatToScreen(v, lon, lat) as [number, number] | null, v.width, v.height);
      const q = at ? lonLatToScreen(v, at[0], at[1]) : null;
      if (q) {
        ctx.save();
        for (const [color, width] of [['rgba(0, 0, 0, 0.65)', 4], ['#ffd166', 2]] as const) {
          ctx.strokeStyle = color; ctx.lineWidth = width;
          ctx.beginPath(); ctx.arc(q[0], q[1], 9, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(q[0] - 15, q[1]); ctx.lineTo(q[0] - 4, q[1]); ctx.moveTo(q[0] + 4, q[1]); ctx.lineTo(q[0] + 15, q[1]);
          ctx.moveTo(q[0], q[1] - 15); ctx.lineTo(q[0], q[1] - 4); ctx.moveTo(q[0], q[1] + 4); ctx.lineTo(q[0], q[1] + 15); ctx.stroke();
        }
        ctx.restore();
      }
    }
    // (D7010) On the Looks page, of several things meant: marked while they are being chosen, not while their look is judged.
    const meant = chosenMarks(s);
    // The chosen area, line or point is outlined (where the last frame drew it).
    if (meant ? meant.on : s.selection?.kind === 'feature' || s.also?.kind === 'feature') {
      const ids = meant?.ids ?? new Set(s.chosen('feature'));
      const drawn = s.renderer.lastFeatures.filter((f) => ids.has(f.id));
      if (drawn.length) {
        ctx.save();
        if (v.rotation) { ctx.translate(v.cx, v.cy); ctx.rotate((v.rotation * Math.PI) / 180); ctx.translate(-v.cx, -v.cy); }
        ctx.strokeStyle = !meant && (s.pageNow() === 'looks' || s.pageNow() === 'shots') ? 'rgba(255, 209, 102, 0.45)' : '#ffd166'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        for (const under of meant ? [true, false] : [false]) for (const f of drawn) {
          if (meant) ctx.strokeStyle = under ? 'rgba(0, 0, 0, 0.6)' : '#ffd166';
          ctx.lineWidth = under ? 4 : 2;
          if (f.kind === 'point') { ctx.beginPath(); ctx.arc(f.x, f.y, f.r + 5, 0, Math.PI * 2); ctx.stroke(); continue; }
          if (!under) ctx.setLineDash([6, 4]);
          for (const l of f.lines) { ctx.beginPath(); ctx.moveTo(l[0], l[1]); for (let i = 2; i + 1 < l.length; i += 2) ctx.lineTo(l[i], l[i + 1]); ctx.stroke(); }
          ctx.setLineDash([]);
        }
        ctx.restore();
      }
    }
    // "Changes over time": the country lightly, what it gained (green) and lost (red) in the period strongly.
    const selEnt = s.selection?.kind === 'entity' ? w.get('entity', s.selection.id) : null;
    if (s.historyView.on && selEnt && (selEnt.type_id === 'polity' || selEnt.type_id === 'faction') && s.layerId) {
      const pc = periodChangesNow(w, s.engine!, s.spaceId, s.layerId, selEnt.id);
      ctx.save();
      s.renderer.withFaces(ctx, v, arr, pc.held, (held, px) => {
        ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill(held, 'evenodd');
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.2 * px; ctx.setLineDash([4 * px, 4 * px]); ctx.stroke(held);
      });
      for (const [faces, color] of [[pc.gained, GAINED_COLOR], [pc.lost, LOST_COLOR]] as const) {
        s.renderer.withFaces(ctx, v, arr, faces, (p, px) => {
          ctx.globalAlpha = 0.5; ctx.fillStyle = color; ctx.fill(p, 'evenodd');
          ctx.globalAlpha = 1; ctx.strokeStyle = color; ctx.lineWidth = 2.5 * px; ctx.stroke(p);
        });
      }
      ctx.restore();
    } else
    // Selected owner: outline its territory at the current date (every one of several chosen, D189; every member of a
    // group chosen, D237).
    // (D7001: none over the very border, or the edge effects, being designed.)
    if (s.layerId && (meant ? meant.on : (s.selection?.kind === 'entity' || s.selection?.kind === 'group' || s.also?.kind === 'entity') && !(s.pageNow() === 'looks' && (s.lookPart === 'border' || s.lookPart === 'effects')))) {
      const states = s.engine!.partitionState(s.spaceId, s.layerId, s.time);
      const sel = s.selection;
      const ids = meant?.ids ?? new Set(sel?.kind === 'group' ? heldWithin(w, sel.id).entities
        : s.chosen('entity'));
      const faces: number[] = [];
      for (const [f, st] of states) if (st.value && ids.has(st.value)) faces.push(f);
      // On the Looks page the outline is faint, so the look itself is seen (looks-5).
      const faint = !meant && (s.pageNow() === 'looks' || s.pageNow() === 'shots');
      // (D7010) Finer from far out, where a ragged coast would clump: whole from 21 pixels to a degree on.
      const near = meant ? Math.max(0, Math.min(1, ((v.projection.scale() * Math.PI) / 180 - 7) / 14)) : 1, wide = 1.3 + 1.2 * near, dash = 4 + 2 * near;
      s.renderer.withFaces(ctx, v, arr, faces, (p, px) => { if (meant) { ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)'; ctx.lineWidth = (2.6 + 1.9 * near) * px; ctx.stroke(p); } ctx.strokeStyle = faint ? 'rgba(255, 209, 102, 0.45)' : '#ffd166'; ctx.lineWidth = (faint ? 1.2 : wide) * px; ctx.setLineDash(faint ? [3 * px, 5 * px] : [dash * px, (dash * px) / 1.5]); ctx.stroke(p); });
    }
    // An effect dragged from the Effects panel (D238): the country it would be given to, lit and outlined.
    if (s.effectHover && s.layerId) {
      const faces: number[] = [];
      for (const [f, st] of s.engine!.partitionState(s.spaceId, s.layerId, s.time)) if (st.value === s.effectHover) faces.push(f);
      ctx.save();
      s.renderer.withFaces(ctx, v, arr, faces, (p, px) => { ctx.fillStyle = 'rgba(94, 242, 255, 0.16)'; ctx.fill(p, 'evenodd'); ctx.strokeStyle = '#5ef2ff'; ctx.lineWidth = 3 * px; ctx.setLineDash([]); ctx.stroke(p); });
      ctx.restore();
    }
    ringChosen(ctx, v);
    if (meant?.on) markStrikesMeant(ctx, v, meant.strikes);
    lightWearers(ctx, v);
    // Selected character: its route through its places (dashed), each place a small ring.
    if (s.selection?.kind === 'entity' && w.get('entity', s.selection.id)?.type_id === 'character') {
      const track = s.engine!.characterTrack(s.spaceId, s.selection.id);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      for (let i = 1; i < track.length; i++) {
        const a = track[i - 1], b = track[i];
        if (a.off || b.off || b.arrive !== 'travel') continue;
        ctx.beginPath();
        for (let k = 0; k <= 32; k++) {
          const [lon, lat] = slerpLonLat(a.lon, a.lat, b.lon, b.lat, k / 32);
          const q = lonLatToScreen(v, lon, lat);
          if (!q) continue;
          if (k === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]);
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);
      for (const wp of track) {
        if (wp.off) continue;
        const q = lonLatToScreen(v, wp.lon, wp.lat);
        if (q) { ctx.beginPath(); ctx.arc(q[0], q[1], 4, 0, Math.PI * 2); ctx.stroke(); }
      }
      ctx.restore();
    }
    // A stroke of the sculpting brush, as wide as the brush (D98); an outline, closed and filled (D169).
    if (drag.current.kind === 'sculpt') {
      const pts = drag.current.points.map((q) => lonLatToScreen(v, q[0], q[1])).filter((q): q is Pt => !!q);
      const sp = s.world?.get('map_space', s.spaceId);
      const px = Math.max(2, (s.sculpt.radiusKm / ((sp?.radius_m ?? 6371008.8) / 1000)) / radiansPerPixel(v));
      if (pts.length > 1 && OUTLINE_TOOLS.includes(s.sculpt.tool)) {
        ctx.save();
        ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath();
        ctx.fillStyle = s.sculpt.tool === 'coast-land' ? 'rgba(160, 200, 120, 0.3)' : 'rgba(90, 150, 220, 0.3)'; ctx.fill();
        ctx.strokeStyle = 'rgba(255, 214, 102, 0.9)'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.stroke();
        ctx.restore();
      } else if (pts.length) {
        ctx.save(); ctx.strokeStyle = 'rgba(255, 214, 102, 0.35)'; ctx.lineWidth = 2 * px; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); if (pts.length === 1) ctx.lineTo(pts[0][0] + 0.01, pts[0][1]); ctx.stroke();
        const last = pts[pts.length - 1];
        ctx.beginPath(); ctx.arc(last[0], last[1], px, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255, 214, 102, 0.9)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.restore();
      }
    }
    // The border eraser's stroke.
    if (drag.current.kind === 'erase') {
      const pts = drag.current.points.map((q) => lonLatToScreen(v, q[0], q[1])).filter((q): q is Pt => !!q);
      if (pts.length > 1) {
        ctx.save(); ctx.strokeStyle = 'rgba(255,107,107,0.9)'; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = 0.5;
        ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke(); ctx.restore();
      }
    }
    // Choosing countries with a stroke (D189): the pointer ringed.
    if (drag.current.kind === 'selpaint' && cursor) {
      ctx.save(); ctx.beginPath(); ctx.arc(cursor[0], cursor[1], 7, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    }
    // A character being dragged: where it will go.
    if (drag.current.kind === 'character' && cursor) {
      ctx.save();
      ctx.beginPath(); ctx.arc(cursor[0], cursor[1], 8, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.setLineDash([3, 3]); ctx.stroke();
      ctx.restore();
    }
    if (s.selection?.kind === 'point') {
      const p = lonLatToScreen(v, s.selection.lon, s.selection.lat);
      if (p) { ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, Math.PI * 2); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke(); }
    }
    if (s.tool === 'vertex') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      let n = 0;
      // Only points in the part of the planet in view are worked out on screen (a map with a
      // hundred thousand border points took 20 ms a frame to find the few hundred in view).
      const vb = visibleBounds(v);
      const mid = vb ? (vb.west + vb.east) / 2 : 0, half = vb ? (vb.east - vb.west) / 2 : 0;
      const onBorder = bordersNow().vertices;
      for (const vr of arr.vertices.values()) {
        if (!onBorder.has(vr.id)) continue;
        const lon = vr.lon / E7, lat = vr.lat / E7;
        if (vb && (lat < vb.south || lat > vb.north || Math.abs(((((lon - mid) % 360) + 540) % 360) - 180) > half)) continue;
        const p = lonLatToScreen(v, lon, lat);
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
    const toScreen = (ll: Pt[]) => ll.map((q) => lonLatToScreen(v, q[0], q[1])).filter((q): q is Pt => !!q);
    // The border pen's current draft: its line, where it started (it closes there) and where it ends.
    const draft = s.tool === 'pen' ? s.draft : null;
    if (draft && draft.spaceId === s.spaceId && draft.points.length) {
      const pts = toScreen(draft.points);
      const owner = draft.owner ? w.get('entity', draft.owner) : null;
      ctx.save();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.strokeStyle = owner?.color ?? '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke();
      // How it will close: a dashed line from the end back to the start.
      if (pts.length > 2) { ctx.setLineDash([5, 5]); ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.moveTo(pts[pts.length - 1][0], pts[pts.length - 1][1]); ctx.lineTo(pts[0][0], pts[0][1]); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], 5, 0, Math.PI * 2); ctx.fill();
      const end = pts[pts.length - 1];
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(end[0], end[1], 4, 0, Math.PI * 2); ctx.fill();
      if (cursor && drag.current.kind !== 'pen' && drag.current.kind !== 'bz') { ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(end[0], end[1]); ctx.lineTo(cursor[0], cursor[1]); ctx.stroke(); }
      ctx.restore();
      // (Drawn in curves, D232: its anchors and their handles.)
      if (draft.curve?.length && s.penCurves) drawAnchors(ctx, draft.curve, (ll) => lonLatToScreen(v, ll[0], ll[1]));
    }
    // The precise shape being drawn (D232): its path of curves, closed lightly, its anchors and handles.
    if (s.tool === 'polygon' && shape.current.length && !presentation) {
      const proj = (ll: Pt) => lonLatToScreen(v, ll[0], ll[1]);
      const open = toScreen(flatten(shape.current, false)), closed = toScreen(flatten(shape.current, true));
      const owner = s.paintValue ? w.get('entity', s.paintValue) : null;
      ctx.save();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      if (closed.length > 2) { ctx.beginPath(); closed.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); ctx.fillStyle = (owner?.color ?? '#ffffff') + '40'; ctx.fill(); }
      ctx.strokeStyle = owner?.color ?? '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); open.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke();
      const last = open[open.length - 1];
      if (cursor && last && drag.current.kind !== 'bz') { ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(cursor[0], cursor[1]); ctx.stroke(); }
      ctx.restore();
      drawAnchors(ctx, shape.current, proj);
    }
    // Today's states and provinces as guides (D206; the working view only).
    // (planets-49) Only over the Earth: never the Earth's provinces over an invented world.
    if (s.guideStates && !presentation && basemapSourceOf(s.world?.get('map_space', s.spaceId)) === 'natural-earth') { const gx = regionIndex('regions'); if (gx) drawStateGuides(ctx, v, gx); }
    // The region picker: the chosen regions filled lightly, the one under the pointer outlined, the box being dragged.
    if (s.tool === 'regions') {
      const ix = regionIndex(s.regionLevel);
      const outline = (i: number) => {
        ctx.beginPath();
        for (const poly of ix!.regions[i].polygons) for (const r of poly) {
          let open = false;
          for (const [lon, lat] of r) { const q = lonLatToScreen(v, lon, lat); if (!q) { open = false; continue; } if (open) ctx.lineTo(q[0], q[1]); else { ctx.moveTo(q[0], q[1]); open = true; } }
          ctx.closePath();
        }
      };
      if (ix) {
        ctx.save();
        ctx.lineJoin = 'round';
        for (const i of s.regionPicks) { if (!ix.regions[i]) continue; outline(i); ctx.fillStyle = 'rgba(255,209,102,0.28)'; ctx.fill('evenodd'); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.5; ctx.stroke(); }
        const h = hoverRegion.current;
        if (h !== null && ix.regions[h]) {
          outline(h); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
          const a = lonLatToScreen(v, ix.anchors[h][0], ix.anchors[h][1]);
          if (a) {
            const label = ix.regions[h].name === ix.regions[h].country ? ix.regions[h].name : `${ix.regions[h].name} (${ix.regions[h].country})`;
            ctx.font = uiFont(12, 600); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,16,24,0.85)'; ctx.strokeText(label, a[0], a[1]); ctx.fillStyle = '#fff'; ctx.fillText(label, a[0], a[1]);
          }
        }
        ctx.restore();
      }
      const d = drag.current;
      if ((d.kind === 'pickbox' || d.kind === 'selbox') && d.moved >= 4) {
        ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.5;
        ctx.strokeRect(Math.min(d.x, d.cx), Math.min(d.y, d.cy), Math.abs(d.cx - d.x), Math.abs(d.cy - d.y));
        ctx.restore();
      }
    }
    // A line shown adjusted by the smart brush (D148): the stroke as a ghost, the line adjusted solid, its pins, and
    // (the strategic brush) ticks on your side.
    const adj = s.adjust;
    if (adj) {
      const trace = (q: Pt[], closed: boolean) => { ctx.beginPath(); q.forEach((r, i) => (i ? ctx.lineTo(r[0], r[1]) : ctx.moveTo(r[0], r[1]))); if (closed) ctx.closePath(); };
      ctx.save();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.setLineDash([6, 5]); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5;
      for (const l of adj.lines) { trace(toScreen(l.stroke), l.closed); ctx.stroke(); }
      ctx.setLineDash([]);
      const strategic = s.smart.mode === 'strategic';
      for (let i = 0; i < (adj.result?.length ?? 0); i++) {
        const q = toScreen(adj.result![i]), closed = adj.lines[i]?.closed ?? false;
        trace(q, closed); ctx.strokeStyle = 'rgba(10,16,24,0.8)'; ctx.lineWidth = 5; ctx.stroke();
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; ctx.stroke();
        if (strategic && q.length > 1) {
          // (Your side: the left of the line as drawn, times its side; an outline's inside.)
          const side = closed ? 1 : adj.side;
          let run = 0;
          ctx.beginPath();
          for (let k = 1; k < q.length; k++) {
            const a = q[k - 1], b = q[k], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (!(len > 0)) continue;
            const nx = (side * (b[1] - a[1])) / len, ny = (-side * (b[0] - a[0])) / len;
            for (let t = 14 - run; t < len; t += 14) { const x = a[0] + ((b[0] - a[0]) * t) / len, y = a[1] + ((b[1] - a[1]) * t) / len; ctx.moveTo(x, y); ctx.lineTo(x + nx * 6, y + ny * 6); }
            run = (run + len) % 14;
          }
          ctx.lineWidth = 2; ctx.stroke();
        }
      }
      for (const pin of toScreen(adj.pins)) { ctx.beginPath(); ctx.arc(pin[0], pin[1], 5, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = '#0a1018'; ctx.lineWidth = 2; ctx.stroke(); }
      ctx.restore();
    }
    // The land an advance or a buffer zone would give (D222), while the prompt asks what it means: its outline, and
    // inside it the land it is cut to, in the colour of who gets it.
    const give = s.pending?.kind === 'paint' ? s.pending.give : undefined;
    if (give && s.pending?.kind === 'paint') {
      const owner = s.pending.value ? w.get('entity', s.pending.value) : null;
      const shape = new Path2D(), land = new Path2D();
      const add = (path: Path2D, r: Array<[number, number]>) => { const q = toScreen(r); if (q.length < 3) return; path.moveTo(q[0][0], q[0][1]); for (const v of q.slice(1)) path.lineTo(v[0], v[1]); path.closePath(); };
      for (const poly of give.polygons) for (const r of poly) add(shape, r);
      for (const r of give.clip) add(land, r);
      ctx.save();
      ctx.clip(land, 'evenodd');
      ctx.fillStyle = owner ? `${owner.color}88` : 'rgba(240,240,240,0.55)';
      ctx.fill(shape, 'evenodd');
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(10,16,24,0.85)'; ctx.lineWidth = 4; ctx.stroke(shape);
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.setLineDash([7, 5]); ctx.stroke(shape);
      ctx.restore();
    }
    // (properties-44) The land of the change the pointer rests on in Properties, outlined.
    if (s.hoverLand?.length && document.querySelector('.change-row:hover')) {
      const shape = new Path2D();
      for (const r of s.hoverLand) { const q = toScreen(r); if (q.length < 3) continue; shape.moveTo(q[0][0], q[0][1]); for (const p of q.slice(1)) shape.lineTo(p[0], p[1]); shape.closePath(); }
      ctx.save();
      ctx.fillStyle = 'rgba(255,209,102,0.22)'; ctx.fill(shape, 'evenodd');
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(10,16,24,0.85)'; ctx.lineWidth = 3.5; ctx.stroke(shape);
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.8; ctx.stroke(shape);
      ctx.restore();
    }
    // (D9005) Border moves: the border under the pointer lit; with an event chosen, the land of each of its changes outlined.
    if (!shot && !plan && !lookOnly && !side) drawBorderMoves(ctx, v, s);
    // The zones a country's land would be divided into (D223), while the dialog asks: each in a colour of its own, cut
    // to the country's land, with its edges.
    const zd = s.dialog === 'zones' ? s.zonesDraft : null;
    if (zd?.zones) {
      const land = new Path2D();
      const add = (path: Path2D, r: Array<[number, number]>) => { const q = toScreen(r); if (q.length < 3) return; path.moveTo(q[0][0], q[0][1]); for (const v of q.slice(1)) path.lineTo(v[0], v[1]); path.closePath(); };
      for (const r of zd.clip) add(land, r);
      ctx.save();
      ctx.clip(land, 'evenodd');
      ctx.lineJoin = 'round';
      zd.zones.forEach((polys, k) => {
        const shape = new Path2D();
        for (const poly of polys) for (const r of poly) add(shape, r);
        // (Colours a golden angle apart, so neighbours differ; the zone the country keeps paler.)
        const kept = zd.chosen[k] === zd.keep;
        ctx.fillStyle = `hsla(${Math.round((k * 137.508) % 360)}, 70%, 55%, ${kept ? 0.25 : 0.5})`;
        ctx.fill(shape, 'evenodd');
        ctx.strokeStyle = 'rgba(10,16,24,0.85)'; ctx.lineWidth = 3; ctx.stroke(shape);
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.5; ctx.stroke(shape);
      });
      ctx.restore();
    }
    // The Shapes tool's box being dragged out (D251), and the drawing designed outlined (in the Looks studio).
    if (drag.current.kind === 'draw-box' && !presentation) {
      const db = drag.current, box = boxShape(store.shapeKind, db.from, db.to, (q) => [q[0], q[1]], db.square);
      const segs = box ? screenPath(box, (ll) => [ll[0], ll[1]]) : null;
      if (segs) {
        ctx.save();
        ctx.beginPath(); traceSegs(ctx, segs, true);
        ctx.strokeStyle = 'rgba(10,16,24,0.8)'; ctx.lineWidth = 3; ctx.stroke();
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]); ctx.stroke();
        ctx.restore();
      }
    }
    // (A pattern, D254, is not where it was drawn: neither outlined nor its points shown.)
    const designed = !presentation && s.pageNow() === 'looks' ? drawingNow() : null;
    if (designed && designed.drawing.mode === 'land') {
      const de = drag.current.kind === 'draw-edit' && drag.current.drawingId === designed.drawing.id ? drag.current : null;
      const shapes = designed.drawing.shapes.map((sh, k) => (de && de.shape === k ? (sh.kind === 'text' ? { ...sh, at: de.now[0].p } : { ...sh, anchors: de.now }) : sh));
      const proj = (ll: Pt) => lonLatToScreen(v, ll[0], ll[1]) as DrawPt | null;
      ctx.save();
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
      for (const sh of shapes) {
        if (sh.kind === 'text') {
          const b = textBox(sh, proj, v.unit);
          if (b) { ctx.save(); ctx.translate(b.at[0], b.at[1]); ctx.rotate((b.angle * Math.PI) / 180); ctx.strokeRect(-b.hw - 3, -b.hh - 3, 2 * b.hw + 6, 2 * b.hh + 6); ctx.restore(); }
          continue;
        }
        const segs = screenPath(sh, proj);
        if (segs) { ctx.beginPath(); traceSegs(ctx, segs, sh.closed); ctx.stroke(); }
      }
      ctx.restore();
      // (Its points and handles, to be moved with Select, D252; a text's place, D253.)
      if (s.tool === 'select') for (const sh of shapes) drawAnchors(ctx, sh.kind === 'text' ? [{ p: sh.at }] : sh.anchors, proj);
    }
    // The Brush's stroke being painted (D256), in the line's colour and width.
    if (drag.current.kind === 'draw-stroke' && drag.current.points.length > 1 && !presentation) {
      const st = designed?.drawing.stroke ?? s.drawNew.stroke ?? { color: '#ffffff', width: 2 };
      ctx.save();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.strokeStyle = st.color; ctx.lineWidth = Math.max(1, st.width * v.unit);
      ctx.beginPath(); drag.current.points.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke();
      ctx.restore();
    }
    // The pen's path being drawn (D252), as it will be drawn: in the line's colour, its points and handles.
    if (s.tool === 'draw-pen' && shape.current.length && !presentation) {
      const proj = (ll: Pt) => lonLatToScreen(v, ll[0], ll[1]) as DrawPt | null;
      const segs = shape.current.length > 1 ? screenPath({ kind: 'path', anchors: shape.current, closed: false }, proj) : null;
      const colour = designed?.drawing.stroke?.color ?? s.drawNew.stroke?.color ?? '#ffffff';
      ctx.save();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      if (segs) { ctx.beginPath(); traceSegs(ctx, segs, false); ctx.strokeStyle = 'rgba(10,16,24,0.6)'; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = colour; ctx.lineWidth = 2; ctx.stroke(); }
      const last = proj(shape.current[shape.current.length - 1].p);
      if (cursor && last && drag.current.kind !== 'bz') { ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(cursor[0], cursor[1]); ctx.stroke(); }
      ctx.restore();
      drawAnchors(ctx, shape.current, proj);
    }
    // The Split tool's line: being drawn, or waiting for the click on the part that changes hands.
    const cutLine = drag.current.kind === 'cut' && drag.current.moved >= 4 ? toScreen(drag.current.points) : s.tool === 'split' && s.splitLine ? toScreen(s.splitLine) : null;
    if (cutLine && cutLine.length > 1) {
      ctx.save();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(10,16,24,0.8)'; ctx.lineWidth = 5;
      ctx.beginPath(); cutLine.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke();
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; ctx.setLineDash([8, 5]);
      ctx.stroke();
      ctx.restore();
    }
    // (D530, mapstudio-75) Prepare the Earth's heights open beside the map: the area it would prepare, outlined.
    if (s.dialog === 'prepare-heights' && !presentation) {
      ctx.save(); ctx.strokeStyle = 'rgba(255, 214, 102, 0.9)'; ctx.lineWidth = 2; ctx.setLineDash([8, 5]);
      ctx.strokeRect(6, 6, v.width - 12, v.height - 12); ctx.restore();
    }
    // (D530, mapstudio-7) The terrain brush's circle at its true size on the ground, under the pointer before the stroke.
    if (s.tool === 'sculpt' && !presentation && cursor && drag.current.kind === 'none' && !OUTLINE_TOOLS.includes(s.sculpt.tool) && !(s.sculpt.tool === 'river' && s.riverDraft.length)) {
      const sp = s.world?.get('map_space', s.spaceId);
      const px = Math.max(2, (s.sculpt.radiusKm / ((sp?.radius_m ?? 6371008.8) / 1000)) / radiansPerPixel(v));
      ctx.save(); ctx.strokeStyle = 'rgba(255, 214, 102, 0.85)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 3]);
      ctx.beginPath(); ctx.arc(cursor[0], cursor[1], px, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    // The Disasters tool's brush (D233): its reach round the pointer, and the band of its stroke.
    if (s.tool === 'disaster' && s.disaster.many && !presentation) {
      const px = s.disaster.brushKm / 6371.0088 / radiansPerPixel(v);
      const band = drag.current.kind === 'scatter' ? toScreen(drag.current.points) : [];
      ctx.save();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      if (band.length) {
        ctx.strokeStyle = 'rgba(255,120,60,0.28)'; ctx.lineWidth = Math.max(2, 2 * px);
        ctx.beginPath(); band.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); if (band.length === 1) ctx.lineTo(band[0][0] + 0.01, band[0][1]); ctx.stroke();
      }
      if (cursor) { ctx.strokeStyle = 'rgba(255,170,120,0.9)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.arc(cursor[0], cursor[1], Math.max(3, px), 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
    }
    const featureLayer = s.tool === 'feature' ? w.get('layer', s.featureLayerId) : null;
    const pts = drag.current.kind === 'lasso' || drag.current.kind === 'feature' ? toScreen(drag.current.points) : polygon.length ? [...toScreen(polygon), ...(cursor ? [cursor] : [])] : null;
    if (pts && pts.length > 1 && featureLayer?.kind === 'line') {
      // A line being drawn: open, in a light colour.
      ctx.save();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5;
      ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke();
      ctx.restore();
      if (polygon.length) for (const q of toScreen(polygon)) { ctx.fillStyle = '#fff'; ctx.fillRect(q[0] - 3, q[1] - 3, 6, 6); }
    } else if (pts && pts.length > 1) {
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
      if (polygon.length) for (const p of toScreen(polygon)) { ctx.fillStyle = '#fff'; ctx.fillRect(p[0] - 3, p[1] - 3, 6, 6); }
    }
  }

  const local = (e: { clientX: number; clientY: number }): Pt => {
    const r = canvasRef.current!.getBoundingClientRect();
    const x = e.clientX - r.left - frame.x;
    // (Side by side, D150: the right half shows the same place, so a point there is the same point on the map.)
    return [side && x > frame.w ? x - frame.w - SIDE_GAP : x, e.clientY - r.top - frame.y];
  };
  /** (D671) ... and where the plan's hand is: on the whole box, a shot's picture lying in it. */
  const onPlan = (e: { clientX: number; clientY: number }): Pt => { const p = local(e); return shot ? [p[0] + frame.x, p[1] + frame.y] : p; };
  /** Whether a pointer is over the other side of a side-by-side comparison (it only moves the map). */
  const onOtherSide = (e: { clientX: number }) => side && e.clientX - canvasRef.current!.getBoundingClientRect().left > frame.w;

  function finishShape(screenRings: Pt[][], originScreen: Pt, smart = false) {
    const w = store.world!;
    const rings: ReturnType<typeof lonLatToVec>[][] = [];
    for (const r of screenRings) {
      const ll = r.map((p) => screenToLonLat(view, p[0], p[1]));
      if (ll.some((x) => !x)) { store.toast('Draw inside the map.', 'refusal'); return; }
      rings.push((ll as [number, number][]).map(([lo, la]) => lonLatToVec(lo, la)));
    }
    if (!rings.length) { store.toast('Too small: zoom in or draw larger.', 'refusal'); return; }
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
      // As long as the recording bar says (D86); an expansion spreads from where the drawing began.
      const transition = recordTransition(store.recordLength, origin);
      if (store.did((world, engine) => cmd.paintTerritory(world, engine, {
        spaceId: store.spaceId, layerId, rings, value: store.paintValue, snap: snapRadians(), mode: { kind: 'new', eventId: ev.id, at }, transition,
      }))) strokeNote(store.paintValue, ev.id);
      return;
    }
    store.set({ pending: { kind: 'paint', spaceId: store.spaceId, layerId, rings, value: store.paintValue, sample: sampleLL, origin, snap: snapRadians(), ...(smart ? { smart: true } : {}) } });
  }

  const snapRadians = () => Math.max(5e-9, 4 * radiansPerPixel(view));
  // (What a line adjusted by the smart brush is finished with: the view and the functions of the latest drawing.)
  const act = useRef({ view, finishShape });
  act.current = { view, finishShape };

  // The smart brushes (D148): a line just drawn is shown adjusted (the stroke as a ghost beside it) before it is
  // used; points drawn with Alt held, and points clicked meanwhile, are pins the adjusted line passes through.
  const altPins = useRef<Array<[number, number]>>([]);
  const adjustDone = useRef<((lines: Array<Array<[number, number]>> | null, choice: 'adjusted' | 'drawn' | 'cancel') => void) | null>(null);
  /** Lines just drawn: shown adjusted (or, with the smart brush off, used as drawn at once). */
  function startAdjust(tool: AdjustState['tool'], lines: Array<{ stroke: Array<[number, number]>; closed: boolean }>, done: (lines: Array<Array<[number, number]>> | null, choice: 'adjusted' | 'drawn' | 'cancel') => void) {
    // (Pins drawn with Alt: a few pixels apart at most, so that a stretch drawn so is kept as drawn.)
    const pins: Array<[number, number]> = [];
    for (const q of altPins.current) {
      const a = lonLatToScreen(view, q[0], q[1]), b = pins.length ? lonLatToScreen(view, pins[pins.length - 1][0], pins[pins.length - 1][1]) : null;
      if (a && (!b || Math.hypot(a[0] - b[0], a[1] - b[1]) >= 6)) pins.push(q);
    }
    altPins.current = [];
    lines = lines.filter((l) => l.stroke.length >= 2);
    if (!store.smart.on || !lines.length) { done(lines.map((l) => l.stroke), 'drawn'); return; }
    adjustDone.current = done;
    store.set({ adjust: { tool, lines, pins, side: 1, result: null, followed: 0, missing: [] } });
  }
  store.adjustFinish = (choice) => {
    const a = store.adjust, done = adjustDone.current;
    adjustDone.current = null;
    store.set({ adjust: null });
    if (!a || !done) return;
    if (choice === 'adjusted' && a.result) done(a.result, 'adjusted');
    else if (choice === 'cancel') done(null, 'cancel');
    else done(a.lines.map((l) => l.stroke), 'drawn');
  };
  /** A click while a line is shown adjusted: a pin there, or the pin under it taken away. */
  function togglePin(p: Pt) {
    const a = store.adjust;
    if (!a) return;
    const at = a.pins.findIndex((q) => { const sp = lonLatToScreen(view, q[0], q[1]); return !!sp && Math.hypot(sp[0] - p[0], sp[1] - p[1]) < 9; });
    // (The line shown is worked out again for the new pins: until then there is none to use, D148.)
    if (at >= 0) { store.set({ adjust: { ...a, pins: a.pins.filter((_, i) => i !== at), result: null } }); return; }
    const ll = screenToLonLat(view, p[0], p[1]);
    if (ll) store.set({ adjust: { ...a, pins: [...a.pins, ll], result: null } });
  }
  // Lines adjusted: worked out a moment after anything they depend on changes (the weights, the pins, the side,
  // the view); what does not depend on the weights is kept while only they move.
  const viewKey = `${view.width}x${view.height}|${cameraKey(view.camera, view.width, view.height)}`;
  const adjustCalc = useRef<{ lines: unknown; prepKey: string; prepared: Array<SmartPrepared | null>; missing: string[]; doneKey: string } | null>(null);
  useEffect(() => {
    const a = s.adjust;
    if (!a) { adjustCalc.current = null; return; }
    const sm = s.smart, strategic = sm.mode === 'strategic';
    const nonzero = (Object.keys(sm.weights) as Array<keyof SmartWeights>).filter((k) => sm.weights[k] > 0).join(',');
    // (While heights or a planet's rivers are still coming, worked out again as the app hears of anything new.)
    const prepKey = `${viewKey}|${sm.radius}|${sm.mode}|${a.side}|${nonzero}${a.missing.length ? `|${s.version}` : ''}`;
    const doneKey = `${prepKey}|${JSON.stringify(sm.weights)}|${JSON.stringify(a.pins)}`;
    const c = adjustCalc.current;
    if (c && c.lines === a.lines && c.doneKey === doneKey && a.result) return;
    const id = requestAnimationFrame(() => {
      const cur = store.adjust;
      if (!cur || cur.lines !== a.lines) return;
      let calc = adjustCalc.current;
      if (!calc || calc.lines !== a.lines || calc.prepKey !== prepKey) {
        const missing: string[] = [];
        const prepared = a.lines.map((l) => {
          const screen = l.stroke.map((q) => lonLatToScreen(view, q[0], q[1]));
          if (screen.length < 2 || screen.some((q) => !q)) return null;
          const r = smartInputFor(view, screen as Pt[], l.closed, strategic ? (l.closed ? 1 : cur.side) : 0, sm);
          for (const m of r.missing) if (!missing.includes(m)) missing.push(m);
          return prepareSmart(r.input);
        });
        calc = adjustCalc.current = { lines: a.lines, prepKey, prepared, missing, doneKey: '' };
      }
      const strokes = a.lines.map((l) => l.stroke.map((q) => lonLatToScreen(view, q[0], q[1])).filter((q): q is Pt => !!q));
      const nearestLine = (p: Pt) => { let best = 0, bd = Infinity; strokes.forEach((st, i) => { for (const q of st) { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; best = i; } } }); return best; };
      const pins = cur.pins.map((q) => lonLatToScreen(view, q[0], q[1])).filter((q): q is Pt => !!q);
      let followed = 0;
      const result = a.lines.map((l, i) => {
        const P = calc!.prepared[i];
        if (!P) return l.stroke;
        const r = smartLine(P, sm.weights, pins.filter((p) => nearestLine(p) === i));
        followed += r.followed;
        const ll = r.pts.map((q) => screenToLonLat(view, q[0], q[1]));
        return ll.every(Boolean) ? (ll as Array<[number, number]>) : l.stroke;
      });
      calc.doneKey = doneKey;
      store.set({ adjust: { ...cur, result, followed, missing: calc.missing } });
    });
    return () => cancelAnimationFrame(id);
  }, [s.adjust, s.smart, viewKey, s.adjust?.missing.length ? s.version : 0]);
  // (Another tool or another map: the line being adjusted is dropped.)
  useEffect(() => {
    const a = store.adjust;
    if (a && (a.tool !== s.tool || store.mode !== 'world')) store.adjustFinish('cancel');
  }, [s.tool, s.spaceId, s.mode]);

  // Paths of curves (D232): the precise shape, and the border pen drawing curves.
  const bzTarget = (): 'pen' | 'shape' | null => (presentation ? null : s.tool === 'polygon' || s.tool === 'draw-pen' ? 'shape' : s.tool === 'pen' && s.penCurves ? 'pen' : null);
  const bzAnchors = (t: 'pen' | 'shape'): Anchor[] => (t === 'shape' ? shape.current : store.draft && store.draft.spaceId === store.spaceId ? store.draft.curve ?? [] : []);
  const bzSet = (t: 'pen' | 'shape', a: Anchor[], edit: boolean) => { if (t === 'shape') { shape.current = a; shapeShown = a; force((n) => n + 1); } else store.penCurve(a, edit); };
  const bzProject = (ll: Pt) => lonLatToScreen(view, ll[0], ll[1]);
  /** What a press on a path of curves does: on a handle or an anchor, picks it up; on the first anchor, closes the path; on the line, adds an anchor there; elsewhere, adds an anchor, its handles pulled out by dragging. */
  function bzDown(t: 'pen' | 'shape', p: Pt, alt: boolean): void {
    const anchors = bzAnchors(t);
    const ll = screenToLonLat(view, p[0], p[1]);
    const hit = hitTest(anchors, false, bzProject, p);
    const base = { kind: 'bz' as const, target: t, from: p, ll0: (ll ?? [0, 0]) as Pt, moved: 0 };
    if (hit?.kind === 'handle') { drag.current = { ...base, mode: 'handle', index: hit.index, which: hit.which, start: anchors }; return; }
    if (hit?.kind === 'anchor') {
      // (Alt on an anchor: a corner again, or, dragged, new handles pulled out of it.)
      if (alt) { const next = anchors.map((a, i) => (i === hit.index ? { p: a.p } : a)); bzSet(t, next, true); drag.current = { ...base, mode: 'new', index: hit.index, start: next }; return; }
      drag.current = { ...base, mode: 'anchor', index: hit.index, start: anchors, closeOnUp: hit.index === 0 && anchors.length >= 3 };
      return;
    }
    if (!ll) return;
    if (hit?.kind === 'piece') { const next = splitPiece(anchors, hit.index, hit.t); bzSet(t, next, false); drag.current = { ...base, mode: 'anchor', index: hit.index + 1, start: next }; return; }
    const next = [...anchors, { p: ll as [number, number] }];
    bzSet(t, next, false);
    drag.current = { ...base, mode: 'new', index: anchors.length, start: next };
  }

  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!s.world) return;
    // (D666) In Plan no tool of Work's is in hand, nor does a shot's picture move.
    if (plan) {
      e.currentTarget.setPointerCapture(e.pointerId);
      const at = onPlan(e);
      // (The left button draws, on the date viewed; the others move the map, and one that did not move asks for the menu.)
      const other = asksMenu(e);
      if (overSplit && e.button === 0) drag.current = { kind: 'swipe' };
      else if (shot && (e.button !== 0 || other)) drag.current = other ? { kind: 'press', at } : { kind: 'none' };
      else if (planDraws && e.button === 0 && !other && !(planEdge !== null && at[0] > planEdge)) { drag.current = { kind: 'plan' }; handDown(at); } else drag.current = { kind: 'pan', x: e.clientX, y: e.clientY, moved: 0, startX: at[0], startY: at[1], menu: other };
      return;
    }
    if (store.adjust && !presentation && !lookOnly && e.button === 0) {
      const q = local(e);
      drag.current = { kind: 'pan', x: e.clientX, y: e.clientY, moved: 0, startX: q[0], startY: q[1], pin: true };
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = local(e);
    // (D504, input-4) Space held: the moving hand, whatever tool is in hand (flat maps too).
    if (e.button === 0 && spaceHeld()) { spaceUsed(); drag.current = { kind: 'pan', x: e.clientX, y: e.clientY, moved: 0, startX: p[0], startY: p[1] }; return; }
    // Side by side (D150): the other picture moves the map; nothing is drawn on it.
    if (e.button === 0 && onOtherSide(e)) { drag.current = { kind: 'pan', x: e.clientX, y: e.clientY, moved: 0, startX: p[0], startY: p[1] }; return; }
    // Comparing two dates: the line between them is picked up (a few pixels either side).
    if (!presentation && !side && e.button === 0 && s.compare.on && Math.abs(p[0] - splitX) <= 8) { drag.current = { kind: 'swipe' }; return; }
    // A callout's place (D107), chosen in its settings: this click on the preview is it.
    if (presentation && e.button === 0 && s.pickCallout) {
      const ll = screenToLonLat(view, p[0], p[1]);
      const id = s.pickCallout, sh = currentShot(), shotId = s.shotId;
      store.set({ pickCallout: null });
      if (ll && sh && shotId) store.execute((w) => cmd.updateSequence(w, shotId, { settings: { ...sh, overlays: sh.overlays.map((o) => (o.id === id && o.box ? { ...o, box: { ...o.box, anchor: [ll[0], ll[1]] as [number, number] } } : o)) } }));
      return;
    }
    // In the shot preview, a text or the events box under the pointer is picked up and moved.
    if (presentation && e.button === 0) {
      const tip = calloutTipAt(p);
      if (tip) { drag.current = { kind: 'callout-tip', id: tip, moved: 0 }; return; }
      const hit = overlayAt(p);
      if (hit) { drag.current = { kind: 'overlay', id: hit.id, x: p[0], y: p[1], from: { x: hit.x / frame.w, y: hit.y / frame.h } }; return; }
    }
    // Another starting point for an expansion (D91), chosen in the event's panel: this click is it.
    if (!presentation && e.button === 0 && s.pickOrigin) {
      const ll = screenToLonLat(view, p[0], p[1]);
      const id = s.pickOrigin;
      store.set({ pickOrigin: null });
      if (ll) store.execute((wd) => cmd.addTransitionOrigin(wd, id, [ll[0], ll[1]]));
      return;
    }
    // (D495) The Timeline's small map: a drag moves it and a click chooses what is there; drawing and placing stay in
    // History, whatever tool is in hand.
    if (lookOnly) { drag.current = { kind: 'pan', x: e.clientX, y: e.clientY, moved: 0, startX: p[0], startY: p[1] }; return; }
    // (D381) A flat map's Build tool, and Select on a thing chosen on it.
    if (!presentation && !side && flatTakes() && flatDown(view, p, e)) { force((n) => n + 1); return; }
    // (D539, history-95) A territory tool in hand: Ctrl+Shift+click picks up the owner under the pointer for Give to
    // (not Alt, which the smart brush uses).
    if (!presentation && e.button === 0 && (s.tool === 'lasso' || s.tool === 'polygon' || s.tool === 'pen') && (e.ctrlKey || e.metaKey) && e.shiftKey && s.layerId) {
      const who = ownerAtScreen(mapAt(), p[0], p[1]);
      const ok = !who || isCountry(who);
      if (ok) { store.set({ paintValue: who }); if (s.tool === 'pen' && s.draft) store.setDraftOwner(s.draft.id, who); store.toast(`Give to: ${who ? store.world!.get('entity', who)?.name ?? '?' : 'nobody'}`); }
      return;
    }
    // A disaster chosen (D363): its mark under the pointer is picked up, and the disaster moved to where it is let go.
    // (With Select or the Disasters tool: there a click anywhere else places another.)
    if (!presentation && e.button === 0 && (s.tool === 'select' || s.tool === 'disaster') && store.selection?.kind === 'disaster' && store.pageNow() !== 'looks') {
      const th = disasterThings(s.world).get(store.selection.id);
      const q = th && th.spaceId === s.spaceId && !th.set ? lonLatToScreen(view, th.at[0], th.at[1]) : null;
      if (th && q && Math.hypot(q[0] - p[0], q[1] - p[1]) <= 12) { drag.current = { kind: 'disaster-move', id: th.id, at: [th.at[0], th.at[1]], x: p[0], y: p[1], moved: 0 }; return; }
    }
    // (With the Disasters tool every disaster that has struck shows a small mark: a click on one chooses it, and it can
    // be dragged at once.)
    if (!presentation && e.button === 0 && s.tool === 'disaster' && !s.disaster.many) {
      const th = disasterMarks(view).find((m) => Math.hypot(m.x - p[0], m.y - p[1]) <= 9)?.thing;
      if (th && (e.ctrlKey || e.metaKey) && th.kind === 'nuclear') { toggleChosen(th.id); return; }
      if (th) { store.set({ selection: { kind: 'disaster', id: th.id }, multi: null }); drag.current = { kind: 'disaster-move', id: th.id, at: [th.at[0], th.at[1]], x: p[0], y: p[1], moved: 0 }; return; }
    }
    // A river chosen (D220): its point under the pointer is picked up and moved; Alt+click takes it away. (With Select or
    // the River brush, and not while a river is being drawn with the pen.)
    const editsRivers = s.tool === 'select' || (s.tool === 'sculpt' && s.sculpt.tool === 'river');
    const river = !presentation && e.button === 0 && editsRivers && !store.riverDraft.length ? chosenRiver() : null;
    if (river) {
      const at = river.path.findIndex(([lon, lat]) => { const q = lonLatToScreen(view, lon, lat); return !!q && Math.hypot(q[0] - p[0], q[1] - p[1]) <= 8; });
      if (at >= 0 && e.altKey) {
        if (river.path.length > 2) store.execute((wd) => cmd.updateTerrainStamp(wd, s.spaceId, river.id, { path: river.path.filter((_, i) => i !== at) }));
        else store.toast('A river needs two points.', 'info');
        return;
      }
      if (at >= 0) { drag.current = { kind: 'river-point', id: river.id, index: at, path: river.path.map(([x, y]) => [x, y] as [number, number]), x: p[0], y: p[1], moved: 0 }; return; }
    }
    // (D565) A stroke of the sculpting brush chosen, with Select: its handle resizes it, the stroke itself is dragged whole.
    const stroke = !presentation && e.button === 0 && s.tool === 'select' ? chosenStroke() : null;
    if (stroke) {
      const proj = (ll: [number, number]) => lonLatToScreen(view, ll[0], ll[1]) as Pt | null;
      const rPx = stroke.radiusKm * pxPerKm(view), closed = OUTLINE_TOOLS.includes(stroke.tool);
      const h = resizeHandle(stroke.path, proj, closed ? 0 : rPx);
      const c = strokeCentre(stroke.path), cs = proj(c), ll = screenToLonLat(view, p[0], p[1]);
      const base = { id: stroke.id, from: (ll ?? c) as [number, number], centre: (cs ?? p) as Pt, base: stroke.path.map(([x, y]) => [x, y] as [number, number]), baseKm: stroke.radiusKm, path: stroke.path.map(([x, y]) => [x, y] as [number, number]), radiusKm: stroke.radiusKm, x: p[0], y: p[1], moved: 0 };
      if (h && cs && Math.hypot(h[0] - p[0], h[1] - p[1]) <= 9) { drag.current = { kind: 'stroke-edit', mode: 'size', d0: Math.max(1, Math.hypot(p[0] - cs[0], p[1] - cs[1])), ...base }; return; }
      const dist = strokeDistance(stroke, proj, p);
      if (ll && dist !== null && dist <= Math.max(8, rPx * 0.4)) { drag.current = { kind: 'stroke-edit', mode: 'move', d0: 1, ...base }; return; }
    }
    // The river pen (D220): each click a point of the river, from its source.
    if (!presentation && e.button === 0 && s.tool === 'sculpt' && s.sculpt.tool === 'river' && s.sculpt.river.drawn === 'pen') {
      const ll = screenToLonLat(view, p[0], p[1]);
      if (ll) { store.set({ riverDraft: [...store.riverDraft, [ll[0], ll[1]]] }); setCursor(p); }
      return;
    }
    // Sculpting (D98): a stroke of the brush (a click for a crater or an island).
    if (!presentation && e.button === 0 && s.tool === 'sculpt') {
      const ll = screenToLonLat(view, p[0], p[1]);
      if (ll) { drag.current = { kind: 'sculpt', points: [ll], alt: e.altKey }; force((n) => n + 1); }
      return;
    }
    // (D533, looks-30) With no country chosen, the first press of a design tool chooses the country under it, and draws there.
    if (!presentation && e.button === 0 && (s.tool === 'draw-brush' || s.tool === 'draw-text' || s.tool === 'shape' || s.tool === 'draw-pen') && s.pageNow() === 'looks') {
      const sel = s.selection, ent = sel?.kind === 'entity' ? s.world?.get('entity', sel.id) : null;
      // (D567, looks-93) A layer chosen: drawn on over the whole map. Nothing chosen and no country under the press (at
      // sea): drawn over the whole map too, on the layer worked on.
      if (sel?.kind !== 'layer' && (!ent || (ent.type_id !== 'polity' && ent.type_id !== 'faction'))) {
        const under = countryAtPage(e.clientX, e.clientY);
        if (under) store.set({ selection: { kind: 'entity', id: under }, multi: null, drawingId: null });
        else if (s.layerId && s.world?.get('layer', s.layerId)) store.set({ selection: { kind: 'layer', id: s.layerId }, multi: null, drawingId: null });
      }
    }
    // The Brush (S8, D256): a stroke painted by hand, on the design of the country chosen.
    if (!presentation && e.button === 0 && s.tool === 'draw-brush') { drag.current = { kind: 'draw-stroke', points: [p] }; return; }
    // The Text tool (S8, D253): a click writes words there, on the design of the country chosen.
    if (!presentation && e.button === 0 && s.tool === 'draw-text') {
      const ll = screenToLonLat(view, p[0], p[1]);
      // (D533, looks-31) The words typed right where clicked, on the map (not in a box that dims it).
      // (The press's own focus change would take the cursor from the box just opened, closing it at once.)
      e.preventDefault();
      if (ll) { if (store.writeTextCheck()) setTyping({ x: p[0], y: p[1], at: [ll[0], ll[1]] }); }
      return;
    }
    // The Shapes tool (S8, D251): a box dragged out, a rectangle or an ellipse in it, into the design of the country chosen.
    if (!presentation && e.button === 0 && s.tool === 'shape') { drag.current = { kind: 'draw-box', from: p, to: p, square: e.shiftKey }; return; }
    // Border eraser: a stroke across borders.
    if (!presentation && e.button === 0 && s.tool === 'erase') {
      const ll = screenToLonLat(view, p[0], p[1]);
      if (ll) { drag.current = { kind: 'erase', points: [ll] }; force((n) => n + 1); }
      return;
    }
    // Regions: a click toggles the region under it; a drag draws a box around several.
    if (!presentation && e.button === 0 && s.tool === 'regions') {
      drag.current = { kind: 'pickbox', x: p[0], y: p[1], cx: p[0], cy: p[1], moved: 0 };
      return;
    }
    // Advance and buffer zone (D222): a click on a neighbour's land, or beside a border, works out the land and offers it.
    if (!presentation && e.button === 0 && s.tool === 'reach') {
      const ll = screenToLonLat(view, p[0], p[1]);
      if (ll && !s.pending) reachAt(view, ll);
      return;
    }
    // Split: a drag draws the line across a country; then a click chooses the part that changes hands.
    if (!presentation && e.button === 0 && s.tool === 'split') {
      const ll = screenToLonLat(view, p[0], p[1]);
      if (ll) { drag.current = { kind: 'cut', points: [ll], x: p[0], y: p[1], moved: 0 }; force((n) => n + 1); }
      return;
    }
    // Areas, lines and points: a click puts a point; a drag draws an area or line freehand; or click by click.
    if (!presentation && e.button === 0 && s.tool === 'feature') {
      const ll = screenToLonLat(view, p[0], p[1]);
      if (!ll) return;
      const layer = s.world.get('layer', s.featureLayerId);
      if (!layer || !isFeatureKind(layer.kind)) { store.toast('Choose or make a layer of areas, lines or points first.', 'refusal'); return; }
      if (layer.kind === 'point') { finishFeatureDrawing(layer.id, [[ll]]); return; }
      if (s.featureDraw === 'clicks') { setPolygon((poly) => [...poly, ll]); return; }
      drag.current = { kind: 'feature', points: [ll] };
      force((n) => n + 1);
      return;
    }
    // Characters tool: a click puts the chosen character here, from the date being viewed.
    // The Conditions tool (D102): a click places a source on the chosen field layer, from the date viewed.
    if (!presentation && e.button === 0 && s.tool === 'field') {
      const ll = screenToLonLat(view, p[0], p[1]);
      if (!ll) return;
      const layer = s.world.get('layer', s.fieldLayerId);
      if (!layer || layer.kind !== 'field' || layer.space_id !== s.spaceId) { store.toast('Choose or make a conditions layer first (+ Layer, Conditions).', 'refusal'); return; }
      store.execute((wd) => cmd.addFieldSource(wd, { layerId: layer.id, name: '', at: ll, mode: placementMode(), source: { ...newConditionSource(s.fieldSource, layer.style), form: 2, seed: 1 + Math.floor(Math.random() * 999_983) } }));
      // (D362: each of the shapes of D362, a shape of its own.)
      return;
    }
    // The Disasters tool (D104): a click places the whole disaster, as a new event (or in the one being recorded).
    if (!presentation && e.button === 0 && s.tool === 'disaster') {
      const ll = screenToLonLat(view, p[0], p[1]);
      if (!ll) return;
      // (D647: on a flat map, one at a click, sized as it sizes them.)
      const flatMap = s.world.get('map_space', s.spaceId)?.kind === 'plane', d = flatMap ? { ...s.disaster, many: false } : s.disaster;
      // Many with a brush (D233): scattered along the stroke when let go.
      if (d.many) { drag.current = { kind: 'scatter', points: [ll] }; force((n) => n + 1); return; }
      let made: string[] = [];
      const ev = store.execute((wd) => placedSources(cmd.addDisaster(wd, { spaceId: s.spaceId, disaster: d.id, size: disasterSize(d, flatMap), windDeg: d.windDeg, at: ll, t: s.time, eventId: s.recordEventId, seed: 1 + Math.floor(Math.random() * 9973), look: disasterLook(d) }), (ids) => { made = ids; }));
      // (Chosen as one thing, D363: its settings, stages and mark at once.)
      const thing = made.length ? disasterOfFeature(store.world!, made[0]) : null;
      if (ev) store.set({ selection: thing ? { kind: 'disaster', id: thing.id } : { kind: 'event', id: ev }, lastDisaster: made });
      return;
    }
    if (!presentation && e.button === 0 && s.tool === 'place') {
      const ll = screenToLonLat(view, p[0], p[1]);
      if (!ll) return;
      // (D537, history-41) Nothing chosen to place: the click offers a new city or a new character there.
      if (!s.placeValue) { openMenu(e, [{ label: 'New city here…', testId: 'place-new-city', run: () => void newThingHere('settlement', ll) }, { label: 'New person here…', testId: 'place-new-character', run: () => void newThingHere('character', ll) }], 'Nothing chosen to place'); return; }
      const who = s.placeValue;
      placeHere(who, ll);
      store.set({ selection: { kind: 'entity', id: who } });
      return;
    }
    // Select tool, several countries at once (D189): Shift drags a box round them; Ctrl and Shift together choose every
    // country the pointer passes over.
    if (!presentation && e.button === 0 && s.tool === 'select' && e.shiftKey && s.layerId) {
      if (e.ctrlKey || e.metaKey) {
        const ids = s.chosen('entity').filter((id) => isCountry(id));
        drag.current = { kind: 'selpaint', last: p, ids };
        paintSelect(p, p);
        setCursor(p);
      } else drag.current = { kind: 'selbox', x: p[0], y: p[1], cx: p[0], cy: p[1], moved: 0 };
      return;
    }
    // (D7006) A look in hand: a press gives it, a drag moves the map; nothing on it is picked up.
    if (!presentation && e.button === 0 && s.tool === 'select' && lookInHand()) { drag.current = { kind: 'pan', x: e.clientX, y: e.clientY, moved: 0, startX: p[0], startY: p[1] }; return; }
    // The drawing chosen in the Looks studio (D252): with Select, one of its points or handles picked up and moved.
    if (!presentation && e.button === 0 && s.tool === 'select' && s.pageNow() === 'looks') {
      const dn = drawingNow();
      for (let k = (dn?.drawing.mode === 'land' ? dn.drawing.shapes.length : 0) - 1; dn && k >= 0; k--) {
        const sh = dn.drawing.shapes[k];
        // (A text is picked up anywhere on it, by its place, D253.)
        const anchors = sh.kind === 'text' ? [{ p: sh.at }] : sh.anchors;
        const hit: Hit | null = sh.kind === 'text' ? (hitsShape(sh, bzProject, p, true, 0, 4, view.unit) ? { kind: 'anchor', index: 0 } : null) : hitTest(sh.anchors, sh.closed, bzProject, p);
        if (!hit || hit.kind === 'piece') continue;
        const ll = screenToLonLat(view, p[0], p[1]);
        drag.current = { kind: 'draw-edit', owner: dn.owner, drawingId: dn.drawing.id, shape: k, hit, start: anchors, now: anchors, closed: sh.kind === 'path' && sh.closed, ll0: (ll ?? [0, 0]) as Pt, from: p, moved: 0, alt: e.altKey, text: sh.kind === 'text' ? sh : null };
        return;
      }
      // (D535, looks-92) A press on the chosen country's label brings its Label settings forward. (D566, looks-55) It is
      // picked up too, and put where it is let go (a press on another country's label chooses that country first); the
      // small round handle beside the chosen country's label turns it.
      const chosenId = s.selection?.kind === 'entity' ? s.selection.id : null;
      const [ux, uy] = rotatePoint(p[0], p[1], view.cx, view.cy, -view.rotation);
      const labs = s.renderer.lastLabels.filter((l) => l.drawn !== false && l.w && l.h);
      const mine = chosenId ? labs.find((l) => l.entityId === chosenId) : undefined;
      const grab = (lab: LabelInfo, mode: 'move' | 'turn') => { drag.current = { kind: 'label-edit', mode, lab, ox: ux - lab.x, oy: uy - lab.y, nx: lab.x, ny: lab.y, angle: lab.angle ?? 0, x: p[0], y: p[1], moved: 0 }; };
      if (mine) {
        const hd = turnHandleAt(mine.x, mine.y, mine.w!, mine.size, mine.angle ?? 0);
        if (Math.hypot(hd[0] - ux, hd[1] - uy) <= 8) { grab(mine, 'turn'); return; }
      }
      const on = (l: LabelInfo) => onTurnedLabel(ux, uy, l.x, l.y, l.w!, l.h!, l.angle ?? 0, 2);
      // (D7001: Alt and a press takes what lies below, so nothing is picked up then.)
      const lab = e.altKey || e.ctrlKey || e.metaKey ? undefined : mine && on(mine) ? mine : labs.find(on);
      if (lab) {
        if (lab.entityId !== chosenId) store.set({ selection: { kind: 'entity', id: lab.entityId }, multi: null, drawingId: null });
        focusPart({ id: 'label', name: 'Label', group: 'entity:label' } as Part);
        grab(lab, 'move');
        return;
      }
    }
    // Select tool: a character's marker is picked up (dragged to move it, clicked to select it). (Not with Ctrl held:
    // Ctrl+click chooses the country there, D189, a city in it or not.)
    if (!presentation && e.button === 0 && s.tool === 'select' && !(e.ctrlKey || e.metaKey) && !(e.altKey && s.pageNow() === 'looks')) {
      const hit = [...s.renderer.lastCharacters, ...s.renderer.lastCities].find((c) => { const q = lonLatToScreen(view, c.lon, c.lat); return !!q && Math.hypot(q[0] - p[0], q[1] - p[1]) <= Math.max(11, 'r' in c ? (c.r as number) * view.unit : 0); });
      if (hit) { drag.current = { kind: 'character', entity: hit.entity, from: p, moved: 0 }; setCursor(p); return; }
    }
    const wantsPan = e.button === 1 || e.button === 2 || presentation || s.tool === 'select' || (e as unknown as KeyboardEvent).shiftKey;
    if (!presentation && e.button === 0 && s.tool === 'vertex') {
      const ll = screenToLonLat(view, p[0], p[1]);
      if (ll) {
        const on = bordersNow().vertices;
        const vid = s.world.arrangement(s.spaceId).nearestVertex(lonLatToVec(ll[0], ll[1]), 8 * radiansPerPixel(view), (id) => !on.has(id));
        if (vid !== null) { drag.current = { kind: 'vertex', vid, x: p[0], y: p[1], moved: 0 }; setCursor(p); return; }
      }
      drag.current = { kind: 'pan', x: e.clientX, y: e.clientY, moved: 0, startX: p[0], startY: p[1] };
      return;
    }
    const bt = e.button === 0 ? bzTarget() : null;
    if (bt) { bzDown(bt, p, e.altKey); setCursor(null); return; }
    if (!presentation && e.button === 0 && s.tool === 'pen') {
      const ll = screenToLonLat(view, p[0], p[1]);
      if (!ll) return;
      drag.current = { kind: 'pen' };
      store.penAdd(ll, true); // a new piece, joined straight to where the draft ended
      return;
    }
    if (!presentation && e.button === 0 && (s.tool === 'lasso' || s.tool === 'polygon')) {
      const ll = screenToLonLat(view, p[0], p[1]);
      if (!ll) return; // outside the map
      if (s.tool === 'lasso') { drag.current = { kind: 'lasso', points: [ll] }; force((n) => n + 1); }
      else setPolygon((poly) => [...poly, ll]);
      return;
    }
    if (wantsPan) drag.current = { kind: 'pan', x: e.clientX, y: e.clientY, moved: 0, startX: p[0], startY: p[1] };
  }

  const isCountry = (id: string) => { const t = store.world?.get('entity', id)?.type_id; return t === 'polity' || t === 'faction'; };
  /** (D504, input-15) The country under a point of the map, where a right-click with Select opens its menu (not in a presentation, not side by side). */
  function countryAt(x: number, y: number): string | null {
    // Only with Select: with a drawing tool a right-click still deselects (D25).
    if (store.tool !== 'select' || presentation || side || lookOnly || !store.layerId || !store.engine || flatTakes()) return null;
    try { const who = ownerAtScreen(mapAt(), x, y); return who && isCountry(who) ? who : null; } catch { return null; }
  }
  /**
   * (D537, history-51) In History, a right-click on the map, whatever tool is in hand: the menu of what is under the
   * pointer (a city or a person, an area, line or point, or a country: chosen, with its own menu), and "Put a city here"
   * and "Start an event here". False where it does not apply (other pages keep their menus).
   */
  function historyMenu(e: React.MouseEvent<HTMLCanvasElement>): boolean {
    if (store.pageNow() !== 'history' || presentation || side || lookOnly || flatTakes() || !store.engine || !store.world) return false;
    const p = local(e), w = store.world, ll = screenToLonLat(view, p[0], p[1]);
    const items: MenuItem[] = [];
    let title: string | undefined;
    const thing = [...store.renderer.lastCharacters, ...store.renderer.lastCities].find((c) => { const q = lonLatToScreen(view, c.lon, c.lat); return !!q && Math.hypot(q[0] - p[0], q[1] - p[1]) <= 11; });
    const [ux, uy] = rotatePoint(p[0], p[1], view.cx, view.cy, -view.rotation);
    const feature = thing ? null : store.renderer.featureAt(ux, uy);
    // (The country in hand before this one is chosen by the press.)
    const hand = store.paintValue;
    let who: string | null = null;
    if (!thing && !feature && store.layerId) { try { const o = ownerAtScreen(mapAt(), p[0], p[1]); who = o && isCountry(o) ? o : null; } catch { who = null; } }
    // (D7005) One of several chosen together: the menu of them all.
    const with_ = thing ? store.chosen('entity') : feature ? store.chosen('feature') : [];
    if (with_.length > 1 && with_.includes(thing?.entity ?? feature!)) { items.push(...(thing ? entityMenu(w, with_) : featureMenu(w, with_))); title = `${with_.length} chosen`; }
    else if (thing) { store.set({ selection: { kind: 'entity', id: thing.entity }, multi: null }); items.push(...entityMenu(w, [thing.entity])); title = w.get('entity', thing.entity)?.name; }
    else if (feature) { store.set({ selection: { kind: 'feature', id: feature } }); items.push(...featureMenu(w, [feature])); title = w.get('feature', feature)?.name; }
    else if (who) {
      const cur = store.chosen('entity'), ids = cur.includes(who) ? cur : [who];
      if (!cur.includes(who)) store.set({ multi: null, selection: { kind: 'entity', id: who } });
      items.push(...entityMenu(w, ids));
      title = ids.length === 1 ? w.get('entity', who)?.name : `${ids.length} chosen`;
    }
    if (ll) {
      if (items.length) items.push('divider');
      // (D676) The land here given to the country in hand, as when its row is dropped here.
      const into = who && hand && hand !== who ? w.get('entity', hand) : undefined, give = into ? giveItems(into.id, ll) : [];
      if (give.length) items.push({ label: `Give land here to ${into!.name}…`, testId: 'map-menu-give', run: () => openHere(() => give, `${into!.name} takes`) });
      items.push(...askHere(ll));
      items.push({ label: 'Put a city here…', testId: 'map-menu-city', run: () => void newThingHere('settlement', ll) });
      items.push({ label: 'Start an event here…', testId: 'map-menu-event', run: () => store.set({ dialog: 'new-event' }) });
    }
    if (items.length) openMenu(e, items, title);
    return true;
  }
  /** (D678) Who held the place, when, and what changed it: its page, where the map has a history. */
  const askHere = (ll: [number, number] | null): MenuItem[] => (ll && historyToAsk() ? [{ label: 'What happened here?', testId: 'map-menu-here', run: () => whatHappenedHere(ll[0], ll[1]) }] : []);
  /** A right-click that did not move, on a country: chosen (unless among those chosen), and its menu, as in the lists. */
  function countryMenu(e: React.MouseEvent<HTMLCanvasElement>): void {
    if (plan || historyMenu(e)) return;
    const p = local(e), who = countryAt(p[0], p[1]);
    // (D7001) On the Looks page, what lies there too, to open it.
    const here = pressesNow() && !presentation && !side && !lookOnly && !flatTakes() ? thingsUnder(view, p as Pt, riverAt(p[0], p[1])) : [];
    // (D7005) On one of several places or shapes chosen: what goes to them all, first.
    const at = here.find((u) => { const o = u.opens.selection; return (o?.kind === 'entity' || o?.kind === 'feature') && (o.id !== who || !!store.also) && chosenThings(store).length > 1 && store.chosen(o.kind).includes(o.id); });
    if (at) { openMenu(e, [...chosenLookMenu(), 'divider', { heading: 'What is here' }, ...hereMenu(here)], `${chosenThings(store).length} chosen`); return; }
    if (here.length && !(who && here.length === 1)) {
      const ids = who && store.chosen('entity').includes(who) ? store.chosen('entity') : who ? [who] : [];
      if (who && !store.chosen('entity').includes(who)) store.set({ multi: null, selection: { kind: 'entity', id: who } });
      openMenu(e, [...hereMenu(here), ...(who ? ['divider' as const, ...looksMenu(who, ids, false)] : []), 'divider', ...groupHere(here)], 'What is here');
      return;
    }
    // (planets-28) On a simulated planet, elsewhere than on a country: its Planet Studio (what is chosen is let go, as before).
    // (D678) Not on the Looks page, whose menus are of designing.
    const ask = presentation || side || lookOnly || flatTakes() || store.pageNow() === 'looks' ? [] : askHere(screenToLonLat(view, p[0], p[1]));
    if (!who) {
      const here = store.world?.get('map_space', store.spaceId), planet: MenuItem[] = simOf(here) && !presentation && !lookOnly ? [{ label: 'Open in the Planet Studio…', run: () => store.set({ dialog: 'planet-studio', studioSpaceId: store.spaceId }), testId: 'map-menu-planet-studio' }] : [];
      if ((ask.length || planet.length) && !drag.current.kind.startsWith('pan')) openMenu(e, [...ask, ...planet], here?.name);
      return;
    }
    const cur = store.chosen('entity'), ids = cur.includes(who) ? cur : [who];
    if (!cur.includes(who)) store.set({ multi: null, selection: { kind: 'entity', id: who } });
    // (D533, looks-27) On the Looks page a short menu of designing: the rest of a country's menu is History's.
    if (store.pageNow() === 'looks' && !presentation) { openMenu(e, looksMenu(who, ids), ids.length === 1 ? store.world!.get('entity', who)?.name : `${ids.length} chosen`); return; }
    openMenu(e, [...entityMenu(store.world!, ids), ...(ask.length ? ['divider' as const, ...ask] : [])], ids.length === 1 ? store.world!.get('entity', who)?.name : `${ids.length} chosen`);
  }
  /**
   * (input-15, D527) A right-click on the shot's preview that did not move: a menu of what is under the pointer (the
   * country there chosen, a text put there, the camera reset). A right-drag still moves the view.
   */
  function previewMenu(e: React.MouseEvent<HTMLCanvasElement>): void {
    const sh = shot, id = store.shotId;
    if (plan || !sh || !id || rightMoved.current >= 4) return;
    const p = local(e), ll = screenToLonLat(view, p[0], p[1]);
    const who = ll ? shotCountryAt(sh, ll[0], ll[1]) : null;
    const items: MenuItem[] = [];
    if (who) items.push({ label: `Choose ${store.world?.get('entity', who)?.name ?? 'this country'}`, run: () => { store.set({ selection: { kind: 'entity', id: who }, multi: null }); if (store.pageNow() === 'shots') store.setDock(unfoldFor(store.dockNow(), 'looks')); }, testId: 'preview-menu-choose' });
    if (p[0] >= 0 && p[1] >= 0 && p[0] <= frame.w && p[1] <= frame.h) items.push({ label: 'Add a text here', run: () => {
      const now = currentShot();
      if (!now) return;
      const o = { ...newTextBox(now, 'Your text'), x: p[0] / frame.w, y: p[1] / frame.h };
      store.execute((w) => cmd.updateSequence(w, id, { settings: { ...now, overlays: [...now.overlays, o] } }));
      store.set({ shotFocus: { id: o.id, n: (store.shotFocus?.n ?? 0) + 1 } });
    }, testId: 'preview-menu-text' });
    items.push({ label: 'Reset the camera', run: () => { const now = currentShot(); if (now) store.execute((w) => cmd.updateSequence(w, id, { settings: withStillCamera(now, resetCamera(now)) })); store.set({ presentCamera: null }); }, testId: 'preview-menu-reset' });
    openMenu(e, items, who ? store.world?.get('entity', who)?.name : undefined);
  }
  const mapAt = (): MapAt => ({ engine: store.engine!, world: store.world!, spaceId: store.spaceId, layerId: store.layerId, t: store.time, view, seen: (lon, lat) => store.ownerSeen(lon, lat) });
  /** Several countries chosen (D189): in the lists and on the map; the last of them the one selected. */
  function chooseCountries(ids: string[]): void {
    if (!ids.length) { store.set({ selection: null }); return; }
    store.set({ multi: ids.length > 1 ? { kind: 'entity', ids } : null, selection: { kind: 'entity', id: ids[ids.length - 1] } });
  }
  /** Ctrl and Shift held: every country under the stroke from `a` to `b` added to those chosen. */
  function paintSelect(a: Pt, b: Pt): void {
    const d = drag.current;
    if (d.kind !== 'selpaint') return;
    const fresh = ownersAlong(mapAt(), a, b).filter((id) => !d.ids.includes(id) && isCountry(id));
    if (fresh.length) { d.ids = [...d.ids, ...fresh]; chooseCountries(d.ids); }
  }

  /** (present-35) The callout whose pointer tip is under a point of the frame (within a few pixels), if any. */
  function calloutTipAt(p: Pt): string | null {
    const sh = shot;
    if (!sh) return null;
    for (const o of sh.overlays) {
      const a = o.box?.anchor;
      if (!a) continue;
      const q = lonLatToScreen(view, a[0], a[1]);
      if (q && Math.hypot(q[0] - p[0], q[1] - p[1]) <= 9) return o.id;
    }
    return null;
  }
  /** The text or events box drawn under a point of the frame (the topmost), if any. */
  function overlayAt(p: Pt): OverlayRect | null {
    for (let i = overlayRects.length - 1; i >= 0; i--) {
      const r = overlayRects[i];
      if (p[0] >= r.x && p[0] <= r.x + r.w && p[1] >= r.y && p[1] <= r.y + r.h) return r;
    }
    return null;
  }

  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const p = local(e);
    const d = drag.current;
    if (plan && planDraws && (d.kind === 'plan' || (d.kind === 'none' && !overSplit && !(planEdge !== null && p[0] > planEdge)))) { handMove(onPlan(e)); e.currentTarget.style.cursor = cursorNow(); }
    if (plan && (shot || (d.kind !== 'pan' && d.kind !== 'swipe' && !(d.kind === 'none' && s.compare.on)))) return;
    if (!plan && !presentation && !side && flatTakes() && flatMove(view, p)) return;
    // (citybuild-10) With Select over a chosen thing of a flat map: a move pointer where a drag moves it, a cross where
    // it pulls a corner; elsewhere the hand that moves the map.
    if (!plan && !presentation && !side && d.kind === 'none' && s.tool === 'select' && flatTakes()) { const c = flatHoverCursor(view, p); e.currentTarget.style.cursor = c ?? 'grab'; }
    // (D9005) Over a border that can be clicked (it moves, or was made on the day shown): the pointing hand, and the border lit.
    if (!plan && !presentation && !side && !lookOnly && d.kind === 'none' && !flatTakes() && (bordersClickable() || store.borderMove.hover)) e.currentTarget.style.cursor = hoverBorder(view, p) ?? (s.tool === 'select' ? 'grab' : '');
    if (d.kind === 'swipe') { store.setLive({ compare: { ...store.compare, split: Math.max(0.02, Math.min(0.98, (p[0] - around.left) / fw)) } }); return; }
    if (d.kind === 'overlay') {
      store.setLive({ presentOverlay: { id: d.id, dx: (p[0] - d.x) / frame.w, dy: (p[1] - d.y) / frame.h, from: d.from } });
      return;
    }
    // (Moved once the pointer is a few pixels from where it went down, however few movements were reported.)
    if (d.kind === 'character') { d.moved = Math.max(d.moved, Math.hypot(p[0] - d.from[0], p[1] - d.from[1])); setCursor(p); return; }
    if (d.kind === 'pickbox' || d.kind === 'selbox') { d.cx = p[0]; d.cy = p[1]; d.moved = Math.max(d.moved, Math.hypot(p[0] - d.x, p[1] - d.y)); force((n) => n + 1); return; }
    if (d.kind === 'selpaint') { paintSelect(d.last, p); d.last = p; setCursor(p); return; }
    if (d.kind === 'none' && s.tool === 'regions' && !presentation) {
      const ix = regionIndex(store.regionLevel), ll = screenToLonLat(view, p[0], p[1]);
      const r = ix && ll ? ix.at(ll[0], ll[1]) : null;
      if (r !== hoverRegion.current) { hoverRegion.current = r; force((n) => n + 1); }
    }
    if (d.kind === 'cut') d.moved = Math.max(d.moved, Math.hypot(p[0] - d.x, p[1] - d.y));
    if (d.kind === 'draw-box') { d.to = p; d.square = e.shiftKey; force((n) => n + 1); return; }
    if (d.kind === 'draw-stroke') { const last = d.points[d.points.length - 1]; if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= 2) { d.points.push(p); force((n) => n + 1); } return; }
    if (d.kind === 'draw-edit') {
      d.moved = Math.max(d.moved, Math.hypot(p[0] - d.from[0], p[1] - d.from[1]));
      const ll = d.moved >= 3 ? screenToLonLat(view, p[0], p[1]) : null;
      if (!ll || d.hit.kind === 'piece') return;
      const i = d.hit.index, cur = d.start[i];
      const next = d.hit.kind === 'anchor' ? moveAnchor(cur, ll[0] - d.ll0[0], ll[1] - d.ll0[1]) : moveHandle(cur, d.hit.which, [ll[0], ll[1]], e.altKey);
      d.now = d.start.map((a, k) => (k === i ? next : a));
      force((n) => n + 1);
      return;
    }
    if (s.tool === 'disaster' && s.disaster.many && !presentation) setCursor(p);
    if (s.tool === 'sculpt' && !presentation && d.kind === 'none') setCursor(p);
    if (d.kind === 'erase' || d.kind === 'feature' || d.kind === 'cut' || d.kind === 'sculpt' || d.kind === 'scatter') {
      const ll = screenToLonLat(view, p[0], p[1]);
      const last = d.points[d.points.length - 1];
      const ls = lonLatToScreen(view, last[0], last[1]);
      if (ll && (!ls || Math.hypot(p[0] - ls[0], p[1] - ls[1]) > 2)) { d.points.push(ll); force((n) => n + 1); if (e.altKey && (d.kind === 'feature' || d.kind === 'cut')) altPins.current.push(ll); }
      return;
    }
    if (d.kind === 'callout-tip') {
      const ll = screenToLonLat(view, p[0], p[1]);
      if (ll) { tipDrag = { id: d.id, at: [ll[0], ll[1]] }; d.moved++; force((n) => n + 1); }
      return;
    }
    if (presentation && d.kind === 'none') {
      const over = !!overlayAt(p) || !!calloutTipAt(p);
      if (over !== overOverlay) setOverOverlay(over);
    }
    if (!presentation && d.kind === 'none') {
      const over = s.compare.on && !side && Math.abs(p[0] - splitX) <= 8;
      if (over !== overSplit) setOverSplit(over);
      if (plan) return;
    }
    if (d.kind === 'pan') {
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      // (D506, present-2) On a shot's preview a slip under four pixels is still a click: the shot is not reframed.
      if (presentation && shot && d.moved === 0 && Math.abs(dx) + Math.abs(dy) < 4) return;
      d.x = e.clientX; d.y = e.clientY; d.moved += Math.abs(dx) + Math.abs(dy);
      const next = panCamera(camera, view, dx, dy);
      if (shot) store.setLive({ presentCamera: next }); else store.setCamera(next);
      return;
    }
    if (d.kind === 'lasso') {
      const last = d.points[d.points.length - 1];
      const lastScreen = lonLatToScreen(view, last[0], last[1]);
      const ll = screenToLonLat(view, p[0], p[1]);
      if (ll && (!lastScreen || Math.hypot(p[0] - lastScreen[0], p[1] - lastScreen[1]) > 2)) { d.points.push(ll); force((n) => n + 1); if (e.altKey) altPins.current.push(ll); }
      return;
    }
    if (d.kind === 'vertex') { d.moved = Math.max(d.moved, Math.hypot(p[0] - d.x, p[1] - d.y)); setCursor(p); return; }
    if (d.kind === 'river-point') {
      d.moved = Math.max(d.moved, Math.hypot(p[0] - d.x, p[1] - d.y));
      const ll = screenToLonLat(view, p[0], p[1]);
      if (ll) { d.path[d.index] = [ll[0], ll[1]]; force((n) => n + 1); }
      return;
    }
    if (d.kind === 'disaster-move') {
      d.moved = Math.max(d.moved, Math.hypot(p[0] - d.x, p[1] - d.y));
      const ll = screenToLonLat(view, p[0], p[1]);
      if (ll && d.moved > 3) { d.at = [ll[0], ll[1]]; force((n) => n + 1); }
      return;
    }
    if (d.kind === 'label-edit') {
      d.moved = Math.max(d.moved, Math.hypot(p[0] - d.x, p[1] - d.y));
      if (d.moved <= 3) return;
      const [ux, uy] = rotatePoint(p[0], p[1], view.cx, view.cy, -view.rotation);
      if (d.mode === 'move') { d.nx = ux - d.ox; d.ny = uy - d.oy; } else d.angle = turnTowards(ux, uy, d.lab.x, d.lab.y, e.shiftKey);
      force((n) => n + 1);
      return;
    }
    if (d.kind === 'stroke-edit') {
      d.moved = Math.max(d.moved, Math.hypot(p[0] - d.x, p[1] - d.y));
      if (d.moved <= 3) return;
      if (d.mode === 'move') {
        const ll = screenToLonLat(view, p[0], p[1]);
        if (ll) { let dLon = ll[0] - d.from[0]; dLon -= Math.round(dLon / 360) * 360; d.path = movedPath(d.base, dLon, ll[1] - d.from[1]); }
      } else {
        const next = scaledStroke(d.base, d.baseKm, Math.hypot(p[0] - d.centre[0], p[1] - d.centre[1]) / d.d0);
        d.path = next.path; d.radiusKm = next.radiusKm;
      }
      force((n) => n + 1);
      return;
    }
    if (store.riverDraft.length && s.tool === 'sculpt' && !presentation) setCursor(p);
    if (d.kind === 'bz') {
      d.moved = Math.max(d.moved, Math.hypot(p[0] - d.from[0], p[1] - d.from[1]));
      if (d.moved < 3) return;
      const ll = screenToLonLat(view, p[0], p[1]);
      if (!ll) return;
      const a = d.start.slice(), cur = a[d.index];
      if (!cur) return;
      const at: [number, number] = [ll[0], ll[1]];
      if (d.mode === 'new') a[d.index] = { ...cur, o: at, i: mirror(cur.p, at) };
      else if (d.mode === 'anchor') a[d.index] = moveAnchor(cur, ll[0] - d.ll0[0], ll[1] - d.ll0[1]);
      else a[d.index] = moveHandle(cur, d.which!, at, e.altKey);
      bzSet(d.target, a, true);
      return;
    }
    if (d.kind === 'none') {
      const bt = bzTarget();
      if (bt) {
        const anchors = bzAnchors(bt), hit = hitTest(anchors, false, bzProject, p);
        const look = !hit ? '' : hit.kind === 'anchor' && hit.index === 0 && anchors.length >= 3 ? 'close' : hit.kind;
        if (look !== bzHover) setBzHover(look);
        if (bt === 'shape' && anchors.length) setCursor(hit ? null : p);
      } else if (bzHover) setBzHover('');
    }
    if (d.kind === 'pen') {
      const pts = store.draft?.points ?? [];
      const last = pts[pts.length - 1];
      const lastScreen = last ? lonLatToScreen(view, last[0], last[1]) : null;
      const ll = screenToLonLat(view, p[0], p[1]);
      if (ll && (!lastScreen || Math.hypot(p[0] - lastScreen[0], p[1] - lastScreen[1]) > 2)) { store.penAdd(ll, false); if (e.altKey) altPins.current.push(ll); }
      return;
    }
    if (s.tool === 'pen' && !presentation) setCursor(p);
    if (polygon.length) setCursor(p);
    if (s.tool === 'vertex' && s.world && !presentation) {
      const ll = screenToLonLat(view, p[0], p[1]);
      const on = bordersNow().vertices;
      const vid = ll ? s.world.arrangement(s.spaceId).nearestVertex(lonLatToVec(ll[0], ll[1]), 8 * radiansPerPixel(view), (id) => !on.has(id)) : null;
      if (vid !== hoverVertex) setHoverVertex(vid);
    }
  }

  function onPointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    drag.current = { kind: 'none' };
    const p = local(e);
    if (plan) {
      if (d.kind === 'plan') { handUp(onPlan(e)); e.currentTarget.style.cursor = cursorNow(); } else if (d.kind === 'press') { const q = onPlan(e); if (Math.hypot(q[0] - d.at[0], q[1] - d.at[1]) < 4) handMenu(e, q); } else if (d.kind === 'pan' && d.menu && d.moved < 4 && planDraws && !(planEdge !== null && p[0] > planEdge)) handMenu(e, p);
      return;
    }
    if (!presentation && !side && flatTakes() && flatUp(view, p)) { force((n) => n + 1); return; }
    // Framing the shot: the view dragged to becomes the shot's camera (still for the whole shot).
    if (presentation && d.kind === 'pan') {
      rightMoved.current = e.button === 2 ? d.moved : 0;
      if (d.moved >= 4) { commitShotCamera(); return; }
      // A click on the preview (D239): the country there at the frame shown chosen, its looks in the Looks panel
      // (the topmost of the shot's layers holding the place); nothing there, nothing chosen.
      const sh = currentShot(), ll = e.button === 0 ? screenToLonLat(view, p[0], p[1]) : null;
      if (sh && ll) {
        const id = shotCountryAt(sh, ll[0], ll[1]);
        store.set({ selection: id ? { kind: 'entity', id } : null, multi: null });
        // (present-26, D528) A country clicked: the Looks and Effects folded under the Shot panel open.
        if (id && store.pageNow() === 'shots') store.setDock(unfoldFor(store.dockNow(), 'looks'));
      }
      return;
    }
    if (d.kind === 'draw-stroke') {
      force((n) => n + 1);
      const made = d.points.length > 1 ? brushPath(d.points, (q) => screenToLonLat(view, q[0], q[1]) as DrawLL | null) : null;
      if (made) store.drawShape(made);
      return;
    }
    if (d.kind === 'draw-edit') {
      force((n) => n + 1);
      let anchors = d.now;
      if (d.moved < 3) {
        if (!(d.alt && d.hit.kind === 'anchor') || d.text) return;
        anchors = d.start.map((a, k) => (k === (d.hit as { index: number }).index ? { p: a.p } : a));
      }
      const next = d.text ? { ...d.text, at: anchors[0].p } : { kind: 'path' as const, anchors, closed: d.closed };
      store.executeLooks((wd) => cmd.updateDrawingShape(wd, d.owner, d.drawingId, d.shape, next));
      return;
    }
    if (d.kind === 'draw-box') {
      force((n) => n + 1);
      const made = boxShape(store.shapeKind, d.from, p, (q) => screenToLonLat(view, q[0], q[1]) as DrawLL | null, e.shiftKey);
      if (made) store.drawShape(made);
      return;
    }
    // While a line is shown adjusted (D148): a click pins a point (or takes a pin away); a drag only moves the map.
    if (d.kind === 'pan' && d.pin) { if (d.moved < 4) togglePin(p); return; }
    if (d.kind === 'erase') { eraseBorders(d.points, view); force((n) => n + 1); return; }
    // The Disasters tool's brush (D233): its stroke scattered with as many as asked, in a new event (or the one recorded).
    if (d.kind === 'scatter') {
      const ds = store.disaster, days = ds.over * ({ hours: 1 / 24, days: 1, months: 30.44, years: 365.25 } as const)[ds.overUnit];
      let made: string[] = [];
      const ev = store.execute((wd) => placedSources(cmd.addDisasterScatter(wd, { spaceId: store.spaceId, disaster: ds.id, least: ds.least, most: ds.most, windDeg: ds.windDeg, path: d.points.map((q) => [q[0], q[1]] as [number, number]), widthKm: ds.brushKm, count: ds.count, spreadDays: days, t: store.time, eventId: store.recordEventId, seed: 1 + Math.floor(Math.random() * 9973), look: disasterLook({ ...ds, many: true }) }), (ids) => { made = ids; }));
      // ((D13002) Nuclear strikes brushed with a look are one thing: it is chosen, its row of looks at hand.)
      const setId = ev ? [...disasterThings(store.world!).values()].find((th) => th.set && th.parts.some((q) => made.includes(q.featureId)))?.id : undefined;
      if (ev) store.set({ selection: setId ? { kind: 'disaster', id: setId } : { kind: 'event', id: ev }, lastDisaster: made });
      force((n) => n + 1);
      return;
    }
    // A path of curves (D232): a click on its first anchor closes it, and the shape or border is finished.
    if (d.kind === 'bz') {
      if (d.closeOnUp && d.moved < 3) { if (d.target === 'shape') { if (store.tool === 'draw-pen') finishDrawPath(true); else finishPolygon(); } else finishDraft(); }
      force((n) => n + 1);
      return;
    }
    // Several countries chosen (D189): those the box touches (a click with Shift: the country there).
    if (d.kind === 'selbox') {
      // (D7005) With a city, a person, an area, a line or a point chosen: those of its kind in the box.
      if (boxInHand(view, [d.x, d.y, p[0], p[1]], () => (d.moved >= 4 ? ownersInRect(mapAt(), [d.x, d.y, p[0], p[1]]) : [ownerAtScreen(mapAt(), d.x, d.y)]).filter((x): x is string => !!x && isCountry(x)))) { force((n) => n + 1); return; }
      if (boxPress(view, [d.x, d.y, p[0], p[1]])) { force((n) => n + 1); return; }
      const found = d.moved >= 4 ? ownersInRect(mapAt(), [d.x, d.y, p[0], p[1]]) : [ownerAtScreen(mapAt(), d.x, d.y)].filter((x): x is string => !!x);
      chooseCountries(found.filter(isCountry));
      force((n) => n + 1);
      return;
    }
    if (d.kind === 'selpaint') { setCursor(null); return; }
    if (d.kind === 'sculpt') { sculptStroke(d.points, d.alt); force((n) => n + 1); return; }
    if (d.kind === 'river-point') { if (d.moved > 3) store.execute((wd) => cmd.updateTerrainStamp(wd, store.spaceId, d.id, { path: d.path })); force((n) => n + 1); return; }
    if (d.kind === 'disaster-move') { if (d.moved > 3) store.execute((wd) => cmd.moveDisaster(wd, d.id, d.at)); force((n) => n + 1); return; }
    if (d.kind === 'label-edit') {
      if (d.moved > 3) {
        const id = d.lab.entityId, own = cmd.entityStyle((store.lookWorld ?? store.world!).get('entity', id)).label ?? {};
        const [sx, sy] = rotatePoint(d.nx, d.ny, view.cx, view.cy, view.rotation);
        const ll = d.mode === 'move' ? screenToLonLat(view, sx, sy) : null;
        if (d.mode === 'move' && ll) store.executeLooks((wd) => cmd.setEntityStyle(wd, id, { label: { ...own, at: [Math.round(ll[0] * 1e4) / 1e4, Math.round(ll[1] * 1e4) / 1e4] } }));
        else if (d.mode === 'turn') store.executeLooks((wd) => cmd.setEntityStyle(wd, id, { label: { ...own, angle: d.angle || undefined } }));
      }
      force((n) => n + 1);
      return;
    }
    if (d.kind === 'stroke-edit') {
      if (d.moved > 3) store.execute((wd) => cmd.updateTerrainStamp(wd, store.spaceId, d.id, d.mode === 'move' ? { path: d.path } : { path: d.path, radiusKm: Math.round(d.radiusKm * 10) / 10 }));
      force((n) => n + 1);
      return;
    }
    // A character dropped: it is there from the date being viewed (a click just selects it).
    if (d.kind === 'character') {
      setCursor(null);
      const ll = Math.max(d.moved, Math.hypot(p[0] - d.from[0], p[1] - d.from[1])) > 4 ? screenToLonLat(view, p[0], p[1]) : null;
      if (ll) store.execute((wd) => cmd.placeCharacter(wd, { spaceId: store.spaceId, entity: d.entity, lon: ll[0], lat: ll[1], mode: placementMode() }));
      // (D7008) Pressed, not moved, on the Looks page: what is marked there opens, its name or its dot.
      else if (pressesNow() && !flatTakes()) { const under = thingsUnder(view, d.from); if (!pressInHand(under)) pressUnder(under); return; }
      store.set({ selection: { kind: 'entity', id: d.entity } });
      return;
    }
    // A text or the events box dropped where it was dragged (one undo step).
    if (d.kind === 'overlay') {
      const o = store.presentOverlay, sh = currentShot(), id = store.shotId;
      store.set({ presentOverlay: null });
      if (o && sh && id && (Math.abs(o.dx) > 1e-4 || Math.abs(o.dy) > 1e-4)) store.execute((w) => cmd.updateSequence(w, id, { settings: moveOverlay(sh, o.id, o.dx, o.dy, o.from) }));
      // (present-36, D527) Clicked, not moved: its settings brought forward in the Shot panel.
      else if (store.pageNow() === 'shots') store.set({ shotFocus: { id: d.id, n: (store.shotFocus?.n ?? 0) + 1 } });
      return;
    }
    // (present-35) A callout's tip let go: the place it points at kept (one undo step).
    if (d.kind === 'callout-tip') {
      const t = tipDrag, sh = currentShot(), id = store.shotId;
      tipDrag = null;
      if (t && sh && id && d.moved > 0) store.execute((w) => cmd.updateSequence(w, id, { settings: withAnchor(sh, t.id, t.at) }));
      force((n) => n + 1);
      return;
    }
    // A right-click (without dragging) deselects everything.
    // (D504: on a country its menu opens instead, from the canvas's right-click.)
    // (D537) In History the right-click's menu chooses what is under the pointer: nothing let go here.
    if (d.kind === 'pan' && d.moved < 4 && !presentation && e.button === 2) { if (store.pageNow() !== 'history' && !countryAt(d.startX, d.startY)) store.set({ selection: null }); return; }
    // (D13001) Ctrl-click on a nuclear strike: added to those chosen together, or taken out of them.
    if (d.kind === 'pan' && d.moved < 4 && !presentation && e.button === 0 && s.tool === 'select' && (e.ctrlKey || e.metaKey) && ctrlClickStrike(screenToLonLat(view, d.startX, d.startY), 10 * radiansPerPixel(view))) return;
    // (D13009) On a condition placed by itself, where one is chosen already.
    if (d.kind === 'pan' && d.moved < 4 && !presentation && e.button === 0 && s.tool === 'select' && (e.ctrlKey || e.metaKey) && pressCondition(screenToLonLat(view, d.startX, d.startY), 10 * radiansPerPixel(view), e)) return;
    // (D7005) A city, a person, an area, a line or a point likewise, where one is chosen already.
    if (d.kind === 'pan' && d.moved < 4 && !presentation && !lookOnly && e.button === 0 && s.tool === 'select' && (e.ctrlKey || e.metaKey) && ctrlPress(view, [d.startX, d.startY])) return;
    // Ctrl-click (D189): the country there added to those chosen, or taken out of them.
    if (d.kind === 'pan' && d.moved < 4 && !presentation && e.button === 0 && s.tool === 'select' && (e.ctrlKey || e.metaKey) && s.layerId) {
      const who = ownerAtScreen(mapAt(), d.startX, d.startY);
      if (!who || !isCountry(who)) return;
      // (A place clicked before, inside a country: that country is the first of those chosen.)
      const sel = store.selection;
      if (sel?.kind === 'point' && !store.multi) {
        const first = store.ownerSeen(sel.lon, sel.lat);
        if (first && first !== who && isCountry(first)) store.set({ selection: { kind: 'entity', id: first } });
      }
      store.pick('entity', who, { ctrlKey: true }, []);
      return;
    }
    // (D518, shell-3) The Timeline's small map: a click leaves what is chosen alone (the event in Properties); a country
    // clicked has its events lit on the timeline, the sea none. Choosing stays on the History and Map Studio maps.
    if (d.kind === 'pan' && d.moved < 4 && lookOnly && e.button === 0) {
      const who = store.layerId ? ownerAtScreen(mapAt(), d.startX, d.startY) : null;
      store.set({ timelineLit: who && who !== store.timelineLit ? who : null });
      return;
    }
    if (d.kind === 'pan' && d.moved < 4 && !presentation && e.button === 0) {
      // (D7001) On the Looks page: the thing pressed itself, a border too, opened in the panel.
      if (pressesNow() && !flatTakes() && pressInHand(thingsUnder(view, [d.startX, d.startY]))) return;
      if (pressesNow() && !flatTakes()) { pressUnder(thingsUnder(view, [d.startX, d.startY], riverAt(d.startX, d.startY)), e.altKey); return; }
      // An area, line or point under the pointer is chosen (the topmost drawn).
      const [ux, uy] = rotatePoint(d.startX, d.startY, view.cx, view.cy, -view.rotation);
      const hitFeature = s.tool === 'select' ? store.renderer.featureAt(ux, uy) : null;
      if (hitFeature) { store.set({ selection: { kind: 'feature', id: hitFeature } }); return; }
      // (D381) A thing of a flat map under the pointer.
      const hitFlat = s.tool === 'select' && flatTakes() ? flatThingAt(view, [d.startX, d.startY]) : null;
      // (A click without Shift lets go of many chosen together, D396.)
      if (store.flatMany.length) store.set({ flatMany: [] });
      if (hitFlat) { store.set({ selection: { kind: 'flat', id: hitFlat }, multi: null }); return; }
      // (A river drawn on the map, D220: its water under the pointer, a few pixels either side.)
      const hitRiver = s.tool === 'select' ? riverAt(d.startX, d.startY) : null;
      if (hitRiver) { store.set({ selection: { kind: 'river', id: hitRiver, spaceId: store.spaceId } }); return; }
      // (D9005) A border that is moving, or that a change made on the day shown: its box opens at the pointer. A click
      // anywhere else does what it did.
      if (!lookOnly && !side && clickBorder(view, [d.startX, d.startY], e)) return;
      // (citybuild-16) Empty ground of a flat or city map in Map Studio: what was chosen is let go, and Properties shows
      // the map's own settings (not the Earth's place card, in degrees; History still shows who holds a place).
      if (s.tool === 'select' && flatTakes()) { store.set({ selection: null, multi: null }); return; }
      // (A disaster, D363: one whose conditions are seen under the pointer at the date viewed, or whose place is.)
      if (s.tool === 'select' && store.pageNow() !== 'looks') {
        const at = screenToLonLat(view, d.startX, d.startY), sp = store.world!.get('map_space', store.spaceId), R = (sp?.kind === 'plane' ? radiusOf(sp) : sp?.radius_m ?? 6371008.8) / 1000;
        const hit = at ? disasterAt(store.world!, store.spaceId, store.time, at[0], at[1], 10 * radiansPerPixel(view) * R, R, compare) : null;
        // (D13009) Alt+click on one of many brushed at once: taken out of them, a thing of its own.
        if (hit && e.altKey && takeOneOut(hit, at, 10 * radiansPerPixel(view) * R)) return;
        if (hit) { store.set({ selection: { kind: 'disaster', id: hit }, multi: null }); return; }
        // (D13009) A condition placed by itself, seen under the pointer.
        if (pressCondition(at, 10 * radiansPerPixel(view), {})) return;
      }
      // (D565, mapstudio-56) A stroke of the sculpting brush on Map Studio's map (a mountain range, an island): near its
      // line, or inside an outline. (A disaster's crater moves with its disaster, and is left to it.)
      if (s.tool === 'select' && store.pageNow() === 'map') {
        const space = store.world!.get('map_space', store.spaceId);
        const all = space && terrainSourceOf(space) ? stampsAt(sculptOf(space), store.time) : [];
        if (all.length) {
          const craters = new Set([...disasterThings(store.world!).values()].map((t) => t.crater).filter((c): c is string => !!c));
          const hitStroke = strokeAtScreen(all, (ll) => lonLatToScreen(view, ll[0], ll[1]) as Pt | null, [d.startX, d.startY], pxPerKm(view), craters);
          if (hitStroke) { store.set({ selection: { kind: 'stroke', id: hitStroke, spaceId: store.spaceId }, multi: null }); return; }
        }
      }
      // In the Looks studio (D251): a drawing of the country designed, under the pointer, chosen; else the country
      // holding the place designed (the sea: nothing).
      if (store.pageNow() === 'looks' && s.tool === 'select') {
        const sel = store.selection, w = store.lookWorld ?? store.world!;
        const proj = (ll: DrawPt) => lonLatToScreen(view, ll[0], ll[1]) as DrawPt | null;
        const own = sel?.kind === 'entity' || sel?.kind === 'layer' ? cmd.drawingsOfOwner(w, sel.id) : [];
        const hit = own.length ? drawingAt(own, proj, [d.startX, d.startY], view.unit) : null;
        if (hit) { store.set({ drawingId: hit.id }); return; }
        // (D567, looks-93) A drawing over the whole map, on a layer shown: chosen with its layer.
        for (const id of w.all('layer').filter((l) => l.space_id === store.spaceId && l.visible).sort((a, b) => b.sort_order - a.sort_order).map((l) => l.id)) {
          if (sel?.kind === 'layer' && sel.id === id) continue;
          const list = cmd.drawingsOfOwner(w, id);
          const h = list.length ? drawingAt(list, proj, [d.startX, d.startY], view.unit) : null;
          if (h) { store.set({ selection: { kind: 'layer', id }, multi: null, drawingId: h.id }); return; }
        }
        const at = screenToLonLat(view, d.startX, d.startY);
        const owner = at ? store.ownerSeen(at[0], at[1]) : null;
        store.set({ selection: owner ? { kind: 'entity', id: owner } : null });
        return;
      }
      const ll = screenToLonLat(view, d.startX, d.startY);
      if (ll) store.set({ selection: { kind: 'point', lon: ll[0], lat: ll[1] } });
      return;
    }
    if (d.kind === 'pen') {
      // (The piece just drawn is shown adjusted by the smart brush, D148: used, kept as drawn, or taken back; the
      // draft is saved; carry on whenever you like.)
      const dr = store.draft;
      if (dr && dr.pieces.length && store.smart.on) {
        const piece = dr.points.slice(dr.pieces[dr.pieces.length - 1]);
        if (piece.length >= 2) {
          startAdjust('pen', [{ stroke: piece, closed: false }], (lines, choice) => {
            if (choice === 'adjusted' && lines) store.penReplaceLastPiece(lines[0]);
            else if (choice === 'cancel') store.penUndoPiece();
          });
          return;
        }
      }
      altPins.current = [];
      return;
    }
    if (d.kind === 'pickbox') {
      force((n) => n + 1);
      const ix = regionIndex(store.regionLevel);
      if (!ix) return;
      const picks = new Set(store.regionPicks);
      if (d.moved < 4) {
        // A click: the region under it is chosen, or left out again.
        const ll = screenToLonLat(view, d.x, d.y);
        const r = ll ? ix.at(ll[0], ll[1]) : null;
        if (r === null) return;
        if (picks.has(r)) picks.delete(r); else picks.add(r);
      } else {
        // A box: every region whose middle is inside it.
        const x0 = Math.min(d.x, d.cx), x1 = Math.max(d.x, d.cx), y0 = Math.min(d.y, d.cy), y1 = Math.max(d.y, d.cy);
        ix.anchors.forEach((a, i) => { const q = lonLatToScreen(view, a[0], a[1]); if (q && q[0] >= x0 && q[0] <= x1 && q[1] >= y0 && q[1] <= y1) picks.add(i); });
      }
      store.set({ regionPicks: [...picks] });
      return;
    }
    if (d.kind === 'cut') {
      force((n) => n + 1);
      // A click with a line waiting: the part clicked changes hands (the question follows).
      if (d.moved < 4) {
        const line = store.splitLine;
        if (!line) { store.toast('Drag a line right across the country first.'); return; }
        if (!store.layerId) { store.toast('This map has no layer for countries.', 'refusal'); return; }
        store.set({ pending: { kind: 'split', spaceId: store.spaceId, layerId: store.layerId, line, pick: d.points[0], snap: snapRadians() } });
        return;
      }
      // A line: cleaned up at the current zoom, as a feature line is; it waits for the click.
      const screen = d.points.map((q) => lonLatToScreen(view, q[0], q[1])).filter((q): q is Pt => !!q);
      const clean = simplify(smooth(dedupe(screen, 1), Math.min(2, store.stroke.smoothness), false), 0.6);
      const line = clean.map((q) => screenToLonLat(view, q[0], q[1])).filter((q): q is [number, number] => !!q);
      if (line.length < 2) return;
      startAdjust('split', [{ stroke: line, closed: false }], (lines) => { if (lines?.[0]?.length) store.set({ splitLine: lines[0] }); });
      return;
    }
    if (d.kind === 'feature') {
      // Cleaned up at the current zoom (as the brush is): an area as one or more rings, a line as one line.
      const layer = store.world!.get('layer', store.featureLayerId);
      const screen = d.points.map((q) => lonLatToScreen(view, q[0], q[1])).filter((q): q is Pt => !!q);
      force((n) => n + 1);
      if (!layer || screen.length < 2) return;
      const back = (pts: Pt[]) => pts.map((q) => screenToLonLat(view, q[0], q[1])).filter((q): q is [number, number] => !!q);
      if (layer.kind === 'area') {
        if (screen.length < 4) return;
        const loops = processLasso(screen, store.stroke);
        const parts = loops.map(back).filter((r) => r.length >= 3);
        if (!parts.length) { store.toast('Too small: zoom in or draw larger.', 'refusal'); return; }
        startAdjust('feature', parts.map((r) => ({ stroke: r, closed: true })), (lines) => { if (lines) finishFeatureDrawing(layer.id, lines.filter((r) => r.length >= 3)); });
      } else {
        const line = simplify(smooth(dedupe(screen, 1), Math.min(2, store.stroke.smoothness), false), 0.6);
        if (line.length < 2 || Math.hypot(line[line.length - 1][0] - line[0][0], line[line.length - 1][1] - line[0][1]) < 3) return;
        startAdjust('feature', [{ stroke: back(line), closed: false }], (lines) => { if (lines) finishFeatureDrawing(layer.id, lines); });
      }
      return;
    }
    if (d.kind === 'lasso') {
      // Cleaned up at the current zoom, so smoothing and detail match what is on screen now.
      const screen = d.points.map((q) => lonLatToScreen(view, q[0], q[1])).filter((q): q is Pt => !!q);
      if (screen.length < 4) { force((n) => n + 1); return; }
      const loops = processLasso(screen, store.stroke);
      if (!store.smart.on) { altPins.current = []; finishShape(loops, screen[0]); force((n) => n + 1); return; }
      const origin = d.points[0];
      const back = (r: Pt[]) => r.map((q) => screenToLonLat(view, q[0], q[1])).filter((q): q is [number, number] => !!q);
      // (dialogs-43) When the question of what it means will be asked, the adjusted line and the question are one
      // step: the question opens at once (with the line as drawn), the line is tuned beside it, Apply uses either.
      if (!store.recordEventId && !keptAnswer('paint')) {
        startAdjust('lasso', loops.map((l) => ({ stroke: back(l), closed: true })), () => {});
        if (store.adjust) { finishShape(loops, screen[0], true); force((n) => n + 1); return; }
      }
      startAdjust('lasso', loops.map((l) => ({ stroke: back(l), closed: true })), (lines) => {
        if (!lines) return;
        const now = act.current;
        const rings = lines.map((l) => l.map((q) => lonLatToScreen(now.view, q[0], q[1])).filter((q): q is Pt => !!q));
        now.finishShape(rings, lonLatToScreen(now.view, origin[0], origin[1]) ?? rings[0][0]);
      });
      force((n) => n + 1);
      return;
    }
    if (d.kind === 'vertex') {
      setCursor(null);
      if (Math.max(d.moved, Math.hypot(p[0] - d.x, p[1] - d.y)) < 3) { setHoverVertex(d.vid); return; }
      const ll = screenToLonLat(view, p[0], p[1]);
      if (!ll) { store.toast('That is outside the map.', 'refusal'); return; }
      const to = lonLatToVec(ll[0], ll[1]);
      // (A move for all time that would cross a border is refused; a move from a date may still do.)
      const check = store.world!.arrangement(store.spaceId).canMoveVertex(d.vid, to, snapRadians());
      const pend = { kind: 'vertex' as const, spaceId: store.spaceId, vertexId: d.vid, to, layerId: store.layerId, blocked: check.ok ? null : check.reason };
      // (dialogs-7, D552) Asked once per tool; while recording, from the date viewed without asking.
      if (vertexAnswered(pend)) return;
      store.set({ pending: pend });
    }
  }

  /** Close the current border-pen draft into an area and ask what it means (as for the brush). */
  function finishDraft() {
    const d = store.draft;
    if (!d) return;
    const ring = ringFromMapPoints(d.points);
    if (!ring) { store.toast('Draw at least three points before finishing the border.', 'refusal'); return; }
    const layerId = store.layerId;
    if (!layerId) { store.toast('This map has no layer for countries.', 'refusal'); return; }
    if (d.spaceId !== store.spaceId) { store.toast('This draft belongs to another map.', 'refusal'); return; }
    const c = geoCentroid({ type: 'Polygon', coordinates: [[...d.points, d.points[0]]] }) as [number, number];
    store.set({ pending: { kind: 'paint', spaceId: store.spaceId, layerId, rings: [ring], value: d.owner, sample: Number.isFinite(c[0]) ? c : null, origin: d.points[0], snap: snapRadians(), draftId: d.id } });
  }
  store.finishDraft = finishDraft;

  /** The river drawn on the map under a point of the screen (D220), if any: within 6 pixels of its water. */
  function riverAt(x: number, y: number): string | null {
    let best = 6, found: string | null = null;
    const near = (line: Array<[number, number]>, id: string) => {
      let prev: Pt | null = null;
      for (const [lon, lat] of line) {
        const q = lonLatToScreen(view, lon, lat);
        if (q && prev) {
          const dx = q[0] - prev[0], dy = q[1] - prev[1], l2 = dx * dx + dy * dy;
          const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - prev[0]) * dx + (y - prev[1]) * dy) / l2)) : 0;
          const dd = Math.hypot(x - prev[0] - t * dx, y - prev[1] - t * dy);
          if (dd < best) { best = dd; found = id; }
        }
        prev = q;
      }
    };
    for (const r of riversDrawn.current) { near(r.course, r.id); for (const b of r.branches) near(b.line, r.id); }
    return found;
  }

  /** Makes the river being drawn with the pen (D220) through its points (a point clicked twice counted once). */
  function finishRiver() {
    const pts = store.riverDraft.filter((q, i, a) => {
      if (!i) return true;
      const qa = lonLatToScreen(view, a[i - 1][0], a[i - 1][1]), qb = lonLatToScreen(view, q[0], q[1]);
      return !qa || !qb || Math.hypot(qa[0] - qb[0], qa[1] - qb[1]) > 3;
    });
    store.set({ riverDraft: [] });
    setCursor(null);
    addRiver(pts, 'pen');
  }
  store.finishRiver = finishRiver;

  /**
   * The pen's path finished (D252): closed by a click on its first point, or left open (Enter, a double-click), its
   * repeated points dropped (a double-click's second press), into the design of the country chosen.
   */
  function finishDrawPath(closed: boolean) {
    const anchors = withoutRepeats(shape.current, (ll) => lonLatToScreen(view, ll[0], ll[1]) as DrawPt | null);
    shape.current = []; shapeShown = [];
    setCursor(null);
    setBzHover('');
    force((n) => n + 1);
    if (anchors.length < 2) return;
    store.drawShape({ kind: 'path', anchors, closed: closed && anchors.length >= 3 });
  }

  function finishPolygon() {
    if (store.tool === 'feature') {
      const layer = store.world!.get('layer', store.featureLayerId);
      const need = layer?.kind === 'area' ? 3 : 2;
      const pts = dedupe(polygon.map((q) => lonLatToScreen(view, q[0], q[1])).filter((q): q is Pt => !!q), 1);
      setPolygon([]);
      setCursor(null);
      if (!layer || pts.length < need) return;
      finishFeatureDrawing(layer.id, [pts.map((q) => screenToLonLat(view, q[0], q[1])).filter((q): q is [number, number] => !!q)]);
      return;
    }
    // (The path of curves, D232, closed and laid out as points; points that fall together are dropped.)
    const pts = dedupe(flatten(shape.current, true).map((q) => lonLatToScreen(view, q[0], q[1])).filter((q): q is Pt => !!q), 1);
    shape.current = []; shapeShown = [];
    setCursor(null);
    setBzHover('');
    if (pts.length < 3) { force((n) => n + 1); return; }
    const loops = splitLoops(pts).map(orientInteriorLeft).map((r) => densify(r, 6, true));
    finishShape(loops, pts[0]);
  }

  function onWheel(e: WheelEvent) {
    e.preventDefault();
    if (plan && (shot || drag.current.kind === 'plan')) return;
    const p = local(e);
    const [dx, dy] = wheelPixels(e);
    // (D504, input-7) "I use a touchpad": a two-finger swipe moves the map; only a pinch zooms.
    if (touchpadOn() && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const moved = panCamera(camera, view, -dx, -dy);
      if (shot) { store.setLive({ presentCamera: moved }); clearTimeout(wheelTimer.current); wheelTimer.current = window.setTimeout(commitShotCamera, 350); } else store.setCamera(moved);
      return;
    }
    // (Worked out on the map as it is shown; the meridian held meanwhile is the view's, not the camera's.)
    const { meridian: _held, ...next } = zoomCameraAt(viewCamera, fw, fh, p[0] - around.left, p[1] - around.top, -dy / 400);
    if (shot) {
      store.setLive({ presentCamera: next });
      // Stored once the wheel has been still for a moment (one undo step per zoom gesture).
      clearTimeout(wheelTimer.current);
      wheelTimer.current = window.setTimeout(commitShotCamera, 350);
    } else store.setCamera(next);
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
      const tag = (e.target as HTMLElement)?.tagName;
      if (!presentation && tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'TEXTAREA' && brushKey(e)) { e.preventDefault(); e.stopImmediatePropagation(); force((n) => n + 1); return; }
      if (!presentation && flatKey(e)) { e.preventDefault(); e.stopImmediatePropagation(); force((n) => n + 1); return; }
      // (A line shown adjusted by the smart brush: Enter uses it, Esc drops the drawing.)
      if (store.adjust && !(store.pending?.kind === 'paint' && store.pending.smart) && (e.key === 'Enter' || e.key === 'Escape')) {
        if (tag === 'TEXTAREA') return;
        e.preventDefault();
        store.adjustFinish(e.key === 'Enter' ? (store.adjust.result ? 'adjusted' : 'drawn') : 'cancel');
        return;
      }
      // (A key typed into a box, or the own key of the control in hand: not the map's. keys.ts, D497.)
      if (controlsKey(e)) return;
      if (e.key === 'Escape') {
        // (Something half-drawn given up uses the key, D497: Escape backs out one step a press, and only a press that
        // gives nothing up here lets go of what is chosen, then puts Select in hand, App.tsx.)
        const busy = polygon.length > 0 || shape.current.length > 0 || drag.current.kind !== 'none' || (!!store.splitLine && !store.pending) || (store.tool === 'regions' && store.regionPicks.length > 0) || !!store.pickOrigin || !!store.pickCallout || (store.riverDraft.length > 0 && store.tool === 'sculpt');
        if (busy) e.preventDefault();
        setPolygon([]); shape.current = []; shapeShown = []; setCursor(null); drag.current = { kind: 'none' }; if (store.splitLine && !store.pending) store.set({ splitLine: null }); if (store.tool === 'regions' && !store.dialog && store.regionPicks.length) store.set({ regionPicks: [] }); if (store.pickOrigin) store.set({ pickOrigin: null }); if (store.pickCallout) store.set({ pickCallout: null }); force((n) => n + 1);
      }
      if (e.key === 'Enter' && store.tool === 'regions' && !store.dialog && store.regionPicks.length) store.set({ dialog: 'give-regions' });
      if (e.key === 'Enter' && (polygon.length || (store.tool === 'polygon' && shape.current.length))) finishPolygon();
      if (e.key === 'Enter' && store.tool === 'draw-pen' && shape.current.length && !presentation) finishDrawPath(false);
      // The precise shape (D232): Backspace takes back its last point.
      if (e.key === 'Backspace' && (store.tool === 'polygon' || store.tool === 'draw-pen') && shape.current.length && !presentation) { e.preventDefault(); shape.current = shape.current.slice(0, -1); shapeShown = shape.current; force((n) => n + 1); }
      // The river pen (D220).
      if (store.riverDraft.length && store.tool === 'sculpt') {
        if (e.key === 'Enter' && store.riverDraft.length >= 2) { e.preventDefault(); finishRiver(); return; }
        if (e.key === 'Escape') { store.set({ riverDraft: [] }); return; }
        if (e.key === 'Backspace') { e.preventDefault(); store.set({ riverDraft: store.riverDraft.slice(0, -1) }); return; }
      }
      // The river chosen (D220): Delete takes it away (one step, which can be undone). (Backspace too, with Select: with
      // a drawing tool in hand it only takes back points, D497, so one press too many deletes nothing.)
      if ((e.key === 'Delete' || (e.key === 'Backspace' && store.tool === 'select')) && !presentation && store.selection?.kind === 'river' && (store.tool === 'select' || store.tool === 'sculpt')) {
        const r = chosenRiver();
        if (r) { e.preventDefault(); store.execute((wd) => cmd.removeTerrainStamp(wd, store.spaceId, r.id)); store.set({ selection: null }); return; }
      }
      // (D565) The stroke of the sculpting brush chosen: Delete takes it away (one step, which can be undone).
      if ((e.key === 'Delete' || (e.key === 'Backspace' && store.tool === 'select')) && !presentation && store.selection?.kind === 'stroke' && store.tool === 'select') {
        const st = chosenStroke();
        if (st) { e.preventDefault(); store.execute((wd) => cmd.removeTerrainStamp(wd, store.spaceId, st.id)); store.set({ selection: null }); return; }
      }
      // The disaster chosen (D363): Delete takes it away (one step, which can be undone).
      if ((e.key === 'Delete' || (e.key === 'Backspace' && store.tool === 'select')) && !presentation && store.selection?.kind === 'disaster' && (store.tool === 'select' || store.tool === 'disaster')) {
        const id = store.selection.id;
        if (disasterThings(store.world!).get(id)) { e.preventDefault(); store.execute((wd) => cmd.removeDisaster(wd, id)); store.set({ selection: null }); return; }
      }
      if (e.key === 'Enter' && store.tool === 'pen' && !store.pending) finishDraft();
      if ((e.key === 'Backspace' || (e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey))) && store.tool === 'pen' && store.draft?.pieces.length) {
        e.preventDefault(); e.stopImmediatePropagation(); store.penUndoPiece();
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && store.tool === 'vertex' && hoverVertex !== null && !presentation) {
        const vid = hoverVertex;
        setHoverVertex(null);
        store.execute((w, en) => cmd.removeBorderVertex(w, { spaceId: store.spaceId, vertexId: vid, guard: store.layerId ? { engine: en, layerId: store.layerId, t: store.time } : undefined }));
      }
    };
    window.addEventListener('keydown', key);
    // (D498) Undo takes back the last point of the precise shape being drawn, as Backspace does (the map worked on only).
    const back = presentation || lookOnly || side ? null : (doIt: boolean) => {
      if (!(store.tool === 'polygon' || store.tool === 'draw-pen') || !shape.current.length) return false;
      if (doIt) { shape.current = shape.current.slice(0, -1); shapeShown = shape.current; force((n) => n + 1); }
      return true;
    };
    if (back) store.drawingBack = back;
    return () => { window.removeEventListener('keydown', key); if (back && store.drawingBack === back) store.drawingBack = null; };
  });

  function onDoubleClick(e: React.MouseEvent<HTMLCanvasElement>) {
    if (plan) return;
    // (D518, timeline-35) The Timeline's small map: History at this date, centred where the double-click was.
    if (lookOnly && !presentation) {
      const p = local(e), ll = screenToLonLat(view, p[0], p[1]);
      if (ll) store.setCamera({ ...store.camera, lon: ll[0], lat: ll[1] });
      store.openInHistory();
      return;
    }
    // (present-37, D527) A text on the preview double-clicked: typed in there.
    if (presentation && shot && s.pageNow() === 'shots') {
      const hit = overlayAt(local(e)), o = hit ? shot.overlays.find((x) => x.id === hit.id) : null;
      if (hit && o && (o.box || o.id === 'title')) store.set({ shotTyping: { id: o.id, x: frame.x + hit.x, y: frame.y + hit.y, w: hit.w, h: hit.h } });
      return;
    }
    if (presentation || lookOnly) return;
    if (!side && flatTakes() && flatDouble()) { force((n) => n + 1); return; }
    if (s.tool === 'sculpt' && store.riverDraft.length >= 2) { finishRiver(); return; }
    // A river chosen (D220): a double-click on the line between two of its points puts a point there (with Select).
    const river = s.tool === 'select' ? chosenRiver() : null;
    if (river) {
      const p = local(e), ll = screenToLonLat(view, p[0], p[1]);
      const scr = river.path.map(([lon, lat]) => lonLatToScreen(view, lon, lat));
      let best = 8, at = -1;
      for (let i = 0; i + 1 < scr.length; i++) {
        const a = scr[i], b = scr[i + 1];
        if (!a || !b) continue;
        const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
        const t = l2 > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
        const dd = Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
        if (dd < best && t > 0.02 && t < 0.98) { best = dd; at = i; }
      }
      if (at >= 0 && ll) { store.execute((wd) => cmd.updateTerrainStamp(wd, store.spaceId, river.id, { path: [...river.path.slice(0, at + 1), [ll[0], ll[1]], ...river.path.slice(at + 1)] })); return; }
    }
    if (s.tool === 'draw-pen' && shape.current.length) { finishDrawPath(false); return; }
    // A text of the drawing chosen, double-clicked with Select in the Looks studio (D253): its words written again.
    if (s.tool === 'select' && s.pageNow() === 'looks') {
      const dn = drawingNow(), p = local(e);
      const k = dn ? dn.drawing.shapes.findIndex((sh) => sh.kind === 'text' && hitsShape(sh, bzProject, p, true, 0, 4, view.unit)) : -1;
      const t = k >= 0 ? dn!.drawing.shapes[k] : null;
      if (dn && t?.kind === 'text') {
        void store.askText('Text', 'Its words', t.text, 'Write').then((words) => { if (words && words !== t.text) store.executeLooks((wd) => cmd.updateDrawingShape(wd, dn.owner, dn.drawing.id, k, { ...t, text: words })); });
        return;
      }
    }
    if (s.tool === 'polygon' || (s.tool === 'feature' && polygon.length)) { finishPolygon(); return; }
    // (D618, views-39) A city, country or area with a map of its own double-clicked with Select: that map opened.
    if (s.tool === 'select' && !side && placesCanHaveMaps(s.world?.get('map_space', s.spaceId))) {
      const place = placeAt(view, local(e)), maps = place ? ownMapsHere(place.thing) : [];
      if (maps.length && openOwnMap(maps, e)) return;
    }
    // (D502, input-25) A country, city or person double-clicked with Select: its name ready for typing in Properties,
    // as a double-click does on the star map and in the timeline's list.
    if (s.tool === 'select' && store.selection?.kind === 'point' && store.layerId && store.engine) {
      // (A country's land: the country holding it then.)
      const sel = store.selection, owner = store.ownerSeen(sel.lon, sel.lat);
      if (owner && store.world?.get('entity', owner)) store.set({ selection: { kind: 'entity', id: owner } });
    }
    if (s.tool === 'select' && store.selection?.kind === 'entity') { store.openPanel('properties'); store.set({ focusName: store.focusName + 1 }); return; }
    if (s.tool === 'vertex' && s.world) {
      const p = local(e);
      const ll = screenToLonLat(view, p[0], p[1]);
      if (!ll) return;
      const at = lonLatToVec(ll[0], ll[1]);
      const on = bordersNow().segments;
      const seg = s.world.arrangement(s.spaceId).nearestSegment(at, 8 * radiansPerPixel(view), (id) => !on.has(id));
      if (seg) store.execute((w) => cmd.insertBorderVertex(w, { spaceId: store.spaceId, segmentId: seg.s.id, at }));
    }
  }

  // (input-31, D497: a closed hand while the map is being moved, with any tool: the drag moves the map and draws nothing.)
  // (D506, present-3) Choosing a callout's place: a crosshair, and a note on the preview itself (Esc gives it up).
  const callout = presentation && !!s.pickCallout;
  const cursorStyle = plan ? (drag.current.kind === 'swipe' || (overSplit && s.compare.on && !presentation) ? 'ew-resize' : drag.current.kind === 'pan' ? 'grabbing' : planDraws ? cursorNow() : 'grab') : callout ? 'crosshair' : drag.current.kind === 'pan' ? 'grabbing' : drag.current.kind === 'swipe' || (overSplit && s.compare.on && !presentation) ? 'ew-resize' : presentation || lookOnly ? (drag.current.kind === 'overlay' || overOverlay ? 'move' : 'grab') : s.tool === 'select' ? 'grab' : s.tool === 'vertex' ? (hoverVertex !== null ? 'move' : 'default') : bzHover === 'piece' ? 'copy' : bzHover === 'close' ? 'pointer' : bzHover ? 'move' : 'crosshair';
  return (
    <div className="map-wrap" ref={wrapRef}>
      <canvas
        ref={canvasRef}
        className="map-canvas"
        style={{ width: size.w, height: size.h, cursor: cursorStyle }}
        onPointerDown={(e) => { onPointerDown(e); if (drag.current.kind === 'pan') force((n) => n + 1); }}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => { const moving = drag.current.kind === 'pan'; onPointerUp(e); if (moving) force((n) => n + 1); }}
        onDoubleClick={onDoubleClick}
        onDragOver={(e) => { if (plan) return; if (!presentation && !lookOnly && !side && canDropOnMap(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; return; } if (!presentation && !lookOnly && !side && bringsFiles(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; return; } if (presentation || lookOnly || side || ![...e.dataTransfer.types].includes(MAP_DRAG_TYPE) || !placesCanHaveMaps(s.world?.get('map_space', s.spaceId))) return; e.preventDefault(); e.dataTransfer.dropEffect = placeAt(view, local(e)) ? 'link' : 'none'; }}
        onDrop={(e) => { if (plan) return; if (!presentation && !lookOnly && !side && canDropOnMap(e)) { e.preventDefault(); dropOnMap(e, view, local(e)); return; } if (!presentation && !lookOnly && !side && bringsFiles(e)) { e.preventDefault(); void bringInFiles([...e.dataTransfer.files], view); return; } const id = e.dataTransfer.getData(MAP_DRAG_TYPE); if (!id || presentation || lookOnly || side) return; e.preventDefault(); const place = placeAt(view, local(e)); if (place) linkDropped(id, place); else store.toast('Drop the map on a city, a country or an area to link it there.', 'refusal'); }}
        onContextMenu={(e) => { e.preventDefault(); if (presentation) previewMenu(e); else countryMenu(e); }}
        onPointerLeave={() => { if (plan) handLeaves(); }}
        onPointerCancel={() => { if (plan) { drag.current = { kind: 'none' }; handStops(); } }}
        data-testid="map-canvas"
      />
      {!lookOnly && !presentation && !plan && !side && <><BorderMoveBox /><MovingStrip /></>}
      {!lookOnly && !presentation && !side && <ChangeOnMap pic={planPic} view={view} w={size.w} h={size.h} clip={planEdge} />}
      {!lookOnly && <PlanOnMap pic={planPic} view={shot ? undefined : view} w={size.w} h={size.h} clip={planEdge} />}
      {(presentation || (!lookOnly && calm.adds)) && <PlanGuide pic={planPic} w={size.w} h={size.h} clip={planEdge} />}
      {/* (D666) What stands on the map for changing it is out of sight in Plan, as it was left. */}
      <div className="on-map plan-away">
      {!presentation && !lookOnly && !side && <LookHover view={view} canvas={canvasRef} busy={() => plan || drag.current.kind !== 'none' || flatTakes()} />}
      {typing && <TypeOnMap at={typing} onDone={(words) => { const t = typing; setTyping(null); if (words.trim()) store.drawShape({ kind: 'text', at: t.at, text: words, ...store.textStyle, angle: 0 }); }} />}
      {callout && <div className="pick-note" data-testid="callout-pick-note">Click the place the callout points to · Esc: not now</div>}
      {presentation && <PreviewExtras frame={frame} />}
      {/* (flatcity-42, D574) What is done most to the thing chosen, beside it on the map. */}
      {!presentation && !quiet && !side && <FlatChosenBar view={view} frame={frame} />}
      {!presentation && !quiet && !side && <FlatRefitChip view={view} frame={frame} />}
      {!presentation && !quiet && <EmptySheetLine />}
      {!presentation && !quiet && <BlankPlanetLine />}
      {!presentation && !quiet && s.adjust && <SmartAdjustPanel />}
      </div>
      {!presentation && <MapHud view={view} quiet={quiet} />}
      {!presentation && <WorkYearBadge />}
      {!presentation && !lookOnly && !side && <MapFrames view={view} frame={frame} />}
      {!presentation && !lookOnly && !side && <OwnMapSigns view={view} frame={frame} />}
      {!presentation && !quiet && <FlatSideView />}
      {!presentation && <SimWait />}
      {!presentation && !quiet && s.compare.on && s.mode === 'world' && <CompareBar />}
      {s.viewSettings.showSpeed && (
        <div className="draw-speed" title="How long the map took to draw (the working view only), and how many frames a second the screen is getting: 60 on most screens when everything keeps up; a long wait is a hitch" data-testid="draw-speed">
          <span ref={speedRef} />
          <span ref={rateRef} data-testid="frame-rate" />
        </div>
      )}
    </div>
  );
}

/** (D533, looks-31) A box for words right on the map where the Text tool clicked: Enter writes them, Escape gives them up. */
function TypeOnMap({ at, onDone }: { at: { x: number; y: number }; onDone: (words: string) => void }) {
  const [v, setV] = useState('');
  const done = useRef(false);
  const finish = (words: string) => { if (done.current) return; done.current = true; onDone(words); };
  const ts = store.textStyle;
  return (
    <input className="type-on-map" autoFocus value={v} placeholder="Type the words, then Enter" style={{ left: at.x, top: at.y, fontFamily: ts.font, fontWeight: ts.weight, fontStyle: ts.italic ? 'italic' : undefined }}
      onChange={(e) => setV(e.target.value)} onBlur={() => finish(v)} data-testid="type-on-map"
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); finish(v); } else if (e.key === 'Escape') { e.preventDefault(); finish(''); } }} />
  );
}

/**
 * (D356) While the Earth's finer heights for the view are being fetched: how far along. (Asked four times a second
 * on its own, so the map is not drawn again for it.)
 */
function TerrainLoading() {
  const [shown, setShown] = useState<string | null>(null);
  const [ahead, setAhead] = useState<string | null>(null);
  useEffect(() => {
    const id = window.setInterval(() => {
      const l = detailLoading();
      setShown(l && l.done < l.total ? `Loading finer heights… ${Math.floor((100 * l.done) / l.total)}%` : null);
      // (D358) And while heights are being prepared ahead (View → Prepare the Earth's heights).
      const j = preparing();
      setAhead(!j ? null : j.phase === 'overview' ? `Making the Earth's overview… ${Math.floor((100 * j.made) / Math.max(1, j.toMake))}%` : `Preparing heights… ${Math.floor((100 * j.done) / Math.max(1, j.total))}%`);
    }, 250);
    return () => window.clearInterval(id);
  }, []);
  return <>
    {shown && <div className="scalebar space-note" data-testid="terrain-loading" title="Sharper heights for this view; downloaded once, then kept on this computer.">{shown}</div>}
    {/* (D502, longwork-1) It can be clicked: View › Prepare the Earth's heights, where its full progress and Stop are. */}
    {ahead && <button className="scalebar space-note link-note" onClick={() => store.set({ dialog: 'prepare-heights' })} data-testid="terrain-preparing" title="View → Prepare the Earth's heights: what it is doing, and Stop (the map can be used meanwhile).">{ahead}</button>}
  </>;
}

function MapHud({ view, quiet }: { view: View; quiet: boolean }) {
  const s = useLiveMap();
  useJobs();
  const radius = s.world?.get('map_space', s.spaceId)?.radius_m ?? 6371000;
  const kmPerPx = (radius / 1000) * radiansPerPixel(view);
  const target = kmPerPx * 120;
  const nice = [1, 2, 5].flatMap((m) => [0.01, 0.1, 1, 10, 100, 1000, 10000].map((e) => m * e)).sort((a, b) => a - b).filter((x) => x <= target).pop() ?? target;
  // The Earth through geological time (D134): the moment's name, and whose maps they are.
  const space = s.world?.get('map_space', s.spaceId);
  // (D381) A flat map's scale bar in its own unit.
  const flatUnit = flatOf(space)?.unit, flatScale = flatUnit ? roundLength(target * 1000, flatUnit) : null;
  // (planets-66) The date and the period; whose maps they are on hover and in Data sources and credits.
  const paleoNote = isPaleoEarth(space) ? (s.paleo ? `${formatYear(gregorian.toCivil(s.time).year)} · ${paleoLabelAt(s.paleo, ageOf(s.time))}${glacialSeaAt(ageOf(s.time)) <= -1 ? ` · the sea ${Math.round(-glacialSeaAt(ageOf(s.time)))} m lower than today` : ''}` : 'Loading the Earth through time…') : null;
  // A simulated planet (D156): how long ago, and that it is simulated (or how far its history has got).
  const sim = simOf(space), simSet = sim ? s.simFor(sim) : null;
  // (planets-65) The date alone; 'simulated with simplified models' in Properties › This map and on hover.
  const simNote = sim ? (simSet ? `${ageOf(s.time) < 0.5 ? 'Today' : `${Math.round(ageOf(s.time)).toLocaleString('en')} million years ago`}` : `Simulating ${sim.name}'s history… ${Math.round((s.simProgress ?? 0) * 100)}%`) : null;
  // (Map Studio, D4029) A quick planet while it is made: the map is plain sea until then.
  const quickShare = s.planetMaking(space), quickNote = quickShare === null ? null : `Making the planet's land…${quickShare > 0 ? ` ${Math.round(quickShare * 100)}%` : ''}`;
  // (D277) Its land in detail: made (and today's map drawn from it), being made, or to be made on request; (D285) at
  // the quality chosen, Standard (about 5 km) or High (about 2.5 km), the finest made used.
  const relief = sim && simSet ? s.reliefState(sim) : 'unavailable', quality = sim ? s.reliefQualityOf(sim) : null, making = sim ? s.reliefMakingOf(sim) : null;
  const workers = defaultWorkers(), closing = relief === 'ready' ? closeUpMaking() : null;
  // (D502) Its land being made, as a long job (the land and its colours one count); or waiting for another planet's.
  // (Map Studio, D4040) Its land built from pieces of the real Earth, where that was asked for: on, being built, or offered.
  const realLand = !!sim?.land, building = sim && !realLand ? jobFor('relief', reliefKey({ ...sim, land: { from: 'earth' } })) ?? null : null;
  const reliefJob = sim ? QUALITIES.map((q) => jobFor('relief', reliefKey(sim, q))).find(Boolean) ?? building : null;
  const left = reliefJob ? secondsLeft(reliefJob, performance.now()) : null;
  const waiting = !!sim && !!s.reliefNext && s.reliefNext.def.seed === sim.seed && s.reliefNext.def.name === sim.name && !reliefJob;
  const otherJob = waiting ? jobFor('relief') : null;
  // (D345) Made finer after the relief at 5 km was made this session, it is refined from that; else that is made first.
  const made = relief === 'ready' ? lastMaking() : null;
  const fromKept = !!sim && relief === 'ready' && quality === 'standard' && finerFromKept(sim), highSeconds = reliefSeconds('high', workers, fromKept);
  const highTip = `Works out the planet's relief at about 2.5 km: (the same land, valleys, coasts and lakes, with the finer valleys and ridges the finer cells can hold). ${sayMinutes(highSeconds)} here with its colours, by what this computer has shown; a file of about 45 MB kept with the project; drawn closer in before it gets smooth.`;
  // The Earth as photographed (D138): whose photographs they are.
  const hudLook = s.mode === 'present' ? terrainLook(space) : s.workingLook(space);
  const photographed = !!hudLook?.colours && hudLook.photo && !!PALETTES[hudLook.palette].cover && !PALETTES[hudLook.palette].own && terrainSourceOf(space) === 'earth' && (s.mode !== 'present' || shown(space, 'export', 'terrain'));
  const zoom = <div className="hud-buttons">
    <button className="icon-only" title="Zoom in" onClick={() => s.setCamera({ ...s.camera, zoom: s.camera.zoom + 0.5 })}><Icon name="plus" /></button>
    <button className="icon-only" title="Zoom out" onClick={() => s.setCamera({ ...s.camera, zoom: s.camera.zoom - 0.5 })}><Icon name="minus" /></button>
    <button className="icon-only" title="Whole map" onClick={() => { const f = flatOf(space); s.setCamera({ ...s.camera, lon: 0, lat: 0, zoom: 0, ...(f ? flatFit(f, radiusOf(space), s.mapSize[0], s.mapSize[1]) : {}), rotation: 0 }); }}><Icon name="home" /></button>
  </div>;
  // (D495) A quiet map: its notes, its views and its zoom behind the ☰; comparing two dates is set there too. The land
  // in detail is offered where the map is worked on, not here.
  if (quiet) return (
    <QuietMenu>
      {paleoNote && <div className="space-note" data-testid="paleo-note">{paleoNote}</div>}
      {simNote && <div className="space-note" data-testid="sim-note">{simNote}</div>}
      {quickNote && <div className="space-note" data-testid="quick-note">{quickNote}</div>}
      {photographed && <div className="space-note photo-credit" data-testid="photo-credit">{PHOTO_CREDIT}</div>}
      <QuietViews />
      {zoom}
      <PreviewChoices />
      {s.compare.on && s.mode === 'world' && <CompareBar />}
    </QuietMenu>
  );
  // (planets-19) + − ⌂ in one fixed corner of the map (before, after the notes, so they moved as the notes changed).
  // (planets-21) With the Terrain view on, its look (relief, colours, sea floor) one click away behind a small ☰.
  const terrainHere = !!space && space.kind === 'sphere' && s.mode === 'world' && s.flatView(space.id) === 'terrain' && !!terrainSourceOf(space);
  return (<>
    {terrainHere && <div className="on-map plan-away"><QuietMenu title="How the terrain looks: relief, colours, the sea floor"><TerrainSection spaceId={space!.id} look={terrainLook(space)} earth={terrainSourceOf(space) === 'earth'} planet={terrainSourceOf(space) === 'planet'} /></QuietMenu></div>}
    <div className="hud-corner">{zoom}</div>
    <div className="map-hud">
      {flatScale ? <div className={`scalebar ${flatOf(space)?.look === 'topographic' || flatOf(space)?.look === 'old' ? 'on-paper' : ''}`} data-testid="scalebar"><div style={{ width: `${flatScale.metres / 1000 / kmPerPx}px` }} /><span>{flatScale.text}</span></div>
        : <div className="scalebar" data-testid="scalebar"><div style={{ width: `${nice / kmPerPx}px` }} /><span>{nice >= 1 ? `${nice.toLocaleString()} km` : `${(nice * 1000).toFixed(0)} m`}</span></div>}
      <TerrainLoading />
      {paleoNote && <div className="scalebar space-note" data-testid="paleo-note" title="The Earth's land and sea floor from PALEOMAP (Scotese and Wright, 2018): see Data sources and credits">{paleoNote}</div>}
      {simNote && <div className="scalebar space-note" data-testid="sim-note" title={`${sim!.name}, simulated with simplified models: plate tectonics, isostasy, erosion and sediment, climate`}>{simNote}</div>}
      {quickNote && <div className="scalebar space-note" data-testid="quick-note" title="A few seconds, once for each planet; the map is plain sea until then.">{quickNote}</div>}
      {relief !== 'unavailable' && relief !== 'loading' && <div className="scalebar space-note relief-note plan-away" data-testid="relief-note">
        {relief === 'ready' && realLand && <span title="Today's land is built from large pieces of the real Earth's land, chosen to fit the land this planet's own history made; close in it is as fine as the Earth's (with the internet). Its own land stays kept with the project." data-testid="real-land-ready">Today's land from the real Earth{s.groundMaking(sim) && !reliefJob ? ` · colouring it… ${Math.round((s.groundProgress ?? 0) * 100)}%` : ''} · <button className="link" onClick={() => s.showOwnLand()} data-testid="real-land-off">Its own land</button></span>}
        {relief === 'none' && realLand && !reliefJob && <span data-testid="real-land-gone">Its land from the real Earth is not kept here: <button className="link" onClick={() => s.buildRealLand(sim!)} data-testid="real-land-again">Build it again</button> · <button className="link" onClick={() => s.showOwnLand()}>Its own land</button></span>}
        {relief === 'ready' && !realLand && <span title={`Today's land is drawn from the planet's relief at about ${quality === 'high' ? '2.5' : '5'} km: valleys cut by its rivers, plains filled by what they carry, coasts, shelves and volcanoes (kept with the project), coloured by its ground there: its climate brought down to the relief, snow lines, tree lines and mountain belts following it. Earlier moments are drawn from its history.${made ? ` ${sayMaking(made)}` : ''}`} data-testid="relief-ready" data-quality={quality ?? ''}>Today's land in detail ({quality === 'high' ? 'High, about 2.5 km' : 'about 5 km'}){s.groundMaking(sim) && !reliefJob ? ` · colouring it… ${Math.round((s.groundProgress ?? 0) * 100)}%` : ''}</span>}
        {/* (D502, longwork-25, -26) One count for the land and its colours, the starting estimate until the real time
            left is known; Stop asks first past a minute (longwork-9). */}
        {reliefJob && <>{relief === 'ready' ? ' · ' : ''}<span data-testid="relief-making">{reliefJob.step === 'Colouring the land' ? 'Colouring the land in detail' : building || realLand ? 'Building its land from the real Earth' : making === 'high' && relief === 'ready' ? 'Making it finer (High)' : `Making the land in detail${making === 'high' ? ' (High)' : ''}`}… {Math.floor((reliefJob.share ?? 0) * 100)}%{left !== null ? `, ${leftWords(left)}` : ''}</span> {reliefJob.stop && <button className="link" onClick={() => void stopJob(reliefJob.id)} data-testid="relief-stop">Stop</button>}</>}
        {/* (longwork-24) Asked for while another planet's is made: it waits, and says so. */}
        {waiting && <span data-testid="relief-waiting">{relief === 'ready' ? ' · ' : ''}Waits for the land of {s.reliefWho?.name ?? 'another planet'}{otherJob?.share != null ? ` (${Math.floor(otherJob.share * 100)}%)` : ''}, then is made · <button className="link" onClick={() => s.dropReliefNext()} data-testid="relief-dont-wait">Don't wait</button>{otherJob?.stop && <> · <button className="link" onClick={() => void stopJob(otherJob.id)} data-testid="relief-stop-other">Stop that one</button></>}</span>}
        {/* (Map Studio, D4040) The choice: off unless asked for here. */}
        {relief === 'ready' && !realLand && !reliefJob && !waiting && sim && s.reliefOf(sim) && !s.reliefOf(sim)!.noSea && <> · <button className="link" onClick={() => s.buildRealLand(sim)} title={`Builds today's land from large pieces of the real Earth's land, chosen to fit the land this planet's own history made. ${sayMinutes(REAL_LAND_SECONDS)} here, in the background; a file of about 25 MB kept with the project. Its own land stays kept: the button brings it back.`} data-testid="real-land-on">Build it from the real Earth ({sayMinutes(REAL_LAND_SECONDS)})</button></>}
        {relief === 'ready' && !realLand && quality === 'standard' && !making && !waiting && <> · <button className="link" onClick={() => s.makeReliefFor(sim!, 'high')} title={highTip} data-testid="relief-finer">Make it finer (High, about 2.5 km, {sayMinutes(highSeconds)})</button></>}
        {relief === 'ready' && closing && <span title="Finer land where you look, to about 150 m; kept on this computer." data-testid="closeup-making" data-level={closing.level}> · Making a close-up ({closeLevelWords(closing.level, sim!.body.radiusKm)}{closing.level === 5 ? ', Extreme' : ''})… {Math.round(closing.share * 100)}%</span>}
        {relief === 'none' && !realLand && !making && !waiting && <>Make the land in detail: <button className="small" onClick={() => s.makeReliefFor(sim!, 'standard')} title={`Works out the planet's relief at about 5 km in the background: its rivers cutting valleys and filling plains over the uplift its plates make today, its coasts, shelves and volcanoes. ${sayMinutes(reliefSeconds('standard', workers))} here, a file of about 20 MB kept with the project.`} data-testid="relief-make">Standard (about 5 km, {sayMinutes(reliefSeconds('standard', workers))})</button> <button className="small" onClick={() => s.makeReliefFor(sim!, 'high')} title={highTip} data-testid="relief-make-high">High (about 2.5 km, {sayMinutes(highSeconds)})</button> · <button className="link" onClick={() => s.set({ dialog: 'detail-test' })} title="Checks how long detailed planets take on this computer, so the times said here are its own" data-testid="relief-test">Test this computer…</button></>}
      </div>}
      {photographed && <div className="scalebar space-note photo-credit" data-testid="photo-credit" title="Credit these photographs when you publish (Creative Commons Attribution 4.0); see Data sources and credits.">{PHOTO_CREDIT}</div>}
    </div>
  </>);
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

/** The precise shape being drawn (D232), for the automated tests. */
let shapeShown: Anchor[] = [];
export const shapeNow = (): Anchor[] => shapeShown;

/**
 * The anchors of a path of curves (D232) as Photoshop's pen shows them: a small square for each (the first larger and
 * yellow: a click there closes the path), and the handles of those that have them, a line out to a small round knob.
 */
function drawAnchors(ctx: CanvasRenderingContext2D, anchors: Anchor[], project: (ll: Pt) => Pt | null): void {
  ctx.save();
  ctx.lineWidth = 1;
  for (const a of anchors) {
    const p = project(a.p);
    if (!p) continue;
    for (const h of [a.i, a.o]) {
      if (!h) continue;
      const q = project(h);
      if (!q) continue;
      ctx.strokeStyle = 'rgba(120,180,255,0.9)';
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(q[0], q[1], 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#2f7de1'; ctx.stroke();
    }
  }
  anchors.forEach((a, i) => {
    const p = project(a.p);
    if (!p) return;
    const r = i === 0 ? 5 : 4;
    ctx.fillStyle = i === 0 ? '#ffd166' : '#ffffff';
    ctx.strokeStyle = '#2f7de1'; ctx.lineWidth = 1.5;
    ctx.fillRect(p[0] - r, p[1] - r, 2 * r, 2 * r);
    ctx.strokeRect(p[0] - r, p[1] - r, 2 * r, 2 * r);
  });
  ctx.restore();
}

/** (planets-61, D543) One plain line on a new blank planet, until something is drawn on it or it is given land. */
function BlankPlanetLine() {
  const s = useStore();
  const sp = s.world?.get('map_space', s.spaceId);
  if (!sp || sp.kind !== 'sphere' || terrainSourceOf(sp) !== null || (s.pageNow() !== 'map' && s.pageNow() !== 'history')) return null;
  if (s.world!.all('effect').some((e) => e.space_id === sp.id)) return null;
  // (D578, history-78) In History: the land is shaped in Map Studio, one click away.
  if (s.pageNow() === 'history') return <div className="empty-sheet-line" data-testid="blank-planet-line">No land yet: <button className="link" style={{ pointerEvents: 'auto' }} onClick={() => s.setPage('map')} data-testid="blank-planet-to-studio">shape it in Map Studio</button>, or draw countries and coasts with the tools at the left.</div>;
  return <div className="empty-sheet-line" data-testid="blank-planet-line">A blank planet: give it land in Properties (Give it land…), or draw its countries in History.</div>;
}

/** (flatcity-96) One plain line on a new, empty flat map in Map Studio, until something is made. */
function EmptySheetLine() {
  const s = useStore();
  const sp = s.world?.get('map_space', s.spaceId), f = flatOf(sp);
  if (!f || s.pageNow() !== 'map' || f.ground || thingCount(s.world!, s.spaceId) > 0) return null;
  return <div className="empty-sheet-line" data-testid="empty-sheet-line">Start with Ground at the left, or lay out the streets with Layout or Roads.</div>;
}

/** (longwork-27) A simulated planet's map while its history is worked out: how far, and the time left, in the middle. */
function SimWait() {
  useLiveMap();
  const s = useStore();
  const space = s.world?.get('map_space', s.spaceId);
  const sim = simOf(space);
  if (!sim || s.simFor(sim)) return null;
  const job = jobFor('history');
  const left = job ? secondsLeft(job, performance.now()) : null;
  const pct = Math.round((s.simProgress ?? 0) * 100);
  return (
    <div className="sim-wait" data-testid="sim-wait">
      <div><b>Working out {sim.name}'s history</b></div>
      <div className="sim-wait-bar"><span style={{ width: `${pct}%` }} /></div>
      <div className="muted">{pct}%{left !== null ? ` · about ${left < 90 ? `${Math.max(1, Math.round(left))} s` : `${Math.round(left / 60)} min`} left` : ''}. The map appears when it is done.</div>
    </div>
  );
}
