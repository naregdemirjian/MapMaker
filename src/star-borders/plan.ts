// Tools that write history for you. Each takes a short recipe (a power, a starting star, dates…) and
// works out a plan: which stars change hands, and when. Nothing here changes the project: a plan can
// be shown on the map and played before it is accepted, and only accepting it writes one event (see
// applyPlan in domain/commands.ts). The recipe is kept with that event, so the tool can be run again.
import type { World } from '../world-model/world.ts';
import { type Engine, type ClaimState, type StarClaim, type ClaimSlot, hashText } from '../temporal-engine/engine.ts';
import { type Instant, compare, addMs, diffMs, instant, fromStore, toStore, MS_PER_DAY } from '../core-time/index.ts';
import { starScene, starDistance, type Star } from '../world-model/stars.ts';
import { starMapSettings } from '../world-model/star-map.ts';
import { routeScene, routeLinks } from '../world-model/routes.ts';
import { borderSettings, isPower, clampTo, type EventChangeLook } from './settings.ts';

/** Stands in for a power that a plan will create when it is accepted (a split or a merger into a new power). */
export const NEW_POWER = 'plan:new-power';
export const DAYS_PER_YEAR = 365.25;

export type StoredAt = [number, number];
interface RecipeBase { layerId: string; start: StoredAt }
/** Spread from a star: nearest stars first, as far as `range`, at a speed or finishing by a date. */
export interface WaveRecipe extends RecipeBase { kind: 'wave'; power: string; origin: string; range: number; timing: 'speed' | 'end'; speed: number; end: StoredAt | null; via: 'space' | 'lanes'; onlyFree: boolean }
/** The wave in reverse: the power lets go of its furthest stars first, falling back towards one star. */
export interface RetreatRecipe extends RecipeBase { kind: 'retreat'; power: string; towards: string; keep: number; end: StoredAt; via: 'space' | 'lanes'; giveTo: string | null }
/** A war front: the defender's stars fall in the order the arrows reach them. */
export interface FrontRecipe extends RecipeBase { kind: 'front'; attacker: string; defender: string | null; arrows: Array<[number, number, number, number]>; end: StoredAt; via: 'space' | 'lanes'; width: number; occupy: boolean }
/** Everything one power holds on one side of a line goes to another. */
export interface CessionRecipe extends RecipeBase { kind: 'cession'; line: Array<[number, number]>; from: string; to: string | null; side: 1 | -1 }
/** Stars break away as a new power (or join an existing one). */
export interface SplitRecipe extends RecipeBase { kind: 'split'; from: string | null; stars: string[]; into: string | null; name: string; color: string }
/** Two powers become one: either of them, or a new power. */
export interface MergeRecipe extends RecipeBase { kind: 'merge'; a: string; b: string; into: 'a' | 'b' | 'new'; name: string; color: string }
/** A power's reach changes on a date; no star changes hands. */
export interface ReachRecipe extends RecipeBase { kind: 'reach'; power: string; reach: number | null }
export type Recipe = WaveRecipe | RetreatRecipe | FrontRecipe | CessionRecipe | SplitRecipe | MergeRecipe | ReachRecipe;
export const RECIPE_KINDS = ['wave', 'retreat', 'front', 'cession', 'split', 'merge', 'reach'] as const;

export interface PlanStep { at: Instant; stars: string[]; slot: ClaimSlot; value: string | null }
export interface PlanReach { at: Instant; power: string; reach: number | null }

export interface ChangePlan {
  recipe: Recipe;
  /** The event this becomes: its name and type, when it starts and (if it takes time) ends. */
  name: string; type: string;
  start: Instant; end: Instant | null;
  steps: PlanStep[];
  reach: PlanReach[];
  /** How the change looks, where the tool has a view on it (a front sweeps along its arrows). */
  look: EventChangeLook;
  /** A power to create on accepting (steps name it as NEW_POWER). */
  newPower: { name: string; color: string } | null;
  /** The stars in the order they change, each once, for marking on the map. */
  order: Array<{ star: string; at: Instant; value: string | null; slot: ClaimSlot }>;
  /** Why the plan does nothing, in words for the person using the tool ('' when it does something). */
  problem: string;
  key: string;
}

/** A plan being looked at before it is accepted. `replaces`: the event a re-run stands in for. */
export interface PlanView { plan: ChangePlan; replaces: string | null }

const at = (s: StoredAt): Instant => fromStore(s[0], s[1]);

/** A moment part of the way from start to end, on a whole day when the span is long enough for days to be the natural unit. */
function between(start: Instant, end: Instant, f: number): Instant {
  const span = diffMs(start, end);
  if (!(span > 0)) return start;
  let t = addMs(start, Math.round(span * Math.max(0, Math.min(1, f))));
  if (span >= 90 * MS_PER_DAY && t.ms) t = instant(t.day + (t.ms >= MS_PER_DAY / 2 ? 1 : 0), 0);
  if (compare(t, start) < 0) return start;
  return compare(t, end) > 0 ? end : t;
}

/**
 * Real distances from some stars to every star: straight through space, or travelling along routes
 * only (`lanes`: the pairs of stars a route joins; stars no route reaches are left out).
 */
export function starDistances(stars: Star[], from: Star[], via: 'space' | 'lanes', lanes: Array<[string, string]>): Map<string, number> {
  const out = new Map<string, number>();
  if (!from.length) return out;
  if (via === 'space') {
    for (const s of stars) { let d = Infinity; for (const f of from) d = Math.min(d, starDistance(f, s)); out.set(s.id, d); }
    return out;
  }
  const byId = new Map(stars.map((s) => [s.id, s]));
  const next = new Map<string, Array<[string, number]>>();
  for (const [a, b] of lanes) {
    const sa = byId.get(a), sb = byId.get(b);
    if (!sa || !sb) continue;
    const d = starDistance(sa, sb);
    (next.get(a) ?? next.set(a, []).get(a)!).push([b, d]);
    (next.get(b) ?? next.set(b, []).get(b)!).push([a, d]);
  }
  const open = new Map<string, number>(from.map((f) => [f.id, 0]));
  while (open.size) {
    let best = '', bd = Infinity;
    for (const [id, d] of open) if (d < bd || (d === bd && id < best)) { best = id; bd = d; }
    open.delete(best);
    out.set(best, bd);
    for (const [to, d] of next.get(best) ?? []) {
      if (out.has(to)) continue;
      const nd = bd + d;
      if (nd < (open.get(to) ?? Infinity)) open.set(to, nd);
    }
  }
  return out;
}

/** Which side of a line a point is on: 1 to the left of the way the line was drawn, -1 to the right (by its nearest stretch). */
export function sideOfLine(line: Array<[number, number]>, x: number, y: number): 1 | -1 {
  let best = Infinity, side: 1 | -1 = 1;
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, ay] = line[i], [bx, by] = line[i + 1];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    if (!len2) continue;
    let f = ((x - ax) * dx + (y - ay) * dy) / len2;
    // The first and last stretches carry on beyond the line's ends.
    if (i > 0 && f < 0) f = 0;
    if (i + 2 < line.length && f > 1) f = 1;
    const px = ax + f * dx, py = ay + f * dy, d = (x - px) ** 2 + (y - py) ** 2;
    if (d < best) { best = d; side = dx * (y - ay) - dy * (x - ax) >= 0 ? 1 : -1; }
  }
  return side;
}

/** Work out what a recipe does on the map as it stands (leaving out the event a re-run replaces). */
export function buildPlan(world: World, engine: Engine, spaceId: string, recipe: Recipe, replaces: string | null = null): ChangePlan {
  const start = at(recipe.start);
  const plan: ChangePlan = { recipe, name: '', type: 'general', start, end: null, steps: [], reach: [], look: {}, newPower: null, order: [], problem: '', key: '' };
  const fail = (why: string): ChangePlan => ({ ...plan, steps: [], reach: [], order: [], problem: why, key: hashText(JSON.stringify(recipe) + why) });
  const space = world.get('map_space', spaceId), layer = world.get('layer', recipe.layerId);
  const cfg = starMapSettings(space);
  if (!space || !cfg || !layer || layer.space_id !== spaceId) return fail('This only works on a star map.');
  const scene = starScene(world, spaceId);
  const settings = borderSettings(layer);
  const claims = engine.claimState(recipe.layerId, start, replaces ?? undefined).stars;
  const ownerOf = (id: string): string | null => claims.get(id)?.owner ?? null;
  const power = (id: string | null): { id: string; name: string } | null => { const e = id ? world.get('entity', id) : null; return e && isPower(e) ? e : null; };
  const locked = (id: string | null): boolean => !!id && !!settings.powers[id]?.locked;
  const lockedWords = (name: string): string => `"${name}" is locked. Unlock it in the list of powers first.`;
  const held = (id: string): Star[] => scene.stars.filter((s) => ownerOf(s.id) === id);
  /** The pairs of stars joined by a route open on the day the plan starts (every kind of route counts, jumps included). */
  const links = (): Array<[string, string]> => routeLinks(routeScene(world, spaceId).routes, start);

  /** Owner changes, each star with its moment; a star that is occupied or disputed has that cleared with it. */
  const moves: Array<{ star: string; at: Instant; value: string | null; slot: ClaimSlot }> = [];
  const give = (star: string, when: Instant, value: string | null): void => {
    moves.push({ star, at: when, value, slot: 'owner' });
    const c: StarClaim | undefined = claims.get(star);
    if (c?.occupier) moves.push({ star, at: when, value: null, slot: 'occupier' });
    if (c?.rival) moves.push({ star, at: when, value: null, slot: 'rival' });
  };
  const finish = (): ChangePlan => {
    moves.sort((a, b) => compare(a.at, b.at) || (a.slot === b.slot ? 0 : a.slot === 'owner' ? -1 : b.slot === 'owner' ? 1 : a.slot < b.slot ? -1 : 1) || (a.star < b.star ? -1 : a.star > b.star ? 1 : 0));
    const steps: PlanStep[] = [];
    for (const m of moves) {
      const last = steps[steps.length - 1];
      if (last && compare(last.at, m.at) === 0 && last.slot === m.slot && last.value === m.value) last.stars.push(m.star);
      else steps.push({ at: m.at, stars: [m.star], slot: m.slot, value: m.value });
    }
    const seen = new Set<string>();
    plan.order = moves.filter((m) => {
      if (!(m.slot === 'owner' || (m.slot === 'occupier' && m.value !== null)) || seen.has(m.star)) return false;
      seen.add(m.star);
      return true;
    });
    plan.steps = steps;
    const last = [...steps.map((s) => s.at), ...plan.reach.map((r) => r.at)].reduce<Instant>((m, t) => (compare(t, m) > 0 ? t : m), start);
    if (!plan.end && compare(last, start) > 0) plan.end = last;
    // A change that takes time moves the whole while: each star's border is on its way from the moment the one before it fell.
    if (plan.end && plan.look.ease === 'linear' && plan.look.days === undefined) plan.look = { ...plan.look, days: Math.max(1, Math.ceil(diffMs(start, plan.end) / MS_PER_DAY)) };
    if (!steps.length && !plan.reach.length && !plan.problem) plan.problem = 'Nothing would change.';
    plan.key = hashText(JSON.stringify([recipe, plan.name, steps.map((s) => [s.at.day, s.at.ms, s.stars, s.slot, s.value]), plan.reach.map((r) => [r.at.day, r.at.ms, r.power, r.reach]), plan.newPower, plan.problem]));
    return plan;
  };

  if (recipe.kind === 'wave') {
    const who = power(recipe.power), origin = scene.byId.get(recipe.origin);
    if (!who) return fail('Choose the power that expands.');
    if (!origin) return fail('Click the star the expansion starts from.');
    if (locked(who.id)) return fail(lockedWords(who.name));
    const dist = starDistances(scene.stars, [origin], recipe.via, links());
    const range = Math.max(0, recipe.range);
    const reached = scene.stars
      .filter((s) => (dist.get(s.id) ?? Infinity) <= range)
      .filter((s) => { const o = ownerOf(s.id); return o !== who.id && (recipe.onlyFree ? o === null : !locked(o)); })
      .map((s) => ({ s, d: dist.get(s.id)! }))
      .sort((a, b) => a.d - b.d || (a.s.id < b.s.id ? -1 : 1));
    plan.name = `${who.name} expands from ${origin.name}`;
    plan.type = reached.some((r) => ownerOf(r.s.id)) ? 'conquest' : 'general';
    plan.look = { ease: 'linear' };
    if (!reached.length) return fail(recipe.via === 'lanes' && dist.size <= 1 ? `No routes lead away from ${origin.name}. Draw routes in Stars mode, or let the wave spread freely.` : `No ${recipe.onlyFree ? 'unclaimed ' : ''}stars within ${range} light-years of ${origin.name}.`);
    // The clock starts at the edge of what the power already holds, so the first star is one stride
    // away and not the whole way out from the starting star.
    const far = reached[reached.length - 1].d;
    const edge = held(who.id).map((s) => dist.get(s.id) ?? Infinity).filter((d) => d < reached[0].d).reduce((m, d) => Math.max(m, d), 0);
    let end: Instant;
    if (recipe.timing === 'end') {
      if (!recipe.end || compare(at(recipe.end), start) <= 0) return fail('The date it finishes by must be after the date it starts.');
      end = at(recipe.end);
    } else {
      if (!(recipe.speed > 0)) return fail('Give a speed above zero.');
      end = addMs(start, Math.round(((far - edge) / recipe.speed) * DAYS_PER_YEAR * MS_PER_DAY));
    }
    for (const r of reached) give(r.s.id, far > edge ? between(start, end, (r.d - edge) / (far - edge)) : start, who.id);
    return finish();
  }

  if (recipe.kind === 'retreat') {
    const who = power(recipe.power), towards = scene.byId.get(recipe.towards);
    if (!who) return fail('Choose the power that falls back.');
    if (!towards) return fail('Click the star it falls back towards.');
    if (locked(who.id)) return fail(lockedWords(who.name));
    const to = recipe.giveTo ? power(recipe.giveTo) : null;
    if (recipe.giveTo && (!to || to.id === who.id)) return fail('Choose who takes the stars it leaves, or nobody.');
    if (to && locked(to.id)) return fail(lockedWords(to.name));
    const end = at(recipe.end);
    if (compare(end, start) <= 0) return fail('The date it ends must be after the date it starts.');
    const dist = starDistances(scene.stars, [towards], recipe.via, links());
    const left = held(who.id).map((s) => ({ s, d: dist.get(s.id) ?? Infinity })).filter((r) => r.d > Math.max(0, recipe.keep) && r.s.id !== towards.id)
      .sort((a, b) => b.d - a.d || (a.s.id < b.s.id ? -1 : 1));
    plan.name = `${who.name} falls back to ${towards.name}`;
    plan.type = 'collapse';
    plan.look = { ease: 'linear' };
    plan.end = end;
    if (!left.length) return fail(`${who.name} holds no stars further than ${recipe.keep} light-years from ${towards.name}.`);
    // Stars no lane reaches go first; the rest in order of distance, the nearest of them on the last day.
    const finite = left.filter((r) => Number.isFinite(r.d));
    const far = finite.length ? finite[0].d : 0, near = finite.length ? finite[finite.length - 1].d : 0;
    // The border starts to draw back on the first day and lets go of the furthest star a step later.
    const step = (far - near) / Math.max(1, finite.length);
    for (const r of left) give(r.s.id, !Number.isFinite(r.d) ? start : far > near ? between(start, end, (far + step - r.d) / (far + step - near)) : end, to?.id ?? null);
    return finish();
  }

  if (recipe.kind === 'front') {
    const attacker = power(recipe.attacker), defender = recipe.defender ? power(recipe.defender) : null;
    if (!attacker) return fail('Choose the attacker.');
    if (recipe.defender && (!defender || defender.id === attacker.id)) return fail('Choose the defender.');
    if (locked(attacker.id)) return fail(lockedWords(attacker.name));
    const arrows = recipe.arrows.filter((a) => Math.hypot(a[2] - a[0], a[3] - a[1]) > 1e-6);
    if (!arrows.length) return fail('Drag an arrow on the map: from where the attack starts to how far it gets.');
    const end = at(recipe.end);
    if (compare(end, start) <= 0) return fail('The date the war ends must be after the date it starts.');
    const targets: Array<{ s: Star; f: number }> = [];
    for (const s of scene.stars) {
      const o = ownerOf(s.id);
      if (!o || o === attacker.id || (defender ? o !== defender.id : false) || locked(o)) continue;
      let f = Infinity;
      for (const [x1, y1, x2, y2] of arrows) {
        const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
        const along = ((s.x - x1) * dx + (s.y - y1) * dy) / len, across = Math.abs((s.x - x1) * dy - (s.y - y1) * dx) / len;
        if (along < 0 || along > len || (recipe.width > 0 && across > recipe.width / 2)) continue;
        f = Math.min(f, along / len);
      }
      if (Number.isFinite(f)) targets.push({ s, f });
    }
    plan.name = defender ? `${attacker.name} advances on ${defender.name}` : `${attacker.name} advances`;
    plan.type = 'war';
    plan.end = end;
    const mean = arrows.reduce((m, a) => [m[0] + a[2] - a[0], m[1] + a[3] - a[1]], [0, 0]);
    plan.look = { style: 'front', ease: 'linear', heading: Math.atan2(mean[1], mean[0]) };
    if (!targets.length) return fail(`The arrow passes no stars ${defender ? `held by ${defender.name}` : 'held by another power'}. Draw it across the stars that fall.`);
    if (recipe.via === 'lanes') {
      // Along routes: the order in which the attacker's own stars can reach them by lane.
      const dist = starDistances(scene.stars, held(attacker.id), 'lanes', links());
      const far = Math.max(0, ...targets.map((r) => dist.get(r.s.id) ?? 0).filter(Number.isFinite));
      for (const r of targets) { const d = dist.get(r.s.id); r.f = d === undefined || far <= 0 ? 1 : d / far; }
    }
    targets.sort((a, b) => a.f - b.f || (a.s.id < b.s.id ? -1 : 1));
    for (const r of targets) {
      const when = between(start, end, r.f);
      if (recipe.occupy) moves.push({ star: r.s.id, at: when, value: attacker.id, slot: 'occupier' });
      else give(r.s.id, when, attacker.id);
    }
    if (recipe.occupy) for (const r of targets) {
      // The peace: what was occupied changes owner, and the occupation ends.
      moves.push({ star: r.s.id, at: end, value: attacker.id, slot: 'owner' }, { star: r.s.id, at: end, value: null, slot: 'occupier' });
      if (claims.get(r.s.id)?.rival) moves.push({ star: r.s.id, at: end, value: null, slot: 'rival' });
    }
    return finish();
  }

  if (recipe.kind === 'cession') {
    const from = power(recipe.from), to = recipe.to ? power(recipe.to) : null;
    if (!from) return fail('Choose who gives up the stars.');
    if (recipe.to && (!to || to.id === from.id)) return fail('Choose who receives them, or nobody.');
    if (locked(from.id)) return fail(lockedWords(from.name));
    if (to && locked(to.id)) return fail(lockedWords(to.name));
    if (recipe.line.length < 2) return fail('The line needs at least two points.');
    plan.name = to ? `${from.name} cedes stars to ${to.name}` : `${from.name} gives up stars`;
    plan.type = 'treaty';
    const stars = held(from.id).filter((s) => sideOfLine(recipe.line, s.x, s.y) === recipe.side);
    if (!stars.length) return fail(`${from.name} holds no stars on that side of the line.`);
    for (const s of stars) give(s.id, start, to?.id ?? null);
    return finish();
  }

  if (recipe.kind === 'split') {
    const from = recipe.from ? power(recipe.from) : null, into = recipe.into ? power(recipe.into) : null;
    if (recipe.into && !into) return fail('Choose the power the stars join.');
    if (!recipe.into && !recipe.name.trim()) return fail('Give the new power a name.');
    if (into && locked(into.id)) return fail(lockedWords(into.name));
    const stars = [...new Set(recipe.stars)].filter((id) => scene.byId.has(id)).filter((id) => { const o = ownerOf(id); return (from ? o === from.id : true) && o !== (into?.id ?? NEW_POWER) && !locked(o); });
    const target = into?.id ?? NEW_POWER, name = into?.name ?? recipe.name.trim();
    plan.name = from ? `${name} breaks away from ${from.name}` : `${name} is founded`;
    plan.type = from ? 'revolution' : 'founding';
    if (!into) plan.newPower = { name, color: recipe.color };
    if (!stars.length) return fail(from ? `Click the stars of ${from.name} that break away.` : 'Click the stars that break away.');
    for (const id of stars) give(id, start, target);
    return finish();
  }

  if (recipe.kind === 'merge') {
    const a = power(recipe.a), b = power(recipe.b);
    if (!a || !b || a.id === b.id) return fail('Choose two different powers.');
    if (locked(a.id)) return fail(lockedWords(a.name));
    if (locked(b.id)) return fail(lockedWords(b.name));
    if (recipe.into === 'new' && !recipe.name.trim()) return fail('Give the united power a name.');
    const target = recipe.into === 'a' ? a.id : recipe.into === 'b' ? b.id : NEW_POWER;
    const name = recipe.into === 'a' ? a.name : recipe.into === 'b' ? b.name : recipe.name.trim();
    plan.name = recipe.into === 'new' ? `${a.name} and ${b.name} unite as ${name}` : `${recipe.into === 'a' ? b.name : a.name} joins ${name}`;
    plan.type = 'treaty';
    if (recipe.into === 'new') plan.newPower = { name, color: recipe.color };
    const stars = [...(target === a.id ? [] : held(a.id)), ...(target === b.id ? [] : held(b.id))];
    if (!stars.length) return fail('Neither power holds any stars on this date.');
    for (const s of stars) give(s.id, start, target);
    return finish();
  }

  const who = power(recipe.power);
  if (!who) return fail('Choose the power whose reach changes.');
  plan.name = `The reach of ${who.name} changes`;
  if (recipe.reach !== null && !(recipe.reach > 0)) return fail('Give a reach above zero.');
  const reach = recipe.reach === null ? null : clampTo('reach', recipe.reach);
  const now = engine.claimState(recipe.layerId, start, replaces ?? undefined).reach.get(who.id) ?? null;
  if (reach === now) return fail(reach === null ? `${who.name} already has the reach its sliders give on this date. Nothing would change.` : `${who.name} already has that reach on this date. Nothing would change.`);
  plan.reach = [{ at: start, power: who.id, reach }];
  return finish();
}

/** Who holds what at time t with a plan's changes up to then laid over the recorded history. */
export function planClaims(base: ClaimState, plan: ChangePlan, t: Instant): ClaimState {
  let n = 0;
  const stars = new Map(base.stars);
  const touched = new Set<string>();
  for (const s of plan.steps) {
    if (compare(s.at, t) > 0) continue;
    n++;
    for (const id of s.stars) {
      const c = touched.has(id) ? stars.get(id)! : { ...(stars.get(id) ?? { owner: null, occupier: null, rival: null, sphere: null }) };
      c[s.slot] = s.value;
      stars.set(id, c);
      touched.add(id);
    }
  }
  for (const id of touched) {
    const c = stars.get(id)!;
    if (!c.owner) { c.occupier = null; c.rival = null; }
    if (c.occupier === c.owner) c.occupier = null;
    if (c.rival === c.owner) c.rival = null;
    if (c.sphere === c.owner) c.sphere = null;
    if (!c.owner && !c.sphere) stars.delete(id);
  }
  let reach = base.reach;
  for (const r of plan.reach) {
    if (compare(r.at, t) > 0) continue;
    n++;
    if (reach === base.reach) reach = new Map(base.reach);
    if (r.reach === null) reach.delete(r.power); else reach.set(r.power, r.reach);
  }
  return n ? { stars, reach, key: hashText(`${base.key}|${plan.key}|${n}`) } : base;
}

/** The moments at which a plan changes something, in order. */
export function planTimes(plan: ChangePlan): Instant[] {
  const out: Instant[] = [];
  for (const t of [...plan.steps.map((s) => s.at), ...plan.reach.map((r) => r.at)].sort(compare)) if (!out.length || compare(out[out.length - 1], t) !== 0) out.push(t);
  return out;
}

/** A recipe as stored with its event (null when the text holds none that still makes sense). */
export function parseRecipe(fields: string): Recipe | null {
  try {
    const r = (JSON.parse(fields) as { gen?: Recipe } | null)?.gen;
    if (!r || typeof r !== 'object' || !(RECIPE_KINDS as readonly string[]).includes(r.kind) || typeof r.layerId !== 'string' || !Array.isArray(r.start) || r.start.length !== 2) return null;
    return r;
  } catch { return null; }
}

export const storedAt = (t: Instant): StoredAt => toStore(t) as StoredAt;
