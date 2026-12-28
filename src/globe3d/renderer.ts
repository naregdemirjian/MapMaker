// The globe's renderer (D444): draws a frame description (scene.ts) with the shaders of shaders.ts on a WebGL2 canvas of
// its own. Ported from the concept (docs/research/globe/concept/globe.js), made for moving pictures:
//
//   - shaders prepared in the background where the card can (KHR_parallel_shader_compile, P9): `ready()` says when;
//   - no waiting on the card while drawing (the concept read a pixel back after each part to time it): times come
//     from the card's own clock where it offers one (EXT_disjoint_timer_query_webgl2), a few frames late;
//   - the air at half size while moving (P3) or for every pixel, steps where they count (P4), a smaller picture
//     scaled up while the size gives way (P6), four samples a pixel for stills;
//   - pictures sent to the card in slices across frames (P8, assets.ts calls `uploadSlices`).
import {
  FULLSCREEN_VS, TRANSMITTANCE_FS, MULTISCAT_FS, NORMALS_FS, DOWN_FS, UP_FS, FINAL_FS, FINAL_SUNS_FS, SCENE_PARTS, TRANS_LUT_W, TRANS_LUT_H, MS_LUT,
  STARS_VS, STARS_FS, SHADES_FS, METER_FS, BALL_FS, airShader, compositeShader, scenePictures, DEEP_TWIN, DEEP_ZONE, PLAIN_OF, type SceneOptions, type SceneKind,
} from './shaders.ts';
import { starLight } from './assets.ts';
import { SkyField } from './sky-field.ts';
import { FILM_EXPOSURE, besideStar, type Film } from './light.ts';
import { duskOf } from './suns.ts';
import { BLOCK_BYTES, WORN_BALLS, bodiesBlock, type Bodies } from './bodies-frame.ts';
import { TownLights, TownPass } from './towns.ts';

export type Vec3 = [number, number, number];
export type Vec4 = [number, number, number, number];
/** A 3 x 3 matrix, row by row. */
export type Mat3 = number[];

export interface Atmosphere {
  on: boolean; Rg: number; Rt: number;
  rayleigh: Vec3; rayleighH: number; mieScat: Vec3; mieAbs: Vec3; mieH: number; mieG: number;
  /** (D1024) The share of the haze that is mixed through all the air (the rest lies in the lowest kilometres, `mieH`). */
  mieHigh: number;
  ozone: Vec3; ozoneC: number; ozoneW: number; groundAlbedo: number; sunAng: number;
}

export interface Look {
  relief: number; glintRough: number; glint: number; lights: number; cloudGain: number; cloudH: number; cloudShadow: number;
  albedoGain: number; saturation: number; ovMode: number; ovOpacity: number; starGain: number; coronaGain: number;
  fill: number; cloudCover: number; eclSky: number; seed: number; sea: number; ice: number; moist: number; bands: number; glow: number;
  /** The colour of the night's lights; (Map Studio, D4033) and of the bright middles of an invented planet's towns. */
  lightTint: Vec3; lightHeart?: Vec3; /** ...and how far its land is seen by night, while its lights are being set (0: not). */ landSeen?: number; oceanTint: Vec4; landTint: Vec4; airglow: Vec3; palette: Vec3[];
  /** (D1200: `shadeOnly`: their shadow and light on the world alone, for its own small picture: they are drawn with its ball.) */
  ring: { inner: number; outer: number; opacity: number; color: Vec3; tint?: boolean; shadeOnly?: boolean } | null;
  /** (D448) How much of the stars as points shows (1 all): far out they give way to the nearby stars drawn where they are. */
  starPoints: number;
}

/** The pictures a frame can use, by the shader's name for them. */
export type Slot = 'u_day' | 'u_night' | 'u_clouds' | 'u_cloudsHigh' | 'u_nrm' | 'u_overlay' | 'u_moonCol' | 'u_moonNrm' | 'u_stars' | 'u_sunTex' | 'u_ringTex' | 'u_detail' | 'u_ovDetail'
  | 'u_heat' | 'u_heatDay' | 'u_msMore' | 'u_ballFace' | 'u_ballPics';

/**
 * (D1007) Which of the scene's programs draws a frame: its kind of world's (shaders.ts: SCENE_PARTS; what a kind's
 * program does not hold is not drawn), or `all` for a frame that asks for what only that one holds (a made-up world,
 * the sharper picture of one place).
 */
export type OwnScene = 'invented' | 'hot' | 'inventedSuns' | 'hotSuns' | 'planetBalls' | 'inventedBalls' | 'hotBalls' | 'inventedSunsBalls' | 'hotSunsBalls' | 'cities' | 'citiesSuns' | 'citiesBalls' | 'citiesSunsBalls';
export function sceneOf(f: { planet: { kind: number }; scene?: OwnScene; detail?: unknown; cloudsDeep?: unknown }): SceneKind {
  const k = f.planet.kind;
  if (f.detail || (k !== 0 && k !== 5)) return 'all';
  // (D1082) The real Earth's own program has no twin with the clouds' height (its own clouds are its photograph's):
  // the kit's trial of made weather over the Earth's ground is drawn by the program with everything, and its twin.
  if (k === 0 && !f.scene && f.cloudsDeep) return 'all';
  return f.scene ?? (k === 5 ? 'planet' : 'earth');
}

/** (D1135) The kind that draws a frame now: the one without the bodies round its world while the card has not prepared the one with them. */
const drawnAs = (scenes: ReadonlyMap<SceneKind, { linked?: boolean }>, f: Parameters<typeof sceneOf>[0]): SceneKind => {
  const k = sceneOf(f), plain = PLAIN_OF[k];
  return plain && !scenes.get(k)?.linked ? plain : k;
};

/** (D1220) How high a star stands (the sine) where the land's shadows begin to go, and are gone; and how wide a dot of the picture is there (in dots of the heights). */
const SHADES_LOW = [0.34, 0.5] as const, SHADES_FAR = [0.35, 0.7] as const;

/** The pictures that are pictures of layers. */
const LAYERED: ReadonlySet<string> = new Set<Slot>(['u_clouds', 'u_cloudsHigh', 'u_msMore', 'u_ballFace', 'u_ballPics']);

/** (D1120) A sun's face as the scene draws it: one of the first sun's numbers in `Frame.sun`, by the same names. */
export type SunFace = Pick<Frame['sun'], 'c' | 'R' | 'L' | 'cap' | 'contrast' | 'halo' | 'edge' | 'drown' | 'face'>;

/** One frame: what is drawn and how (scene.ts makes them). Positions are relative to the camera, kilometres. */
export interface Frame {
  width: number; height: number;
  atmosphere: Atmosphere;
  camera: { right: Vec3; up: Vec3; fwd: Vec3; fov: number };
  planet: { c: Vec3; frame: Mat3; pole: Vec3; kind: number };
  sun: {
    c: Vec3; p: Vec3; m: Vec3; R: number; E: Vec3; L: Vec3;
    /** (D1001) The most its face is shown at, once the air has dimmed it (0: as bright as L says): there its shapes show. */
    cap: number;
    /** (D1001) Its face's light and shade this much stronger (1: as they are): for a face held down from far past white. */
    contrast: number;
    /** (D1001, D1006) A star's glow along its edge when it is large in the picture: the light it is reckoned from (none: 0), and the star's radius as the camera sees it (radians). */
    halo: Vec3; edge: number;
    /** (D1006) Beside an invented star large in the picture the sky's stars are lost in its light: this share of them at its edge (0: none), all back this far from it (radians). */
    drown: [number, number];
    /**
     * (D1001, D1006) An invented star's face, drawn by rule (null: the Sun's photograph): how dark and what colour its
     * edge, its grain (its skin's cells along its radius, their strength), its spots (four numbers each: where on it,
     * how large; six at most).
     */
    face: { limb: number; tint: Vec3; grain: [number, number]; spots: number[]; offset: Vec3 } | null;
  };
  moon: { c: Vec3; p: Vec3; pm: Vec3; R: number; frame: Mat3; albedo: number; relief: number; solarEclipse: boolean; lunarEclipse: boolean } | null;
  look: Look;
  celestial: Mat3;
  textures: Partial<Record<Slot, WebGLTexture>>;
  exposure: number; bloom: number; bloomClamp: number; vignette: number; grain: number;
  /**
   * (D1006) A large star's light spilt (null: the glow as for all else, every copy of its chain alike): the copies of
   * `below` dots across or fewer count `fall` times the one before, each; the chain is carried on down to two dots
   * across, and the first of `veil` dots or fewer counts `wide` times the one before (0: those are not drawn).
   */
  spill: { below: number; fall: number; veil: number; wide: number } | null;
  /** (D1023) The last step: the film the light is shown through, and how much of the glow is kept (light.ts FILM, GLOW_KEPT). */
  film: Film; glowKept: number;
  sunScreen: Vec3; spikes: number;
  detail: { box: [number, number, number, number]; night: boolean } | null;
  /** (D445) The box of the map's sharper picture of what is in view (degrees: west, south, east, north). */
  ovDetail?: { box: [number, number, number, number] } | null;
  /**
   * (D1001) The star's glare, laid over the picture (null: none): where the star is (pixels, rows from the bottom), its
   * light as shown, a pixel's angle (radians) and the square of its disc's radius (radians). (D1120) `soft`: over the disc
   * of a sun lowered beside a brighter one it is no burnt-out core (the square of an angle; left out: 0).
   */
  glare: { at: [number, number]; E: Vec3; rad: number; disc2: number; soft?: number } | null;
  /**
   * (D1001) The sky's stars in true light (null: as the star map has them): a star's light times
   * max(floor, k (e invAt)^power), e its light on the map.
   */
  starsTrue: { k: number; invAt: number; power: number; floor: number } | null;
  /** (D1001) The eye's camera: the frame's brightest lit thing is measured (`meterBegin`, `meterNow`). */
  meter: boolean;
  /** (D1254) How far day stands over a camera low in the world's air (0: from space, by night, without air; 1: broad day on its ground). */
  under: number;
  /**
   * (D1024) A small star's face in the picture (its middle, from the left and from below, and the stretch about it
   * that is its own: all in widths of the picture): the meter reads it apart from what is lit beside it (light.ts besideStar).
   */
  meterStar: { x: number; y: number; r: number } | null;
  /** (D1001) The camera the frame was made for, the gain it laid on the light, and the eye's or the fixed setting's stops. */
  light: { camera: 'eye' | 'true' | 'visible'; gain: number; stops: number };
  /**
   * (D1007) The kind of world drawn, where the planet's own kind does not say it: a project's invented planet. (Left
   * out: the Earth, or by `planet.kind` a real planet or a made-up world: `sceneOf`.) (D1008) `hot`: one whose ground
   * glows, with `heat`. (D1120) `inventedSuns`, `hotSuns`: the same with two suns or more, in `suns`. (D1135) `planetBalls`,
   * `inventedBalls` and on: the same with the bodies round it, or the light of its rings, in `bodies`.
   */
  scene?: OwnScene;
  /** (D1135) The bodies round the world, as the drawing takes them (bodies-frame.ts; with one of the scenes `…Balls` alone). */
  bodies?: Bodies;
  /**
   * (D1120) The suns of a world with two or more, besides the first, which is `sun` (suns.ts drawSuns; none: left out).
   * `share`: the first's part of all the light. `lights`: those that light the world too (two at most): the way to each
   * from the world, how wide it stands in its sky (radians), its light as shown, its part of all the light. `faces`: how
   * each is seen, also one that lights nothing (four at most). `glares`: as `glare`. `meter`: as `meterStar`.
   */
  suns?: {
    share: number;
    lights: Array<{ to: Vec3; ang: number; E: Vec3; share: number }>;
    faces: SunFace[];
    glares: Array<NonNullable<Frame['glare']>>;
    meter: Array<NonNullable<Frame['meterStar']>>;
  };
  /**
   * (D1220) The land's heights, for the shadows it throws at a low star (none: it throws none): their picture (`heights`), how wide one dot of it
   * is and how high the highest land is (km), and how many times as high as there it stands (1, but where a world of another size wears the Earth).
   */
  high?: { tex: WebGLTexture; cell: number; top: number; tall: number };
  /** (Map Studio, D4033) The lights of an invented planet's towns, for its night side (none: it has none). */
  towns?: TownLights;
  /** (D1060) The clouds' picture is an invented planet's weather (how thick, of what kind), not the Earth's photograph. */
  cloudsMade?: true;
  /** (D1061) Close in, the Earth's cloud photograph gets fine shapes too (an invented planet's weather always has them). */
  cloudsFine?: true;
  /** (D1081) Clouds with height close in (an invented planet's weather; D1087: drawn once their own picture, `u_cloudsHigh`, is among `textures`). */
  cloudsDeep?: true;
  /**
   * (D1008) Hot ground's own light (with `scene: 'hot'` and the pictures `u_heat` and `u_heatDay`; heat.ts): the
   * ground in balance under its star overhead (K), the share its own day has in its temperature, its star's face
   * (K), whether it turns under its star (its stored heat counts); the camera's gain on the glow, with the look's
   * strength; what ground painted with glow reflects, and how far all of it is bare rock; what the eye takes the glow
   * toward (light.ts glowSeen); the power its light is drawn by (1; less with everything visible: heat.ts glowPower).
   */
  heat?: { noonK: number; thin: number; starK: number; turns: boolean; gain: Vec3; rock: Vec3; bare: number; seen: number; power: number };
  /** (D1168) Worlds of the frame drawn in full by themselves first, small, for their balls to wear (bodies-frame.ts OwnPicture). */
  own?: OwnDraw[];
}

/** How a frame is drawn: the quick one while moving, the sharp one when still, or a still for export. */
export interface Quality {
  /** The air at half size (2), at full size (1), or marched in the composite pass for every pixel (0). */
  air: 0 | 1 | 2;
  /** Steps along a ray through the air: at most, and at least (P4). */
  steps: number; stepsMin: number;
  /** The scene's size against the picture's: below 1 while the size gives way (P6); 2 for four samples a pixel. */
  scale: number;
}

export const QUICK: Quality = { air: 2, steps: 24, stepsMin: 8, scale: 1 };
export const SHARP: Quality = { air: 0, steps: 40, stepsMin: 12, scale: 1 };
export const STILL: Quality = { air: 0, steps: 64, stepsMin: 16, scale: 2 };

interface Target { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number }
interface Program { p: WebGLProgram; vs: WebGLShader; fs: WebGLShader; name: string; u: (n: string) => WebGLUniformLocation | null }
/**
 * (D1007) The scene's two programs for a kind of world, the pictures they read, and whether the card has prepared them.
 * (D1120) `final`: the last step of a world of several suns (one program for all such kinds).
 */
interface Scene { air: Program; comp: Program; final?: Program; slots: Slot[]; linked: boolean; broken?: boolean }
const partsOf = (s: Scene): Program[] => (s.final ? [s.air, s.comp, s.final] : [s.air, s.comp]);

/** (D1168) How large the pictures of worlds drawn in full for their balls are at most (dots), and how many there are; how many airs' tables are kept. */
export const OWN_PICTURE = 512, OWN_PICTURES = 2;
const AIRS_KEPT = 4;
/** (D1168) A world of the frame drawn in full by itself, small and square, into a layer of the balls' pictures (bodies-frame.ts OwnPicture): its own frame. */
export interface OwnDraw { layer: number; f: Frame }

/** Why this computer cannot show the globe (null: it can). */
export function unsupportedReason(gl: WebGL2RenderingContext | null): string | null {
  if (!gl) return 'This computer’s graphics do not offer WebGL 2, which the globe needs.';
  if (!gl.getExtension('EXT_color_buffer_float')) return 'This computer’s graphics cannot draw into floating-point pictures, which the globe needs.';
  return null;
}

/** (D1220) The suns that stand low over some ground a frame can see, close enough for its shadows to show (none: nothing is reckoned, and the ground is as from afar). */
export function lowSuns(f: Frame): Array<{ to: readonly number[]; ang: number }> {
  if (!f.high || !(f.look.relief > 0) || !(f.high.top > 0)) return [];
  const c = f.planet.c, far = Math.hypot(c[0], c[1], c[2]), { Rg } = f.atmosphere, over = far - Rg;
  if (over <= 0 || (over * 2 * Math.tan((f.camera.fov * Math.PI) / 360)) / f.width >= SHADES_FAR[1] * f.high.cell) return [];
  // (Seen are at most the places as far from the one under the eye as the planet's edge is.)
  const p = f.sun.p, pd = Math.hypot(p[0], p[1], p[2]) || 1, cap = Math.acos(Math.min(1, Rg / far)), low = Math.asin(SHADES_LOW[1]) + cap, down = -0.07 - cap;
  const all = [{ to: [p[0] / pd, p[1] / pd, p[2] / pd], ang: f.atmosphere.sunAng }, ...(f.suns?.lights ?? [])].slice(0, 3);
  return all.some(({ to }) => { const e = Math.asin(Math.max(-1, Math.min(1, -(to[0] * c[0] + to[1] * c[1] + to[2] * c[2]) / far))); return e < low && e > down; }) ? all : [];
}

export class GlobeRenderer {
  readonly gl: WebGL2RenderingContext;
  readonly canvas: HTMLCanvasElement | OffscreenCanvas;
  /** The card's name as the browser gives it, and whether it draws in software (no graphics card). */
  readonly card: string;
  readonly software: boolean;
  private aniso: { TEXTURE_MAX_ANISOTROPY_EXT: number } | null;
  private parallel: { COMPLETION_STATUS_KHR: number } | null;
  private timer: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  private vao: WebGLVertexArrayObject;
  private progs: Record<'trans' | 'ms' | 'normals' | 'down' | 'up' | 'final' | 'stars' | 'meter' | 'ball', Program>;
  /**
   * (D1007) The scene's programs by kind of world, each made when first asked for (`ready`); the kind asked for last;
   * and whether every frame is drawn by the one that holds everything (the made-up worlds' option).
   */
  private scenes = new Map<SceneKind, Scene>();
  private asked: SceneKind;
  private everything: boolean;
  /**
   * (D1001) The eye's meter: the smallest picture of the glow's chain, its brightest lit things as bytes; a reading on
   * its way back from the card (its buffer, the card's word that it is there, how many pixels, and the eye's setting
   * the frame was drawn with).
   */
  private meterT: Target | null = null;
  private meterDrawn = false;
  private meterRead: { buf: WebGLBuffer; sync: WebGLSync; n: number; tag: number; of: GlobeRenderer['meterOf'] } | null = null;
  /** (D1024) What the meter's picture was drawn of: its size, the star's face in it (D1120: the stars'), and how far the eye was open. */
  private meterOf: { w: number; h: number; stars: Array<NonNullable<Frame['meterStar']>>; stops: number } = { w: 1, h: 1, stars: [], stops: 0 };
  /** The stars as points (starField), and the picture of the scene's size they are drawn into each frame. */
  private stars: { vao: WebGLVertexArrayObject; buffers: WebGLBuffer[]; count: number; texelSr: number; parts: { common: number; real: number; invented: number } | null } | null = null;
  private starLayer: Target | null = null;
  /** (D1186) What a solar system of the user's own sees in place of the app's own sky (sky-field.ts); null: nothing but that. */
  sky: SkyField | null = null;
  private maxPoint = 64;
  private linked = false;
  readonly tex: Record<string, WebGLTexture> = {};
  private blank: WebGLTexture;
  private lutKey = '';
  private trans: Target | null = null;
  private msT: Target | null = null;
  /** (D1168) The tables of the last airs, by what they are of: several worlds are drawn in one frame, each under its own. The one used last stands last; `trans`, `msT` and `msMore` are the ones in use now. */
  private airs = new Map<string, { trans: Target; msT: Target }>();
  private mores = new Map<string, { tex: WebGLTexture; fb: WebGLFramebuffer }>();
  /** (D1120) The air's second table for each further sun that lights the world, by its own width in the sky (a layer each); and the last step's program for such worlds. */
  private msMore: { tex: WebGLTexture; fb: WebGLFramebuffer } | null = null;
  /** (D1168) The worlds drawn in full and small for their balls (OwnDraw): a layer each. */
  private ownPics: { tex: WebGLTexture; fb: WebGLFramebuffer[] } | null = null;
  private finalSuns: Program | null = null;
  private hdr: Target | null = null;
  /** The air's picture: its light and what it lets through, two layers of one picture (D437: one of the 16 a program may read). */
  private airFb: { fb: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number } | null = null;
  private blankAir: WebGLTexture | null = null;
  private blooms: Target[] = [];
  /** (D1006) The glow's chain carried on, down to two dots across: for a large star's spill. */
  private spills: Target[] = [];
  private queries: Array<{ q: WebGLQuery; at: number }> = [];
  /** The card's time for the last frame it has reported (ms), or null where it keeps no clock. */
  gpuMs: number | null = null;

  constructor(canvas: HTMLCanvasElement | OffscreenCanvas, options: SceneOptions = {}) {
    const gl = canvas.getContext('webgl2', {
      antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false,
      preserveDrawingBuffer: false, powerPreference: 'high-performance',
    }) as WebGL2RenderingContext | null;
    const why = unsupportedReason(gl);
    if (why) throw new Error(why);
    this.gl = gl!;
    this.canvas = canvas;
    gl!.getExtension('OES_texture_float_linear');
    this.aniso = gl!.getExtension('EXT_texture_filter_anisotropic');
    this.parallel = gl!.getExtension('KHR_parallel_shader_compile');
    this.timer = gl!.getExtension('EXT_disjoint_timer_query_webgl2');
    const info = gl!.getExtension('WEBGL_debug_renderer_info');
    this.card = String((info ? gl!.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl!.getParameter(gl!.RENDERER)) ?? '');
    this.software = /swiftshader|llvmpipe|software|basic render/i.test(this.card);
    this.vao = gl!.createVertexArray()!;
    // (The programs every world shares are given to the card at once; with the parallel extension it prepares them on
    // its own threads while the page goes on, and `ready()` asks without waiting. D1007: the scene's two are made by
    // kind of world, when a kind is first asked for.)
    this.progs = {
      trans: this.program('trans', TRANSMITTANCE_FS), ms: this.program('ms', MULTISCAT_FS), normals: this.program('normals', NORMALS_FS),
      down: this.program('down', DOWN_FS), up: this.program('up', UP_FS), final: this.program('final', FINAL_FS),
      stars: this.program('stars', STARS_FS, STARS_VS), meter: this.program('meter', METER_FS), ball: this.program('ball', BALL_FS),
    };
    this.everything = !!options.madeUp;
    this.asked = this.everything ? 'all' : 'earth';
    this.maxPoint = (gl!.getParameter(gl!.ALIASED_POINT_SIZE_RANGE) as Float32Array)[1] || 1;
    this.blank = this.texture2D(1, 1, gl!.RGBA8, gl!.RGBA, gl!.UNSIGNED_BYTE, new Uint8Array([128, 128, 0, 128]), false);
  }

  private program(name: string, fs: string, vsSource: string = FULLSCREEN_VS): Program {
    const gl = this.gl;
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const vs = sh(gl.VERTEX_SHADER, vsSource), f = sh(gl.FRAGMENT_SHADER, fs);
    const p = gl.createProgram()!;
    gl.attachShader(p, vs); gl.attachShader(p, f);
    gl.linkProgram(p);
    const locs = new Map<string, WebGLUniformLocation | null>();
    return { p, vs, fs: f, name, u: (n) => { if (!locs.has(n)) locs.set(n, gl.getUniformLocation(p, n)); return locs.get(n)!; } };
  }

  /** (D1007) The scene's programs for a kind of world: given to the card the first time they are asked for. */
  private scene(kind: SceneKind): Scene {
    let s = this.scenes.get(kind);
    if (!s) {
      s = { air: this.program(`air (${kind})`, airShader(kind)), comp: this.program(`scene (${kind})`, compositeShader(kind)), slots: scenePictures(kind), linked: false };
      if (SCENE_PARTS[kind].includes('SUNS')) s.final = this.finalSuns ??= this.program('final (suns)', FINAL_SUNS_FS);
      this.scenes.set(kind, s);
    }
    return s;
  }

  /** (D1007) Gives the card the scene's programs for a kind of world to prepare, without asking how far it has got. */
  prepare(kind: SceneKind): void {
    this.asked = this.everything ? 'all' : kind;
    this.scene(this.asked);
  }

  /**
   * (D1083) Whether a kind's twin with the clouds' height is prepared: given to the card the first time it is asked
   * for, and asked without waiting where the card can say (the kind's own programs draw meanwhile); with `wait`, or
   * where the card cannot say, the card is waited for. A twin the card refuses is left out for good (the clouds then
   * as from afar and as before), with a word in the log.
   */
  private twinReady(kind: SceneKind, wait: boolean): boolean {
    const s = this.scene(kind);
    if (s.linked) return true;
    if (s.broken) return false;
    const gl = this.gl;
    if (!wait && this.parallel && !partsOf(s).every((P) => gl.getProgramParameter(P.p, this.parallel!.COMPLETION_STATUS_KHR))) return false;
    for (const P of partsOf(s)) {
      if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) {
        s.broken = true;
        console.warn(`The globe's ${P.name} shader (${kind in PLAIN_OF && !kind.endsWith('Deep') ? 'the worlds round this one are' : "the clouds' height is"} left out): ${gl.getShaderInfoLog(P.fs) || gl.getShaderInfoLog(P.vs) || gl.getProgramInfoLog(P.p)}`);
        return false;
      }
    }
    return (s.linked = true);
  }
  /** (D1083) The twin the last frame wanted and was drawn without (the card was still preparing it). (D1135) ...and the kind with the bodies round the world. */
  private twinWanted: SceneKind | null = null;
  private ballsWanted: SceneKind | null = null;
  private waits(kind: SceneKind | null): boolean { return kind !== null && !this.scenes.get(kind)?.broken; }
  /** (D1087) Whether the last frame was close enough to ask for its clouds' height, a little before it shows: the view then has their picture made. */
  cloudsClose = false;
  /** (D1083) The kind of world whose programs drew the last frame. */
  drawnBy: SceneKind | null = null;
  /** (D1083) Whether the last frame was drawn without its clouds' height (D1135: or the bodies round its world) because the card is still preparing that part. */
  twinWaits(): boolean { return this.waits(this.twinWanted) || this.waits(this.ballsWanted) || this.shadesWait || this.townsWait; }
  /** (D1083) ...and whether the card has it now: the picture is then worth drawing again. (True once.) */
  twinCame(): boolean {
    if (this.shadesWait && this.shadesReady(false)) { this.shadesWait = false; return true; }
    if (this.townsWait && this.townPass!.ready(this.parallel, false)) { this.townsWait = false; return true; }
    if (this.twinWanted === null || !this.twinReady(this.twinWanted, false)) return false;
    this.twinWanted = null;
    return true;
  }
  /** (D1135) ...and the same of the bodies round the world; and whether they are still awaited. */
  ballsWait(): boolean { return this.waits(this.ballsWanted); }
  ballsCame(): boolean {
    if (this.ballsWanted === null || !this.twinReady(this.ballsWanted, false)) return false;
    this.ballsWanted = null;
    return true;
  }
  /**
   * (D1135) The kind that draws a frame of a world with bodies round it: its own, once the card has it (asked for when a frame
   * first wants it, and waited for by a still, and where the card cannot say how far it has got); until then, and for good where
   * the card refuses it, the kind without them.
   */
  private withBodies(kind: SceneKind, wait: boolean): SceneKind {
    this.ballsWanted = null;
    const plain = PLAIN_OF[kind];
    if (!plain || this.twinReady(kind, wait || !this.parallel)) return kind;
    this.ballsWanted = kind;
    return plain;
  }
  /**
   * (D1082) Whether a frame asks for clouds with height and any dot of it is close enough to show them (`ahead`: or would be,
   * so many times nearer): the nearest the eye's lines meet their heights is straight under the eye. (D1087: by the dots of
   * the picture shown, so that the move, the rest and a still from one place all have them or have them not.)
   */
  cloudsNear(f: Frame, ahead = 1): boolean {
    const twin = f.cloudsDeep && f.cloudsMade && !f.detail ? DEEP_TWIN[drawnAs(this.scenes, f)] : undefined;
    if (!twin || this.scenes.get(twin)?.broken) return false;
    const c = f.planet.c, over = Math.max(Math.hypot(c[0], c[1], c[2]) - f.atmosphere.Rg - 1.4 * f.look.cloudH, 0);
    return (over * 2 * Math.tan((f.camera.fov * Math.PI) / 360)) / f.height < ahead * DEEP_ZONE[1] * f.look.cloudH;
  }
  /** (D1088) Whether its clouds will have height once the eye is closer: until then their picture is drawn as it is. */
  private cloudsFlat(f: Frame): boolean {
    const twin = f.cloudsDeep && f.cloudsMade && !f.detail ? DEEP_TWIN[drawnAs(this.scenes, f)] : undefined;
    return !!twin && !this.scenes.get(twin)?.broken && !this.cloudsNear(f);
  }

  /**
   * (D1220) The program of the land's shadows (SHADES_FS): given to the card the first time a frame comes close enough to a
   * low star's land, which is drawn without them until the card has it (a still waits for it). Refused: left out for good.
   */
  private shades: { P: Program; linked?: boolean; broken?: boolean } | null = null;
  private shadesWait = false;
  private shadesReady(wait: boolean): boolean {
    const gl = this.gl, s = this.shades ??= { P: this.program('shades', SHADES_FS) };
    if (s.linked || s.broken) return !!s.linked;
    if (!wait && this.parallel && !gl.getProgramParameter(s.P.p, this.parallel.COMPLETION_STATUS_KHR)) return false;
    if (gl.getProgramParameter(s.P.p, gl.LINK_STATUS)) return (s.linked = true);
    s.broken = true;
    console.warn(`The globe's shades shader (the land's shadows are left out): ${gl.getShaderInfoLog(s.P.fs) || gl.getShaderInfoLog(s.P.vs) || gl.getProgramInfoLog(s.P.p)}`);
    return false;
  }
  /** (D1220) The land's shadows drawn, at half the scene's size, under the stars' picture (shaders.ts SHADES_FS): how wide and high they are there and the row they begin at; null: none. */
  private drawShades(f: Frame, kind: SceneKind, IW: number, IH: number, still: boolean): [number, number, number] | null {
    this.shadesWait = false;
    const suns = SCENE_PARTS[kind].includes('SHADES') ? lowSuns(f) : [];
    if (!suns.length) return null;
    if (!this.shadesReady(still || !this.parallel)) { this.shadesWait = !this.shades!.broken; return null; }
    const gl = this.gl, { P } = this.shades!, u = P.u, c = f.camera, { Rg } = f.atmosphere, high = f.high!, dots = f.width / IW, w = Math.ceil(IW / 2), h = Math.ceil(IH / 2);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.starsInto(f, IW, IH).fb);
    gl.viewport(0, IH, w, h);
    gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, high.tex); gl.uniform1i(u('u_high'), 0);
    gl.uniform3fv(u('u_right'), c.right); gl.uniform3fv(u('u_up'), c.up); gl.uniform3fv(u('u_fwd'), c.fwd);
    gl.uniform1f(u('u_tanHalf'), Math.tan((c.fov * Math.PI) / 360)); gl.uniform2f(u('u_res'), IW, IH); gl.uniform2f(u('u_jit'), 0, 0); gl.uniform1f(u('u_top'), IH);
    gl.uniform3fv(u('u_pC'), f.planet.c); gl.uniformMatrix3fv(u('u_pFrame'), false, colMajor(f.planet.frame)); gl.uniform1f(u('u_Rg'), Rg);
    gl.uniform1i(u('u_sunN'), suns.length);
    gl.uniform4fv(u('u_sunP[0]'), [0, 1, 2].flatMap((i) => (suns[i] ? [...suns[i].to, suns[i].ang] : [0, 0, 0, 0])));
    gl.uniform2f(u('u_low'), SHADES_LOW[0], SHADES_LOW[1]);
    // (By the dots of the picture shown: the move, the rest and a still from one place have the same shadows.)
    gl.uniform2f(u('u_far'), SHADES_FAR[0] * high.cell * dots, SHADES_FAR[1] * high.cell * dots);
    // (Close by as much steeper as its slopes are drawn: a dot of the heights is wider than the slopes it holds. Far off as high as it is.)
    gl.uniform4f(u('u_land'), high.cell, high.top, f.look.relief * high.tall, f.look.relief * high.tall * 0.4);
    const first = 1, longer = 0.16, reach = Math.sqrt(2 * Rg * high.top * high.tall) / high.cell;
    let paces = 1; for (let d = first; d < reach && paces < 24; paces++) d += Math.max(first, longer * d);
    gl.uniform1i(u('u_paces'), paces); gl.uniform1i(u('u_looks'), 3); gl.uniform3f(u('u_pace'), first, longer, high.tall);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return [w, h, IH];
  }

  /** (D1010) Gives the card a kind's programs that may be wanted soon, beside the kind shown now: nothing waits for them. */
  foresee(kind: SceneKind): void { if (!this.everything) this.scene(kind); }

  /**
   * Whether the shaders are prepared: those every world shares, and the scene's for a kind of world (D1007: the kind
   * asked for last where none is named; the Earth's at first). Asks without waiting where the card can say; else, or
   * with `wait`, waits for the card.
   */
  ready(kind: SceneKind = this.asked, wait = false): boolean {
    this.prepare(kind);
    const s = this.scene(this.asked);
    if (this.linked && s.linked) return true;
    const gl = this.gl;
    const all = [...(this.linked ? [] : Object.values(this.progs)), ...(s.linked ? [] : partsOf(s))];
    if (!wait && this.parallel && !all.every((P) => gl.getProgramParameter(P.p, this.parallel!.COMPLETION_STATUS_KHR))) return false;
    for (const P of all) {
      if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) {
        const log = gl.getShaderInfoLog(P.fs) || gl.getShaderInfoLog(P.vs) || gl.getProgramInfoLog(P.p);
        throw new Error(`The globe's ${P.name} shader: ${log}`);
      }
    }
    this.linked = s.linked = true;
    return true;
  }

  /** (For tests and their logs.) The programs given to the card so far, and whether it has prepared each (null: it cannot say). */
  programs(): Array<{ name: string; done: boolean | null }> {
    const gl = this.gl, all = [...Object.values(this.progs), ...(this.finalSuns ? [this.finalSuns] : []), ...(this.shades ? [this.shades.P] : []), ...[...this.scenes.values()].flatMap((s) => [s.air, s.comp])];
    return all.map((P) => ({ name: P.name, done: this.parallel ? !!gl.getProgramParameter(P.p, this.parallel.COMPLETION_STATUS_KHR) : null }));
  }

  // ---------------------------------------------------------------- pictures
  texture2D(w: number, h: number, internal: number, format: number, type: number, data: ArrayBufferView | null, mips = true, wrapS: number | null = null): WebGLTexture {
    const gl = this.gl, t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS ?? gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (mips) this.mips(t);
    return t;
  }

  private mips(t: WebGLTexture, target: number = this.gl.TEXTURE_2D) {
    const gl = this.gl;
    gl.bindTexture(target, t);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(target);
    if (this.aniso) gl.texParameterf(target, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }

  /**
   * (D1080) The clouds' picture is a picture of layers (the Earth's photograph one layer; an invented planet's weather
   * two, weather-gl.ts): the card reads it as such, whichever it is. A clear one for where there is none.
   */
  private noLayers: WebGLTexture | null = null;
  private blankLayers(): WebGLTexture {
    if (!this.noLayers) {
      const gl = this.gl, t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, 1, 1, 1);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 0, 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
      this.noLayers = t;
    }
    return this.noLayers;
  }

  /** A picture made elsewhere on this card, kept under a name (what was there under it is let go). */
  keep(name: string, t: WebGLTexture) {
    if (this.tex[name] && this.tex[name] !== t) this.gl.deleteTexture(this.tex[name]);
    this.tex[name] = t;
  }
  /** Lets go of a picture no longer needed. */
  drop(name: string): void {
    if (this.tex[name]) { this.gl.deleteTexture(this.tex[name]); delete this.tex[name]; }
  }

  /**
   * A picture sent to the card in slices of rows (P8): the texture is made at once, its rows filled one slice per
   * call of the returned step (the caller spreads the calls over frames), its smaller levels made after the last.
   * `channels`: 'rgb' (sRGB colours), 'r' (one channel, linear: the clouds, the lights) or 'rgba' (a picture with
   * clear parts, kept as its bytes with their colours multiplied by how opaque they are, so that its edges blend
   * cleanly: the map laid over the globe, D445; the shader divides and makes them linear).
   */
  uploadSlices(name: string, img: ImageBitmap, channels: 'rgb' | 'r' | 'rgba', rowsPerSlice = 512, wrap: 'repeat' | 'clamp' = 'repeat'): (() => Promise<boolean>) & { cancel: () => void } {
    const gl = this.gl, w = img.width, h = img.height;
    const t = gl.createTexture()!;
    // (D1080) The clouds' picture: one layer of a picture of layers (the scene reads the clouds as such).
    const layered = name === 'clouds', target = layered ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
    gl.bindTexture(target, t);
    const levels = Math.floor(Math.log2(Math.max(w, h))) + 1, kind = channels === 'rgb' ? gl.SRGB8_ALPHA8 : channels === 'rgba' ? gl.RGBA8 : gl.R8;
    if (layered) gl.texStorage3D(target, levels, kind, w, h, 1); else gl.texStorage2D(target, levels, kind, w, h);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    let y = 0, done = false;
    const step = async () => {
      if (y >= h) return true;
      const rows = Math.min(rowsPerSlice, h - y);
      const slice = await createImageBitmap(img, 0, y, w, rows, { colorSpaceConversion: 'none', premultiplyAlpha: channels === 'rgba' ? 'premultiply' : 'none' });
      // (The picture may have been let go meanwhile: a newer one took its place.)
      if (!gl.isTexture(t)) { slice.close(); return true; }
      gl.bindTexture(target, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      if (layered) gl.texSubImage3D(target, 0, 0, y, 0, w, rows, 1, channels === 'r' ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, slice);
      else gl.texSubImage2D(target, 0, 0, y, w, rows, channels === 'r' ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, slice);
      slice.close();
      y += rows;
      if (y < h) return false;
      this.mips(t, target);
      this.keep(name, t);
      done = true;
      return true;
    };
    // (Stopped part way, as when a newer picture takes its place: the half-sent one is let go.)
    return Object.assign(step, { cancel: () => { if (!done) { y = h; gl.deleteTexture(t); } } });
  }

  /** A small picture at once (ImageBitmap or canvas). `clear`: the colour that lies under the clear dots each of its rows begins with (assets.ts clearStart), before its smaller copies are made. */
  imageTexture(name: string, img: TexImageSource, srgb = true, wrap: 'repeat' | 'clamp' = 'repeat', clear?: { dots: number; under: [number, number, number] }): WebGLTexture {
    const gl = this.gl, t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
    if (clear?.dots) {
      const h = (img as { height: number }).height, d = new Uint8Array(4 * clear.dots * h);
      for (let i = 0; i < d.length; i += 4) d.set(clear.under, i);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, clear.dots, h, gl.RGBA, gl.UNSIGNED_BYTE, d);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.mips(t);
    this.keep(name, t);
    return t;
  }

  /**
   * (D1008) A picture of numbers (w x h, rows from the north, one or four numbers a place), read between its places
   * and all the way round: the ground's heat by place, and by hour and latitude. Made anew under the same name.
   */
  numbers(name: string, w: number, h: number, data: Float32Array, channels: 1 | 4): void {
    const gl = this.gl;
    this.keep(name, channels === 1 ? this.texture2D(w, h, gl.R16F, gl.RED, gl.FLOAT, data, false) : this.texture2D(w, h, gl.RGBA16F, gl.RGBA, gl.FLOAT, data, false));
  }

  /**
   * (D1220) The heights themselves (km, w x h, rows from the north; the sea level's 0 for all that lies under it), read between
   * their places and, for what is far off or wide, from their smaller copies: what the land's shadows are reckoned from. Says how
   * high the highest land is.
   */
  heights(name: string, w: number, h: number, km: Float32Array): number {
    const land = new Float32Array(km.length);
    let top = 0;
    for (let i = 0; i < km.length; i++) { const v = km[i]; if (v > 0) { land[i] = v; if (v > top) top = v; } }
    const gl = this.gl;
    this.keep(name, this.texture2D(w, h, gl.R16F, gl.RED, gl.FLOAT, land));
    // (Read from one of its smaller copies at a time, each as wide as the step: half the work.)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST);
    if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 1);
    return top;
  }

  /** A height map (km, w x h, rows from the north) and an optional water mask → the relief's normals. */
  heightNormals(name: string, w: number, h: number, heightsKm: Float32Array, radiusKm: number, water: WebGLTexture | null = null): void {
    const gl = this.gl;
    const hTex = this.texture2D(w, h, gl.R32F, gl.RED, gl.FLOAT, heightsKm, false);
    gl.bindTexture(gl.TEXTURE_2D, hTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const out = this.texture2D(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, false);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, out, 0);
    gl.viewport(0, 0, w, h);
    const P = this.progs.normals;
    gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, hTex); gl.uniform1i(P.u('u_height'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, water ?? this.blank); gl.uniform1i(P.u('u_water'), 1);
    gl.uniform2f(P.u('u_size'), w, h); gl.uniform1f(P.u('u_radius'), radiusKm); gl.uniform1f(P.u('u_hasWater'), water ? 1 : 0);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb); gl.deleteTexture(hTex);
    this.mips(out);
    this.keep(name, out);
  }

    /**
   * The sky behind everything (D444): its glow (the Milky Way and the stars too faint to stand out) as a picture, its
   * light made linear on the card; and the stars, each a point of light kept on the card, drawn every frame where it
   * is (so that a star stays a sharp point however close the camera looks, and moves smoothly).
   * (D1040) `parts`: the stars come in three runs, one after the other: those every world sees (the faint ones), the
   * real bright stars (the real solar system's worlds see them), invented bright stars (an invented world's sky).
   */
  starField(name: string, glow: ImageBitmap, stars: { w: number; h: number; x: Float32Array; y: Float32Array; light: Uint8Array }, parts: { common: number; real: number; invented: number } | null = null): void {
    const gl = this.gl;
    const w = glow.width, h = glow.height;
    const out = this.texture2D(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, false);
    const glowTex = this.texture2D(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, false);
    gl.bindTexture(gl.TEXTURE_2D, glowTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, glow);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, out, 0);
    gl.viewport(0, 0, w, h);
    // (pack.py: the log2 of the light, 2^-16 to 1, in a byte.)
    const glowP = this.oneOff(`#version 300 es
precision highp float;
uniform sampler2D u_glow; uniform vec2 u_size;
out vec4 o;
float lin(float b) { return exp2(16.0 * b - 16.0); }
void main() { vec3 b = texelFetch(u_glow, ivec2(gl_FragCoord.xy), 0).rgb; o = vec4(lin(b.r), lin(b.g), lin(b.b), 1.0); }`);
    gl.useProgram(glowP.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, glowTex); gl.uniform1i(glowP.u('u_glow'), 0);
    gl.uniform2f(glowP.u('u_size'), w, h);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb); gl.deleteTexture(glowTex); gl.deleteProgram(glowP.p);
    this.mips(out);
    this.keep(name, out);
    // The stars: a direction on the sky's own axes (as the shader reads the star map) and a light each.
    const n = stars.x.length;
    const dir = new Float32Array(n * 3), light = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const ra = (0.5 - stars.x[i] / stars.w) * 2 * Math.PI, dec = (0.5 - stars.y[i] / stars.h) * Math.PI;
      dir[3 * i] = Math.cos(dec) * Math.cos(ra); dir[3 * i + 1] = Math.cos(dec) * Math.sin(ra); dir[3 * i + 2] = Math.sin(dec);
      for (let c = 0; c < 3; c++) light[3 * i + c] = starLight(stars.light[3 * i + c]);
    }
    this.dropStars();
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const bDir = gl.createBuffer()!, bLight = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, bDir); gl.bufferData(gl.ARRAY_BUFFER, dir, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, bLight); gl.bufferData(gl.ARRAY_BUFFER, light, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(this.vao);
    this.stars = { vao, buffers: [bDir, bLight], count: n, texelSr: ((2 * Math.PI) / stars.w) * (Math.PI / stars.h), parts };
  }

  /** (D1186) The sky of a place, for whoever lays one (made when first asked for). */
  get skyField(): SkyField { return (this.sky ??= new SkyField(this.gl, this.aniso)); }

  private dropStars() {
    const s = this.stars;
    if (!s) return;
    this.gl.deleteVertexArray(s.vao);
    s.buffers.forEach((b) => this.gl.deleteBuffer(b));
    this.stars = null;
  }

  /** (Map Studio, D4033) Room on the card for a planet's lights. */
  newTowns(): TownLights { return new TownLights(this.gl); }
  /**
   * (Map Studio, D4033) The lights of an invented planet's towns, drawn where it stands in the stars' picture. Their programs are given
   * to the card the first time a planet has any; it is drawn without them until the card has those (a still waits for them).
   */
  private townPass: TownPass | null = null;
  private townsWait = false;
  private drawTowns(f: Frame, kind: SceneKind, IW: number, IH: number, still: boolean): boolean {
    this.townsWait = false;
    if (!f.towns?.any || !(f.look.lights > 0) || !SCENE_PARTS[kind].includes('TOWNS')) return false;
    const pass = this.townPass ??= new TownPass(this.gl, this.maxPoint);
    if (!pass.ready(this.parallel, still || !this.parallel)) { this.townsWait = !pass.broken; return false; }
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.starsInto(f, IW, IH).fb);
    gl.viewport(0, 0, IW, IH);
    // (A point's square reaches past the picture's edge: under it the land's shadows are kept.)
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, IW, IH);
    f.towns.draw(pass, f, IW, IH);
    gl.disable(gl.SCISSOR_TEST);
    return true;
  }

  /** The picture the stars are drawn into: the scene's size, and (D1220) for a world whose land throws shadows half as much again under it, for those. */
  private starsInto(f: Frame, IW: number, IH: number): Target {
    const h = IH + (f.high ? Math.ceil(IH / 2) : 0);
    if (!this.starLayer || this.starLayer.w !== IW || this.starLayer.h !== h) { this.freeTarget(this.starLayer); this.starLayer = this.target(IW, h); }
    return this.starLayer;
  }
  /** The stars drawn as points of light into a picture of the scene's size, for the scene pass to read (D444). */
  private drawStars(f: Frame, IW: number, IH: number): boolean {
    const st = this.stars, gl = this.gl;
    const pts = f.look.starPoints ?? 1;
    if (!st || !f.textures.u_stars || f.look.starGain <= 0 || pts <= 0) return false;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.starsInto(f, IW, IH).fb);
    gl.viewport(0, 0, IW, IH);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const P = this.progs.stars, u = P.u, c = f.camera;
    gl.useProgram(P.p);
    gl.uniformMatrix3fv(u('u_celestial'), false, colMajor(f.celestial));
    gl.uniform3fv(u('u_right'), c.right); gl.uniform3fv(u('u_up'), c.up); gl.uniform3fv(u('u_fwd'), c.fwd);
    gl.uniform1f(u('u_tanHalf'), Math.tan((c.fov * Math.PI) / 360));
    gl.uniform2f(u('u_res'), IW, IH);
    // (Each star a little round spot, the same size on the screen whatever size the scene is drawn at; never so small
    // that it flickers as it moves.)
    const sigma = Math.max(0.55, 0.7 * (IW / f.width));
    gl.uniform1f(u('u_sigma'), sigma);
    gl.uniform1f(u('u_size'), Math.min(this.maxPoint, Math.ceil(6 * sigma) + 1));
    gl.uniform1f(u('u_texelSr'), st.texelSr);
    // (D1001) In true light, where the frame asks.
    const tr = f.starsTrue;
    gl.uniform4f(u('u_starTrue'), tr?.k ?? 0, tr?.invAt ?? 0, tr?.power ?? 0, tr?.floor ?? 0);
    // (Their light added up, as much of it as shows.)
    // (D1186: the app's own as far as another place's do not show in their stead.)
    const sky = this.sky, k = pts * (1 - (sky?.share ?? 0));
    gl.enable(gl.BLEND); gl.blendColor(k, k, k, k); gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE);
    gl.bindVertexArray(st.vao);
    if (k <= 0) { /* (none of them) */ } else if (st.parts) {
      // (D1040) The faint stars, then the bright ones of this kind of world.
      const own = f.scene !== undefined && f.scene !== 'planetBalls' && sky?.bright !== 'real', from = st.parts.common + (own ? st.parts.real : 0), n = sky?.bright === 'none' ? 0 : own ? st.parts.invented : st.parts.real;
      gl.drawArrays(gl.POINTS, 0, st.parts.common);
      if (n > 0) gl.drawArrays(gl.POINTS, from, n);
    } else gl.drawArrays(gl.POINTS, 0, st.count);
    if (f.bodies?.points.length) this.drawPoints(f, f.bodies.points, st.texelSr);
    sky?.draw(pts, (sr) => gl.uniform1f(u('u_texelSr'), sr));
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vao);
    return true;
  }

  /**
   * (D1135) The bodies too small to be balls, drawn by the stars' own program after them: each as the star is that gives as
   * much light (its light on the star map, `light`, as one texel of that map there would hold it).
   */
  private points: { vao: WebGLVertexArrayObject; buf: WebGLBuffer } | null = null;
  private drawPoints(f: Frame, pts: Bodies['points'], texelSr: number) {
    const gl = this.gl, c = f.celestial, data = new Float32Array(6 * pts.length);
    if (!this.points) {
      const vao = gl.createVertexArray()!, buf = gl.createBuffer()!;
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      this.points = { vao, buf };
    }
    pts.forEach(({ to, light }, i) => {
      const l = Math.hypot(to[0], to[1], to[2]) || 1, a = [0, 3, 6].map((r) => (c[r] * to[0] + c[r + 1] * to[1] + c[r + 2] * to[2]) / l);
      const k = 1 / (texelSr * Math.max(Math.sqrt(Math.max(0, 1 - a[2] * a[2])), 1e-3));
      data.set([a[0], a[1], a[2], light[0] * k, light[1] * k, light[2] * k], 6 * i);
    });
    gl.bindVertexArray(this.points.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.points.buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArrays(gl.POINTS, 0, pts.length);
  }

  /** A small program used once, prepared at once (waits for the card). */
  private oneOff(fs: string, vs: string = FULLSCREEN_VS): Program {
    const gl = this.gl;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`The globe's shader: ${gl.getShaderInfoLog(s)}`);
      return s;
    };
    const p = gl.createProgram()!;
    const v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, v); gl.attachShader(p, f);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`The globe's program: ${gl.getProgramInfoLog(p)}`);
    gl.deleteShader(v); gl.deleteShader(f);
    return { p, vs: v, fs: f, name: 'one-off', u: (n) => gl.getUniformLocation(p, n) };
  }

  // ---------------------------------------------------------------- targets
  private target(w: number, h: number, internal: number = this.gl.RGBA16F): Target {
    const gl = this.gl;
    const tex = this.texture2D(w, h, internal, gl.RGBA, internal === gl.RGBA8 ? gl.UNSIGNED_BYTE : gl.HALF_FLOAT, null, false, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fb, w, h };
  }
  private freeTarget(t: Target | null) { if (t) { this.gl.deleteTexture(t.tex); this.gl.deleteFramebuffer(t.fb); } }

  private airTarget(w: number, h: number) {
    if (this.airFb && this.airFb.w === w && this.airFb.h === h) return this.airFb;
    const gl = this.gl;
    if (this.airFb) { gl.deleteTexture(this.airFb.tex); gl.deleteFramebuffer(this.airFb.fb); }
    const tex = this.layers(w, h, 2, gl.RGBA16F);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, 0);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, tex, 0, 1);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.airFb = { fb, tex, w, h };
    return this.airFb;
  }

  /** A picture of several layers, read texel by texel. */
  private layers(w: number, h: number, n: number, internal: number): WebGLTexture {
    const gl = this.gl, t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, internal, w, h, n);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    return t;
  }

  private sizeTargets(IW: number, IH: number) {
    if (this.hdr && this.hdr.w === IW && this.hdr.h === IH) return;
    this.freeTarget(this.hdr); this.hdr = this.target(IW, IH);
    this.blooms.forEach((b) => this.freeTarget(b));
    this.blooms = [];
    let w = IW, h = IH;
    for (let i = 0; i < 7 && w > 8 && h > 8; i++) { w = Math.ceil(w / 2); h = Math.ceil(h / 2); this.blooms.push(this.target(w, h)); }
    this.spills.forEach((b) => this.freeTarget(b));
    this.spills = [];
    for (let i = 0; i < 8 && this.blooms.length && (w > 2 || h > 2); i++) { w = Math.ceil(w / 2); h = Math.ceil(h / 2); this.spills.push(this.target(w, h)); }
  }

  private setAtmosphere(P: Program, a: Atmosphere) {
    const gl = this.gl, u = P.u;
    gl.uniform1f(u('u_Rg'), a.Rg); gl.uniform1f(u('u_Rt'), a.Rt);
    gl.uniform3fv(u('u_rayleigh'), a.rayleigh); gl.uniform1f(u('u_rayleighH'), a.rayleighH);
    gl.uniform3fv(u('u_mieScat'), a.mieScat); gl.uniform3fv(u('u_mieAbs'), a.mieAbs);
    gl.uniform1f(u('u_mieH'), a.mieH); gl.uniform1f(u('u_mieG'), a.mieG); gl.uniform1f(u('u_mieHigh'), a.mieHigh);
    gl.uniform3fv(u('u_ozone'), a.ozone); gl.uniform1f(u('u_ozoneC'), a.ozoneC); gl.uniform1f(u('u_ozoneW'), a.ozoneW);
    gl.uniform1f(u('u_sunAng'), a.sunAng);
  }

  /**
   * (D1120) The second table once more for each of several suns, as wide as that stands in the world's sky (the same drawing
   * with another width). `given`: how wide each is, rounded as `widthOf` has it.
   */
  private prepareMore(a: Atmosphere, given: number[]) {
    if (!given.length) return;
    // (Where there is no air the widths of its suns count for nothing.)
    const gl = this.gl, key = this.lutKey + (a.on ? JSON.stringify(given) : ''), had = this.kept(this.mores, key);
    if (had) { this.msMore = had; return; }
    this.msMore = this.oldest(this.mores);
    if (!this.msMore) {
      const tex = this.layers(MS_LUT, MS_LUT + 1, 3, gl.RGBA16F);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
      this.msMore = { tex, fb: gl.createFramebuffer()! };
    }
    this.mores.set(key, this.msMore);
    const P = this.progs.ms;
    gl.bindVertexArray(this.vao);
    gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.trans!.tex); gl.uniform1i(P.u('u_transLUT'), 0);
    gl.uniform1f(P.u('u_groundAlbedo'), a.groundAlbedo);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msMore.fb);
    gl.viewport(0, 0, MS_LUT, MS_LUT + 1);
    for (let i = 0; i < Math.min(3, given.length); i++) {
      this.setAtmosphere(P, { ...a, sunAng: given[i] });
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.msMore.tex, 0, i);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /** (D1168) What is kept under a key, moved to the end as the one used last (none: undefined). */
  private kept<T>(all: Map<string, T>, key: string): T | undefined {
    const t = all.get(key);
    if (t) { all.delete(key); all.set(key, t); }
    return t;
  }
  /** ...and the one used longest ago, taken out to be drawn over, once as many are kept as there may be (else null: room for a new one). */
  private oldest<T>(all: Map<string, T>): T | null {
    if (all.size < AIRS_KEPT) return null;
    const [key, t] = all.entries().next().value!;
    all.delete(key);
    return t;
  }
  /**
   * (D1120) How wide a sun counts for the tables where a world has several: in steps of a fiftieth. (Two suns that turn
   * about each other come nearer and go farther all the time: the tables, which hardly change with it, would be made
   * again at every picture while the clock runs.)
   */
  private static widthOf(ang: number): number { return Math.exp(Math.round(Math.log(Math.max(ang, 1e-5)) * 50) / 50); }

  /** The air's two tables (made again only when the air changes, P2; D1168: those of the last few airs are kept; where there is no air its star's width counts for nothing). */
  private prepareAtmosphere(a: Atmosphere) {
    const key = JSON.stringify([a.Rg, a.Rt, a.rayleigh, a.rayleighH, a.mieScat, a.mieAbs, a.mieH, a.mieG, a.mieHigh, a.ozone, a.ozoneC, a.ozoneW, a.groundAlbedo, a.on ? Math.round(a.sunAng * 1e5) : -1]);
    if (key === this.lutKey && this.trans && this.msT) return;
    this.lutKey = key;
    const had = this.kept(this.airs, key);
    if (had) { ({ trans: this.trans, msT: this.msT } = had); return; }
    const gl = this.gl, old = this.oldest(this.airs);
    this.trans = old?.trans ?? this.target(TRANS_LUT_W, TRANS_LUT_H);
    // (D1020: one row more, the sky's light on level ground.)
    this.msT = old?.msT ?? this.target(MS_LUT, MS_LUT + 1);
    this.airs.set(key, { trans: this.trans, msT: this.msT });
    gl.bindVertexArray(this.vao);
    let P = this.progs.trans;
    gl.useProgram(P.p); this.setAtmosphere(P, a);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.trans.fb); gl.viewport(0, 0, TRANS_LUT_W, TRANS_LUT_H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    P = this.progs.ms;
    gl.useProgram(P.p); this.setAtmosphere(P, a);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.trans.tex); gl.uniform1i(P.u('u_transLUT'), 0);
    gl.uniform1f(P.u('u_groundAlbedo'), a.groundAlbedo);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msT.fb); gl.viewport(0, 0, MS_LUT, MS_LUT + 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** Everything the two scene passes share (`slots`: the pictures the kind of world's programs read, D1007; `own`: for a ball's own picture, D1168). */
  private sceneUniforms(P: Program, f: Frame, q: Quality, IW: number, IH: number, slots: Slot[], own = false) {
    const gl = this.gl, u = P.u;
    gl.useProgram(P.p);
    this.setAtmosphere(P, f.atmosphere);
    const texOf: Record<string, WebGLTexture | undefined> = { u_transLUT: this.trans!.tex, u_msLUT: this.msT!.tex, ...f.textures };
    if (this.msMore) texOf.u_msMore = this.msMore.tex;
    // (D1168) What the balls wear. (Not the small pictures while one of them is being drawn: it cannot be read meanwhile.)
    if (slots.includes('u_ballFace')) { texOf.u_ballFace = this.tex.faces; texOf.u_ballPics = own ? undefined : this.ownPics?.tex; }
    ['u_transLUT', 'u_msLUT', ...slots].forEach((name, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      if (LAYERED.has(name)) gl.bindTexture(gl.TEXTURE_2D_ARRAY, texOf[name] ?? this.blankLayers());
      else gl.bindTexture(gl.TEXTURE_2D, texOf[name] ?? this.blank);
      gl.uniform1i(u(name), i);
    });
    const has = (n: Slot) => (f.textures[n] ? 1 : 0);
    gl.uniform1f(u('u_hasDay'), has('u_day')); gl.uniform1f(u('u_hasNight'), has('u_night'));
    gl.uniform1f(u('u_hasClouds'), has('u_clouds')); gl.uniform1f(u('u_hasNrm'), has('u_nrm'));
    gl.uniform1f(u('u_cloudMade'), f.cloudsMade ? 1 : 0);
    // (D1061) The clouds' fine shapes: whole in a sharp picture; in a quick one, drawn on the move, their largest
    // lumps alone and no fine shadows (one reckoning of the strewn points a place where the sharp picture has six:
    // the globe's pace comes first).
    // (D1088) None of them where clouds have height close in and the eye is not yet that close: a still, whose dots are
    // finer than the screen's, began them there, a mesh of round discs that the screen never showed.
    gl.uniform1f(u('u_cloudFine'), (f.cloudsMade || f.cloudsFine) && !this.cloudsFlat(f) ? (q.air > 0 ? 0.5 : 1) : 0);
    // (D1087) How many dots of the drawing make one of the picture shown: where the clouds' height begins goes by those.
    gl.uniform1f(u('u_cloudDots'), IH / f.height);
    gl.uniform1f(u('u_hasOverlay'), has('u_overlay')); gl.uniform1f(u('u_hasMoonTex'), has('u_moonCol'));
    gl.uniform1f(u('u_hasStars'), has('u_stars')); gl.uniform1f(u('u_hasRingTex'), has('u_ringTex'));
    gl.uniform3fv(u('u_airglow'), f.look.airglow);
    const db = f.detail?.box ?? [0, 0, 1, 1];
    gl.uniform1f(u('u_hasDetail'), has('u_detail')); gl.uniform1f(u('u_detNight'), f.detail?.night ? 1 : 0);
    gl.uniform4f(u('u_detBox'), (db[0] * Math.PI) / 180, (db[1] * Math.PI) / 180, (db[2] * Math.PI) / 180, (db[3] * Math.PI) / 180);
    const ob = f.ovDetail?.box ?? [0, 0, 1, 1];
    gl.uniform1f(u('u_hasOvDet'), f.ovDetail ? has('u_ovDetail') : 0);
    gl.uniform4f(u('u_ovBox'), (ob[0] * Math.PI) / 180, (ob[1] * Math.PI) / 180, (ob[2] * Math.PI) / 180, (ob[3] * Math.PI) / 180);
    gl.uniform2f(u('u_res'), IW, IH); gl.uniform2f(u('u_jit'), 0, 0);
    const c = f.camera;
    gl.uniform3fv(u('u_right'), c.right); gl.uniform3fv(u('u_up'), c.up); gl.uniform3fv(u('u_fwd'), c.fwd);
    gl.uniform1f(u('u_tanHalf'), Math.tan((c.fov * Math.PI) / 360));
    gl.uniform1i(u('u_steps'), Math.max(1, Math.min(128, Math.round(q.steps))));
    gl.uniform1i(u('u_stepsMin'), Math.max(1, Math.min(q.steps, Math.round(q.stepsMin))));
    const p = f.planet;
    gl.uniform3fv(u('u_pC'), p.c); gl.uniformMatrix3fv(u('u_pFrame'), false, colMajor(p.frame)); gl.uniform3fv(u('u_pole'), p.pole);
    gl.uniform1i(u('u_kind'), p.kind); gl.uniform1f(u('u_atmo'), f.atmosphere.on ? 1 : 0);
    gl.uniform3fv(u('u_sC'), f.sun.c); gl.uniform3fv(u('u_sP'), f.sun.p); gl.uniform3fv(u('u_sM'), f.sun.m);
    gl.uniform1f(u('u_Rs'), f.sun.R); gl.uniform3fv(u('u_sunE'), f.sun.E); gl.uniform3fv(u('u_sunL'), f.sun.L);
    // (D1001) How bright its face is shown at most, and an invented star's face.
    gl.uniform1f(u('u_sunCap'), f.sun.cap);
    gl.uniform4f(u('u_starHalo'), f.sun.halo[0], f.sun.halo[1], f.sun.halo[2], f.sun.edge);
    gl.uniform2f(u('u_starDrown'), f.sun.drown[0], f.sun.drown[1]);
    const face = f.sun.face;
    gl.uniform4f(u('u_starFace'), face?.limb ?? 0, f.sun.contrast, 0, face ? 1 : 0);
    if (face) {
      gl.uniform3fv(u('u_starLimb'), face.tint); gl.uniform2fv(u('u_starGrain'), face.grain); gl.uniform3fv(u('u_starOff'), face.offset);
      const n = Math.min(6, Math.floor(face.spots.length / 4));
      gl.uniform1i(u('u_starSpotN'), n);
      if (n) gl.uniform4fv(u('u_starSpots[0]'), face.spots.slice(0, 4 * n));
    } else gl.uniform1i(u('u_starSpotN'), 0);
    const m = f.moon;
    gl.uniform1f(u('u_hasMoon'), m ? 1 : 0);
    gl.uniform1f(u('u_solarEcl'), m?.solarEclipse ? 1 : 0); gl.uniform1f(u('u_lunarEcl'), m?.lunarEclipse ? 1 : 0);
    if (m) {
      gl.uniform3fv(u('u_mC'), m.c); gl.uniform3fv(u('u_mP'), m.p); gl.uniform3fv(u('u_pM'), m.pm);
      gl.uniform1f(u('u_Rm'), m.R); gl.uniformMatrix3fv(u('u_mFrame'), false, colMajor(m.frame));
      gl.uniform1f(u('u_moonAlbedo'), m.albedo); gl.uniform1f(u('u_moonRelief'), m.relief);
    }
    const L = f.look;
    const ones: Array<[string, number]> = [
      ['u_relief', L.relief], ['u_glintRough', L.glintRough], ['u_glint', L.glint], ['u_lights', L.lights], ['u_cloudGain', L.cloudGain],
      ['u_cloudH', L.cloudH], ['u_cloudShadow', L.cloudShadow], ['u_albedoGain', L.albedoGain], ['u_saturation', L.saturation],
      ['u_ovOpacity', L.ovOpacity], ['u_starGain', L.starGain], ['u_coronaGain', L.coronaGain], ['u_fill', L.fill],
      ['u_cloudCover', L.cloudCover], ['u_seed', L.seed], ['u_sea', L.sea], ['u_ice', L.ice], ['u_moist', L.moist],
      ['u_bands', L.bands], ['u_glow', L.glow], ['u_eclSky', L.eclSky],
    ];
    for (const [k, v] of ones) gl.uniform1f(u(k), v);
    gl.uniform3fv(u('u_lightTint'), L.lightTint); gl.uniform3fv(u('u_lightHeart'), L.lightHeart ?? L.lightTint); gl.uniform1f(u('u_landSeen'), L.landSeen ?? 0); gl.uniform4fv(u('u_oceanTint'), L.oceanTint); gl.uniform4fv(u('u_landTint'), L.landTint);
    gl.uniform1i(u('u_ovMode'), L.ovMode);
    for (let i = 0; i < 7; i++) gl.uniform3fv(u(`u_c${i}`), L.palette[i] ?? [0.5, 0.5, 0.5]);
    gl.uniform4fv(u('u_ring'), L.ring ? [L.ring.inner, L.ring.outer, L.ring.opacity, L.ring.shadeOnly ? 2 : 1] : [0, 0, 0, 0]);
    gl.uniform3fv(u('u_ringCol'), L.ring?.color ?? [0.8, 0.75, 0.65]); gl.uniform1f(u('u_ringTint'), L.ring?.tint ? 1 : 0);
    gl.uniformMatrix3fv(u('u_celestial'), false, colMajor(f.celestial));
    // (D1008) Hot ground's glow (the `hot` kind's programs alone have these).
    const heat = f.heat;
    if (heat) {
      gl.uniform4f(u('u_heatK'), heat.noonK, heat.thin, heat.starK, heat.turns ? 1 : 0);
      gl.uniform3fv(u('u_heatGain'), heat.gain); gl.uniform4f(u('u_heatRock'), heat.rock[0], heat.rock[1], heat.rock[2], heat.bare); gl.uniform1f(u('u_heatSeen'), heat.seen); gl.uniform1f(u('u_heatPower'), heat.power);
    } else if (slots.includes('u_heat')) { gl.uniform4f(u('u_heatK'), 0, 0, 0, 0); gl.uniform3f(u('u_heatGain'), 0, 0, 0); gl.uniform4f(u('u_heatRock'), 0, 0, 0, 0); gl.uniform1f(u('u_heatSeen'), 0); gl.uniform1f(u('u_heatPower'), 1); }
    if (slots.includes('u_msMore')) this.sunUniforms(P, f);
    if (f.bodies) this.bindBodies(P);
  }

  /** (D1135) The block of the bodies round the world: its buffer on the card, and the programs that know where to find it. */
  private bodies: { buf: WebGLBuffer; data: ArrayBuffer; bound: WeakSet<WebGLProgram> } | null = null;
  private fillBodies(b: Bodies, kind: SceneKind) {
    const gl = this.gl;
    this.bodies ??= { buf: gl.createBuffer()!, data: new ArrayBuffer(BLOCK_BYTES), bound: new WeakSet() };
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.bodies.buf);
    gl.bufferData(gl.UNIFORM_BUFFER, bodiesBlock(b, SCENE_PARTS[kind].includes('FACES'), this.bodies.data), gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.UNIFORM_BUFFER, null);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.bodies.buf);
  }
  private bindBodies(P: Program) {
    const gl = this.gl, at = this.bodies!;
    if (at.bound.has(P.p)) return;
    const i = gl.getUniformBlockIndex(P.p, 'Bodies');
    if (i !== gl.INVALID_INDEX) gl.uniformBlockBinding(P.p, i, 0);
    at.bound.add(P.p);
  }

  /** (D1120) Several suns, the first among them (the kinds with the part SUNS alone have these; the shader says what is what). */
  private sunUniforms(P: Program, f: Frame) {
    const gl = this.gl, u = P.u, p = f.sun.p, far = Math.hypot(p[0], p[1], p[2]) || 1;
    const lights = [{ to: [p[0] / far, p[1] / far, p[2] / far], ang: f.atmosphere.sunAng, E: f.sun.E, share: f.suns?.share ?? 1 }, ...(f.suns?.lights ?? [])], faces: SunFace[] = [f.sun, ...(f.suns?.faces ?? [])];
    gl.uniform1i(u('u_sunN'), Math.min(3, lights.length)); gl.uniform1i(u('u_faceN'), Math.min(5, faces.length));
    const rows = <T>(name: string, n: number, of: readonly T[], v: (x: T) => readonly number[]) => {
      const all = new Float32Array(4 * n);
      of.slice(0, n).forEach((x, i) => all.set(v(x), 4 * i));
      gl.uniform4fv(u(`${name}[0]`), all);
    };
    rows('u_sunP', 3, lights, (l) => [...l.to, l.ang]); rows('u_sunEs', 3, lights, (l) => [...l.E, l.share]);
    const { Rg, Rt } = f.atmosphere;
    gl.uniform4fv(u('u_sunDusk'), [0, 1, 2].map((i) => duskOf(Rg, Rt, lights[i]?.ang ?? 0)).concat(Math.sqrt(Math.max(Rt * Rt - Rg * Rg, 0))));
    rows('u_faceC', 5, faces, (x) => [...x.c, x.R]);
    if (P.name.startsWith('air')) return;
    rows('u_faceL', 5, faces, (x) => [...x.L, x.cap]); rows('u_faceT', 5, faces, (x) => [...(x.face?.tint ?? [1, 1, 1]), x.face?.limb ?? 0]);
    rows('u_faceK', 5, faces, (x) => [...(x.face?.grain ?? [0, 0]), x.contrast, x.edge]);
    rows('u_faceH', 5, faces, (x) => [...x.halo, x.drown[0]]); rows('u_faceO', 5, faces, (x) => [...(x.face?.offset ?? [0, 0, 0]), x.drown[1]]);
    // (Six spots a face at most, of the first three.)
    rows('u_faceSpots', 18, faces.slice(0, 3).flatMap((x) => { const sp = x.face?.spots ?? []; return [0, 4, 8, 12, 16, 20].map((at) => (at + 4 <= sp.length ? sp.slice(at, at + 4) : [0, 0, 0, 0])); }), (x) => x);
  }

  // ---------------------------------------------------------------- what the balls wear (D1168)
  /**
   * The balls' faces: one picture of `WORN_BALLS` layers, each a world's own map made small (sRGB, longitude -180 to 180 across,
   * rows from the north; half a megabyte, sent at once). `last`: the smaller copies are made (once, after several).
   */
  faceLayer(layer: number, w: number, h: number, data: Uint8ClampedArray | Uint8Array, last = true): void {
    const gl = this.gl, T = gl.TEXTURE_2D_ARRAY;
    if (!this.tex.faces) {
      const t = gl.createTexture()!;
      gl.bindTexture(T, t);
      gl.texStorage3D(T, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.SRGB8_ALPHA8, w, h, WORN_BALLS);
      gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.tex.faces = t;
    }
    gl.bindTexture(T, this.tex.faces);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage3D(T, 0, 0, 0, layer, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    if (last) gl.generateMipmap(T);
    gl.bindTexture(T, null);
  }

  /** Whether the card has a kind's programs ready, asked without waiting (they are given to it the first time they are asked for). */
  able(kind: SceneKind): boolean { return this.everything ? this.linked && !!this.scenes.get('all')?.linked : this.twinReady(kind, false) && this.linked; }
  /** Whether the card has refused a kind's programs (D1083's and D1135's: it is drawn without them for good). */
  refused(kind: SceneKind): boolean { return !!this.scenes.get(kind)?.broken; }
  /** (D1169) A picture of one layer of two numbers (the clouds') kept under a name, `w` dots wide, put there again as its own smaller copy `to` dots wide. */
  smallerLayer(name: string, w: number, to: number): void {
    const gl = this.gl, T = gl.TEXTURE_2D_ARRAY, was = this.tex[name], level = Math.round(Math.log2(w / to)), h = to / 2;
    if (!was || level < 1) return;
    const t = gl.createTexture()!, from = gl.createFramebuffer()!, into = gl.createFramebuffer()!;
    gl.bindTexture(T, t);
    gl.texStorage3D(T, Math.floor(Math.log2(to)) + 1, gl.RG8, to, h, 1);
    gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from); gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, was, level, 0);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, into); gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, 0);
    gl.blitFramebuffer(0, 0, to, h, 0, 0, to, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(from); gl.deleteFramebuffer(into);
    this.mips(t, T);
    gl.bindTexture(T, null);
    this.drop(name);
    this.keep(name, t);
  }
  /** The kind that would draw a frame now without waiting for the card: its own, or that without the bodies round it; null: neither is prepared. */
  drawable(f: Parameters<typeof sceneOf>[0]): SceneKind | null {
    const kind = this.everything ? 'all' : sceneOf(f), plain = PLAIN_OF[kind];
    return this.able(kind) ? kind : plain && this.able(plain) ? plain : null;
  }

  /** A world drawn in full by itself, small, for its ball (OwnDraw): the scene alone, its light before the glow and the film, no star of the sky and no sun's face. */
  private ownPicture({ layer, f }: OwnDraw, q: Quality): void {
    const kind = this.drawable(f), gl = this.gl, n = f.width;
    if (!kind) return;
    const scene = this.scene(kind), C = scene.comp, unitA = 2 + scene.slots.length, several = f.suns && scene.final ? f.suns : null;
    this.prepareAtmosphere(several ? { ...f.atmosphere, sunAng: GlobeRenderer.widthOf(f.atmosphere.sunAng) } : f.atmosphere);
    if (several) this.prepareMore(f.atmosphere, [f.atmosphere.sunAng, ...several.lights.map((l) => l.ang)].map(GlobeRenderer.widthOf));
    if (!this.ownPics) {
      const tex = this.layers(OWN_PICTURE, OWN_PICTURE, OWN_PICTURES, gl.RGBA16F), fb: WebGLFramebuffer[] = [];
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
      for (let i = 0; i < OWN_PICTURES; i++) { const b = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, i); fb.push(b); }
      this.ownPics = { tex, fb };
    }
    if (f.bodies) this.fillBodies(f.bodies, kind);
    gl.bindVertexArray(this.vao);
    this.blankAir ??= this.layers(1, 1, 2, gl.RGBA16F);
    this.sceneUniforms(C, f, q, n, n, scene.slots, true);
    this.compUniforms(C, unitA, null, null, 1, 1);
    gl.uniform1f(C.u('u_starGain'), 0); gl.uniform1f(C.u('u_hasStars'), 0); gl.uniform3f(C.u('u_sunL'), 0, 0, 0); gl.uniform4f(C.u('u_starHalo'), 0, 0, 0, 1);
    if (several) gl.uniform1i(C.u('u_faceN'), 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ownPics.fb[layer]);
    gl.viewport(0, 0, n, n);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** What the scene's pass alone has: the air's picture (null: marched for every pixel), its scale, and the stars as points (null: none). */
  private compUniforms(C: Program, unitA: number, air: { tex: WebGLTexture; w: number; h: number } | null, stars: WebGLTexture | null, scale: number, airMode: number, points = false, shaded: readonly number[] | null = null, lit = false) {
    const gl = this.gl, unitP = unitA + 1;
    gl.uniform1i(C.u('u_airMode'), airMode);
    gl.uniform1f(C.u('u_airScale'), scale);
    gl.uniform2f(C.u('u_airSize'), air?.w ?? 1, air?.h ?? 1);
    gl.uniform1f(C.u('u_keyH'), 4.0); gl.uniform1f(C.u('u_keyL'), 0.12); gl.uniform1f(C.u('u_keyMin'), 0.2);
    // (D437) Sixteen pictures at most are read by one program: all a card must allow, and all Direct3D does. The air's
    // two are the layers of one.
    this.blankAir ??= this.layers(1, 1, 2, gl.RGBA16F);
    gl.activeTexture(gl.TEXTURE0 + unitA); gl.bindTexture(gl.TEXTURE_2D_ARRAY, air && !airMode ? air.tex : this.blankAir); gl.uniform1i(C.u('u_air'), unitA);
    gl.activeTexture(gl.TEXTURE0 + unitP); gl.bindTexture(gl.TEXTURE_2D, stars ?? this.blank); gl.uniform1i(C.u('u_starPts'), unitP);
    gl.uniform1f(C.u('u_hasStarPts'), points ? 1 : 0);
    gl.uniform3fv(C.u('u_shades'), shaded ?? [0, 0, 0]);
    gl.uniform1f(C.u('u_towns'), lit ? 1 : 0);
  }

  /** The size the scene is drawn at for a frame and a quality. */
  static sceneSize(f: Pick<Frame, 'width' | 'height'>, q: Pick<Quality, 'scale'>): [number, number] {
    const s = q.scale >= 2 ? Math.floor(q.scale) : Math.max(0.25, Math.min(1, q.scale));
    return [Math.max(8, Math.round(f.width * s)), Math.max(8, Math.round(f.height * s))];
  }

  /**
   * Draws a frame onto the canvas (or into `into`, a framebuffer of the frame's size, for pictures out). Does not wait
   * for the card to have drawn it. (D1007: where its kind of world's programs are not prepared yet it waits for
   * them; the view asks `ready` first and draws nothing meanwhile.) `bands` > 1 splits the scene into strips of rows
   * (for drawing in software without a long stall). (D1168) The worlds its balls wear in full are drawn by themselves first.
   */
  render(f: Frame, q: Quality, bands = 1): void {
    const still = q.scale >= 2 || q.steps > SHARP.steps;
    let kind: SceneKind = this.everything ? 'all' : this.withBodies(sceneOf(f), still);
    this.ready(kind, true);
    // (D1083) Clouds with height are drawn by the kind's twin, once the card has it: asked for when a frame first comes
    // close enough to want it, and waited for only by a still (a picture to keep shows them from the first). (D1087) Asked
    // for from twice as far as it shows, and drawn once its own picture of the clouds is made too; from afar neither is.
    const near = this.cloudsNear(f);
    this.cloudsClose = near || this.cloudsNear(f, 2);
    const twin: SceneKind | undefined = this.cloudsClose ? DEEP_TWIN[kind] : undefined, prepared = !!twin && this.twinReady(twin, near && still);
    this.twinWanted = twin && !prepared ? twin : null;
    if (twin && prepared && near && f.textures.u_cloudsHigh) kind = twin;
    this.drawnBy = kind;
    const scene = this.scene(kind);
    const gl = this.gl;
    const W = f.width, H = f.height;
    const [IW, IH] = GlobeRenderer.sceneSize(f, q);
    const ss = q.scale >= 2 ? Math.floor(q.scale) : 1;
    const several = f.suns && scene.final ? f.suns : null, own = f.own?.length ? f.own : null, query = own ? this.beginTiming() : null;
    for (const o of own ?? []) this.ownPicture(o, q);
    this.prepareAtmosphere(several ? { ...f.atmosphere, sunAng: GlobeRenderer.widthOf(f.atmosphere.sunAng) } : f.atmosphere);
    if (several) this.prepareMore(f.atmosphere, [f.atmosphere.sunAng, ...several.lights.map((l) => l.ang)].map(GlobeRenderer.widthOf));
    this.sizeTargets(IW, IH);
    if (f.bodies) this.fillBodies(f.bodies, kind);
    const timed = own ? query : this.beginTiming();
    // ---- the stars, as points of light, for the scene pass to add where it sees the sky
    const starsDrawn = this.drawStars(f, IW, IH), lit = this.drawTowns(f, kind, IW, IH, still), shaded = this.drawShades(f, kind, IW, IH, still);
    gl.bindVertexArray(this.vao);
    const strips = (w: number, h: number) => {
      if (bands > 1) gl.enable(gl.SCISSOR_TEST);
      for (let i = 0; i < bands; i++) {
        const y0 = Math.floor((h * i) / bands), y1 = Math.floor((h * (i + 1)) / bands);
        if (bands > 1) gl.scissor(0, y0, w, y1 - y0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (bands > 1) gl.flush();
      }
      gl.disable(gl.SCISSOR_TEST);
    };
    // ---- the air, at half size (or full)
    const airMode = q.air === 0 || !f.atmosphere.on ? 1 : 0;
    let air = this.airFb;
    if (!airMode) {
      const s = q.air;
      air = this.airTarget(Math.ceil(IW / s), Math.ceil(IH / s));
      const A = scene.air;
      this.sceneUniforms(A, f, q, IW, IH, scene.slots);
      gl.uniform1f(A.u('u_airScale'), s);
      gl.bindFramebuffer(gl.FRAMEBUFFER, air.fb);
      gl.viewport(0, 0, air.w, air.h);
      strips(air.w, air.h);
    }
    // ---- the scene
    const C = scene.comp;
    this.sceneUniforms(C, f, q, IW, IH, scene.slots);
    const unitA = 2 + scene.slots.length, unitP = unitA + 1;
    this.compUniforms(C, unitA, air, starsDrawn || shaded || lit ? this.starLayer!.tex : null, q.air || 1, airMode, starsDrawn, shaded, lit);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.hdr!.fb);
    gl.viewport(0, 0, IW, IH);
    strips(IW, IH);
    // (The air's and the stars' pictures are unbound, so that the next frame's passes do not read what they write.)
    gl.activeTexture(gl.TEXTURE0 + unitA); gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    gl.activeTexture(gl.TEXTURE0 + unitP); gl.bindTexture(gl.TEXTURE_2D, null);
    // ---- glow: down the chain, then back up adding each level
    const D = this.progs.down;
    gl.useProgram(D.p);
    let src: Target = this.hdr!;
    for (const b of this.blooms) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.viewport(0, 0, b.w, b.h);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform1i(D.u('u_src'), 0); gl.uniform2f(D.u('u_texel'), 1 / src.w, 1 / src.h);
      gl.uniform1f(D.u('u_clampMax'), src === this.hdr ? f.bloomClamp : 65000);
      // (D1001) The eye's meter beside it: the brightest lit thing, kept down to the smallest picture.
      gl.uniform1i(D.u('u_meter'), !f.meter ? 0 : src === this.hdr ? 1 : 2);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      src = b;
    }
    this.meterDrawn = false;
    if (f.meter && this.blooms.length) {
      const last = this.blooms[this.blooms.length - 1], M = this.progs.meter;
      if (!this.meterT || this.meterT.w !== last.w || this.meterT.h !== last.h) { this.freeTarget(this.meterT); this.meterT = this.target(last.w, last.h, gl.RGBA8); }
      gl.useProgram(M.p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.meterT.fb); gl.viewport(0, 0, last.w, last.h);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, last.tex); gl.uniform1i(M.u('u_src'), 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.meterDrawn = true;
      this.meterOf = { w: last.w, h: last.h, stars: [...(f.meterStar ? [f.meterStar] : []), ...(several?.meter ?? [])], stops: f.light.stops };
    }
    const U = this.progs.up;
    // (D1006) A large star's spill: the chain carried on from its last copy down to two dots across (some dozens of
    // dots drawn; nothing without such a star), and its copies weighted by their size in dots. (By dots, not by
    // their place in the chain: a copy of so many dots across spreads light over the same share of the picture
    // whatever the picture's own size, so the spill is the same on a screen of two dots a point, in a still at four
    // samples a dot and in a frame drawn smaller while the camera moves: kit/planet-views.mjs with SIZES=1.)
    const sp = f.spill, chain = sp && this.blooms.length ? [...this.blooms, ...this.spills.filter((b) => b.w > sp.veil || sp.wide > 0)] : this.blooms;
    if (chain.length > this.blooms.length) {
      gl.useProgram(D.p);
      gl.uniform1f(D.u('u_clampMax'), 65000); gl.uniform1i(D.u('u_meter'), 0);
      for (let i = this.blooms.length; i < chain.length; i++) {
        const from = chain[i - 1], b = chain[i];
        gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.viewport(0, 0, b.w, b.h);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, from.tex);
        gl.uniform1i(D.u('u_src'), 0); gl.uniform2f(D.u('u_texel'), 1 / from.w, 1 / from.h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    }
    gl.useProgram(U.p);
    gl.enable(gl.BLEND);
    for (let i = chain.length - 1; i > 0; i--) {
      const from = chain[i], to = chain[i - 1], extra = i >= this.blooms.length;
      // (How much this copy, with all the smaller ones in it, counts against the one before.)
      const g = !sp || from.w > sp.below ? 1 : from.w > sp.veil ? sp.fall : to.w > sp.veil ? sp.wide : 1;
      if (g === 1) gl.blendFunc(gl.ONE, gl.ONE); else { gl.blendColor(g, g, g, g); gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb); gl.viewport(0, 0, to.w, to.h);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, from.tex);
      // (The carried-on copies: over the whole of the smaller one, whatever the rounding of its size.)
      gl.uniform1i(U.u('u_src'), 0); gl.uniform1f(U.u('u_radius'), 1.0);
      if (extra) gl.uniform2f(U.u('u_texel'), 2 / to.w, 2 / to.h); else gl.uniform2f(U.u('u_texel'), 1 / from.w, 1 / from.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);
    // ---- exposure, film curve, to the screen's size
    const F = several && (several.glares.length || f.glare?.soft) ? scene.final! : this.progs.final;
    gl.useProgram(F.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.hdr!.tex); gl.uniform1i(F.u('u_hdr'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.blooms[0]?.tex ?? this.blank); gl.uniform1i(F.u('u_bloom'), 1);
    gl.uniform2f(F.u('u_outRes'), W, H); gl.uniform1f(F.u('u_ss'), ss);
    gl.uniform1f(F.u('u_exposure'), f.exposure); gl.uniform1f(F.u('u_bloomK'), f.bloom * f.glowKept);
    gl.uniform1f(F.u('u_vignette'), f.vignette); gl.uniform1f(F.u('u_grain'), f.grain);
    gl.uniform4f(F.u('u_film'), (f.film.k * Math.PI) / FILM_EXPOSURE, f.film.toe, f.film.n, f.film.sat);
    gl.uniform3fv(F.u('u_sunScreen'), f.sunScreen); gl.uniform1f(F.u('u_spikes'), f.spikes);
    // (D1001) The star's glare (the picture's pixels: a still's four samples a pixel share one).
    const g = f.glare;
    gl.uniform3fv(F.u('u_glareE'), g?.E ?? [0, 0, 0]);
    if (g) { gl.uniform2f(F.u('u_glareAt'), g.at[0], g.at[1]); gl.uniform2f(F.u('u_glareK'), g.rad, g.disc2); }
    // (D1120) ...and the further suns'.
    if (several && F !== this.progs.final) {
      const more = several.glares.slice(0, 4);
      if (!g) gl.uniform2f(F.u('u_glareK'), more[0].rad, 0);
      gl.uniform1fv(F.u('u_glareS[0]'), [0, 1, 2, 3].map((i) => more[i]?.soft ?? 0).concat(g?.soft ?? 0));
      gl.uniform1i(F.u('u_glareN'), more.length);
      if (more.length) { gl.uniform3fv(F.u('u_glareP[0]'), more.flatMap((m) => [m.at[0], m.at[1], m.disc2])); gl.uniform3fv(F.u('u_glareL[0]'), more.flatMap((m) => m.E)); }
    }
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.endTiming(timed);
    // (D1220) The program of the land's shadows is given to the card after a world's first picture, not with the opening's: it is there before a star is first seen low.
    if (f.high) this.shades ??= { P: this.program('shades', SHADES_FS) };
  }

  /**
   * (D1014) A plain grey ball on the canvas where a frame's world stands, lit from the same side (`hidden`: too far out to
   * be seen, the sky alone): what is seen of a world shown for the first time while the card prepares its drawing. False
   * where the programs every world shares are not prepared yet: nothing was drawn, then or before.
   */
  ball(f: Frame, hidden = false): boolean {
    if (!this.linked) return false;
    const gl = this.gl, u = this.progs.ball.u, c = f.camera, o = f.planet.c, to = f.sun.c.map((v, i) => v - o[i]), far = Math.hypot(to[0], to[1], to[2]) || 1;
    if (this.canvas.width !== f.width || this.canvas.height !== f.height) { this.canvas.width = f.width; this.canvas.height = f.height; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, f.width, f.height);
    gl.useProgram(this.progs.ball.p);
    gl.bindVertexArray(this.vao);
    gl.uniform2f(u('u_res'), f.width, f.height); gl.uniform1f(u('u_tanHalf'), Math.tan((c.fov * Math.PI) / 360));
    gl.uniform3fv(u('u_right'), c.right); gl.uniform3fv(u('u_up'), c.up); gl.uniform3fv(u('u_fwd'), c.fwd);
    gl.uniform3fv(u('u_centre'), o); gl.uniform1f(u('u_radius'), hidden ? 0 : f.atmosphere.Rg);
    gl.uniform3f(u('u_light'), to[0] / far, to[1] / far, to[2] / far);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }

  // ---------------------------------------------------------------- the eye's meter (D1001)
  private meterSays(px: Uint8Array, n: number, of: GlobeRenderer['meterOf']): { peak: number; mid: number } {
    const light = (v: number) => Math.pow(2, (v / 255) * 64 - 40), known = n === of.w * of.h, bins = new Uint16Array(256);
    let top = 0, near = 0, at = 0;
    for (let i = 0; i < n; i++) {
      const v = px[4 * i] + px[4 * i + 1] / 255;
      bins[px[4 * i]]++;
      // (D1024) A star's face and the stretch about it (a dot of this small picture more: each is the brightest of its patch). (D1120: any star's.)
      if (known && of.stars.some((s) => Math.hypot((i % of.w) + 0.5 - s.x * of.w, Math.floor(i / of.w) + 0.5 - s.y * of.h) < s.r * of.w + 1.2)) near = Math.max(near, v);
      else top = Math.max(top, v);
    }
    // (D1254) The middle of its patches: as many are brighter as darker (to a quarter of a stop).
    for (let k = bins[0]; k * 2 < n && at < 255;) k += bins[++at];
    const mid = light(at + 0.5);
    if (!of.stars.length) return { peak: light(top), mid };
    const open = Math.pow(2, of.stops);
    return { peak: besideStar(light(top) / open, light(near) / open) * open, mid };
  }
  /**
   * The brightest lit thing in the frame just drawn (`peak`, the picture's numbers; a frame made with `meter`) and how bright
   * the middle of it is (`mid`), read at once: waits for the card, so for stills and films only. Null where the frame kept no meter.
   */
  meterNow(): { peak: number; mid: number } | null {
    const t = this.meterT, gl = this.gl;
    if (!t || !this.meterDrawn) return null;
    const px = new Uint8Array(t.w * t.h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.readPixels(0, 0, t.w, t.h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return this.meterSays(px, t.w * t.h, this.meterOf);
  }
  /**
   * The same without waiting: asks the card for the meter of the frame just drawn (`tag`: what the caller wants back
   * with it); `meterPoll` gives it once it has come, some frames later. One reading is under way at a time.
   */
  meterBegin(tag: number): boolean {
    const t = this.meterT, gl = this.gl;
    if (!t || !this.meterDrawn || this.meterRead) return false;
    const buf = gl.createBuffer()!, n = t.w * t.h;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, n * 4, gl.STREAM_READ);
    gl.readPixels(0, 0, t.w, t.h, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) { gl.deleteBuffer(buf); return false; }
    gl.flush();
    this.meterRead = { buf, sync, n, tag, of: this.meterOf };
    return true;
  }
  /** Whether a reading is on its way back. */
  get meterPending(): boolean { return !!this.meterRead; }
  meterPoll(): { peak: number; mid: number; tag: number } | null {
    const m = this.meterRead, gl = this.gl;
    if (!m) return null;
    const st = gl.clientWaitSync(m.sync, 0, 0);
    if (st === gl.TIMEOUT_EXPIRED) return null;
    this.meterRead = null;
    gl.deleteSync(m.sync);
    let out: { peak: number; mid: number; tag: number } | null = null;
    if (st !== gl.WAIT_FAILED) {
      const px = new Uint8Array(m.n * 4);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, m.buf);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      out = { ...this.meterSays(px, m.n, m.of), tag: m.tag };
    }
    gl.deleteBuffer(m.buf);
    return out;
  }

  // ---------------------------------------------------------------- the card's clock (P12)
  private beginTiming(): WebGLQuery | null {
    this.collectTimings();
    if (!this.timer || this.queries.length > 4) return null;
    const q = this.gl.createQuery()!;
    this.gl.beginQuery(this.timer.TIME_ELAPSED_EXT, q);
    return q;
  }
  private endTiming(q: WebGLQuery | null) {
    if (!q || !this.timer) return;
    this.gl.endQuery(this.timer.TIME_ELAPSED_EXT);
    this.queries.push({ q, at: performance.now() });
  }
  /** Takes in the card's times that have come back. */
  pollTimings(): void { this.collectTimings(); }
  private collectTimings() {
    if (!this.timer) return;
    const gl = this.gl;
    const disjoint = gl.getParameter(this.timer.GPU_DISJOINT_EXT);
    while (this.queries.length && gl.getQueryParameter(this.queries[0].q, gl.QUERY_RESULT_AVAILABLE)) {
      const { q } = this.queries.shift()!;
      if (!disjoint) this.gpuMs = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(q);
    }
  }

  /** (D1191) Where a processor draws: the pictures it was given and has not done yet, each with when it was given. */
  private given: Array<{ mark: WebGLSync; at: number }> = [];
  /** Marks the picture just given to it. (Not pushed on to it at once: it goes at the end of the page's own work, which is drawn by the same processor.) */
  mark(): void {
    const mark = this.software ? this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    if (mark) this.given.push({ mark, at: performance.now() });
  }
  /** Whether it still has two of them to do. (On a card never. One that is not heard of again is waited for no longer than four seconds.) */
  behind(): boolean {
    const gl = this.gl;
    while (this.given.length && (gl.getSyncParameter(this.given[0].mark, gl.SYNC_STATUS) === gl.SIGNALED || performance.now() - this.given[0].at > 4000)) gl.deleteSync(this.given.shift()!.mark);
    return this.given.length > 1;
  }

  /** Waits until the card has done all it was given (for measuring only: a read waits, `finish` does not). */
  sync(): void { const px = new Uint8Array(4); this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, px); }

  /** Lets go of everything on the card. */
  dispose(): void {
    const gl = this.gl;
    for (const t of Object.values(this.tex)) gl.deleteTexture(t);
    for (const P of [...Object.values(this.progs), ...(this.finalSuns ? [this.finalSuns] : []), ...(this.shades ? [this.shades.P] : []), ...[...this.scenes.values()].flatMap((s) => [s.air, s.comp])]) { gl.deleteProgram(P.p); gl.deleteShader(P.vs); gl.deleteShader(P.fs); }
    [...[...this.airs.values()].flatMap((a) => [a.trans, a.msT]), this.hdr, this.starLayer, this.meterT, ...this.blooms, ...this.spills].forEach((t) => this.freeTarget(t));
    if (this.meterRead) { gl.deleteSync(this.meterRead.sync); gl.deleteBuffer(this.meterRead.buf); this.meterRead = null; }
    this.dropStars(); this.sky?.dispose(); this.townPass?.dispose();
    for (const { mark } of this.given.splice(0)) gl.deleteSync(mark);
    if (this.points) { gl.deleteVertexArray(this.points.vao); gl.deleteBuffer(this.points.buf); }
    if (this.bodies) gl.deleteBuffer(this.bodies.buf);
    if (this.airFb) { gl.deleteTexture(this.airFb.tex); gl.deleteFramebuffer(this.airFb.fb); }
    for (const m of this.mores.values()) { gl.deleteTexture(m.tex); gl.deleteFramebuffer(m.fb); }
    if (this.ownPics) { gl.deleteTexture(this.ownPics.tex); this.ownPics.fb.forEach((b) => gl.deleteFramebuffer(b)); }
    gl.deleteTexture(this.blankAir);
    gl.deleteTexture(this.blank); gl.deleteTexture(this.noLayers);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

/** A row-major 3 x 3 matrix in the column-major order WebGL takes. */
export function colMajor(m: Mat3): Float32Array {
  return new Float32Array([m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]);
}
