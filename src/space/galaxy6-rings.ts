// Look 6 of the galaxies (D3023): the studio's rings (galaxy-rings.ts says where each lies, how large it is and what it is
// made of): round the heart, round the bar, far out. A ring is gas gathered, so it goes into the foundation before the
// flows: its dust is torn by them as all other dust, its stars are born in it, the pink lies about them. What the galaxy
// has of its own it keeps: a ring brings its gas, its births and its old stars with it, however little lies about it.
import type { StudioModel } from './galaxy-shape.ts';
import { ringAt } from './galaxy-ring-light.ts';
import { unpush } from './galaxy-ride.ts';
import { nearLine, type Places, sideOf, sideways, smooth } from './galaxy6-lines.ts';
import { gauss } from './galaxy6-lots.ts';
import { EXT, RADIUS, type Make6 } from './galaxy6-settings.ts';

/** A ring in units of the plan. */
export interface Ring6 {
  /** 0 round the heart, 1 round the bar, 2 far out. */
  kind: 0 | 1 | 2;
  /** Its course, closed (the last place is the first again), from its long axis on. */
  x: number[]; y: number[];
  /** How wide it is; its births, for those on the ridge of one of the Milky Way's arms; its old light, its dust (as an arm's); how clumpy; how empty it leaves the disc just inside it; its lot. */
  wide: number; births: number; old: number; dust: number; clumps: number; gap: number; lot: number;
}
/** Places round a ring: its lots go by these, whatever its size and breadth, so that a dial turned moves none of its knots. */
const ROUND = 360;
/** A studio galaxy's rings (none: undefined), where the shape draws them. */
export function ringsOf(m: StudioModel): Ring6[] | undefined {
  if (!m.rings?.length) return undefined;
  const f = RADIUS / m.radiusLy, cut = (v: number): number => Math.round(v * f * 1e4) / 1e4;
  return m.rings.map((g) => {
    const at = Array.from({ length: ROUND + 1 }, (_, i) => { const [x, y] = ringAt(g, ((i % ROUND) / ROUND) * 2 * Math.PI); return unpush(m, [x, y, 0]); });
    return { kind: g.kind, x: at.map((q) => cut(q[0])), y: at.map((q) => cut(q[1])), wide: cut(g.width), births: g.young * (m.birth ?? 1), old: g.old, dust: g.dust, clumps: g.clumps, gap: g.gap, lot: g.seed % 1000003 };
  });
}
/** A galaxy's numbers with its rings. (The one round the heart is smaller than the great flows, which would carry it off or tear it to pieces: there they are weak.) */
export function ringed(s: Make6, rings: Ring6[]): void {
  s.rings = rings; const heart = rings.filter((g) => g.kind === 0); if (!heart.length) return;
  const far = Math.max(...heart.flatMap((g) => g.x.map((x, i) => Math.hypot(x, g.y[i])))); s.flow.calm = [1.3 * far, far, 2 * Math.max(...heart.map((g) => g.wide))];
}

/** A number wandering round a ring: mean 0, spread 1, meeting itself; `long`: how long its waves are (radians). */
function wavesRound(long: number, a: number, lot: number): Float64Array {
  const w = (long * ROUND) / (2 * Math.PI), r = Math.min(Math.ceil(3.5 * w), ROUND), k = Float64Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-0.5 * ((i - r) / w) ** 2)), s = 1 / Math.sqrt(k.reduce((t, v) => t + v * v, 0)), g = Float64Array.from({ length: ROUND }, (_, i) => gauss(i, a, 0, lot)), out = new Float64Array(ROUND + 1);
  for (let i = 0; i < ROUND; i++) { let t = 0; for (let j = 0; j <= 2 * r; j++) t += k[j] * g[(i + j - r + 2 * ROUND) % ROUND]; out[i] = t * s; }
  out[ROUND] = out[0]; return out;
}
/** How a ring's births, its gas and its lane go round it (a mean of 1; the lane: 0 to 1): even, or in unequal knots with gaps between them, as Clumps says. */
export function roundIt(g: Ring6): { births: Float64Array; gas: Float64Array; lanes: Array<{ there: Float64Array; way: Float64Array; soft: Float64Array }> } {
  // (round the heart all is crowded: the ring is whole, no stretch of it is empty or far brighter than the others; it is its knots that differ)
  const [far, mid, near] = LONG[g.kind], clumps = g.kind ? g.clumps : 0.5 * g.clumps, gaps = g.kind ? clumps : 0.3 * clumps, great = g.kind ? 0.9 : 0.35, a = wavesRound(far, 0, g.lot), b = wavesRound(mid, 1, g.lot), c = wavesRound(near, 2, g.lot), one = (v: Float64Array): Float64Array => { const m = v.reduce((t, x) => t + x, 0) / v.length; return v.map((x) => x / m); };
  // (an inner ring is brighter where the bar's ends feed it)
  const fed = (i: number): number => (g.kind === 1 ? 1 + 0.3 * Math.cos((4 * Math.PI * i) / ROUND) : 1), gone = (i: number): number => smooth((-0.25 - 0.75 * a[i] - 0.6 * b[i]) / 0.7);
  return {
    births: one(a.map((_, i) => fed(i) * Math.min(Math.exp(clumps * 1.35 * (great * a[i] + 0.8 * b[i] + 0.5 * c[i])), 9) * (1 - 0.95 * gaps * gone(i)))),
    gas: one(a.map((_, i) => fed(i) ** 0.5 * Math.exp(clumps * 0.6 * (0.78 * great * a[i] + 0.7 * b[i])) * (1 - 0.6 * gaps * gone(i)))),
    lanes: LANES[g.kind].map(([, , , , , whole], n) => { const d = wavesRound(0.8 * far, 3 + 10 * n, g.lot), e = wavesRound(mid, 4 + 10 * n, g.lot), f = wavesRound(mid, 5 + 10 * n, g.lot); return { there: d.map((v, i) => smooth((whole + 0.4 * (rich(g) - 1) + 0.8 * v + 0.45 * e[i]) / 0.9)), way: e, soft: f.map((v) => Math.exp(0.35 * v)) }; }),
  };
}
/** The waves round each kind of ring (radians): great stretches, knots, small ones. */
const LONG = [[0.3, 0.12, 0.05], [0.3, 0.1, 0.035], [0.22, 0.07, 0.025]] as const;
/** The dust a ring of each kind has as the studio adds it (galaxy-rings.ts): with less of it its whole gas is thinner, not its lane alone, and its stars shine blue. */
const DUSTY = [1.4, 1, 0.45];
/** (1 as the studio adds it and with less.) Its lane hides what lies behind it as it is, and deeper it would only lose its tears: with more dust it is broader, by so much, and its strands more whole (far out, where it is thin, it is deeper too). */
const rich = (g: Ring6): number => Math.min(Math.max(g.dust / DUSTY[g.kind], 1), 4) ** 0.65;
/** The gas of a ring's ridge and of its lane (Suns a square parsec), by the kind; how much more is born round the heart, where everything is crowded; its old light against the disc's there. */
const RIDGE = [22, 26, 14], LANE = [110, 120, 90], CROWD = [80, 2, 1.8], OLD = [3, 1.1, 1.1];
/** (D3025) How far to either side of a ring's ridge its stars are born (in breadths). */
const BORN = [[0.35, 0.55], [0.6, 1], [0.6, 1]] as const, ACROSS = [0.45, 0.8, 0.8];
/** (D3025) Round the heart, where all is crowded, clusters are great and stay together, NGC 1512's: so many times heavier than elsewhere, and so much fewer, where as much is born as the studio gives such a ring (with less they are lighter, not fewer); how far their stars stray (in the ring's breadths). As thirty arms' small loose ones they ran together into a flat blue patch. */
const HEAVIER = [12, 1.6] as const, STRAY = 0.05, heavierOf = (g: Ring6): number => (g.kind ? 1 : Math.min(Math.max((HEAVIER[0] * g.births) / HEAVIER[1], 1), HEAVIER[0]));
/** Toward which mass they end (64 Suns' worth, before they are made heavier): beyond it a lone one shone with a dark rim about it. */
export const GREATEST = 30;
/** What a cluster of a ring that stands at a place is for the ring round the heart: how much heavier, how far its stars may stray (units); undefined for another ring's (told by which of the two it stands nearer to). None without such a ring. */
export function heartIn(s: Make6): ((x: number, y: number) => { heavier: number; stray: number } | undefined) | undefined {
  const far = s.flow.calm?.[0] ?? 0, near = (g: Ring6, x: number, y: number): number => g.x.reduce((d, v, i) => Math.min(d, (v - x) ** 2 + (g.y[i] - y) ** 2), Infinity), rings = (s.rings ?? []).filter((g) => g.kind === 0 || g.x.some((v, i) => Math.hypot(v, g.y[i]) < 1.3 * far)), own = rings.map((g) => (g.kind ? undefined : { heavier: heavierOf(g), stray: STRAY * g.wide })); if (!own.some((o) => o)) return undefined;
  return (x, y) => { if (Math.hypot(x, y) >= far) return undefined; let at = 0; if (rings.length > 1) { const d = rings.map((g) => near(g, x, y)); at = d.indexOf(Math.min(...d)); } return own[at]; };
}
/** A ring's old light: where much is born its knots are what is seen of it, and the smooth light under them is less. */
const oldOf = (g: Ring6): number => g.old / (0.7 + 0.6 * Math.min(g.births, 2.5));
/** How much of a ring's place its own light is (0 to 1): by so much less does that place set the exposure, or a ring added would darken the whole galaxy. */
export const countedOf = (g: Ring6): number => { const v = g.births * CROWD[g.kind] + 0.3 * oldOf(g) * OLD[g.kind]; return v / (1 + v); };
/** How much is born in a galaxy's rings, as so much of the plan (units squared) covered as an arm's ridge is. */
export const ringBirths = (s: Make6): number => (s.rings ?? []).reduce((t, g) => t + g.births * CROWD[g.kind] * ACROSS[g.kind] * Math.sqrt(2 * Math.PI) * g.wide * g.x.reduce((l, x, i) => (i ? l + Math.hypot(x - g.x[i - 1], g.y[i] - g.y[i - 1]) : 0), 0), 0);
/**
 * The strands of a ring's lane, by its kind: where across the ring each lies (in breadths) and how far it wanders there, how
 * sharply it begins and falls off, how much of the lane's gas it has, how whole it is (0.95: nearly; less: more broken).
 * A lane of one fine strand would be a line drawn on the galaxy: this one parts and meets again. Round the heart it is torn
 * dust that comes in across the ring here and there. And how far the gas is drawn together to the first strand.
 */
const LANES = [[[-1, 0.25, 0.16, 0.32, 0.8, 0.95]], [[-0.75, 0.18, 0.14, 0.32, 0.7, 0.8], [-0.25, 0.4, 0.2, 0.4, 0.5, 0.3], [-1.3, 0.35, 0.2, 0.4, 0.3, 0.2]], [[-0.75, 0.18, 0.12, 0.3, 0.75, 0.85], [-0.25, 0.35, 0.18, 0.35, 0.45, 0.3], [-1.2, 0.3, 0.18, 0.35, 0.25, 0.2]]] as const, DRAWN = [0.3, 0.55, 0.8];

/**
 * Lays the rings into a foundation that is otherwise done: their gas, how far it is drawn to its lane, that it is cold and
 * stirred; the disc emptied just inside them; their old light (in the lights' fourth number). What comes back: how many
 * stars are born in them, cell by cell (1: as on the ridge of one of the Milky Way's arms).
 */
export function ringsLaid(s: Make6, p: Places, f: { plan: Float32Array; more: Float32Array; lights: Float32Array }): Float32Array {
  const N = sideOf(p.x), D = (2 * EXT) / N, gas = new Float32Array(N * N), on = new Float32Array(N * N), lit = 1 / (s.faded ?? 1), dim = new Float32Array(N * N), used = new Float32Array(N * N), born = new Float32Array(N * N), { plan, more, lights } = f;
  for (const g of s.rings ?? []) {
    const n = g.x.length, w = g.wide, [nx, ny] = sideways(g.x, g.y, n), round = roundIt(g), k = g.kind; for (let i = 0; i < n; i++) if (nx[i] * g.x[i] + ny[i] * g.y[i] < 0) { nx[i] = -nx[i]; ny[i] = -ny[i]; }
    // (on few cells what is narrower than one is laid as wide as one, and so much thinner)
    const least = 0.55 * D, bell = (d: number, wide: number): number => { const h = Math.max(wide, least); return (wide / h) * Math.exp(-0.5 * (d / h) ** 2); }, much = Math.min(g.births, 3) ** 0.5 * (0.3 + 0.7 * Math.min(g.dust / DUSTY[k], 2) ** 0.6);
    // (where few stars are born there is little gas to gather; its lane is drawn together as an arm's is)
    const more_ = rich(g), dusty = (g.dust / (k === 2 ? Math.sqrt(more_) : more_)) * (0.3 + 0.7 * Math.min(g.births, 1)), pull = DRAWN[k] * Math.min(1.5 * Math.sqrt(g.dust), 1) * Math.min(0.3 + 0.7 * g.births, 1), near = Math.min(0.3 * (0.6 + 0.5 * w), 0.8 * w + 0.02);
    nearLine(g.x, g.y, n, Math.max(5.5 * w, 3 * D), p, (c, i, t, d) => {
      const mix = (a: ArrayLike<number>): number => a[i] + (a[i + 1] - a[i]) * t, ax = mix(nx), ay = mix(ny), side = (p.x[c] - mix(g.x)) * ax + (p.y[c] - mix(g.y)) * ay >= 0 ? d : -d, q = side / w, o = c * 4;
      const ridge = bell(side, (q < 0 ? 0.5 : 0.9) * w); let lane = 0, at = 0, broken = 0;
      for (let m = LANES[k].length - 1; m >= 0; m--) {
        const [out, wander, begins_, falls_, much_] = LANES[k][m], begins = begins_ * more_, falls = falls_ * more_, one = round.lanes[m], soft = mix(one.soft) * w, fall = Math.max(falls * soft, least); broken = mix(one.there); at = side - (out + wander * mix(one.way)) * w;
        lane += ((much_ * broken * w) / soft) * (at < 0 ? bell(at, begins * soft) : (falls * soft * Math.exp(-at / fall)) / fall);
      }
      gas[c] += RIDGE[k] * much * mix(round.gas) * ridge + LANE[k] * dusty * lane;
      // (thin gas is warm: in cold clouds, torn small, it would lie on the ring as so many short dashes)
      on[c] = Math.max(on[c], Math.min(1.3 * Math.max(ridge * Math.min(much, 1), Math.min(g.dust, 1) * lane), 1));
      born[c] += ((g.births * CROWD[k]) / heavierOf(g)) * mix(round.births) * bell(side, (q < 0 ? BORN[k][0] : BORN[k][1]) * w);
      // (its stars were born of the disc's gas: with less dust than such a ring has, little of that is left in its place either)
      used[c] = Math.max(used[c], 0.8 * (1 - Math.min(g.dust / DUSTY[k], 1)) * bell(side, (q < 0 ? 0.9 : 1.2) * w));
      if (g.gap > 0) dim[c] = Math.max(dim[c], (1 - (1 - g.gap) ** 2) * Math.exp(-0.5 * ((q + 2.7) / 1.1) ** 2));
      lights[o + 3] += lit * OLD[k] * oldOf(g) * (0.7 + 0.3 * mix(round.gas)) * bell(side, (q < 0 ? 0.8 : 1.4) * w);
      // the ring's own flow draws its gas to the lane, as an arm's does, never past it
      const a = -(at < 0 ? 0.9 : 0.65) * at * broken * pull * Math.exp(-Math.abs(at) / near); plan[o + 2] += a * ax; plan[o + 3] += a * ay;
    });
  }
  for (let c = 0, o = 0; c < N * N; c++, o += 4) {
    if (!(gas[c] > 0 || dim[c] > 0)) continue;
    const own = plan[o] * (1 - dim[c]) * (1 - used[c]), all = own + gas[c];
    // (the galaxy's own births go by its own gas alone, and are no more for the ring's)
    more[o + 2] *= all > 0 ? (1 - dim[c]) * (own / all) ** s.births.power : 1;
    plan[o] = all; plan[o + 1] += (Math.max(plan[o + 1], 1) - plan[o + 1]) * on[c]; more[o + 1] = Math.max(more[o + 1], on[c]);
    lights[o] *= 1 - 0.7 * dim[c]; lights[o + 2] = lights[o + 2] * (1 - 0.8 * dim[c]) + (0.35 * born[c]) / (1 + 0.35 * born[c]);
  }
  return born;
}
