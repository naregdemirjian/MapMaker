// (D6011) The templates' table: for each drawing a look can choose by name (`space.kind`, `stars.kind`,
// `territory.kind`, `frame.kind`), the functions that draw it. The renderer (star-map-renderer.ts) and the screen
// (`StarMapView`) decide nothing by a drawing's name: they ask this table (and star-look/frame-room.ts for a
// frame's room), so **a new template adds entries here and edits neither of those two files**.
//
// To add a drawing:
//   - a ground: an entry in GROUNDS (and the option of `space.kind` in fields.ts). It is handed the classic
//     background to call or to leave out, and draws for the parts asked (`base`: the plain colour, a layer of an
//     export of its own; `nebula`: everything over it). It is drawn flat and in 3D, and again by a frame that
//     covers the map's edge (`coverGround`).
//   - a frame: an entry in FRAMES (and the option of `frame.kind`, and its room in star-look/frame-room.ts):
//     `under` for what lies under the powers' tints (the `graticule` layer), `draw` for the frame itself (the
//     `legend` layer, just before the furniture), `furniture` for the pieces it draws in its own hand.
//   - a way to draw the stars: an entry in STARS (and the option of `stars.kind`): `draw`, and where its signs
//     are listed in the key, `keyRows`; `radius` where names must stand clear of a sign of its own size.
//   - a way to draw territory: an entry in TERRITORIES (and the option of `territory.kind`): what it lays into
//     the picture of strengths inside a border, the ink of its line, and its sample in the key.
// The drawings themselves live in a file of their template (star-atlas.ts, star-antique.ts, star-command.ts).
import type { View } from './camera.ts';
import { applyFloor } from './camera.ts';
import type { Written } from './star-depth.ts';
import type { Star, StarScene } from '../world-model/stars.ts';
import type { StarMapSettings } from '../world-model/star-map.ts';
import type { Look, PowerLook, StarLook } from '../star-look/look.ts';
import { fontCss } from '../star-look/fields.ts';
import { rgba } from '../star-look/colour.ts';
import { frameRoomOf, hasFrame } from '../star-look/frame-room.ts';
import { StarBackdrop } from './star-backdrop.ts';
import { place, type StarMarks, type StarPart, type Placed, type Box } from './stars.ts';
import type { Furniture, FurnitureEnv, FurnitureStyle } from './star-routes.ts';
import { drawPaperTooth, drawAtlasIndexGrid, drawAtlasFrame, drawStarSigns, flatBand, flatSwatch, signRows, MAP_SIGNS, type SignSet } from './star-atlas.ts';
import { drawParchment, chartUnder, drawChartFrame, chartMap, CHART_FURNITURE, ENGRAVED_SIGNS, engravedRows, washBand, washInk, washSecondLine, washSwatch } from './star-antique.ts';
import { drawScreen, drawDisplayFrame, DISPLAY_FURNITURE, drawBlips, blipReach, blipRows, hatchFill, hatchInside, hatchStripes, hatchSwatch } from './star-command.ts';
import { screenGlow, displayInk } from '../star-look/display-marks.ts';
import { drawStopStars, stopReach, DIAGRAM_FURNITURE } from './star-diagram.ts';
import { drawSurveyStars, surveyRadius, surveySolid, SURVEY_FURNITURE } from './star-survey.ts';

// ---------------------------------------------------------------- grounds (`space.kind`)

export interface GroundArgs {
  ctx: CanvasRenderingContext2D; view: View; look: Look;
  /** The canvas as it was handed over: what belongs to the sheet is drawn in it and never turns. */
  frame: DOMMatrix;
  /** `base`: the plain colour (one layer of an export); `nebula`: everything that lies over it (the next). */
  parts: { base: boolean; nebula: boolean };
  /** The classic background, for the same parts. */
  classic(): void;
}

/** The grounds that are drawings of their own. (`plain` is the classic background; `deep` is Deep space's, drawn by the renderer itself.) */
const GROUNDS: Record<string, (a: GroundArgs) => void> = {
  // (D6009) Paper: the classic background, and the tooth of the sheet over it.
  paper: (a) => { a.classic(); if (a.parts.nebula) drawPaperTooth(a.ctx, a.view, a.look, a.frame); },
  // (D6011) Parchment: patches, a darker edge, stains and folds (star-antique.ts).
  parchment: drawParchment,
  // (D6015) A display screen: lit towards the middle, with fine level lines (star-command.ts).
  screen: drawScreen,
};

/** The ground of a look, for the parts asked. A ground this table does not know is the classic background. */
export function drawGround(kind: string, a: GroundArgs): void {
  const ground = Object.prototype.hasOwnProperty.call(GROUNDS, kind) ? GROUNDS[kind] : null;
  if (ground) ground(a); else a.classic();
}

let coverBackdrop: StarBackdrop | null = null;

/**
 * The look's ground laid again inside a shape of the picture (the canvas in the frame itself): for a frame that
 * ends the map at its inner line and shows the bare sheet round it.
 */
export function coverGround(ctx: CanvasRenderingContext2D, view: View, look: Look, clip: Path2D): void {
  const frame = ctx.getTransform(), backdrop = (coverBackdrop ??= new StarBackdrop()), parts = { base: true, nebula: true };
  ctx.save();
  ctx.clip(clip, 'evenodd');
  // (As the renderer lays space: turned with the camera, never laid back.)
  if (!view.deep) applyFloor(ctx, { ...view, tilt: 0, squash: 1 });
  drawGround(look.kind('space'), { ctx, view, look, frame, parts, classic: () => backdrop.draw(ctx, view, look, frame, parts) });
  ctx.restore();
}

// ---------------------------------------------------------------- frames (`frame.kind`)

export interface FrameUnder {
  ctx: CanvasRenderingContext2D; view: View; look: Look; radiusLy: number;
  /** The canvas as it was handed over. */
  frame: DOMMatrix;
  /**
   * Where it is called: `flat` on the flat map (the canvas set with applyFloor), `sheet` on a sheet of the map
   * seen in 3D (what is written goes to `written`, to stand upright on it), `deep` on the picture of the map in
   * 3D itself, over the sky and under the sheets.
   */
  where: 'flat' | 'sheet' | 'deep';
  written: Written[] | null;
  /** The way to the galactic centre on the map ([right, up]), as the furniture's compass has it. */
  coreward?: [number, number] | null;
}

export interface FrameDrawing {
  /** What lies under the powers' tints (the `graticule` layer). */
  under?(a: FrameUnder): void;
  /** The frame itself, in the picture's own frame, just before the furniture (the `legend` layer). */
  draw(ctx: CanvasRenderingContext2D, view: View, f: Furniture): void;
  /** The pieces of the furniture it draws in its own hand. */
  furniture?: FurnitureStyle;
}

/** (Made on first use: the files of the drawings and this one read each other.) */
let FRAMES: Record<string, FrameDrawing> | null = null;
const frames = (): Record<string, FrameDrawing> => (FRAMES ??= {
  // (D6009) The Atlas frame: the index squares on the map, two fine lines with letters and numbers round it.
  atlas: {
    under: (a) => {
      if (a.where === 'sheet') drawAtlasIndexGrid(a.ctx, a.view, a.radiusLy, a.look, true, a.written);
      else if (a.where === 'flat') drawAtlasIndexGrid(a.ctx, a.view, a.radiusLy, a.look, !!(a.view.rotation || a.view.tilt));
    },
    draw: (ctx, view, f) => drawAtlasFrame(ctx, view, f.look, f.radiusLy ? { radiusLy: f.radiusLy } : null),
  },
  // (D6011) The chart's frame: ink lines with a ruler of light-years, a compass rose with its long lines, a framed title.
  chart: {
    under: chartUnder,
    draw: (ctx, view, f) => drawChartFrame(ctx, view, f.look, chartMap(f), (clip) => coverGround(ctx, view, f.look, clip)),
    furniture: CHART_FURNITURE,
  },
  // (D6015) The display's frame: corner marks round the sheet, a header with the map's own facts, panels with lit corners.
  display: { draw: (ctx, view, f) => drawDisplayFrame(ctx, view, f.look), furniture: DISPLAY_FURNITURE },
  // (D6018) The diagram's frame: nothing round the sheet; clean panels with round corners, the scale as a thin bar (star-diagram.ts).
  diagram: { draw: () => {}, furniture: DIAGRAM_FURNITURE },
  // (D6019) The survey's frame: nothing round the sheet; plain panels with a thin line, the title with the map's own facts, a thin ticked scale, the key's own blocks (star-survey.ts).
  survey: { draw: () => {}, furniture: SURVEY_FURNITURE },
});

/** The frame a look has chosen; null where it has none. */
export function frameOf(look: Look): FrameDrawing | null {
  const kind = look.kind('frame');
  return Object.prototype.hasOwnProperty.call(frames(), kind) ? frames()[kind] : null;
}

/** How a look with a frame of this table writes a shot's date (`KeepClear.hand`, presentation/sequence.ts). */
export interface DateHand {
  font(size: number): string; colour: string;
  panel(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, x: number, y: number, w: number, h: number, unit: number): void;
}

/**
 * A shot's date in the look's own hand: the typeface and ink of the look's own date stamp (`legend.titleFont`,
 * `legend.titleColour`) on the look's panel, drawn as the frame draws its panels (`furniture.box`) or, where it
 * leaves them, as the classic panel with its fine line. Every frame of the table gets it; null without a frame.
 */
export function dateHand(look: Look): DateHand | null {
  const frame = frameOf(look);
  if (!frame) return null;
  const family = fontCss(look.get('legend.titleFont'));
  return {
    font: (size) => `700 ${size.toFixed(1)}px ${family}`,
    colour: displayInk((k) => look.get(k), look.str('legend.titleColour')),
    panel: (ctx, x, y, w, h, u) => {
      const c = ctx as CanvasRenderingContext2D, ink = look.str('legend.colour');
      c.save();
      if (!frame.furniture?.box?.({ ctx: c, look, u, ink } as FurnitureEnv, x, y, w, h)) {
        const a = Math.round(x) + 0.5, b = Math.round(y) + 0.5, r = Math.round(x + w) + 0.5, d = Math.round(y + h) + 0.5, alpha = look.num('legend.panelOpacity'), line = look.num('legend.panelLine');
        c.setLineDash([]);
        if (alpha > 0) { c.fillStyle = rgba(look.str('legend.panel'), alpha); c.fillRect(a, b, r - a, d - b); }
        if (line > 0) { c.strokeStyle = rgba(ink, line); c.lineWidth = Math.max(0.6, 0.8 * u); c.strokeRect(a, b, r - a, d - b); }
      }
      c.restore();
    },
  };
}

/** How far in from the picture's edge the furniture must keep (design pixels) so that it stands inside the look's frame. */
export function frameRoom(look: Look): number {
  return frameRoomOf((key) => look.get(key));
}

/** Whether the look has a frame (a shot's date keeps clear of a frame and its panels). */
export function framed(look: Look): boolean {
  return hasFrame((key) => look.get(key));
}

// ---------------------------------------------------------------- stars (`stars.kind`)

type StarCfg = Pick<StarMapSettings, 'stalks' | 'depthFor'> & Partial<Pick<StarMapSettings, 'slab' | 'slabHeight' | 'slabReach'>>;

export interface StarsArgs {
  ctx: CanvasRenderingContext2D; view: View; stars: Star[]; scene: StarScene; cfg: StarCfg; look: Look; marks: StarMarks | null; part: StarPart;
  /** The classic drawing, for one of its parts (the stalks, above all: every drawing has them). */
  classic(part: StarPart): void;
}

export interface KeyRow { label: string; sample(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void }

/** (D6019) What a drawing is asked with for the room its stars take: every star the map shows, placed on the picture. */
export interface SolidArgs { view: View; stars: Star[]; scene: StarScene; cfg: StarCfg; look: Look; placed: Placed[] }

export interface StarDrawing {
  draw(a: StarsArgs): void;
  /** (D6019) What a name keeps off where the look asks (`names.offStars`): each sign's box (with its star's id: a name may stand beside its own star) and whatever else the drawing puts by a star. Absent: the stars' signs by `radius`. */
  solid?(a: SolidArgs): Array<{ box: Box; star?: string }>;
  /** The half-size of a star's sign (design pixels): a name stands clear of it. */
  radius?(look: Look, sl: StarLook, s: Pick<Star, 'absMag' | 'rank'>, zoom: number): number;
  /** The rows of the key that list its signs, for the standings the map shows; `held`: whether any power holds ground at the moment. */
  keyRows?(look: Look, ranks: { capital: boolean; major: boolean; other: boolean }, u: number, held?: boolean): KeyRow[];
}

/** Stars as signs in ink, by a set of signs: the classic stalks, then the signs; no glow. */
function inSigns(set: SignSet, rows: StarDrawing['keyRows']): StarDrawing {
  return {
    draw: (a) => {
      if (a.part === 'all' || a.part === 'stalks') a.classic('stalks');
      if (a.part === 'all' || a.part === 'body') drawStarSigns(a.ctx, a.view, place(a.view, a.stars, a.scene, a.look), a.scene, a.cfg, a.look, a.marks, set);
    },
    radius: (look, sl, s, zoom) => set.radius(look, sl, s, zoom),
    keyRows: rows,
  };
}

/** The ways of drawing stars that are drawings of their own. (`dots` is the classic one; `lights` are Deep space's lights over the classic marks.) */
let STARS: Record<string, StarDrawing> | null = null;
const starDrawings = (): Record<string, StarDrawing> => (STARS ??= {
  // (D6009) Map signs: flat ink signs by standing (star-atlas.ts).
  signs: inSigns(MAP_SIGNS, signRows),
  // (D6011) Engraved signs: ink stars with four, six and eight points by standing (star-antique.ts).
  engraved: inSigns(ENGRAVED_SIGNS, engravedRows),
  // (D6015) Blips: a held star a solid sign in its holder's colour, an unclaimed one hollow; capitals and major stars in corner brackets (star-command.ts).
  blips: {
    draw: (a) => {
      if (a.part === 'all' || a.part === 'stalks') a.classic('stalks');
      if (a.part === 'stalks') return;
      const placed = place(a.view, a.stars, a.scene, a.look);
      // (The soft light of a lit sign depends on who holds the star, which the renderer knows only for the stars' own
      // layer: so it is drawn with the signs, under them, and the layer of glow alone stays empty.)
      if (a.part === 'glow') return;
      drawBlips(a.ctx, a.view, placed, a.scene, a.cfg, a.look, a.marks, 'glow');
      drawBlips(a.ctx, a.view, placed, a.scene, a.cfg, a.look, a.marks, 'body');
    },
    radius: blipReach,
    keyRows: blipRows,
  },
  // (D6018) Stops: a star on a route is its stop's disc, every other star a small faint dot (star-diagram.ts).
  stops: { draw: drawStopStars, radius: stopReach },
  // (D6019) Measured discs: size by true brightness, colour by class, a mark for the height, companions tied (star-survey.ts).
  survey: { draw: drawSurveyStars, radius: surveyRadius, solid: surveySolid },
});

/** The stars' drawing a look has chosen; null for the classic one. */
export function starsOf(look: Look): StarDrawing | null {
  const kind = look.kind('stars');
  return Object.prototype.hasOwnProperty.call(starDrawings(), kind) ? starDrawings()[kind] : null;
}

/** Whether the key lists the stars' signs in this look (it then needs to know which standings the map shows). */
export function starsKeyed(look: Look): boolean {
  return !!starsOf(look)?.keyRows;
}

// ---------------------------------------------------------------- territory (`territory.kind`)

export interface TerritoryDrawing {
  /**
   * What it lays into the picture of how strongly a territory is coloured, in place of the classic glow inside the
   * border (the buffer is clipped to the territory). `origin` is where the map's middle falls on the picture.
   */
  inside(mask: CanvasRenderingContext2D, path: Path2D, pl: PowerLook, u: number, look: Look, origin: { tx: number; ty: number }): void;
  /** Whether a power's inside is drawn at all with these values. */
  hasInside(pl: PowerLook, look: Look): boolean;
  /** The colour of a power's border line, where it is not the power's own tone. */
  ink?(look: Look, pl: PowerLook): string;
  /** A second line inside the border, drawn into a buffer of its own. */
  second?(buf: CanvasRenderingContext2D, path: Path2D, pl: PowerLook, u: number, look: Look): void;
  hasSecond?(look: Look): boolean;
  /**
   * (D6015) A power's own pattern drawn in this drawing's hand, laid into the picture of strengths; false to leave
   * the classic pattern.
   */
  pattern?(mask: CanvasRenderingContext2D, path: Path2D, pl: PowerLook, u: number, look: Look, origin: { tx: number; ty: number }): boolean;
  /** (D6015) The lines over occupied (`wide` false) or disputed ground, in the other power's colour, in place of the classic stripes. */
  stripes?(ctx: CanvasRenderingContext2D, colour: string, u: number, wide: boolean, origin: { tx: number; ty: number }, look: Look): CanvasPattern | null;
  /** (D6015) A hair of bright light along the very edge of each border, and a soft light just inside it (as `territory.kind`: light has them): its strength. */
  core?(look: Look): number;
  /** (D6015) How strongly every border carries a soft, narrow glow on both its sides. */
  bloom?(look: Look): number;
  /** A power's sample in the key. */
  swatch(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, colour: string, look: Look, u: number): void;
}

/** The ways of drawing territory that change what lies inside a border. (`glow` is the classic one; `light` is the classic one with a bright core, in star-borders.ts.) */
const TERRITORIES: Record<string, TerritoryDrawing> = {
  // (D6009) Flat tints: a deeper band along the inside of each border.
  flat: { inside: (mask, path, pl, u) => flatBand(mask, path, pl, u), hasInside: (pl) => pl.band > 0, swatch: flatSwatch },
  // (D6011) Colour washes: a wash fading inwards from the border, uneven as pigment is; the border in ink.
  wash: {
    inside: washBand, hasInside: (pl, look) => pl.band > 0 || look.num('wash.uneven') > 0,
    ink: washInk, second: washSecondLine, hasSecond: (look) => look.num('wash.second') > 0, swatch: washSwatch,
  },
  // (D6015) Hatched zones: fine hatching in each power's colour, a short lit band and a bright thin border (star-command.ts).
  hatch: {
    inside: (mask, path, pl, u) => hatchInside(mask, path, pl, u), hasInside: (pl) => pl.band > 0,
    pattern: (mask, path, pl, u, look, origin) => hatchFill(mask, path, pl, u, look, origin),
    stripes: (ctx, colour, u, wide, origin, look) => hatchStripes(ctx, colour, u, wide, origin, look),
    core: (look) => look.num('territory.core'), bloom: (look) => screenGlow((k) => look.get(k)),
    swatch: (ctx, x, y, w, h, colour, look, u) => hatchSwatch(ctx, x, y, w, h, colour, look, u),
  },
};

/** The territory drawing a look has chosen; null for the classic ones. */
export function territoryOf(look: Look): TerritoryDrawing | null {
  const kind = look.kind('territory');
  return Object.prototype.hasOwnProperty.call(TERRITORIES, kind) ? TERRITORIES[kind] : null;
}
