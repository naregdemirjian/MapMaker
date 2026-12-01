// Plate motions reconsidered (Stage 14.2, D153; 14.3, D154). Every 40 to 90 million years:
//  - slabs pull a plate towards the trenches where it goes down, ridges push it away from where it parts (Forsyth
//    and Uyeda 1975), and a plate keeps half its old direction;
//  - continents welded at a collision stay welded until the weld breaks where it was sewn (the Wilson cycle):
//    welded groups that have grown large or old rift apart along their old sutures;
//  - a plate grown too large, or carrying a large continent for long (heat builds up beneath it), splits along a
//    ragged line, its parts moving apart: rifts, and in time new oceans;
//  - where old oceanic crust has long bordered a continent on the same plate, subduction may begin there: the ocean
//    becomes a plate of its own moving towards the continent (Stern 2004); old sea floor far from any trench
//    founders within the ocean, the plate splitting across it with its parts closing;
//  - while a timeline event gathers continents (a supercontinent) or scatters them (a break-up), continents move
//    towards or away from its centre;
//  - plates fuse as well as split (D170): beyond twice the planet's plates moving on their own, the smallest is
//    captured by a neighbour for good.
import { BOUNDARY, CAPTURED, groupOf, groups, rand, randomPole, setMotion, splitPlate, breakWelds, neighbourSharingMost, memberCounts, type TectonicState } from './state.ts';
import { CRUST, TAG, quatRotate, type Plate } from './plates.ts';
import { simplex3 } from '../../terrain/planet.ts';
import { WELD } from './shape.ts';

type V3 = [number, number, number];

/**
 * When old sea floor begins to go down (D154; D166): at a passive margin, crust older than `marginAge` Myr along a
 * continent on the same plate, with a `marginChance` at each reorganisation; anywhere (on a welded plate too, with
 * trenches or not: `trenchShare`, `welded`), a plate's floor older than `founderAge` covering more than `founderArea`
 * of the sphere founders with a `founderChance`. Calibrated so the sea floor's mean age is about the Earth's (64 Myr)
 * and almost none outlives 180 Myr (D166: before, a tenth of it was older than 300 Myr and the deep sea too deep);
 * old floor founders at every reconsideration since plates also fuse (D170: at half of them, with fewer plates, the
 * floor's mean age reached 115 Myr).
 */
export const SUBDUCTION = { marginAge: 120, marginChance: 0.5, founderAge: 130, founderArea: 0.01, founderChance: 1, trenchShare: 1, welded: true };
const norm = (v: number[]): V3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a: number[], b: number[]): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Area (sr) and continental area of each plate, and their centroids (unit vectors), from the world's cells now. */
export function plateStats(state: TectonicState) {
  const { mesh, plates, owner, ref } = state;
  const P = plates.length;
  const area = new Float64Array(P), cont = new Float64Array(P);
  const cen = plates.map(() => [0, 0, 0]), ccen = plates.map(() => [0, 0, 0]);
  for (let c = 0; c < mesh.n; c++) {
    const o = owner[c];
    if (o < 0) continue;
    const a = mesh.area[c], x = mesh.xyz[3 * c], y = mesh.xyz[3 * c + 1], z = mesh.xyz[3 * c + 2];
    area[o] += a; cen[o][0] += a * x; cen[o][1] += a * y; cen[o][2] += a * z;
    if (plates[o].kind[ref[c]] === CRUST.continental) { cont[o] += a; ccen[o][0] += a * x; ccen[o][1] += a * y; ccen[o][2] += a * z; }
  }
  return { area, cont, centroid: cen.map(norm), contCentroid: ccen.map((v, i) => (cont[i] > 0 ? norm(v) : norm(cen[i]))) };
}

/** The centre of all continental crust (unit), or null when there is none. */
export function continentalCentre(state: TectonicState): V3 | null {
  const s = plateStats(state);
  const v = [0, 0, 0];
  let total = 0;
  s.cont.forEach((a, i) => { total += a; for (let k = 0; k < 3; k++) v[k] += a * s.contCentroid[i][k]; });
  return total > 0 && Math.hypot(v[0], v[1], v[2]) > 1e-9 ? norm(v) : null;
}

/**
 * Splits a plate along a ragged line through a point (unit vector) in a direction (the line's normal at the point),
 * and sets the two parts moving apart at `speed` km/Myr each, on top of the motion they had. Returns the new plate.
 */
export function riftPlate(state: TectonicState, p: Plate, through: V3, normal: V3, speed: number): Plate | null {
  const { mesh } = state;
  const m = norm(normal);
  const noise = simplex3(Math.floor(rand(state) * 1e9));
  const w = [0, 0, 0];
  const side = (r: number) => {
    quatRotate(p.q, mesh.xyz[3 * r], mesh.xyz[3 * r + 1], mesh.xyz[3 * r + 2], w);
    return w[0] * m[0] + w[1] * m[1] + w[2] * m[2] + 0.12 * noise(w[0] * 4, w[1] * 4, w[2] * 4) > 0;
  };
  const q = splitPlate(state, p, side);
  if (!q) return null;
  // Rotations about an axis in the line's plane, through the point's side: each part moves away from the line.
  const e = norm(cross(m, through));
  const k = speed / state.params.radiusKm;
  for (let i = 0; i < 3; i++) { q.omega[i] -= k * e[i]; p.omega[i] += k * e[i]; }
  return q;
}

/**
 * A welded group parts in two along one line through its middle: each plate goes with the side its continents (or,
 * with none, its own middle) lie on; the two parts stay welded within and move apart. Plates captured for good stay
 * so, with the part they fall in.
 */
function breakInTwo(state: TectonicState, members: Plate[], stats: ReturnType<typeof plateStats>, centre: V3): boolean {
  const mid = (p: Plate) => (stats.cont[p.id] > 0 ? stats.contCentroid[p.id] : stats.centroid[p.id]);
  const total = members.reduce((s, p) => s + stats.cont[p.id], 0);
  let best = -1, line: V3 = [0, 0, 1];
  for (let k = 0; k < WELD.tries; k++) {
    const m = norm(cross(centre, randomPole(() => rand(state))));
    let one = 0;
    for (const p of members) { const c = mid(p); if (c[0] * m[0] + c[1] * m[1] + c[2] * m[2] > 0) one += stats.cont[p.id]; }
    const share = total > 0 ? Math.min(one, total - one) / total : 0;
    if (share > best) { best = share; line = m; }
  }
  const jitter = [0.7 + 0.3 * rand(state), 0.7 + 0.3 * rand(state)];
  if (!(best >= WELD.least)) {
    // Its continents lie on one plate: that plate rifts across them, as a plate alone that has long carried a large
    // continent does, and the part split off leaves the group.
    const p = members.reduce((a, b) => (stats.cont[b.id] > stats.cont[a.id] ? b : a));
    if (WELD.rift && stats.cont[p.id] > 0.12 * 4 * Math.PI) { const q = riftPlate(state, p, stats.contCentroid[p.id], norm(cross(stats.contCentroid[p.id], randomPole(() => rand(state)))), 20); if (q) markRift(state, p, q); }
    return false;
  }
  // Each plate with its side of the line; a plate captured for good with the neighbour it shares the most edge with.
  const sideOf = new Map<number, number>(), sides: Plate[][] = [[], []];
  const own = (p: Plate) => { const c = mid(p); return c[0] * line[0] + c[1] * line[1] + c[2] * line[2] > 0 ? 0 : 1; };
  for (const p of members) if (state.weldTime[p.id] !== CAPTURED) sideOf.set(p.id, own(p));
  for (const p of members) if (state.weldTime[p.id] === CAPTURED) sideOf.set(p.id, sideOf.get(neighbourSharingMost(state, p.id)) ?? own(p));
  for (const p of members) sides[sideOf.get(p.id)!].push(p);
  if (!sides[0].length || !sides[1].length) return false;
  sides.forEach((part, i) => {
    // The part's own group: about its greatest plate that is not a captured one.
    const free = part.filter((p) => state.weldTime[p.id] !== CAPTURED);
    const root = (free.length ? free : part).reduce((a, b) => (stats.area[b.id] > stats.area[a.id] ? b : a));
    for (const p of part) state.group[p.id] = root.id;
    for (const p of part) {
      if (part.length === 1 || (p === root && state.weldTime[p.id] === CAPTURED)) state.weldTime[p.id] = Infinity;
      else if (state.weldTime[p.id] !== CAPTURED && (WELD.restart || state.weldTime[p.id] === Infinity)) state.weldTime[p.id] = state.time;
    }
    const c = norm(part.reduce((v, p) => [v[0] + stats.area[p.id] * stats.centroid[p.id][0], v[1] + stats.area[p.id] * stats.centroid[p.id][1], v[2] + stats.area[p.id] * stats.centroid[p.id][2]], [0, 0, 0]));
    const axis = cross(centre, c);
    setMotion(state, part, Math.hypot(axis[0], axis[1], axis[2]) > 1e-9 ? norm(axis) : randomPole(() => rand(state)), jitter[i], 0.3);
  });
  return true;
}

/**
 * A welded group parts in two as one plate would: along one fresh line through the middle of its continents, a
 * ragged great circle, cutting through whichever of its plates it crosses (the old welds are not opened: they have
 * healed). The two parts stay welded within and move apart. The line is the most even of `tries`.
 */
function breakClean(state: TectonicState, members: Plate[], stats: ReturnType<typeof plateStats>): boolean {
  const { mesh } = state, n = mesh.n, w = [0, 0, 0];
  const total = members.reduce((s, p) => s + stats.cont[p.id], 0);
  if (!(total > 0)) return false;
  const through = norm(members.reduce((v, p) => [v[0] + stats.cont[p.id] * stats.contCentroid[p.id][0], v[1] + stats.cont[p.id] * stats.contCentroid[p.id][1], v[2] + stats.cont[p.id] * stats.contCentroid[p.id][2]], [0, 0, 0]));
  // The continents' cells where they are now, to weigh each line by.
  const at: number[] = [];
  for (const p of members) for (let r = 0; r < n; r++) if (p.member[r] && p.kind[r] === CRUST.continental) { quatRotate(p.q, mesh.xyz[3 * r], mesh.xyz[3 * r + 1], mesh.xyz[3 * r + 2], w); at.push(w[0], w[1], w[2], mesh.area[r]); }
  let best = -1, m: V3 = [0, 0, 1];
  for (let k = 0; k < WELD.tries; k++) {
    const t = norm(cross(through, randomPole(() => rand(state))));
    let one = 0, all = 0;
    for (let i = 0; i < at.length; i += 4) { all += at[i + 3]; if (at[i] * t[0] + at[i + 1] * t[1] + at[i + 2] * t[2] > 0) one += at[i + 3]; }
    const share = all > 0 ? Math.min(one, all - one) / all : 0;
    if (share > best) { best = share; m = t; }
  }
  const noise = simplex3(Math.floor(rand(state) * 1e9));
  // (Uneven parts: the line is moved off the middle until the smaller part holds a share drawn between `least` and
  // a half of the continents.)
  const u = rand(state), flip = rand(state) < 0.5;
  let off = 0;
  if (!WELD.even) {
    const proj: Array<[number, number]> = [];
    let all = 0;
    for (let i = 0; i < at.length; i += 4) { proj.push([at[i] * m[0] + at[i + 1] * m[1] + at[i + 2] * m[2], at[i + 3]]); all += at[i + 3]; }
    proj.sort((a, b) => a[0] - b[0]);
    const want = (flip ? 1 - (WELD.least + (0.5 - WELD.least) * u) : WELD.least + (0.5 - WELD.least) * u) * all;
    let run = 0;
    for (const [d, a] of proj) { run += a; if (run >= want) { off = d; break; } }
  } else if (!(best >= WELD.least)) return false;
  const side = (p: Plate, r: number) => {
    quatRotate(p.q, mesh.xyz[3 * r], mesh.xyz[3 * r + 1], mesh.xyz[3 * r + 2], w);
    return w[0] * m[0] + w[1] * m[1] + w[2] * m[2] - off + 0.12 * noise(w[0] * 4, w[1] * 4, w[2] * 4) > 0;
  };
  const parts: Plate[][] = [[], []];
  for (const p of members) {
    let cells = 0, over = 0;
    for (let r = 0; r < n; r++) if (p.member[r]) { cells++; if (side(p, r)) over++; }
    if (!cells) { parts[0].push(p); continue; }
    if (over === 0) parts[0].push(p);
    else if (over === cells) parts[1].push(p);
    else {
      const captured = state.weldTime[p.id] === CAPTURED, q = splitPlate(state, p, (r) => side(p, r));
      parts[0].push(p);
      if (q) { parts[1].push(q); markRift(state, p, q); if (captured) state.weldTime[q.id] = CAPTURED; }
    }
  }
  if (!parts[0].length || !parts[1].length) return false;
  const counts = memberCounts(state);
  for (const part of parts) {
    const free = part.filter((p) => state.weldTime[p.id] !== CAPTURED);
    const root = (free.length ? free : part).reduce((a, b) => (counts[b.id] > counts[a.id] ? b : a));
    for (const p of part) state.group[p.id] = root.id;
    for (const p of part) {
      if (part.length === 1 || (p === root && state.weldTime[p.id] === CAPTURED)) state.weldTime[p.id] = Infinity;
      else if (state.weldTime[p.id] !== CAPTURED) state.weldTime[p.id] = state.time;
    }
  }
  // The parts move apart about an axis in the line's plane, on top of the motion they had (as riftPlate).
  const e = norm(cross(m, through)), k = 20 / state.params.radiusKm;
  for (const p of parts[1]) for (let i = 0; i < 3; i++) p.omega[i] -= k * e[i];
  for (const p of parts[0]) for (let i = 0; i < 3; i++) p.omega[i] += k * e[i];
  return true;
}

export function reorganise(state: TectonicState) {
  const { mesh, plates, owner } = state;
  const { n, xyz, nbrStart, nbr } = mesh;
  const sphere = 4 * Math.PI;
  let stats = plateStats(state);
  // (Phase 1) Collisions that never came to a weld are forgotten in part.
  if (WELD.forget < 1) for (const [key, a] of state.contact) state.contact.set(key, a * WELD.forget);
  // The Wilson cycle: large or old welds break where they were sewn.
  const queue = [...groups(state)];
  for (let turn = 0; turn < queue.length && turn < 64; turn++) {
    const [g, members] = queue[turn];
    if (members.length < 2) continue;
    const a = members.reduce((s, p) => s + stats.area[p.id], 0);
    // (Phase 1) A group far too large parts at once, and its parts again while they are too large.
    if (WELD.inTwo && WELD.cascade > 0 && a > WELD.cascade * sphere && !members.every((p) => p.id === g || state.weldTime[p.id] === CAPTURED)) {
      const centre = norm(members.reduce((v, p) => [v[0] + stats.area[p.id] * stats.centroid[p.id][0], v[1] + stats.area[p.id] * stats.centroid[p.id][1], v[2] + stats.area[p.id] * stats.centroid[p.id][2]], [0, 0, 0]));
      if (WELD.inTwo === 2 ? breakClean(state, members, stats) : breakInTwo(state, members, stats, centre)) {
        stats = plateStats(state);
        for (const part of groups(state)) if (part[1].some((p) => members.includes(p))) queue.push(part);
      }
      continue;
    }
    const since = state.time - Math.min(...members.map((p) => (p.id === g || state.weldTime[p.id] === CAPTURED ? Infinity : state.weldTime[p.id])));
    if (members.every((p) => p.id === g || state.weldTime[p.id] === CAPTURED)) continue;
    if ((a > WELD.area * sphere || since > WELD.age) && rand(state) < WELD.chance) {
      const centre = norm(members.reduce((v, p) => [v[0] + stats.area[p.id] * stats.centroid[p.id][0], v[1] + stats.area[p.id] * stats.centroid[p.id][1], v[2] + stats.area[p.id] * stats.centroid[p.id][2]], [0, 0, 0]));
      if (WELD.inTwo === 2) { if (breakClean(state, members, stats)) stats = plateStats(state); continue; }
      if (WELD.inTwo) { breakInTwo(state, members, stats, centre); continue; }
      breakWelds(state, members);
      // Each part moves away from the group's centre.
      for (const p of members) setMotion(state, p, norm(cross(centre, stats.centroid[p.id])), 0.7 + 0.3 * rand(state), 0.3);
    }
  }
  // Plates too large, or carrying a large continent long enough for heat to build beneath it, split.
  const counts = memberCounts(state);
  for (const p of plates.slice()) {
    if (!counts[p.id] || groupOf(state, p.id) !== p.id || plates.some((q) => q.id !== p.id && groupOf(state, q.id) === p.id)) continue;
    const big = stats.area[p.id] > 0.3 * sphere;
    const insulating = stats.cont[p.id] > 0.12 * sphere && state.time - state.born[p.id] > 150 && rand(state) < 0.4;
    if (!big && !insulating) continue;
    const through = insulating ? stats.contCentroid[p.id] : stats.centroid[p.id];
    const t = randomPole(() => rand(state));
    const normal = norm(cross(through, t));
    const q = riftPlate(state, p, through, normal, 20);
    if (q) markRift(state, p, q);
  }
  // Subduction begins where old ocean has long bordered a continent on the same plate.
  const now = plateStats(state);
  const margin = new Float64Array(plates.length);
  for (let c = 0; c < n; c++) {
    const o = owner[c];
    if (o < 0) continue;
    const p = plates[o], r = state.ref[c];
    if (p.kind[r] !== CRUST.oceanic || p.age[r] < SUBDUCTION.marginAge) continue;
    for (let k = nbrStart[c]; k < nbrStart[c + 1]; k++) {
      const j = nbr[k];
      if (owner[j] === o && p.kind[state.ref[j]] === CRUST.continental) { margin[o]++; break; }
    }
  }
  const minMargin = Math.max(3, 0.0006 * n);
  for (const p of plates.slice()) {
    const leads = groupOf(state, p.id) === p.id;
    if (p.id >= now.area.length || margin[p.id] < minMargin || (!leads && !(WELD.margins > 0)) || rand(state) >= SUBDUCTION.marginChance * (leads ? 1 : WELD.margins)) continue;
    if (!(now.cont[p.id] > 0)) continue;
    const q = splitPlate(state, p, (r) => p.kind[r] === CRUST.oceanic);
    if (!q) continue;
    // The ocean moves towards the continent, going down beneath it.
    const ocean = norm([0, 0, 0].map((_, i) => now.centroid[p.id][i] - 0.5 * now.contCentroid[p.id][i]));
    setMotion(state, q, norm(cross(ocean, now.contCentroid[p.id])), 0.9 + 0.2 * rand(state), 0.8);
  }
  // Old sea floor far from any trench founders: subduction begins within the ocean (as at Izu-Bonin-Mariana, 52
  // million years ago): the plate splits across its oldest floor, the parts closing on each other.
  const oldArea = new Float64Array(plates.length), oldCen = plates.map(() => [0, 0, 0]);
  const trenchCells = new Float64Array(plates.length), edgeCells = new Float64Array(plates.length);
  for (let c = 0; c < n; c++) {
    const o = owner[c];
    if (o < 0) continue;
    if (state.trench[c]) trenchCells[o]++;
    if (state.boundary[c] !== BOUNDARY.none) edgeCells[o]++;
    const p = plates[o], r = state.ref[c];
    if (p.kind[r] !== CRUST.oceanic || p.age[r] < SUBDUCTION.founderAge) continue;
    const a = mesh.area[c];
    oldArea[o] += a;
    oldCen[o][0] += a * xyz[3 * c]; oldCen[o][1] += a * xyz[3 * c + 1]; oldCen[o][2] += a * xyz[3 * c + 2];
  }
  for (const p of plates.slice()) {
    if (p.id >= oldArea.length || oldArea[p.id] < SUBDUCTION.founderArea * sphere || trenchCells[p.id] > SUBDUCTION.trenchShare * edgeCells[p.id] || (!SUBDUCTION.welded && groupOf(state, p.id) !== p.id)) continue;
    if (rand(state) >= SUBDUCTION.founderChance) continue;
    const through = norm(oldCen[p.id]);
    const t = randomPole(() => rand(state));
    riftPlate(state, p, through, norm(cross(through, t)), -25);
  }
  capture(state);
  // Torques: slab pull towards trenches, ridge push away from ridges.
  const torque = plates.map(() => [0, 0, 0]);
  const edge = new Float64Array(plates.length), slab = new Float64Array(plates.length);
  for (let c = 0; c < n; c++) {
    const pc = owner[c];
    if (pc < 0) continue;
    const b = state.boundary[c];
    if (b === BOUNDARY.none) continue;
    edge[pc]++;
    if (state.trench[c]) slab[pc]++;
    const w = state.trench[c] ? 1 : b === BOUNDARY.divergent ? -0.3 : 0;
    if (!w) continue;
    const x = xyz[3 * c], y = xyz[3 * c + 1], z = xyz[3 * c + 2];
    for (let k = nbrStart[c]; k < nbrStart[c + 1]; k++) {
      const j = nbr[k];
      if (owner[j] === pc || owner[j] < 0) continue;
      const d = norm([xyz[3 * j] - x, xyz[3 * j + 1] - y, xyz[3 * j + 2] - z]);
      const t = torque[pc];
      t[0] += w * (y * d[2] - z * d[1]); t[1] += w * (z * d[0] - x * d[2]); t[2] += w * (x * d[1] - y * d[0]);
    }
  }
  const after = plateStats(state);
  for (const [, members] of groups(state)) {
    const t = [0, 0, 0], o = [0, 0, 0];
    let e = 0, sl = 0, area = 0, cont = 0;
    const cen = [0, 0, 0];
    for (const p of members) {
      e += edge[p.id]; sl += slab[p.id]; area += after.area[p.id]; cont += after.cont[p.id];
      for (let i = 0; i < 3; i++) { t[i] += torque[p.id][i]; o[i] += p.omega[i]; cen[i] += after.cont[p.id] * after.contCentroid[p.id][i]; }
    }
    if (area <= 0) continue;
    const slabShare = e > 0 ? Math.min(1, (2 * sl) / e) : 0;
    // Continents gathering into a supercontinent, or scattering from one.
    if (cont > 0.15 * area && (state.gather || state.scatter)) {
      const c = norm(cen), target = (state.gather ?? state.scatter)!;
      const axis = state.gather ? cross(c, target) : cross(target, c);
      if (Math.hypot(axis[0], axis[1], axis[2]) > 1e-6) { setMotion(state, members, norm(axis), 0.9 + 0.2 * rand(state), 0.7); continue; }
    }
    const tl = Math.hypot(t[0], t[1], t[2]), ol = Math.hypot(o[0], o[1], o[2]);
    const old = ol > 0 ? [o[0] / ol, o[1] / ol, o[2] / ol] : randomPole(() => rand(state));
    const pull = tl > 0 ? [t[0] / tl, t[1] / tl, t[2] / tl] : randomPole(() => rand(state));
    const wobble = randomPole(() => rand(state));
    const axis: V3 = [0.5 * old[0] + 0.45 * pull[0] + 0.15 * wobble[0], 0.5 * old[1] + 0.45 * pull[1] + 0.15 * wobble[1], 0.5 * old[2] + 0.45 * pull[2] + 0.15 * wobble[2]];
    setMotion(state, members, axis, 0.8 + 0.4 * rand(state), slabShare);
  }
  state.nextReorganisation = state.time + 40 + 50 * rand(state);
}

/**
 * Plates fuse as well as split (D170): the Earth keeps about as many plates as it has, small ones captured by a
 * neighbour (the Monterey and Arguello microplates by the Pacific plate, 20 Myr ago) and ridges dying (the Labrador
 * Sea's, 33 Myr ago, Greenland since moving with North America). With more plates moving on their own than a
 * share beyond the planet's setting (`excess`), the smallest moving alone (not made in the last `minAgeMyr`) is
 * welded for good to the neighbour it shares the most edge with, and moves with it. (Before, plates only split: an
 * Earth-like planet's twelve became thirty to fifty, with twice the Earth's ridges and young, shallow sea floor.)
 */
export const CAPTURE = { excess: 2, minAgeMyr: 40 };
function capture(state: TectonicState) {
  const { plates } = state;
  const limit = Math.max(1, Math.round(CAPTURE.excess * state.params.plates));
  for (let guard = 0; guard < plates.length; guard++) {
    const s = plateStats(state);
    const units = new Set<number>();
    for (const p of plates) if (s.area[p.id] > 0) units.add(groupOf(state, p.id));
    if (units.size <= limit) return;
    let pick = -1;
    for (const p of plates) {
      if (!(s.area[p.id] > 0) || groupOf(state, p.id) !== p.id || state.time - state.born[p.id] < CAPTURE.minAgeMyr) continue;
      if (plates.some((q) => q.id !== p.id && groupOf(state, q.id) === p.id)) continue;
      if (pick < 0 || s.area[p.id] < s.area[pick]) pick = p.id;
    }
    if (pick < 0) return;
    const into = neighbourSharingMost(state, pick);
    if (into < 0) return;
    const g = groupOf(state, into);
    state.group[pick] = g; state.weldTime[pick] = CAPTURED;
    plates[pick].omega.set(plates[g].omega);
  }
}

/** Marks the crust either side of a new rift (the cells of each part next to the other) as rifted. */
function markRift(state: TectonicState, p: Plate, q: Plate) {
  const { mesh } = state;
  for (let r = 0; r < mesh.n; r++) {
    if (!q.member[r]) continue;
    for (let k = mesh.nbrStart[r]; k < mesh.nbrStart[r + 1]; k++) {
      const j = mesh.nbr[k];
      if (p.member[j]) { q.tags[r] |= TAG.rift; p.tags[j] |= TAG.rift; }
    }
  }
}
