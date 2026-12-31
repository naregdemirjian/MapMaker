// Drawing a space map (Stage 11, D110, D111): far stars behind, rings on the galactic plane every 10
// light-years, each nearby star in its colour on a line down to the plane, the realms of countries
// and factions as glows around the stars they hold, lanes between stars, names. Canvas 2D: a thousand
// stars draw in a few milliseconds.
import { ownFrame, type SpaceView, type Vec3 } from './space-view.ts';
import type { Instant } from '../core-time/index.ts';
import { starColour, starSize, type StarCatalogue, type Star } from './catalogue.ts';
import { seeded } from '../presentation/looks.ts';
import type { GalaxyDust } from './galaxy.ts';
import { sightPassed, type GalaxyImage } from './galaxy-pictures.ts';
import { galaxyGL } from './galaxy-gl.ts';
import type { GalaxySettings } from './galaxy.ts';
import type { GalaxyAppearance } from './galaxy-look.ts';
import { galaxyVolume } from './galaxy-volume.ts';
import type { PictureView } from './galaxy-picture-view.ts';
import { DEFAULT_SKY, NAME_FONTS, hexRgb, mix, starColourIn, type SkyLook } from './sky-look.ts';
import { territoryField, paintTerritory, territoryBorders, realmLabels, type TerritorySite } from './territory.ts';
import { atlasGrid, armTitle, placeMark, ATLAS_COLOURS } from './galaxy-marks.ts';
import { PHOTO_TEXTURES, RING_TEXTURE, sphereImage, ringImage, photoSize, type Pixels } from './planet-photos.ts';
import { imageNow } from '../render-engine/assets.ts';
import { ballOf, drawRow, rings, rowLanes } from './row-drawing.ts';
import { RINGS } from './solar-row.ts';

/**
 * Who holds a star at the moment shown (D111); `fresh` below 1 while it grows into the realm (shots), and
 * then `from`: who held it before, whose space round it shrinks meanwhile (D132). An empty `owner`: given
 * up to nobody a moment ago (only its former holder's shrinking space is drawn).
 */
export interface Holding { owner: string; name: string; color: string; fresh?: number; from?: { owner: string; name: string; color: string } | null; since?: Instant | null }
/** A lane between two stars (D111), drawn `progress` of the way (1: whole). */
export interface Lane { a: number; b: number; color: string; progress: number }

export interface SpaceDrawOptions {
  transparent: boolean;
  /** Rings and spokes on the galactic plane, with their distances. */
  grid: boolean;
  /** Lines from each star down to the plane. */
  dropLines: boolean;
  /** Star names: 'auto' (named stars, more as the view closes in), 'all', 'few' (a handful, the brightest: a small preview, space-6), or 'none'. */
  names: 'auto' | 'all' | 'few' | 'none';
  holdings?: Map<number, Holding>;
  lanes?: Lane[];
  selected?: number | null;
  /** Realms' names over their stars. */
  realmNames?: boolean;
  background?: string;
  /** Only part of the picture (an export's separate pass): the sky and rings, the names, the realms or the lanes. */
  only?: 'background' | 'names' | 'realms' | 'lanes';
  /** The rings on the plane (drawn radius and label); absent: every 10 up to the map's radius, in light-years. */
  rings?: Array<{ r: number; label: string }>;
  /** Written beyond the rings toward +x (null: nothing); absent: the way to the galactic centre. */
  axisLabel?: string | null;
  /** Orbits to draw (the solar system, D113): closed rings of points as drawn (`small`: a moon's, left out until the view makes it large enough to see). */
  orbits?: Array<{ color: string; points: Vec3[]; small?: boolean }>;
  /** How far a held star's glow reaches (map units; absent: REALM_REACH_LY). */
  realmReach?: number;
  /** Stars with known planets (D118): a faint ring round each. */
  planets?: ReadonlySet<number>;
  /** A galaxy's glow, and its arms' names (D116). */
  dust?: GalaxyDust;
  /** A galaxy's picture (D193), drawn on the galactic plane instead of the glow of points once there is one. */
  picture?: GalaxyImage | null;
  /**
   * A galaxy in three dimensions (D434), drawn by the graphics card instead of its flat picture (which stays the way
   * where the card cannot): a sample more each frame while the view rests, or with `still`, that many at once (an
   * export's frame).
   */
  /**
   * A galaxy in three dimensions (D434): drawn by the card in the view (as it gathers samples), at once with `still`
   * samples (an export's draft frame), or (D910) its `picture` already drawn through the one final path for this view
   * (as `galaxyAlpha` asks: light as opacity or on the sky), laid as it is.
   */
  volume?: { galaxy: GalaxySettings; look: GalaxyAppearance; still?: number; picture?: CanvasImageSource; /** (D3015) What is seen in its place while it is being made: its picture from above, laid on its disc. */ first?: () => GalaxyImage | null };
  /** A galaxy map's render (D434), under everything else: the view is then its picture view. */
  photo?: CanvasImageSource | null;
  armNames?: Array<{ name: string; at: Vec3; path?: Vec3[] }>;
  /**
   * A galaxy map (D434): drawn as an atlas of the galaxy (as its look says): lines of longitude from the Sun (or home),
   * places by their kinds' symbols, the arms' names along them. `clear` (D3011, D3015): over the new look, which its marks
   * keep clear of and its star systems do not cloud; `pick`: a tool that takes star systems is in hand (all of them plain).
   */
  atlas?: { home: Vec3; homeName: string; clear?: boolean; pick?: boolean };
  /** How the map looks (D130, D131, D132); absent: the natural look. */
  look?: SkyLook;
  /** Screen seconds into a shot (stars twinkle with it); absent: still. */
  seconds?: number;
  /** Realms at war with each other (their borders drawn as fronts, D132). */
  wars?: Array<[string, string]>;
  /** Side by side (the solar system, D133): names in their places over and beside the bodies, each held body's holder over it, lanes curving over the row. */
  row?: boolean;
  /** In the view being worked in (D5000): a planet's sharper picture is made a little at a time as it is come close to, never holding up a frame. */
  live?: boolean;
}

/** A star or body as drawn: its middle, its radius, and how far its picture reaches where that is known apart (a photographed body; any, true to scale). (D3063) `hidden`: its place is known, but it is not drawn yet, so far off. */
export interface DrawnStar { id: number; x: number; y: number; r: number; disc?: number; hidden?: boolean }
/** How much larger than its dot a photographed body is drawn, where sizes are drawn to read well. */
const PHOTO_MORE = 1.25;
/** How long a galaxy just made takes to come in the place of its picture from above (ms). */
const SIGHT_MS = 700;
/** From how far above its disc (the sine) that picture is as good a sight of it as the draft of the galaxy is. */
const SIGHT_UP = 0.4;
/** What a view shows, as a key. */
const seenFrom = (v: SpaceView): string => { const c = v.camera; return [c.lon, c.lat, c.zoom, c.rotation, c.target?.join(' ') ?? '', v.scale, v.chart ? 1 : 0, v.own?.x ?? 0, v.own?.y ?? 0].join('|'); };

export const SPACE_BACKGROUND = '#04070d';
/** A front between realms at war (D132). */
const FRONT_COLOUR = '#ff5c3a';
/** The size a star is drawn at when its brightness does not count (see SkyLook.sizeByBrightness). */
const MEAN_STAR = 3.2;
/** A number between 0 and 1 for a star (its twinkle's own pace and phase). */
const hashOf = (id: number) => (Math.imul(id + 0x9e3779b9, 2654435761) >>> 0) / 4294967296;
/** How bright a star is at a moment of a shot, as its look twinkles (1: as it is). */
const flickerOf = (look: SkyLook, seconds: number | undefined, id: number) => look.twinkle > 0 && seconds !== undefined ? 1 - look.twinkle * 0.55 * (0.5 + 0.5 * Math.sin(seconds * (2.2 + 2.6 * hashOf(id)) * Math.PI + hashOf(id + 7) * 40)) : 1;
/** What a realm holding a star takes in, on the picture: rounds of [x, y, radius]; `grow`: how far it has grown out from the star. */
function roundsOf(view: SpaceView, s: Star | undefined, reach: number, grow: number): Array<[number, number, number]> {
  const out: Array<[number, number, number]> = [];
  for (const [dx, dy, r] of s ? s.space ?? [[0, 0, reach]] : []) { const p = view.project([s!.x + dx * grow, s!.y + dy * grow, s!.z]); if (p) out.push([p[0], p[1], r * view.scale * p[2]]); }
  return out;
}
/**
 * Whether a galaxy's light is laid as its opacity (on a see-through frame or a light sky) rather than added to the sky
 * (D434); a picture drawn for a frame is drawn so (D910).
 */
export function galaxyAlpha(look: Pick<SkyLook, 'background'> | undefined, transparent: boolean): boolean {
  const [br, bg, bb] = hexRgb((look ?? DEFAULT_SKY).background);
  return transparent || 0.299 * br + 0.587 * bg + 0.114 * bb > 128;
}

const rgba = (hex: string, a: number) => { const [r, g, b] = hexRgb(hex); return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a)).toFixed(3)})`; };
/** The holder of a star now (a star just given up to nobody has none: only its former holder's space shrinks). */
const heldBy = (holdings: Map<number, Holding> | undefined, id: number): Holding | null => { const h = holdings?.get(id); return h && h.owner ? h : null; };
/** A star's height above (+) or below (−) the plane, as written on a chart (light-years). */
const heightLabel = (z: number) => `${z > 0 ? '+' : '−'}${Math.abs(z) < 10 ? Math.abs(z).toFixed(1) : Math.round(Math.abs(z))}`;
/** How far a held star's glow reaches (light-years). */
export const REALM_REACH_LY = 3.2;

/** Soft clouds of colour (D130): smooth noise, wrapping east and west, in two colours; kept per pair of colours. */
const nebulae = new Map<string, OffscreenCanvas>();
function nebulaTexture(a: string, b: string): OffscreenCanvas {
  const key = `${a}|${b}`;
  let c = nebulae.get(key);
  if (c) return c;
  const W = 256, H = 128, rnd = seeded(77);
  // Value noise on lattices of several sizes (each wrapping in x), added up.
  const octave = (n: number) => { const g = Array.from({ length: (n + 1) * (Math.ceil(n / 2) + 1) }, () => rnd()); return (x: number, y: number) => {
    const fx = (x / W) * n, fy = (y / H) * (n / 2), i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j, w = n + 1;
    const v = (ii: number, jj: number) => g[(jj * w) + (((ii % n) + n) % n)];
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    return (v(i, j) * (1 - sx) + v(i + 1, j) * sx) * (1 - sy) + (v(i, j + 1) * (1 - sx) + v(i + 1, j + 1) * sx) * sy;
  }; };
  const shape = [octave(4), octave(8), octave(16), octave(32)], hue = [octave(3), octave(6)];
  c = new OffscreenCanvas(W, H);
  const g = c.getContext('2d') as OffscreenCanvasRenderingContext2D, img = g.createImageData(W, H);
  const ca = hexRgb(a), cb = hexRgb(b);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = shape[0](x, y) * 0.5 + shape[1](x, y) * 0.27 + shape[2](x, y) * 0.15 + shape[3](x, y) * 0.08;
    const k = Math.max(0, Math.min(1, (n - 0.45) * 2.6)), m = Math.max(0, Math.min(1, hue[0](x, y) * 0.7 + hue[1](x, y) * 0.3));
    const i = (y * W + x) * 4;
    img.data[i] = ca[0] + (cb[0] - ca[0]) * m; img.data[i + 1] = ca[1] + (cb[1] - ca[1]) * m; img.data[i + 2] = ca[2] + (cb[2] - ca[2]) * m;
    img.data[i + 3] = Math.round(k * k * 255);
  }
  g.putImageData(img, 0, 0);
  nebulae.set(key, c);
  return c;
}

const FAR_STARS = (() => {
  const rnd = seeded(2027), out: Array<[number, number, number, number]> = [];
  for (let i = 0; i < 1400; i++) {
    const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z);
    // Denser toward the galactic plane, as the Milky Way is.
    if (Math.abs(z) > 0.35 && rnd() < 0.55) continue;
    out.push([r * Math.cos(a), r * Math.sin(a), z, 0.15 + rnd() * rnd() * 0.75]);
  }
  return out;
})();

export class SpaceRenderer {
  /** Where each star was drawn (for choosing one with the pointer). */
  lastStars: DrawnStar[] = [];
  /** Names drawn in the last frame (for tests). */
  lastNames: string[] = [];
  /** (D917) The arms' names written in the last frame (for tests: start-92's names come back when zoomed in). */
  lastArms: string[] = [];

  render(ctx: CanvasRenderingContext2D, view: SpaceView, cat: StarCatalogue | null, o: SpaceDrawOptions): void {
    const { width: W, height: H, unit: u } = view;
    this.lastStars = [];
    this.lastNames = [];
    this.lastArms = [];
    const look = o.look ?? DEFAULT_SKY;
    this.look = look;
    ctx.save();
    if (o.transparent) ctx.clearRect(0, 0, W, H);
    else this.sky(ctx, view, look, o.background);
    // (An export's layer of realms or of lanes holds only them.)
    if (o.only === 'realms' || o.only === 'lanes') {
      if (cat && o.only === 'realms' && o.holdings?.size) this.realmsAs(ctx, view, cat, o, look);
      if (cat && o.only === 'lanes' && o.lanes?.length) { if (o.row) rowLanes(ctx, view, cat, o.lanes, look); else this.lanes(ctx, view, cat, o.lanes); }
      ctx.restore();
      return;
    }
    // A galaxy as photographed (D434): its render, or in three dimensions by the graphics card (each with its own far
    // galaxies behind it); else its flat picture or its glow of points.
    this.lastVolume = null;
    const photo = o.photo && 'picture' in view && o.only !== 'names' ? (view as PictureView) : null;
    const drawn = o.only === 'names' ? false : photo ? (this.photo(ctx, photo, o.photo!, look, !!o.transparent), true) : o.volume ? this.volume(ctx, view, o.volume, look, !!o.transparent) : false;
    // (Round a galaxy's picture: the faint stars and galaxies far beyond it, fewer than round a star map.)
    if (!drawn && !(o.volume && this.lastVolume) && !o.transparent && (o.picture ? true : !o.dust) && look.farStars > 0) this.farStars(ctx, view, o.picture ? look.farStars * 0.6 : look.farStars);
    if (drawn || (o.volume && this.lastVolume)) { /* (drawn above, or being made: nothing in its place meanwhile) */ }
    else if (o.picture && o.only !== 'names') this.galaxyPicture(ctx, view, o.picture, look, !!o.transparent);
    else if (o.dust && o.only !== 'names') this.dust(ctx, view, o.dust);
    // (A galaxy map, D434: an atlas's lines, the rings alone as before, or none.)
    const atlas = o.atlas && look.galaxyMarks === 'atlas' ? o.atlas : null;
    let ringWords: ReturnType<typeof atlasGrid> = [];
    if (o.grid && o.only !== 'names' && !(o.atlas && look.galaxyGrid === 'none')) {
      if (o.atlas && look.galaxyGrid === 'atlas' && o.rings) ringWords = atlasGrid(ctx, view, { home: o.atlas.home, rings: o.rings, homeName: o.atlas.homeName }, (a) => rgba(look.grid, a), (a) => rgba(mix(look.grid, '#ffffff', 0.35), a), NAME_FONTS[look.nameFont], Math.min(1, look.gridOpacity * 1.6));
      else if (view.chart && look.chartGrid !== 'rings') this.chartGrid(ctx, view, cat?.radiusLy ?? 50, look, o.rings);
      else this.grid(ctx, view, cat?.radiusLy ?? 50, o.rings, o.axisLabel);
    }
    if (o.armNames && o.names !== 'none' && (!o.only || o.only === 'names')) {
      // (space-82) An arm's name not written over another's; the stars' names keep clear of those written.
      this.armBoxes = [];
      if (atlas) {
        // (start-92, D916) The arms' names keep clear of the places' symbols and the home's name (on the Milky Way's
        // first view the Orion–Cygnus Arm's ran through the crowd round the Sun, and the Sun's name was left out), and
        // the stars' names keep clear of their letters as written, not of a box at their middle.
        const avoid = [...(cat ? this.placeBoxes(ctx, view, cat, look) : []), ...(atlas.clear ? ringWords : [])];
        for (const a of o.armNames) {
          const box = this.armBox(ctx, view, a.name.toUpperCase(), a.at, Math.max(9, 13.5 * view.unit), NAME_FONTS[look.nameFont]);
          if (!box || this.armBoxes.some((b) => overlaps(b, box))) continue;
          const letters = armTitle(ctx, view, a.name, a.at, a.path, rgba(mix(look.names, '#c4d4ff', 0.35), 0.8), NAME_FONTS[look.nameFont], [...avoid, ...this.armBoxes]);
          if (letters) { this.armBoxes.push(...letters); this.lastArms.push(a.name); }
        }
      } else this.armNames(ctx, view, o.armNames);
    }
    if (o.orbits && o.only !== 'names') this.orbits(ctx, view, o.orbits);
    if (!cat || o.only === 'background') { ctx.restore(); return; }
    if (o.row) {
      // (The solar system side by side, D5000: its bodies, lanes and names drawn by its own file.)
      if (o.holdings?.size && !o.only) this.realmsAs(ctx, view, cat, o, look, false);
      const row = drawRow(ctx, view, cat, o, look, { star: (id, x, y, r, colour, as, weight) => this.star(ctx, x, y, r, colour, as, weight, flickerOf(look, o.seconds, id), view.unit), sun: (x, y) => this.sunStar(ctx, x, y, look, view.unit, flickerOf(look, o.seconds, 0)) });
      this.lastStars = row.stars; this.lastNames = row.names;
      ctx.restore();
      return;
    }
    const placed: Array<{ s: Star; x: number; y: number; k: number; truly: number }> = [];
    // (A galaxy map's star systems, D434: all of them, only those held, or none; the one chosen always.)
    const systems = o.atlas ? look.galaxySystems : 'all';
    for (const s of cat.stars) {
      if (systems !== 'all' && s.minor && s.id !== o.selected && (systems === 'none' || !heldBy(o.holdings, s.id))) continue;
      const p = view.project([s.x, s.y, s.z]);
      if (!p) continue;
      // (True to scale, D5001: a body stays while any of it, or of Saturn's rings, is in the picture, not only while its middle is.)
      const truly = s.radius ? trueRadius(view, s, s.radius, p) : 0, out = 60 + truly * RINGS.out;
      if (p[0] > -out && p[0] < W + out && p[1] > -out && p[1] < H + out) placed.push({ s, x: p[0], y: p[1], k: p[2], truly });
    }
    // Moons (D117) only where the view sets them apart from their planet (or, true to scale, the planet is a globe they stand before or behind, D5001).
    if (placed.some((p) => p.s.around !== undefined)) {
      const at = new Map(placed.map((p) => [p.s.id, p]));
      for (let i = placed.length - 1; i >= 0; i--) {
        const m = placed[i], body = m.s.around !== undefined ? at.get(m.s.around) : undefined;
        const apart = body ? ((body.s.size ?? 4) + 9) * u * Math.sqrt(body.k) : 0;
        if (body && body.truly < apart && Math.hypot(m.x - body.x, m.y - body.y) < apart) placed.splice(i, 1);
      }
    }
    this.realmNames = [];
    if (o.holdings?.size && !o.only) this.realmsAs(ctx, view, cat, o, look, false);
    if (o.lanes?.length && !o.only) this.lanes(ctx, view, cat, o.lanes);
    // Far stars first, so that nearer ones are drawn over them.
    placed.sort((a, b) => a.k - b.k);
    const grow = 1 + 0.12 * Math.max(0, view.camera.zoom);
    if (o.dropLines && look.dropLines && !view.chart && !o.only) {
      ctx.lineWidth = Math.max(0.6, 0.9 * u);
      for (const { s, x, y } of placed) {
        if (!s.id || s.system) continue;
        const foot = view.project([s.x, s.y, 0]);
        if (!foot) continue;
        ctx.strokeStyle = rgba(look.grid, s.z >= 0 ? look.gridOpacity : look.gridOpacity * 0.56);
        ctx.setLineDash(s.z >= 0 ? [] : [3 * u, 3 * u]);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(foot[0], foot[1]); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = rgba(look.grid, look.gridOpacity * 1.1);
        ctx.fillRect(foot[0] - 1.2 * u, foot[1] - 0.6 * u, 2.4 * u, 1.2 * u);
      }
    }
    // (As photographed, D191: the light comes from the Sun as drawn, out of the picture too, D5001: once it had left it, every planet was lit from the left.)
    const plain = atlas?.clear && !atlas.pick ? systemsPlain(view, cat.radiusLy, placed.reduce((n, p) => n + (p.s.minor ? 1 : 0), 0)) : 1, onLight = galaxyAlpha(look, false);
    const sun = look.photo ? cat.byId.get(0) : undefined, sunAt = sun?.size ? view.project([sun.x, sun.y, sun.z]) : null;
    for (const { s, x, y, k, truly } of placed) {
      // (Planets and moons keep their sizes; a star's size follows its brightness as much as the look says.)
      const natural = s.size ?? starSize(s.absmag);
      const base = s.size ? s.size : MEAN_STAR + (natural - MEAN_STAR) * look.sizeByBrightness;
      let r = base * look.size * u * Math.sqrt(k) * grow * (s.id === 0 && !s.size ? 1.3 : 1);
      // (As photographed, a body is drawn a quarter larger, to read well.)
      const photo = look.photo && !!s.size && !!PHOTO_TEXTURES[s.id] && !(s.id === 0 && look.sunAsStar);
      let pictured = r * PHOTO_MORE;
      // True to scale (D208): as big as it truly is on screen now (growing as it is closed in on), and never smaller than
      // a dot that can be found. (D5001: its photograph no larger either, once it is larger than its dot.)
      if (s.radius) { const dot = (s.id === 0 ? 3 : s.kind === 'moon' ? 1.1 : 1.8) * u; r = Math.max(truly, dot); pictured = Math.max(truly, dot * PHOTO_MORE); }
      const disc = photo ? { disc: pictured } : s.radius ? { disc: r } : {};
      if (o.only === 'names') { this.lastStars.push({ id: s.id, x, y, r, ...disc }); continue; }
      const held = heldBy(o.holdings, s.id);
      const nat = s.color ?? (s.id === 0 ? '#fff1c9' : starColour(s.spect));
      // (Planets and a galaxy's places keep their own colours by temperature: they have no spectrum.)
      const colour = s.color && look.colours === 'temperature' ? s.color : starColourIn(look, nat, s.spect, held?.color ?? null);
      // (How much a star shines out: bright stars fully, faint ones a little; planets in between.)
      const weight = s.color ? 0.55 : s.id === 0 ? 1 : Math.max(0.15, Math.min(1, (9 - s.absmag) / 6));
      const flicker = flickerOf(look, o.seconds, s.id);
      // (The Sun seen as a star, D217: a blazing point of light with rays.)
      // (A galaxy map as an atlas, D434: each place by its kind's symbol, star systems as small points.)
      if (atlas) { const kind = s.kind ?? 'star system'; r = (s.minor ? 1.2 : s.id === 0 ? 4.8 : 4.3) * u * Math.min(1.6, grow); placeMark(ctx, kind, s.name, x, y, r, s.minor && held && look.colours === 'owner' ? held.color : ATLAS_COLOURS[kind] ?? '#ffffff', u, held || s.id === o.selected ? 1 : plain, onLight); }
      else if (s.id === 0 && s.size && look.sunAsStar) { r = this.sunStar(ctx, x, y, look, u, flicker); }
      else if (!(photo && this.photoBody(ctx, s.id, x, y, pictured, sunAt && [sunAt[0], sunAt[1]], look, !!o.live))) this.star(ctx, x, y, r, colour, look, weight, flicker, u);
      if (o.planets?.has(s.id)) { ctx.strokeStyle = 'rgba(120,220,200,0.7)'; ctx.lineWidth = Math.max(0.8, 1.1 * u); ctx.setLineDash([2 * u, 2 * u]); ctx.beginPath(); ctx.arc(x, y, r + 4.5 * u, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
      if (held && look.colours !== 'owner') { ctx.strokeStyle = held.color; ctx.lineWidth = Math.max(1, 1.6 * u); ctx.beginPath(); ctx.arc(x, y, r + 3 * u, 0, Math.PI * 2); ctx.stroke(); }
      if (o.selected === s.id) { ctx.strokeStyle = '#ffe9a6'; ctx.lineWidth = Math.max(1, 2 * u); ctx.beginPath(); ctx.arc(x, y, r + 7 * u, 0, Math.PI * 2); ctx.stroke(); }
      this.lastStars.push({ id: s.id, x, y, r, ...disc });
    }
    if (o.names !== 'none') this.names(ctx, view, placed, o);
    if (this.realmNames.length && (!o.only || o.only === 'names')) this.drawRealmNames(ctx, look);
    ctx.restore();
  }


  /**
   * A body as photographed (D191): its sphere picture (made once for each size), lit from the Sun's side (the Sun
   * itself glows), Saturn inside its rings. False while its picture is still loading (drawn as a disc meanwhile).
   * One large on the screen (D5001) has the side-by-side view's picture and rings, smooth at any size and made once:
   * before, closed in on, every step of the zoom made a new one, in blocks, for the Sun in up to four seconds.
   */
  private photoBody(ctx: CanvasRenderingContext2D, id: number, x: number, y: number, r: number, sun: [number, number] | null, look: SkyLook, live: boolean): boolean {
    const across = 2 * r * Math.max(1, ctx.getTransform().a), large = across > 128, tex = large ? null : this.texture(PHOTO_TEXTURES[id]);
    const d = photoSize(across), key = `${id}|${d}`;
    let pic = large ? ballOf(id, across, 0, false, live) : tex && this.spheres.get(key);
    if (tex && !pic) {
      if (this.spheres.size > 160) this.spheres.clear();
      pic = new OffscreenCanvas(d, d);
      (pic.getContext('2d') as unknown as CanvasRenderingContext2D).putImageData(new ImageData(sphereImage(tex, d) as unknown as Uint8ClampedArray<ArrayBuffer>, d, d), 0, 0);
      this.spheres.set(key, pic);
    }
    if (!pic) return false;
    // Saturn's rings: tipped toward us, the far half behind the planet, the near half in front.
    const strip = id === 6 && !large ? this.texture(RING_TEXTURE) : null;
    const ringD = photoSize(across * RINGS.out), ringKey = `ring|${ringD}`;
    let ring = strip ? this.spheres.get(ringKey) : undefined;
    if (strip && !ring) {
      ring = new OffscreenCanvas(ringD, ringD);
      (ring.getContext('2d') as unknown as CanvasRenderingContext2D).putImageData(new ImageData(ringImage(strip, ringD) as unknown as Uint8ClampedArray<ArrayBuffer>, ringD, ringD), 0, 0);
      this.spheres.set(ringKey, ring);
    }
    const R = r * RINGS.out, tilt = RINGS.tilt;
    const drawRing = (front: boolean) => {
      if (large && id === 6) rings(ctx, x, y, r, 0, front);
      if (!ring) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - R, front ? y : y - R * tilt, 2 * R, R * tilt);
      ctx.clip();
      ctx.translate(x, y); ctx.scale(1, tilt);
      ctx.drawImage(ring as unknown as CanvasImageSource, -R, -R, 2 * R, 2 * R);
      ctx.restore();
    };
    ctx.save();
    if (id === 0 && look.glow > 0) {
      const G = r * (1.4 + look.glow), g = ctx.createRadialGradient(x, y, r * 0.8, x, y, G);
      g.addColorStop(0, `rgba(255,214,120,${0.55 * Math.max(0.3, look.glowStrength * 2)})`); g.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, G, 0, Math.PI * 2); ctx.fill();
    }
    drawRing(false);
    ctx.save();
    if (large) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip(); ctx.imageSmoothingQuality = 'high'; }
    ctx.drawImage(pic as unknown as CanvasImageSource, x - r, y - r, 2 * r, 2 * r);
    ctx.restore();
    if (id !== 0) {
      // Light from the Sun's side, the far side in shadow; a planet straight in line with the Sun lit from the left.
      let lx = -1, ly = 0;
      if (sun) { const dx = sun[0] - x, dy = sun[1] - y, n = Math.hypot(dx, dy); if (n > 1e-3) { lx = dx / n; ly = dy / n; } }
      ctx.beginPath(); ctx.arc(x, y, r + 0.5, 0, Math.PI * 2); ctx.clip();
      const g = ctx.createRadialGradient(x + lx * r * 0.55, y + ly * r * 0.55, r * 0.15, x - lx * r * 0.2, y - ly * r * 0.2, r * 1.45);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(200,200,200,1)'); g.addColorStop(1, 'rgba(10,10,14,1)');
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = g; ctx.fillRect(x - r - 1, y - r - 1, 2 * r + 2, 2 * r + 2);
    }
    ctx.restore();
    drawRing(true);
    return true;
  }

  /** A picture's pixels for wrapping small spheres (half size: enough for them), once loaded. */
  private texture(file: string): Pixels | null {
    const have = this.textures.get(file);
    if (have) return have;
    const img = imageNow(file);
    if (!img) return null;
    const w = Math.max(1, Math.round(img.naturalWidth / 2)), h = Math.max(1, Math.round(img.naturalHeight / (file === RING_TEXTURE ? 1 : 2)));
    const c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }) as unknown as CanvasRenderingContext2D;
    g.drawImage(img, 0, 0, w, h);
    const px = { data: g.getImageData(0, 0, w, h).data, width: w, height: h };
    this.textures.set(file, px);
    return px;
  }
  private textures = new Map<string, Pixels>();
  private spheres = new Map<string, OffscreenCanvas>();

  /** The look of the last frame drawn (for the grid and names). */
  private look: SkyLook = DEFAULT_SKY;

  /** The sky: its colour, a glow toward the middle, and soft clouds of colour that turn with the view. */
  private sky(ctx: CanvasRenderingContext2D, view: SpaceView, look: SkyLook, colour?: string): void {
    // (D666: light, clouds and far stars lie as in the camera's own frame, however much more of space shows round it.)
    const W = view.width, H = view.height, o = ownFrame(view), mx = o.x + o.w / 2, my = o.y + o.h / 2;
    ctx.fillStyle = colour ?? look.background;
    ctx.fillRect(0, 0, W, H);
    if (look.backgroundGlow) {
      const g = ctx.createRadialGradient(mx, my, 0, mx, my, Math.max(o.w, o.h) * 0.75);
      g.addColorStop(0, look.backgroundGlow);
      g.addColorStop(1, rgba(look.backgroundGlow, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    if (look.nebula > 0) {
      const tex = nebulaTexture(look.nebulaA, look.nebulaB);
      // (Wrapping east and west: the clouds move as the view turns round, a little as it tips.)
      const tw = o.w * 2, th = o.h * 1.3;
      let ox = o.x - ((((view.camera.lon / 360) % 1) + 1) % 1) * tw;
      while (ox > 0) ox -= tw;
      const oy = o.y - o.h * 0.15 - (view.camera.lat / 90) * o.h * 0.12;
      ctx.save();
      ctx.globalAlpha = look.nebula;
      ctx.globalCompositeOperation = 'screen';
      ctx.imageSmoothingEnabled = true;
      for (let x = ox; x < W; x += tw) ctx.drawImage(tex as unknown as CanvasImageSource, x, oy, tw, th);
      ctx.restore();
    }
  }

  /**
   * The Sun as a telescope sees it from far off (D217): a blazing white point, a wide warm glow and long thin rays (as
   * many as the look's spikes, else four). Returns the radius it counts as for clicks.
   */
  private sunStar(ctx: CanvasRenderingContext2D, x: number, y: number, look: SkyLook, u: number, flicker: number): number {
    const core = 3.2 * u * look.size, G = core * (8 + 10 * look.glow);
    ctx.save();
    ctx.globalAlpha = flicker;
    const g = ctx.createRadialGradient(x, y, 0, x, y, G);
    g.addColorStop(0, 'rgba(255,250,235,0.95)'); g.addColorStop(0.08, 'rgba(255,236,190,0.55)'); g.addColorStop(0.3, 'rgba(255,214,150,0.16)'); g.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, G, 0, Math.PI * 2); ctx.fill();
    const lines = (look.spikes || 4) / 2, L = core * 26 * look.spikeLength, w = Math.max(0.5 * u, core * 0.32);
    for (let i = 0; i < lines; i++) {
      const a = ((look.spikeAngle + (i * 180) / lines) * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a);
      for (const side of [1, -1]) {
        const tx = x + dx * L * side, ty = y + dy * L * side, ray = ctx.createLinearGradient(x, y, tx, ty);
        ray.addColorStop(0, 'rgba(255,248,230,0.95)'); ray.addColorStop(0.35, 'rgba(255,236,200,0.35)'); ray.addColorStop(1, 'rgba(255,230,190,0)');
        ctx.fillStyle = ray;
        ctx.beginPath(); ctx.moveTo(x - dy * w, y + dx * w); ctx.lineTo(tx, ty); ctx.lineTo(x + dy * w, y - dx * w); ctx.closePath(); ctx.fill();
      }
    }
    ctx.fillStyle = '#fffdf6'; ctx.beginPath(); ctx.arc(x, y, core, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return core * 2;
  }

  /** One star as the look draws it: its glow, spikes, halo, its shape and outline. */
  private star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string, look: SkyLook, weight: number, flicker: number, u: number): void {
    ctx.save();
    ctx.globalAlpha = flicker;
    if (look.glow > 0 && look.glowStrength > 0) {
      const R = r * (1 + 2.2 * look.glow), a = look.glowStrength * weight;
      const g = ctx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, rgba(colour, a)); g.addColorStop(0.35, rgba(colour, a * 0.4)); g.addColorStop(1, rgba(colour, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
    }
    if (look.spikes > 0 && weight > 0.3) {
      const L = r * 7 * look.spikeLength * weight, w = Math.max(0.45 * u, r * 0.2), lines = look.spikes / 2;
      for (let i = 0; i < lines; i++) {
        const a = ((look.spikeAngle + (i * 180) / lines) * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a);
        for (const side of [1, -1]) {
          const tx = x + dx * L * side, ty = y + dy * L * side;
          const g = ctx.createLinearGradient(x, y, tx, ty);
          g.addColorStop(0, rgba(colour, 0.9 * weight)); g.addColorStop(1, rgba(colour, 0));
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(x - dy * w, y + dx * w); ctx.lineTo(tx, ty); ctx.lineTo(x + dy * w, y - dx * w); ctx.closePath(); ctx.fill();
        }
      }
    }
    if (look.halo > 0 && weight > 0.4) {
      ctx.strokeStyle = rgba(colour, look.halo * 0.6 * weight);
      ctx.lineWidth = Math.max(0.6 * u, r * 0.16);
      ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, Math.PI * 2); ctx.stroke();
    }
    const path = new Path2D();
    const poly = (n: number, outer: number, inner: number, turn: number) => {
      for (let i = 0; i < n * 2; i++) {
        const a = turn + (i * Math.PI) / n, q = i % 2 ? inner : outer;
        if (i) path.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); else path.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
      }
      path.closePath();
    };
    let stroke = false;
    switch (look.shape) {
      case 'soft': {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.7);
        g.addColorStop(0, colour); g.addColorStop(0.5, rgba(colour, 0.7)); g.addColorStop(1, rgba(colour, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 1.7, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        return;
      }
      case 'diamond': path.moveTo(x, y - r * 1.35); path.lineTo(x + r, y); path.lineTo(x, y + r * 1.35); path.lineTo(x - r, y); path.closePath(); break;
      case 'sparkle4': poly(4, r * 1.9, r * 0.5, -Math.PI / 2); break;
      case 'sparkle6': poly(6, r * 1.8, r * 0.6, -Math.PI / 2); break;
      case 'square': path.rect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8); break;
      case 'dot': path.arc(x, y, Math.max(0.6 * u, r * 0.55), 0, Math.PI * 2); break;
      case 'ring': path.arc(x, y, r * 1.15, 0, Math.PI * 2); stroke = true; break;
      case 'cross': path.moveTo(x - r * 1.5, y); path.lineTo(x + r * 1.5, y); path.moveTo(x, y - r * 1.5); path.lineTo(x, y + r * 1.5); stroke = true; break;
      default: path.arc(x, y, r, 0, Math.PI * 2);
    }
    if (look.outline > 0) { ctx.strokeStyle = look.outlineColour; ctx.lineWidth = look.outline * u * 2 + (stroke ? Math.max(1, r * 0.4) : 0); ctx.lineJoin = 'round'; ctx.stroke(path); }
    if (stroke) {
      ctx.strokeStyle = colour; ctx.lineWidth = Math.max(1 * u, r * 0.4); ctx.lineCap = 'round'; ctx.stroke(path);
      if (look.shape === 'ring') { ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, Math.max(0.7 * u, r * 0.35), 0, Math.PI * 2); ctx.fill(); }
    } else { ctx.fillStyle = colour; ctx.fill(path); }
    ctx.restore();
  }

  /** On a chart (D131): how far above (+) or below the plane a star stands, as a number or as a symbol. */
  private height(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, z: number, look: SkyLook, u: number): void {
    ctx.save();
    const c = look.names;
    if (look.heights === 'numbers') {
      ctx.font = `500 ${(size * 0.78).toFixed(1)}px ${NAME_FONTS[look.nameFont]}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.strokeStyle = rgba(look.background, 0.8); ctx.lineWidth = 2.4 * u; ctx.lineJoin = 'round';
      ctx.strokeText(heightLabel(z), x, y);
      ctx.fillStyle = rgba(c, 0.62);
      ctx.fillText(heightLabel(z), x, y);
    } else {
      // Above: a filled mark pointing up; below: an open one pointing down.
      const sz = size * 0.32, cx = x + sz, d = z > 0 ? -1 : 1;
      ctx.beginPath(); ctx.moveTo(cx, y + d * sz); ctx.lineTo(cx - sz * 0.9, y - d * sz * 0.6); ctx.lineTo(cx + sz * 0.9, y - d * sz * 0.6); ctx.closePath();
      if (z > 0) { ctx.fillStyle = rgba(c, 0.85); ctx.fill(); } else { ctx.strokeStyle = rgba(c, 0.85); ctx.lineWidth = Math.max(0.8, 1.1 * u); ctx.stroke(); }
    }
    ctx.restore();
  }
  /** How wide a star's height is written beside its name (numbers: in the smaller lettering). */
  private heightWidth(ctx: CanvasRenderingContext2D, z: number, size: number, look: SkyLook): number {
    if (look.heights === 'symbols') return size * 0.64;
    const font = ctx.font;
    ctx.font = `500 ${(size * 0.78).toFixed(1)}px ${NAME_FONTS[look.nameFont]}`;
    const w = ctx.measureText(heightLabel(z)).width;
    ctx.font = font;
    return w;
  }

  /** A chart's grid (D131): squares or hexes every so many light-years, numbered faintly, over what is in view. */
  private chartGrid(ctx: CanvasRenderingContext2D, view: SpaceView, radius: number, look: SkyLook, rings?: Array<{ r: number; label: string }>): void {
    if (look.chartGrid === 'none') return;
    const u = view.unit, W = view.width, H = view.height, sc = view.scale, o = ownFrame(view);
    const step = look.chartSpacing > 0 ? look.chartSpacing : rings?.length ? Math.min(...rings.map((x) => x.r)) : Math.max(1, radius / 5);
    if (step * sc < 6) return;
    // The map's extent on the chart: from the picture's corners (the chart may be turned).
    const rot = (view.camera.rotation * Math.PI) / 180, cr = Math.cos(rot), sr = Math.sin(rot);
    const back = (sx: number, sy: number) => { const dx = sx - o.x - o.w / 2, dy = sy - o.y - o.h / 2; const x = dx * cr + dy * sr, y = -dx * sr + dy * cr; return [view.target[0] + x / sc, view.target[1] - y / sc]; };
    const corners = [back(0, 0), back(W, 0), back(0, H), back(W, H)];
    const x0 = Math.min(...corners.map((c) => c[0])), x1 = Math.max(...corners.map((c) => c[0])), y0 = Math.min(...corners.map((c) => c[1])), y1 = Math.max(...corners.map((c) => c[1]));
    ctx.save();
    ctx.strokeStyle = rgba(look.grid, look.gridOpacity);
    ctx.lineWidth = Math.max(0.8, 1.1 * u);
    ctx.fillStyle = rgba(look.grid, Math.min(1, look.gridOpacity * 1.8));
    ctx.font = `500 ${Math.max(7, 9.5 * u).toFixed(1)}px ${NAME_FONTS[look.nameFont]}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const P = (x: number, y: number): [number, number, number] => view.project([x, y, 0]) ?? [NaN, NaN, 0];
    if (look.chartGrid === 'squares') {
      const i0 = Math.floor(x0 / step), i1 = Math.ceil(x1 / step), j0 = Math.floor(y0 / step), j1 = Math.ceil(y1 / step);
      if ((i1 - i0) + (j1 - j0) > 600) { ctx.restore(); return; }
      ctx.beginPath();
      for (let i = i0; i <= i1; i++) { const a = P(i * step, y0), b = P(i * step, y1); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
      for (let j = j0; j <= j1; j++) { const a = P(x0, j * step), b = P(x1, j * step); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
      ctx.stroke();
      // (Each line's distance from the Sun, at the picture's bottom and left edges.)
      if (step * sc > 34 * u) {
        for (let i = i0; i <= i1; i++) { const p = P(i * step, y0 + (y1 - y0) * 0.02); if (p[0] > 12 && p[0] < W - 12) ctx.fillText(`${round(i * step)}`, p[0], Math.min(H - 8 * u, p[1])); }
        for (let j = j0; j <= j1; j++) { const p = P(x0 + (x1 - x0) * 0.02, j * step); if (p[1] > 12 && p[1] < H - 12) ctx.fillText(`${round(j * step)}`, Math.max(14 * u, p[0]), p[1]); }
      }
    } else {
      // Flat-topped hexes, `step` from side to side; numbered column and row (as sector maps are) when large enough.
      const s = step / Math.sqrt(3), wcol = 1.5 * s, hrow = step;
      const c0 = Math.floor(x0 / wcol) - 1, c1 = Math.ceil(x1 / wcol) + 1, r0 = Math.floor(y0 / hrow) - 1, r1 = Math.ceil(y1 / hrow) + 1;
      if ((c1 - c0) * (r1 - r0) > 6000) { ctx.restore(); return; }
      const label = s * sc > 30 * u;
      ctx.beginPath();
      for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) {
        const cx = c * wcol, cy = r * hrow + (c & 1 ? hrow / 2 : 0);
        for (let k = 0; k <= 6; k++) { const a = (k * Math.PI) / 3, q = P(cx + s * Math.cos(a), cy + s * Math.sin(a)); if (k) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
      }
      ctx.stroke();
      if (label) for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) {
        const cy = r * hrow + (c & 1 ? hrow / 2 : 0), q = P(c * wcol, cy - hrow * 0.36);
        ctx.fillText(`${String(((c % 100) + 100) % 100).padStart(2, '0')}${String(((r % 100) + 100) % 100).padStart(2, '0')}`, q[0], q[1]);
      }
    }
    ctx.restore();
    function round(v: number) { return Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString('en-GB')}k` : `${Math.round(v * 10) / 10}`; }
  }

  private realmCache: {
    key: string; canvas: OffscreenCanvas; labels: Array<{ name: string; colour: string; x: number; y: number; room: number; cells: number }>;
    lines: Array<{ colour: string; width: number; segs: number[]; front: boolean }>;
  } | null = null;

  /** Realms as the look draws them (D132): territories with borders (and fronts), soft glows, or not at all. */
  private realmsAs(ctx: CanvasRenderingContext2D, view: SpaceView, cat: StarCatalogue, o: SpaceDrawOptions, look: SkyLook, drawNow = true): void {
    const holdings = o.holdings!;
    this.realmNames = [];
    const reach = o.realmReach ?? REALM_REACH_LY, names = o.realmNames !== false && !o.row;
    if (look.realms === 'none') return;
    if (look.realms === 'glow') {
      const live = new Map([...holdings].filter(([, h]) => h.owner));
      if (live.size) this.realms(ctx, view, cat, live, names, reach);
      return;
    }
    // (The fill in cells of two pixels at HD and below, of four at 4K: it is soft; the lines are drawn as lines, sharp at any size.)
    const W = view.width, H = view.height, u = view.unit, cell = Math.max(2, Math.round(ownFrame(view).w / 960));
    const owners: Array<{ id: string; name: string; colour: string }> = [], index = new Map<string, number>();
    const ownerOf = (id: string, name: string, colour: string) => { let i = index.get(id); if (i === undefined) { i = owners.length; index.set(id, i); owners.push({ id, name, colour }); } return i; };
    const sites: TerritorySite[] = [];
    let sig = '';
    for (const [id, h] of holdings) {
      const f = Math.max(0, Math.min(1, h.fresh ?? 1)), grow = 1 - (1 - f) * (1 - f), rounds = roundsOf(view, cat.byId.get(id), reach, grow);
      if (!rounds.length) continue;
      // (Changing hands: the new holder's space grows out from the star over the one before; given up: it shrinks back to it.)
      const owner = h.owner ? ownerOf(h.owner, h.name, h.color) : -1, from = h.from ? ownerOf(h.from.owner, h.from.name, h.from.color) : -1;
      if (owner < 0 && (from < 0 || grow >= 1)) continue;
      for (const [x, y, r] of rounds) { sites.push({ x, y, r, owner, from, grow }); sig += `${id}:${h.owner}:${h.from?.owner ?? ''}:${grow.toFixed(4)}:${x.toFixed(2)},${y.toFixed(2)};`; }
    }
    const war = new Set<string>();
    for (const [a, b] of o.wars ?? []) { war.add(`${a}|${b}`); war.add(`${b}|${a}`); }
    const c = view.camera;
    const key = `${W}x${H}|${cell}|${c.lon}|${c.lat}|${c.zoom}|${c.rotation}|${c.target?.join(',') ?? ''}|${view.chart ? 1 : 0}|${view.scale}|${look.realmFill}|${look.realmBorder}|${look.realmGlow}|${[...war].join(',')}|${owners.map((x) => x.colour + x.name).join(',')}|${sig}`;
    let kept = this.realmCache;
    if (!kept || kept.key !== key) {
      const field = territoryField(W, H, cell, sites, owners.length);
      const img = paintTerritory(field, { colours: owners.map((x) => hexRgb(x.colour)), fill: look.realmFill, glow: look.realmGlow, unit: u });
      const canvas = new OffscreenCanvas(field.cols, field.rows);
      (canvas.getContext('2d') as OffscreenCanvasRenderingContext2D).putImageData(img, 0, 0);
      const labels = realmLabels(field, owners.length).map((l, i) => (l ? { name: owners[i].name, colour: owners[i].colour, ...l } : null)).filter((l): l is NonNullable<typeof l> => !!l);
      // The border lines: a realm's edge in its own colour, lightened; between two realms, the two mixed; between two at war, a front.
      const w = look.realmBorder * u, light = (c: string) => mix(c, '#ffffff', 0.28);
      const lines = w <= 0 ? [] : territoryBorders(field).map(({ a, b, segs }) => {
        const front = b >= 0 && war.has(`${owners[a].id}|${owners[b].id}`);
        return { colour: front ? FRONT_COLOUR : b < 0 ? light(owners[a].colour) : mix(light(owners[a].colour), light(owners[b].colour), 0.5), width: front ? w * 1.8 + 0.8 * u : w, segs, front };
      }).sort((x, y) => Number(x.front) - Number(y.front));
      kept = this.realmCache = { key, canvas, labels, lines };
    }
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(kept.canvas as unknown as CanvasImageSource, 0, 0, kept.canvas.width * cell, kept.canvas.height * cell);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const l of kept.lines) {
      // (One path a line, stroked once: its pieces join without overlaps showing.)
      const path = new Path2D();
      for (let i = 0; i < l.segs.length; i += 4) { path.moveTo(l.segs[i], l.segs[i + 1]); path.lineTo(l.segs[i + 2], l.segs[i + 3]); }
      // (A front glows: a wide faint line under it.)
      if (l.front) { ctx.strokeStyle = rgba(l.colour, 0.22); ctx.lineWidth = l.width * 3.5; ctx.stroke(path); }
      ctx.strokeStyle = rgba(l.colour, 0.92); ctx.lineWidth = l.width;
      ctx.stroke(path);
    }
    ctx.restore();
    this.realmNames = [];
    if (names) {
      ctx.save();
      for (const l of kept.labels) {
        // (Only realms with room for a name: as large as their room allows, spaced out, never wider than the realm.)
        if (l.room < 10 * u || l.cells * cell * cell < 900 * u * u) continue;
        let size = Math.max(10 * u, Math.min(30 * u, l.room * 0.55));
        const text = l.name.toUpperCase();
        ctx.font = `700 ${size.toFixed(1)}px ${NAME_FONTS[look.nameFont]}`;
        const room = Math.sqrt(l.cells) * cell * 1.1, w = ctx.measureText(text).width * 1.08;
        if (w > room) size = Math.max(9 * u, size * (room / w));
        ctx.font = `700 ${size.toFixed(1)}px ${NAME_FONTS[look.nameFont]}`;
        const tw = ctx.measureText(text).width * 1.08;
        // (Inside the frame, D180: a realm running off the edge has its name moved in, not cut.)
        const m = 4 * u, x = Math.min(view.width - tw / 2 - m, Math.max(tw / 2 + m, l.x)), y = Math.min(view.height - size * 0.6 - m, Math.max(size * 0.6 + m, l.y));
        this.realmNames.push({ text, x, y, size, colour: l.colour, box: [x - tw / 2, y - size * 0.6, x + tw / 2, y + size * 0.6] });
      }
      ctx.restore();
      if (drawNow) this.drawRealmNames(ctx, look);
    }
  }

  /** Realms' names (D132) worked out with their territories, drawn over the stars and their names. */
  private realmNames: Array<{ text: string; x: number; y: number; size: number; colour: string; box: [number, number, number, number] }> = [];
  private drawRealmNames(ctx: CanvasRenderingContext2D, look: SkyLook): void {
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (const n of this.realmNames) {
      ctx.font = `700 ${n.size.toFixed(1)}px ${NAME_FONTS[look.nameFont]}`;
      if ('letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${(n.size * 0.08).toFixed(1)}px`;
      ctx.strokeStyle = rgba(look.background, 0.85); ctx.lineWidth = Math.max(2, n.size * 0.22);
      ctx.strokeText(n.text, n.x, n.y);
      ctx.fillStyle = n.colour;
      ctx.fillText(n.text, n.x, n.y);
    }
    ctx.restore();
  }

  /** How the galaxy in three dimensions stands after the last frame (null: not drawn so): samples taken, whether it rests, and the texel of its close map (D435; 0 none). */
  lastVolume: { samples: number; done: boolean; ready: boolean; close?: number; /** (D3011) Nothing new to show for so long (ms). */ later?: number; /** (D3015) How far it has come in the place of its picture from above (none: wholly). */ coming?: number; /** (D3029) How far the galaxy itself is, while it is being made (0..1; none: all of it is there). */ making?: number } | null = null;
  /**
   * A galaxy in three dimensions (D434): its light from the graphics card, added to the sky (on a transparent frame or
   * a light sky, its light as the opacity instead). False where the card cannot draw it (the caller draws its flat
   * picture); while its maps are being made, nothing yet (`lastVolume.ready` false).
   */
  private volume(ctx: CanvasRenderingContext2D, view: SpaceView, v: NonNullable<SpaceDrawOptions['volume']>, look: SkyLook, transparent: boolean): boolean {
    const vol = galaxyVolume();
    if (!vol) return false;
    const m = ctx.getTransform(), k = Math.max(0.25, Math.hypot(m.a, m.b));
    const alpha = galaxyAlpha(look, transparent);
    if (v.picture) {
      this.lastVolume = { samples: 0, done: true, ready: true };
      this.lay(ctx, v.picture, view, alpha);
      return true;
    }
    if (v.still) {
      const c = vol.still(v.galaxy, v.look, view, k, alpha, v.still);
      if (!c) return false;
      this.lastVolume = { samples: v.still, done: true, ready: true };
      this.lay(ctx, c, view, alpha);
      return true;
    }
    const r = vol.view(v.galaxy, v.look, view, k, alpha);
    if (!r) {
      this.lastVolume = vol.ok ? { samples: 0, done: false, ready: false, later: vol.later, making: 0 } : null;
      const pic = this.lastVolume && v.first?.(); this.sight = pic ? { pic, since: 0, from: seenFrom(view) } : null;
      if (pic) this.firstSight(ctx, view, pic, look, transparent, 1);
      return false;
    }
    // (D3015: there at last, it comes softly in the place of the picture seen meanwhile, which is then let go of. That one is sharp and the draft is not: seen well from above it stays till the
    // galaxy has all its detail, or the view is moved.)
    const making = r.share !== undefined && r.share < 1 ? { making: r.share } : {};
    let s = 1; if (this.sight && v.first?.() !== this.sight.pic) this.sight = null;
    const sight = this.sight;
    if (sight) {
      const now = performance.now();
      if (!sight.since && r.draft && seenFrom(view) === sight.from && (view.chart || Math.abs(view.forward[2]) > SIGHT_UP)) { this.lastVolume = { samples: 0, done: false, ready: true, later: vol.later, coming: 0, ...making }; this.firstSight(ctx, view, sight.pic, look, transparent, 1); return true; }
      sight.since ||= now; const t = Math.min(1, (now - sight.since) / SIGHT_MS); s = t * t * (3 - 2 * t);
      if (s === 1) { this.sight = null; this.between = null; this.pictureLayer = null; galaxyGL()?.forget(); sightPassed(v.galaxy); }
    }
    // (close: the texel of the close map in use, light-years, D435; 0 none.)
    this.lastVolume = { samples: r.samples, done: r.done && s === 1, ready: true, close: r.close, later: s < 1 ? undefined : vol.later, ...making, ...(s < 1 ? { coming: s } : {}) };
    this.lay(ctx, sight && s < 1 ? this.passing(ctx, view, sight.pic, r.canvas, look, transparent, s) : r.canvas, view, alpha);
    return true;
  }
  /** (D3015) The picture from above passing into the galaxy itself: their light added up by their shares, so that it stays as bright all the while. */
  private passing(ctx: CanvasRenderingContext2D, view: SpaceView, pic: GalaxyImage, galaxy: CanvasImageSource, look: SkyLook, transparent: boolean, s: number): OffscreenCanvas {
    const m = ctx.getTransform(), k = Math.max(0.25, Math.hypot(m.a, m.b)), W = Math.max(1, Math.ceil(view.width * k)), H = Math.max(1, Math.ceil(view.height * k));
    if (!this.between || this.between.width !== W || this.between.height !== H) this.between = new OffscreenCanvas(W, H);
    const g = this.between.getContext('2d')! as unknown as CanvasRenderingContext2D; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(k, 0, 0, k, 0, 0);
    this.firstSight(g, view, pic, look, transparent, 1 - s);
    g.save(); g.globalAlpha = s; g.globalCompositeOperation = 'lighter'; g.drawImage(galaxy, 0, 0, view.width, view.height); g.restore();
    return this.between;
  }
  private between: OffscreenCanvas | null = null;
  /** (D3015) A galaxy's picture from above in its place while it is being made: since when (ms) the one in three dimensions has been coming in; the view it was last seen in. */
  private sight: { pic: GalaxyImage; since: number; from: string } | null = null;
  /** The same laid on the disc, so strong; from near the disc's edge a flat picture says nothing, and is not shown. */
  private firstSight(ctx: CanvasRenderingContext2D, view: SpaceView, pic: GalaxyImage, look: SkyLook, transparent: boolean, strength: number): void {
    const up = view.chart ? 1 : Math.max(0, Math.min(1, (Math.abs(view.forward[2]) - 0.08) / 0.17)), a = strength * up * up * (3 - 2 * up); if (a <= 0) return;
    ctx.save(); ctx.globalAlpha *= a; this.galaxyPicture(ctx, view, pic, look, transparent); ctx.restore();
  }
  private lay(ctx: CanvasRenderingContext2D, c: CanvasImageSource, view: SpaceView, alpha: boolean): void {
    ctx.save();
    if (!alpha) ctx.globalCompositeOperation = 'screen';
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(c, 0, 0, view.width, view.height);
    ctx.restore();
  }
  private photoKept = new WeakMap<object, OffscreenCanvas>();
  /** A render's picture with its light as its opacity (for a transparent frame or a light sky), made once. */
  private photoAlpha(img: CanvasImageSource & { width: number; height: number }): OffscreenCanvas {
    let c = this.photoKept.get(img);
    if (c) return c;
    c = new OffscreenCanvas(img.width, img.height);
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0);
    const id = g.getImageData(0, 0, img.width, img.height), px = id.data;
    for (let i = 0; i < px.length; i += 4) {
      const a = Math.max(px[i], px[i + 1], px[i + 2]);
      if (!a) { px[i + 3] = 0; continue; }
      px[i] = (px[i] * 255) / a; px[i + 1] = (px[i + 1] * 255) / a; px[i + 2] = (px[i + 2] * 255) / a; px[i + 3] = a;
    }
    g.putImageData(id, 0, 0);
    this.photoKept.set(img, c);
    return c;
  }
  /** A galaxy map's render (D434), laid flat where its picture view puts it. */
  private photo(ctx: CanvasRenderingContext2D, view: PictureView, img: CanvasImageSource, look: SkyLook, transparent: boolean): void {
    const f = view.picture.fit;
    const alpha = galaxyAlpha(look, transparent);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, view.width, view.height); ctx.clip();
    if (!alpha) ctx.globalCompositeOperation = 'screen';
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.translate((view.own?.x ?? 0) + f.w / 2, (view.own?.y ?? 0) + f.h / 2);
    ctx.transform(f.cos, f.sin, -f.sin, f.cos, 0, 0);
    ctx.scale(f.s, f.s);
    ctx.translate(-f.cx, -f.cy);
    ctx.drawImage(alpha && 'width' in img ? this.photoAlpha(img as CanvasImageSource & { width: number; height: number }) : img, 0, 0);
    ctx.restore();
  }

  private pictureLayer: OffscreenCanvas | null = null;
  private pictureKey = '';
  /**
   * A galaxy as its picture (D193): the picture laid on the galactic plane and seen from the camera. Drawn once
   * for a view onto a layer of its own (in the picture's pixels at their finest, whatever the canvas's scale), then
   * added to the sky: its light over the sky's. On a transparent frame or a light sky the light becomes the
   * layer's opacity instead, so the galaxy stands on whatever is behind it.
   */
  private galaxyPicture(ctx: CanvasRenderingContext2D, view: SpaceView, pic: GalaxyImage, look: SkyLook, transparent: boolean): void {
    const m = ctx.getTransform(), k = Math.max(0.25, Math.hypot(m.a, m.b));
    const W = Math.max(1, Math.ceil(view.width * k)), H = Math.max(1, Math.ceil(view.height * k));
    if (!this.pictureLayer || this.pictureLayer.width !== W || this.pictureLayer.height !== H) { this.pictureLayer = new OffscreenCanvas(W, H); this.pictureKey = ''; }
    const [br, bg, bb] = hexRgb(look.background);
    const alpha = transparent || 0.299 * br + 0.587 * bg + 0.114 * bb > 128;
    const key = `${pic.version}|${seenFrom(view)}|${alpha ? 1 : 0}`;
    if (key !== this.pictureKey) { this.paintPicture(view, pic, W, H, k, alpha); this.pictureKey = key; }
    ctx.save();
    if (!alpha) ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(this.pictureLayer, 0, 0, view.width, view.height);
    ctx.restore();
  }
  private paintPicture(view: SpaceView, pic: GalaxyImage, W: number, H: number, k: number, alpha: boolean): void {
    const g = this.pictureLayer!.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.clearRect(0, 0, W, H);
    // The graphics card lays the picture on the plane in one go; without it, the plane is drawn in pieces below.
    const card = galaxyGL()?.draw(pic, view, W, H, k, alpha) ?? null;
    if (card) g.drawImage(card, 0, 0);
    else this.picturePieces(g, view, pic, k);
    // Seen from near its edge the flat picture thins to a line: the bulge stands out of the plane, a round glow.
    if (!view.chart) {
      const tilt = 1 - Math.abs(view.forward[2]), p = view.project([0, 0, 0]);
      if (tilt > 0.3 && p) {
        const t = Math.min(1, (tilt - 0.3) / 0.6), r = Math.max(2, pic.bulge * 2.6 * view.scale * p[2] * k);
        const grad = g.createRadialGradient(p[0] * k, p[1] * k, 0, p[0] * k, p[1] * k, r);
        grad.addColorStop(0, `rgba(255,236,196,${(0.9 * t).toFixed(3)})`); grad.addColorStop(0.35, `rgba(255,214,150,${(0.4 * t).toFixed(3)})`); grad.addColorStop(1, 'rgba(255,190,120,0)');
        g.globalCompositeOperation = 'lighter';
        g.fillStyle = grad;
        g.fillRect(p[0] * k - r, p[1] * k - r, 2 * r, 2 * r);
        g.globalCompositeOperation = 'source-over';
      }
    }
    if (alpha && !card) {
      // The light as opacity: as bright over black as before, and clear where there is none.
      const id = g.getImageData(0, 0, W, H), px = id.data;
      for (let i = 0; i < px.length; i += 4) {
        if (!px[i + 3]) continue;
        const a = Math.max(px[i], px[i + 1], px[i + 2]);
        if (!a) { px[i + 3] = 0; continue; }
        px[i] = (px[i] * 255) / a; px[i + 1] = (px[i + 1] * 255) / a; px[i + 2] = (px[i + 2] * 255) / a; px[i + 3] = (a * px[i + 3]) / 255;
      }
      g.putImageData(id, 0, 0);
    }
  }
  /** The picture on its plane without the graphics card: in pieces, each a parallelogram. */
  private picturePieces(g: OffscreenCanvasRenderingContext2D, view: SpaceView, pic: GalaxyImage, k: number): void {
    // (Plain smoothing: the copy of the picture nearest the screen's fineness is chosen below, so nothing is drawn much smaller than it is.)
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'low';
    const E = pic.extent;
    // The smallest copy of the picture still as fine as the screen (a larger one drawn small would flicker as the view moves).
    let level = pic.levels[0];
    for (const l of pic.levels) if (l.size / (2 * E) >= view.scale * k * 0.9) level = l;
    const S = level.size;
    const P = (u: number, v: number) => view.project([-E + u * 2 * E, E - v * 2 * E, 0]);
    // The plane in pieces, each drawn as a parallelogram: pieces are halved until perspective bends them by less than a
    // pixel (a flat chart is one piece), and overlap their neighbours by a hair so that no seam shows.
    const piece = (u0: number, v0: number, u1: number, v1: number, depth: number): void => {
      const a = P(u0, v0), b = P(u1, v0), c = P(u0, v1), d = P(u1, v1);
      const split = (): void => {
        const um = (u0 + u1) / 2, vm = (v0 + v1) / 2;
        piece(u0, v0, um, vm, depth + 1); piece(um, v0, u1, vm, depth + 1); piece(u0, vm, um, v1, depth + 1); piece(um, vm, u1, v1, depth + 1);
      };
      if (!a || !b || !c || !d) { if (depth < 6) split(); return; }
      if (Math.max(a[0], b[0], c[0], d[0]) < -2 || Math.min(a[0], b[0], c[0], d[0]) > view.width + 2 || Math.max(a[1], b[1], c[1], d[1]) < -2 || Math.min(a[1], b[1], c[1], d[1]) > view.height + 2) return;
      const bend = Math.hypot(a[0] + d[0] - b[0] - c[0], a[1] + d[1] - b[1] - c[1]) * k;
      if (depth < 7 && (bend > 1.2 || (!view.chart && depth < 1))) { split(); return; }
      const e1x = (b[0] - a[0] + d[0] - c[0]) / 2, e1y = (b[1] - a[1] + d[1] - c[1]) / 2, e2x = (c[0] - a[0] + d[0] - b[0]) / 2, e2y = (c[1] - a[1] + d[1] - b[1]) / 2;
      const ox = (a[0] + b[0] + c[0] + d[0]) / 4 - (e1x + e2x) / 2, oy = (a[1] + b[1] + c[1] + d[1]) / 4 - (e1y + e2y) / 2;
      const sx = u0 * S, sy = v0 * S, sw = (u1 - u0) * S, sh = (v1 - v0) * S;
      const padU = Math.min(sw / 2, (1.0 * sw) / Math.max(1e-6, Math.hypot(e1x, e1y) * k)), padV = Math.min(sh / 2, (1.0 * sh) / Math.max(1e-6, Math.hypot(e2x, e2y) * k));
      const x0 = Math.max(0, sx - padU), x1 = Math.min(S, sx + sw + padU), y0 = Math.max(0, sy - padV), y1 = Math.min(S, sy + sh + padV);
      g.setTransform((e1x * k) / sw, (e1y * k) / sw, (e2x * k) / sh, (e2y * k) / sh, ox * k, oy * k);
      g.drawImage(level.image, x0, y0, x1 - x0, y1 - y0, x0 - sx, y0 - sy, x1 - x0, y1 - y0);
    };
    piece(0, 0, 1, 1, 0);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  private dustLayer: OffscreenCanvas | null = null;
  /**
   * A galaxy's glow (D116): its many faint points, each a little soft square as large as the part of
   * the galaxy it stands for, added up on a layer of their own (so that crowded parts glow), then laid
   * on the sky.
   */
  private dust(ctx: CanvasRenderingContext2D, view: SpaceView, d: GalaxyDust): void {
    const W = Math.max(1, Math.ceil(view.width)), H = Math.max(1, Math.ceil(view.height));
    if (!this.dustLayer || this.dustLayer.width !== W || this.dustLayer.height !== H) { this.dustLayer = new OffscreenCanvas(W, H); this.dustKey = ''; }
    // (The same view of the same galaxy: the glow drawn before, while the date or the realms change.)
    const c = view.camera, key = `${c.lon}|${c.lat}|${c.zoom}|${c.rotation}|${c.target?.join(',') ?? ''}|${view.scale}|${view.own?.x ?? 0},${view.own?.y ?? 0}`;
    if (this.dustKey !== key || this.dustOf !== d) this.paintDust(view, d, W, H);
    this.dustKey = key; this.dustOf = d;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.dustLayer, 0, 0);
    ctx.restore();
  }
  private dustKey = '';
  private dustOf: GalaxyDust | null = null;
  /** A soft round grain of each of the glow's colours (made once). */
  private grainSprites: { colors: string[]; sprites: OffscreenCanvas[] } | null = null;
  private grains(colors: string[]): OffscreenCanvas[] {
    if (this.grainSprites && this.grainSprites.colors.join() === colors.join()) return this.grainSprites.sprites;
    const sprites = colors.map((col) => {
      const s = new OffscreenCanvas(64, 64), g = s.getContext('2d')!;
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, rgba(col, 1)); grad.addColorStop(0.45, rgba(col, 0.5)); grad.addColorStop(1, rgba(col, 0));
      g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
      return s;
    });
    this.grainSprites = { colors: [...colors], sprites };
    return sprites;
  }
  private paintDust(view: SpaceView, d: GalaxyDust, W: number, H: number): void {
    const g = this.dustLayer!.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    const base = d.size * view.scale, alpha = [0.07, 0.07, 0.045, 0.15];
    const sprites = this.grains(d.colors);
    for (let c = 0; c < d.colors.length; c++) {
      g.fillStyle = d.colors[c];
      for (let i = 0; i < d.count; i++) {
        if (d.points[i * 4 + 3] !== c) continue;
        const p = view.project([d.points[i * 4], d.points[i * 4 + 1], d.points[i * 4 + 2]]);
        if (!p) continue;
        const r = Math.max(0.7, base * p[2]), R = r * 1.6;
        if (p[0] < -R || p[1] < -R || p[0] > W + R || p[1] > H + R) continue;
        // (Smaller grains keep their brightness: what they stand for is as bright, only smaller.)
        const a = Math.min(0.6, alpha[c] * Math.max(1, 2.2 / r));
        // Close in, a grain is a soft round glow (D180: squares of thirty pixels made a mosaic of the sky); far out,
        // a pixel or two across, a square looks the same and costs less. (The glow fades to its edge: as much light
        // as the square it replaces from a disc 1.6 times as wide.)
        if (r < 1.2) { g.globalAlpha = a; g.fillRect(p[0] - r, p[1] - r, 2 * r, 2 * r); }
        else { g.globalAlpha = Math.min(0.9, a * 1.5); g.drawImage(sprites[c], p[0] - R, p[1] - R, 2 * R, 2 * R); }
      }
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }

  /** The names of a galaxy's arms (D116), faint, along the arms. */
  private armNames(ctx: CanvasRenderingContext2D, view: SpaceView, names: Array<{ name: string; at: Vec3 }>): void {
    const u = view.unit, size = Math.max(9, 13 * u);
    ctx.save();
    ctx.font = `italic 500 ${size.toFixed(1)}px "Segoe UI", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(190,210,255,0.62)';
    for (const a of names) {
      const box = this.armBox(ctx, view, a.name, a.at, size, '"Segoe UI", Arial, sans-serif');
      if (!box || this.armBoxes.some((b) => overlaps(b, box))) continue;
      this.armBoxes.push(box);
      ctx.fillText(a.name, (box[0] + box[2]) / 2, (box[1] + box[3]) / 2);
    }
    ctx.restore();
  }

  /** Where an arm's name is written, about (its middle at the arm's point, as wide as the name). */
  private armBox(ctx: CanvasRenderingContext2D, view: SpaceView, text: string, at: Vec3, size: number, font: string): [number, number, number, number] | null {
    const p = view.project(at);
    if (!p) return null;
    const was = ctx.font;
    ctx.font = `500 ${size.toFixed(1)}px ${font}`;
    const w = ctx.measureText(text).width * 1.15;
    ctx.font = was;
    return [p[0] - w / 2, p[1] - size * 0.7, p[0] + w / 2, p[1] + size * 0.7];
  }
  /**
   * (start-92, D916) Where a galaxy map's places are drawn (its symbols, not its star systems) and the home's name (to the
   * right of its symbol, where the names put it first): boxes the arms' names keep clear of.
   */
  private placeBoxes(ctx: CanvasRenderingContext2D, view: SpaceView, cat: StarCatalogue, look: SkyLook): Array<[number, number, number, number]> {
    const u = view.unit, r = 7 * u, out: Array<[number, number, number, number]> = [];
    const size = Math.max(10.5, 11.5 * u * (1 + 0.08 * Math.max(0, view.camera.zoom)));
    for (const s of cat.stars) {
      if (s.minor) continue;
      const p = view.project([s.x, s.y, s.z]);
      if (!p || p[0] < -20 || p[1] < -20 || p[0] > view.width + 20 || p[1] > view.height + 20) continue;
      out.push([p[0] - r, p[1] - r, p[0] + r, p[1] + r]);
      if (s.id === 0) {
        const was = ctx.font;
        ctx.font = `500 ${size.toFixed(1)}px ${NAME_FONTS[look.nameFont]}`;
        const w = ctx.measureText(s.name).width;
        ctx.font = was;
        // (With the room the names keep round them, D180.)
        out.push([p[0] + 9.5 * u - size * 0.9, p[1] - size * 0.9, p[0] + 9.5 * u + w + size * 0.9, p[1] + size * 0.9]);
      }
    }
    return out;
  }
  /** The arms' names written in the last frame (the stars' names keep clear of them). */
  private armBoxes: Array<[number, number, number, number]> = [];

  /** The star drawn nearest to (x, y), within a few pixels of its disc, or null. */
  starAt(x: number, y: number, slack = 6): number | null {
    let best: number | null = null, bestD = Infinity;
    for (const s of this.lastStars) {
      if (s.hidden) continue; const d = Math.hypot(s.x - x, s.y - y);
      if (d <= Math.max(s.r + slack, 9) && d < bestD) { best = s.id; bestD = d; }
    }
    return best;
  }

  private farStars(ctx: CanvasRenderingContext2D, view: SpaceView, amount = 1): void {
    const { right, up, forward } = view, W = view.width, H = view.height, o = ownFrame(view);
    // Infinitely far: only the camera's direction moves them. (The lens's zoom spreads them out.)
    const f = (Math.min(o.w, o.h) * 0.46) * Math.pow(2, view.camera.zoom) * 3;
    const rot = (view.camera.rotation * Math.PI) / 180, cr = Math.cos(rot), sr = Math.sin(rot);
    for (const [x, y, z, b] of FAR_STARS) {
      const d = x * forward[0] + y * forward[1] + z * forward[2];
      if (d <= 0.05) continue;
      const px = ((x * right[0] + y * right[1] + z * right[2]) / d) * f, py = -((x * up[0] + y * up[1] + z * up[2]) / d) * f;
      const sx = o.x + o.w / 2 + px * cr - py * sr, sy = o.y + o.h / 2 + px * sr + py * cr;
      if (sx < 0 || sy < 0 || sx > W || sy > H) continue;
      ctx.fillStyle = `rgba(210,220,255,${Math.min(1, b * 0.55 * Math.min(1, amount)).toFixed(3)})`;
      const s = Math.max(0.6, view.unit * (0.6 + b));
      ctx.fillRect(sx, sy, s, s);
      // (More than the usual: as many again, faint, between them.)
      if (amount > 1) { ctx.fillStyle = `rgba(200,212,255,${(b * 0.45 * (amount - 1)).toFixed(3)})`; ctx.fillRect(2 * o.x + o.w - sx, o.y + ((((sy - o.y + o.h * 0.37) % o.h) + o.h) % o.h), s * 0.8, s * 0.8); }
    }
  }

  private orbits(ctx: CanvasRenderingContext2D, view: SpaceView, orbits: Array<{ color: string; points: Vec3[]; small?: boolean }>): void {
    ctx.save();
    ctx.lineWidth = Math.max(0.7, 1.1 * view.unit);
    for (const o of orbits) {
      const pts = o.points.map((p) => view.project(p));
      // (A moon's orbit only once it is wide enough to be seen round its planet.)
      if (o.small) {
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const q of pts) if (q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
        if (!(Math.hypot(x1 - x0, y1 - y0) > 22 * view.unit)) continue;
      }
      ctx.strokeStyle = o.color;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      let on = false;
      for (const q of pts) {
        if (!q) { on = false; continue; }
        if (on) ctx.lineTo(q[0], q[1]); else { ctx.moveTo(q[0], q[1]); on = true; }
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  private grid(ctx: CanvasRenderingContext2D, view: SpaceView, radius: number, rings?: Array<{ r: number; label: string }>, axisLabel?: string | null): void {
    const u = view.unit;
    ctx.lineWidth = Math.max(0.6, 0.9 * u);
    const look = this.look;
    ctx.font = `500 ${Math.max(8, 11 * u).toFixed(1)}px ${NAME_FONTS[look.nameFont]}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const path = (pts: Vec3[]) => {
      ctx.beginPath();
      let on = false;
      for (const p of pts) {
        const q = view.project(p);
        if (!q) { on = false; continue; }
        if (on) ctx.lineTo(q[0], q[1]); else { ctx.moveTo(q[0], q[1]); on = true; }
      }
      ctx.stroke();
    };
    const list = rings ?? Array.from({ length: Math.floor(radius / 10 + 1e-9) }, (_, i) => ({ r: 10 * (i + 1), label: `${10 * (i + 1)} light-years` }));
    const outer = Math.max(...list.map((x) => x.r));
    for (const { r, label } of list) {
      ctx.strokeStyle = rgba(look.grid, r === outer ? look.gridOpacity * 1.3 : look.gridOpacity * 0.7);
      path(Array.from({ length: 121 }, (_, i) => { const a = (i / 120) * Math.PI * 2; return [r * Math.cos(a), r * Math.sin(a), 0] as Vec3; }));
      const lp = view.project([0, -r, 0]);
      // (looks-141) A ring too small on screen to write by is left unlabelled: its distance crowded the Sun's names.
      const mid = view.project([0, 0, 0]);
      if (lp && mid && Math.hypot(lp[0] - mid[0], lp[1] - mid[1]) < 45 * u) continue;
      // (space-93) The rings' distances clear over the stars: a dark edge round them, and stronger.
      if (lp) { ctx.lineWidth = 3 * u; ctx.lineJoin = 'round'; ctx.strokeStyle = rgba(look.background, 0.85); ctx.strokeText(label, lp[0], lp[1]); ctx.fillStyle = rgba(mix(look.grid, '#ffffff', 0.3), Math.min(1, Math.max(0.75, look.gridOpacity * 3))); ctx.fillText(label, lp[0], lp[1]); ctx.lineWidth = Math.max(0.6, 0.9 * u); }
    }
    ctx.strokeStyle = rgba(look.grid, look.gridOpacity * 0.44);
    const inner = Math.min(...list.map((x) => x.r));
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      path([[inner * Math.cos(a), inner * Math.sin(a), 0], [outer * Math.cos(a), outer * Math.sin(a), 0]]);
    }
    // Toward the galactic centre (galactic longitude 0), or what else the map's +x points to.
    const text = axisLabel === undefined ? '→ middle of the galaxy' : axisLabel;
    const gc = text ? view.project([outer * 1.12, 0, 0]) : null;
    if (gc && text) { ctx.fillStyle = 'rgba(200,170,120,0.8)'; ctx.fillText(text, gc[0], gc[1]); }
  }

  /**
   * Realms: a glow around every star a country or faction holds, all of one owner's glows joined into
   * one region (drawn whole, then laid on lightly), with its edge, and the owner's name over its stars.
   */
  private realms(ctx: CanvasRenderingContext2D, view: SpaceView, cat: StarCatalogue, holdings: Map<number, Holding>, names: boolean, reach: number): void {
    const W = view.width, H = view.height, u = view.unit;
    const byOwner = new Map<string, { h: Holding; pts: Array<[number, number, number]> }>();
    for (const [id, h] of holdings) {
      const f = Math.max(0, Math.min(1, h.fresh ?? 1)), grow = 1 - (1 - f) * (1 - f), rounds = roundsOf(view, cat.byId.get(id), reach, grow);
      if (!rounds.length) continue;
      let g = byOwner.get(h.owner);
      if (!g) byOwner.set(h.owner, (g = { h, pts: [] }));
      // (A star newly held grows into the realm: its glow widens from nothing, easing out.)
      if (grow > 0.01) for (const [x, y, r] of rounds) g.pts.push([x, y, r * grow]);
    }
    const layer = new OffscreenCanvas(Math.max(1, Math.ceil(W)), Math.max(1, Math.ceil(H)));
    const lc = layer.getContext('2d')!;
    for (const { h, pts } of byOwner.values()) {
      lc.clearRect(0, 0, layer.width, layer.height);
      lc.fillStyle = h.color;
      for (const [x, y, r] of pts) { lc.beginPath(); lc.arc(x, y, r, 0, Math.PI * 2); lc.fill(); }
      // The edge: the region grown a little, less the region.
      ctx.save();
      ctx.globalAlpha = 0.85;
      lc.globalCompositeOperation = 'source-over';
      const edge = new OffscreenCanvas(layer.width, layer.height), ec = edge.getContext('2d')!;
      ec.fillStyle = h.color;
      for (const [x, y, r] of pts) { ec.beginPath(); ec.arc(x, y, r + 1.6 * u, 0, Math.PI * 2); ec.fill(); }
      ec.globalCompositeOperation = 'destination-out';
      ec.drawImage(layer, 0, 0);
      ctx.drawImage(edge, 0, 0);
      ctx.globalAlpha = 0.22;
      ctx.drawImage(layer, 0, 0);
      ctx.restore();
      if (names && pts.length) {
        const x = pts.reduce((a, p) => a + p[0], 0) / pts.length, y = pts.reduce((a, p) => a + p[1], 0) / pts.length;
        const size = Math.max(10, 17 * u);
        ctx.save();
        ctx.font = `700 ${size.toFixed(1)}px ${NAME_FONTS[this.look.nameFont]}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = rgba(this.look.background, 0.85);
        ctx.lineWidth = 4 * u;
        const top = Math.min(...pts.map((p) => p[1] - p[2]));
        const ly = Math.max(size, top - size * 0.8);
        ctx.strokeText(h.name, x, ly);
        ctx.fillStyle = h.color;
        ctx.fillText(h.name, x, ly);
        ctx.restore();
      }
    }
  }

  private lanes(ctx: CanvasRenderingContext2D, view: SpaceView, cat: StarCatalogue, lanes: Lane[]): void {
    const u = view.unit;
    ctx.save();
    ctx.lineCap = 'round';
    for (const l of lanes) {
      const a = cat.byId.get(l.a), b = cat.byId.get(l.b);
      if (!a || !b || l.progress <= 0) continue;
      const f = Math.min(1, l.progress);
      const pa = view.project([a.x, a.y, a.z]), pe = view.project([b.x, b.y, b.z]);
      if (!pa || !pe) continue;
      const pb = view.project([a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f]) ?? [pa[0] + (pe[0] - pa[0]) * f, pa[1] + (pe[1] - pa[1]) * f];
      ctx.strokeStyle = l.color;
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = Math.max(1, 2 * u);
      ctx.setLineDash([6 * u, 4 * u]);
      ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke();
      ctx.setLineDash([]);
      // Still on its way (an expedition, a fleet): a pointed head at the front.
      if (f < 1) {
        const dx = pb[0] - pa[0], dy = pb[1] - pa[1], len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, size = 7 * u;
        ctx.globalAlpha = 1;
        ctx.fillStyle = l.color;
        ctx.beginPath();
        ctx.moveTo(pb[0] + ux * size, pb[1] + uy * size);
        ctx.lineTo(pb[0] - ux * size * 0.6 - uy * size * 0.6, pb[1] - uy * size * 0.6 + ux * size * 0.6);
        ctx.lineTo(pb[0] - ux * size * 0.6 + uy * size * 0.6, pb[1] - uy * size * 0.6 - ux * size * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(4,7,13,0.8)'; ctx.lineWidth = Math.max(1, 1.2 * u); ctx.stroke();
      }
    }
    ctx.restore();
  }

  private names(ctx: CanvasRenderingContext2D, view: SpaceView, placed: Array<{ s: Star; x: number; y: number; k: number }>, o: SpaceDrawOptions): void {
    const u = view.unit, zoom = view.camera.zoom;
    // (space-86) Names stay readable in a smaller window: never under 10.5 pixels (before, 8 at a laptop's size).
    const size = Math.max(10.5, 11.5 * u * (1 + 0.08 * Math.max(0, zoom)));
    const look = this.look;
    ctx.font = `500 ${size.toFixed(1)}px ${NAME_FONTS[look.nameFont]}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.lineJoin = 'round';
    // Which are named: the Sun, the selected star, held stars and stars of their own names first, then the
    // brightest; companions only close in. Names that would overlap one already written are left out.
    const catalogueName = (n: string) => /^(Gl|GJ|HD|HIP|HYG|NN|Wo) /.test(n);
    // (A galaxy's many star systems, D116: named only close in.)
    // (D180: a galaxy's held systems are named at any distance only while there are few of them; once realms of
    // hundreds fill it, their names say whose they are, and the systems are named only close in, like the rest.)
    const manyHeld = !!o.holdings && placed.reduce((n, p) => n + (p.s.minor && heldBy(o.holdings, p.s.id) ? 1 : 0), 0) > 40;
    const want = (s: Star) => o.names === 'all' || s.id === 0 || s.id === o.selected || (!!heldBy(o.holdings, s.id) && !(s.minor && manyHeld)) || (s.minor ? zoom > 1.6 : (!s.system && (!catalogueName(s.name) || zoom > 1.2 || s.absmag < 9)) || zoom > 2.2);
    // (A galaxy map as an atlas, D434: its places in the order they are listed, the best known first, and fewer of them
    // named when the whole galaxy is in view.)
    const atlasMap = !!o.atlas && look.galaxyMarks === 'atlas';
    let order = placed.filter((p) => want(p.s)).sort((a, b) => rank(a.s) - rank(b.s));
    function rank(s: Star): number { return s.id === o.selected ? -1e9 : s.id === 0 ? -1e8 : heldBy(o.holdings, s.id) ? -1e7 + s.absmag : atlasMap && !s.minor ? -1e6 + s.id : s.size ? -s.size : catalogueName(s.name) ? s.absmag + 100 : s.absmag; }
    if (atlasMap && o.names !== 'all') {
      let places = 0;
      const few = zoom < 0.35 ? 14 : zoom < 1 ? 22 : Infinity;
      order = order.filter((p) => p.s.minor || p.s.id === 0 || p.s.id === o.selected || heldBy(o.holdings, p.s.id) || ++places <= few);
    }
    // (Realms' names are written over the stars: star names keep out of their way.)
    const boxes: Array<[number, number, number, number]> = [...this.realmNames.map((n) => n.box), ...this.armBoxes];
    // On a chart (D131), a star's height above or below the plane beside its name.
    const heights = view.chart && look.heights !== 'none';
    // (No more than about a hundred names on a full frame, the most important first.)
    const most = o.names === 'few' ? 5 : Math.round(110 * Math.max(0.3, (ownFrame(view).w * ownFrame(view).h) / (1920 * 1080)));
    let written = 0;
    // (A galaxy map as an atlas, D434: names clear of the places' symbols, tinted as their kinds.)
    const atlas = !!o.atlas && look.galaxyMarks === 'atlas';
    // (words-62) Names keep off the discs of the Sun and the planets drawn large (not their own): zoomed out, the inner
    // planets stand on the Sun, and their names, piled on it, are left out until they have room.
    // (Only bodies with sizes of their own, the Sun, planets and moons: a star map's stars keep their names as before.)
    const sized = new Set(placed.filter((p) => p.s.size).map((p) => p.s.id));
    const discs = bodyDiscs(this.lastStars.filter((d) => sized.has(d.id)), 2.5 * u);
    // (D5001) A body closed in on, itself a disc, keeps its name before one three times as large behind it: Io before Jupiter.
    const reach = new Map(this.lastStars.filter((d) => d.disc !== undefined).map((d) => [d.id, d.r]));
    const nearness = new Map(discs.length > 1 ? placed.map((p) => [p.s.id, p.k]) : []), wide = (d: typeof discs[number]) => d.box[2] - d.box[0];
    for (const { s, x, y } of order) {
      const z = heights && !s.minor && s.around === undefined && Math.abs(s.z) >= 0.05 ? s.z : null;
      // (words-62) Beside its own disc when it is drawn large (before, a name started over the Sun's disc); D5001: past the ring too, round a planet chosen, held or with a map of its own.
      const own = discs.find((d) => d.id === s.id), ringed = reach.get(s.id);
      const past = ringed === undefined ? 0 : s.id === o.selected ? 8 : o.planets?.has(s.id) ? 5.5 : heldBy(o.holdings, s.id) ? 4 : 0;
      const ownR = Math.max(own ? (own.box[2] - own.box[0]) / 2 : 0, past && ringed! + past * u);
      const w0 = ctx.measureText(s.name).width, gap = Math.max((atlas ? (s.minor ? 5 : 9.5) : 6) * u, ownR + 2 * u);
      const w = w0 + (z === null ? 0 : 3 * u + this.heightWidth(ctx, z, size, look));
      // Right of the star, else left, above or below: the first place no name has taken.
      const lift = Math.max(size, ownR + size * 0.6);
      const places: Array<[number, number]> = [[x + gap, y], [x - gap - w, y], [x - w / 2, y - lift], [x - w / 2, y + lift]];
      // (Each name keeps a little room round it, D180: names packed edge to edge made a carpet of letters.)
      // (words-62: with every name shown, still a little room, so two names do not read as one.)
      const px = o.names === 'all' ? size * 0.3 : size * 0.9, py = o.names === 'all' ? size * 0.1 : size * 0.4;
      const free = places.map(([bx, by]) => [bx, by - size / 2, bx + w, by + size / 2] as [number, number, number, number])
        // (start-92, D916: on a galaxy map the home's name is written first even where places crowd on it, as the
        // Milky Way's first view has them round the Sun; their symbols are seen through its halo, the other names keep
        // clear of it. Before, every place beside the Sun shut its name out.)
        .find((box) => !boxes.some((b) => !(box[2] + px < b[0] || box[0] - px > b[2] || box[3] + py < b[1] || box[1] - py > b[3])) && (atlas && s.id === 0 || !discs.some((d) => d.id !== s.id && overlaps(box, d.box) && !(own && wide(d) > 3 * wide(own) && nearness.get(d.id)! < nearness.get(s.id)!))));
      if (!free) continue;
      if (o.names !== 'all' && ++written > most) break;
      boxes.push(free);
      const bx = free[0], by = (free[1] + free[3]) / 2;
      ctx.strokeStyle = rgba(look.background, 0.85);
      ctx.lineWidth = 3 * u;
      ctx.strokeText(s.name, bx, by);
      ctx.fillStyle = s.id === o.selected ? '#ffe9a6' : heldBy(o.holdings, s.id)?.color ?? (atlas && !s.minor ? rgba(mix(look.names, ATLAS_COLOURS[s.kind ?? ''] ?? look.names, 0.45), 0.95) : rgba(look.names, 0.92));
      ctx.fillText(s.name, bx, by);
      if (z !== null) this.height(ctx, bx + w0 + 3 * u, by, size, z, look, u);
      this.lastNames.push(s.name);
    }
  }
}

/**
 * (D3015) How plainly the star systems of a galaxy of the new look show (0 to 1): quiet where they crowd, plain where each
 * has some room, so that they do not cloud the galaxy (from the side they lay over its dust lane like beads).
 */
export function systemsPlain(view: SpaceView, radius: number, systems: number): number {
  const lean = view.chart ? 1 : Math.max(0.02, Math.abs(view.forward[2])), disc = Math.min(Math.PI * (0.8 * radius * view.scale) ** 2 * lean, view.width * view.height);
  return Math.max(0.15, Math.min(1, Math.sqrt(disc / Math.max(1, systems)) / (45 * view.unit)));
}

/**
 * (words-62) The discs drawn at least `least` pixels across (the Sun and planets close enough to show as discs), as
 * boxes with a little room round them (a photographed body is drawn a quarter larger, but true to scale: its `disc`),
 * for names to keep off.
 */
export function bodyDiscs(stars: DrawnStar[], least: number): Array<{ id: number; box: [number, number, number, number] }> {
  return stars.filter((d) => d.r >= least).map((d) => { const r = (d.disc ?? d.r * PHOTO_MORE) + 1.5; return { id: d.id, box: [d.x - r, d.y - r, d.x + r, d.y + r] as [number, number, number, number] }; });
}

/**
 * How large (its radius, pixels) a body with a true size is on the picture, seen at `at`: its edge taken to the right as
 * it is looked at (D5001: along the map's own axis before, so that it shrank as the view was turned, to a dot from some
 * sides).
 */
export function trueRadius(view: SpaceView, s: { x: number; y: number; z: number }, radius: number, at: [number, number, number]): number {
  const [x, y, z] = view.right, edge = view.project([s.x + x * radius, s.y + y * radius, s.z + z * radius]);
  return edge ? Math.hypot(edge[0] - at[0], edge[1] - at[1]) : 0;
}

/** Whether two boxes (left, top, right, bottom) overlap. */
function overlaps(a: [number, number, number, number], b: [number, number, number, number]): boolean {
  return !(a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3]);
}
