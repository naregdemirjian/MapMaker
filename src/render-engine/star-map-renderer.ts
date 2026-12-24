// The star map renderer: draws a star map (a flat map measured in light years, see world-model/star-map.ts)
// at a moment in time. MapRenderer hands star maps to it; every other map is drawn there. What lies on the
// map (grid, regions, territory and the names written across it) is one flat picture, turned with the
// camera and, in the tilt view, laid back like a table top; what stands in space (stars, their names,
// routes, places) is placed point by point and drawn upright.
import { geoPath, geoGraticule10, geoCircle, geoCentroid, type GeoPermissibleObjects } from 'd3-geo';
import type { World } from '../world-model/world.ts';
import type { Engine, FaceState, Assignment } from '../temporal-engine/engine.ts';
import { parseJSON } from '../temporal-engine/engine.ts';
import type { Instant } from '../core-time/index.ts';
import { applyFloor, floorToScreen, screenToFloor, deepPoint, lonLatToScreen, type View } from './camera.ts';
import { starPoint, leanOf } from './stars.ts';
import { sheetFor, sheetDoes, sheetView, laySheet, drawWritten, type Sheet, type Written } from './star-depth.ts';
import type { Arrangement } from '../geo-kernel/arrangement.ts';
import { E7 } from '../geo-kernel/vec.ts';
import type { LandMask } from './basemap.ts';
import { drawStars, drawStarNames, likelyNamed, shownStars, starShines, starLookOf, type StarMarks, type NamePlace, type Box } from './stars.ts';
import { StarSpace, type SpaceLayers, type SpaceFrame, type SpaceStar, type SpaceRegion } from './star-space.ts';
import { outSpace } from './star-space-out.ts';
import { flatOf } from './star-space-3d.ts';
import { deepStandIn } from '../star-look/space-fields.ts';
import { regionOutline, openAt } from '../world-model/routes.ts';
import { LY_PER_UNIT } from '../world-model/star-map.ts';
import { drawRoutes, drawPlaces, drawRanges, drawFurniture, drawFrame, RegionPainter, standingPoint, smoothThrough, type DrawnRoute, type DrawnPlace, type DrawnRegion, type LabelBox } from './star-routes.ts';
import { drawCallouts } from './star-callouts.ts';
import { cueShare, type ShotEffects, type FocusEffect } from './star-shot.ts';
import { routeScene, routeTypesOf } from '../world-model/routes.ts';
import { StarBackdrop, drawStarGrid, drawTable, drawLayerEdges } from './star-backdrop.ts';
import { drawGround, frameOf, frameRoom, framed, starsKeyed, dateHand, type DateHand } from './star-templates.ts';
import { starMapSettings } from '../world-model/star-map.ts';
import { isBaseEvent, undated } from '../world-model/schema.ts';
import { corewardOnMap } from '../world-model/star-frame.ts';
import { starScene } from '../world-model/stars.ts';
import { borderScene, type BorderScene } from '../star-borders/scene.ts';
import { borderFrame, type BorderFrame } from '../star-borders/motion.ts';
import { NEW_POWER, type PlanView } from '../star-borders/plan.ts';
import { isPower, isZone, type BorderSettings } from '../star-borders/settings.ts';
import { StarBorderPainter, type BorderAids, type CurvedName, type BorderLabel } from './star-borders.ts';
import { mapLook, resolveLook, themeLibrary, type MapLook, type Theme, type Look } from '../star-look/look.ts';
import { toned, luminance, rgba } from '../star-look/colour.ts';
import type { LookValues } from '../star-look/fields.ts';
import type { PassName, RenderOptions } from './map-renderer.ts';

/**
 * Drawing order. The grid lies under the land, so stacked export passes match the full picture.
 * On star maps: regions (nebulae, rifts…) lie under the territories; routes, stars, places and star
 * names over them, so a claimed star stays visible; the title block, legend and the rest of the
 * furniture lie over everything, never turned with the frame.
 *
 * A star map is drawn in two ways at once. What lies on the map (grid, regions, territory and the
 * names written across it) is drawn as one flat picture, turned with the camera and, in the tilt
 * view, laid back like a table top. What stands in space (stars, their names, routes, places) is
 * placed point by point and always drawn upright, each star at its real height over the table.
 *
 * Every kind of element is a layer of its own, and the layers are drawn in this order whether they
 * are drawn together or one at a time (as exported), so stacking the exported layers gives back the
 * full picture: the colour of space, the nebula and grain over it, the grid, regions, territory fills,
 * the light spilling outward from borders, the border lines, routes, the stalks of the stars, the
 * glow of the stars, the stars, places, star names, territory names, the legend and callouts.
 */
export const STAR_PASSES: PassName[] = ['background', 'nebula', 'graticule', 'regions', 'land', 'fills', 'borderGlow', 'borders', 'routes', 'stalks', 'starGlow', 'stars', 'places', 'starNames', 'labels', 'legend', 'callouts'];

/**
 * (D6000) In 3D what lies on the map is drawn on these sheets, one over the other, each with what is written on it
 * standing on it before the next is laid. Sheets that do not change with the date come first.
 */
const SHEETS: PassName[][] = [['background', 'graticule'], ['regions'], ['land', 'fills', 'borderGlow', 'borders']];
/** A kept sheet: its own renderer (so that its shapes are kept too), its picture, and what says which it is. */
interface KeptSheet { renderer: StarMapRenderer; canvas: OffscreenCanvas; key: string; sheet: Sheet; unit: number; stamp: number; written: Written[]; regions: DrawnRegion[]; /** Nothing is drawn on it. */ bare: boolean }
let sheetStamp = 0;

export interface StarMapStyle {
  ocean: string;
  /** The background of a star map. */
  space: string;
  starGrid: string;
  starGridText: string;
  starName: string;
  starLane: string;
  graticule: string;
  border: string;
  borderWidth: number;
  frontGlow: string;
  labelColor: string;
  labelHalo: string;
  font: string;
}

export const DEFAULT_STAR_STYLE: StarMapStyle = {
  ocean: '#14324a', space: '#05070f', starGrid: 'rgba(150,180,255,0.13)', starGridText: 'rgba(170,190,235,0.65)', starName: '#dfe6f5', starLane: '#8fd0ff',
  graticule: 'rgba(255,255,255,0.08)', border: '#101820', borderWidth: 1.3,
  frontGlow: '#ffe9a6', labelColor: '#f4efe6', labelHalo: 'rgba(10,16,24,0.85)',
  font: '"Segoe UI", "Inter", "Helvetica Neue", Arial, sans-serif',
};

export interface StarLabelInfo {
  text: string; x: number; y: number; size: number;
  /** Its own colour (otherwise the style's label colour), slanted, lighter weight, and extra space between letters (in ems). */
  color?: string; italic?: boolean; light?: boolean; spacing?: number;
  /** A name star names keep clear of (the name of a power on a star map). */
  major?: boolean;
  /** On a star map, where the look decides them: the typeface (a CSS font family list), weight, strength and outline. */
  font?: string; weight?: number; opacity?: number; halo?: string; haloWidth?: number;
  /** Whose name it is, a power's. */
  id?: string;
}

/** (D672) The name of a power as it was written: where on the picture (as it is seen, turned and laid back), and how. */
export interface PowerName {
  id: string; text: string; x: number; y: number; size: number;
  font: string; weight: number; spacing: number; colour: string; halo: string; haloWidth: number;
  /** In capitals, whatever it is called. */
  upper: boolean;
  /** What its letters cover. */
  boxes: Array<[number, number, number, number]>;
  /** The place for a name being written (RenderOptions.naming): not drawn, and nothing keeps clear of it. */
  naming?: boolean;
}

/** A parcel nobody holds, as the temporal engine reports it. */
const NOBODY: FaceState = { value: null, assignment: null };

interface FaceGeo { geo: GeoPermissibleObjects; area: number; centroid: [number, number] }

interface TransitionGroup {
  a: Assignment;
  faces: number[];
  states: FaceState[];
  advance: boolean;
  /** How far the change has progressed (0 to 1, eased). */
  progress: number;
  /** For an advancing front: the area reached so far (null before anything is reached). */
  disc: Path2D | null;
  region: Path2D;
  /** The parcels whose owner actually changes. */
  changing: Path2D;
}

/** Everything except the given shape (use with the even-odd rule). */
function outsideOf(shape: Path2D): Path2D {
  const p = new Path2D();
  p.rect(-1e6, -1e6, 2e6, 2e6);
  p.addPath(shape);
  return p;
}

export class StarMapRenderer {
  private geoCache = new WeakMap<Arrangement, { rev: number; faces: Map<number, FaceGeo> }>();
  private pathCache = new Map<string, Path2D>();
  private pathCacheView = '';
  private borderPainter = new StarBorderPainter();
  private backdrop = new StarBackdrop();
  private regionPainter = new RegionPainter();
  /** (D6005) Deep space: made on first use, by the one renderer that draws the live map. */
  private deepSpace: StarSpace | null = null;
  /** (D6016) The Deep space of the picture under way: this renderer's own, or the one all pictures that leave the screen share (star-space-out.ts). */
  private spaceHost: Pick<StarSpace, 'lights' | 'finish'> | null = null;
  /**
   * (D6016) Set by whoever makes one picture or one film out of many drawings (an export's frames and layers, a still
   * drawn in strips): every one of them is then drawn in Deep space, or none is. Where the graphics card gives up part
   * of the way and does not come back, the drawing fails with a plain message rather than leave a picture in two looks.
   */
  oneLook = false;
  private outLook: boolean | null = null;
  /** (D6005) Whether the last star map was drawn in Deep space (not by what stands in for it). */
  lastDeepSpace = false;
  /** (D6013) Deep space in 3D was drawn at rest with some of its ground still coarse (see `deepSpace.bits`): another frame finishes it. */
  lastUnfinished = false;
  /** (D6009) Of the last picture with its key: the frame's room and the panels inside it; null when the look has no frame. */
  lastPanels: { inset: number; panels: Array<[number, number, number, number]>; hand?: DateHand | null } | null = null;
  /** (D6020) Every panel of the last picture's furniture (title, key, scale, compass, date), in any look: what the screen's own buttons keep clear of. */
  lastFurniture: Array<[number, number, number, number]> = [];
  private probe: { renderer: StarMapRenderer; ctx: CanvasRenderingContext2D } | null = null;
  /** (D6020) A canvas of one point on which labels are placed without being drawn (see `labelRoom` in `render`). */
  private measuring: CanvasRenderingContext2D | null = null;
  /**
   * (D6009) What a shot's date keeps clear of in this view: found by laying out the key alone, apart from the picture
   * (so it is the same whichever layers a picture holds). Null when the look has no frame, or nothing can be measured.
   */
  keepClear(view: View, world: World, engine: Engine, spaceId: string, t: Instant, opts: RenderOptions): { inset: number; panels: Array<[number, number, number, number]>; hand?: DateHand | null } | null {
    if (typeof OffscreenCanvas === 'undefined') return null;
    const space = world.get('map_space', spaceId), stored = space ? opts.lookPreview ?? mapLook(space) : null;
    if (!space || !stored) return null;
    if (!framed(resolveLook(stored, { theme: opts.lookTheme, library: themeLibrary(world), over: opts.lookOver }))) return null;
    this.probe ??= { renderer: new StarMapRenderer(), ctx: new OffscreenCanvas(4, 4).getContext('2d') as unknown as CanvasRenderingContext2D };
    this.probe.renderer.lastPanels = null;
    this.probe.renderer.render(this.probe.ctx, view, world, engine, spaceId, t, { ...opts, passes: new Set<PassName>(['legend']), transparent: true });
    return this.probe.renderer.lastPanels;
  }
  lastLabels: StarLabelInfo[] = [];
  /** Where routes, places and regions were last drawn on screen, for picking them with the mouse. */
  lastRoutes: DrawnRoute[] = [];
  lastPlaces: DrawnPlace[] = [];
  lastRegions: DrawnRegion[] = [];
  /** Where each star's name was last written (for picking a name up to move it by hand). */
  lastStarNames: NamePlace[] = [];
  /** (D6020) Where the last picture drew a star's stop away from the star itself (the Route diagram on the map's plane in 3D), with its reach in pixels: a click there finds the star. */
  lastStops: Map<string, [number, number, number]> = new Map();
  /** (D672) Where each power's name was last written. */
  lastPowerNames: PowerName[] = [];
  /** The look the last star map was drawn with. */
  lastLook: Look | null = null;
  /** (D6000) Set while this draws a sheet of a map seen in 3D: how strongly the table shows, and where what is written on the map goes. */
  private onSheet: { table: number; written: Written[]; /** (D6013) Deep space draws the nebulae and rifts, as dust. */ dust: boolean } | null = null;
  private sheets: Array<KeptSheet | undefined> = [];
  /** (D6000) Whether no territory was drawn the last time (a sheet with none is not laid). */
  private noLand = false;
  /** (D6000) Whether the last picture used a sheet drawn for a view a little different (only while the view is `moving`): a calm frame would be finer. */
  lastApproximate = false;

  /** Spherical geometry of a parcel (cached until the parcel map changes). */
  faceGeo(arr: Arrangement, face: number): FaceGeo {
    let c = this.geoCache.get(arr);
    if (!c || c.rev !== arr.revision) { c = { rev: arr.revision, faces: new Map() }; this.geoCache.set(arr, c); }
    let g = c.faces.get(face);
    if (!g) {
      const rings = arr.faceRingsLonLat(face);
      const geo: GeoPermissibleObjects = rings.length === 0
        ? { type: 'Sphere' }
        : { type: 'Polygon', coordinates: rings.map((r) => { const rr = [...r].reverse(); rr.push(rr[0]); return rr; }) };
      const area = arr.faceArea(face);
      const centroid = rings.length === 0 ? [0, 0] as [number, number] : geoCentroid(geo as GeoJSON.Polygon) as [number, number];
      g = { geo, area, centroid };
      c.faces.set(face, g);
    }
    return g;
  }

  facePath(view: View, arr: Arrangement, face: number): Path2D {
    const vk = `${view.key}|${arr.spaceId}|${arr.revision}`;
    if (vk !== this.pathCacheView) { this.pathCache.clear(); this.pathCacheView = vk; }
    let p = this.pathCache.get(String(face));
    if (!p) {
      const d = geoPath(view.projection)(this.faceGeo(arr, face).geo);
      p = new Path2D(d ?? '');
      this.pathCache.set(String(face), p);
    }
    return p;
  }

  render(ctx: CanvasRenderingContext2D, view: View, world: World, engine: Engine, spaceId: string, t: Instant, opts: RenderOptions): void {
    // A matte is the territory alone: nothing else is drawn, on nothing.
    if (opts.matte) opts = { ...opts, passes: new Set<PassName>(['fills']), transparent: true, shot: null };
    const style: StarMapStyle = { ...DEFAULT_STAR_STYLE, ...opts.style };
    const arr = world.arrangement(spaceId);
    const u = view.unit;
    // The frame as it was handed over: what stands upright is drawn straight onto it.
    const frame = ctx.getTransform();
    ctx.save();
    ctx.clearRect(0, 0, view.width, view.height);
    const space = world.get('map_space', spaceId);
    const starCfg = starMapSettings(space);
    const scene = starCfg ? starScene(world, spaceId) : null;
    // A star map is drawn with its look: its theme and everything changed on top of it (see star-look/).
    const stored = starCfg ? opts.lookPreview ?? mapLook(space) : null;
    const library = stored ? themeLibrary(world) : [];
    let look = stored ? resolveLook(stored, { theme: opts.lookTheme, library, over: opts.lookOver }) : null;
    const fx = starCfg ? opts.shot ?? null : null;
    const focus = fx?.focus.length ? fx.focus : null;
    this.lastLook = look;
    // (On a sheet of a map seen in 3D the plan's own borders are not drawn: they go over it, on the picture itself.)
    const plannedLines = starCfg && !this.onSheet && opts.passes.has('borders') ? opts.plan?.borders : null;
    const things = starCfg ? routeScene(world, spaceId) : null;
    // (D6005) Deep space: space and the stars' light are worked out by the graphics card for this frame, where the
    // caller asks for it and it can be done; everywhere else the classic drawings stand in for them.
    let deepLayers: SpaceLayers | null = null;
    this.lastDeepSpace = false; this.lastUnfinished = false;
    if (stored && look && starCfg && scene && (look.kind('space') === 'deep' || look.kind('stars') === 'lights')) {
      if (opts.deepSpace && !this.onSheet && !opts.matte) {
        const dustOn = look.kind('space') === 'deep';
        const lookNow = look;
        const lit: SpaceStar[] = shownStars(scene, starCfg).filter((q) => q.visibility !== 2).map((q) => ({ x: q.x, y: q.y, height: q.height, absMag: q.absMag, cls: q.cls, shown: 1, own: starLookOf(lookNow, scene, q) }));
        const dusty: SpaceRegion[] = [];
        if (dustOn) for (const r of things?.regions ?? []) {
          if (!r.visible || !openAt(r, t) || (r.kind !== 'nebula' && r.kind !== 'rift' && r.kind !== 'dust')) continue;
          const outline = regionOutline(r, scene.byId);
          if (outline.length >= 3) dusty.push({ id: r.id, kind: r.kind, ring: r.points ? smoothThrough(outline, 8, true) : outline, colour: look.region(r.id, r.kind).colour, tint: r.kind === 'dust' ? look.regionOwnColour(r.id) : undefined });
        }
        const sf = view.deep ? spaceFrame3D(view, frame, starCfg.radiusLy) : spaceFrame(view, frame);
        if (opts.deepSpace.out) {
          // (D6016) A picture that leaves the screen: worked out finely by the Deep space all such pictures share, in tiles where it
          // is large. A picture of some layers that holds none of Deep space's only asks whether it would be drawn, so that
          // every layer of an export is drawn in the same look.
          const needed = (opts.passes.has('background') && !opts.transparent) || opts.passes.has('nebula') || (look.kind('stars') === 'lights' && (opts.passes.has('starGlow') || opts.passes.has('stars')));
          const cv = ctx.canvas as { width: number; height: number } | undefined, x0 = Math.max(0, Math.floor(-frame.e)), y0 = Math.max(0, Math.floor(-frame.f));
          const host = outSpace();
          deepLayers = host.begin(sf, look, lit, dusty, { dustOn, needed, window: cv ? [x0, y0, Math.min(sf.w, cv.width - frame.e) - x0, Math.min(sf.h, cv.height - frame.f) - y0] : null });
          this.spaceHost = host;
          if (this.oneLook && look.str('space.quality') !== 'off') {
            if (this.outLook === null) this.outLook = !!deepLayers;
            else if (this.outLook !== !!deepLayers) throw new Error(TWO_LOOKS);
          }
        } else {
          deepLayers = (this.deepSpace ??= new StarSpace()).begin(sf, look, lit, dusty, { moving: !!opts.deepSpace.moving, dustOn, bits: !!opts.deepSpace.bits });
          this.spaceHost = this.deepSpace;
        }
        this.lastApproximate = !!deepLayers?.approximate; this.lastUnfinished = !!deepLayers?.unfinished;
      }
      if (!deepLayers) look = resolveLook(stored, { theme: opts.lookTheme, library, over: { ...opts.lookOver, ...deepStandIn(look.values) } });
      else this.lastDeepSpace = true;
      this.lastLook = look;
    }
    const spaceParts = deepLayers && look?.kind('space') === 'deep' ? deepLayers : null;
    // (D6020, `places.clearNames`; off in every classic look) The labels that keep clear of the stars' names reckon the
    // names the look will really write at this zoom; and they have an order among themselves: a length along a route,
    // then a range ring's label, then a region's name, last a ring's figure, each giving way to those before it. Their
    // places are worked out once a picture, apart from the drawing, so that a layer drawn alone places them as the
    // full picture does. (On the flat map seen straight; where it is turned or in 3D each reckons the names alone, as before.)
    const likely = starCfg && look && scene && look.on('places.clearNames') ? likelyNamed(view, shownStars(scene, starCfg), look) : undefined;
    let room: { routes: LabelBox[]; ranges: LabelBox[]; all: LabelBox[] } | null | undefined;
    const labelRoom = (): typeof room => {
      if (room !== undefined) return room;
      room = null;
      if (!likely || !starCfg || !look || !scene || !things || view.deep || this.onSheet || view.rotation || view.tilt || typeof OffscreenCanvas === 'undefined') return room;
      if (!things.routes.length && !things.places.length && !things.regions.length) return room;
      const probe = (this.measuring ??= new OffscreenCanvas(1, 1).getContext('2d') as unknown as CanvasRenderingContext2D);
      const shown = new Set(shownStars(scene, starCfg).map((s) => s.id)), routes: LabelBox[] = [], ranges: LabelBox[] = [], regions: LabelBox[] = [];
      probe.save();
      if (things.routes.length) drawRoutes(probe, view, { routes: things.routes, byId: scene.byId, shown, t, look, types: routeTypesOf(starCfg.routeTypes), halo: look.str('names.halo'), reveal: fx?.routes, named: likely, wrote: routes });
      if (things.places.length) drawRanges(probe, view, { places: things.places, byId: scene.byId, stars: scene.stars, shown, t, look, named: likely, taken: routes, wrote: ranges });
      if (things.regions.length) this.regionPainter.draw(probe, view, { regions: things.regions, byId: scene.byId, t, look, named: likely, taken: [...routes, ...ranges], wrote: regions, measure: true });
      probe.restore();
      return (room = { routes, ranges, all: [...routes, ...ranges, ...regions] });
    };
    if (starCfg && look && this.onSheet) {
      if (opts.passes.has('background') && !opts.transparent) drawTable(ctx, view, starCfg.radiusLy, look, this.onSheet.table);
      if (opts.passes.has('graticule') && starCfg.grid) drawStarGrid(ctx, view, starCfg.radiusLy, look, scene!.hasReal, corewardOnMap(starCfg.frame), [], this.onSheet.written);
      // (D6009, D6011) What a look's frame lays under the powers' tints (star-templates.ts); in 3D what it writes stands on the map.
      if (opts.passes.has('graticule')) frameOf(look)?.under?.({ ctx, view, look, radiusLy: starCfg.radiusLy, frame, where: 'sheet', written: this.onSheet.written, coreward: corewardOnMap(starCfg.frame) });
    } else if (starCfg && look && scene && view.deep) {
      // (D6000) In 3D: the sky, then the map's sheets laid in space; what stands in space follows as ever.
      const base = opts.passes.has('background') && !opts.transparent, nebula = opts.passes.has('nebula');
      if (base || nebula) this.drawSpace(ctx, view, look, frame, { base, nebula }, spaceParts);
      if (opts.passes.has('graticule')) frameOf(look)?.under?.({ ctx, view, look, radiusLy: starCfg.radiusLy, frame, where: 'deep', written: null, coreward: corewardOnMap(starCfg.frame) });
      this.lastRegions = this.laySheets(ctx, frame, view, world, engine, spaceId, t, opts, Math.max(starCfg.radiusLy * 1.15 + 4, reachOf(scene.stars, things)), leanOf(view) * (spaceParts ? look.num('deep3d.table') : 1), !!spaceParts, !!deepLayers?.approximate);
      opts = { ...opts, passes: new Set([...opts.passes].filter((p) => !SHEETS.some((s) => s.includes(p)))) };
    } else if (starCfg && look) {
      // A star map has no edge: space fills the frame, and the grid is drawn round its centre.
      // Space itself turns with the camera but is never laid back: it is far behind the table.
      const base = opts.passes.has('background') && !opts.transparent, nebula = opts.passes.has('nebula');
      if (base || nebula) {
        ctx.save();
        applyFloor(ctx, { ...view, tilt: 0, squash: 1 });
        this.drawSpace(ctx, view, look, frame, { base, nebula }, spaceParts);
        ctx.restore();
      }
      applyFloor(ctx, view);
      if (opts.passes.has('background') && !opts.transparent && view.tilt) drawTable(ctx, view, starCfg.radiusLy, look);
      if (opts.passes.has('graticule') && starCfg.grid) drawStarGrid(ctx, view, starCfg.radiusLy, look, scene!.hasReal, corewardOnMap(starCfg.frame), shownStars(scene!, starCfg).filter((s) => s.visibility === 0).slice(0, 1500).map((s): [number, number, number] | null => { const q = view.projection([s.lon, s.lat]); return q && Number.isFinite(q[0]) ? [q[0], q[1], likely ? (likely.has(s.id) ? 1 : -1) : s.rank > 0 || !s.numbered ? 1 : 0] : null; }).filter((p): p is [number, number, number] => !!p), null, labelRoom()?.all ?? null);
      if (opts.passes.has('graticule')) frameOf(look)?.under?.({ ctx, view, look, radiusLy: starCfg.radiusLy, frame, where: 'flat', written: null, coreward: corewardOnMap(starCfg.frame) });
    } else {
      applyFloor(ctx, view);
      this.drawPlanetBase(ctx, view, opts, style);
    }

    // Routes, places and regions of a star map, and the stars they may stand on.
    const shownIds = starCfg && scene ? new Set(shownStars(scene, starCfg).map((s) => s.id)) : new Set<string>();
    this.lastRoutes = []; this.lastPlaces = []; if (!view.deep) this.lastRegions = [];
    if (starCfg && look && scene && things && opts.passes.has('regions') && things.regions.length) {
      const before = labelRoom();
      this.lastRegions = this.regionPainter.draw(ctx, view, { regions: things.regions, byId: scene.byId, t, look, written: this.onSheet?.written, asDust: !!spaceParts || !!this.onSheet?.dust, part: spaceParts ? 'shapes' : undefined, named: likely, taken: before ? [...before.routes, ...before.ranges] : undefined });
    }

    const entities = new Map(world.all('entity').map((e) => [e.id, e]));
    const planned = opts.borderPlan?.plan.newPower ?? null;
    const ownColor = (v: string | null) => (v ? (v === NEW_POWER && planned ? planned.color : entities.get(v)?.color ?? '#888888') : null);
    // On a star map a power is drawn in the colour its look gives it (its own, unless the look says otherwise).
    const colorOf = (v: string | null): string | null => {
      const own = ownColor(v);
      if (!own || !look || !v) return own;
      return v === NEW_POWER || isPower(entities.get(v)) ? look.power(v, own).colour : look.tinted(own);
    };
    const labels: StarLabelInfo[] = [];

    // Draw in the same order whether everything is drawn at once or pass by pass (as exported):
    // the fills of every layer, then the borders of every layer, then the labels. Stacking the
    // exported passes in Premiere then reproduces the full picture exactly, with several layers too.
    const drawsLayers = opts.passes.has('fills') || opts.passes.has('borderGlow') || opts.passes.has('borders') || opts.passes.has('labels');
    type LayerStyle = { fillOpacity?: number; borderWidth?: number; clipToLand?: boolean };
    const prepared: Array<{ ls: LayerStyle; states: Map<number, FaceState>; tg: ReturnType<StarMapRenderer['transitionGroups']>; clip: boolean; bs: BorderScene | null; bf: BorderFrame | null; look: Look | null }> = [];
    // The stars pass needs to know who holds what even when it is drawn on its own (as exported). (D6009) So does the key, which lists the powers.
    // (D6020) And the stars' glow: a held star's light is its holder's, and a star outside known space has none.
    const needsBorders = !!starCfg && (drawsLayers || opts.passes.has('stars') || opts.passes.has('starGlow') || opts.passes.has('starNames') || opts.passes.has('legend') || !!opts.borderAids || !!focus);
    for (const layerId of drawsLayers || needsBorders ? opts.layerIds : []) {
      const layer = world.get('layer', layerId);
      if (!layer || layer.space_id !== spaceId || layer.kind !== 'partition') continue;
      let states = engine.partitionState(spaceId, layerId, t);
      const ls = parseJSON<LayerStyle>(layer.style, {});
      // A star map's borders are worked out from its held stars (see star-borders/). Those shapes then
      // stand in for the parcels of powers and neutral zones; parcels given to anything else draw as ever.
      const preview = opts.borderPreview?.layerId === layerId ? opts.borderPreview.settings : null;
      const bf = starCfg ? borderFrame(world, engine, spaceId, layerId, t, preview ? { settings: preview, coarse: 2 } : { plan: opts.borderPlan, still: opts.borderStill }) : null;
      const bs = bf?.scene ?? null;
      if (bs) {
        const covered = (v: string | null): boolean => { const e = v ? entities.get(v) : null; return !!e && (isPower(e) || isZone(e)); };
        const rest = new Map<number, FaceState>();
        for (const [face, st] of states) rest.set(face, covered(st.value) ? NOBODY : st.transition && covered(st.transition.from) ? { ...st, transition: undefined } : st);
        states = rest;
      }
      // Coastline clipping: territory ends at the coast unless the layer is set to cover the sea.
      // (A star map has no land to keep territory to, D482: the Earth's map is never laid under one.)
      const clip = false as boolean;
      // On a star map the look decides how territory is drawn (a fill strength or line width kept on the layer from before looks existed is passed over).
      prepared.push({ ls, states, tg: this.transitionGroups(view, arr, engine, states, t), clip, bs, bf, look });
    }

    this.noLand = prepared.every((p) => !(p.bs && (p.bs.powers.length || p.bs.zones.length || p.bs.strips.length || p.bs.spheres.length || p.bs.knownEdge.length)) && !p.bf?.motion && ![...p.states.values()].some((st) => st.value || st.transition?.from));
    const land = (): Path2D => new Path2D();
    const spare = (slot: number): CanvasRenderingContext2D => this.scratch(ctx, slot);
    /** The picture names are placed on: part-way through a change, the nearer of before and after (or the sliding borders themselves). */
    const named = (bf: BorderFrame | null): BorderScene | null => (bf?.motion ? bf.motion.between ?? (bf.motion.p < 0.5 ? bf.motion.from : bf.motion.to) : bf?.scene ?? null);
    if (opts.passes.has('fills')) for (const { ls, states, tg, clip, bs, bf, look: ll } of prepared) {
      // Each layer is painted fully opaque in a scratch buffer and laid onto the map once at the
      // layer's opacity: neighbouring parcels then never show seams, and fades mix correctly.
      // (A star map's worked-out territories arrive in the buffer as they will finally look, each at its own strength.)
      const lc = this.scratch(ctx);
      if (opts.matte) {
        // The matte: the power's worked-out territory on a star map, its parcels on a planet; white, at full strength.
        const m = opts.matte;
        if (bf) this.borderPainter.drawMatte(lc, view, bs, bf.motion ?? null, m, spare);
        const faces: number[] = [];
        for (const [face, st] of states) if ((tg.of.has(face) ? st.transition!.from : st.value) === m) faces.push(face);
        if (faces.length) { lc.fillStyle = '#ffffff'; lc.fill(this.groupPath(view, arr, faces), 'evenodd'); }
        for (const g of tg.groups.values()) this.drawTransition(lc, g, (v) => (v === m ? '#ffffff' : null));
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(lc.canvas as CanvasImageSource, 0, 0);
        ctx.restore();
        continue;
      }
      if (bf?.motion && ll) this.borderPainter.drawFillsMoving(lc, view, bf.motion, ll, colorOf, spare);
      else if (bs && ll) this.borderPainter.drawFills(lc, view, bs, ll, colorOf, spare);
      if (ll) lc.globalAlpha = Math.max(0.3, ll.num('territory.fill'));
      const byColor = new Map<string, number[]>();
      for (const [face, st] of states) {
        const c = colorOf(tg.of.has(face) ? st.transition!.from : st.value);
        if (!c) continue;
        const l = byColor.get(c);
        if (l) l.push(face); else byColor.set(c, [face]);
      }
      for (const [c, faces] of byColor) { lc.fillStyle = c; lc.fill(this.groupPath(view, arr, faces), 'evenodd'); }
      for (const g of tg.groups.values()) this.drawTransition(lc, g, colorOf);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = ll ? 1 : ls.fillOpacity ?? 0.78;
      ctx.drawImage(lc.canvas as CanvasImageSource, 0, 0);
      ctx.restore();
      // The advancing front is highlighted on top, at full strength.
      for (const g of tg.groups.values()) {
        if (!g.advance || !g.disc) continue;
        ctx.save();
        if (clip) ctx.clip(land());
        ctx.clip(g.changing, 'evenodd');
        ctx.strokeStyle = style.frontGlow;
        ctx.lineWidth = 2.2 * view.unit;
        ctx.shadowColor = style.frontGlow;
        ctx.shadowBlur = 10 * view.unit;
        ctx.stroke(g.disc);
        ctx.restore();
      }
    }

    // The light spilling outward from the borders of every layer, then the lines of every layer.
    if (opts.passes.has('borderGlow')) for (const { bs, bf, look: ll } of prepared) {
      if (bf?.motion && ll) this.borderPainter.drawLinesMoving(ctx, view, bf.motion, ll, colorOf, spare, 'glow');
      else if (bs && ll) this.borderPainter.drawLines(ctx, view, bs, ll, colorOf, spare, 'glow');
    }
    if (opts.passes.has('borders')) for (const { ls, states, tg, clip, bs, bf, look: ll } of prepared) {
      ctx.save();
      if (clip) ctx.clip(land());
      this.drawBorders(ctx, view, arr, states, tg, style, (ls.borderWidth ?? style.borderWidth) * u);
      ctx.restore();
      if (bf?.motion && ll) this.borderPainter.drawLinesMoving(ctx, view, bf.motion, ll, colorOf, spare, 'lines');
      else if (bs && ll) this.borderPainter.drawLines(ctx, view, bs, ll, colorOf, spare, 'lines');
    }
    if (plannedLines?.length) { ctx.save(); ctx.setTransform(frame); this.strokePlanned(ctx, view, plannedLines); ctx.restore(); }
    // Editing aids that compare today with another date.
    if (starCfg && !view.deep && (opts.borderCompare || opts.borderGhost)) for (const { bs } of prepared) {
      if (!bs) continue;
      const at = (when: Instant): BorderScene | null => { const o = borderScene(world, engine, spaceId, bs.layerId, when, { plan: opts.borderPlan }); return o && o.key !== bs.key ? o : null; };
      const then = opts.borderCompare ? at(opts.borderCompare.since) : null, ghost = opts.borderGhost ? at(opts.borderGhost) : null;
      if (then) this.borderPainter.drawCompare(ctx, view, bs, then, opts.borderCompare!.power, spare);
      if (ghost) this.borderPainter.drawGhost(ctx, view, ghost);
    }

    // The names written on territories are laid out once, whichever passes use them.
    const naming = new Map<BorderScene, { curved: CurvedName[]; flat: BorderLabel[] }>();
    const upper = look?.str('territory.nameCase') === 'upper';
    const written = (o: CurvedName | BorderLabel): PowerName => ('glyphs' in o
      ? { id: o.id, text: o.text, x: 0, y: 0, size: o.size, font: o.family, weight: o.weight, spacing: o.spacing, colour: o.colour, halo: o.halo, haloWidth: o.haloWidth, upper, boxes: o.boxes.map(onScreen) }
      : { id: o.id!, text: o.text, x: 0, y: 0, size: o.size, font: o.font!, weight: o.weight!, spacing: o.spacing ?? 0, colour: o.color!, halo: o.halo!, haloWidth: o.haloWidth!, upper, boxes: [onScreen(this.labelBox(ctx, o, style).box)] });
    /** ... at the middle of what its letters cover. */
    const placed = (n: PowerName): PowerName => { const b = n.boxes[n.boxes.length >> 1], c = n.boxes.length % 2 ? b : [...n.boxes[(n.boxes.length >> 1) - 1].slice(0, 2), ...b.slice(2)]; n.x = (c[0] + c[2]) / 2; n.y = (c[1] + c[3]) / 2; return n; };
    /** Where something lying on the map is on screen: turned and laid back with it. */
    const onScreen = (b: [number, number, number, number]): [number, number, number, number] => {
      if (view.deep || (!view.rotation && !view.tilt)) return b;
      const c = [floorToScreen(view, b[0], b[1]), floorToScreen(view, b[2], b[1]), floorToScreen(view, b[2], b[3]), floorToScreen(view, b[0], b[3])];
      return [Math.min(...c.map((q) => q[0])), Math.min(...c.map((q) => q[1])), Math.max(...c.map((q) => q[0])), Math.max(...c.map((q) => q[1]))];
    };
    this.lastPowerNames = [];
    const namesOf = (ns: BorderScene, ll: Look): { curved: CurvedName[]; flat: BorderLabel[] } => {
      let n = naming.get(ns);
      if (!n) {
        // (starmap-104) Names on territories keep clear of every named star.
        const avoid: Array<[number, number]> = scene ? shownStars(scene, starCfg!).filter((s) => s.visibility === 0 && (s.rank > 0 || !s.numbered)).slice(0, 800).map((s) => [s.x, s.y]) : [];
        const all = this.borderPainter.names(ctx, view, ns, ll, avoid, opts.naming), open = opts.naming ? [...all.curved, ...all.flat].find((o) => o.id === opts.naming) : undefined;
        // (One being written is only a place for it.)
        if (open) this.lastPowerNames.push({ ...placed(written(open)), naming: true });
        naming.set(ns, (n = open ? { curved: all.curved.filter((o) => o !== open), flat: all.flat.filter((o) => o !== open) } : all));
      }
      return n;
    };

    this.lastStarNames = [];
    // A spotlight keeps the names of what it lights: where they go is worked out even when they are not drawn here.
    // (D6009) `territory.nameUnder` (off in every classic look): the names of capitals, of major stars and those the user placed
    // do not keep clear of the names of powers, which give way to them instead (lesser names keep clear as ever); so the names' places are worked out wherever the powers' names are drawn.
    const under = !!look?.on('territory.nameUnder');
    const measureNames = (!!focus || (under && opts.passes.has('labels'))) && !!starCfg?.names;
    let nameBoxes: NamePlace[] = [];
    const upright: PassName[] = ['routes', 'stalks', 'starGlow', 'stars', 'places', 'starNames'];
    if (starCfg && look && scene && (scene.stars.length || things?.places.length) && (upright.some((p) => opts.passes.has(p)) || measureNames)) {
      const stars = shownStars(scene, starCfg);
      const lift = luminance(look.str('background.colour')) > 0.35 ? -1 : 1;
      // Who holds each star (a ring in the holder's colour, a second broken ring for an occupier or
      // rival), and which stars lie in known space (the rest are dimmed and unnamed).
      const marks: StarMarks = { rings: new Map(), known: null, stops: new Map() };
      if (opts.passes.has('stars')) this.lastStops = marks.stops!;
      // (D6018) The routes at the moment, for stars drawn by them and names that follow them.
      if (things?.routes.length) marks.travel = { routes: things.routes, t, reveal: fx?.routes };
      for (const { bs } of prepared) {
        if (!bs) continue;
        if (bs.settings.rings) for (const [id, c] of bs.claims.stars) {
          const color = c.owner && !bs.settings.powers[c.owner]?.hidden ? colorOf(c.owner) : null;
          if (color) marks.rings.set(id, { color: toned(color, 0.25 * lift), second: colorOf(c.occupier ?? c.rival) ?? undefined, dotted: !c.occupier });
        }
        if (bs.knownStars) marks.known = marks.known ? new Set([...marks.known, ...bs.knownStars]) : bs.knownStars;
      }
      // Star names keep clear of the names written on territories, whether or not those are drawn in
      // this picture (so the star-names pass of an export matches the full picture exactly).
      // (Those lie on the map, so the room they take is found on screen.)
      const taken: Array<[number, number, number, number]> = [];
      if ((opts.passes.has('starNames') || measureNames) && starCfg.names) for (const { bf, look: ll } of prepared) {
        const ns = named(bf);
        if (!ns || !ll || !ns.settings.names) continue;
        const n = namesOf(ns, ll);
        for (const c of n.curved) taken.push(...c.boxes.map(onScreen));
        for (const l of n.flat) taken.push(onScreen(this.labelBox(ctx, l, style).box));
      }
      const types = routeTypesOf(starCfg.routeTypes);
      const placing = things ? { places: things.places, byId: scene.byId, stars: scene.stars, shown: shownIds, t, look, named: likely, taken: labelRoom()?.routes } : null;
      // Everything here stands upright, straight on the frame, each thing at its own place on screen.
      ctx.save();
      ctx.setTransform(frame);
      if (opts.passes.has('routes') && things?.routes.length) this.lastRoutes = drawRoutes(ctx, view, { routes: things.routes, byId: scene.byId, shown: shownIds, t, look, types, halo: look.str('names.halo'), reveal: fx?.routes, named: likely });
      const drawn = opts.showHiddenStars ? shownStars(scene, starCfg, true) : stars;
      if (opts.passes.has('stalks')) {
        if (view.tilt && (starCfg.slab !== 'off' || starCfg.slice)) drawLayerEdges(ctx, view, starCfg, look);
        drawStars(ctx, view, drawn, scene, starCfg, look, marks, 'stalks');
      }
      // (D6005) Stars as lights: their halos and their cores are two layers of Deep space, laid under the classic marks.
      const lights = deepLayers && look.kind('stars') === 'lights' && (opts.passes.has('starGlow') || opts.passes.has('stars'))
        ? this.spaceHost!.lights(drawn.map((q) => ({ x: q.x, y: q.y, height: q.height, absMag: q.absMag, cls: q.cls, shown: starShines(q, starCfg, marks), own: starLookOf(look, scene, q) }))) : null;
      // (D6016) The stars' light could not be drawn after all (the card was lost twice over): the picture is not Deep space's, and whoever makes it is told.
      if (deepLayers && !lights && look.kind('stars') === 'lights' && (opts.passes.has('starGlow') || opts.passes.has('stars'))) { this.lastDeepSpace = false; if (this.oneLook && opts.deepSpace?.out) throw new Error(TWO_LOOKS); }
      if (opts.passes.has('starGlow')) {
        if (lights?.glow) laySpace(ctx, view, frame, lights, 'glow');
        drawStars(ctx, view, drawn, scene, starCfg, look, marks, 'glow');
      }
      if (opts.passes.has('stars')) {
        if (lights?.cores) laySpace(ctx, view, frame, lights, 'cores');
        drawStars(ctx, view, drawn, scene, starCfg, look, marks, 'body');
      }
      if (opts.passes.has('places') && placing) { drawRanges(ctx, view, placing); this.lastPlaces = drawPlaces(ctx, view, placing); }
      if ((opts.passes.has('starNames') || measureNames) && starCfg.names) {
        const writes = opts.passes.has('starNames'), arriving = fx?.starNames ?? null;
        nameBoxes = drawStarNames(ctx, view, stars, scene, starCfg, look, marks.known, under ? [] : taken, { ...(under ? { lesser: taken } : {}), measure: !writes, alphaOf: arriving ? (id) => cueShare(arriving, id) : undefined, holders: marks.rings, travel: marks.travel });
        if (writes) this.lastStarNames = nameBoxes;
      }
      ctx.restore();
    }

    if (opts.borderAids && !view.deep) for (const { bs } of prepared) if (bs) this.borderPainter.drawAids(ctx, view, bs, opts.borderAids, colorOf);

    const curved: CurvedName[] = [];
    // (D6006) Over real dust a nebula's or a rift's name is written here, above the stars' light.
    if (spaceParts && starCfg && look && scene && things && opts.passes.has('labels') && things.regions.length && !view.deep) { const before = labelRoom(); this.regionPainter.draw(ctx, view, { regions: things.regions, byId: scene.byId, t, look, asDust: true, part: 'dustNames', named: likely, taken: before ? [...before.routes, ...before.ranges] : undefined }); }
    if (opts.passes.has('labels')) for (const { states, clip, bf, look: ll } of prepared) {
      labels.push(...standing(view, this.layerLabels(view, arr, states, entities, null)));
      const ns = named(bf);
      if (ns && ll) { const n = namesOf(ns, ll); curved.push(...n.curved); labels.push(...n.flat); }
    }

    if (opts.passes.has('labels')) {
      // A shot can bring the names of territories on: they keep their places while they are not there.
      const arriving = fx?.territoryNames ?? null;
      const shown = arriving === null ? 1 : arriving;
      if (shown > 0) {
        // (D6009) Under the stars' names: written apart, and cleared wherever a star's name stands, with a little room.
        const over = under ? nameBoxes.filter((n) => n.over) : [];
        const g = over.length ? this.scratch(ctx, 9) : ctx;
        for (const c of curved) this.borderPainter.drawCurved(g, shown < 1 ? { ...c, opacity: c.opacity * shown } : c);
        const flat = this.drawLabels(g, shown < 1 ? labels.map((l) => ({ ...l, opacity: (l.opacity ?? 1) * shown })) : labels, style, u, curved.flatMap((c) => c.boxes));
        if (g !== ctx) {
          // (The power's letters give way to the star name's own letters and their edge, not to a whole box: they stay read round it.)
          g.setTransform(frame); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.strokeStyle = '#000';
          g.textBaseline = 'middle'; g.textAlign = 'left'; g.lineJoin = 'round';
          for (const { ink } of over) {
            if (!ink) continue;
            g.font = ink.font; g.lineWidth = ink.line + 1.5 * u;
            if ('letterSpacing' in g) g.letterSpacing = `${ink.spacing.toFixed(2)}px`;
            g.strokeText(ink.text, ink.x, ink.y); g.fillText(ink.text, ink.x, ink.y);
          }
          if ('letterSpacing' in g) g.letterSpacing = '0px';
          ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(g.canvas as CanvasImageSource, 0, 0); ctx.restore();
        }
        if (starCfg && !this.onSheet) this.lastPowerNames.push(...[...curved, ...flat.filter((l) => l.id)].map((o) => placed(written(o as CurvedName | BorderLabel))));
      }
    }
    this.lastLabels = [...curved.map((c): StarLabelInfo => ({ text: c.text, x: c.x, y: c.y, size: c.size, color: c.colour, major: true })), ...labels];
    ctx.restore();

    // A shot's spotlight: what is chosen stays as it is, the rest of the map fades toward the
    // background and loses its colour. Worked out the same way for every layer, so that the layers
    // of an export still stack to the full picture. The legend and callouts are never dimmed.
    if (focus && look && scene && starCfg) {
      const boxes = new Map<string, Box>(nameBoxes.map((n) => [n.id, n.box]));
      const scenes = prepared.map(({ bf }) => named(bf)).filter((x): x is BorderScene => !!x);
      this.applyFocus(ctx, frame, focus, look.str('background.colour'), u, (m, f) => {
        // Every lit shape is grown by half the soft edge, so what is chosen is lit right to its edge and the
        // light fades out beyond it.
        const grow = Math.max(0, f.soft) * u / 2;
        const lit = new Map<string, number>();
        for (const id of f.stars) lit.set(id, f.radius * u);
        if (view.deep) this.lightSheet(m, frame, view, Math.max(starCfg.radiusLy * 1.15 + 4, reachOf(scene.stars, things)), scenes, f.powers, grow);
        for (const power of f.powers) {
          m.save();
          applyFloor(m, view);
          m.lineWidth = 2 * grow; m.lineJoin = 'round';
          if (!view.deep) for (const ns of scenes) {
            const path = this.borderPainter.territoryOf(view, ns, power);
            if (!path) continue;
            m.fill(path, 'evenodd');
            if (grow > 0) m.stroke(path);
          }
          m.restore();
          // The power's own stars, which stand above its territory in the tilt view.
          for (const ns of scenes) for (const [id, c] of ns.claims.stars) if (c.owner === power && !lit.has(id)) lit.set(id, Math.max(14 * u, f.radius * 0.4 * u));
        }
        for (const [id, r] of lit) {
          const st = scene.byId.get(id);
          const pt = st ? starPoint(view, st) : null;
          if (!st || !pt) continue;
          m.beginPath(); m.arc(pt[0], pt[1], r + grow, 0, Math.PI * 2); m.fill();
          if (view.tilt) {
            const foot = standingPoint(view, st.x, st.y, 0);
            if (foot) { m.lineWidth = 8 * u + 2 * grow; m.lineCap = 'round'; m.beginPath(); m.moveTo(foot[0], foot[1]); m.lineTo(pt[0], pt[1]); m.stroke(); }
          }
          const b = boxes.get(id), e = 5 * u + grow;
          if (b) m.fillRect(b[0] - e, b[1] - e, b[2] - b[0] + 2 * e, b[3] - b[1] + 2 * e);
        }
      });
    }

    // The furniture of a star map sits in the frame itself, never turned with the map.
    if (starCfg && look && things && opts.passes.has('legend')) {
      const powers: Array<{ name: string; colour: string }> = [];
      for (const { bs } of prepared) for (const p of bs?.powers ?? []) if (!p.hidden && !powers.some((q) => q.name === p.name)) powers.push({ name: p.name, colour: colorOf(p.id) ?? p.color });
      const furniture = {
        title: starCfg.title, subtitle: starCfg.subtitle, powers, routes: things.routes, places: things.places, regions: things.regions,
        types: routeTypesOf(starCfg.routeTypes), t, look, real: !!scene?.hasReal, coreward: corewardOnMap(starCfg.frame),
        panels: [] as Array<[number, number, number, number]>,
        radiusLy: starCfg.radiusLy, ranks: starsKeyed(look) && scene ? standings(shownStars(scene, starCfg)) : undefined, shown: scene ? shownStars(scene, starCfg) : undefined,
        // (D6015) Two of the map's own facts for a frame that writes them: how many stars are shown now, and whether the map has dated events.
        starCount: scene ? shownStars(scene, starCfg).filter((q) => q.visibility !== 2).length : undefined,
        dated: world.all('event').some((e) => !isBaseEvent(e.id) && !undated(e)), dateShown: !!opts.dateShown, byId: scene?.byId,
      };
      drawFrame(ctx, view, furniture);
      drawFurniture(ctx, view, furniture);
      this.lastPanels = framed(look) ? { inset: frameRoom(look) * view.unit, panels: furniture.panels, hand: dateHand(look) } : null;
      this.lastFurniture = furniture.panels;
    }
    // Callouts, over everything on the map, pointing at what moves with the camera.
    if (fx?.callouts.length && look && scene && opts.passes.has('callouts')) drawCallouts(ctx, view, fx.callouts, scene.byId, things?.places ?? [], look);
    if (deepLayers) this.spaceHost!.finish();
  }

  /** (D6000) The sheets of a map seen in 3D, drawn where they are not kept, and laid in space. Returns where its regions are on the picture. */
  /**
   * (D6004) Space itself, behind everything, on the flat map and in 3D: a look chooses how it is drawn
   * (`space.kind`). Another drawing is one more case here.
   */
  private drawSpace(ctx: CanvasRenderingContext2D, view: View, look: Look, frame: DOMMatrix, parts: { base: boolean; nebula: boolean }, space: SpaceLayers | null): void {
    switch (look.kind('space')) {
      // (D6005) Deep space: the far sky is the first layer, the dust with its light the second (star-space.ts).
      case 'deep':
        if (!space) { this.backdrop.draw(ctx, view, look, frame, parts); break; }
        if (parts.base) {
          // (Under a picture slid along from another view, where it does not reach.)
          if (space.approximate) { ctx.save(); ctx.setTransform(frame); ctx.fillStyle = look.str('background.edge'); ctx.fillRect(0, 0, view.width, view.height); ctx.restore(); }
          laySpace(ctx, view, frame, space, 'sky');
        }
        if (parts.nebula) laySpace(ctx, view, frame, space, 'dust');
        break;
      // (D6011) Every other ground is in the templates' table (star-templates.ts); one it does not know is the classic background.
      default: drawGround(look.kind('space'), { ctx, view, look, frame, parts, classic: () => this.backdrop.draw(ctx, view, look, frame, parts) });
    }
  }

  private laySheets(ctx: CanvasRenderingContext2D, frame: DOMMatrix, view: View, world: World, engine: Engine, spaceId: string, t: Instant, opts: RenderOptions, reach: number, table: number, dust: boolean, coarse: boolean): DrawnRegion[] {
    const fine = Math.hypot(frame.a, frame.b) || 1, most = Math.max(6e6, 2.2 * ctx.canvas.width * ctx.canvas.height);
    const wanted = sheetFor(view, reach, fine, most);
    let regions: DrawnRegion[] = [];
    this.lastApproximate = coarse;
    // What a sheet shows, but for where it is seen from. (What is being tried by hand is drawn anew every time.)
    const { passes, shot: _shot, moving, borderPlan, borderPreview, basemap: _b, plan: _plan, naming: _naming, deepSpace: _deep, ...rest } = opts;
    const says = JSON.stringify([spaceId, world.revision, rest, table, dust, t]);
    if (wanted) SHEETS.forEach((of, i) => {
      const now = of.filter((p) => passes.has(p) && !(p === 'background' && opts.transparent));
      const aids = i === 2 && !!(opts.borderAids || opts.borderCompare || opts.borderGhost);
      if (!now.length && !aids) return;
      let kept = this.sheets[i];
      const key = `${world.revision}|${now}|${i ? says : JSON.stringify([spaceId, rest.lookPreview, rest.lookTheme, rest.lookOver, rest.style, table])}`;
      const tried = i === 2 && !!(borderPlan || borderPreview);
      const unit = sheetView(view, wanted).unit, exact = !!kept && !tried && kept.key === key && kept.unit === unit && sameSheet(kept.sheet, wanted);
      const close = !exact && !!moving && !!kept && !tried && kept.key === key && sheetDoes(kept.sheet, kept.unit, view, reach, fine);
      if (close) this.lastApproximate = true;
      if (!kept || !(exact || close)) {
        const { w, h } = wanted;
        if (!kept) kept = this.sheets[i] = { renderer: new StarMapRenderer(), canvas: new OffscreenCanvas(w, h), key: '', sheet: wanted, unit, stamp: 0, written: [], regions: [], bare: false };
        if (kept.canvas.width !== w || kept.canvas.height !== h) { kept.canvas.width = w; kept.canvas.height = h; }
        const g = kept.canvas.getContext('2d') as unknown as CanvasRenderingContext2D, r = kept.renderer;
        g.setTransform(1, 0, 0, 1, 0, 0);
        r.onSheet = { table, written: [], dust };
        r.render(g, sheetView(view, wanted), world, engine, spaceId, t, { ...opts, passes: new Set(now), shot: null, ...(i === 2 ? {} : { borderAids: null, borderCompare: null, borderGhost: null }) });
        Object.assign(kept, { key: tried ? '' : key, sheet: wanted, unit, stamp: ++sheetStamp, written: r.onSheet.written, regions: r.lastRegions, bare: i === 1 ? !r.lastRegions.length : i === 2 && !aids && r.noLand });
      }
      if (!kept.bare) laySheet(ctx, view, frame, kept.canvas, kept.stamp, kept.sheet);
      drawWritten(ctx, view, kept.sheet, kept.written);
      if (kept.regions.length) {
        const s = kept.sheet;
        regions = kept.regions.map((r) => ({ id: r.id, ring: r.ring.map(([x, y]) => deepPoint(view, s.x + x / s.px, s.y - y / s.px, 0)).filter((q) => !!q).map((q): [number, number] => [q[0], q[1]]) }));
      }
    });
    return regions;
  }

  /** (D6000) The land of the powers a spotlight lights on a map seen in 3D, grown by its soft edge, laid in space. */
  private lightSheet(m: CanvasRenderingContext2D, frame: DOMMatrix, view: View, reach: number, scenes: BorderScene[], powers: string[], grow: number): void {
    const s = powers.length ? sheetFor(view, reach, 1, 2e6) : null;
    if (!s) return;
    const v = sheetView(view, s), canvas = new OffscreenCanvas(s.w, s.h), g = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
    g.fillStyle = g.strokeStyle = '#000';
    g.lineWidth = (2 * grow * v.unit) / view.unit; g.lineJoin = 'round';
    for (const ns of scenes) for (const power of powers) {
      const path = this.sheetPainter.territoryOf(v, ns, power);
      if (path) { g.fill(path, 'evenodd'); if (grow > 0) g.stroke(path); }
    }
    laySheet(m, view, frame, canvas, ++sheetStamp, s);
  }
  private sheetPainter = new StarBorderPainter();

  /**
   * Dims everything drawn so far outside the spotlights of a shot. Each spotlight is a picture of how
   * much to dim (its strength, less what it lights, softly edged); the pictures combine so that two
   * spotlights crossing over light both. The dimmed picture is the drawing with its colour taken away
   * and faded toward the background, mixed in only where the spotlight dims. Every step is a plain
   * weighted sum of the picture, so dimming each exported layer and stacking them gives the same as
   * dimming the full picture.
   */
  private applyFocus(ctx: CanvasRenderingContext2D, frame: DOMMatrix, focus: FocusEffect[], background: string, unit: number, shapes: (m: CanvasRenderingContext2D, f: FocusEffect) => void): void {
    const w = ctx.canvas.width, h = ctx.canvas.height;
    const px = Math.hypot(frame.a, frame.b) || 1;
    const amount = this.scratch(ctx, 6);
    amount.setTransform(1, 0, 0, 1, 0, 0);
    let dim = 0, grey = 0;
    for (const f of focus) {
      const cue = this.scratch(ctx, 7);
      cue.setTransform(1, 0, 0, 1, 0, 0);
      cue.fillStyle = `rgba(0,0,0,${Math.max(0, Math.min(1, f.strength)).toFixed(4)})`;
      cue.fillRect(0, 0, w, h);
      cue.globalCompositeOperation = 'destination-out';
      // A blur a quarter of the soft edge wide, over shapes grown by half of it: lit to the edge, dark beyond the soft edge.
      if (f.soft > 0) cue.filter = `blur(${((f.soft * unit * px) / 4).toFixed(2)}px)`;
      cue.setTransform(frame);
      cue.fillStyle = '#000';
      cue.strokeStyle = '#000';
      shapes(cue, f);
      cue.filter = 'none';
      cue.setTransform(1, 0, 0, 1, 0, 0);
      cue.globalCompositeOperation = 'source-over';
      amount.drawImage(cue.canvas as CanvasImageSource, 0, 0);
      dim = Math.max(dim, f.dim);
      grey = Math.max(grey, f.grey);
    }
    const rest = this.scratch(ctx, 8);
    rest.setTransform(1, 0, 0, 1, 0, 0);
    if (grey > 0) rest.filter = `grayscale(${Math.min(1, grey).toFixed(4)})`;
    rest.drawImage(ctx.canvas as CanvasImageSource, 0, 0);
    rest.filter = 'none';
    if (dim > 0) {
      rest.globalCompositeOperation = 'source-atop';
      rest.fillStyle = rgba(background, Math.min(1, dim));
      rest.fillRect(0, 0, w, h);
    }
    rest.globalCompositeOperation = 'destination-in';
    rest.drawImage(amount.canvas as CanvasImageSource, 0, 0);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(amount.canvas as CanvasImageSource, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(rest.canvas as CanvasImageSource, 0, 0);
    ctx.restore();
  }

  /** The base of a planet's map: ocean, grid, and Earth's geography where the world shows it. */
  private drawPlanetBase(ctx: CanvasRenderingContext2D, view: View, opts: RenderOptions, style: StarMapStyle): void {
    if (opts.passes.has('background') && !opts.transparent) {
      ctx.fillStyle = style.ocean;
      ctx.fill(new Path2D(geoPath(view.projection)({ type: 'Sphere' }) ?? ''));
    }
    if (opts.passes.has('graticule')) {
      ctx.strokeStyle = style.graticule;
      ctx.lineWidth = 0.8 * view.unit;
      ctx.stroke(new Path2D(geoPath(view.projection)(geoGraticule10()) ?? ''));
    }
  }

  private groupCache = new Map<string, Path2D>();

  /**
   * One path for a group of parcels drawn in the same colour. Reused while the group is unchanged
   * (between events, every frame of a scrub or a shot reuses it), rebuilt when parcels change hands.
   */
  private groupPath(view: View, arr: Arrangement, faces: number[]): Path2D {
    let h1 = 0x811c9dc5, h2 = 0x01000193;
    for (const f of faces) { h1 = Math.imul(h1 ^ f, 16777619) >>> 0; h2 = Math.imul(h2 + f, 2246822519) >>> 0; }
    const key = `${view.key}|${arr.spaceId}|${arr.revision}|${faces.length}|${h1}|${h2}`;
    let p = this.groupCache.get(key);
    if (!p) {
      p = new Path2D();
      for (const f of faces) p.addPath(this.facePath(view, arr, f));
      if (this.groupCache.size > 400) this.groupCache.clear();
      this.groupCache.set(key, p);
    }
    return p;
  }

  /** Parcels that are part of an animated change at this moment, grouped by the change they belong to. */
  private transitionGroups(view: View, arr: Arrangement, engine: Engine, states: Map<number, FaceState>, t: Instant): { groups: Map<string, TransitionGroup>; of: Map<number, TransitionGroup> } {
    const groups = new Map<string, TransitionGroup>(), of = new Map<number, TransitionGroup>();
    for (const [face, st] of states) {
      const spec = st.assignment?.transition;
      if (!st.transition || !spec) continue;
      const key = st.assignment!.effectId;
      let g = groups.get(key);
      if (!g) {
        const advance = spec.style === 'advance' && !!spec.origin;
        g = { a: st.assignment!, faces: [], states: [], advance, progress: st.transition.progress, disc: null, region: new Path2D(), changing: new Path2D() };
        if (advance) {
          const r = (engine.frontRadius(st.assignment!, t) * 180) / Math.PI;
          if (r > 0) {
            const circle = geoCircle().center(toLonLat(spec.origin!)).radius(Math.min(r, 179.9)).precision(0.5)();
            g.disc = new Path2D(geoPath(view.projection)(circle) ?? '');
          }
        }
        groups.set(key, g);
      }
      g.faces.push(face);
      g.states.push(st);
      of.set(face, g);
      const path = this.facePath(view, arr, face);
      g.region.addPath(path);
      if ((st.transition.from ?? '') !== (st.value ?? '')) g.changing.addPath(path);
    }
    return { groups, of };
  }

  /**
   * Paint a change in progress over the previous owners (already painted), in the opaque layer
   * buffer: an advancing front fills the reached area with the new owner; a fade mixes the new
   * owner in. Territory that becomes nobody's is erased from the layer, never from the map below.
   */
  private drawTransition(lc: CanvasRenderingContext2D, g: TransitionGroup, colorOf: (v: string | null) => string | null): void {
    const toColor = colorOf(g.a.value);
    const shape = g.advance ? g.disc : g.changing;
    if (!shape) return; // the front has not reached anything yet
    lc.save();
    if (g.advance) lc.clip(g.changing, 'evenodd');
    else lc.globalAlpha = Math.min(1, Math.max(0, g.progress));
    if (toColor) lc.fillStyle = toColor;
    else { lc.globalCompositeOperation = 'destination-out'; lc.fillStyle = '#000'; }
    lc.fill(shape, 'evenodd');
    lc.restore();
  }

  private scratchCtxs: Array<CanvasRenderingContext2D | undefined> = [];

  /** A cleared buffer the size of the target, with the target's current transform. Slot 0 is the layer's own buffer; the others are spares used while a change of border is drawn. */
  private scratch(ctx: CanvasRenderingContext2D, slot = 0): CanvasRenderingContext2D {
    const w = ctx.canvas.width, h = ctx.canvas.height;
    let sc = this.scratchCtxs[slot];
    if (!sc || sc.canvas.width !== w || sc.canvas.height !== h) {
      const canvas = new OffscreenCanvas(w, h);
      // Match the target's memory placement so copying between them stays cheap.
      const willReadFrequently = !!ctx.getContextAttributes?.().willReadFrequently;
      sc = this.scratchCtxs[slot] = canvas.getContext('2d', { willReadFrequently }) as unknown as CanvasRenderingContext2D;
    }
    sc.setTransform(1, 0, 0, 1, 0, 0);
    sc.globalAlpha = 1;
    sc.globalCompositeOperation = 'source-over';
    sc.filter = 'none';
    sc.clearRect(0, 0, w, h);
    sc.setTransform(ctx.getTransform());
    return sc;
  }

  /**
   * Borders are drawn where neighbouring parcels have different owners. During an animated change
   * they follow the animation: inside the advancing front the new owners decide, outside it the
   * previous owners do, and the front itself is the moving border. Fades cross-fade the two sets.
   */
  private drawBorders(
    ctx: CanvasRenderingContext2D, view: View, arr: Arrangement, states: Map<number, FaceState>,
    tg: { groups: Map<string, TransitionGroup>; of: Map<number, TransitionGroup> }, style: StarMapStyle, width: number,
  ): void {
    const differs = (x: string | null, y: string | null) => (x ?? '') !== (y ?? '');
    const plain: number[][][] = [];
    const inside = new Map<TransitionGroup, number[][][]>(), outside = new Map<TransitionGroup, number[][][]>();
    const add = (m: Map<TransitionGroup, number[][][]>, g: TransitionGroup, line: number[][]) => { let l = m.get(g); if (!l) m.set(g, (l = [])); l.push(line); };
    for (const s of arr.segments.values()) {
      const a = states.get(s.left_face), b = states.get(s.right_face);
      if (!a || !b) continue;
      const ga = tg.of.get(s.left_face), gb = tg.of.get(s.right_face);
      const now = differs(a.value, b.value);
      const before = ga || gb ? differs(ga ? a.transition!.from : a.value, gb ? b.transition!.from : b.value) : now;
      if (!now && !before) continue;
      const va = arr.vertices.get(s.a)!, vb = arr.vertices.get(s.b)!;
      const line = [[va.lon / E7, va.lat / E7], [vb.lon / E7, vb.lat / E7]];
      // Unaffected by any animation, a border both before and after, or where two animations meet.
      if ((!ga && !gb) || (now && before) || (ga && gb && ga !== gb)) { plain.push(line); continue; }
      add(now ? inside : outside, (ga ?? gb)!, line);
    }
    const path = (lines: number[][][]) => new Path2D(geoPath(view.projection)({ type: 'MultiLineString', coordinates: lines }) ?? '');
    ctx.save();
    ctx.strokeStyle = style.border;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (plain.length) ctx.stroke(path(plain));
    for (const g of tg.groups.values()) {
      const ins = inside.get(g), outs = outside.get(g);
      if (g.advance) {
        if (!g.disc) { if (outs) ctx.stroke(path(outs)); continue; }
        if (ins) { ctx.save(); ctx.clip(g.disc, 'evenodd'); ctx.stroke(path(ins)); ctx.restore(); }
        if (outs) { ctx.save(); ctx.clip(outsideOf(g.disc), 'evenodd'); ctx.stroke(path(outs)); ctx.restore(); }
        ctx.save(); ctx.clip(g.changing, 'evenodd'); ctx.stroke(g.disc); ctx.restore();
      } else {
        if (ins) { ctx.globalAlpha = g.progress; ctx.stroke(path(ins)); }
        if (outs) { ctx.globalAlpha = 1 - g.progress; ctx.stroke(path(outs)); }
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }

  private landCache = new WeakMap<Arrangement, { rev: number; mask: LandMask; faces: Map<number, LandSample> }>();

  /**
   * The part of a parcel that is on land, as a grid of sample points (each standing for an equal share
   * of the parcel's area). Cached until the parcel map changes.
   */
  private landSample(arr: Arrangement, face: number, mask: LandMask): LandSample {
    let c = this.landCache.get(arr);
    if (!c || c.rev !== arr.revision || c.mask !== mask) { c = { rev: arr.revision, mask, faces: new Map() }; this.landCache.set(arr, c); }
    let s = c.faces.get(face);
    if (s) return s;
    const g = this.faceGeo(arr, face);
    const rings = (g.geo as GeoJSON.Polygon).coordinates ?? [];
    let w = Infinity, so = Infinity, e = -Infinity, n = -Infinity;
    for (const r of rings) for (const [x, y] of r) { if (x < w) w = x; if (x > e) e = x; if (y < so) so = y; if (y > n) n = y; }
    const N = 10, pts: number[] = [];
    let inside = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const p: [number, number] = [w + ((i + 0.5) / N) * (e - w), so + ((j + 0.5) / N) * (n - so)];
      if (!insideGeo(g.geo, p)) continue;
      inside++;
      if (mask.onLand(p[0], p[1])) pts.push(p[0], p[1]);
    }
    if (inside === 0) { // a thin sliver the grid missed: judge it by its centre
      inside = 1;
      if (mask.onLand(g.centroid[0], g.centroid[1])) pts.push(g.centroid[0], g.centroid[1]);
    }
    // Unit vectors of the samples and their sum, so labels need no trigonometry per frame.
    const vec = new Float64Array((pts.length / 2) * 3);
    const sum: [number, number, number] = [0, 0, 0];
    for (let i = 0, k = 0; i < pts.length; i += 2, k += 3) {
      const lon = (pts[i] * Math.PI) / 180, lat = (pts[i + 1] * Math.PI) / 180;
      vec[k] = Math.cos(lat) * Math.cos(lon); vec[k + 1] = Math.cos(lat) * Math.sin(lon); vec[k + 2] = Math.sin(lat);
      sum[0] += vec[k]; sum[1] += vec[k + 1]; sum[2] += vec[k + 2];
    }
    s = { pts, vec, sum, weight: g.area / inside, land: (g.area * (pts.length / 2)) / inside };
    c.faces.set(face, s);
    return s;
  }

  private layerLabels(view: View, arr: Arrangement, states: Map<number, FaceState>, entities: Map<string, { name: string }>, mask: LandMask | null = null): StarLabelInfo[] {
    if (mask) return this.landLabels(view, arr, states, entities, mask);
    const byOwner = new Map<string, { area: number; sx: number; sy: number; sz: number; best: FaceGeo | null }>();
    const bestArea = new Map<string, number>();
    // During an animated change a parcel counts partly for its previous owner and partly for its new
    // one, in proportion to how far the change has progressed, so labels glide instead of jumping.
    const add = (v: string | null, g: FaceGeo, weight: number) => {
      if (!v || weight <= 0) return;
      const area = g.area * weight;
      let o = byOwner.get(v);
      if (!o) byOwner.set(v, (o = { area: 0, sx: 0, sy: 0, sz: 0, best: null }));
      const [lon, lat] = g.centroid.map((d) => (d * Math.PI) / 180);
      o.sx += area * Math.cos(lat) * Math.cos(lon); o.sy += area * Math.cos(lat) * Math.sin(lon); o.sz += area * Math.sin(lat);
      o.area += area;
      if (!o.best || area > (bestArea.get(v) ?? 0)) { o.best = g; bestArea.set(v, area); }
    };
    for (const [face, st] of states) {
      const g = this.faceGeo(arr, face);
      if (g.area <= 0 || g.area > 2 * Math.PI) continue;
      if (st.transition) {
        const p = Math.min(1, Math.max(0, st.transition.progress));
        add(st.transition.from, g, 1 - p);
        add(st.value, g, p);
      } else add(st.value, g, 1);
    }
    const out: StarLabelInfo[] = [];
    const scale = view.projection.scale();
    for (const [id, o] of byOwner) {
      const name = entities.get(id)?.name;
      if (!name || !o.best) continue;
      const len = Math.hypot(o.sx, o.sy, o.sz);
      let pos: [number, number] = o.best.centroid;
      if (len > 1e-12) {
        const c: [number, number] = [Math.atan2(o.sy, o.sx) * 180 / Math.PI, Math.asin(o.sz / len) * 180 / Math.PI];
        // use the weighted centre only when it lies inside the owner's largest piece of territory
        if (insideGeo(o.best.geo, c)) pos = c;
      }
      const p = view.projection(pos);
      if (!p) continue;
      const size = Math.max(10 * view.unit, Math.min(44 * view.unit, Math.sqrt(o.area) * scale * 0.18));
      out.push({ text: name, x: p[0], y: p[1], size });
    }
    return out;
  }

  /**
   * Labels for a layer clipped at the coast: placed and sized from the land part of each territory
   * only, so they never sit over the sea. A territory entirely at sea has no label.
   */
  private landLabels(view: View, arr: Arrangement, states: Map<number, FaceState>, entities: Map<string, { name: string }>, mask: LandMask): StarLabelInfo[] {
    type Acc = { area: number; sx: number; sy: number; sz: number; samples: LandSample[]; best: FaceGeo | null; bestLand: number };
    const byOwner = new Map<string, Acc>();
    const add = (v: string | null, face: number, weight: number) => {
      if (!v || weight <= 0) return;
      const s = this.landSample(arr, face, mask);
      if (!s.pts.length) return;
      let o = byOwner.get(v);
      if (!o) byOwner.set(v, (o = { area: 0, sx: 0, sy: 0, sz: 0, samples: [], best: null, bestLand: 0 }));
      const wt = s.weight * weight;
      o.sx += wt * s.sum[0]; o.sy += wt * s.sum[1]; o.sz += wt * s.sum[2];
      o.area += s.land * weight;
      o.samples.push(s);
      if (s.land * weight > o.bestLand) { o.bestLand = s.land * weight; o.best = this.faceGeo(arr, face); }
    };
    for (const [face, st] of states) {
      const g = this.faceGeo(arr, face);
      if (g.area <= 0 || g.area > 2 * Math.PI) continue;
      if (st.transition) {
        const p = Math.min(1, Math.max(0, st.transition.progress));
        add(st.transition.from, face, 1 - p);
        add(st.value, face, p);
      } else add(st.value, face, 1);
    }
    const out: StarLabelInfo[] = [];
    const scale = view.projection.scale();
    for (const [id, o] of byOwner) {
      const name = entities.get(id)?.name;
      const len = Math.hypot(o.sx, o.sy, o.sz);
      if (!name || !o.best || len < 1e-12) continue;
      const ux = o.sx / len, uy = o.sy / len, uz = o.sz / len;
      let pos: [number, number] = [Math.atan2(uy, ux) * 180 / Math.PI, Math.asin(uz) * 180 / Math.PI];
      // The weighted centre, when it is on land inside the largest land piece (labels glide during
      // animations); otherwise the land sample nearest to it.
      if (!(mask.onLand(pos[0], pos[1]) && insideGeo(o.best.geo, pos))) {
        let bestDot = -2;
        for (const s of o.samples) for (let i = 0, k = 0; i < s.pts.length; i += 2, k += 3) {
          const d = ux * s.vec[k] + uy * s.vec[k + 1] + uz * s.vec[k + 2];
          if (d > bestDot) { bestDot = d; pos = [s.pts[i], s.pts[i + 1]]; }
        }
      }
      const p = view.projection(pos);
      if (!p) continue;
      const size = Math.max(10 * view.unit, Math.min(44 * view.unit, Math.sqrt(o.area) * scale * 0.18));
      out.push({ text: name, x: p[0], y: p[1], size });
    }
    return out;
  }

  private drawLabels(ctx: CanvasRenderingContext2D, labels: StarLabelInfo[], style: StarMapStyle, u: number, taken: Array<[number, number, number, number]> = []): StarLabelInfo[] {
    const placed: Array<[number, number, number, number]> = [...taken], drawn: StarLabelInfo[] = [];
    const sorted = [...labels].sort((a, b) => b.size - a.size || a.text.localeCompare(b.text));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const spaced = 'letterSpacing' in ctx;
    for (const l of sorted) {
      const { box, gap } = this.labelBox(ctx, l, style);
      if (placed.some((b) => !(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]))) continue;
      placed.push(box); drawn.push(l);
      if (spaced) ctx.letterSpacing = `${gap.toFixed(2)}px`;
      ctx.globalAlpha = l.opacity ?? 1;
      if (l.haloWidth !== 0) {
        ctx.lineWidth = l.haloWidth !== undefined ? Math.max(1.5, l.size * 0.3 * l.haloWidth) : Math.max(2, l.size * 0.16);
        ctx.strokeStyle = l.halo ?? style.labelHalo;
        ctx.strokeText(l.text, l.x + gap / 2, l.y);
      }
      ctx.fillStyle = l.color ?? style.labelColor;
      ctx.fillText(l.text, l.x + gap / 2, l.y);
    }
    ctx.globalAlpha = 1;
    if (spaced) ctx.letterSpacing = '0px';
    void u;
    return drawn;
  }

  /** (D672) The borders of a plan: broken lines, as on every map (MapRenderer.strokePlanned), wherever they lie on the picture. */
  private strokePlanned(ctx: CanvasRenderingContext2D, view: View, borders: NonNullable<RenderOptions['plan']>['borders']): void {
    const path = new Path2D(), k = Math.max(1, view.unit);
    for (const line of borders) {
      let on = false;
      for (const [lon, lat] of line) {
        const p = lonLatToScreen(view, lon, lat);
        if (p) { if (on) path.lineTo(p[0], p[1]); else path.moveTo(p[0], p[1]); }
        on = !!p;
      }
    }
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(8,13,20,0.78)'; ctx.lineWidth = 3.4 * k; ctx.setLineDash([]); ctx.stroke(path);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5 * k; ctx.setLineDash([5 * k, 5 * k]); ctx.stroke(path);
  }

  /** Sets the font of a label and measures it: the space it covers, and the extra space after each letter. */
  private labelBox(ctx: CanvasRenderingContext2D, l: StarLabelInfo, style: StarMapStyle): { box: [number, number, number, number]; gap: number } {
    const spaced = 'letterSpacing' in ctx;
    ctx.font = `${l.italic ? 'italic ' : ''}${l.weight ?? (l.light ? 500 : 600)} ${l.size.toFixed(1)}px ${l.font ?? style.font}`;
    // Space between letters also follows the last one: the name is shifted by half of it to stay centred.
    const gap = spaced && l.spacing ? l.spacing * l.size : 0;
    if (spaced) ctx.letterSpacing = `${gap.toFixed(2)}px`;
    const w = ctx.measureText(l.text).width - gap;
    if (spaced) ctx.letterSpacing = '0px';
    return { box: [l.x - w / 2, l.y - l.size / 2, l.x + w / 2, l.y + l.size / 2], gap };
  }
}

/** (D6009) Which standings the shown stars have, for the key of the map signs. */
function standings(stars: Array<{ rank: number; visibility: number }>): { capital: boolean; major: boolean; other: boolean } {
  const out = { capital: false, major: false, other: false };
  for (const s of stars) if (s.visibility === 0) { if (s.rank === 2) out.capital = true; else if (s.rank === 1) out.major = true; else out.other = true; }
  return out;
}

const sameSheet = (a: Sheet, b: Sheet): boolean => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h && a.px === b.px;

/** (D6000) How far from the middle of a map its farthest star, and what is drawn on it, reaches (light-years), with room for the land round a star. */
function reachOf(stars: Array<{ x: number; y: number }>, things: { regions: Array<{ points?: Array<[number, number]> | null }> } | null): number {
  let far = 0;
  for (const s of stars) far = Math.max(far, s.x * s.x + s.y * s.y);
  for (const r of things?.regions ?? []) for (const [x, y] of r.points ?? []) far = Math.max(far, x * x + y * y);
  return Math.min(320, Math.sqrt(far) + 8);
}

/** (D6000) Names placed on the flat picture, where a map seen in 3D shows those places. */
function standing(view: View, labels: StarLabelInfo[]): StarLabelInfo[] {
  if (!view.deep) return labels;
  const [tx, ty] = view.projection.translate(), px = view.deep.scale;
  return labels.flatMap((l) => { const q = deepPoint(view, (l.x - tx) / px, (ty - l.y) / px, 0); return q ? [{ ...l, x: q[0], y: q[1], size: l.size * q[2] }] : []; });
}

interface LandSample { pts: number[]; vec: Float64Array; sum: [number, number, number]; weight: number; land: number }

function toLonLat(v: [number, number, number]): [number, number] {
  return [Math.atan2(v[1], v[0]) * 180 / Math.PI, Math.asin(Math.max(-1, Math.min(1, v[2]))) * 180 / Math.PI];
}

function insideGeo(geo: GeoPermissibleObjects, p: [number, number]): boolean {
  if ((geo as { type: string }).type === 'Sphere') return true;
  // Signed spherical area of the polygon with p's antipode excluded: cheap test via d3's area of a tiny cap
  // is overkill; use winding of the projected ring around p instead (good enough for label placement).
  const poly = geo as GeoJSON.Polygon;
  let inside = false;
  for (const ring of poly.coordinates) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if (Math.abs(xi - xj) > 180) continue;
      if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}


/** (D6016) What an export or a still says when the graphics card stopped drawing Deep space part of the way through it. */
const TWO_LOOKS = 'The graphics card stopped drawing Deep space part of the way, so this was not finished. Nothing is wrong with the map: make it again.';

/** (D6005) The part of the 1,920-wide design the plan's pictures of Deep space were worked out at (a map 1,274 points wide). */
const SPACE_DESIGN = 1274 / 1920;

/** (D6005) Where Deep space's picture is and how the map lies in it (see `SpaceFrame`): the flat view, turned or not. */
function spaceFrame(view: View, frame: DOMMatrix): SpaceFrame {
  const fs = Math.hypot(frame.a, frame.b) || 1, [tx, ty] = view.projection.translate(), k = view.projection.scale() / LY_PER_UNIT;
  const at = (x: number, y: number): [number, number] => { const p = floorToScreen(view, tx + x * k, ty - y * k); return [p[0] * fs, p[1] * fs]; };
  const o = at(0, 0), ex = at(1, 0), ey = at(0, 1);
  const unit = (view.unit / SPACE_DESIGN) * fs, U = view.unit / SPACE_DESIGN;
  // The far sky turns with the map, slides a third as fast and does not grow with the zoom (as the classic dust does).
  const c = screenToFloor(view, view.cx, view.cy), a = screenToFloor(view, view.cx + 1, view.cy), b = screenToFloor(view, view.cx, view.cy + 1);
  const turn: [number, number, number, number] = [a[0] - c[0], a[1] - c[1], b[0] - c[0], b[1] - c[1]];
  return {
    w: view.width * fs, h: view.height * fs,
    map: [ex[0] - o[0], ex[1] - o[1], ey[0] - o[0], ey[1] - o[1], o[0], o[1]],
    unit, middle: [view.cx * fs, view.cy * fs], half: [(view.own.w / 2) * fs, (view.own.h / 2) * fs],
    skyAt: [(-(turn[0] * view.cx + turn[2] * view.cy) - (tx - view.cx) * 0.3) / U, (-(turn[1] * view.cx + turn[3] * view.cy) - (ty - view.cy) * 0.3) / U],
    skyTurn: turn,
  };
}

/** (D6013) The same for a map seen in 3D: the camera in the picture's points, and how far the far sky has slid. */
function spaceFrame3D(view: View, frame: DOMMatrix, radius: number): SpaceFrame {
  const fs = Math.hypot(frame.a, frame.b) || 1, d = view.deep!, [tx, ty] = view.projection.translate(), U = view.unit / SPACE_DESIGN;
  const deep = { target: d.target, right: d.right, up: d.up, toward: d.toward, near: d.near, scale: d.scale * fs, cx: view.cx * fs, cy: view.cy * fs, radius };
  return {
    w: view.width * fs, h: view.height * fs, map: flatOf(deep), unit: U * fs, middle: [view.cx * fs, view.cy * fs], half: [(view.own.w / 2) * fs, (view.own.h / 2) * fs],
    skyAt: [(-(tx - view.cx) * 0.3) / U, (-(ty - view.cy) * 0.3) / U], skyTurn: [1, 0, 0, 1], deep,
  };
}

/** (D6005) One layer of Deep space laid on the picture, over what is there, in the frame as it was handed over. */
function laySpace(ctx: CanvasRenderingContext2D, view: View, frame: DOMMatrix, layers: SpaceLayers, which: 'sky' | 'dust' | 'glow' | 'cores'): void {
  const fs = Math.hypot(frame.a, frame.b) || 1;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, frame.e, frame.f);
  ctx.beginPath(); ctx.rect(0, 0, view.width * fs, view.height * fs); ctx.clip();
  // (D6016) A large picture's layers come in tiles, each a point to a point at its own place.
  if (layers.pieces) { for (const p of layers.pieces) { const tile = p[which]; if (tile) ctx.drawImage(tile as CanvasImageSource, p.x, p.y); } ctx.restore(); return; }
  const layer = layers[which];
  if (!layer) { ctx.restore(); return; }
  ctx.transform(...layers.lay);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(layer as CanvasImageSource, 0, 0);
  ctx.restore();
}
