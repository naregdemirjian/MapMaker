// What the parts of a star map's Territory mode share: its tools, and the small actions several of
// them offer (give stars to a power, try a border setting before saving it, find a power's neighbours).
import { store, type Tool } from '../store.ts';
import type { World } from '../../world-model/world.ts';
import type { ClaimSlot, StarClaim } from '../../temporal-engine/engine.ts';
import { NO_CLAIM } from '../../temporal-engine/engine.ts';
import { isPower, isZone, pairKey, type BorderSettings } from '../../star-borders/settings.ts';
import type { BorderScene } from '../../star-borders/scene.ts';
import { planeToLonLat } from '../../world-model/star-map.ts';
import { lonLatToVec } from '../../geo-kernel/vec.ts';
import * as cmd from '../../domain/commands.ts';
import { type Instant, add } from '../../core-time/index.ts';
import { storedAt, type Recipe, type WaveRecipe, type RetreatRecipe } from '../../star-borders/plan.ts';

export const TERRITORY_TOOLS: Array<{ id: Tool; name: string; key: string; icon: string; hint: string }> = [
  { id: 'select', name: 'Select', key: 'V', icon: '➤', hint: 'Click a star, a territory, a handle or a treaty line to open it. Drag to move the map, wheel to zoom. Right-click a star to give it to a power.' },
  { id: 'claim', name: 'Claim stars', key: 'C', icon: '⚑', hint: 'Click a star, or drag across several, to give them to the power chosen above the map. Hold Alt to release them instead. Keys 1 to 9 choose the power, 0 nobody.' },
  { id: 'handle', name: 'Border handle', key: 'H', icon: '◈', hint: 'Click empty space to place a handle: it pulls the chosen power\'s border out to it, or pushes borders away. Drag a handle to move it.' },
  { id: 'treaty', name: 'Treaty line', key: 'T', icon: '╱', hint: 'Click points to draw a line that borders may not cross; double-click or Enter finishes it, Esc cancels. Drag the points of a selected line to reshape it.' },
  { id: 'wave', name: 'Wave', key: 'W', icon: '◎', hint: 'Click the star an expansion starts from: the power spreads from it star by star, nearest first. In the panel on the right it can be turned into a retreat. Nothing is written until you accept.' },
  { id: 'front', name: 'War front', key: 'F', icon: '➹', hint: 'Drag an arrow from where an attack starts to how far it gets: the stars it passes fall in order. Shift+drag adds another arrow. Nothing is written until you accept.' },
  { id: 'lasso', name: 'Area brush', key: 'B', icon: '✎', hint: 'Draw around an area freehand to give it to a power whatever stars lie in it, or to mark a neutral zone nobody may hold.' },
  { id: 'polygon', name: 'Precise area', key: 'P', icon: '⬠', hint: 'Click the corners of an area; double-click or Enter to finish; Esc to cancel.' },
  { id: 'vertex', name: 'Area points', key: 'E', icon: '◇', hint: 'Drag a corner of a hand-drawn area to correct its shape for all time. Double-click an edge to add a corner; Delete removes the one under the cursor.' },
  { id: 'measure', name: 'Measure', key: 'R', icon: '⟷', hint: 'Click two stars or places to measure between them. Between stars you get the real distance in space as well as the distance on the map.' },
];

export const SLOT_WORDS: Record<ClaimSlot, { name: string; verb: string }> = {
  owner: { name: 'Held by', verb: 'Held' },
  occupier: { name: 'Occupied by', verb: 'Occupied' },
  rival: { name: 'Disputed with', verb: 'Disputed' },
  sphere: { name: 'In the sphere of', verb: 'Sphere' },
};

/** The neutral zones and keep-clear areas of the project, by name. */
export function zonesOf(w: World) {
  return w.all('entity').filter((e) => isZone(e)).sort((a, b) => a.name.localeCompare(b.name));
}

/** Who holds, occupies and disputes a star on the map's date, and whose sphere it is in. */
export function claimOf(starId: string): StarClaim {
  return store.engine && store.layerId ? store.engine.claimOf(store.layerId, starId, store.time) : NO_CLAIM;
}

/**
 * Give stars to a power (or to nobody), or set who occupies or disputes them or whose sphere they
 * are in: recorded the way the "Set up / Change on" choice says. Returns how many stars changed.
 */
export function giveStars(starIds: string[], value: string | null, slot: ClaimSlot = 'owner', quiet = false): number {
  if (!starIds.length || !store.layerId) return 0;
  const r = store.execute((w, e) => cmd.claimStars(w, e, { spaceId: store.spaceId, layerId: store.layerId, starIds, value, slot, mode: store.claimMode() }));
  if (!r) return 0;
  if (!r.changed.length && !quiet) store.toast(starIds.length === 1 ? 'That is already so.' : 'Those stars already are as asked.');
  return r.changed.length;
}

/** The stars of a list that nobody holds on the map's date. */
export function unclaimed(starIds: string[]): string[] {
  if (!store.engine || !store.layerId) return starIds;
  const state = store.engine.claimState(store.layerId, store.time).stars;
  return starIds.filter((id) => !state.get(id)?.owner);
}

/** Make a power, a neutral zone or another entity, and choose it for the tools. */
export function newEntity(name: string, type: string): string | undefined {
  if (!name.trim()) return undefined;
  const id = store.execute((w) => cmd.createEntity(w, { type_id: type, name: name.trim() }));
  if (id) {
    const paints = type === 'polity' || type === 'faction' || type === 'zone';
    store.set({ selection: { kind: 'entity', id }, ...(paints ? { paintValue: id } : {}), ...(type === 'zone' && store.tool !== 'polygon' ? { tool: 'lasso' as Tool } : {}) });
  }
  return id;
}

/**
 * Try border settings on the map without saving them (while a slider or a handle is dragged), or
 * stop trying (null). The map redraws with a quicker, coarser pass until the change is saved.
 */
export function previewBorders(change: ((b: BorderSettings) => void) | null): void {
  if (!change) { if (store.borderPreview) store.set({ borderPreview: null }); return; }
  const b = structuredClone(store.borderSettings);
  change(b);
  store.set({ borderPreview: { layerId: store.layerId, settings: b } });
}

const neighbourCache = new WeakMap<BorderScene, Map<string, string[]>>();

/**
 * The powers whose territory lies beside a power's (touching it, or across the gap they keep), and
 * those it has an agreement with: the ones a gap or a neutral zone can be set for.
 */
export function neighboursOf(scene: BorderScene, id: string): string[] {
  let byPower = neighbourCache.get(scene);
  if (!byPower) neighbourCache.set(scene, (byPower = new Map()));
  const hit = byPower.get(id);
  if (hit) return hit;
  const me = scene.powerById.get(id);
  const out = new Set<string>();
  const b = scene.settings;
  for (const key of Object.keys(b.pairs)) { const [x, y] = key.split('|'); if (x === id && scene.powerById.has(y)) out.add(y); if (y === id && scene.powerById.has(x)) out.add(x); }
  if (me) {
    const h = scene.result.h;
    for (const other of scene.powers) {
      if (other.id === id || out.has(other.id)) continue;
      const gap = (b.pairs[pairKey(id, other.id)]?.gap ?? b.gap) + 2.5 * h;
      const [ax0, ay0, ax1, ay1] = me.territory.bbox, [bx0, by0, bx1, by1] = other.territory.bbox;
      if (ax0 - gap > bx1 || bx0 - gap > ax1 || ay0 - gap > by1 || by0 - gap > ay1) continue;
      // Near enough when any corner of one outline lies within the gap of a corner of the other.
      let near = false;
      for (const ra of me.territory.rings) {
        for (let i = 0; i < ra.length && !near; i += 2) {
          const x = ra[i], y = ra[i + 1];
          if (x < bx0 - gap || x > bx1 + gap || y < by0 - gap || y > by1 + gap) continue;
          for (const rb of other.territory.rings) {
            for (let j = 0; j < rb.length; j += 2) if (Math.abs(rb[j] - x) <= gap && Math.abs(rb[j + 1] - y) <= gap && Math.hypot(rb[j] - x, rb[j + 1] - y) <= gap) { near = true; break; }
            if (near) break;
          }
        }
        if (near) break;
      }
      if (near) out.add(other.id);
    }
  }
  const list = [...out].sort((x, y) => (scene.powerById.get(x)?.name ?? '').localeCompare(scene.powerById.get(y)?.name ?? ''));
  byPower.set(id, list);
  return list;
}

/** How a handle is described in lists and panels. */
export function handleName(w: World, h: { kind: 'pull' | 'push'; power: string | null }): string {
  const who = h.power ? w.get('entity', h.power)?.name ?? 'a power' : null;
  return h.kind === 'pull' ? `Pulls ${who ?? 'a border'} out` : who ? `Pushes ${who} back` : 'Pushes every border away';
}

/** A number written without needless decimals. */
export const tidyNumber = (v: number, digits = 2): string => String(Number(v.toFixed(digits)));

/**
 * Whose ground a place on the star map is on the map's date: by the borders worked out from the
 * stars when they are on, and by what was drawn by hand otherwise (null: nobody's).
 */
export function holderAt(x: number, y: number): string | null {
  const s = store;
  if (!s.world || !s.engine || !s.layerId) return null;
  const drawn = s.engine.valueAtPoint(s.spaceId, s.layerId, lonLatToVec(...planeToLonLat(x, y)), s.time);
  const scene = s.borders;
  if (!scene) return drawn;
  // An area drawn by hand for a neutral zone, or for something that is not a power, is exactly as drawn.
  if (drawn && !isPower(s.world.get('entity', drawn))) return drawn;
  const id = scene.result.ownerAt(x, y);
  return id && !scene.powerById.get(id)?.hidden ? id : null;
}

/** Everything the map knows about who a star belongs to on the map's date, as the entities themselves. */
export function standingOf(star: { id: string; x: number; y: number }) {
  const w = store.world;
  const c = claimOf(star.id);
  const get = (id: string | null) => (id && w ? w.get('entity', id) ?? null : null);
  const owner = get(c.owner);
  return { owner, occupier: get(c.occupier), rival: get(c.rival), sphere: get(c.sphere), inside: owner ? null : get(holderAt(star.x, star.y)) };
}

// ------------------------------------------------------------------ tools that write history

const yearsOn = (t: Instant, n: number): Instant => add(t, Math.round(n * 365.25));
const isP = (id: string | null | undefined): id is string => !!id && isPower(store.world?.get('entity', id));
/** The power chosen above the map ('' when none, or when what is chosen is not a power). */
const powerInHand = (): string => (isP(store.paintValue) ? store.paintValue : '');

export function waveRecipe(power: string, origin: string): WaveRecipe {
  const reach = store.borderSettings.defaults.reach;
  return { kind: 'wave', layerId: store.layerId, start: storedAt(store.time), power, origin, range: Math.round(3 * reach), timing: 'speed', speed: 0.5, end: null, via: 'space', onlyFree: true };
}
export function retreatRecipe(power: string, towards: string): RetreatRecipe {
  return { kind: 'retreat', layerId: store.layerId, start: storedAt(store.time), power, towards, keep: store.borderSettings.defaults.reach, end: storedAt(yearsOn(store.time, 20)), via: 'space', giveTo: null };
}

/** The Wave tool's click on a star: the star a wave starts from, or the one a retreat falls back towards. */
export function waveClick(starId: string): void {
  const g = store.gen?.recipe, owner = claimOf(starId).owner;
  if (g?.kind === 'wave') { store.patchGen({ origin: starId, ...(g.power ? {} : { power: owner ?? powerInHand() }) }); return; }
  if (g?.kind === 'retreat') { store.patchGen({ towards: starId, ...(g.power ? {} : { power: owner ?? powerInHand() }) }); return; }
  // The power chosen above the map spreads; with none chosen, whoever holds the star that was clicked.
  store.startGen(waveRecipe(powerInHand() || (isP(owner) ? owner : ''), starId));
}

/** The War front tool's arrow, once dragged: a new front, or the arrow of the one being planned (replacing it, or added to it). */
export function frontArrow(arrow: [number, number, number, number], another: boolean): void {
  const g = store.gen?.recipe;
  if (g?.kind === 'front') { store.patchGen({ arrows: another ? [...g.arrows, arrow] : [arrow] }); return; }
  const tail = holderAt(arrow[0], arrow[1]), head = holderAt(arrow[2], arrow[3]);
  // The attacker chosen above the map; with none chosen, whoever holds the ground the arrow starts from.
  const attacker = powerInHand() || (isP(tail) ? tail : '');
  store.startGen({ kind: 'front', layerId: store.layerId, start: storedAt(store.time), end: storedAt(yearsOn(store.time, 5)), attacker, defender: isP(head) && head !== attacker ? head : null, arrows: [arrow], via: 'space', width: 0, occupy: false });
}

/** Open one of the tools that start from a power: a retreat, a split, a merger or a change of reach, on the map's date. */
export function startChange(kind: 'wave' | 'retreat' | 'split' | 'merge' | 'reach', powerId: string): void {
  const w = store.world;
  if (!w || !store.layerId) return;
  const start = storedAt(store.time), layerId = store.layerId;
  let recipe: Recipe;
  if (kind === 'wave') recipe = waveRecipe(powerId, '');
  else if (kind === 'retreat') recipe = retreatRecipe(powerId, '');
  else if (kind === 'split') recipe = { kind, layerId, start, from: powerId, stars: [], into: null, name: '', color: cmd.suggestColor(w) };
  else if (kind === 'merge') {
    const other = w.all('entity').filter((e) => isPower(e) && e.id !== powerId).sort((a, b) => a.name.localeCompare(b.name))[0];
    recipe = { kind, layerId, start, a: powerId, b: other?.id ?? '', into: 'a', name: '', color: cmd.suggestColor(w) };
  } else recipe = { kind, layerId, start, power: powerId, reach: Number((store.engine?.claimState(layerId, store.time).reach.get(powerId) ?? store.borderSettings.powers[powerId]?.reach ?? store.borderSettings.defaults.reach).toFixed(1)) };
  store.set({ tool: kind === 'wave' || kind === 'retreat' ? 'wave' : 'select' });
  store.startGen(recipe);
}

/** Open the tool that hands the stars on one side of a treaty line from one power to another. */
export function startCession(lineId: string): void {
  const l = store.borderSettings.lines.find((x) => x.id === lineId), w = store.world;
  if (!l || !w || !store.engine) return;
  // Start from whoever holds most stars on the map just now.
  const counts = new Map<string, number>();
  for (const c of store.engine.claimState(store.layerId, store.time).stars.values()) if (c.owner) counts.set(c.owner, (counts.get(c.owner) ?? 0) + 1);
  const from = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
  store.set({ tool: 'select' });
  store.startGen({ kind: 'cession', layerId: store.layerId, start: storedAt(store.time), line: l.points, from, to: null, side: 1 });
}
