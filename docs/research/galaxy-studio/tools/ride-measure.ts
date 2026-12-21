// Step 3b's measures (D902; the plan, step 3): star systems riding a studio galaxy. Run: node ride-measure.ts [designs]
// 1. Neighbours kept for 1° of winding: of each system's five nearest, how many are still among its five nearest (the
//    plan's mark: 80 %), over many galaxies.
// 2. No held system cut off: twelve realms of 28 systems (as realms.mjs), held, then the galaxy changed every way the
//    studio can (winding, arms more and fewer, the bar, size, pattern number, New random details, where they start and
//    reach, where they lie, fewer systems than the held ones' numbers); a member is cut off if it lies more than three
//    times its realm's own spread from the realm's middle afterwards (realms.mjs's rule).
// 3. Random designs (500 by default), the settings' far ends past nature included: everything finite, every arm drawn
//    inside the galaxy and the 3D's turns, every system placed and named once, realms whole after a random change.
import { galaxyModel, galaxyCatalogue, galaxyDust, noiseSeedOf, type GalaxySettings } from '/home/user/MapMaker/src/space/galaxy.ts';
import { newDesign, designSet, newRandomDetails, summaryOf, liveDesign, armNames, type GalaxyDesign } from '/home/user/MapMaker/src/space/galaxy-design.ts';
import { pinHeld, rideSystems, rideCatalogue, placeSystem, systemIds, type HeldStar, type Placed } from '/home/user/MapMaker/src/space/galaxy-ride.ts';
import { studioShape } from '/home/user/MapMaker/src/space/galaxy-shape.ts';
import { armUniforms, cloudData, starData, volumeParams } from '/home/user/MapMaker/src/space/galaxy-content.ts';
import type { StudioModel } from '/home/user/MapMaker/src/space/galaxy-shape.ts';

const N_DESIGNS = Number(process.argv[2] ?? 500);
const six = { kind: 'invented' as const, seed: 4242, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
const asG = (d: GalaxyDesign): GalaxySettings => ({ kind: 'invented', ...summaryOf(d), v: 2, design: d });
const modelOf = (d: GalaxyDesign) => galaxyModel(asG(d)) as StudioModel;
const placedOf = (d: GalaxyDesign) => new Map(rideSystems(modelOf(d), d).map((s) => [s.id, s]));
let rnd = 12345;
const rand = () => { rnd = (Math.imul(rnd, 1664525) + 1013904223) >>> 0; return rnd / 4294967296; };

/** Five nearest (in the plane) of each of the first `k` systems. */
function nearest(P: Placed[], i: number, n = 5): number[] {
  return P.map((s, j) => [j, Math.hypot(s.p[0] - P[i].p[0], s.p[1] - P[i].p[1])] as const).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, n).map(([j]) => P[j].id);
}
function neighboursKept(a: GalaxyDesign, b: GalaxyDesign, k = 120): number {
  const P = rideSystems(modelOf(a), a).slice(1), Q = rideSystems(modelOf(b), b).slice(1);
  const byId = new Map(Q.map((s, j) => [s.id, j]));
  let kept = 0, tot = 0;
  for (let i = 0; i < Math.min(k, P.length); i++) {
    const before = new Set(nearest(P, i)), after = nearest(Q, byId.get(P[i].id)!);
    for (const id of after) { tot++; if (before.has(id)) kept++; }
  }
  return tot ? kept / tot : 1;
}

/** Twelve realms of 28 (realms.mjs): each round an arm system past 0.3 of the size, with its 27 nearest unclaimed. */
function makeRealms(d: GalaxyDesign, realms = 12, per = 28): { held: HeldStar[]; groups: number[][] } {
  const P = rideSystems(modelOf(d), d).slice(1), claimed = new Set<number>(), groups: number[][] = [];
  const seeds = P.filter((s) => s.key[0] === 'a' && Math.hypot(s.p[0], s.p[1]) > 0.3 * d.dials.size);
  for (let r = 0; groups.length < realms && r < 400 && seeds.length; r++) {
    const c = seeds[Math.floor(rand() * seeds.length)];
    if (claimed.has(c.id)) continue;
    const near = P.filter((s) => !claimed.has(s.id)).map((s) => [s.id, Math.hypot(s.p[0] - c.p[0], s.p[1] - c.p[1])] as const).sort((a, b) => a[1] - b[1]).slice(0, per).map(([id]) => id);
    near.forEach((id) => claimed.add(id));
    groups.push(near);
  }
  return { held: groups.flatMap((g, k) => g.map((id) => ({ id, realm: `holder ${k}` }))), groups };
}
/**
 * Members cut off from their realm after a change, and realms broken. Two rules: realms.mjs's (further than three times
 * the realm's spread from its middle: also counts a realm drawn out along its arm by a large change of winding), and
 * the map's (`apart`: not in one piece as the map draws it, each held system's realm reaching half way to its
 * neighbours: a member further than twice that from all the rest of its realm).
 */
function judge(before: Map<number, Placed>, after: Map<number, Placed>, groups: number[][], size = 50000, systems = 600, size0 = size, systems0 = systems): { cut: number; broken: number; missing: number; moved: number[]; apart: number } {
  let cut = 0, broken = 0, missing = 0, apart = 0;
  const reachOf = (sz: number, n: number) => Math.max(1.2 * sz / 200, (0.9 * 1.2 * sz) / Math.sqrt(Math.max(1, n)));
  const reach = reachOf(size, systems), reach0 = reachOf(size0, systems0);
  const moved: number[] = [];
  for (const g of groups) {
    const q = g.map((id) => after.get(id));
    if (q.some((x) => !x)) { missing += q.filter((x) => !x).length; broken++; continue; }
    const med = (k: 0 | 1) => q.map((x) => x!.p[k]).sort((a, b) => a - b)[g.length >> 1];
    const mx = med(0), my = med(1);
    const p0 = before.get(g[0])!.p, d0 = g.map((id) => Math.hypot(before.get(id)!.p[0] - p0[0], before.get(id)!.p[1] - p0[1])).sort((a, b) => a - b);
    const spread = Math.max(0.04 * size, d0[Math.floor(g.length * 0.8)]);
    let c = 0;
    for (const x of q) { if (Math.hypot(x!.p[0] - mx, x!.p[1] - my) > 3 * spread) c++; }
    for (const id of g) moved.push(Math.hypot(after.get(id)!.p[0] - before.get(id)!.p[0], after.get(id)!.p[1] - before.get(id)!.p[1]));
    cut += c; if (c) broken++;
    // (In one piece? Members outside its largest piece, joined where two members' realms touch, a little more than
    // before, so that one on the edge before is not counted for a step across it; those apart before not counted.)
    apart += Math.max(0, pieces(after, g, reach * 1.25) - pieces(before, g, reach0));
  }
  return { cut, broken, missing, moved, apart };
}
/** How many members lie apart from their realm's largest piece. */
function pieces(at: Map<number, Placed>, g: number[], reach: number): number {
  const seen = new Set<number>(); let best = 0;
  for (const s0 of g) {
    if (seen.has(s0)) continue;
    let n = 0; const q = [s0]; seen.add(s0);
    while (q.length) { const a = at.get(q.pop()!)!.p; n++; for (const j of g) if (!seen.has(j)) { const b = at.get(j)!.p; if (Math.hypot(a[0] - b[0], a[1] - b[1]) <= 2 * reach) { seen.add(j); q.push(j); } } }
    best = Math.max(best, n);
  }
  return g.length - best;
}
/** A change applied as Apply does it: the held systems pinned first. */
function applied(before: GalaxyDesign, change: (d: GalaxyDesign) => GalaxyDesign, held: HeldStar[]): GalaxyDesign {
  const after = change(before);
  return pinHeld(before, modelOf(before), after, modelOf(after), held);
}
const CHANGES: Array<[string, (d: GalaxyDesign) => GalaxyDesign]> = [
  ['winding +1°', (d) => designSet(d, 'winding', d.dials.winding + 1)],
  ['winding 14° -> 30°', (d) => designSet(d, 'winding', 30)],
  ['winding 14° -> 6°', (d) => designSet(d, 'winding', 6)],
  ['a fifth arm', (d) => designSet(d, 'arms', 5)],
  ['eight arms', (d) => designSet(d, 'arms', 8)],
  ['two arms (two taken away)', (d) => designSet(d, 'arms', 2)],
  ['one arm', (d) => designSet(d, 'arms', 1)],
  ['the bar off', (d) => designSet(d, 'bar', 0)],
  ['size × 1.3', (d) => designSet(d, 'size', d.dials.size * 1.3)],
  ['another pattern number', (d) => designSet(d, 'seed', d.seeds.look + 1)],
  ['New random details: arms', (d) => newRandomDetails(d, 3)],
  ['New random details: disc', (d) => newRandomDetails(d, 2)],
  ['arms start further out (no bar)', (d) => designSet(designSet(d, 'bar', 0), 'start', 0.3)],
  ['arms reach 0.7', (d) => designSet(d, 'reach', 0.7)],
  ['systems all on the arms', (d) => designSet(d, 'lie', 0)],
  ['into the middle', (d) => designSet(d, 'clear', 0)],
  ['200 systems (held beyond kept)', (d) => designSet(d, 'systems', 200)],
];

function measureRealms(): void {
  console.log('\n2. Realms (12 of 28 held; each change applied to the galaxy as made, then a second change after the first)');
  let worst = 0, worstStretch = 0;
  for (const seed of [4242, 7, 99, 123456]) {
    const base = newDesign({ ...six, seed }, seed + 1);
    const { held, groups } = makeRealms(base);
    const before = placedOf(base);
    for (const [name, change] of CHANGES) {
      const a = applied(base, change, held), r = judge(before, placedOf(a), groups, a.dials.size, a.map.systems, base.dials.size, base.map.systems);
      // (And a second change after it: realms pinned once stay whole again.)
      const b = applied(a, (d) => designSet(d, 'winding', d.dials.winding + 7), held), r2 = judge(placedOf(a), placedOf(b), groups, b.dials.size, b.map.systems, a.dials.size, a.map.systems);
      worst = Math.max(worst, r.apart + r.missing, r2.apart + r2.missing);
      worstStretch = Math.max(worstStretch, r.cut);
      const med = r.moved.sort((x, y) => x - y)[r.moved.length >> 1] ?? 0;
      if (seed === 4242 || r.apart || r.missing || r2.apart || r2.missing) console.log(`  seed ${seed}, ${name}: apart ${r.apart}, missing ${r.missing} (realms.mjs's rule: ${r.cut} off, ${r.broken}/${groups.length} broken); held moved median ${Math.round(med)} ly; then winding +7°: apart ${r2.apart} (${r2.cut})`);
    }
  }
  console.log(`  worst: ${worst} held systems apart from their realm or missing (realms.mjs's rule, which counts a realm drawn out along its arm: ${worstStretch})`);
}

function measureNeighbours(): void {
  console.log('\n1. Neighbours kept for 1° of winding (five nearest, 120 systems each)');
  const all: number[] = [];
  for (let i = 0; i < 24; i++) {
    const s = { ...six, seed: 1 + Math.floor(rand() * 1e6), arms: 1 + Math.floor(rand() * 8), pitch: 5 + rand() * 34, bar: rand() < 0.6, radiusLy: 5000 + rand() * 150000 };
    const d = newDesign(s, i + 1);
    all.push(neighboursKept(d, designSet(d, 'winding', Math.min(40, d.dials.winding + 1))));
  }
  all.sort((a, b) => a - b);
  console.log(`  24 galaxies wound 5° to 39°: least ${(100 * all[0]).toFixed(0)} %, middle ${(100 * all[12]).toFixed(0)} %, mean ${(100 * all.reduce((a, b) => a + b, 0) / all.length).toFixed(0)} %`);
  for (const w of [5, 8, 14, 22, 30, 39]) {
    const ks: number[] = [];
    for (let i = 0; i < 6; i++) { const d = newDesign({ ...six, seed: 1 + Math.floor(rand() * 1e6), arms: 1 + Math.floor(rand() * 8), pitch: w, bar: rand() < 0.6 }, i + 1); ks.push(neighboursKept(d, designSet(d, 'winding', w + 1))); }
    console.log(`  wound ${w}° (6 galaxies): mean ${(100 * ks.reduce((a, b) => a + b, 0) / ks.length).toFixed(0)} %, least ${(100 * Math.min(...ks)).toFixed(0)} %`);
  }
  const d = newDesign(six, 1);
  console.log(`  the default galaxy: ${(100 * neighboursKept(d, designSet(d, 'winding', 15))).toFixed(0)} %`);
}

function measureRandom(n: number): void {
  console.log(`\n3. ${n} random designs, past nature's ends included`);
  const fails: string[] = [];
  let arms = 0, shown = 0, systems = 0;
  const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
  const t0 = performance.now();
  for (let i = 0; i < n; i++) {
    // (Ends past the tracks too, set straight into the design: the engine must draw them.)
    const edge = (lo: number, hi: number, plo: number, phi: number) => (rand() < 0.25 ? pick([plo, phi, lo, hi]) : lo + rand() * (hi - lo));
    const d = newDesign({ ...six, seed: 1 + Math.floor(rand() * 1e9), systems: Math.floor(edge(0, 5000, 0, 5000)) }, 1 + i);
    d.dials.size = edge(1000, 500000, 250, 1500000);
    d.dials.winding = edge(4, 40, 1, 70);
    d.dials.bar = rand() < 0.5 ? 1 : 0;
    if (!d.dials.bar) d.parts = d.parts.filter((p) => p.type !== 'bar');
    const count = Math.round(edge(1, 8, 0, 24));
    const ap = d.parts.find((p) => p.type === 'arms')!;
    if (count === 0) d.parts = d.parts.filter((p) => p.type !== 'arms');
    else ap.values = { ...ap.values, count, start: edge(0.03, 0.6, 0.01, 0.8), reach: edge(0.4, 1.4, 0.3, 2), ...(rand() < 0.3 ? { roll: 1 + Math.floor(rand() * 5) } : {}) };
    d.map.lie = edge(0, 1, 0, 1); d.map.clear = edge(0, 1, 0, 1);
    const say = (w: string) => fails.push(`design ${i} (${JSON.stringify({ size: d.dials.size, winding: d.dials.winding, bar: d.dials.bar, count, sys: d.map.systems })}): ${w}`);
    try {
      // (The engine itself, at values past the tracks a design is held on when read: its shape, home, systems and names.)
      const m0 = studioShape(d), names = armNames(d, m0.arms.length);
      const m: StudioModel = { ...m0, arms: m0.arms.map((a, k) => ({ ...a, name: names[k] })) };
      m.home = placeSystem(m, d, 0).p;
      const seed = m.ride.noise + 11;
      const nums = [m.radiusLy, m.bulge, m.disc, m.thickness, ...m.home, ...m.arms.flatMap((a) => [a.rRef, a.betaRef, a.pitch, a.from, a.to, a.width, a.weight])];
      if (!nums.every(Number.isFinite)) say('a number of the model not finite');
      arms += m.arms.length;
      m.arms.forEach((a, k) => {
        // (Every arm shows: it starts inside the galaxy, runs outward, and lies within the 3D's six turns.)
        const ra = m.ride.arms[k];
        if (a.from < -4 * 360 + 25 - 1e-6 || a.to > 360 + 360 - 25 + 1e-6 || a.from >= a.to) say(`arm ${k} outside the 3D's turns (${a.from.toFixed(0)} to ${a.to.toFixed(0)})`);
        else if (!(ra.r0 < m.radiusLy && ra.r1 > ra.r0)) say(`arm ${k} not inside the galaxy (${ra.r0.toFixed(0)} to ${ra.r1.toFixed(0)}, galaxy ${m.radiusLy.toFixed(0)})`);
        else shown++;
      });
      const cat = rideCatalogue(m, d);
      systems += cat.stars.length;
      if (cat.stars.length !== 1 + systemIds(d).length) say('not every system placed');
      if (!cat.stars.every((s) => [s.x, s.y, s.z, s.dist].every(Number.isFinite))) say('a system not placed');
      if (new Set(cat.stars.map((s) => s.name)).size !== cat.stars.length) say('two systems with one name');
      const far = Math.max(m.radiusLy, ...m.ride.arms.map((a) => a.r1)) * 1.25;
      const out = cat.stars.filter((s) => Math.hypot(s.x, s.y) > far);
      if (out.length) say(`${out.length} systems far outside the galaxy (${Math.round(Math.hypot(out[0].x, out[0].y))} ly, its edge ${Math.round(far / 1.25)})`);
      const p = volumeParams(m), u = armUniforms(m);
      if (!JSON.stringify(p).match(/^[^N]*$/) || ![...u.a, ...u.b].every(Number.isFinite)) say('the 3D given a number not finite');
      if (![...starData(m, seed, 2000)].every(Number.isFinite) || ![...cloudData(m, seed)].every(Number.isFinite) || ![...galaxyDust(m, 2000, 5).points].every(Number.isFinite)) say('stars, clouds or glow not finite');
      // (A random change with realms held: none cut off.)
      // (Then as kept: held on the tracks, a random change with realms held, none cut off.)
      const dl = liveDesign(asG(d))!;
      if (dl.map.systems >= 60 && count >= 1) {
        const { held, groups } = makeRealms(dl, 4, 12);
        if (groups.length) {
          const [cname, change] = pick(CHANGES);
          const a = applied(dl, change, held), r = judge(placedOf(dl), placedOf(a), groups, a.dials.size, a.map.systems, dl.dials.size, dl.map.systems);
          if (r.missing || r.apart) { say(`${cname}: ${r.apart} held apart from their realm, ${r.missing} missing`);}
        }
      }
    } catch (e) { say(`broke: ${(e as Error).stack?.split('\n').slice(0, 3).join(' ')}`); }
  }
  console.log(`  ${n} designs in ${((performance.now() - t0) / 1000).toFixed(1)} s: ${arms} arms, ${shown} shown; ${systems} systems; ${fails.length} faults`);
  for (const f of fails.slice(0, 20)) console.log(`  ${f}`);
}

if (!process.env.ONLY_RANDOM) { measureNeighbours(); measureRealms(); }
measureRandom(N_DESIGNS);
