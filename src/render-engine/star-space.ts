// (D6005) "Deep space", the realistic view of a star map, on the flat map: the far sky, dust lit by the galaxy and
// by the map's own stars (with shadows), the user's nebulae and rifts as real dust, the stars as lights, a lens
// and film. Worked out by the graphics card (WebGL2, as star-depth.ts uses it) and handed to the 2D canvas as the
// four layers the passes need, so that an export's layers still stack to the full picture.
//
// What is kept, and what remakes it:
//   the dust map    in the map's own light-years, a little larger than the view: remade when the view leaves it,
//                   when the zoom changes (at rest), or when a dust setting or a region changes;
//   the light map   at half its size: remade with the dust map, or when the stars or a light setting change;
//   the layers      the finished pictures: kept while nothing at all changes (a redraw of the map's lines is free).
// Sliding the map costs only the putting together, the stars and the lens.
// Design and trial: docs/research/star-maps/looks/ (PLAN.md, BUILD.md, trial/space.py, trial/flat.py).
import type { Look, StarLook } from '../star-look/look.ts';
import { cloudSizeOf, cloudEdge, cloudTint, CLOUD_AMOUNT, hexLinear, castOf, generationWeight, dustLight, starFlux, starReach, luminosity, hollowSize, usualLight, lightHeldBack, seedOf, digest, latticeAt, regionMask, pcg, STAR_LIGHT, QUALITY_SCALE, autoStep, type AutoStep, type SpaceQuality, type RGB } from '../star-look/space-math.ts';
import * as SH from './star-space-shaders.ts';
import { VS_STAR3D } from './star-space-3d-shaders.ts';
import { Ground3D, type SpaceDeep } from './star-space-3d.ts';
import { deepPx } from '../star-look/space-3d-math.ts';

/** One of the map's stars, as Deep space needs it. */
export interface SpaceStar {
  x: number; y: number; height: number; absMag: number; cls: string; /** 1 for a star shown as ever, less for a dimmed one. */ shown: number;
  /**
   * (D6012) What the star's own look says (its kind's, its groups', its own): its colour reaches its image and the
   * light it throws on the dust; its size, glow and light spikes its image; `dustLight` the light on the dust.
   * Left out: the star shines by the look's rules alone.
   */
  own?: Pick<StarLook, 'colour' | 'scale' | 'glow' | 'spikes' | 'dustLight'>;
}
/** A nebula, a rift or (D6020) a dust cloud the user drew: its outline in light-years. `tint`: a dust cloud's own colour, where it has one (plain dust otherwise). */
export interface SpaceRegion { id: string; kind: 'nebula' | 'rift' | 'dust'; ring: Array<[number, number]>; colour: string; tint?: string }

/** Where the picture is and how the map lies in it. */
export interface SpaceFrame {
  /** The picture's size in points of the canvas it is laid on. */
  w: number; h: number;
  /** Light-years on the map to points of the picture: x' = a x + c y + e, y' = b x + d y + f (y down). */
  map: [number, number, number, number, number, number];
  /** Points of the picture to a design point (the plan's pictures: 1). */
  unit: number;
  /** The middle of the camera's own frame and half its size (for the darker corners). */
  middle: [number, number]; half: [number, number];
  /** The far sky's place: how far it has slid (design points), and how it is turned (the map's turn, as a matrix from the picture to the sky). */
  skyAt: [number, number]; skyTurn: [number, number, number, number];
  /**
   * (D6013) The map is seen in 3D: the camera, in this picture's points. `map` is then the map as it would lie seen
   * from straight above, and `skyAt` only how far the far sky has slid.
   */
  deep?: SpaceDeep;
}

export interface SpaceLayers { sky: OffscreenCanvas; dust: OffscreenCanvas; /** Present once the stars have been handed over. */ glow: OffscreenCanvas | null; cores: OffscreenCanvas | null; /** How the layers are laid on the canvas (a picture kept from another view is slid and scaled). */ lay: [number, number, number, number, number, number]; w: number; h: number; /** A finer picture would follow once the view rests. */ approximate: boolean; /** (D6013) Some of the ground of a 3D view at rest is still coarse: the next frame makes more of it. */ unfinished?: boolean;
  /** (D6016) A picture too large for one go (star-space-out.ts): its layers in tiles, each at its place in the picture's own points. The four canvases above are then empty. */
  pieces?: SpacePiece[] }
/** (D6016) One tile of a large picture's layers. */
export interface SpacePiece { x: number; y: number; w: number; h: number; sky: OffscreenCanvas | null; dust: OffscreenCanvas | null; glow: OffscreenCanvas | null; cores: OffscreenCanvas | null }
/** (D6016) A dust map in hand: its place on the map (light-years), its points to a light-year, and what it was made from. */
export type DustMap = NonNullable<StarSpace['dust']>;
/** (D6016) A tile's place in the whole picture, for the lens: its corner (points, from the top left), the whole's size, and the names the whole's glow is kept under. */
export interface LensPart { x: number; y: number; W: number; H: number; pre: string; /** The tile's own light, kept under another name than `all`. */ all?: string }

/** What the last frame cost, for the test hooks and for "automatic". */
export interface SpaceMeter { /** (D6012) The frame was drawn coarsely because a setting was being tried by hand. */ tried: boolean; ms: number; quality: string; step: string; moving: boolean; carried: boolean; w: number; h: number; dustMade: boolean; lightMade: boolean; frames: number; card: boolean; /** How many generations of clouds the dust map last made holds (the map's own is the first). */ generations: number;  /** The usual star light on the dust of the map last lit (see `usualLight`). */
  usualLight: number;
  /** (D6013) In 3D: how many squares of ground the picture is drawn from, and how many of them this frame had to make. */
  squares: number; squaresMade: number;
  /** The graphics memory its pictures of light take up (millions of bytes). */
  memory: number;
}
export const spaceMeter: SpaceMeter = { tried: false, ms: 0, quality: '', step: '', moving: false, carried: false, w: 0, h: 0, dustMade: false, lightMade: false, frames: 0, card: false, generations: 1, usualLight: 0, squares: 0, squaresMade: 0, memory: 0 };

let allowed = true;
/**
 * (D6012) While a setting is being tried by hand (a slider dragged), Deep space is worked out coarsely, as while the
 * view moves, so that the picture follows the hand; the fine picture is drawn when the hand rests. The look's panel
 * says when (ui/star/SpacePanel.tsx, `tryLook`).
 */
let adjusting = false;
export function setSpaceAdjusting(on: boolean): void { adjusting = on; }
export const spaceAdjusting = (): boolean => adjusting;
/** How many numbers a star is handed to the card as. */
const STAR = 14;
const live = new Set<StarSpace>();
/** For the tests: Deep space with or without the graphics card. */
export function setSpaceCard(on: boolean): void { allowed = on; if (!on) for (const s of live) s.forget(); }
/** For the tests: the card lost, as a reset of the graphics driver would lose it. Whether there was one to lose. */
export function loseSpaceCard(): boolean { let any = false; for (const s of live) any = s.lose() || any; return any; }

type GL = WebGL2RenderingContext;
interface Target { fbo: WebGLFramebuffer; tex: WebGLTexture[]; w: number; h: number }
interface Program { p: WebGLProgram; u: Map<string, WebGLUniformLocation | null> }

/** The settings each kept picture is made from: a change of any other setting leaves it. */
export const DUST_KEYS = ['dust.amount', 'dust.size', 'dust.seed', 'dust.dx', 'dust.dy', 'dust.from', 'dust.to', 'dust.billows', 'dust.threads', 'dust.knots', 'dust.fine', 'nebula.ragged', 'nebula.warm', 'nebula.cool', 'rift.depth', 'dust.again', 'dust.againStep', 'dust.againFloor', 'dust.againMost', 'dust.againFrom', 'dust.againTo', 'light.hollow', 'light.rim', 'light.hollowLeft', 'light.contrast'];
export const LIGHT_KEYS = ['light.floor', 'light.level', 'light.even', 'light.strength', 'light.contrast', 'light.reach', 'light.clear', 'light.shadow', 'light.shadowStars', 'light.slab', 'stars.colours', 'stars.colour', 'lights.colour', 'star.dustLight'];
const valuesOf = (look: Look, keys: string[]): string => keys.map((k) => look.get(k)).join('|');
/** What a dust map, and the light on it, are made from, beyond the ground they show: while these stay the same, so do they. */
export const dustKeyOf = (look: Look, starKey: number, regionKey: number): string => `${valuesOf(look, DUST_KEYS)}|${regionKey}|${look.region('', 'nebula').colour}|${look.num('light.hollow') > 0 ? starKey : ''}`;
export const lightKeyOf = (look: Look, starKey: number): string => `${valuesOf(look, LIGHT_KEYS)}|${starKey}`;

/** The colour of a star's light in a look. */
function lightColour(look: Look, s: SpaceStar): RGB {
  // (D6012) A star's own colour is its light's colour, whole (a dark colour is still a bright light: how bright is the star's own matter).
  if (s.own?.colour) { const c = hexLinear(s.own.colour), m = Math.max(c[0], c[1], c[2], 1e-3); return [c[0] / m, c[1] / m, c[2] / m]; }
  const c = hexLinear(look.str('stars.colours') === 'one' ? look.str('stars.colour') : STAR_LIGHT[s.cls] ?? STAR_LIGHT['?']), k = look.num('lights.colour');
  return [Math.max(0, 1 + k * (c[0] - 1)), Math.max(0, 1 + k * (c[1] - 1)), Math.max(0, 1 + k * (c[2] - 1))];
}

export class Card {
  readonly canvas: OffscreenCanvas;
  readonly gl: GL;
  readonly most: number;
  private programs = new Map<string, Program>();
  readonly targets = new Map<string, Target>();
  readonly quad: WebGLVertexArrayObject;
  readonly stars: WebGLVertexArrayObject;
  readonly starData: WebGLBuffer;
  /** The soft shapes of the regions, kept while their outlines stay: where each lies (light-years) and its size. */
  masks = new Map<string, { tex: WebGLTexture; key: string; box: [number, number, number, number]; size: number }>();

  constructor() {
    this.canvas = new OffscreenCanvas(4, 4);
    const gl = this.canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true }) as GL | null;
    if (!gl) throw new Error('no WebGL2');
    // Pictures of light need more than 256 steps: without them there is no Deep space.
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('no float pictures');
    this.gl = gl;
    this.most = Math.min(8192, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number);
    this.quad = gl.createVertexArray()!;
    this.stars = gl.createVertexArray()!;
    this.starData = gl.createBuffer()!;
    gl.bindVertexArray(this.stars);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starData);
    // Fourteen numbers a star: four, four, two, and four of its own look (D6012).
    for (const [loc, size, at] of [[0, 4, 0], [1, 4, 16], [2, 2, 32], [3, 4, 40]] as const) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, STAR * 4, at); gl.vertexAttribDivisor(loc, 1); }
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  }

  program(name: string, vs: string, fs: string): Program {
    let pr = this.programs.get(name);
    if (pr) return pr;
    const gl = this.gl, make = (type: number, src: string): WebGLShader => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`Deep space, ${name}: ${gl.getShaderInfoLog(s)}`);
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, make(gl.VERTEX_SHADER, vs)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`Deep space, ${name}: ${gl.getProgramInfoLog(p)}`);
    pr = { p, u: new Map() };
    this.programs.set(name, pr);
    return pr;
  }

  use(pr: Program): (name: string) => WebGLUniformLocation | null {
    const gl = this.gl;
    gl.useProgram(pr.p);
    return (name) => { let l = pr.u.get(name); if (l === undefined) { l = gl.getUniformLocation(pr.p, name); pr.u.set(name, l); } return l; };
  }

  /** A picture of light to draw into (kept by name; made again when its size changes). `n`: how many pictures at once. */
  target(name: string, w: number, h: number, n = 1, mips: boolean | 'all' = false): Target {
    const gl = this.gl;
    let t = this.targets.get(name);
    const mipped = (i: number): boolean => mips === 'all' || (mips && i === 1);
    if (t && t.w === w && t.h === h && t.tex.length === n) return t;
    if (t) { gl.deleteFramebuffer(t.fbo); for (const x of t.tex) gl.deleteTexture(x); }
    const fbo = gl.createFramebuffer()!, tex: WebGLTexture[] = [];
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    for (let i = 0; i < n; i++) {
      const x = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, x);
      gl.texStorage2D(gl.TEXTURE_2D, mipped(i) ? Math.max(1, Math.floor(Math.log2(Math.max(w, h))) + 1) : 1, gl.RGBA16F, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipped(i) ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0);
      tex.push(x);
    }
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) throw new Error('no float pictures to draw into');
    t = { fbo, tex, w, h };
    this.targets.set(name, t);
    return t;
  }

  /** Pictures no longer wanted: their memory is given back. */
  free(...names: string[]): void {
    for (const name of names) { const t = this.targets.get(name); if (t) { this.gl.deleteFramebuffer(t.fbo); for (const x of t.tex) this.gl.deleteTexture(x); this.targets.delete(name); } }
  }

  /** (D6016) A picture kept under another name (what was kept under that name is given back first). */
  rename(from: string, to: string): void {
    const t = this.targets.get(from);
    if (!t || from === to) return;
    this.free(to); this.targets.delete(from); this.targets.set(to, t);
  }

  into(t: Target | null, w = 0, h = 0): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null);
    if (t) gl.drawBuffers(t.tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    gl.viewport(0, 0, t ? t.w : w, t ? t.h : h);
  }

  bind(unit: number, tex: WebGLTexture): void { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); }
  full(): void { const gl = this.gl; gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLES, 0, 3); }
}

interface Kept { key: string; layers: SpaceLayers; map: SpaceFrame['map']; /** The picture's points to a point of its layers. */ scale: [number, number]; /** (D6016) What its stars' layers were made from (see `lights`). */ lit?: number }

export class StarSpace {
  private card: Card | null = null;
  private failed = 0;
  /** The dust map in hand: its place on the map (light-years), its points to a light-year, and what it was made from. */
  /** (Also set by star-space-3d.ts while it makes a square of ground.) */
  dust: { x: number; y: number; w: number; h: number; ppl: number; cols: number; rows: number; key: string; lightKey: string; /** (D6020) A dust cloud on it has a colour of its own: the picture `dustTint` goes with it. */ tint?: boolean; /** (D6007) The generations kept apart because the zoom may change their weight while this dust map is stretched: each one's size (light-years) and the weight it was counted in with. */ gens: Array<{ size: number; made: number }> } | null = null;
  private kept: Kept | null = null;
  /** (D6013) The ground's pictures of a map seen in 3D. (Also used by star-space-out.ts.) */
  readonly ground = new Ground3D();
  private canvases: OffscreenCanvas[] = [];
  private auto: AutoStep = 'medium';
  /** The frame under way: what `lights` and `finish` need from `begin`. */
  private now: { frame: SpaceFrame; look: Look; q: number; W: number; H: number; key: string; layers: SpaceLayers; t0: number; moving: boolean; setting: string; step: string; dustOn: boolean; /** (D6012) Coarse because a setting is being tried by hand, not because the view moves. */ tried: boolean; /** (D6016) A picture that leaves the screen. */ out: boolean; /** (D6016) What the stars' layers in hand were made from. */ lit?: number } | null = null;
  lastApproximate = false;

  constructor() { live.add(this); }

  /** (D6016) Called when the card is forgotten: what else was kept on it is gone too. */
  onForget: (() => void) | null = null;
  forget(): void { this.card = null; this.dust = null; this.kept = null; this.now = null; this.ground.forget(); this.onForget?.(); }
  lose(): boolean {
    const gl = this.card?.gl;
    if (!gl || gl.isContextLost()) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  }

  /** (Also used by star-space-out.ts.) */
  theCard(): Card | null {
    if (!allowed) return null;
    if (this.card?.gl.isContextLost()) this.forget();
    if (!this.card && this.failed < 3) {
      try { this.card = new Card(); } catch (e) { this.failed++; console.warn('Deep space is drawn as plain space: the graphics card cannot draw it', e); this.card = null; }
    }
    spaceMeter.card = !!this.card;
    return this.card;
  }

  /** (D6016) For star-space-out.ts: the size the frame under way is worked out at; and the frame and what is kept let go (the card's pictures are about to be used for something else). */
  get inHand(): { W: number; H: number; q: number } | null { return this.now ? { W: this.now.W, H: this.now.H, q: this.now.q } : null; }
  drop(): void { this.now = null; this.kept = null; }
  /** (D6016) For star-space-out.ts: something went wrong on the card: it is let go, and after a few times no new one is tried. */
  fail(): void { this.failed++; this.forget(); }

  /** Whether Deep space can be drawn here at all. */
  get ready(): boolean { return !!this.theCard(); }

  /**
   * Space behind the map for one frame: the far sky and the dust, as two layers. Null where it cannot be drawn (the
   * caller then draws plain space). `stars`: every star that shines, wherever it is; `dustOn` false: no space, only
   * the stars' light is wanted (a look with plain space and stars as lights).
   */
  begin(frame: SpaceFrame, look: Look, stars: SpaceStar[], regions: SpaceRegion[], opts: { moving?: boolean; dustOn?: boolean; /** (D6013) At rest in 3D: one square of ground to a frame (see `SpaceLayers.unfinished`). */ bits?: boolean;
    /**
     * (D6016) A picture that leaves the screen (star-space-out.ts): always the finest step, whatever the look's quality
     * says (but Off) and whatever is being tried by hand; its dust made for exactly this view, so that the picture
     * depends on nothing drawn before it; and it teaches "automatic" nothing. `bare`: the layers are not wanted, only
     * the pictures of light on the card (the whole of a picture made in tiles).
     */
    out?: boolean; bare?: boolean } = {}): SpaceLayers | null {
    this.now = null;
    const setting = look.str('space.quality') || 'auto', dustOn = opts.dustOn !== false, out = !!opts.out;
    if (setting === 'off') return null;
    const card = this.theCard();
    if (!card) return null;
    // (D6012) A setting tried by hand is drawn as a moving view is: coarsely now, finely when the hand rests.
    const tried = adjusting && !opts.moving && !out, moving = (!!opts.moving && !out) || tried, step: string = out ? 'fine' : setting === 'auto' ? (tried && this.auto === 'carry' ? 'coarse' : this.auto) : setting;
    const { starKey, regionKey } = keysOf(look, stars, regions);
    spaceMeter.moving = moving; spaceMeter.step = step; spaceMeter.quality = setting; spaceMeter.carried = false; spaceMeter.dustMade = false; spaceMeter.lightMade = false; spaceMeter.squares = 0; spaceMeter.squaresMade = 0;
    // The lowest step of "automatic": while the view moves the last picture is slid along, and nothing is worked out.
    if (moving && step === 'carry' && this.kept && this.kept.layers.glow && !frame.deep) {
      const k = this.kept, a = frame.map, b = k.map, det = b[0] * b[3] - b[1] * b[2];
      if (Math.abs(det) > 1e-12) {
        // New place of an old point: through the map and back.
        const i = [b[3] / det, -b[1] / det, -b[2] / det, b[0] / det], ie = -(i[0] * b[4] + i[2] * b[5]), jf = -(i[1] * b[4] + i[3] * b[5]);
        // The old picture's points to the new picture's: through the map and back, after the old picture's own scale.
        const T = [a[0] * i[0] + a[2] * i[1], a[1] * i[0] + a[3] * i[1], a[0] * i[2] + a[2] * i[3], a[1] * i[2] + a[3] * i[3], a[0] * ie + a[2] * jf + a[4], a[1] * ie + a[3] * jf + a[5]];
        const sx = k.scale[0], sy = k.scale[1], lay: SpaceLayers['lay'] = [T[0] * sx, T[1] * sx, T[2] * sy, T[3] * sy, T[4], T[5]];
        spaceMeter.carried = true; spaceMeter.frames++;
        this.lastApproximate = true;
        return { ...k.layers, lay, approximate: true };
      }
    }
    const scale = QUALITY_SCALE[(step === 'carry' ? 'coarse' : step) as SpaceQuality] ?? 1;
    // (At most some four million points, whatever the screen.)
    let q = scale * (moving ? 0.5 : 1);
    q = Math.min(q, Math.sqrt(4.2e6 / Math.max(1, frame.w * frame.h)), card.most / Math.max(frame.w, frame.h));
    const W = Math.max(8, Math.round(frame.w * q)), H = Math.max(8, Math.round(frame.h * q));
    const key = `${W}x${H}|${frame.map.map((v) => v.toFixed(5))}|${frame.unit}|${frame.middle}|${frame.half}|${frame.skyAt}|${frame.skyTurn}|${look.key}|${starKey}|${regionKey}|${dustOn}${frame.deep ? `|3d${[...frame.deep.target, ...frame.deep.right, ...frame.deep.up, frame.deep.near, frame.deep.scale, frame.deep.cx, frame.deep.cy, frame.deep.radius].map((v) => v.toFixed(6))}` : ''}`;
    this.lastApproximate = moving && (q < scale || step === 'carry');
    spaceMeter.tried = tried;
    if (this.kept?.key === key && !opts.bare) {
      this.now = { frame, look, q, W, H, key, layers: this.kept.layers, t0: -1, moving, setting, step, dustOn, tried, out, lit: this.kept.lit };
      return this.kept.layers;
    }
    const t0 = performance.now();
    let unfinished = false;
    try {
      const gl = card.gl;
      if (card.canvas.width !== W || card.canvas.height !== H) { card.canvas.width = W; card.canvas.height = H; }
      gl.disable(gl.BLEND);
      // (D6013) In 3D the dust is the flat map's own, kept over the ground, and every line of sight is followed through it.
      if (frame.deep) {
        if (dustOn) unfinished = this.ground.prepare(this, card, frame, look, stars, regions, W, H, moving, tried, !!opts.bits && !out, starKey, regionKey, out);
        this.ground.compose(card, frame, look, W, H, dustOn, moving, step === 'carry' ? 'coarse' : step);
      } else {
        if (dustOn) this.maps(card, frame, look, stars, regions, W, H, moving, starKey, regionKey, out);
        this.compose(card, frame, look, W, H, dustOn);
      }
      this.bloom(card, 'b', card.target('all', W, H, 2).tex[0], W, H, frame.unit * (W / frame.w), look);
      // The picture's mean light, for the film's own exposure: the widest glow halved down to a point or two.
      { const b3 = card.targets.get('b3');
        if (b3) {
          let from = b3.tex[0], w = b3.w, h = b3.h, i = 0;
          const half = card.program('half', SH.VS_FULL, SH.FS_HALF);
          while (Math.max(w, h) > 2 && i < 12) {
            w = Math.max(1, Math.ceil(w / 2)); h = Math.max(1, Math.ceil(h / 2)); i++;
            const t = card.target(Math.max(w, h) > 2 ? `mean${i}` : 'mean', w, h);
            card.into(t); const u = card.use(half); card.bind(0, from); gl.uniform1i(u('uSrc'), 0); card.full();
            from = t.tex[0];
          }
        } }
      const layers: SpaceLayers = { sky: this.canvas(0, opts.bare ? 1 : W, opts.bare ? 1 : H), dust: this.canvas(1, opts.bare ? 1 : W, opts.bare ? 1 : H), glow: null, cores: null, lay: [frame.w / W, 0, 0, frame.h / H, 0, 0], w: W, h: H, approximate: this.lastApproximate, unfinished };
      if (dustOn && !opts.bare) { this.lens(card, frame, look, W, H, 0, false, dustOn); this.take(card, layers.sky, W, H); this.lens(card, frame, look, W, H, 1, false, dustOn); this.take(card, layers.dust, W, H); }
      if (gl.isContextLost()) { this.forget(); return null; }
      this.kept = null;
      this.now = { frame, look, q, W, H, key, layers, t0, moving, setting, step, dustOn, tried, out };
      return layers;
    } catch (e) {
      console.warn('Deep space is drawn as plain space', e);
      this.failed++; this.forget();
      return null;
    }
  }

  /**
   * The light of the map's own stars for the frame begun: two more layers (their halos, then their cores). `stars`:
   * those that are shown, with how strongly. The layers given back hold all four.
   */
  lights(stars: SpaceStar[]): SpaceLayers | null {
    const n = this.now, card = this.card;
    if (!n || !card) return null;
    // (D6016) The stars' layers in hand do while the same stars shine as strongly (a star may be dimmed or hidden while nothing else changes).
    const lit = digest(stars.flatMap((s) => [s.x, s.y, s.height, s.absMag, s.shown]));
    if (n.layers.glow && n.lit === lit) return n.layers;
    try {
      const { frame, look, W, H } = n, gl = card.gl, unit = frame.unit * (W / frame.w);
      const t = this.starsInto(card, frame, look, W, H, stars, n.dustOn);
      this.bloom(card, 's', t.tex[0], W, H, unit, look);
      n.layers.glow = this.canvas(2, W, H); n.layers.cores = this.canvas(3, W, H);
      this.lens(card, frame, look, W, H, 2, true, n.dustOn); this.take(card, n.layers.glow, W, H);
      this.lens(card, frame, look, W, H, 3, true, n.dustOn); this.take(card, n.layers.cores, W, H);
      if (gl.isContextLost()) { this.forget(); return null; }
      n.lit = lit;
      if (this.kept?.layers === n.layers) this.kept.lit = lit;
      return n.layers;
    } catch (e) {
      console.warn('Deep space: the stars’ light is left out', e);
      this.failed++; this.forget();
      return null;
    }
  }

  /**
   * The map's own stars as lights, drawn into the picture `stars` (all of each, and its core alone) for a frame W by H.
   * `dim`: the dust map that dims a star behind dust on the flat map (the one in hand, unless another is named: a
   * tile of a large picture goes by the whole's). (Also used by star-space-out.ts.)
   */
  starsInto(card: Card, frame: SpaceFrame, look: Look, W: number, H: number, stars: SpaceStar[], dustOn: boolean, dim: { d: DustMap | null; name: string } = { d: this.dust, name: 'dust' }): Target {
    const gl = card.gl, unit = frame.unit * (W / frame.w);
    const zoom = Math.sqrt(Math.abs(frame.map[0] * frame.map[3] - frame.map[1] * frame.map[2])) / frame.unit / 8.84;
    const cam = frame.deep ?? null;
    const data = new Float32Array(stars.length * STAR), d = dim.d, m = frame.map, k = W / frame.w;
    const gain = look.num('lights.brightness'), contrast = look.num('lights.contrast'), floor = look.num('lights.floor'), byZoom = look.num('lights.zoom');
    // The faint first, so that where the picture's numbers run out it is the bright that count.
    const order = stars.map((s, i) => i).sort((a, b) => stars[b].absMag - stars[a].absMag);
    let count = 0;
    for (const i of order) {
      const s = stars[i];
      // (D6013) In 3D a star stands where it is in space, and shines the brighter the nearer it is.
      const at = cam ? deepPx(cam, s.x, s.y, s.height) : null;
      if (cam && !at) continue;
      const x = at ? at[0] * k : (m[0] * s.x + m[2] * s.y + m[4]) * k, y = at ? at[1] * k : (m[1] * s.x + m[3] * s.y + m[5]) * k;
      const nearer = at ? Math.pow(Math.max(0.12, Math.min(4, at[2])), 1.5) : 1;
      // (D6012) Its own size widens its image, its own glow its halo; its light spikes: -1 never, 0 by the rule, 1 always.
      const size = Math.max(0.05, s.own?.scale ?? 1), halo = Math.max(0, s.own?.glow ?? 1), rays = s.own?.spikes === 'on' ? 1 : s.own?.spikes === 'off' ? -1 : 0;
      const flux = starFlux(s.absMag, gain, contrast, floor, zoom, byZoom) * nearer, reach = starReach(flux) * unit * size;
      if (x < -reach || y < -reach || x > W + reach || y > H + reach || !(s.shown > 0)) continue;
      const c = lightColour(look, s), o = count++ * STAR;
      data.set([x, y, flux, Math.max(0, Math.min(1, 0.5 - s.height / 16)), c[0], c[1], c[2], s.shown, cam ? s.x : d ? (s.x - d.x) / d.w : 0, cam ? s.y : d ? (s.y - d.y) / d.h : 0, size, halo, rays, cam ? s.height : 0], o);
    }
    const t = card.target('stars', W, H, 2);
    card.into(t);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (count) {
      const u = card.use(cam ? card.program('star3', VS_STAR3D, SH.FS_STAR) : card.program('star', SH.VS_STAR, SH.FS_STAR)), turn = (look.num('lights.raysTurn') * Math.PI) / 180;
      gl.bindVertexArray(card.stars);
      gl.bindBuffer(gl.ARRAY_BUFFER, card.starData);
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * STAR), gl.DYNAMIC_DRAW);
      if (cam) { if (dustOn) this.ground.stars(card, u, frame, look, 0, k); }
      else { card.bind(0, card.target(dim.name, d?.cols ?? 4, d?.rows ?? 4).tex[0]); gl.uniform1i(u('uDust'), 0); }
      gl.uniform2f(u('uSize'), W, H); gl.uniform1f(u('uUnit'), unit); gl.uniform1f(u('uDustOn'), dustOn && (cam || d) ? 1 : 0);
      gl.uniform3f(u('uKappa'), ...kappaOf(look));
      gl.uniform1f(u('uCore'), Math.max(look.num('lights.core'), 0.62 / unit)); gl.uniform1f(u('uHalo'), look.num('lights.halo')); gl.uniform1f(u('uHaloSize'), look.num('lights.haloSize'));
      gl.uniform1f(u('uRays'), look.num('lights.rays')); gl.uniform1f(u('uRaysFrom'), look.num('lights.raysFrom')); gl.uniform2f(u('uTurn'), Math.cos(turn), Math.sin(turn));
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
    }
    return t;
  }

  /** The frame is done: how long it took is noted, and "automatic" may choose another step for the next. */
  finish(): void {
    const n = this.now, card = this.card;
    this.now = null;
    if (!n || !card) return;
    if (n.t0 < 0) { if (this.kept?.layers === n.layers) this.kept.lit = n.lit; return; }   // the kept picture was used again: the time shown stays that of the frame last worked out
    const gl = card.gl;
    // (Reading one point waits for the card to be done.)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    const ms = performance.now() - n.t0;
    Object.assign(spaceMeter, { ms, w: n.W, h: n.H, frames: spaceMeter.frames + 1, memory: Math.round([...card.targets.values()].reduce((s, t) => s + t.w * t.h * 8 * t.tex.length, 0) / 1e6) });
    // (A picture not finished is never taken for the finished one.)
    this.kept = { key: n.layers.unfinished ? '' : n.key, layers: n.layers, map: n.frame.map, scale: [n.frame.w / n.W, n.frame.h / n.H], lit: n.lit };
    // (A frame drawn while a setting is tried remakes what the setting touches: it says nothing of how fast the view can move.)
    if (n.setting === 'auto' && !n.tried && !n.out) {
      // (D6013) Nor does a moving frame in 3D that also made ground: the next ones use it. It counts only when it was slow enough to be felt.
      if (n.moving && n.frame.deep && spaceMeter.squaresMade && ms < 160) return;
      const made = spaceMeter.dustMade || spaceMeter.squaresMade > 0, next = autoStep(this.auto, n.moving ? { moving: ms } : made ? {} : { rest: ms });
      // (A resting frame that also made the dust map says little about the next: only a slow one counts.)
      this.auto = !n.moving && made ? (ms > 1500 ? autoStep(this.auto, { rest: ms }) : this.auto) : next;
    }
  }

  canvas(i: number, w: number, h: number): OffscreenCanvas {
    // (Fresh canvases for each picture kept: the one before may still be shown, slid along.)
    const c = new OffscreenCanvas(w, h);
    this.canvases[i] = c;
    return c;
  }

  /** (Also used by star-space-out.ts.) */
  take(card: Card, into: OffscreenCanvas, w: number, h: number): void {
    const g = into.getContext('2d')!;
    g.clearRect(0, 0, w, h);
    g.drawImage(card.canvas, 0, 0);
  }

  /** The dust map and the light map for this view, made where those in hand will not do. */
  private maps(card: Card, frame: SpaceFrame, look: Look, stars: SpaceStar[], regions: SpaceRegion[], W: number, H: number, moving: boolean, starKey: number, regionKey: number, /** (D6016) Made for exactly this view, whatever is in hand. */ exact = false): void {
    const gl = card.gl, m = frame.map, k = W / frame.w;
    const det = m[0] * m[3] - m[1] * m[2], ppl = Math.sqrt(Math.abs(det)) * k;
    // The part of the map in view (the picture's four corners, in light-years).
    const inv = [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [px, py] of [[0, 0], [frame.w, 0], [frame.w, frame.h], [0, frame.h]]) {
      const dx = px - m[4], dy = py - m[5], x = inv[0] * dx + inv[2] * dy, y = inv[1] * dx + inv[3] * dy;
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    const dustKey = dustKeyOf(look, starKey, regionKey), lightKey = lightKeyOf(look, starKey);
    let d = this.dust;
    const holds = !!d && d.key === dustKey && d.x <= x0 && d.y <= y0 && d.x + d.w >= x1 && d.y + d.h >= y1;
    const fits = !exact && holds && (moving ? d!.ppl > ppl * 0.45 && d!.ppl < ppl * 2.4 : Math.abs(d!.ppl / ppl - 1) < 0.002);
    if (!fits) {
      // A little more than the view, so that a small slide finds its dust made. The room is a whole number of points:
      // on a map that is not turned, each point of the picture then falls on a point of the dust map, and nothing is blurred.
      const room = moving ? 0.3 : 0.12, w = x1 - x0, h = y1 - y0;
      let p = ppl, mx = Math.round(w * room * p), my = Math.round(h * room * p);
      let cols = Math.max(4, Math.round(w * p) + 2 * mx), rows = Math.max(4, Math.round(h * p) + 2 * my);
      const over = Math.max(cols / card.most, rows / card.most, 1);
      if (over > 1) { p = ppl / over; mx = Math.round(w * room * p); my = Math.round(h * room * p); cols = Math.max(4, Math.round(w * p) + 2 * mx); rows = Math.max(4, Math.round(h * p) + 2 * my); }
      d = this.dust = { x: x0 - mx / p, y: y0 - my / p, w: cols / p, h: rows / p, ppl: p, cols, rows, key: dustKey, lightKey: '', gens: [] };
      this.makeDust(card, look, regions, stars, d, frame.unit * k, Math.sqrt(Math.abs(det)) / frame.unit);
      spaceMeter.dustMade = true;
    }
    if (d!.lightKey !== lightKey) {
      this.makeLight(card, look, stars, d!);
      d!.lightKey = lightKey;
      spaceMeter.lightMade = true;
    }
    gl.disable(gl.BLEND);
  }

  makeDust(card: Card, look: Look, regions: SpaceRegion[], stars: SpaceStar[], d: NonNullable<StarSpace['dust']>, unit: number, /** Design points to a light-year in this view. */ perLy: number, /** (D6016) The broad blur is not wanted (a tile of a large picture takes it from the whole's dust map): only as wide as the narrow one needs. */ narrow = false): void {
    const gl = card.gl, raw = card.target('dustRaw', d.cols, d.rows, 2, true);
    const S = Math.max(1, look.num('dust.size')), seed = Math.round(look.num('dust.seed')), fine = look.num('dust.fine');
    /** How many layers a noise of `f` waves to a cloud size gets, so that its finest waves are a little over two points wide. */
    const layers = (size: number, f: number, most: number, least = 1): number => Math.max(least, Math.min(most, Math.log2((size * d.ppl) / f / 2.2) + 1 + fine));
    card.into(raw);
    // The eight grids of noise (their waves to a cloud size, where each starts): see FS_DUST.
    const GRIDS: Array<[number, number, number, number]> = [[0.5, 11.3, 4.1, 3], [0.5, -7.1, 23.7, 3], [0.4, 5.5, -2.5, 4], [1.25, 0, 0, 13], [1.6, 3.3, -1.7, 3], [1.6, 17.9, 6.2, 3], [2.3, 0, 0, 13], [6.1, 0, 0, 11]];
    const threads = look.num('dust.threads'), knots = look.num('dust.knots');
    /** The clouds of one size drawn over the whole dust map: the map's own (`gen` 0), or a smaller generation that multiplies what is there. */
    const clouds = (size: number, k: number, gen: number): void => {
      const u = card.use(card.program('dust', SH.VS_FULL, SH.FS_DUST));
      // (Each generation has its own place in the noise and its own lots.)
      const px = d.x / size + look.num('dust.dx') + 13.7 * k, py = d.y / size + look.num('dust.dy') - 8.3 * k;
      const I = new Uint32Array(18), F = new Float32Array(18), O = new Float32Array(9), seeds = new Uint32Array(9);
      GRIDS.forEach(([f, ox, oy, most], i) => {
        const at = latticeAt(px * f + ox, py * f + oy);
        I.set(at.cell, i * 2); F.set(at.part, i * 2);
        O[i] = layers(size, f, most, i < 3 || i === 4 || i === 5 ? Math.min(most, 2) : 1); seeds[i] = k ? pcg(pcg(seed * 8 + i) + k * 7919) : pcg(seed * 8 + i);
      });
      gl.uniform2uiv(u('uI'), I); gl.uniform2fv(u('uF'), F); gl.uniform1fv(u('uOct'), O); gl.uniform1uiv(u('uSeed'), seeds);
      gl.uniform2f(u('uStep'), 1 / (d.ppl * size), 1 / (d.ppl * size));
      // (A generation's banks by the design's own numbers whatever the look's are, so that its mean holds.)
      const from = k ? 0.47 : look.num('dust.from'), to = k ? 0.63 : look.num('dust.to');
      gl.uniform1f(u('uAmount'), look.num('dust.amount')); gl.uniform1f(u('uFrom'), from); gl.uniform1f(u('uTo'), Math.max(from + 0.01, to));
      gl.uniform1f(u('uWarp'), look.num('dust.billows')); gl.uniform1f(u('uThreads'), threads); gl.uniform1f(u('uKnots'), knots);
      gl.uniform1f(u('uGen'), gen); gl.uniform1f(u('uGenFloor'), Math.max(0, Math.min(1, look.num('dust.againFloor')))); gl.uniform1f(u('uGenMost'), Math.max(1, look.num('dust.againMost')));
      gl.uniform1f(u('uGenMean'), Math.max(0.02, 0.142 + 0.087 * threads + 0.011 * knots));
      card.full();
    };
    clouds(S, 0, 0);
    // The nebulae and rifts the user drew, each added over its own box.
    const seen = new Set<string>();
    /** (D6020) The dust clouds with a colour of their own, to be drawn once more into the picture of the dust's colour. */
    const tints: Array<() => void> = [];
    d.tint = false;
    if (regions.length) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindVertexArray(card.quad);
      const warm = hexLinear(look.str('nebula.warm')), cool = hexLinear(look.str('nebula.cool'));
      for (const r of regions) {
        const u = card.use(r.kind === 'dust' ? card.program('cloud', SH.VS_REGION, SH.FS_CLOUD) : card.program('region', SH.VS_REGION, SH.FS_REGION));
        seen.add(r.id);
        const slim = r.kind === 'dust', mk = `${digest(r.ring.flat())}${slim ? 's' : ''}`;
        let mask = card.masks.get(r.id);
        const shape = mask?.key === mk ? null : regionMask(r.ring, 96, slim);
        if (!mask || mask.key !== mk) {
          if (!shape) continue;
          if (mask) gl.deleteTexture(mask.tex);
          const tex = gl.createTexture()!;
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, shape.cols, shape.rows, 0, gl.RED, gl.FLOAT, shape.data);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          mask = { tex, key: mk, box: [shape.x, shape.y, shape.w, shape.h], size: shape.size };
          card.masks.set(r.id, mask);
        }
        const { box, size } = mask;
        // (D6012) The region's own cloud: how much of it, how ragged, how much it glows and hides, and its lot.
        const own = look.cloud(r.id);
        const rs = (seedOf(r.id) + Math.imul(own.seed, 7919)) >>> 0;
        if (r.kind === 'dust') {
          // (D6020) Dust placed by hand: the look's own kind of dust, its clouds as large as the look's or as suits a small outline.
          const C = cloudSizeOf(size, S);
          const L: Array<[number, number, number, number]> = [[0.5, 11.3, 4.1, 3], [0.5, -7.1, 23.7, 3], [C / (0.467 * size), 40.1, -13.3, 5], [1.25, 0.7, -3.1, 13], [1.6, 3.3, -1.7, 3], [1.6, 17.9, 6.2, 3], [2.3, 5.1, 2.2, 13], [6.1, -4.4, 9.9, 11]];
          const I = new Uint32Array(16), F = new Float32Array(16), O = new Float32Array(8), seeds = new Uint32Array(8);
          L.forEach(([f, ox, oy, most], i) => {
            const at = latticeAt((box[0] / C) * f + ox, (box[1] / C) * f + oy);
            I.set(at.cell, i * 2); F.set(at.part, i * 2); O[i] = layers(C, f, most, i < 3 || i === 4 || i === 5 ? Math.min(most, 2) : 1); seeds[i] = pcg(rs + 31 + i);
          });
          const edge = cloudEdge(own.soft);
          const draw = (tintOut: boolean): void => {
            gl.uniform2uiv(u('uI'), I); gl.uniform2fv(u('uF'), F); gl.uniform1fv(u('uOct'), O); gl.uniform1uiv(u('uSeed'), seeds);
            gl.uniform2f(u('uStep'), 1 / (d.ppl * C), 1 / (d.ppl * C));
            gl.uniform2f(u('uStart'), (box[0] - d.x) * d.ppl, (box[1] - d.y) * d.ppl);
            gl.uniform4f(u('uBox'), (box[0] - d.x) / d.w, (box[1] - d.y) / d.h, box[2] / d.w, box[3] / d.h);
            gl.uniform1f(u('uShape'), L[2][0]); gl.uniform1f(u('uRagged'), own.ragged); gl.uniform2f(u('uEdge'), edge[0], edge[1]);
            gl.uniform1f(u('uAmount'), CLOUD_AMOUNT * own.strength); gl.uniform1f(u('uWarp'), look.num('dust.billows')); gl.uniform1f(u('uThreads'), threads); gl.uniform1f(u('uKnots'), knots);
            gl.uniform1f(u('uTintOut'), tintOut ? 1 : 0); gl.uniform3f(u('uTint'), ...cloudTint(r.tint ?? ''));
            // (The dust so far is read only by the second pass, which does not draw into it.)
            card.bind(0, mask!.tex); gl.uniform1i(u('uMask'), 0); card.bind(1, tintOut ? raw.tex[0] : mask!.tex); gl.uniform1i(u('uAll'), 1);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          };
          draw(false);
          if (r.tint && own.strength > 0) tints.push(() => { card.use(card.program('cloud', SH.VS_REGION, SH.FS_CLOUD)); draw(true); });
          continue;
        }
        const R = Math.max(3, size * 0.42);
        const L: Array<[number, number, number, number]> = [[0.6, 3, 8, 3], [0.6, -6, 1, 3], [0.9, 40.1, -13.3, 5], [2.1, 7.7, 1.9, 13], [3.1, 1.7, 4.9, 12], [1.5, -5, 2, 11], [1, 9, 0, 4]];
        const I = new Uint32Array(14), F = new Float32Array(14), O = new Float32Array(7), seeds = new Uint32Array(7);
        L.forEach(([f, ox, oy, most], i) => {
          const at = latticeAt((box[0] / R) * f + ox, (box[1] / R) * f + oy);
          I.set(at.cell, i * 2); F.set(at.part, i * 2); O[i] = layers(R, f, most, Math.min(most, 2)); seeds[i] = pcg(rs + i);
        });
        gl.uniform2uiv(u('uI'), I); gl.uniform2fv(u('uF'), F); gl.uniform1fv(u('uOct'), O); gl.uniform1uiv(u('uSeed'), seeds);
        gl.uniform2f(u('uStep'), 1 / (d.ppl * R), 1 / (d.ppl * R));
        gl.uniform2f(u('uStart'), (box[0] - d.x) * d.ppl, (box[1] - d.y) * d.ppl);
        gl.uniform4f(u('uBox'), (box[0] - d.x) / d.w, (box[1] - d.y) / d.h, box[2] / d.w, box[3] / d.h);
        gl.uniform1f(u('uRift'), r.kind === 'rift' ? 1 : 0); gl.uniform1f(u('uRagged'), own.ragged); gl.uniform1f(u('uRiftDepth'), look.num('rift.depth'));
        gl.uniform1f(u('uOwnDust'), own.strength * own.hides); gl.uniform1f(u('uOwnGlow'), own.strength * own.glow);
        gl.uniform3f(u('uColour'), ...hexLinear(r.colour)); gl.uniform3f(u('uWarm'), ...warm); gl.uniform3f(u('uCool'), ...cool);
        card.bind(0, mask.tex); gl.uniform1i(u('uMask'), 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      // (D6020) The colour of the dust, where a cloud has one of its own: each such cloud's colour by its share of all the dust there
      // (the look's and every region's: the generations that follow multiply all alike, so the shares hold).
      if (tints.length) {
        const tint = card.target('dustTint', d.cols, d.rows);
        card.into(tint); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bindVertexArray(card.quad);
        for (const t of tints) t();
        d.tint = true;
        card.into(raw);
      }
      gl.disable(gl.BLEND);
    }
    for (const [id, mk] of card.masks) if (!seen.has(id) && card.masks.size > 80) { gl.deleteTexture(mk.tex); card.masks.delete(id); }
    // (D6007) The same clouds again, smaller each time: every generation whose clouds are large enough on the picture
    // multiplies all the dust and glow there is. The picture's size is counted in the design's points (`unit`).
    const again = Math.max(0, Math.min(1, look.num('dust.again'))), by = Math.max(2, look.num('dust.againStep'));
    const lo = Math.max(1, look.num('dust.againFrom')), hi = Math.max(lo * 1.05, look.num('dust.againTo'));
    spaceMeter.generations = 1;
    d.gens = [];
    if (again > 0) {
      // A dust map is stretched while the zoom moves (from 2.4 times too fine to 0.45 of what is wanted: `maps`). A
      // generation whose weight changes within that is kept apart (up to four), so that the picture can follow the zoom.
      const gens = card.target('dustGens', d.cols, d.rows);
      card.into(gens); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      for (let k = 1; k <= 12; k++) {
        const size = S / by ** k, points = size * perLy, w = generationWeight(points, lo, hi);
        if (generationWeight(points / 0.45, lo, hi) <= 0) break;
        const apart = generationWeight(points / 2.4, lo, hi) < 1 && d.gens.length < 4;
        if (apart) {
          card.into(gens);
          const c = d.gens.length;
          gl.colorMask(c === 0, c === 1, c === 2, c === 3);
          clouds(size, k, 2);
          gl.colorMask(true, true, true, true);
          d.gens.push({ size, made: again * w });
        } else if (w > 0) {
          card.into(raw);
          gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
          clouds(size, k, again * w);
          gl.disable(gl.BLEND);
        }
        if (w > 0) spaceMeter.generations++;
      }
      if (d.gens.some((g) => g.made > 0)) {
        card.into(raw);
        const u = card.use(card.program('gens', SH.VS_FULL, SH.FS_GENS));
        card.bind(0, gens.tex[0]); gl.uniform1i(u('uGens'), 0);
        gl.uniform4f(u('uW'), d.gens[0]?.made ?? 0, d.gens[1]?.made ?? 0, d.gens[2]?.made ?? 0, d.gens[3]?.made ?? 0);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
        card.full();
        gl.disable(gl.BLEND);
      }
      card.into(raw);
    }
    // A star may have blown a hollow clear round itself, the larger the brighter it is (none unless the look asks).
    const hollow = look.num('light.hollow');
    if (hollow > 0 && stars.length) {
      const contrast = look.num('light.contrast'), data = new Float32Array(stars.length * STAR);
      let n = 0;
      for (const s of stars) {
        const r = hollowSize(s.absMag, hollow, contrast), reach = 2.3 * r;
        if (!(r > 0) || s.x + reach < d.x || s.x - reach > d.x + d.w || s.y + reach < d.y || s.y - reach > d.y + d.h) continue;
        data.set([s.x, s.y, s.height, r, 0, 0, 0, reach, 0, 0, 1, 1, 0, 0], n * STAR); n++;
      }
      if (n) {
        card.into(raw);
        const u = card.use(card.program('hollow', SH.VS_LIGHT, SH.FS_HOLLOW));
        gl.bindVertexArray(card.stars);
        gl.bindBuffer(gl.ARRAY_BUFFER, card.starData);
        gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * STAR), gl.DYNAMIC_DRAW);
        gl.uniform4f(u('uRect'), d.x, d.y, d.w, d.h);
        gl.uniform1f(u('uRim'), look.num('light.rim')); gl.uniform1f(u('uLeft'), look.num('light.hollowLeft'));
        gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
        gl.disable(gl.BLEND);
        gl.bindVertexArray(null);
      }
    }
    // The nebulae's glow at every size (for its soft part), then the dust blurred two ways.
    card.bind(0, raw.tex[1]); gl.generateMipmap(gl.TEXTURE_2D);
    const tmp = card.target('dustTmp', d.cols, d.rows), out = card.target('dust', d.cols, d.rows);
    const u = card.use(card.program('dustBlur', SH.VS_FULL, SH.FS_DUST_BLUR));
    gl.uniform1f(u('uS1'), Math.max(0.5, 1.3 * unit)); gl.uniform1f(u('uS2'), narrow ? Math.max(1, 1.6 * Math.max(0.5, 1.3 * unit)) : Math.max(1, Math.min(14, 5 * unit)));
    gl.uniform1i(u('uSrc'), 0);
    card.into(tmp); card.bind(0, raw.tex[0]); gl.uniform2f(u('uDir'), 1, 0); gl.uniform1i(u('uFirst'), 1); card.full();
    card.into(out); card.bind(0, tmp.tex[0]); gl.uniform2f(u('uDir'), 0, 1); gl.uniform1i(u('uFirst'), 0); card.full();
  }

  makeLight(card: Card, look: Look, stars: SpaceStar[], d: NonNullable<StarSpace['dust']>): void {
    const gl = card.gl, cols = Math.max(4, Math.ceil(d.cols / 2)), rows = Math.max(4, Math.ceil(d.rows / 2));
    const t = card.target('light', cols, rows, 2);
    card.into(t);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const strength = look.num('light.strength'), contrast = look.num('light.contrast'), most = Math.max(1, look.num('light.reach')), casts = Math.round(look.num('light.shadowStars')), floor = Math.max(1e-5, look.num('light.floor'));
    // Those whose light reaches the dust map, the brightest first: these cast the shadows.
    const lit: Array<{ s: SpaceStar; L: number; reach: number }> = [];
    // (D6012) A star's own "light on the dust" multiplies what it throws.
    const every = look.num('star.dustLight'), mine = (s: SpaceStar): number => Math.max(0, s.own?.dustLight ?? every);
    const all = stars.map((s) => { const L = dustLight(s.absMag, strength, contrast) * mine(s); return { x: s.x, y: s.y, height: s.height, L, reach: Math.min(most, Math.sqrt(L / floor)) }; });
    const usual = usualLight(all, look.num('light.clear')), held = lightHeldBack(usual, look.num('light.level'), look.num('light.even'));
    spaceMeter.usualLight = usual;
    for (const s of stars) {
      const L0 = dustLight(s.absMag, strength, contrast) * mine(s), reach = Math.min(most, Math.sqrt(L0 / floor)), L = L0 * held;
      if (L > 0 && s.x + reach > d.x && s.x - reach < d.x + d.w && s.y + reach > d.y && s.y - reach < d.y + d.h) lit.push({ s, L, reach });
    }
    lit.sort((a, b) => b.L - a.L || a.s.x - b.s.x || a.s.y - b.s.y);
    if (!lit.length) return;
    const data = new Float32Array(lit.length * STAR);
    lit.forEach(({ s, L, reach }, i) => { const c = lightColour(look, s); data.set([s.x, s.y, s.height, L, c[0], c[1], c[2], i < casts ? -reach : reach, 0, 0, 1, 1, 0, 0], i * STAR); });
    const u = card.use(card.program('light', SH.VS_LIGHT, SH.FS_LIGHT));
    gl.bindVertexArray(card.stars);
    gl.bindBuffer(gl.ARRAY_BUFFER, card.starData);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    card.bind(0, card.target('dust', d.cols, d.rows).tex[0]); gl.uniform1i(u('uDust'), 0);
    gl.uniform4f(u('uRect'), d.x, d.y, d.w, d.h);
    gl.uniform1f(u('uClear'), look.num('light.clear')); gl.uniform1f(u('uShadow'), look.num('light.shadow')); gl.uniform1f(u('uSlab'), look.num('light.slab'));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lit.length);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }

  /**
   * What the putting together needs of a dust map and of the look, handed to its program: the flat map's (FS_COMPOSE)
   * and, in 3D, the one that makes the ground's pictures (FS_GROUND). `grad`: dust-map points to a design point.
   */
  composeDust(card: Card, u: (name: string) => WebGLUniformLocation | null, look: Look, d: NonNullable<StarSpace['dust']>, grad: number, /** (D6016) A tile of a large picture: the whole's dust map, whose light (kept as `wlight`) lights the tile's dust. */ wide: DustMap | null = null): void {
    const gl = card.gl;
    gl.uniform4f(u('uRect'), d.x, d.y, d.w, d.h);
    gl.uniform1f(u('uGrad'), grad);
    const raw = card.target('dustRaw', d.cols, d.rows, 2, true), lw = wide ?? d, light = card.target(wide ? 'wlight' : 'light', Math.max(4, Math.ceil(lw.cols / 2)), Math.max(4, Math.ceil(lw.rows / 2)), 2);
    card.bind(0, card.target('dust', d.cols, d.rows).tex[0]); card.bind(1, raw.tex[1]); card.bind(2, light.tex[0]); card.bind(3, light.tex[1]);
    gl.uniform1i(u('uDust'), 0); gl.uniform1i(u('uEmis'), 1); gl.uniform1i(u('uLight'), 2); gl.uniform1i(u('uWay'), 3);
    // (D6020) Only the programs made for a dust map with a coloured cloud on it know this picture (`tinted`).
    if (d.tint) { card.bind(7, card.target('dustTint', d.cols, d.rows).tex[0]); gl.uniform1i(u('uTintMap'), 7); }
    gl.uniform3f(u('uKappa'), ...kappaOf(look));
    const blue = look.num('light.blue'), mixTo = (a: RGB, b: RGB, f: number): RGB => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    gl.uniform3f(u('uBlue'), ...mixTo([1, 1, 1], [0.80, 1.0, 1.36], blue));
    gl.uniform3f(u('uThin'), ...scaled(hexLinear(look.str('dust.thin')), 1.3)); gl.uniform3f(u('uThick'), ...scaled(hexLinear(look.str('dust.thick')), 1.3));
    gl.uniform3f(u('uAmbient'), ...scaled(hexLinear(look.str('dust.glowColour')), 0.0215 * look.num('dust.glow')));
    gl.uniform3f(u('uTintDust'), ...castOf(look.str('mix.dustTint'))); gl.uniform3f(u('uTintLight'), ...castOf(look.str('light.tint')));
    gl.uniform1f(u('uDepth'), look.num('light.depth')); gl.uniform1f(u('uAlbedo'), look.num('light.albedo')); gl.uniform1f(u('uMost'), Math.max(0.05, look.num('light.most'))); gl.uniform1f(u('uRedden'), look.num('light.redden')); gl.uniform1f(u('uRiftDark'), look.num('rift.dark')); gl.uniform1f(u('uRelief'), look.num('light.relief')); gl.uniform1f(u('uKeyRelief'), look.num('dust.relief'));
    gl.uniform1f(u('uMeanDust'), 0.3 * Math.max(0.2, look.num('dust.amount')));
    gl.uniform1f(u('uNebGlow'), 0.082 * look.num('nebula.glow')); gl.uniform1f(u('uNebLit'), look.num('nebula.lit'));
    gl.uniform1f(u('uLod1'), Math.max(0, Math.log2(0.45 * lw.ppl * 1.4))); gl.uniform1f(u('uLod2'), Math.max(0, Math.log2(1.8 * lw.ppl * 1.4)));
    // The way the galaxy's light travels over the map (light-years, y up): away from the side it comes from.
    const side = (look.num('dust.side') * Math.PI) / 180;
    gl.uniform2f(u('uKey'), -Math.cos(side), -Math.sin(side));
    gl.uniform1f(u('uGDust'), look.num('mix.dust')); gl.uniform1f(u('uGLight'), look.num('mix.light')); gl.uniform1f(u('uGNeb'), look.num('mix.nebulae'));
  }

  /**
   * (Also used by star-space-out.ts.) `wide`: a tile of a large picture, put together from its own fine dust map and,
   * for all that is broad (the star light and its shadows, the dust blurred broadly, the nebulae's soft glow), from
   * the whole picture's dust map, so that neighbouring tiles agree.
   */
  compose(card: Card, frame: SpaceFrame, look: Look, W: number, H: number, dustOn: boolean, wide: DustMap | null = null): void {
    const gl = card.gl, t = card.target('all', W, H, 2), d = this.dust, k = W / frame.w, unit = frame.unit * k;
    card.into(t);
    if (!dustOn || !d) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return; }
    const fs = wide ? SH.FS_COMPOSE_WIDE : SH.FS_COMPOSE, name = wide ? 'composeWide' : 'compose';
    const u = card.use(d.tint ? card.program(`${name}Tint`, SH.VS_FULL, SH.tinted(fs)) : card.program(name, SH.VS_FULL, fs));
    const m = frame.map, det = m[0] * m[3] - m[1] * m[2], i = [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det];
    // A point of the picture (as worked out, W by H) to light-years.
    gl.uniform3f(u('uMx'), i[0] / k, i[2] / k, -(i[0] * m[4] + i[2] * m[5])); gl.uniform3f(u('uMy'), i[1] / k, i[3] / k, -(i[1] * m[4] + i[3] * m[5]));
    gl.uniform1f(u('uH'), H);
    this.composeDust(card, u, look, d, (d.ppl / Math.sqrt(Math.abs(det))) * frame.unit, wide);
    if (wide) {
      card.bind(5, card.target('wdust', wide.cols, wide.rows).tex[0]); gl.uniform1i(u('uDustW'), 5);
      card.bind(6, card.target('wdustRaw', wide.cols, wide.rows, 2, true).tex[1]); gl.uniform1i(u('uEmisW'), 6);
      gl.uniform4f(u('uRectW'), wide.x, wide.y, wide.w, wide.h); gl.uniform1f(u('uGradW'), (wide.ppl / Math.sqrt(Math.abs(det))) * frame.unit);
    }
    const raw = card.target('dustRaw', d.cols, d.rows, 2, true);
    // (D6007) The generations at the weights of the zoom as it is now: other than the dust map's own only while it is stretched.
    { const again = Math.max(0, Math.min(1, look.num('dust.again'))), lo = Math.max(1, look.num('dust.againFrom')), hi = Math.max(lo * 1.05, look.num('dust.againTo'));
      const made = [0, 0, 0, 0], now = [0, 0, 0, 0], perLy = Math.sqrt(Math.abs(det)) / frame.unit;
      d.gens.forEach((g, n) => { made[n] = g.made; now[n] = again * generationWeight(g.size * perLy, lo, hi); });
      const on = made.some((v, n) => Math.abs(v - now[n]) > 0.004);
      if (on) card.bind(4, card.target('dustGens', d.cols, d.rows).tex[0]); else card.bind(4, raw.tex[1]);
      gl.uniform1i(u('uGens'), 4); gl.uniform1f(u('uGenOn'), on ? 1 : 0); gl.uniform4f(u('uGenMade'), made[0], made[1], made[2], made[3]); gl.uniform4f(u('uGenNow'), now[0], now[1], now[2], now[3]); }
    gl.uniform3f(u('uSkyGlow'), ...scaled(hexLinear(look.str('sky.glowColour')), 0.0108 * look.num('sky.glow')));
    const side = (look.num('dust.side') * Math.PI) / 180;
    // (D6012) The side it comes from, on the picture (y down): for the far sky's glow from that side, and the galaxy's
    // light growing towards it. Counted from the middle of the camera's own frame, as the darker corners are.
    { const sx = m[0] * Math.cos(side) + m[2] * Math.sin(side), sy = m[1] * Math.cos(side) + m[3] * Math.sin(side), sl = Math.hypot(sx, sy) || 1;
      gl.uniform2f(u('uSide'), sx / sl, sy / sl); gl.uniform1f(u('uSideSky'), look.num('sky.side')); gl.uniform1f(u('uSideDust'), look.num('dust.sideMore'));
      gl.uniform2f(u('uMiddle'), frame.middle[0] * k, frame.middle[1] * k); gl.uniform2f(u('uHalf'), Math.max(1, frame.half[0] * k), Math.max(1, frame.half[1] * k)); }
    gl.uniform1f(u('uGSky'), look.num('mix.sky'));
    // The far sky: design points from the picture's points, and where it has slid to.
    const [a, b, c, e] = frame.skyTurn;
    gl.uniformMatrix2fv(u('uSkyM'), false, [a / unit, b / unit, c / unit, e / unit]);
    const sx = frame.skyAt[0], sy = frame.skyAt[1], seed = Math.round(look.num('sky.seed'));
    const I = new Uint32Array(6), F = new Float32Array(6);
    [[5, 0, 0], [460, 3.1, 9.2], [110, 0, 0]].forEach(([size, ox, oy], n) => { const at = latticeAt(sx / size + ox, sy / size + oy); I.set(at.cell, n * 2); F.set(at.part, n * 2); });
    gl.uniform2uiv(u('uSkyI'), I); gl.uniform2fv(u('uSkyF'), F); gl.uniform1ui(u('uSkySeed'), pcg(seed));
    gl.uniform1f(u('uSkyShare'), Math.min(1, (24000 / ((1274 * 970) / 25)) * look.num('sky.stars'))); gl.uniform1f(u('uSkyGain'), look.num('sky.gain'));
    gl.uniform1f(u('uSkySigma'), Math.max(0.6, 0.6 / unit)); gl.uniform1f(u('uDustOn'), 1);
    card.full();
  }

  /** The lens's glow of a picture of light: four blurs, each at the size that suits its width. Kept as `<name>0` to `<name>3`. */
  /** (Also used by star-space-out.ts.) */
  bloom(card: Card, name: string, src: WebGLTexture, W: number, H: number, unit: number, look: Look): void {
    const gl = card.gl, wide = look.num('lens.bloomSize') * unit;
    const half = card.program('half', SH.VS_FULL, SH.FS_HALF), blur = card.program('blur', SH.VS_FULL, SH.FS_BLUR);
    let from = src, level = 0, w = W, h = H;
    [2.5, 7, 20, 60].forEach((sigma, i) => {
      const want = Math.max(0, Math.floor(Math.log2(Math.max(1e-3, (sigma * wide) / 1.25))));
      while (level < want && Math.min(w, h) > 8) {
        level++; w = Math.max(2, Math.ceil(w / 2)); h = Math.max(2, Math.ceil(h / 2));
        const t = card.target(`${name}half${level}`, w, h);
        card.into(t);
        const u = card.use(half);
        card.bind(0, from); gl.uniform1i(u('uSrc'), 0);
        card.full();
        from = t.tex[0];
      }
      const s = Math.max(0.4, (sigma * wide) / 2 ** level), a = card.target(`${name}tmp${i}`, w, h), b = card.target(`${name}${i}`, w, h);
      const u = card.use(blur);
      gl.uniform1i(u('uSrc'), 0); gl.uniform1f(u('uSigma'), Math.min(2.6, s));
      card.into(a); card.bind(0, from); gl.uniform2f(u('uDir'), 1, 0); card.full();
      card.into(b); card.bind(0, a.tex[0]); gl.uniform2f(u('uDir'), 0, 1); card.full();
    });
  }

  /**
   * (Also used by star-space-out.ts.) `part`: a tile of a large picture: the lens's glow and the mean light are the
   * whole picture's, and the film's grain is counted from the whole picture's corner.
   */
  lens(card: Card, frame: SpaceFrame, look: Look, W: number, H: number, which: number, withStars: boolean, dustOn: boolean, part: LensPart | null = null): void {
    const gl = card.gl, k = W / frame.w, pre = part?.pre ?? '';
    card.into(null, W, H);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const u = card.use(card.program('lens', SH.VS_FULL, SH.FS_LENS)), own = part?.all ? card.targets.get(part.all) : null, all = own ?? card.target('all', W, H, 2), none = all.tex[0];
    const stars = withStars ? card.target('stars', W, H, 2) : null;
    const tex = (n: string): WebGLTexture => card.targets.get(n)?.tex[0] ?? none;
    const units: Array<[string, WebGLTexture]> = [['uAll', all.tex[0]], ['uSky', all.tex[1] ?? none], ['uB0', tex(`${pre}b0`)], ['uB1', tex(`${pre}b1`)], ['uB2', tex(`${pre}b2`)], ['uB3', tex(`${pre}b3`)],
      ['uStars', stars ? stars.tex[0] : none], ['uCores', stars ? stars.tex[1] : none], ['uS0', stars ? tex(`${pre}s0`) : none], ['uS1', stars ? tex(`${pre}s1`) : none], ['uS2', stars ? tex(`${pre}s2`) : none], ['uS3', stars ? tex(`${pre}s3`) : none]];
    units.push(['uMean', tex(`${pre}mean`)]);
    units.forEach(([n, t], i) => { card.bind(i, t); gl.uniform1i(u(n), i); });
    gl.uniform1f(u('uAuto'), dustOn && card.targets.has(`${pre}mean`) ? look.num('lens.auto') : 0); gl.uniform1f(u('uAutoLevel'), Math.max(1e-4, look.num('lens.autoLevel')));
    gl.uniform1i(u('uWhich'), which); gl.uniform2f(u('uSize'), W, H); gl.uniform4f(u('uBloomW'), 0.10, 0.07, 0.05, 0.035);
    // (D6016) Where this picture lies in the whole one (counted from the bottom left, as the card counts), and the whole's size; the grain's own corner (from the top left).
    gl.uniform2f(u('uPartAt'), part ? part.x : 0, part ? part.H - part.y - H : 0); gl.uniform2f(u('uWhole'), part ? part.W : W, part ? part.H : H);
    gl.uniform2f(u('uGrainAt'), part ? part.x : 0, part ? part.y : 0);
    gl.uniform1f(u('uBloom'), look.num('lens.bloom')); gl.uniform1f(u('uExposure'), look.num('lens.exposure')); gl.uniform1f(u('uSaturation'), look.num('lens.saturation'));
    gl.uniform1f(u('uCorners'), dustOn ? look.num('lens.corners') : 0); gl.uniform1f(u('uGrain'), dustOn ? 0.006 * look.num('lens.grain') : 0);
    gl.uniform1f(u('uGStars'), look.num('mix.stars'));
    const amount = dustOn ? look.num('mood.amount') : 0;
    gl.uniform3f(u('uMoodDark'), ...castOf(look.str('mood.shadows'), amount)); gl.uniform3f(u('uMoodLight'), ...castOf(look.str('mood.lights'), amount));
    gl.uniform2f(u('uMiddle'), frame.middle[0] * k, frame.middle[1] * k); gl.uniform2f(u('uHalf'), Math.max(1, frame.half[0] * k), Math.max(1, frame.half[1] * k));
    card.full();
  }
}

const scaled = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
/** What the stars and the regions of a frame are known by: while these stay, what was made from them does. */
export function keysOf(look: Look, stars: SpaceStar[], regions: SpaceRegion[]): { starKey: number; regionKey: number } {
  return {
    starKey: digest(stars.flatMap((s) => (s.own ? [s.x, s.y, s.height, s.absMag, seedOf(s.cls), seedOf(s.own.colour), s.own.dustLight] : [s.x, s.y, s.height, s.absMag, seedOf(s.cls)]))),
    regionKey: digest(regions.flatMap((r) => { const c = look.cloud(r.id); return [seedOf(r.id + r.kind + r.colour + (r.tint ?? '')), c.strength, c.ragged, c.glow, c.hides, c.seed, c.soft, ...r.ring.flat()]; })),
  };
}
/** How strongly dust dims red, green and blue light: more for blue (it reddens what lies behind). */
export function kappaOf(look: Look): RGB {
  const r = look.num('dust.redden'), o = look.num('dust.opacity'), mean = (0.60 + 0.82 + 1.15) / 3;
  return [(mean + r * (0.60 - mean)) * o, (mean + r * (0.82 - mean)) * o, (mean + r * (1.15 - mean)) * o];
}
export { luminosity };
