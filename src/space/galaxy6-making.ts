// Look 6 of the galaxies (D3009; docs/research/galaxy-look/PLAN.md, section 2): a galaxy made, from its foundation to the
// pictures its photographs are taken of (`Made6`, the plan's table: the contract with the camera), a slice at a time. The
// foundation and the births are the processor's (a worker's in the app); everything else is the graphics card's.
import { type Card6, doJobs, type MakeJob, type MakeKind, type MakePart, type Pic } from './galaxy6-card.ts';
import { PAST_AGES, type Clusters6, type GasMap } from './galaxy6-births.ts';
import { flowsOf, warmLaw } from './galaxy6-flow.ts';
import { faintestYoung, farther } from './galaxy6-light.ts';
import * as M from './galaxy6-make.ts';
import { EXT, type Make6 } from './galaxy6-settings.ts';
import { keptIn, lainMap, olderJobs, paintsOf, smallerGas, wantedValues, wholeJobs } from './galaxy6-touches-make.ts';

/** Cells a side of the map of how wide the pink clouds are. */
const CLOUDS = 768;

/** (D3023) What the camera sets itself by where a galaxy is painted by hand: whatever the strokes change (its gas, its haze and how strong its glow is; the old light) as it is without them, small. */
export interface Bare6 { gas?: Pic; haze?: Pic; glow?: number; light?: Pic }
/** What a made galaxy holds: all a photograph needs. Lengths in light-years but where units of the plan are named. */
export interface Made6 {
  /** Light-years a unit of the plan; half the map's width (light-years); true kiloparsecs a unit, by which what has a size of its own in space is drawn. */
  ly: number; half: number; unit: number;
  /** The dust's column (cleared where gas glows), its sheet's height (the warp in it) and depth; the glow's column. */
  gas: Pic;
  /** How wide the pink cloud is there (its half-width). */
  clouds: Pic;
  /** Suns a square parsec: the old disc; the bar and the bulge; how deep these stand; the stars of middle age. */
  light: Pic;
  /** Suns a square parsec: young light not drawn as stars, with what the dust throws about, for stars drawn down to `faintest` (magnitudes); hydrogen's thin glow. */
  haze: Pic; faintest: number;
  /** Dust above the layer, a unit of the plan; only if asked for (the galaxy seen from the side). */
  /** The clusters (units of the plan, SUNS Suns, million years), the young first. */
  list: M.List6;
  /** Suns a square parsec that a glow's column of 1 shines as (hydrogen's law); Suns born a year. */
  glow: number; born: number;
  /** The disc's slow warp, which stars and gas share (galaxy6-make.ts, `discWarp`; units of the plan). */
  warp: readonly [number, number, number, number];
  /** What a haze for another nearness, and the gas above the layer, are laid by; the dust's column (WEIGH cells a side), the clusters on the processor. */
  more: Pic; dust: Float32Array; births: M.Born6; /** (D3023) The dust's column of the galaxy's own gas alone, where gas is painted by hand. */ mine?: Float32Array; /** (D3023) Where dust is painted in a galaxy with few metals (galaxy6-touches-glsl.ts, KEPT_FS). */ kept?: Pic; /** (D3023) How much gas Star birth's strokes have laid (galaxy6-touches-make.ts, `lainMap`). */ lain?: Pic; /** (D3023) Where something is painted by hand: the galaxy without it, small. */ bare?: Bare6;
  /** What finer pieces are laid by close in (galaxy6-near.ts; only if asked for): the cold gas's wide wings; the diffuse gas as a sheet of its own (its dust's column, height and depth; its column before any hole); the broad part of all the dust as one (its column, height and depth) and of the glow; the broad column; the smooth pictures the gas's contrast is measured against (`meanBy`: how much of them the map takes). */
  close: { wings: Pic; wide: Pic; deep: Pic; broad: Pic; mean: Pic; power: Pic; meanBy: number } | null;
}

/** The foundation's maps as the card takes them (galaxy6-foundation.ts; whole numbers, or of half the length). */
export type Maps6 = Record<'plan' | 'sheet' | 'more' | 'lights' | 'bends', Float32Array | Uint16Array>;
/**
 * The processor's part: the births, from the gas as it is and that of the older ages. `early`: a group's gas is there (the
 * first's as it is; the older ones' by PAST_AGES), so that its clusters may be worked out while the card goes on.
 */
export interface Work6 { births: (now: GasMap, past: readonly GasMap[]) => Promise<Clusters6 | M.Born6> | Clusters6 | M.Born6; early?: (group: number, gas: GasMap) => void; /** The births of this very galaxy, made before (a card lost and regained). */ known?: M.Born6; /** (D3023) Its own births are known, and only what is painted by hand is another: its gas is not asked for. */ own?: true; /** (D3030) The rest of its part. */ beside?: M.Beside6 }

/** A stage of a making: its name, its part of the whole (as measured), its jobs, worked out when it is reached: so pictures are taken only when needed. */
type Stage6 = [string, number, () => MakeJob[]];
/** A galaxy made stage by stage, a slice at a time. */
export abstract class Staged6 {
  /** The galaxy, once all is done. */
  made: Made6 | null = null;
  /** Where the work is now (a name for the tests' times), and what is done of it (0 to 1). */
  at = '';
  protected card: Card6; protected stages: Stage6[] = [];
  private jobs: MakeJob[] = []; private place = { n: 0 };
  private pics = new Set<Pic>();
  private part = 0; private before = 0; private units = 0;
  constructor(card: Card6) { this.card = card; }
  /** A picture that is let go of with the galaxy, or before (`letGo`). */
  protected keep(p: Pic): Pic { this.pics.add(p); return p; }
  protected letGo(...p: Array<Pic | undefined>): void { for (const q of p) if (q) { this.card.free(q); this.pics.delete(q); } }
  /** One of the foundation's maps, four numbers a cell. */
  protected four(a: Float32Array | Uint16Array): Pic { const n = Math.round(Math.sqrt(a.length / 4)); return this.keep(this.card.pic(n, n, this.card.gl.RGBA16F, true, a)); }

  /** Does as much as fits `ms`: what it did (the engine fences it and learns the costs). Nothing while it waits for the card or the processor, and once `made` is there. */
  paint(ms: number, unit: (k: MakeKind) => number): MakePart[] {
    const parts: MakePart[] = [];
    for (let left = ms; left > 0.1 * ms || !parts.length;) {
      if (!this.jobs.length) {
        const next = this.stages.shift(); if (!next) break;
        this.before += this.part; [this.at, this.part] = next; this.jobs = next[2](); this.units = this.jobs.length; continue;
      }
      const did = doJobs(this.jobs, this.place, left, unit); if (!did.length) break;
      for (const p of did) left -= p.est; parts.push(...did);
      if (this.jobs.length) break;
    }
    return parts;
  }
  /** How much of the work is done (0 to 1). */
  get done(): number { const j = this.jobs[0]; return Math.min(this.made ? 1 : this.before + this.part * (this.units ? 1 - (this.jobs.length - (j ? this.place.n / j.units : 0)) / this.units : 0), 1); }
  /** Lets go of every picture (the made galaxy's too). */
  dispose(): void { this.card.free(...this.pics); this.pics.clear(); this.jobs = []; this.stages = []; }
}

export class Making6 extends Staged6 {
  /** `ly`: light-years a unit; `pc`: parsecs a pixel of the picture it is first seen in; `fine`: how finely (the finished galaxy's cells); `close`: with what finer pieces are laid by. */
  constructor(card: Card6, s: Make6, f: Maps6, work: Work6, o: { ly: number; pc: number; fine?: M.Fine6; close?: boolean }) {
    super(card);
    const gl = card.gl, { gas: N, warm: few, past: old, lights: wide } = o.fine ?? M.WHOLE, cell = (2 * EXT) / N, faintest = faintestYoung(o.pc * farther(s.unit), s.unit, s.gas.blaze), keep = (p: Pic): Pic => this.keep(p), let_ = (...p: Array<Pic | undefined>): void => this.letGo(...p), four = (a: Float32Array | Uint16Array): Pic => this.four(a);
    let plan: Pic, sheet: Pic, more: Pic, lights: Pic, bends: Pic, cold: Pic, warm: Pic, gas: Pic, a: M.Gas6, column: Pic, broad: Pic, holes: Pic, light: Pic, smooth: Pic, haze: Pic, list: M.List6, clouds: Pic, wings: Pic, diffuse: Pic, deeply: Pic, kept: Pic | undefined, lain: Pic | undefined;
    let now: GasMap, born: M.Born6, wait: MakeJob[], glow = 0, dust: Float32Array, mine: Float32Array | undefined, stood = false;
    const past: GasMap[] = [], told = !!work.known || !!work.own, ground = (): M.Ground6 => ({ plan, sheet, more, bends }), paints = paintsOf(s), bare: Bare6 | null = s.strokes || s.older ? {} : null, little = (): Pic => keep(card.pic(M.WEIGH, M.WEIGH, gl.RGBA16F, true));
    // (the thin wide wings of the cold gas's threads, for the finer pieces)
    const wing = (): MakeJob[] => { const raw = card.pic(few, few, gl.R16F, false), tmp = card.pic(few, few, gl.R16F, false); wings = keep(card.pic(few, few, gl.R16F, true)); return [M.meanJob(card, cold, 0, raw), ...M.blurJobs(card, raw, tmp, wings, [(s.sheet.wing[1] * few) / (2 * EXT), 0, 0, 0]), card.once(() => card.free(raw, tmp))]; };
    // (the gas about each place; the holes the young have blown, and their light on the gas)
    const spots = (l: M.List6): MakeJob[] => {
      const tmp = card.pic(few, few, gl.R16F, false); if (!stood) { stood = true; broad = keep(card.pic(few, few, gl.R16F, true)); holes = keep(card.pic(N, N, gl.R16F, false)); light = keep(card.pic(N, N, gl.R16F, true)); }
      return [...M.blurJobs(card, column, tmp, broad, [(0.15 * few) / (2 * EXT), 0, 0, 0]), card.once(() => card.free(tmp)), ...M.spotJobs(card, s, l, holes, light, born.norm)];
    };
    this.stages = [
      ['fine gas', 0.33, () => {
        plan = four(f.plan); sheet = four(f.sheet); more = four(f.more); lights = four(f.lights); const b = Math.round(Math.sqrt(f.bends.length / 2)); bends = keep(card.pic(b, b, gl.RG16F, true, f.bends));
        cold = keep(card.pic(N, N, gl.R16F, false));
        const flows = flowsOf(s.flow, cell, s.lot), table = M.tablePic(card, flows);
        return [M.carryJob(card, cold, s.flow, flows, s.lot, { plan, bends, table }), card.once(() => card.free(table))];
      }],
      ['diffuse gas', 0.16, () => {
        const law = warmLaw(s.flow, s.warm.zL), flows = flowsOf(law, (2 * EXT) / few, s.lot, 0, 0, s.warm.least), table = M.tablePic(card, flows), raw = card.pic(few, few, gl.RGBA16F, false), tmp = card.pic(few, few, gl.RGBA16F, false), w = (s.warm.blur * few) / (2 * EXT);
        warm = keep(card.pic(few, few, gl.RGBA16F, true));
        return [
          ...M.LEAVES.map((z, l) => M.carryJob(card, raw, law, flows, s.lot, { plan, bends, table }, { zc: z * s.sheet.warm, dz: s.sheet.warm, leaves: 3, leaf: l, soft: s.warm.soft, number: l })),
          ...M.blurJobs(card, raw, tmp, warm, [w, w, w, 0]), card.once(() => card.free(raw, tmp, table)),
        ];
      }],
      ['threads', 0.05, () => {
        gas = keep(card.pic(N, N, gl.RGBA16F, true)); a = M.gasPics(card, s, N, warm); for (const p of [a.gas, a.mean, a.power]) keep(p);
        return [...M.threadJobs(card, s, cold, gas, a), ...(paints.length ? [] : [...(o.close ? wing() : []), card.once(() => let_(cold))])];
      }],
      ['column', 0.02, () => {
        column = keep(card.pic(few, few, gl.R16F, false));
        return [M.columnJob(card, s, ground(), a, column), ...(told ? [] : M.broughtBack(card, column, (v) => { now = { n: few, a: v }; work.early?.(0, now); }))];
      }],
      ['older gas', told ? 0 : 0.2, () => {
        if (told) return [];
        const three = [0, 1, 2].map(() => card.pic(old, old, gl.RGBA16F, false));
        return PAST_AGES.flatMap((age, g) => {
          const flows = flowsOf(s.flow, (2 * EXT) / old, s.lot, age, g + 1), table = M.tablePic(card, flows), p = three[g >> 2];
          return [
            M.carryJob(card, p, s.flow, flows, s.lot, { plan, bends, table }, { clump: 0, number: g & 3 }), card.once(() => card.free(table)),
            ...((g & 3) === 3 || g === PAST_AGES.length - 1 ? [...card.back(p, (v) => { for (let c = 0; c <= (g & 3); c++) { const a = new Float32Array(old * old); for (let i = 0; i < a.length; i++) a[i] = v[i * 4 + c]; past.push({ n: old, a }); work.early?.(past.length, past[past.length - 1]); } }), card.once(() => card.free(p))] : []),
          ];
        });
      }],
      // (the card draws the smooth lights while the processor works on the births)
      ['smooth lights', 0.01, () => {
        smooth = keep(card.pic(wide, wide, gl.RGBA16F, true));
        wait = card.meanwhile<Clusters6 | M.Born6>(() => work.known ?? work.births(now, past), (c) => { born = 'list' in c ? c : M.packed(s, c); list = M.listPics(card, born); keep(list.list); keep(list.keys); });
        return [wait[0], M.lightJob(card, s, lights, smooth, o.ly), ...(s.older ? [M.lightJob(card, s, lights, bare!.light = little(), o.ly)] : []), ...olderJobs(card, s, smooth), card.once(() => let_(lights))];
      }],
      ['births', 0.07, () => [wait[1], card.once(() => { past.length = 0; })]],
      // (D3023: by no stroke is the rest of the galaxy to grow darker or brighter, so the camera sets itself by the galaxy without them)
      ...(s.strokes ? [['bare', 0.06, () => {
        const own = born.mine ?? born, small = smallerGas(card, () => gas, N), b = bare!; b.gas = keep(small.pic); b.haze = little();
        return [...spots({ ...list, young: own.young }), M.gasJob(card, s, ground(), a, { broad, holes, light }, gas, o.ly), ...small.jobs, ...M.hazeJobs(card, s, more, b.gas, list, own.born, faintest, b.haze, o.ly, (w) => { b.glow = w.glow; }, undefined, undefined, own, work.beside)];
      }] as Stage6] : []),
      // (D3023: what is painted by hand is laid when the births have been told from the galaxy's own gas: it changes none of
      // them. Where gas is lifted above the layer hangs on the galaxy's own dust alone too: so its picture is made first)
      ...(paints.length ? [['painted', 0.12, () => {
        const flows = flowsOf(s.flow, cell, s.lot), table = M.tablePic(card, flows), lies = lainMap(card, paints, few / 2, () => wantedValues(s, ground(), o.ly, [1, 0, 0])); if (lies) lain = keep(lies.pic);
        return [
          ...(lies?.jobs ?? []), ...M.dustJobs(card, s, more, gas, smooth, o.ly, (d) => { mine = d; }),
          ...wholeJobs(card, s, paints, { cold, gas: a, ground: ground(), flows, table, tmp: gas, ly: o.ly, swap: (was, is) => { let_(was); return keep(is); }, kept: (p) => { kept = keep(p); } }), ...(o.close ? wing() : []), card.once(() => { let_(cold); card.free(table); }), M.columnJob(card, s, ground(), a, column),
        ];
      }] as Stage6] : []),
      ['holes and light', 0.02, () => [...spots(list), ...(kept ? [keptIn(card, kept, holes, 1.5, -EXT, -EXT, cell), keptIn(card, kept, light, 3, -EXT, -EXT, cell)] : []), card.once(() => let_(column))]],
      ['gas picture', 0.06, () => {
        const p = { broad, holes, light }; if (o.close) { diffuse = keep(card.pic(few, few, gl.RGBA16F, true)); deeply = keep(card.pic(few, few, gl.RGBA16F, true)); }
        return [M.gasJob(card, s, ground(), a, p, gas, o.ly), ...(o.close ? [M.gasJob(card, s, ground(), a, p, diffuse, o.ly, true), ...M.broadJobs(card, s, gas, deeply, o.ly)] : []), card.once(() => let_(holes, light, a.gas, warm, sheet, plan, bends, ...(o.close ? [] : [broad, a.mean, a.power])))];
      }],
      ['haze', 0.05, () => {
        haze = keep(card.pic(wide, wide, gl.RGBA16F, true));
        return M.hazeJobs(card, s, more, gas, list, born.born, faintest, haze, o.ly, (w) => { glow = w.glow; dust = w.dust; }, kept, lain && { laid: lain, own: bare!.gas! }, undefined, work.beside);
      }],
      ['clouds', 0.01, () => {
        const small = card.pic(CLOUDS, CLOUDS, gl.R16F, false); let seen: Float32Array | null = null;
        return [
          M.meanJob(card, gas, 3, small), ...M.broughtBack(card, small, (v) => { card.free(small); seen = v; }),
          ...card.meanwhile(() => { const v = seen!; seen = null; return (work.beside ?? M.HERE).clouds(s, v, CLOUDS); }, (v) => { clouds = keep(card.pic(CLOUDS, CLOUDS, gl.R16F, true, v.map((x) => x * o.ly))); }),
        ];
      }],
      ['made', 0, () => {
        this.made = { ly: o.ly, half: EXT * o.ly, unit: s.unit, gas, clouds, light: smooth, haze, faintest, list, glow, born: born.born, warp: M.discWarp(s), more, dust, ...(mine ? { mine } : {}), ...(kept ? { kept } : {}), ...(lain ? { lain } : {}), ...(bare ? { bare } : {}), births: born, close: o.close ? { wings, wide: diffuse, deep: deeply, broad, mean: a.mean, power: a.power, meanBy: M.meanBy(s, N) } : null };
        return [];
      }],
    ];
  }
}
