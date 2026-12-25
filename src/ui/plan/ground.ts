// The map as Plan shows it (D668): the note's own countries where it has changed them, and what lies under a place of the
// picture. The rules are domain/plan-map.ts's; here they are joined to the project open, the date and the view.
import { within, type Sheet } from '../../domain/plan-land.ts';
import { FREE, type LandAt, type Pt } from '../../domain/plan-line.ts';
import { PlanGround, changesLand, type OnLand, type PlanView } from '../../domain/plan-map.ts';
import { StarPlan } from '../../domain/plan-stars.ts';
import { noteOf, type PlanMap, type PlanShot } from '../../domain/plan.ts';
import { lonLatToVec } from '../../geo-kernel/vec.ts';
import { lonLatToScreen, makeView, screenToLonLat, type Camera, type View } from '../../render-engine/camera.ts';
import { coverOf, type RenderOptions } from '../../render-engine/map-renderer.ts';
import { shownStars } from '../../render-engine/stars.ts';
import { timeAt } from '../../presentation/sequence.ts';
import { borderSettings } from '../../star-borders/settings.ts';
import { parseJSON } from '../../temporal-engine/engine.ts';
import { isStarMap, lonLatToPlane, starMapSettings } from '../../world-model/star-map.ts';
import { starScene } from '../../world-model/stars.ts';
import type { GlobeSettings } from '../../globe3d/settings.ts';
import { flyToWorld, globeUi, setGlobe } from '../globe-state.ts';
import { store } from '../store.ts';
import type { Picture } from './picture.ts';
import type { PlanNow } from './plan.ts';
import { planning } from './turn.ts';

// ---------------------------------------------------------------------------------------------------------------------
// The project's parcels, copied: the plan cuts its own.

/** The copies at hand, the one used last first: of the map in view, and of another whose note is shown small. */
let grounds: PlanGround[] = [], soon = 0;
const listeners = new Set<() => void>();
/** Told when a copy is there that was not at hand as it was first asked for. */
export function onGround(f: () => void): () => void { listeners.add(f); return () => { listeners.delete(f); }; }
const ofStars = (space: string): boolean => isStarMap(store.world?.get('map_space', space));
/** Is the copy of the map in view at hand? (D672: a star map has no parcels to copy.) */
export const groundReady = (): boolean => !!store.world && (ofStars(store.spaceId) || grounds.some((g) => g.holds(store.world!, store.spaceId)));
function groundFor(space: string): PlanGround | null {
  const w = store.world;
  if (!w?.get('map_space', space)) return null;
  const g = grounds.find((x) => x.holds(w, space)) ?? new PlanGround(w, space);
  grounds = [g, ...grounds.filter((x) => x !== g && x.space !== space && x.holds(w, x.space))].slice(0, 2);
  return g;
}
/** Copied beforehand, the hand once over the map: it takes a moment (a quarter of a second for a thousand parcels), which nobody is to wait for with a line half drawn. */
export function groundSoon(): void {
  if (soon || groundReady()) return;
  soon = window.setTimeout(() => { soon = 0; if (planning() && groundFor(store.spaceId)) for (const f of listeners) f(); }, 40);
}
/** (The project is another one, or closed.) */
export function forgetGround(): void { grounds = []; stars = []; plain = null; look = null; }

// ---------------------------------------------------------------------------------------------------------------------
// The map of a note, where it is the one in view.

/** The shot open in Presentation, and its frame (null: none, or another room): its picture is what is planned on there, not the map. */
export const shotNow = (): PlanShot | null => (store.mode === 'present' && store.shotId && store.world?.get('sequence', store.shotId) ? { id: store.shotId, frame: store.shotFrame } : null);
/** How the map in view is seen, where its places hang on that ('': they do not): a solar system's orbits true to scale, compressed or side by side, or one of its planets as a globe. */
export function seenAs(): string {
  const space = store.world?.get('map_space', store.spaceId), st = space?.kind === 'space' ? store.seenSpace(space) : null;
  if (st?.catalogue !== 'solar') return '';
  return store.globeShown() ? `globe/${globeUi().system?.at ?? globeUi().settings.world}` : st.layout === 'side-by-side' ? 'row' : st.scale === 'true' ? 'true' : 'compressed';
}
/** The map in view seen so (all of it kept on this computer: nothing of the project changes). */
export function seeAs(as: string): void {
  const s = store, id = s.spaceId, now = seenAs();
  if (!now || !as || as === now || s.mode !== 'world') return;
  // (D1170: in a solar system of the user's own, the number of the world the globe is at.)
  if (as.startsWith('globe/')) { if (!s.globeShown()) s.chooseView('globe'); const at = as.slice(6), body = Number(at); if (Number.isFinite(body)) flyToWorld(body); else setGlobe({ world: at as GlobeSettings['world'] }); return; }
  if (s.globeShown() || (as === 'row') !== (now === 'row')) s.chooseView(as === 'row' ? 'row' : 'orbits');
  if (as !== 'row') s.chooseSolarScale(id, as === 'true' ? 'true' : 'compressed');
}
/** Is a note's map of the map and the timeline in view, seen in the same way (or of the shot open)? */
export const sameMap = (m: PlanMap): boolean => {
  const shot = shotNow();
  return m.shot || shot ? m.shot?.id === shot?.id : m.space === store.spaceId && (m.branch || store.branch) === store.branch && (m.as ?? '') === seenAs();
};
/** ... and of the date in view, too? (A shot's picture is planned on as a whole, whichever frame is seen.) */
export const isHere = (m: PlanMap | undefined): m is PlanMap => !!m && sameMap(m) && (!!m.shot || (m.day === store.time.day && m.ms === store.time.ms));
/** The map of the note in hand, where it is the one in view. */
export function mapHere(p: PlanNow): PlanMap | null { const m = noteOf(p.book, p.at)?.map; return isHere(m) ? m : null; }

let plain: { key: string; map: PlanMap } | null = null;
/** The map in view with nothing done to it (null: no date, or no map). Its countries are those of the layer worked on, or of the lowest one seen; '' where it has none. */
export function plainMap(): PlanMap | null {
  const s = store, w = s.world, shot = shotNow(), set = shot && s.openShot()?.settings, t = set ? timeAt(set, shot.frame) : s.time, space = set ? set.spaceId : s.spaceId, sp = w?.get('map_space', space);
  if (!sp || !Number.isFinite(t.day)) return null;
  // (D672: a star map's borders are worked out from its stars, where they are not switched off.)
  const stars = isStarMap(sp), layers = shot ? [] : w!.all('layer').filter((l) => l.space_id === space && l.kind === 'partition' && l.visible && (!stars || borderSettings(l).on)).sort((a, b) => a.sort_order - b.sort_order);
  const layer = (layers.find((l) => l.id === s.layerId) ?? layers[0])?.id ?? '', as = shot ? '' : seenAs(), key = `${s.projectId}|${space}|${s.branch}|${layer}|${t.day}|${t.ms}|${as}|${shot ? `${shot.id}|${shot.frame}` : ''}`;
  if (plain?.key !== key) plain = { key, map: { space, branch: set?.branch ?? s.branch, layer, day: t.day, ms: t.ms, ...(shot ? { shot } : {}), ...(as ? { as } : {}), lands: [], words: [], arrows: [] } };
  return plain.map;
}
/** The countries of a flat map, or the powers of a star map, as a note has them. */
export type Countries = PlanView | StarPlan;
/** The star maps looked at last (the one in view, those of notes shown small). */
let stars: StarPlan[] = [];
function starsAs(map: PlanMap): StarPlan {
  const w = store.world!, below = store.engineFor(map.branch || store.branch), v = stars.find((x) => x.is(w, map, below)) ?? new StarPlan(w, map, below);
  stars = [v, ...stars.filter((x) => x !== v && x.project === w)].slice(0, 6);
  return v;
}
/** Who holds what on a map (null: it has no countries). */
export function viewOf(map: PlanMap): Countries | null {
  if (!store.engine || !map.layer || store.world?.get('layer', map.layer)?.space_id !== map.space) return null;
  if (ofStars(map.space)) return starsAs(map);
  return groundFor(map.space)?.view(map, store.engineFor(map.branch || store.branch)) ?? null;
}
/** The note's countries, to be drawn in place of the project's (null: they are the project's, or its parcels are being copied). */
export function countriesOf(map: PlanMap | null): Countries | null {
  if (!map || !changesLand(map)) return null;
  if (!groundReady()) { groundSoon(); return null; }
  return viewOf(map);
}

// ---------------------------------------------------------------------------------------------------------------------
// What lies under a place of the picture.

/** The picture last drawn: where its places are; and, where it has countries to cut, the view and what it was drawn with. */
export interface Frame { pic: Picture; view?: View; opts?: RenderOptions; /** The right button turns the view, or (a shot's picture) nothing moves; else it moves the map. */ moves?: 'turns' | 'still' }
/** The picture as the hand finds it: whose land, or whose space, lies under a pixel. */
export type Look = LandLook | StarLook;
interface Under { view: View; opts: RenderOptions; at: LandAt }
/** (D672) ... of a star map: no one's space is as the sea is. `shown`: the stars that are seen. */
export interface StarLook extends Under { plan: StarPlan; shown: ReadonlySet<string> }
/** ... of any other. */
export interface LandLook extends Under {
  plan: PlanView; shown?: undefined;
  /** Is there land under a pixel (a quick look at the picture alone)? */
  land: (x: number, y: number) => boolean;
  /** Where there is land on the whole map, not as finely (null: nothing ends at a coast). */
  onLand: OnLand | null;
  /** The land in white (null: all of it). */
  mask: OffscreenCanvas | null;
  /** How much of each pixel is land (null: not known by the picture). */
  cover: Uint8Array | null;
}
let look: { key: string; plan: Countries; look: Look } | null = null;
let masks: { key: string; canvas: OffscreenCanvas | null; cover: Uint8Array | null } | null = null;

export function lookAt({ view, opts }: Frame, map: PlanMap): Look | null {
  const plan = view && opts ? viewOf(map) : null;
  if (!plan || !view || !opts) return null;
  const t = opts.terrain, W = Math.round(view.width), H = Math.round(view.height);
  if (plan instanceof StarPlan) {
    if (look?.key !== view.key || look.plan !== plan) {
      const seen = new Map<number, string>(), w = store.world!;
      const at: LandAt = (x, y) => {
        const i = Math.round(y) * 8192 + Math.round(x);
        let v = seen.get(i);
        if (v === undefined) { const p = screenToLonLat(view, x, y); seen.set(i, (v = p ? plan.ownerAt(...lonLatToPlane(p[0], p[1])) ?? '' : '')); }
        return v;
      };
      look = { key: view.key, plan, look: { view, opts, plan, at, shown: new Set(shownStars(starScene(w, map.space), starMapSettings(w.get('map_space', map.space))!).map((s) => s.id)) } };
    }
    return look.look;
  }
  // (Countries set to cover the sea are seen there: every place counts as land.)
  const whole = parseJSON<{ clipToLand?: boolean }>(store.world!.get('layer', map.layer)!.style, {}).clipToLand === false;
  const key = `${view.key}|${W}x${H}|${store.spaceId}|${whole ? 'whole' : `${opts.basemap?.version ?? ''}|${t ? `${t.key}|${t.seaLevel ?? 0}|${t.detail?.key ?? ''}|${t.override ? 1 : 0}` : ''}`}`;
  if (look?.key === key && look.plan === plan) return look.look;
  if (masks?.key !== key) {
    const canvas = whole || view.camera.projection === 'globe' ? null : store.renderer.svgMasks(view, store.spaceId, opts)?.borders ?? null;
    masks = { key, canvas, cover: canvas && coverOf(canvas) };
  }
  const { canvas: mask, cover } = masks, onLand = whole ? null : store.renderer.landTest(opts), seen = new Map<number, string>(), owner = plan.ownersNearby();
  const placeOf = (x: number, y: number) => screenToLonLat(view, x, y);
  const land = (x: number, y: number): boolean => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    if (cover) return cover[y * mask!.width + x] > 127;
    const p = placeOf(x, y);
    return !!p && (!onLand || onLand(p[0], p[1]));
  };
  const at: LandAt = (x, y) => {
    const i = Math.round(y) * W + Math.round(x);
    let v = seen.get(i);
    if (v === undefined) {
      const p = land(x, y) ? placeOf(Math.round(x), Math.round(y)) : null;
      seen.set(i, (v = p ? owner(lonLatToVec(p[0], p[1])) ?? FREE : ''));
    }
    return v;
  };
  look = { key, plan, look: { view, opts, plan, at, land, onLand, mask, cover } };
  return look.look;
}

// ---------------------------------------------------------------------------------------------------------------------
// The land of no one (or a country's), as pictures of it: for what a line cuts off there (domain/plan-land.ts).

/** How much smaller the scale of each sheet is than the one before's (in doublings), and how many pixels wide they are at most. */
const WIDER = 2, WIDE = 1200;

/**
 * The picture in view as a sheet of what `who` holds (null: no one), then wider ones, up to the whole world; and where a
 * place of each of them is. (None: the map has no coasts.) `known`: a place that is held so. (On a globe the first sheet
 * is a flat one round it.)
 */
export function sheetsOf({ view, opts, plan, onLand, cover }: LandLook, who: string | null, known: readonly number[]): { at: (n: number) => Sheet | null; view: (n: number) => View } | null {
  const globe = view.camera.projection === 'globe';
  if (!onLand || (!cover && !globe)) return null;
  const rim = plan.rimOf(who);
  const made: Array<{ sheet: Sheet; view: View } | null> = [], share = Math.min(1, WIDE / view.width), w = Math.round(view.width * share), h = Math.round(view.height * share);
  // (All of them round the same middle, so that a place is found on the one before by a scale alone.)
  const middle: Camera = { ...view.camera, rotation: 0, ...(globe ? { projection: 'equirectangular' as const, lon: known[0], lat: Math.max(-80, Math.min(80, known[1])), zoom: 0 } : {}) };
  const first = globe ? makeView({ ...middle, zoom: Math.log2(view.projection.scale() / makeView(middle, w, h).projection.scale()) }, w, h) : view;
  // The one with the whole world on it.
  const all = makeView({ ...middle, zoom: 0 }, w, h), poles = [90, -90].map((lat) => all.projection([middle.lon, lat]) ?? all.projection([middle.lon, 0.944 * lat])), reach = Math.max(...poles.map((q) => Math.abs(q![1] - all.cy)));
  const least = Math.min(0, Math.log2((0.49 * h) / reach));
  const viewAt = (n: number): View | null => {
    if (!n) return first;
    const before = made[n - 1]!;
    if (before.sheet.last) return null;
    return makeView({ ...middle, zoom: Math.max(least, first.camera.zoom - WIDER * n) }, w, h);
  };
  const make = (n: number): { sheet: Sheet; view: View } | null => {
    const v = viewAt(n), land = !v ? null : n || globe ? store.renderer.landOf(v, store.spaceId, opts) : cover;
    if (!v || !land) return null;
    const W = Math.round(v.width), H = Math.round(v.height), was = n ? made[n - 1]!.view : null, last = n > 0 && v.camera.zoom === least;
    // (Turned with the picture on screen, which alone may be.)
    const k = was ? was.projection.scale() / v.projection.scale() : 1, r = was ? (was.rotation * Math.PI) / 180 : 0, a = k * Math.cos(r), b = k * Math.sin(r);
    const world = v.rotation ? null : worldOn(v, W, H), own = within(W, H, edgeOn(v, rim), lonLatToScreen(v, known[0], known[1])!), all = new Uint8Array(W * H);
    for (let i = 0; i < all.length; i++) if (own[i]) all[i] = land[i];
    const area = (x: number, y: number): number => {
      const p = screenToLonLat(v, x, y), q = screenToLonLat(v, x + 1, y), s = screenToLonLat(v, x, y + 1);
      if (!p || !q || !s) return 0;
      const by = (u: [number, number]): Pt => [((u[0] - p[0] + 540) % 360) - 180, u[1] - p[1]], [c, d] = by(q), [e, f] = by(s);
      return Math.abs(c * f - d * e) * Math.cos((p[1] * Math.PI) / 180);
    };
    return { view: v, sheet: { w: W, h: H, cover: all, area, before: was && { x: was.cx - a * v.cx + b * v.cy, y: was.cy - b * v.cx - a * v.cy, a, b }, world, last } };
  };
  const nth = (n: number): { sheet: Sheet; view: View } | null => { while (made.length <= n) { if (made.length && !made[made.length - 1]) return null; made.push(make(made.length)); } return made[n]; };
  return { at: (n) => nth(n)?.sheet ?? null, view: (n) => nth(n)!.view };
}
/** Where the edges of the world are on a view, row by row (null: none is on it). */
function worldOn(v: View, w: number, h: number): { from: Int32Array; to: Int32Array } | null {
  const from = new Int32Array(h), to = new Int32Array(h), lon = v.camera.lon, round = v.projection;
  let some = false;
  for (let y = 0; y < h; y++) {
    const m = screenToLonLat(v, v.cx, y + 0.5), a = m && round([lon - 179.9999, m[1]]), b = m && round([lon + 179.9999, m[1]]);
    from[y] = a ? Math.max(0, Math.ceil(Math.min(a[0], b![0]) - 0.5)) : w;
    to[y] = b ? Math.min(w - 1, Math.floor(Math.max(a![0], b[0]) - 0.5)) : -1;
    if (from[y] > 0 || to[y] < w - 1) some = true;
  }
  return some ? { from, to } : null;
}
/** An outline (the two ends of each stretch, in degrees) as it lies on a view; across its edges it goes on at the other side. */
function edgeOn(v: View, rim: Float64Array): Float64Array {
  const out: number[] = [], lon = v.camera.lon, turned = v.rotation, H = v.height, W = v.width;
  const put = (a: Pt, b: Pt): void => { if ((a[1] < 0 && b[1] < 0) || (a[1] > H && b[1] > H) || (a[0] > W && b[0] > W)) return; out.push(a[0], a[1], b[0], b[1]); };
  const on = (x: number, y: number): Pt | null => (turned ? lonLatToScreen(v, x, y) : (v.projection([x, y]) as Pt | null));
  for (let i = 0; i + 3 < rim.length; i += 4) {
    const a = on(rim[i], rim[i + 1]), b = on(rim[i + 2], rim[i + 3]);
    if (!a || !b) continue;
    const x = (((rim[i] - lon) % 360) + 540) % 360 - 180, y = (((rim[i + 2] - lon) % 360) + 540) % 360 - 180;
    if (Math.abs(x - y) < 180) { put(a, b); continue; }
    const u = on(lon - 179.9999, rim[i + 1]), t = on(lon + 179.9999, rim[i + 1]);
    if (!u || !t) continue;
    const d: Pt = [t[0] - u[0], t[1] - u[1]], k = x < y ? 1 : -1;
    put(a, [b[0] - k * d[0], b[1] - k * d[1]]); put([a[0] + k * d[0], a[1] + k * d[1]], b);
  }
  return Float64Array.from(out);
}
