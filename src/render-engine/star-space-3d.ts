// (D6013) "Deep space" in 3D: the flat map's own picture of the dust, standing in space as a thin wavy layer.
// star-space.ts makes the dust and its light for a square of ground exactly as it does for the flat map; here those
// are put together into what the flat map shows at each place (the ground's pictures), kept for one to three squares
// of ground (fine round the place in the middle of the picture, coarser further out, no more than is seen), and every
// line of sight of the picture is followed through the layer over them. Lens, film, the stars' images and the four layers handed to
// the 2D canvas are the flat map's own (star-space.ts), so an export's layers stack in 3D as they do flat.
//
// What is kept, and what remakes it:
//   the ground's pictures   remade when what is seen leaves them, when the picture comes much nearer or goes much
//                           further (at rest: by a quarter), or when the dust, its light, a star or a region change;
//   the layer's waves       one small picture of the whole ground, remade when the ground kept grows or shrinks, or the
//                           dust changes (thick dust stands higher).
// Turning and tilting the camera cost only the following of the lines, the stars and the lens.
// Design and trial: docs/research/star-maps/looks/BUILD.md part 4, trial/deep2.py. The sums: star-look/space-3d-math.ts.
import type { Look } from '../star-look/look.ts';
import { latticeAt, pcg, generationWeight, hexLinear } from '../star-look/space-math.ts';
import { levelsWanted, levelDoes, levelHolds, levelServes, seenOf, waveAt, endScale, starBlend, END_MOST, NEAR_FADE, SKY_LENS, STAR_DUST_MOST, type DeepCam, type GroundLevel } from '../star-look/space-3d-math.ts';
import type { StarSpace, SpaceFrame, SpaceStar, SpaceRegion, Card } from './star-space.ts';
import { dustKeyOf, lightKeyOf, kappaOf, spaceMeter } from './star-space.ts';
import * as SH from './star-space-shaders.ts';
import * as S3 from './star-space-3d-shaders.ts';

/** The camera of the picture, the map's size, and how far the camera is tilted from straight above (degrees). */
export type SpaceDeep = DeepCam & { radius: number };

/** The settings the ground's pictures are put together from, beyond those of the dust and its light. */
const GROUND_KEYS = ['dust.opacity', 'dust.redden', 'light.blue', 'dust.thin', 'dust.thick', 'dust.glowColour', 'dust.glow', 'mix.dustTint', 'light.tint', 'light.depth', 'light.albedo', 'light.most', 'light.redden', 'rift.dark', 'light.relief', 'dust.relief', 'nebula.glow', 'nebula.lit', 'dust.side', 'dust.sideMore', 'mix.dust', 'mix.light', 'mix.nebulae'];

const SLOTS = ['fine', 'mid', 'outer'] as const;
/** The picture of the layer's waves: so many points a side. */
const WAVE_POINTS = 1024;
interface KeptLevel { level: GroundLevel; key: string; /** The design's points to a light-year the generations of clouds were weighed for. */ perLy: number; gens: Array<{ size: number; made: number }> }

/** The cloud size the layer's waves, relief and steps are in proportion to (the plan's map has clouds of 24 light-years). */
const sizeOf = (look: Look): number => Math.max(1, look.num('dust.size')) / 24;
/** Further from the map's plane than this the layer never is (light-years). */
const topOf = (look: Look): number => 7.5 * Math.abs(look.num('deep3d.wave')) * sizeOf(look) + 1.5 * Math.abs(look.num('deep3d.relief')) * sizeOf(look) + 6 * Math.max(0.02, look.num('deep3d.thick')) + 0.05;
export const tiltOf3 = (cam: DeepCam): number => (Math.acos(Math.max(-1, Math.min(1, cam.toward[2]))) * 180) / Math.PI;

/** The map as it would lie on the picture seen from straight above by this camera (light-years to points, as `SpaceFrame.map`). */
export function flatOf(cam: DeepCam): SpaceFrame['map'] {
  const a = cam.scale * cam.right[0], c = cam.scale * cam.right[1], b = cam.scale * cam.right[1], d = -cam.scale * cam.right[0];
  return [a, b, c, d, cam.cx - a * cam.target[0] - c * cam.target[1], cam.cy - b * cam.target[0] - d * cam.target[1]];
}

export class Ground3D {
  private kept: Partial<Record<typeof SLOTS[number], KeptLevel>> = {};
  /** The levels of the frame in hand, the finest first. */
  private now: Array<{ slot: typeof SLOTS[number]; k: KeptLevel }> = [];
  private wave: { key: string; cover: number; n: number } | null = null;
  /** The design's points to a light-year at the place in the middle of the picture: what the generations of clouds go by, as on the flat map. */
  private perLy = 1;

  forget(): void { this.kept = {}; this.now = []; this.wave = null; }

  /**
   * The ground's pictures and the layer's waves for this view, made where those in hand will not do. `bits`: a view at
   * rest makes one square to a frame, the finest first, and is drawn with the coarser ones the moving view left until
   * their turn comes; whether any is left so is given back.
   */
  prepare(host: StarSpace, card: Card, frame: SpaceFrame, look: Look, stars: SpaceStar[], regions: SpaceRegion[], W: number, H: number, moving: boolean, tried: boolean, bits: boolean, starKey: number, regionKey: number, /** (D6016) A picture that leaves the screen: every square made for exactly this view, so that the picture depends on nothing drawn before it. */ exact = false): boolean {
    const gl = card.gl, cam = frame.deep!, k = W / frame.w;
    const tilt = tiltOf3(cam), grow = endScale(tilt), end = Math.max(1, look.num('deep3d.endTo')) * cam.radius * 1.02, S = sizeOf(look), L = 50 * S, seed = Math.round(look.num('dust.seed'));
    const sideOn = look.num('dust.sideMore') > 0;
    const key = `${dustKeyOf(look, starKey, regionKey)}|${lightKeyOf(look, starKey)}|${GROUND_KEYS.map((q) => look.get(q)).join('|')}|${sideOn ? `${flatOf(cam).map((v) => v.toFixed(2))}|${frame.middle}|${frame.half}` : ''}`;
    const need = end * grow, n = Math.max(64, Math.min(card.most, 2304, Math.round(1.0625 * Math.max(W, 1.75 * H))));
    // Where the picture meets the dust, and how near that is (the relief's usual height is a third of its most).
    const waveAmt = look.num('deep3d.wave') * S, usual = look.num('deep3d.relief') * S * 0.5;
    const seen = seenOf(cam, frame.w, frame.h, (x, y) => waveAt(x, y, L, seed) * waveAmt + usual, topOf(look), need);
    const perLy = this.perLy = (cam.scale * seen.near) / frame.unit;
    // The whole ground: what is kept does while it reaches far enough (at rest: no further than needed, or it is coarser than it need be).
    const outer = this.kept.outer, holds = !!outer && outer.level.whole && outer.key === key && outer.level.size / 2 >= need * 0.999 && (moving || outer.level.size / 2 <= need * 1.001);
    const cover = holds ? outer!.level.size / 2 : moving && grow > 1 ? end * END_MOST : need;
    // The layer's waves over all the ground there may be dust on.
    // (Before the squares: it is made with the same pictures of dust as they are, and theirs are to stay in hand. While a value is tried by hand half its size does.)
    const wkey = `${cover}|${L}|${dustKeyOf(look, starKey, regionKey)}`;
    if (this.wave?.key !== wkey || (this.wave.n < WAVE_POINTS && !moving)) {
      const N = tried ? WAVE_POINTS / 2 : WAVE_POINTS, ppl = N / (2 * cover);
      // (No smaller generations: made as if seen from very far. Smoothed over 1.6 light-years on the plan's map: a slope no steeper than the waves'.)
      const base = { x: -cover, y: -cover, w: 2 * cover, h: 2 * cover, ppl, cols: N, rows: N, key: '', lightKey: '', gens: [] };
      gl.disable(gl.BLEND);
      host.makeDust(card, look, regions, stars, base, (1.6 * S * ppl) / 5, 1e-6);
      host.dust = null;
      const t = card.target('g3wave', N, N);
      card.into(t);
      const u = card.use(card.program('wave3', SH.VS_FULL, S3.FS_WAVE));
      const I = new Uint32Array(4), F = new Float32Array(4);
      [[-cover / L + 2.2, -cover / L - 6.1], [(-cover / L) * (50 / 30) - 3.0, (-cover / L) * (50 / 30) + 8.0]].forEach(([x, y], q) => { const at = latticeAt(x, y); I.set(at.cell, q * 2); F.set(at.part, q * 2); });
      gl.uniform2uiv(u('uI'), I); gl.uniform2fv(u('uF'), F); gl.uniform1uiv(u('uSeed'), new Uint32Array([pcg(seed * 8 + 131), pcg(seed * 8 + 132)]));
      gl.uniform2f(u('uStep'), (2 * cover) / N / L, (2 * cover) / N / L);
      card.bind(0, card.target('dust', N, N).tex[0]); gl.uniform1i(u('uDust'), 0);
      gl.disable(gl.BLEND);
      card.full();
      this.wave = { key: wkey, cover, n: N };
    }
    // (While the view moves, more ground than is seen: the next frames will want it.)
    const wanted = levelsWanted({ x: seen.x, y: seen.y, ppl: 0.85 * cam.scale * seen.near * k, n, cover, reach: seen.reach * (moving ? 1.35 : 1) });
    // (The generations of clouds are weighed for a zoom: a picture made for quite another zoom will not do.)
    const zoomDoes = (kl: KeptLevel, moves: boolean): boolean => { const r = perLy / kl.perLy; return exact ? Math.abs(r - 1) < 1e-9 : moves ? r > 0.42 && r < 2.2 : r > 0.62 && r < 1.6; };
    const same = (a: GroundLevel, b: GroundLevel): boolean => a.whole === b.whole && a.n === b.n && Math.abs(a.x - b.x) < 1e-9 * a.size && Math.abs(a.y - b.y) < 1e-9 * a.size && Math.abs(a.size / b.size - 1) < 1e-9;
    const last = wanted.length - 1, slotOf = (i: number): typeof SLOTS[number] => (i === last && (last > 0 || wanted[i].whole) ? 'outer' : i === 0 ? 'fine' : 'mid');
    this.now = [];
    let made = 0, left = false;
    wanted.forEach((want, i) => {
      const slot = slotOf(i);
      let kl = this.kept[slot];
      if (!(kl && kl.key === key && zoomDoes(kl, moving) && (exact ? same(kl.level, want) : levelDoes(kl.level, want, moving)) && (i < last || levelHolds(kl.level, seen.x, seen.y, seen.reach)))) {
        // (One square to a frame: the one between is left out until its turn comes, and the outer one in hand holds its place.)
        const wait = bits && !moving && made > 0;
        if (wait && i < last) { left = true; return; }
        if (wait && kl && kl.key === key && zoomDoes(kl, true) && levelServes(kl.level, want, seen.x, seen.y, seen.reach)) { left = true; this.now.push({ slot, k: kl }); return; }
        kl = this.kept[slot] = this.make(host, card, frame, look, stars, regions, want, slot, key, perLy, starKey, regionKey);
        made++;
      }
      this.now.push({ slot, k: kl });
    });
    spaceMeter.squares = this.now.length; spaceMeter.squaresMade = made;
    // (At rest the ground is done: what it was made from is large, and only a value being tried would use it again.)
    if (!moving && !left) { host.dust = null; card.free('dustRaw', 'dustTmp', 'dust', 'dustGens', 'dustTint', 'light'); }
    spaceMeter.generations = 1 + Math.max(0, ...this.now.map(({ k: kl }) => kl.gens.filter((g) => generationWeight(g.size * perLy, Math.max(1, look.num('dust.againFrom')), look.num('dust.againTo')) > 0).length));
    return left;
  }

  /** One square of ground: its dust and light made as the flat map's are, and put together into what the flat map shows there. */
  private make(host: StarSpace, card: Card, frame: SpaceFrame, look: Look, stars: SpaceStar[], regions: SpaceRegion[], level: GroundLevel, slot: string, key: string, perLy: number, starKey: number, regionKey: number): KeptLevel {
    const gl = card.gl, n = level.n, cam = frame.deep!;
    gl.disable(gl.BLEND);
    // (While a value is tried the dust and the light made last are still in hand: one that touches only the light, or only how the two are put together, remakes no more than that.)
    const dustKey = `3d|${level.x}|${level.y}|${level.size}|${n}|${perLy}|${dustKeyOf(look, starKey, regionKey)}`, lightKey = lightKeyOf(look, starKey);
    let d = host.dust;
    if (d?.key !== dustKey) {
      d = host.dust = { x: level.x, y: level.y, w: level.size, h: level.size, ppl: level.ppl, cols: n, rows: n, key: dustKey, lightKey: '', gens: [] };
      host.makeDust(card, look, regions, stars, d, level.ppl / perLy, perLy);
      spaceMeter.dustMade = true;
    }
    if (d.lightKey !== lightKey) { host.makeLight(card, look, stars, d); d.lightKey = lightKey; spaceMeter.lightMade = true; }
    gl.disable(gl.BLEND);
    const g = card.target(`g3${slot}`, n, n, 2, 'all');
    card.into(g);
    const u = card.use(d.tint ? card.program('ground3Tint', SH.VS_FULL, SH.tinted(S3.FS_GROUND)) : card.program('ground3', SH.VS_FULL, S3.FS_GROUND));
    host.composeDust(card, u, look, d, level.ppl / perLy);
    // "Stronger towards that side" is measured across the picture: the picture this camera has from straight above.
    const m = flatOf(cam), side = (look.num('dust.side') * Math.PI) / 180;
    const sx = m[0] * Math.cos(side) + m[2] * Math.sin(side), sy = m[1] * Math.cos(side) + m[3] * Math.sin(side), sl = Math.hypot(sx, sy) || 1;
    gl.uniform3f(u('uMx'), m[0], m[2], m[4]); gl.uniform3f(u('uMy'), m[1], m[3], m[5]);
    gl.uniform2f(u('uSide'), sx / sl, sy / sl); gl.uniform1f(u('uSideDust'), look.num('dust.sideMore'));
    gl.uniform2f(u('uMiddle'), frame.middle[0], frame.middle[1]); gl.uniform2f(u('uHalf'), Math.max(1, frame.half[0]), Math.max(1, frame.half[1]));
    card.full();
    for (const t of g.tex) { card.bind(0, t); gl.generateMipmap(gl.TEXTURE_2D); }
    if (d.gens.length) {
      const gg = card.target(`g3g${slot}`, n, n, 1, 'all');
      card.into(gg);
      const uc = card.use(card.program('copy3', SH.VS_FULL, S3.FS_COPY));
      card.bind(0, card.target('dustGens', n, n).tex[0]); gl.uniform1i(uc('uSrc'), 0);
      card.full();
      card.bind(0, gg.tex[0]); gl.generateMipmap(gl.TEXTURE_2D);
    }
    return { level, key, perLy, gens: d.gens };
  }

  /** The layer and the ground's pictures handed to a program that follows lines through them (its pictures from unit `first` on). */
  layer(card: Card, u: (name: string) => WebGLUniformLocation | null, frame: SpaceFrame, look: Look, first: number, unit: number): void {
    const gl = card.gl, cam = frame.deep!, perLy = this.perLy, S = sizeOf(look);
    const wave = card.targets.get('g3wave')!, cover = this.wave?.cover ?? 1;
    card.bind(first, wave.tex[0]); gl.uniform1i(u('uWave'), first);
    gl.uniform4f(u('uWaveRect'), -cover, -cover, 2 * cover, 2 * cover);
    const rect = new Float32Array(12), ppl = new Float32Array(3), made = new Float32Array(12), nowW = new Float32Array(12), on = new Float32Array(3);
    const again = Math.max(0, Math.min(1, look.num('dust.again'))), lo = Math.max(1, look.num('dust.againFrom')), hi = Math.max(lo * 1.05, look.num('dust.againTo'));
    for (let i = 0; i < 3; i++) {
      const lv = this.now[i] ?? this.now[this.now.length - 1], g = card.targets.get(`g3${lv.slot}`)!;
      card.bind(first + 1 + i, g.tex[0]); gl.uniform1i(u(`uGA${i}`), first + 1 + i);
      card.bind(first + 4 + i, g.tex[1]); gl.uniform1i(u(`uGB${i}`), first + 4 + i);
      let shifts = false;
      if (i < this.now.length) {
        const { level, gens } = lv.k;
        rect.set([level.x, level.y, level.size, level.size], i * 4); ppl[i] = level.ppl;
        gens.forEach((gen, q) => { made[i * 4 + q] = gen.made; nowW[i * 4 + q] = again * generationWeight(gen.size * perLy, lo, hi); if (Math.abs(made[i * 4 + q] - nowW[i * 4 + q]) > 0.004) shifts = true; });
      }
      const gg = shifts ? card.targets.get(`g3g${lv.slot}`) : null;
      card.bind(first + 7 + i, gg ? gg.tex[0] : g.tex[0]); gl.uniform1i(u(`uGG${i}`), first + 7 + i);
      on[i] = gg ? 1 : 0;
    }
    gl.uniform4fv(u('uLRect'), rect); gl.uniform1fv(u('uLPpl'), ppl); gl.uniform1i(u('uLevels'), this.now.length);
    gl.uniform4fv(u('uLGenMade'), made); gl.uniform4fv(u('uLGenNow'), nowW); gl.uniform1fv(u('uLGenOn'), on);
    const waveAmt = look.num('deep3d.wave') * S, thick = Math.max(0.02, look.num('deep3d.thick')), grow = endScale(tiltOf3(cam));
    const from = Math.max(0.1, look.num('deep3d.endFrom')) * cam.radius * grow, to = Math.max(look.num('deep3d.endTo') * cam.radius * grow, from * 1.02);
    gl.uniform1f(u('uWaveAmt'), waveAmt); gl.uniform1f(u('uThick'), thick); gl.uniform1f(u('uBump'), look.num('deep3d.relief') * S);
    gl.uniform1f(u('uStrideMost'), 4 * S); gl.uniform1f(u('uPart'), 0.6);
    // (The usual thickness on the plan's map as it opens is some two points of the design; two and a half are the most.)
    gl.uniform1f(u('uThinTo'), 2.5 * unit);
    gl.uniform1f(u('uEndFrom'), from); gl.uniform1f(u('uEndTo'), to);
    gl.uniform1f(u('uGraze'), 0.16); gl.uniform1f(u('uFold'), Math.max(0, Math.min(1, look.num('deep3d.fold'))));
    gl.uniform1f(u('uZr'), topOf(look)); gl.uniform2f(u('uNearFade'), ...NEAR_FADE); gl.uniform1f(u('uCover'), cover * 0.998);
    gl.uniform3f(u('uKappa'), ...kappaOf(look));
  }

  /** Space for one frame: the far sky all round and the dust layer, as light, into the picture `all` (and the far sky alone beside it). */
  compose(card: Card, frame: SpaceFrame, look: Look, W: number, H: number, dustOn: boolean, coarse: boolean, step: string): void {
    const gl = card.gl, t = card.target('all', W, H, 2), cam = frame.deep!, k = W / frame.w, unit = frame.unit * k;
    card.into(t);
    gl.disable(gl.BLEND);
    const u = card.use(card.program('space3', SH.VS_FULL, S3.FS_SPACE3D));
    if (dustOn) this.layer(card, u, frame, look, 0, unit);
    gl.uniform1f(u('uDustOn'), dustOn ? 1 : 0);
    gl.uniform3f(u('uTarget'), ...cam.target); gl.uniform3f(u('uRight'), ...cam.right); gl.uniform3f(u('uUp'), ...cam.up); gl.uniform3f(u('uToward'), ...cam.toward);
    gl.uniform1f(u('uNear'), cam.near); gl.uniform1f(u('uScale'), cam.scale * k); gl.uniform2f(u('uCentre'), cam.cx * k, cam.cy * k); gl.uniform1f(u('uH'), H);
    // How finely a line is followed: the steps over the ground, and the slices through the layer's thickness.
    const want = Math.max(1, Math.min(11, Math.round(look.num('deep3d.slices'))));
    const K = step === 'coarse' ? 1 : coarse ? Math.min(want, 3) : step === 'medium' ? Math.min(want, 5) : want;
    gl.uniform1f(u('uPart'), 4 / K); gl.uniform1i(u('uMaxSteps'), coarse || step === 'coarse' ? 70 : 150);
    // The far sky (as FS_COMPOSE's, through its own lens).
    gl.uniform1f(u('uGSky'), look.num('mix.sky')); gl.uniform1f(u('uSkyLens'), SKY_LENS * unit); gl.uniform1f(u('uSkyFd'), SKY_LENS);
    const sx = frame.skyAt[0], sy = frame.skyAt[1], seed = Math.round(look.num('sky.seed'));
    const I = new Uint32Array(6), F = new Float32Array(6);
    [[5, 0, 0], [460, 3.1, 9.2], [110, 0, 0]].forEach(([size, ox, oy], n) => { const at = latticeAt(sx / size + ox, sy / size + oy); I.set(at.cell, n * 2); F.set(at.part, n * 2); });
    gl.uniform2uiv(u('uSkyI'), I); gl.uniform2fv(u('uSkyF'), F); gl.uniform1ui(u('uSkySeed'), pcg(seed));
    gl.uniform1f(u('uSkyShare'), Math.min(1, (24000 / ((1274 * 970) / 25)) * look.num('sky.stars'))); gl.uniform1f(u('uSkyGain'), look.num('sky.gain'));
    gl.uniform1f(u('uSkySigma'), Math.max(0.6, 0.6 / unit));
    const glow = hexLinear(look.str('sky.glowColour')), gk = 0.0108 * look.num('sky.glow');
    gl.uniform3f(u('uSkyGlow'), glow[0] * gk, glow[1] * gk, glow[2] * gk);
    const m = flatOf(cam), side = (look.num('dust.side') * Math.PI) / 180;
    const qx = m[0] * Math.cos(side) + m[2] * Math.sin(side), qy = m[1] * Math.cos(side) + m[3] * Math.sin(side), ql = Math.hypot(qx, qy) || 1;
    gl.uniform2f(u('uSide'), qx / ql, qy / ql); gl.uniform1f(u('uSideSky'), look.num('sky.side'));
    gl.uniform2f(u('uMiddle'), frame.middle[0] * k, frame.middle[1] * k); gl.uniform2f(u('uHalf'), Math.max(1, frame.half[0] * k), Math.max(1, frame.half[1] * k));
    card.full();
  }

  /** What the stars' program needs to dim a star behind dust (see VS_STAR3D); its pictures from unit `first` on. */
  stars(card: Card, u: (name: string) => WebGLUniformLocation | null, frame: SpaceFrame, look: Look, first: number, k: number): void {
    const gl = card.gl, cam = frame.deep!;
    this.layer(card, u, frame, look, first, frame.unit * k);
    gl.uniform1f(u('uPx'), 1 / (cam.scale * k));
    const e = cam.near > 0 ? 1 / cam.near : 0;
    gl.uniform3f(u('uCam'), cam.target[0] + cam.toward[0] * e, cam.target[1] + cam.toward[1] * e, cam.target[2] + cam.toward[2] * e);
    gl.uniform3f(u('uToward'), ...cam.toward); gl.uniform1f(u('uNear'), cam.near);
    gl.uniform1f(u('uStar3'), starBlend(tiltOf3(cam))); gl.uniform1f(u('uStarDim'), Math.max(0, look.num('deep3d.starDim'))); gl.uniform1f(u('uStarMost'), STAR_DUST_MOST);
  }
}
