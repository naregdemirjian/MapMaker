// What the ground is made of, from a planet's plate history (D275; the Planet Studio's overhaul, step 11, second
// part): a map of the rock at the surface, each place's from what its own crust has been through.
//
// Today's crust at each place is followed back through the history's pictures with the plate that carried it (by
// the plates' own rotations), to read what it was at each moment: under a shallow sea, warm or cold; under the deep
// sea; lowland; mountains. Its rock is then, in order:
//  - the ocean's floor (basalt under deep-sea mud) where the crust is oceanic;
//  - volcanic rock where volcanoes are now (an arc's andesite near today's arc volcanoes, basalt near a hotspot's
//    young volcanoes) and where a flood of lava was laid down (a large igneous province: flood basalt);
//  - the shattered and melted rock of an impact's basin;
//  - young mountains' folded rock where the crust is thick and high now;
//  - limestone where it lay under a warm shallow sea not long ago (carbonate is made in warm, clear, shallow water:
//    today's reefs and banks lie within about 30° of the equator), marine shale where the sea over it was cold or deep;
//  - sandstone where a deep pile of sediment came from land;
//  - an old mountain belt's roots, metamorphic rock, where continents were welded and the cover is worn away;
//  - a shield's granite and gneiss where the continent is old and its cover thin;
//  - elsewhere on a continent, a thin cover of mixed sedimentary rock.
// Calibrated so that an Earth-like planet's land is made of what the Earth's is: by the Earth's lithological map
// (GLiM: Hartmann and Moosdorf 2012), of its ice-free land about 71 % sedimentary rock (a third of it carbonate), 14
// % metamorphic, 8 % plutonic, 7 % volcanic.
import type { Mesh } from '../mesh/icosphere.ts';
import { CRUST, TAG, quatMul, quatRotate, walkNearest } from './plates.ts';
import { POINT, type Features } from './features.ts';

/** The kinds of rock (rock), with their names and colours on a geological map. */
export const ROCK = {
  none: 0, oceanFloor: 1, floodBasalt: 2, arcVolcanic: 3, hotspotVolcanic: 4, impact: 5, youngMountains: 6,
  limestone: 7, shale: 8, sandstone: 9, metamorphic: 10, shield: 11, platform: 12,
} as const;
export type RockId = keyof typeof ROCK;
export const ROCK_IDS = Object.keys(ROCK) as RockId[];
/** Each kind's name, its colour on a geological map, and what the Earth's lithological map calls it (for the shares). */
export const ROCK_INFO: Record<RockId, { name: string; map: [number, number, number]; family: 'sedimentary' | 'metamorphic' | 'plutonic' | 'crystalline' | 'volcanic' | 'mixed' | 'none' }> = {
  none: { name: 'None', map: [0, 0, 0], family: 'none' },
  oceanFloor: { name: 'Ocean floor (basalt under deep-sea mud)', map: [70, 96, 130], family: 'volcanic' },
  floodBasalt: { name: 'Flood basalt', map: [96, 120, 56], family: 'volcanic' },
  arcVolcanic: { name: 'Volcanic arc (andesite)', map: [214, 64, 60], family: 'volcanic' },
  hotspotVolcanic: { name: 'Hotspot volcanoes (basalt)', map: [240, 120, 50], family: 'volcanic' },
  impact: { name: 'Impact basin (breccia and melt)', map: [90, 80, 90], family: 'mixed' },
  youngMountains: { name: 'Young mountains (folded rock)', map: [170, 120, 80], family: 'mixed' },
  limestone: { name: 'Limestone', map: [120, 176, 222], family: 'sedimentary' },
  shale: { name: 'Marine shale', map: [150, 164, 140], family: 'sedimentary' },
  sandstone: { name: 'Sandstone', map: [236, 196, 110], family: 'sedimentary' },
  metamorphic: { name: 'Old mountain roots (metamorphic rock)', map: [176, 130, 196], family: 'metamorphic' },
  shield: { name: 'Shield (granite and gneiss)', map: [234, 150, 160], family: 'crystalline' },
  platform: { name: 'Platform cover (mixed sedimentary rock)', map: [214, 210, 160], family: 'sedimentary' },
};

/** What the rock map is worked out from: a history (tectonics/history.ts). */
export interface RockHistory {
  times: ArrayLike<number>;
  heights: ArrayLike<number>;
  plates: ArrayLike<number>;
  kinds: ArrayLike<number>;
  age: ArrayLike<number>;
  thickness: ArrayLike<number>;
  sediment: ArrayLike<number>;
  tags: ArrayLike<number>;
  frameRotations?: ArrayLike<Float64Array>;
  params: { radiusKm: number };
}

/** How far back the crust's past counts for what is at its surface now (Myr), and what counts as recent (Myr). */
export const LOOK_BACK_MYR = 200;
export const RECENT_MYR = 100;
/** Carbonate is made within this latitude (degrees) under shallow seas. */
export const WARM_LATITUDE = 35;
/** Volcanic rock within this reach (km) of today's arc volcanoes, and of hotspot volcanoes younger than HOT_YOUNG_MYR. */
export const ARC_REACH_KM = 200, HOT_REACH_KM = 120, HOT_YOUNG_MYR = 80;
/** A shield: old continent (from 1,500 Myr) under less cover than this (km), standing at least this high (m). */
export const SHIELD_COVER_KM = 0.1, SHIELD_ABOVE_M = 300;

/** What a place's crust has been through: of the pictures it was followed through, how many as each. */
export interface CrustPast {
  /** Pictures followed (within LOOK_BACK_MYR) and, of them, under a shallow sea (warm and all), deep sea, lowland, mountains. */
  seen: Uint8Array;
  shallow: Uint8Array;
  warmShallow: Uint8Array;
  deep: Uint8Array;
  low: Uint8Array;
  high: Uint8Array;
  /** Of the pictures within RECENT_MYR: how many under the sea, how many under a warm shallow sea. */
  recentSea: Uint8Array;
  recentWarm: Uint8Array;
}

/** Each place's crust followed back through the history's pictures with its plate (see above). */
export function crustPast(h: RockHistory, mesh: Mesh): CrustPast {
  const { n, xyz } = mesh, F = h.times.length, P = F - 1;
  const seen = new Uint8Array(n), shallow = new Uint8Array(n), warmShallow = new Uint8Array(n), deep = new Uint8Array(n);
  const low = new Uint8Array(n), high = new Uint8Array(n), recentSea = new Uint8Array(n), recentWarm = new Uint8Array(n);
  const R = h.frameRotations;
  const turn = (f: number, id: number) => {
    // A plate's turn from picture f to f + 1, undone (its frame's rotation at f after its rotation at f + 1 undone).
    if (!R) return null;
    const r0 = R[f], r1 = R[f + 1];
    if (id === 255 || 8 * id + 7 >= r0.length || 8 * id + 7 >= r1.length || r0[8 * id + 7] !== 1 || r1[8 * id + 7] !== 1) return null;
    return quatMul(r0.subarray(8 * id, 8 * id + 4), Float64Array.of(r1[8 * id], -r1[8 * id + 1], -r1[8 * id + 2], -r1[8 * id + 3]));
  };
  const v = [0, 0, 0], out = [0, 0, 0];
  const note = (c: number, f: number, cell: number, z: number) => {
    const ht = h.heights[f * n + cell], ago = h.times[f];
    seen[c]++;
    const warm = Math.abs((Math.asin(Math.max(-1, Math.min(1, z))) * 180) / Math.PI) < WARM_LATITUDE;
    if (ht < 0 && ht > -250) { shallow[c]++; if (warm) warmShallow[c]++; }
    else if (ht <= -250) deep[c]++;
    else if (ht < 500) low[c]++;
    else if (ht >= 1500) high[c]++;
    if (ago <= RECENT_MYR) { if (ht < 0) recentSea[c]++; if (ht < 0 && ht > -250 && warm) recentWarm[c]++; }
  };
  for (let c = 0; c < n; c++) {
    v[0] = xyz[3 * c]; v[1] = xyz[3 * c + 1]; v[2] = xyz[3 * c + 2];
    let cell = c;
    note(c, P, c, v[2]);
    for (let f = P - 1; f >= 0 && h.times[f] <= LOOK_BACK_MYR; f--) {
      // (Crust younger than the picture was not there yet.)
      if (h.age[c] < h.times[f]) break;
      // The plate carrying it at the later picture, or, where that plate was born since, the one there before.
      const q = turn(f, h.plates[(f + 1) * n + cell]) ?? turn(f, h.plates[f * n + cell]);
      if (!q) break;
      quatRotate(q, v[0], v[1], v[2], out);
      v[0] = out[0]; v[1] = out[1]; v[2] = out[2];
      cell = walkNearest(mesh, v[0], v[1], v[2], cell);
      note(c, f, cell, v[2]);
    }
  }
  return { seen, shallow, warmShallow, deep, low, high, recentSea, recentWarm };
}

/** The rock map: each place's kind of rock (ROCK), and each kind's share of the land (by ROCK value). */
export function rockMap(h: RockHistory, mesh: Mesh, features: Features | null): { rock: Uint8Array; landShare: Float64Array } {
  const { n, xyz, area } = mesh, F = h.times.length, P = F - 1, R = h.params.radiusKm;
  const past = crustPast(h, mesh), rock = new Uint8Array(n);
  // Where volcanoes are now: within a reach of today's arc volcanoes, and of hotspot volcanoes built in the last
  // 10 Myr.
  const nearArc = new Uint8Array(n), nearHot = new Uint8Array(n);
  if (features) {
    const mark = (to: Uint8Array, i: number, km: number) => {
      const x = features.pointXyz[3 * i], y = features.pointXyz[3 * i + 1], z = features.pointXyz[3 * i + 2];
      const c0 = walkNearest(mesh, x, y, z, 0), reach = Math.cos(km / R);
      // (Over the cells near it, by a walk out from its own.)
      const stack = [c0], seen = new Set([c0]);
      while (stack.length) {
        const c = stack.pop()!;
        if (x * xyz[3 * c] + y * xyz[3 * c + 1] + z * xyz[3 * c + 2] < reach && c !== c0) continue;
        to[c] = 1;
        for (let k = mesh.nbrStart[c]; k < mesh.nbrStart[c + 1]; k++) { const j = mesh.nbr[k]; if (!seen.has(j)) { seen.add(j); stack.push(j); } }
      }
    };
    for (let i = 0; i < features.pointKind.length; i++) {
      if (features.pointKind[i] === POINT.arc) mark(nearArc, i, ARC_REACH_KM);
      else if (features.pointKind[i] === POINT.hotspot && features.pointAge[i] <= HOT_YOUNG_MYR) mark(nearHot, i, HOT_REACH_KM);
    }
  }
  for (let c = 0; c < n; c++) {
    const kind = h.kinds[P * n + c], tags = h.tags[c], sed = h.sediment[c], height = h.heights[P * n + c];
    let r: number;
    if (kind === CRUST.none) r = ROCK.none;
    // (An arc's volcanoes stand on the plate above, oceanic or continental: island arcs too.)
    else if (nearArc[c] || kind === CRUST.arc) r = ROCK.arcVolcanic;
    else if (nearHot[c]) r = ROCK.hotspotVolcanic;
    else if (kind === CRUST.oceanic && !(tags & TAG.lip)) r = ROCK.oceanFloor;
    else if (tags & TAG.lip) r = ROCK.floodBasalt;
    else if (tags & TAG.impact) r = ROCK.impact;
    else if (height >= 2000 && h.thickness[c] >= 45) r = ROCK.youngMountains;
    // (A sea's rock where a shallow sea lay over the crust within LOOK_BACK_MYR: limestone where it was warm.)
    else if (past.warmShallow[c] >= 1) r = ROCK.limestone;
    else if (past.shallow[c] >= 1 || past.recentSea[c] >= 1) r = ROCK.shale;
    else if (sed >= 2) r = ROCK.sandstone;
    else if (tags & (TAG.suture | TAG.accreted) && sed < 0.5) r = ROCK.metamorphic;
    // (A shield: old continent with next to no cover, above the lowlands (where the land's waste settles) and no sea
    // over it within LOOK_BACK_MYR: worn down to its granite and gneiss.)
    else if (h.age[c] >= 1500 && sed < SHIELD_COVER_KM && height >= SHIELD_ABOVE_M && past.deep[c] === 0) r = ROCK.shield;
    else r = ROCK.platform;
    rock[c] = r;
  }
  // Provinces, not a speckle of cells: once, each cell of the rocks laid down or worn into takes the kind most of its
  // neighbourhood is of, where more than half is (volcanic belts and impact basins, often a cell wide here, stay).
  const kept = (r: number) => r === ROCK.arcVolcanic || r === ROCK.hotspotVolcanic || r === ROCK.floodBasalt || r === ROCK.impact || r === ROCK.oceanFloor || r === ROCK.none;
  const before = rock.slice();
  for (let c = 0; c < n; c++) {
    if (kept(before[c])) continue;
    const votes = new Map<number, number>([[before[c], 1]]);
    for (let k = mesh.nbrStart[c]; k < mesh.nbrStart[c + 1]; k++) { const r = before[mesh.nbr[k]]; if (!kept(r)) votes.set(r, (votes.get(r) ?? 0) + 1); }
    const all = mesh.nbrStart[c + 1] - mesh.nbrStart[c] + 1;
    for (const [r, v] of votes) if (v * 2 > all) rock[c] = r;
  }
  const landShare = new Float64Array(ROCK_IDS.length);
  let land = 0;
  for (let c = 0; c < n; c++) if (h.heights[P * n + c] >= 0) { landShare[rock[c]] += area[c]; land += area[c]; }
  if (land > 0) for (let k = 0; k < landShare.length; k++) landShare[k] /= land;
  return { rock, landShare };
}

/**
 * The shares of a planet's land by family of rock, as the Earth's lithological map counts them (a shield's granite and
 * gneiss half plutonic, half metamorphic).
 */
export function rockFamilies(landShare: ArrayLike<number>): Record<'sedimentary' | 'metamorphic' | 'plutonic' | 'volcanic' | 'mixed', number> {
  const out = { sedimentary: 0, metamorphic: 0, plutonic: 0, volcanic: 0, mixed: 0 };
  ROCK_IDS.forEach((id, k) => {
    const fam = ROCK_INFO[id].family;
    if (fam === 'crystalline') { out.plutonic += landShare[k] / 2; out.metamorphic += landShare[k] / 2; } else if (fam !== 'none') out[fam] += landShare[k];
  });
  return out;
}
