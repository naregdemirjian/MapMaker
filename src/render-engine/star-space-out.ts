// (D6016) "Deep space" in every picture that leaves the screen: a shot's frames and its films, the export with its
// layers, a still at any size, the small pictures of shots. One Deep space (star-space.ts) with its own graphics
// context is shared by all of them, so that an export does not open a context for every renderer it makes.
//
// A picture of up to some four million points is worked out in one go, by the screen's own code at its finest step.
// A larger one is worked out in tiles:
//   the whole    once, coarsely (within the four million points): the lens's glow, the mean light the film is
//                exposed by, the star light on the dust with its shadows, the dust blurred broadly, the nebulae's
//                soft glow, and in 3D the ground. All of these are broad, and every tile reads them from here;
//   each tile    at the picture's own fineness: the far sky, the fine dust (the flat map), every line of sight
//                followed (3D), the stars' images, the lens and the film's grain, counted from the whole picture's
//                corner. A tile's dust map lies on one net of points shared by all tiles, so neighbours agree.
// Nothing here depends on what was drawn before: a frame is made from its camera and its look alone, so a film's
// frames do not jump, and a picture comes out the same whenever it is made.
import type { Look } from '../star-look/look.ts';
import { digest } from '../star-look/space-math.ts';
import { StarSpace, keysOf, spaceMeter, type Card, type DustMap, type LensPart, type SpaceFrame, type SpaceLayers, type SpaceMeter, type SpacePiece, type SpaceRegion, type SpaceStar } from './star-space.ts';
import { VS_FULL } from './star-space-shaders.ts';
import { FS_COPY } from './star-space-3d-shaders.ts';

/** So many points at most are worked out in one go (the screen's own limit). */
export const ONE_GO = 4.2e6;
/** A tile is at most so large (points). */
export const TILE_W = 2048, TILE_H = 1024;

/** Whether a picture is worked out in one go: within the limit, and no wider than the card can draw. */
export const oneGo = (w: number, h: number, most: number): boolean => w * h <= ONE_GO && Math.max(w, h) <= most;

/** How a picture W by H is cut into tiles: so many across and down, each `tw` by `th` (the last ones may reach past the picture). */
export interface Tiling { W: number; H: number; nx: number; ny: number; tw: number; th: number }
export function tilesOf(W: number, H: number): Tiling {
  const nx = Math.max(1, Math.ceil(W / TILE_W)), ny = Math.max(1, Math.ceil(H / TILE_H));
  return { W, H, nx, ny, tw: Math.ceil(W / nx), th: Math.ceil(H / ny) };
}
/** The tiles that show in a part of the picture (left, top, width, height): their numbers, row by row. */
export function tilesIn(t: Tiling, part: [number, number, number, number]): number[] {
  const [x, y, w, h] = part, out: number[] = [];
  if (!(w > 0 && h > 0)) return out;
  const i0 = Math.max(0, Math.floor(x / t.tw)), i1 = Math.min(t.nx - 1, Math.floor((x + w - 1e-6) / t.tw));
  const j0 = Math.max(0, Math.floor(y / t.th)), j1 = Math.min(t.ny - 1, Math.floor((y + h - 1e-6) / t.th));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) out.push(j * t.nx + i);
  return out;
}
/** Where a tile lies in the picture. */
export const tileAt = (t: Tiling, i: number): { x: number; y: number; w: number; h: number } => ({ x: (i % t.nx) * t.tw, y: Math.floor(i / t.nx) * t.th, w: t.tw, h: t.th });

/**
 * A part of a picture as a picture of its own: the same map, far sky, darker corners and camera, counted from the
 * part's corner. What is drawn for it is what the whole picture shows there.
 */
export function partFrame(f: SpaceFrame, x: number, y: number, w: number, h: number): SpaceFrame {
  const [a, b, c, d] = f.skyTurn;
  return {
    ...f, w, h,
    map: [f.map[0], f.map[1], f.map[2], f.map[3], f.map[4] - x, f.map[5] - y],
    middle: [f.middle[0] - x, f.middle[1] - y],
    // (In 3D the far sky is found from each line of sight, counted from the camera's own middle.)
    skyAt: f.deep ? f.skyAt : [f.skyAt[0] + (a * x + c * y) / f.unit, f.skyAt[1] + (b * x + d * y) / f.unit],
    ...(f.deep ? { deep: { ...f.deep, cx: f.deep.cx - x, cy: f.deep.cy - y } } : {}),
  };
}

/** How far the narrow blur of a tile's dust map reaches (its points), and so how much room the tile's dust needs round it. */
export const tileRoom = (unit: number): number => Math.ceil(2.6 * Math.max(1, 1.6 * Math.max(0.5, 1.3 * unit))) + 3;

/**
 * The dust map of one tile of a flat picture: a point of dust to a point of the picture, on the one net of points
 * that starts at the corner of the whole picture's part of the map, with `room` points round what the tile shows.
 * Every tile of the same size gets a dust map of the same size.
 */
export function tileDust(f: SpaceFrame, x: number, y: number, w: number, h: number, room: number): Pick<DustMap, 'x' | 'y' | 'w' | 'h' | 'ppl' | 'cols' | 'rows'> {
  const m = f.map, det = m[0] * m[3] - m[1] * m[2], p = Math.sqrt(Math.abs(det)), inv = [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det];
  const box = (bx: number, by: number, bw: number, bh: number): [number, number, number, number] => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [px, py] of [[bx, by], [bx + bw, by], [bx + bw, by + bh], [bx, by + bh]]) {
      const dx = px - m[4], dy = py - m[5], lx = inv[0] * dx + inv[2] * dy, ly = inv[1] * dx + inv[3] * dy;
      x0 = Math.min(x0, lx); y0 = Math.min(y0, ly); x1 = Math.max(x1, lx); y1 = Math.max(y1, ly);
    }
    return [x0, y0, x1, y1];
  };
  const all = box(0, 0, f.w, f.h), t = box(x, y, w, h);
  const i0 = Math.floor((t[0] - all[0]) * p + 1e-4) - room - 1, j0 = Math.floor((t[1] - all[1]) * p + 1e-4) - room - 1;
  const cols = Math.ceil((t[2] - t[0]) * p - 1e-4) + 2 * room + 3, rows = Math.ceil((t[3] - t[1]) * p - 1e-4) + 2 * room + 3;
  return { x: all[0] + i0 / p, y: all[1] + j0 / p, w: cols / p, h: rows / p, ppl: p, cols, rows };
}

/** One kept tile: its layers, what its stars' layers were made from, and whether its light is still on the card (for the stars' layers). */
interface Tile extends SpacePiece { lit: number | null; light: boolean }
interface Whole { key: string; frame: SpaceFrame; look: Look; W: number; H: number; /** The size the whole was worked out at. */ Ww: number; Hw: number; dust: DustMap | null; dustOn: boolean; tiles: Tiling; /** What the whole's star glow was made from. */ lit: number | null }
interface Args { frame: SpaceFrame; look: Look; stars: SpaceStar[]; regions: SpaceRegion[]; opts: OutOptions }
export interface OutOptions {
  dustOn?: boolean;
  /** The part of the picture that shows on the canvas in hand (left, top, width, height): a large picture is drawn in strips, and only the tiles that show are worked out. */
  window?: [number, number, number, number] | null;
  /** False: none of Deep space's layers is drawn this time (a layer of borders alone): nothing is worked out, and the answer only says whether Deep space would be drawn. */
  needed?: boolean;
}

/** What the last picture that left the screen cost (for the tests and the records). */
export const outMeter = { ms: 0, oneGo: true, tiles: 0, tilesMade: 0, wholeMade: false, w: 0, h: 0, again: 0, pictures: 0 };

let empty: OffscreenCanvas | null = null;
const none = (): OffscreenCanvas => (empty ??= new OffscreenCanvas(1, 1));
const WHOLE = ['wb0', 'wb1', 'wb2', 'wb3', 'wmean', 'wdust', 'wdustRaw', 'wlight', 'ws0', 'ws1', 'ws2', 'ws3'];

export class OutSpace {
  readonly space = new StarSpace();
  private whole: Whole | null = null;
  private tiles = new Map<number, Tile>();
  private single = false;
  private args: Args | null = null;
  private layers: SpaceLayers | null = null;
  private want: number[] = [];
  private saved: SpaceMeter | null = null;
  private t0 = 0;
  private idle: ReturnType<typeof setTimeout> | undefined;

  constructor() { this.space.onForget = () => { this.whole = null; this.tiles.clear(); this.layers = null; }; }

  /** Whether Deep space can be drawn here at all. */
  get ready(): boolean { return this.space.ready; }

  /**
   * Space behind the map for one picture that leaves the screen (see `StarSpace.begin`). Null where Deep space cannot
   * be drawn: the caller then draws what stands in for it, in every layer of the picture alike.
   */
  begin(frame: SpaceFrame, look: Look, stars: SpaceStar[], regions: SpaceRegion[], opts: OutOptions = {}): SpaceLayers | null {
    this.layers = null; this.args = null; this.single = false;
    if ((look.str('space.quality') || 'auto') === 'off') return null;
    if (!this.space.theCard()) return null;
    const W = Math.max(1, Math.ceil(frame.w - 1e-6)), H = Math.max(1, Math.ceil(frame.h - 1e-6));
    if (opts.needed === false) return { sky: none(), dust: none(), glow: null, cores: null, lay: [1, 0, 0, 1, 0, 0], w: W, h: H, approximate: false, pieces: [] };
    this.saved = { ...spaceMeter }; this.t0 = performance.now();
    this.args = { frame, look, stars, regions, opts };
    Object.assign(outMeter, { tiles: 0, tilesMade: 0, wholeMade: false, w: W, h: H, again: 0 });
    const layers = this.make();
    if (!layers) this.end();
    return layers;
  }

  /** The picture's space worked out; where the card is lost on the way, once more with a new one. */
  private make(): SpaceLayers | null {
    const a = this.args!;
    for (let attempt = 0; attempt < 2; attempt++) {
      const card = this.space.theCard();
      if (!card) return null;
      const W = Math.max(1, Math.ceil(a.frame.w - 1e-6)), H = Math.max(1, Math.ceil(a.frame.h - 1e-6));
      outMeter.oneGo = oneGo(W, H, card.most); outMeter.again = attempt;
      const layers = outMeter.oneGo ? this.inOne(card) : this.inTiles(card, W, H);
      if (layers) return (this.layers = layers);
    }
    return null;
  }

  private inOne(card: Card): SpaceLayers | null {
    const a = this.args!;
    // (A picture in 3D takes the ground for itself: what a larger picture kept of it will not do afterwards.)
    if (this.whole && a.frame.deep && this.whole.frame.deep) this.release(card);
    this.single = true;
    return this.space.begin(a.frame, a.look, a.stars, a.regions, { moving: false, dustOn: a.opts.dustOn, out: true });
  }

  private inTiles(card: Card, W: number, H: number): SpaceLayers | null {
    const { frame, look, stars, regions, opts } = this.args!, dustOn = opts.dustOn !== false, t = tilesOf(W, H);
    const { starKey, regionKey } = keysOf(look, stars, regions);
    const key = `${W}x${H}|${frame.map.map((v) => v.toFixed(5))}|${frame.unit}|${frame.middle}|${frame.half}|${frame.skyAt}|${frame.skyTurn}|${look.key}|${starKey}|${regionKey}|${dustOn}${frame.deep ? `|3d${[...frame.deep.target, ...frame.deep.right, ...frame.deep.up, frame.deep.near, frame.deep.scale, frame.deep.cx, frame.deep.cy, frame.deep.radius].map((v) => v.toFixed(6))}` : ''}`;
    this.single = false;
    try {
      if (this.whole?.key !== key) {
        this.release(card);
        this.space.drop();
        // The whole picture, coarsely: only its pictures of light are wanted, and they are kept under names of their own.
        const made = this.space.begin(frame, look, stars, regions, { moving: false, dustOn, out: true, bare: true }), size = this.space.inHand;
        if (!made || !size) return null;
        for (let i = 0; i < 4; i++) card.rename(`b${i}`, `wb${i}`);
        card.rename('mean', 'wmean');
        const dust = !frame.deep && dustOn ? this.space.dust : null;
        if (dust) { card.rename('dust', 'wdust'); card.rename('dustRaw', 'wdustRaw'); card.rename('light', 'wlight'); }
        this.space.dust = null;
        this.space.drop();
        // (What only the whole's own making needed is given back.)
        card.free('dustTmp', 'dustGens', ...[0, 1, 2, 3].map((i) => `btmp${i}`), ...Array.from({ length: 12 }, (_, i) => `bhalf${i + 1}`), ...Array.from({ length: 12 }, (_, i) => `mean${i + 1}`));
        this.whole = { key, frame, look, W, H, Ww: size.W, Hw: size.H, dust, dustOn, tiles: t, lit: null };
        outMeter.wholeMade = true;
      }
      const want = this.want = tilesIn(t, opts.window ?? [0, 0, W, H]);
      for (const i of [...this.tiles.keys()]) if (!want.includes(i)) { card.free(`keep#${i}`); this.tiles.delete(i); }
      for (const i of want) if (!this.tiles.has(i)) this.base(card, i);
      this.space.dust = null;
      outMeter.tiles = want.length;
      if (card.gl.isContextLost()) { this.space.forget(); return null; }
      return { sky: none(), dust: none(), glow: null, cores: null, lay: [1, 0, 0, 1, 0, 0], w: W, h: H, approximate: false, pieces: want.map((i) => this.tiles.get(i)!) };
    } catch (e) {
      console.warn('Deep space is drawn as plain space', e);
      this.space.fail();
      return null;
    }
  }

  private part(i: number): { frame: SpaceFrame; lens: LensPart; x: number; y: number; w: number; h: number } {
    const w = this.whole!, at = tileAt(w.tiles, i);
    return { ...at, frame: partFrame(w.frame, at.x, at.y, at.w, at.h), lens: { x: at.x, y: at.y, W: w.W, H: w.H, pre: 'w' } };
  }

  /** One tile's space: its light put together finely, its far sky and its dust as layers; the light is kept for the stars' layers. */
  private base(card: Card, i: number): void {
    const w = this.whole!, { stars, regions } = this.args!, gl = card.gl, p = this.part(i), f = p.frame, look = w.look;
    if (card.canvas.width !== p.w || card.canvas.height !== p.h) { card.canvas.width = p.w; card.canvas.height = p.h; }
    gl.disable(gl.BLEND);
    if (f.deep) this.space.ground.compose(card, f, look, p.w, p.h, w.dustOn, false, 'fine');
    else {
      if (w.dustOn && w.dust) {
        const m = f.map, perLy = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) / f.unit;
        const d = this.space.dust = { ...tileDust(w.frame, p.x, p.y, p.w, p.h, tileRoom(f.unit)), key: `tile${i}`, lightKey: '', gens: [] };
        if (Math.max(d.cols, d.rows) > card.most) throw new Error('a tile of Deep space is too large for the graphics card');
        this.space.makeDust(card, look, regions, stars, d, f.unit, perLy, true);
        gl.disable(gl.BLEND);
      }
      this.space.compose(card, f, look, p.w, p.h, w.dustOn, w.dust);
    }
    const old = this.tiles.get(i);
    const tile: Tile = old ?? { x: p.x, y: p.y, w: p.w, h: p.h, sky: null, dust: null, glow: null, cores: null, lit: null, light: false };
    if (w.dustOn) {
      tile.sky ??= new OffscreenCanvas(p.w, p.h); tile.dust ??= new OffscreenCanvas(p.w, p.h);
      this.space.lens(card, f, look, p.w, p.h, 0, false, true, p.lens); this.space.take(card, tile.sky, p.w, p.h);
      this.space.lens(card, f, look, p.w, p.h, 1, false, true, p.lens); this.space.take(card, tile.dust, p.w, p.h);
    }
    // The tile's light as it is before the lens, kept until its stars have been drawn (the next tile needs the picture it was made in).
    const keep = card.target(`keep#${i}`, p.w, p.h);
    card.into(keep);
    const u = card.use(card.program('copy3', VS_FULL, FS_COPY));
    card.bind(0, card.target('all', p.w, p.h, 2).tex[0]); gl.uniform1i(u('uSrc'), 0);
    card.full();
    tile.light = true;
    this.tiles.set(i, tile);
    outMeter.tilesMade++;
  }

  /**
   * The light of the map's own stars for the picture begun (see `StarSpace.lights`). Null where it cannot be drawn:
   * the picture is then without it, and the caller says so.
   */
  lights(stars: SpaceStar[]): SpaceLayers | null {
    if (!this.layers) return null;
    for (let attempt = 0; attempt < 2; attempt++) {
      const got = this.single ? this.space.lights(stars) : this.lightTiles(stars);
      if (got) return got;
      // The card was lost on the way: the whole picture once more with a new one (its space as layers is the same, and was laid already).
      outMeter.again++;
      if (attempt || !this.args || !this.make()) break;
    }
    return null;
  }

  private lightTiles(stars: SpaceStar[]): SpaceLayers | null {
    const w = this.whole, card = this.space.theCard(), layers = this.layers;
    if (!w || !card || !layers) return null;
    const lit = digest(stars.flatMap((s) => [s.x, s.y, s.height, s.absMag, s.shown]));
    try {
      const gl = card.gl, dim = { d: w.dust, name: 'wdust' };
      if (w.lit !== lit) {
        // The stars' glow in the lens, from the whole picture.
        const t = this.space.starsInto(card, w.frame, w.look, w.Ww, w.Hw, stars, w.dustOn, dim);
        this.space.bloom(card, 's', t.tex[0], w.Ww, w.Hw, w.frame.unit * (w.Ww / w.frame.w), w.look);
        for (let i = 0; i < 4; i++) card.rename(`s${i}`, `ws${i}`);
        card.free(...[0, 1, 2, 3].map((i) => `stmp${i}`), ...Array.from({ length: 12 }, (_, i) => `shalf${i + 1}`));
        w.lit = lit;
      }
      for (const i of this.want) {
        let tile = this.tiles.get(i);
        if (tile && tile.lit === lit && tile.glow) continue;
        if (!tile?.light) { this.base(card, i); tile = this.tiles.get(i)!; }
        const p = this.part(i);
        if (card.canvas.width !== p.w || card.canvas.height !== p.h) { card.canvas.width = p.w; card.canvas.height = p.h; }
        gl.disable(gl.BLEND);
        this.space.starsInto(card, p.frame, w.look, p.w, p.h, stars, w.dustOn, dim);
        tile.glow ??= new OffscreenCanvas(p.w, p.h); tile.cores ??= new OffscreenCanvas(p.w, p.h);
        const lens = { ...p.lens, all: `keep#${i}` };
        this.space.lens(card, p.frame, w.look, p.w, p.h, 2, true, w.dustOn, lens); this.space.take(card, tile.glow, p.w, p.h);
        this.space.lens(card, p.frame, w.look, p.w, p.h, 3, true, w.dustOn, lens); this.space.take(card, tile.cores, p.w, p.h);
        card.free(`keep#${i}`);
        tile.light = false; tile.lit = lit;
      }
      this.space.dust = null;
      if (gl.isContextLost()) { this.space.forget(); return null; }
      layers.glow = none(); layers.cores = none();
      return layers;
    } catch (e) {
      console.warn('Deep space: the stars’ light is left out', e);
      this.space.fail();
      return null;
    }
  }

  /** The picture is done. */
  finish(): void {
    if (this.single) this.space.finish();
    this.end();
  }

  private end(): void {
    if (this.saved) {
      outMeter.ms = performance.now() - this.t0; outMeter.pictures++;
      // (The screen's own meter tells of the screen's frames alone.)
      Object.assign(spaceMeter, this.saved);
      this.saved = null;
    }
    this.layers = null; this.args = null;
    // What a large picture kept is given back when no more of it has been asked for a while (a still is drawn strip by strip).
    if (typeof setTimeout === 'function' && (this.whole || this.tiles.size)) {
      clearTimeout(this.idle);
      this.idle = setTimeout(() => { const card = this.space.ready ? this.space.theCard() : null; if (card && !this.layers) this.release(card); }, 30000);
    }
  }

  /** What a large picture kept on the card, and its tiles, given back. */
  private release(card: Card): void {
    card.free(...WHOLE, ...[...this.tiles.keys()].map((i) => `keep#${i}`));
    this.tiles.clear(); this.whole = null;
  }
}

let shared: OutSpace | null = null;
/** The one Deep space of all pictures that leave the screen. */
export function outSpace(): OutSpace { return (shared ??= new OutSpace()); }
