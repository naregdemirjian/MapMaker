// Galaxy maps (Stage 11, D116): the Milky Way, or a galaxy of one's own, seen whole. Spiral arms, a
// bar and a bulge are drawn as a glow of many faint points; star systems along the arms are held by
// countries and factions and joined by lanes as on star maps (D111, D112), and the Milky Way's best
// known places are where they are seen from the Sun.
//
// Positions are light-years on galactic axes centred on the galaxy's middle: x from the Sun's side
// toward the middle, y the way the galaxy turns at the Sun (galactic longitude 90°), z toward the
// north galactic pole. The Sun lies 26,670 light-years from the middle (GRAVITY Collaboration 2019).
// The Milky Way's arms are logarithmic spirals with the reference radii, angles and pitches of Reid
// et al. 2014 (ApJ 783, 130), scaled to that distance, carried on round the far side of the galaxy
// (where they are less well known); the long bar points 27° from the line to the Sun. Places are
// placed from their galactic longitude, latitude and distance (rounded values from the literature).
import type { GalaxyAppearance, GalaxyRender } from './galaxy-look.ts';
import type { StarCatalogue } from './catalogue.ts';
import type { Vec3 } from './space-view.ts';
import { galaxyModel as todaysModel, galaxyCatalogue as todaysCatalogue, galaxyDust as todaysDust, samplePoint, armLabels, type GalaxyDust, type GalaxyModel } from './legacy/galaxy-v1.ts';
import { designArmNames, galaxyKeys, liveDesign, type GalaxyDesign, type GalaxyLook } from './galaxy-design.ts';
import { studioShape, type StudioModel } from './galaxy-shape.ts';
import { pinHeld, placeSystem, rideCatalogue, realmsOf, type HeldStar, type Placed } from './galaxy-ride.ts';
import { seeded } from './legacy/frozen.ts';
import { warpZ } from './galaxy-side.ts';
import { isNewMilkyWay, MILKY_WAY_2, milkyWayNames, milkyWaySystems } from './galaxy-milky-way.ts';

// (Today's galaxies, D489: made by the frozen code in legacy/, used from here as before.)
export { SUN_FROM_CENTRE_LY, SYSTEM_ID_BASE, placeAt, armPoint, armLabels, type GalaxyArm, type GalaxyModel, type GalaxyDust } from './legacy/galaxy-v1.ts';
import { SYSTEM_ID_BASE } from './legacy/galaxy-v1.ts';
export type { StudioModel } from './galaxy-shape.ts';

/**
 * A point of the galaxy drawn at random as its stars lie (today's, D116), for any galaxy: one without arms (shape 1's
 * smooth ones, D902) has their share in its disc, where today's would break.
 */
export function samplePointOf(m: GalaxyModel, rnd: () => number, parts = { bulge: 0.13, arms: 0.55 }): ReturnType<typeof samplePoint> {
  return samplePoint(m, rnd, m.arms.length ? parts : { bulge: parts.bulge, arms: 0 });
}
/** The galaxy's glow (today's, D116), for any galaxy: one without arms has it in its disc (D902). */
export function galaxyDust(m: GalaxyModel, count = 18000, seed = 11): GalaxyDust {
  if (m.arms.length) return todaysDust(m, count, seed);
  const rnd = seeded(seed), points = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) { const { p, part } = samplePointOf(m, rnd); points.set([p[0], p[1], p[2], part], i * 4); }
  return { points, count, colors: ['#ffcf94', '#9dbcff', '#c9d2ee', '#ff8fc0'], size: m.radiusLy / 190 };
}

/** A galaxy map's settings: the Milky Way, or one of the user's own; how many star systems; and for one's own its shape. */
export interface GalaxySettings {
  kind: 'milkyway' | 'invented';
  /** Where the star systems lie (and, for a galaxy of one's own, its shape). */
  seed: number;
  systems: number;
  /** The Milky Way: 2 as drawn since D3012 (two great arms from the bar, galaxy-milky-way.ts); none: as every map before, to the bit. */
  layout?: 2;
  /** A galaxy of one's own: how many arms, how tightly wound (degrees), its size (light-years) and whether it has a bar. */
  arms: number; pitch: number; radiusLy: number; bar: boolean;
  /** Its picture painted at full detail and kept, instead of the draft made while working (D193; before D434). */
  baked?: boolean;
  /** How it looks in three dimensions (D434). */
  appearance?: GalaxyAppearance;
  /** Its render (D434): the picture the map shows, flat, once made. */
  render?: GalaxyRender;
  /**
   * A galaxy of the Galaxy Studio (D901): its own record, `v` 2, with its design; the six fields above are then worked
   * out from the design (kept for older readers). None: today's galaxy, read to the bit as before.
   */
  v?: 2;
  design?: GalaxyDesign;
}
export const DEFAULT_GALAXY: GalaxySettings = { kind: 'milkyway', seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };

/** A studio galaxy's design as drawn (D901; the six kept beside it set on it, D902), if this version of the app can draw it; null for today's galaxies. */
export function studioDesign(g: Pick<GalaxySettings, 'kind' | 'v' | 'design'> & Partial<GalaxySettings>): GalaxyDesign | null {
  return liveDesign(g);
}

/**
 * The model of a galaxy map: the Milky Way, or one's own made from its six settings by today's shape (D116, frozen); a
 * studio galaxy's arms named by its design (D901: from its names seed and its arm pattern's number, or today's names
 * for an older galaxy brought into the studio; renames kept); a galaxy made since step 3b by the studio's shape (D902:
 * arms from the bar's ends, reaching as far whatever their winding), its home where its star systems put it.
 */
export function galaxyModel(g: GalaxySettings): GalaxyModel {
  const d = studioDesign(g);
  if (d && d.gen.shape >= 1) {
    const m = studioShape(d), names = designArmNames(d, m.arms.map(() => ''));
    const named: StudioModel = { ...m, arms: m.arms.map((a, k) => ({ ...a, name: names[k] })) };
    return { ...named, home: placeSystem(named, d, 0).p };
  }
  if (isNewMilkyWay(g)) return MILKY_WAY_2;
  const m = todaysModel(g);
  if (!d) return m;
  const names = designArmNames(d, m.arms.map((a) => a.name));
  return { ...m, arms: m.arms.map((a, k) => ({ ...a, name: names[k] })) };
}

/** The places and star systems of a galaxy map: today's; a galaxy made since step 3b's riding it, each named by its number (D902). */
export function galaxyCatalogue(g: GalaxySettings): StarCatalogue {
  const d = studioDesign(g);
  if (d && d.gen.systems >= 1) return rideCatalogue(galaxyModel(g) as StudioModel, d);
  return isNewMilkyWay(g) ? milkyWaySystems(g) : todaysCatalogue(g);
}

/**
 * The look that draws a galaxy (D904 to D906, D915, D916): look 5 (look 4's with the new way of drawing arms: strands
 * laid as pieces, galaxy-arms.ts) for every galaxy with arms, look 4 (look 3's, through a Hubble-like camera, one
 * exposure for every view, the dust in flat clouds) for those without (smooth and lens-shaped, D914, as before).
 * Decision 1 (D908): looks follow the app, so look 4's spirals took look 5 at step 9a (D915), and today's galaxies (the
 * Milky Way and those of one's own made before the studio, look 1) and the studio's made at steps 4b and 5a (looks 2 and
 * 3) take it at step 9c (D916), each on its own shape (`drawnModel`). Looks 1 to 3 stay in the code, frozen, but draw no
 * galaxy of the app now. (`lookOf` still says the look a design was made with: its shape's key keeps it.)
 */
export function galaxyLookOf(g: GalaxySettings): GalaxyLook {
  // (D917: a galaxy with rings is drawn by look 5, which draws them, a lens-shaped one too; D918: a ragged galaxy or a
  // starburst likewise, with or without arms.)
  // (D919: one with a side dial set too: look 5's side programs draw it.)
  // (D920: one with a part round it, or little galaxies, likewise: look 5's side programs draw them.)
  // (D921: one with strokes painted on it likewise: look 5's maps lay them.)
  const m = galaxyModel(g) as GalaxyModel & { rings?: unknown[]; ragged?: unknown; side?: unknown; around?: unknown; little?: unknown[]; touches?: unknown[] };
  return m.arms.length > 0 || (m.rings?.length ?? 0) > 0 || !!m.ragged || !!m.side || !!m.around || (m.little?.length ?? 0) > 0 || (m.touches?.length ?? 0) > 0 ? 5 : 4;
}

/**
 * The model a galaxy is drawn with (D916): a studio galaxy of shape 1's own; an older one's (today's shape, frozen) with
 * what look 5's clouds, dust and strands read beside it: its painted arms (the Milky Way's far side, D193) among its
 * arms, in the order the 3D drew them, so that they carry strands and clouds too; and the seed of the 3D's push
 * (`ride.noise`, as a studio galaxy's: its clouds' seed less 11), so that each cloud lies where the 3D draws its arm.
 * Its shape, star systems and names are not touched: only the drawing reads this (the step-5c preview's way, D907).
 */
export function drawnModel(g: GalaxySettings): GalaxyModel {
  const m = galaxyModel(g);
  if ((m as Partial<StudioModel>).ride) return m;
  const { paintArms, ...rest } = m;
  const ride: StudioModel['ride'] = { size: m.radiusLy, winding: g.pitch, base: 0, rA: 0, arms: [], disc: '', middle: '', bar: null, noise: noiseSeedOf(g) - 11 };
  const drawn: StudioModel = { ...rest, arms: [...m.arms, ...(paintArms ?? [])], ride };
  return drawn;
}

/** The seed of a galaxy's clouds, dust, single stars and the arms' push: today's from its pattern number; shape 1's its disc's (D902). */
export function noiseSeedOf(g: GalaxySettings): number {
  if (g.kind === 'milkyway') return 11;
  const d = studioDesign(g);
  return d && d.gen.shape >= 1 ? studioShape(d).ride.noise + 11 : g.seed + 11;
}

/** Galaxy catalogues once made (by their settings). */
const made = new Map<string, { cat: StarCatalogue; dust: GalaxyDust; arms: Array<{ name: string; at: Vec3; path: Vec3[] }>; model: GalaxyModel }>();
export function galaxyCached(g: GalaxySettings): { cat: StarCatalogue; dust: GalaxyDust; arms: Array<{ name: string; at: Vec3; path: Vec3[] }>; model: GalaxyModel } {
  // (By what they are made from: the shape's, star systems' and names' keys, D901.)
  const k = galaxyKeys(g), key = `${k.shape}|${k.systems}|${k.names}`;
  let c = made.get(key);
  if (!c) {
    const model = galaxyModel(g);
    // (the dust as points is drawn only where there is no 3D: made when it is asked for, D3030)
    let dust: GalaxyDust | null = null;
    c = { cat: galaxyCatalogue(g), get dust() { return (dust ??= galaxyDust(model, 18000, noiseSeedOf(g))); }, arms: isNewMilkyWay(g) ? milkyWayNames() : armLabels(model), model };
    made.set(key, c);
    if (made.size > 6) made.delete(made.keys().next().value!);
  }
  return c;
}

/**
 * A studio galaxy changed with its held (and laned) star systems kept whole (D902; systems 1): `after` with their places
 * pinned (galaxy-ride.ts `pinHeld`); today's galaxies, and those whose systems do not ride, as they are.
 */
export function keepRealms(before: GalaxySettings, after: GalaxySettings, held: HeldStar[]): GalaxySettings {
  const bd = studioDesign(before), ad = studioDesign(after);
  if (!bd || !ad || bd.gen.systems < 1 || ad.gen.systems < 1) return after;
  const design = pinHeld(bd, galaxyModel(before) as StudioModel, ad, galaxyModel(after) as StudioModel, held);
  return { ...after, design };
}

/** What a change does to the held star systems (D902): how far each moves (light-years), how many end apart from their realm, how many lie past the count. */
export interface HeldMoves { moved: number[]; apart: number; beyond: number }
/**
 * How the held (and laned) systems move from `before` to `after` (`after` as `keepRealms` gives it): Apply's line says it
 * before it is pressed. A member is apart when it is no longer joined to its realm's largest piece as the map draws
 * realms (each reaching about half way to its neighbours), and was before.
 */
export function heldMoves(before: GalaxySettings, after: GalaxySettings, held: HeldStar[]): HeldMoves {
  const ids = [...new Set(held.map((h) => h.id))];
  const at = (g: GalaxySettings): Map<number, Placed> => {
    const d = studioDesign(g);
    // (D919: on bent edges where each is drawn, lifted with them, so that Apply counts a system the edges move.)
    if (d && d.gen.systems >= 1) { const m = galaxyModel(g) as StudioModel, w = m.side?.warp ?? 0; return new Map(ids.map((id) => { const s = placeSystem(m, d, id); return [id, w > 0 ? { ...s, p: [s.p[0], s.p[1], s.p[2] + warpZ(w, m.radiusLy, s.p[0], s.p[1])] as Vec3 } : s]; })); }
    const cat = galaxyCatalogue(g), out = new Map<number, Placed>();
    for (const id of ids) { const s = cat.byId.get(id); if (s) out.set(id, { id, key: '', at: [0, 0, 0], place: [s.x, s.y, s.z], p: [s.x, s.y, s.z] }); }
    return out;
  };
  const a = at(before), b = at(after), moved: number[] = [];
  for (const id of ids) { const x = a.get(id), y = b.get(id); if (x && y) moved.push(Math.hypot(x.p[0] - y.p[0], x.p[1] - y.p[1], x.p[2] - y.p[2])); }
  const reach = (g: GalaxySettings) => { const m = galaxyModel(g); return Math.max(m.radiusLy / 200, (0.9 * m.radiusLy) / Math.sqrt(Math.max(1, g.systems))); };
  const ra = reach(before), rb = reach(after);
  let apart = 0;
  for (const g of realmsOf(a, held.filter((h) => a.has(h.id) && b.has(h.id)), Infinity)) apart += Math.max(0, outside(b, g, rb * 1.25) - outside(a, g, ra));
  const ad = studioDesign(after), first = ad?.map.first ?? SYSTEM_ID_BASE;
  return { moved: moved.sort((x, y) => x - y), apart, beyond: ad && ad.gen.systems >= 1 ? ids.filter((id) => id >= first + after.systems).length : 0 };
}
/** How many of a realm's members lie outside its largest piece (joined where they lie within twice `reach`). */
function outside(at: Map<number, Placed>, g: number[], reach: number): number {
  const seen = new Set<number>();
  let best = 0;
  for (const s0 of g) {
    if (seen.has(s0)) continue;
    let n = 0;
    const q = [s0];
    seen.add(s0);
    while (q.length) {
      const p = at.get(q.pop()!)!.p;
      n++;
      for (const j of g) if (!seen.has(j)) { const o = at.get(j)!.p; if (Math.hypot(p[0] - o[0], p[1] - o[1]) <= 2 * reach) { seen.add(j); q.push(j); } }
    }
    best = Math.max(best, n);
  }
  return g.length - best;
}
export type { HeldStar } from './galaxy-ride.ts';
