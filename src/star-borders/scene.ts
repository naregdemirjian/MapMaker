// The borders of a star map at one moment: gathers who holds what from the project (claims, drawn
// areas, border settings) and asks the generator for the shapes. Results are kept and reused until
// something they depend on changes, so scrubbing through time between changes costs nothing.
import type { World } from '../world-model/world.ts';
import type { Engine, ClaimState } from '../temporal-engine/engine.ts';
import type { Instant } from '../core-time/index.ts';
import { isStarMap, lonLatToPlane, starMapSettings } from '../world-model/star-map.ts';
import { starScene, type Star } from '../world-model/stars.ts';
import { borderSettings, shapeOf, inForce, isPower, isZone, type BorderSettings, type Handle, type TreatyLine } from './settings.ts';
import { generateBorders, grownRings, type BorderInput, type BorderResult, type GenArea, type GenPower, type GenStar, type Territory, type Strip, type Zone } from './generate.ts';
import type { Ring } from './grid.ts';
import { planClaims, NEW_POWER, type PlanView } from './plan.ts';
import type { EntityRow } from '../world-model/schema.ts';

export interface ScenePower { id: string; name: string; color: string; hidden: boolean; territory: Territory; stars: number }
export interface SceneZone extends Zone { name: string; color: string }
export interface SceneAlliance { id: string; name: string; color: string; rings: Ring[]; top: [number, number] | null }

export interface BorderScene {
  layerId: string;
  settings: BorderSettings;
  /** Who holds each star at this moment. */
  claims: ClaimState;
  result: BorderResult;
  /** Every power with territory, by name. */
  powers: ScenePower[];
  powerById: Map<string, ScenePower>;
  strips: Strip[];
  zones: SceneZone[];
  /** The outer edge of each sphere of influence. */
  spheres: Array<{ power: string; rings: Ring[] }>;
  alliances: SceneAlliance[];
  /** The edge of known space, and the stars inside it (null: the map does not show known space). */
  knownEdge: Ring[];
  knownStars: Set<string> | null;
  /** The names and colours of sectors, by star group. */
  sectors: Map<string, { name: string; color: string }>;
  /** Handles and treaty lines in force at this moment. */
  handles: Handle[];
  lines: TreatyLine[];
  /** Changes whenever any shape here does (the drawing code keeps its paths by it). */
  key: string;
}

export interface BorderSceneOptions {
  /** Border settings to use instead of the stored ones (a slider being dragged, not yet saved). */
  settings?: BorderSettings | null;
  /** 2: a quicker, coarser pass. */
  coarse?: number;
  /** A plan being looked at before it is accepted: its changes are laid over the recorded history. */
  plan?: PlanView | null;
}

/** The reach of one star: its own value or its holder's, times what its rank adds. */
export function starReach(b: BorderSettings, star: Pick<Star, 'id' | 'rank'>, powerId: string, dated?: Map<string, number>): number {
  return (b.stars[star.id]?.reach ?? dated?.get(powerId) ?? shapeOf(b, powerId).reach) * (b.rankReach[star.rank] ?? 1);
}

interface Kept { quick: Map<string, BorderScene>; byContent: Map<string, BorderScene>; memo: Map<string, Float32Array>; serial: number }
const kept = new WeakMap<World, Kept>();
const keptOf = (w: World): Kept => { let k = kept.get(w); if (!k) kept.set(w, (k = { quick: new Map(), byContent: new Map(), memo: new Map(), serial: 0 })); return k; };
/** (D672) A world that is a look at another (World.withRows) keeps its borders with that one's: what is the same in both is worked out once. */
export function sameBorders(of: World, look: World): void { kept.set(look, keptOf(of)); }

/**
 * The borders of a star map's territory layer at time t, or null when the layer is not a star map's
 * or its borders are switched off (then only areas drawn by hand show, as on a planet).
 */
export function borderScene(world: World, engine: Engine, spaceId: string, layerId: string, t: Instant, opts: BorderSceneOptions = {}): BorderScene | null {
  const space = world.get('map_space', spaceId), layer = world.get('layer', layerId);
  if (!space || !layer || layer.space_id !== spaceId || layer.kind !== 'partition' || !isStarMap(space)) return null;
  const b = opts.settings ?? borderSettings(layer);
  if (!b.on) return null;
  const k = keptOf(world);
  const coarse = opts.coarse ?? 1;
  const pv = opts.plan && opts.plan.plan.recipe.layerId === layerId ? opts.plan : null;
  // (The engine's number too: two timelines beside each other hold their stars each in their own way.)
  const quickKey = opts.settings ? '' : `${world.revision}|${engine.revision}|${layerId}|${t.day}|${t.ms}|${coarse}|${pv ? `${pv.plan.key}|${pv.replaces ?? ''}` : ''}`;
  if (quickKey) { const hit = k.quick.get(quickKey); if (hit) return hit; }

  const scene = starScene(world, spaceId);
  let claims = engine.claimState(layerId, t, pv?.replaces ?? undefined);
  if (pv) claims = planClaims(claims, pv.plan, t);
  const entities = new Map(world.all('entity').map((e) => [e.id, e]));
  if (pv?.plan.newPower) entities.set(NEW_POWER, { id: NEW_POWER, type_id: 'polity', name: pv.plan.newPower.name, color: pv.plan.newPower.color } as EntityRow);
  const handles = b.handles.filter((h) => inForce(h, t) && (h.power === null || isPower(entities.get(h.power))));
  const lines = b.lines.filter((l) => inForce(l, t));
  const alliances = b.alliances.filter((a) => inForce(a, t));

  // Held stars. With the map's slice on, borders are worked out from the held stars in the map's
  // layer alone (see star-map.ts); the others stay held, and keep their rings, but claim no space.
  const cfg = starMapSettings(space);
  const slice = cfg?.slice ? [cfg.slabHeight, cfg.slabReach] : null;
  const stars: GenStar[] = [];
  const holders = new Map<string, number>();
  const sectorOf = (id: string): string | null => scene.groupsOf.get(id)?.find((g) => g.style.sector)?.id ?? null;
  for (const [id, c] of claims.stars) {
    const s = scene.byId.get(id);
    if (!s || !c.owner || !isPower(entities.get(c.owner))) continue;
    holders.set(c.owner, (holders.get(c.owner) ?? 0) + 1);
    if (slice && Math.abs(s.height - slice[0]) > slice[1] + 1e-9) continue;
    stars.push({
      id, x: s.x, y: s.y, power: c.owner, reach: starReach(b, s, c.owner, claims.reach), strength: b.stars[id]?.strength ?? 1,
      occupier: c.occupier && isPower(entities.get(c.occupier)) ? c.occupier : null,
      rival: c.rival && isPower(entities.get(c.rival)) ? c.rival : null,
      sector: sectorOf(id),
    });
  }

  // Areas drawn by hand: every parcel given to a power or marked as kept clear.
  const areas: GenArea[] = [];
  const arr = world.arrangement(spaceId);
  let areaKey = '';
  for (const [face, st] of engine.partitionState(spaceId, layerId, t)) {
    const e = st.value ? entities.get(st.value) : null;
    if (!e || !(isPower(e) || isZone(e))) continue;
    const rings = arr.faceRingsLonLat(face).map((r) => {
      const out = new Float64Array(r.length * 2);
      r.forEach(([lon, lat], i) => { const p = lonLatToPlane(lon, lat); out[i * 2] = p[0]; out[i * 2 + 1] = p[1]; });
      return out;
    });
    if (!rings.length) continue;
    areas.push({ owner: e.id, zone: isZone(e), rings });
    areaKey += `${face}:${e.id};`;
    if (isPower(e) && !holders.has(e.id)) holders.set(e.id, 0);
  }

  const powers: GenPower[] = [...holders.keys()].sort().map((id) => { const shape = shapeOf(b, id); return { id, ...shape, reach: claims.reach.get(id) ?? shape.reach }; });
  const input: BorderInput = {
    powers, stars,
    handles: handles.map((h) => ({ x: h.x, y: h.y, power: h.power, kind: h.kind, radius: h.radius })),
    lines: lines.map((l) => ({ points: l.points, powers: l.powers })),
    areas, gap: b.gap, pairs: new Map(Object.entries(b.pairs)), coarse,
  };
  const names = powers.map((p) => { const e = entities.get(p.id)!; return [p.id, e.name, e.color, b.powers[p.id]?.hidden ? 1 : 0, b.powers[p.id]?.sphere ?? 0, b.powers[p.id]?.known ?? 0]; });
  const contentKey = JSON.stringify([
    layerId, arr.revision, areaKey, { ...input, areas: 0, pairs: Object.entries(b.pairs) }, names, alliances, b.known,
    [...claims.stars].filter(([, c]) => c.sphere).map(([id, c]) => [id, c.sphere]),
    scene.groups.filter((g) => g.style.sector).map((g) => [g.id, g.name, g.color]),
    handles, lines, b.rings, b.names, b.rankReach, b.defaults, slice,
  ]);
  let out = k.byContent.get(contentKey);
  if (!out) {
    const result = generateBorders(input, k.memo);
    const list: ScenePower[] = [];
    for (const p of powers) {
      const e = entities.get(p.id)!, territory = result.territories.get(p.id);
      if (territory) list.push({ id: p.id, name: e.name, color: e.color, hidden: !!b.powers[p.id]?.hidden, territory, stars: holders.get(p.id) ?? 0 });
    }
    list.sort((x, y) => x.name.localeCompare(y.name) || (x.id < y.id ? -1 : 1));
    const powerById = new Map(list.map((p) => [p.id, p]));

    // Spheres of influence: so far beyond the border, plus every star marked as being in the sphere.
    const sphereStars = new Map<string, Array<{ x: number; y: number; r: number }>>();
    for (const [id, c] of claims.stars) {
      const s = scene.byId.get(id);
      if (!s || !c.sphere || !isPower(entities.get(c.sphere)) || c.owner === c.sphere) continue;
      if (slice && Math.abs(s.height - slice[0]) > slice[1] + 1e-9) continue;
      const l = sphereStars.get(c.sphere) ?? [];
      l.push({ x: s.x, y: s.y, r: starReach(b, s, c.sphere, claims.reach) });
      sphereStars.set(c.sphere, l);
    }
    const spheres: BorderScene['spheres'] = [];
    for (const id of [...new Set([...list.map((p) => p.id), ...sphereStars.keys()])].sort()) {
      const grow = b.powers[id]?.sphere ?? 0, discs = sphereStars.get(id) ?? [], own = powerById.get(id)?.territory.rings ?? [];
      if (b.powers[id]?.hidden || (!(grow > 0 && own.length) && !discs.length)) continue;
      const rings = grownRings(grow > 0 ? own : [], discs, grow, 0, result.h);
      if (rings.length) spheres.push({ power: id, rings });
    }

    // Known space: everything within a power's charted distance of a star it holds.
    let knownEdge: Ring[] = [], knownStars: Set<string> | null = null;
    if (b.known) {
      const discs: Array<{ x: number; y: number; r: number }> = [];
      for (const s of stars) {
        const r = b.powers[s.power]?.known ?? 0;
        if (r > 0 && (b.known === 'all' || b.known === s.power)) discs.push({ x: s.x, y: s.y, r });
      }
      if (discs.length) {
        knownEdge = grownRings([], discs, 0, 0, result.h);
        knownStars = new Set();
        for (const s of scene.stars) if (discs.some((d) => Math.hypot(s.x - d.x, s.y - d.y) <= d.r)) knownStars.add(s.id);
      }
    }

    // Alliances: one outline round all the members, a little outside their own borders.
    const allied: SceneAlliance[] = [];
    for (const a of alliances) {
      const rings = a.members.flatMap((m) => (powerById.get(m)?.hidden ? [] : powerById.get(m)?.territory.rings ?? []));
      if (!rings.length) continue;
      let bridge = 0;
      for (const m of a.members) for (const n of a.members) if (m < n) bridge = Math.max(bridge, (b.pairs[`${m}|${n}`]?.gap ?? b.gap) / 2);
      const offset = Math.max(0.12 * b.defaults.reach, 1.2 * result.h);
      const outline = grownRings(rings, [], bridge + offset + result.h, bridge + result.h, result.h);
      let top: [number, number] | null = null;
      for (const r of outline) for (let i = 0; i < r.length; i += 2) if (!top || r[i + 1] > top[1]) top = [r[i], r[i + 1]];
      allied.push({ id: a.id, name: a.name, color: a.color, rings: outline, top });
    }

    const zones: SceneZone[] = result.zones.map((z) => ({ ...z, name: entities.get(z.id)?.name ?? '', color: entities.get(z.id)?.color ?? '#9aa3b5' }));
    const sectors = new Map(scene.groups.filter((g) => g.style.sector).map((g) => [g.id, { name: g.name, color: g.color }]));
    out = {
      layerId, settings: b, claims, result, powers: list, powerById, strips: result.strips, zones, spheres, alliances: allied,
      knownEdge, knownStars, sectors, handles, lines, key: `${layerId}#${++k.serial}`,
    };
    if (k.byContent.size >= 8) k.byContent.delete(k.byContent.keys().next().value!);
    k.byContent.set(contentKey, out);
  } else if (out.claims !== claims || out.settings !== b) {
    // The same shapes, seen from another moment or after an unrelated change: refresh what is cheap.
    out = { ...out, claims, settings: b, handles, lines };
    k.byContent.set(contentKey, out);
  }
  if (quickKey) {
    if (k.quick.size >= 24) k.quick.delete(k.quick.keys().next().value!);
    k.quick.set(quickKey, out);
  }
  return out;
}

/** Whose territory a place on a star map is in at time t: by the generated borders when they are on (null: nobody's). */
export function territoryAt(world: World, engine: Engine, spaceId: string, layerId: string, x: number, y: number, t: Instant): string | null | undefined {
  const scene = borderScene(world, engine, spaceId, layerId, t);
  if (!scene) return undefined;
  const id = scene.result.ownerAt(x, y);
  return id && !scene.powerById.get(id)?.hidden ? id : null;
}
